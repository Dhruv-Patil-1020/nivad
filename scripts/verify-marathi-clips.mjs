/**
 * Every public/audio/mr/manifest.json row must name a non-empty mp3
 * beside that file. Every reachable spoken key must map to one of those
 * files. Retired rows, unused rows with no playback path, and the touch-only
 * Bad Day line are printed apart from that set.
 * audio-reachability PASS does not clear distribution rights.
 *
 *   node scripts/verify-marathi-clips.mjs
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const audioDir = path.join(root, 'public', 'audio', 'mr');

function pairs(source, pattern) {
  const map = new Map();
  for (const match of source.matchAll(pattern)) map.set(match[1], match[2]);
  return map;
}

function quote(value) {
  return value.replaceAll('\n', ' ');
}

const manifestPath = path.join(audioDir, 'manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const clipsSrc = await readFile(path.join(root, 'src', 'audio', 'clips.ts'), 'utf8');
const stringsSrc = await readFile(path.join(root, 'src', 'domain', 'strings.mr.ts'), 'utf8');
const categoriesSrc = await readFile(path.join(root, 'src', 'domain', 'categories.ts'), 'utf8');
const seedSrc = await readFile(path.join(root, 'src', 'domain', 'seed.ts'), 'utf8');
const answersSrc = await readFile(path.join(root, 'src', 'storage', 'answerBacks.ts'), 'utf8');

const ascii = pairs(clipsSrc, /'([^']+)':\s*'([^']+)'/g);
const strings = pairs(stringsSrc, /"([^"]+)":\s*"([^"]*)"/g);
const categoryBlock = categoriesSrc.slice(
  categoriesSrc.indexOf('export const categories'),
  categoriesSrc.indexOf('export const itemCategories'),
);
const categoryIds = [...categoryBlock.matchAll(/id:\s*'([^']+)'/g)].map((match) => match[1]);
const voicedFlag = new Map(
  [...categoryBlock.matchAll(/id:\s*'([^']+)',(?:\s*clipKey:\s*'[^']+',)?\s*voiced:\s*(true|false)/g)].map((match) => [
    match[1],
    match[2] === 'true',
  ]),
);
const clipKeyed = new Map(
  [...categoryBlock.matchAll(/id:\s*'([^']+)',\s*clipKey:\s*'([^']+)'/g)].map((match) => [match[1], match[2]]),
);
const unvoicedCategories = new Set(categoryIds.filter((id) => voicedFlag.get(id) === false));
const seedKeys = [...seedSrc.matchAll(/key:\s*'([^']+)'/g)].map((match) => match[1]);
const unvoicedSeeds = new Set(
  [...seedSrc.matchAll(/key:\s*'([^']+)'[^\n]*unvoiced:\s*true/g)].map((match) => match[1]),
);
const answerList = answersSrc.match(/answerBackIds\s*=\s*\[([^\]]+)\]/);
const answerIds = answerList ? [...answerList[1].matchAll(/'([^']+)'/g)].map((match) => match[1]) : [];

const errors = [];
if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
  errors.push('manifest.json must be an object');
}
const rows = manifest && typeof manifest === 'object' ? Object.entries(manifest) : [];
rows.sort((a, b) => a[0].localeCompare(b[0]));
const named = new Set();
const missingFiles = new Set();
const omitFile = process.env.NIVAD_OMIT_FILE ?? '';

for (const [key, row] of rows) {
  const file = row && typeof row.file === 'string' ? row.file : '';
  if (!file.endsWith('.mp3') || file.includes('/') || file.includes('\\') || file !== path.basename(file)) {
    errors.push(`${key}: file must be a bare .mp3 name`);
    continue;
  }
  named.add(file);
  if (omitFile && file === omitFile) {
    errors.push(`${key}: missing ${file}`);
    missingFiles.add(file);
    continue;
  }
  const filePath = path.join(audioDir, file);
  try {
    const info = await stat(filePath);
    if (!info.isFile() || info.size <= 0) {
      errors.push(`${key}: ${file} is empty or not a file`);
      missingFiles.add(file);
    }
  } catch {
    errors.push(`${key}: missing ${file}`);
    missingFiles.add(file);
  }
}

const onDisk = (await readdir(audioDir)).filter((name) => name.endsWith('.mp3')).sort();
const orphans = onDisk.filter((name) => !named.has(name));

function describe(domainKey) {
  const label = strings.get(domainKey);
  const asciiKey = ascii.get(domainKey);
  if (!asciiKey) {
    return `${domainKey}\t${quote(label ?? '(no string)')}\tfallback\tno clip map entry`;
  }
  const row = manifest[asciiKey];
  if (!row?.file) {
    return `${domainKey}\t${quote(label ?? '(no string)')}\tfallback\t${asciiKey} is not in the manifest`;
  }
  if (!label) {
    return `${domainKey}\t(no string)\tclip\t${row.file}\tspoken ${quote(row.text ?? '')}`;
  }
  if (row.text !== label) {
    return `${domainKey}\t${quote(label)}\tclip-text-differs\t${row.file}\tspoken ${quote(row.text ?? '')}`;
  }
  return `${domainKey}\t${quote(label)}\tclip\t${row.file}`;
}

async function sourceTexts(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await sourceTexts(full)));
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.includes('.test.')) out.push(await readFile(full, 'utf8'));
  }
  return out;
}

const sourceBlob = (await sourceTexts(path.join(root, 'src'))).join('\n');
const literalClipKeys = [...sourceBlob.matchAll(/seedClipKey:\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
const resultClipKeys = [...sourceBlob.matchAll(/resultClipKey:\s*['"]([^'"]+)['"]/g)].map((match) => match[1]);
const liveKeys = categoryIds.flatMap((id) => {
  const clip = clipKeyed.get(id);
  if (clip) return [clip];
  if (unvoicedCategories.has(id)) return [];
  return [`cat.${id}`];
});
const answerKeys = answerIds.map((id) => `answer.${id}`);
const unusedNoPlayback = new Set(['ok.clip', 'ok.next']);
const retiredKeys = new Set(['cat.use', 'cat.food', 'domain.say']);
const reachable = [
  ...new Set([
    ...literalClipKeys,
    ...resultClipKeys,
    ...liveKeys,
    ...answerKeys,
    ...seedKeys,
    'result.line',
    'prompt.what',
    'confirm.right',
    'partner.register',
    'partner.replay',
    'partner.next',
    'home.hello',
    'home.ask',
  ]),
]
  .filter((key) => !unusedNoPlayback.has(key) && !retiredKeys.has(key) && !unvoicedSeeds.has(key))
  .filter((key) => !(key.startsWith('cat.') && unvoicedCategories.has(key.slice(4))))
  .sort();
if (process.env.NIVAD_REQUIRE_ABSENT) {
  const absent = process.env.NIVAD_REQUIRE_ABSENT;
  const asciiKey = ascii.get(absent);
  if (asciiKey && manifest[asciiKey]) delete manifest[asciiKey];
  else errors.push(`${absent}: injected missing clip`);
}

console.log('manifest-files');
for (const [key, row] of rows) console.log(`${key}\t${row.file}`);
console.log('live-categories');
for (const key of liveKeys) console.log(describe(key));
console.log('seed-items');
for (const key of seedKeys) console.log(describe(key));
console.log('reachable-spoken');
for (const key of reachable) console.log(describe(key));
console.log('answer-backs');
for (const key of answerKeys) console.log(describe(key));
console.log('retired-manifest-rows');
for (const key of ['cat.use', 'cat.food', 'domain.say']) console.log(describe(key));
console.log('unused-no-active-mp3-path');
for (const key of ['ok.clip', 'ok.next']) console.log(`${describe(key)}\tunused\tno-active-mp3-path`);
if (orphans.length > 0) {
  errors.push('orphan mp3s found');
  console.log('orphan-mp3');
  for (const name of orphans) console.log(name);
}
const domainIds = ['person', 'activities', 'body', 'today', 'needs', 'say'];
if (!domainIds.every((id) => categoryIds.includes(id))) errors.push('the six domains are not all declared');
if (seedKeys.length !== 35) errors.push(`expected 35 seed items, found ${seedKeys.length}`);
if (answerIds.length !== 4) errors.push(`expected 4 answer-backs, found ${answerIds.length}`);
let answerClips = 0;
for (const id of answerIds) {
  const domainKey = `answer.${id}`;
  const asciiKey = ascii.get(domainKey);
  const label = strings.get(domainKey);
  if (!asciiKey) {
    errors.push(`${domainKey} has no clip map entry`);
    continue;
  }
  const row = manifest[asciiKey];
  if (!row?.file) {
    errors.push(`${domainKey} is missing from the manifest`);
    continue;
  }
  if (!label || row.text !== label) {
    errors.push(`${domainKey} manifest text does not match the Marathi string`);
    continue;
  }
  answerClips += 1;
}
if (answerClips !== 4) errors.push(`expected 4 bundled answer-back clips, found ${answerClips}`);

const missingBuiltIn = reachable.filter((key) => {
  const line = describe(key);
  if (line.includes('\tfallback\t') || line.includes('clip-text-differs')) return true;
  const asciiKey = ascii.get(key);
  const file = asciiKey ? manifest[asciiKey]?.file : '';
  return !file || missingFiles.has(file);
});
console.log('audio-reachability: ' + (missingBuiltIn.length === 0 ? 'PASS' : 'FAIL'));
console.log('text-only-categories');
for (const id of unvoicedCategories) console.log(`cat.${id}\ttext-only\tno bundled clip for the live label`);
console.log('unvoiced-bad-day');
console.log(`${strings.get('badDay.family') ?? 'घरच्यांना बोलवा'}\ttouch-only\tno clip whose spoken text names the family`);
if (errors.length > 0 || missingBuiltIn.length > 0) {
  if (errors.length > 0) console.error(errors.join('\n'));
  if (missingBuiltIn.length > 0) {
    console.error(`built-in clips are not 1-to-1 reachable: ${missingBuiltIn.join(', ')}`);
  }
  console.error('verify-marathi-clips: FAIL');
  process.exit(1);
}

console.log(
  `verify-marathi-clips: PASS files=${rows.length} orphans=${orphans.length} categories=${categoryIds.length} seeds=${seedKeys.length} answerBacks=${answerClips}`,
);
