/**
 * Scores 16 kHz slices with the browser YAMNet AudioClassifier.
 * Uses the installed Playwright Chrome and @mediapipe/tasks-audio when both are present.
 * The official yamnet.tflite is not bundled; set YAMNET_TFLITE or place models/yamnet.tflite.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, normalize, resolve, sep } from 'node:path';

const require = createRequire(import.meta.url);

function inside(root, target) {
  const base = normalize(root);
  const file = normalize(target);
  return file === base || file.startsWith(base + sep);
}

function findWasmDir(pkgRoot) {
  if (!pkgRoot) return null;
  for (const dir of [join(pkgRoot, 'wasm'), pkgRoot]) {
    if (!existsSync(dir)) continue;
    const names = readdirSync(dir);
    if (names.some((name) => name.endsWith('.wasm'))) return dir;
  }
  return null;
}

function isCommonJs(file) {
  return file.endsWith('.cjs') || file.endsWith('.cjs.js');
}

function readTasksAudioPackage() {
  const candidates = [];
  try {
    candidates.push(require.resolve('@mediapipe/tasks-audio/package.json'));
  } catch {
    // The package exports map often hides package.json. Walk up from the resolved file.
  }
  try {
    candidates.push(require.resolve('@mediapipe/tasks-audio'));
  } catch {
    return null;
  }
  for (const start of candidates) {
    let dir = start.endsWith('package.json') ? dirname(start) : dirname(start);
    for (let hop = 0; hop < 6; hop += 1) {
      const pkgPath = join(dir, 'package.json');
      if (existsSync(pkgPath)) {
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
        if (pkg.name === '@mediapipe/tasks-audio') return { pkgRoot: dir, pkg };
      }
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return null;
}

function esmPath(value) {
  return typeof value === 'string' && !isCommonJs(value) ? value : null;
}

function browserEsmRel(pkg) {
  const dot = pkg?.exports?.['.'] ?? pkg?.exports;
  if (typeof dot === 'string') return esmPath(dot);
  if (dot && typeof dot === 'object') {
    const nested = dot.import && typeof dot.import === 'object' ? esmPath(dot.import.default) : null;
    return esmPath(dot.import) || nested || esmPath(dot.module) || esmPath(dot.default) || esmPath(pkg?.module);
  }
  return esmPath(pkg?.module);
}

/** Browser `import()` needs the ESM bundle. `require.resolve` follows the CommonJS entry. */
export function findYamnetAssets() {
  const located = readTasksAudioPackage();
  if (!located) {
    return { entry: null, pkgRoot: null, wasmDir: null, model: null };
  }
  const { pkgRoot, pkg } = located;
  const bundle = join(pkgRoot, 'audio_bundle.mjs');
  const rel = existsSync(bundle) ? './audio_bundle.mjs' : browserEsmRel(pkg);
  if (!rel || isCommonJs(rel)) {
    throw new Error(
      '@mediapipe/tasks-audio only resolved a CommonJS entry. The browser runner needs the ESM bundle (audio_bundle.mjs or the package "import"/"module" export), not a .cjs file.',
    );
  }
  const entry = resolve(pkgRoot, rel);
  if (!existsSync(entry) || isCommonJs(entry)) {
    throw new Error(
      `@mediapipe/tasks-audio browser entry is not an ESM file (${entry}). Expected audio_bundle.mjs or another .mjs/.js module, never .cjs.`,
    );
  }
  const modelCandidates = [
    process.env.YAMNET_TFLITE,
    resolve('models/yamnet.tflite'),
    resolve('vendor/yamnet.tflite'),
    join(pkgRoot, 'yamnet.tflite'),
  ].filter(Boolean);
  return {
    entry,
    pkgRoot,
    wasmDir: findWasmDir(pkgRoot),
    model: modelCandidates.find((file) => existsSync(file)) ?? null,
  };
}

function mime(file) {
  if (file.endsWith('.wasm')) return 'application/wasm';
  if (file.endsWith('.mjs') || file.endsWith('.js')) return 'application/javascript; charset=utf-8';
  return 'application/octet-stream';
}

