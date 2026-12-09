/**
 * After a plain `vite build`: no family portraits in dist/, and the Workbox
 * precache lists the YAMNet model and wasm. No pass/fail theatre — it exits
 * 0 only when those files and strings are actually absent or present.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist');
const portraits = ['son.jpg', 'daughter-in-law.jpg', 'grandson.jpg'];
const portraitFile = /^(?:son|daughter-in-law|grandson)(?:-[A-Za-z0-9_-]+)?\.jpg$/;
const textExt = new Set(['.js', '.html', '.css', '.webmanifest', '.json', '.svg']);

const portraitFiles = [];
const portraitUrls = [];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full);
      continue;
    }
    if (portraitFile.test(entry.name) || portraits.includes(entry.name)) portraitFiles.push(full);
    const ext = path.extname(entry.name);
    if (!textExt.has(ext)) continue;
    const text = await readFile(full, 'utf8');
    for (const name of portraits) {
      const url = `demo/${name}`;
      if (text.includes(`/${url}`) || text.includes(`"${url}"`) || text.includes(`'${url}'`)) {
        portraitUrls.push(`${path.relative(root, full)} → ${url}`);
      }
    }
  }
}

const distStat = await stat(root).catch(() => null);
if (!distStat?.isDirectory()) {
  console.error('check-dist: dist/ is missing. Run vite build first.');
  process.exit(1);
}

await walk(root);

const swPath = path.join(root, 'sw.js');
const manifestPath = path.join(root, 'manifest.webmanifest');
const swText = await readFile(swPath, 'utf8').catch(() => '');
const manifestText = await readFile(manifestPath, 'utf8').catch(() => '');
const precacheUrls = [...swText.matchAll(/\{url:"([^"]+)"/g)].map((match) => match[1]);
const uniqueUrls = [...new Set(precacheUrls)];
const duplicateUrls = precacheUrls.length - uniqueUrls.length;

async function bytesFor(url) {
  const relative = url.replace(/^\//, '');
  try {
    return (await stat(path.join(root, relative))).size;
  } catch {
    return 0;
  }
}

let precacheBytes = 0;
for (const url of uniqueUrls) precacheBytes += await bytesFor(url);

const required = ['yamnet.tflite', 'audio_wasm_internal.wasm'];
const missingPrecache = required.filter((name) => !uniqueUrls.some((url) => url.endsWith(name)));
const precachePortraits = uniqueUrls.filter((url) => portraits.includes(url.split('/').pop() ?? ''));
const mp3s = uniqueUrls.filter((url) => url.includes('audio/mr/') && url.endsWith('.mp3'));

const problems = [];
if (portraitFiles.length) problems.push(`portrait files: ${portraitFiles.join(', ')}`);
if (portraitUrls.length) problems.push(`portrait urls: ${portraitUrls.join(', ')}`);
if (!swText) problems.push('dist/sw.js is missing');
if (!manifestText) problems.push('dist/manifest.webmanifest is missing');
if (missingPrecache.length) problems.push(`precache missing: ${missingPrecache.join(', ')}`);
if (precachePortraits.length) problems.push(`precache portraits: ${precachePortraits.join(', ')}`);
if (mp3s.length < 40) problems.push(`precache mp3s: ${mp3s.length} (expected at least 40)`);
if (duplicateUrls > 0) problems.push(`precache duplicate urls: ${duplicateUrls}`);

if (problems.length) {
  console.error(`check-dist: FAIL\n${problems.join('\n')}`);
  process.exit(1);
}

const distBytes = await dirBytes(root);
console.log(
  [
    'check-dist: ok',
    `dist_bytes=${distBytes}`,
    `precache_files=${uniqueUrls.length}`,
    `precache_entries=${precacheUrls.length}`,
    `precache_duplicate_urls=${duplicateUrls}`,
    `precache_bytes=${precacheBytes}`,
    `precache_mp3s=${mp3s.length}`,
    'portraits=0',
    'yamnet.tflite=precached',
    'audio_wasm_internal.wasm=precached',
  ].join('\n'),
);

async function dirBytes(dir) {
  let total = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += await dirBytes(full);
    else total += (await stat(full)).size;
  }
  return total;
}