function pageHtml(entryName) {
  return `<!doctype html>
<meta charset="utf-8">
<script type="module">
try {
  const { AudioClassifier, FilesetResolver } = await import('/pkg/${entryName}');
  const fileset = await FilesetResolver.forAudioTasks(location.origin + '/wasm');
  const classifier = await AudioClassifier.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: location.origin + '/model.tflite' },
    runningMode: 'AUDIO_CLIPS',
    maxResults: 521,
    scoreThreshold: 0,
  });
  window.__classify = (samples) => {
    const audio = new Float32Array(samples);
    const raw = classifier.classify(audio, 16000);
    const result = Array.isArray(raw) ? raw[0] : raw;
    const categories =
      (result && result.classifications && result.classifications[0] && result.classifications[0].categories) || [];
    const scores = new Array(521).fill(0);
    let topClass = '';
    let topScore = -1;
    for (const cat of categories) {
      const score = Number(cat.score) || 0;
      if (Number.isInteger(cat.index) && cat.index >= 0 && cat.index < 521) scores[cat.index] = score;
      if (score > topScore) {
        topScore = score;
        topClass = cat.categoryName || cat.displayName || '';
      }
    }
    return { topClass, topScore: topScore < 0 ? 0 : topScore, scores, count: categories.length };
  };
  window.__ready = true;
} catch (error) {
  window.__error = error && error.stack ? String(error.stack) : String(error);
}
</script>`;
}

function listen(server) {
  return new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolveListen(typeof address === 'object' && address ? address.port : 0);
    });
  });
}

/**
 * @param {Float32Array[]} slices
 * @returns {Promise<{ ok: true, rows: Array<{ topClass: string, topScore: number, scores: number[], count: number }>, note: string } | { ok: false, reason: string }>}
 */
export async function scoreYamnetSlices(slices) {
  let assets;
  try {
    assets = findYamnetAssets();
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
  if (!assets.entry || !assets.pkgRoot) {
    return { ok: false, reason: '@mediapipe/tasks-audio is not installed' };
  }
  if (!assets.wasmDir) {
    return { ok: false, reason: 'MediaPipe audio wasm was not found in the installed package' };
  }
  if (!assets.model) {
    return {
      ok: false,
      reason: 'yamnet.tflite was not found. Set YAMNET_TFLITE or save it as models/yamnet.tflite',
    };
  }

  const html = pageHtml(basename(assets.entry));
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (url.pathname === '/' || url.pathname === '/index.html') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(html);
        return;
      }
      let file = null;
      let root = null;
      if (url.pathname === '/model.tflite') {
        file = assets.model;
        root = dirname(assets.model);
      } else if (url.pathname.startsWith('/wasm/')) {
        root = assets.wasmDir;
        file = join(assets.wasmDir, decodeURIComponent(url.pathname.slice('/wasm/'.length)));
      } else if (url.pathname.startsWith('/pkg/')) {
        root = assets.pkgRoot;
        file = join(assets.pkgRoot, decodeURIComponent(url.pathname.slice('/pkg/'.length)));
      }
      if (!file || !root || !inside(root, file) || !existsSync(file)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': mime(file), 'cache-control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(500);
      res.end();
    }
  });

  const port = await listen(server);
  const { chromium } = await import('@playwright/test');
  let browser;
  try {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: true });
    } catch {
      browser = await chromium.launch({ headless: true });
    }
    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForFunction(() => window.__ready === true || typeof window.__error === 'string', null, {
      timeout: 45_000,
    });
    const failed = await page.evaluate(() => window.__error || '');
    if (failed) return { ok: false, reason: failed };
    const rows = [];
    for (let offset = 0; offset < slices.length; offset += 8) {
      const batch = slices.slice(offset, offset + 8).map((slice) => Array.from(slice));
      const part = await page.evaluate((group) => group.map((samples) => window.__classify(samples)), batch);
      rows.push(...part);
    }
    const thin = rows.find((row) => row.count < 50);
    const note = thin
      ? `YAMNet returned ${thin.count} classes for at least one clip, so the 521-d vector may be sparse.`
      : '';
    if (pageErrors.length > 0 && rows.length === 0) return { ok: false, reason: pageErrors[0] };
    return { ok: true, rows, note };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  } finally {
    await browser?.close().catch(() => undefined);
    await new Promise((done) => server.close(() => done()));
  }
}
