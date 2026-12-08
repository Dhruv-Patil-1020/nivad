/**
 * Every public/audio/mr/manifest.json row must name a non-empty mp3
 * beside that file. Live labels with no row are printed as fallbacks.
 * A fallback does not fail: browser TTS or a tone is the shipped path
 * until a native clip is added.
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
const seedKeys = [...seedSrc.matchAll(/key:\s*'([^']+)'/g)].map((match) => match[1]);
const answerList = answersSrc.match(/answerBackIds\s*=\s*\[([^\]]+)\]/);
const answerIds = answerList ? [...answerList[1].matchAll(/'([^']+)'/g)].map((match) => match[1]) : [];

const errors = [];
if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
  errors.push('manifest.json must be an object');
}
const rows = manifest && typeof manifest === 'object' ? Object.entries(manifest) : [];
rows.sort((a, b) => a[0].localeCompare(b[0]));
const named = new Set();

for (const [key, row] of rows) {
  const file = row && typeof row.file === 'string' ? row.file : '';
  if (!file.endsWith('.mp3') || file.includes('/') || file.includes('\\') || file !== path.basename(file)) {
    errors.push(`${key}: file must be a bare .mp3 name`);
    continue;
  }
  named.add(file);
  const filePath = path.join(audioDir, file);
  try {
    const info = await stat(filePath);
    if (!info.isFile() || info.size <= 0) errors.push(`${key}: ${file} is empty or not a file`);
  } catch {
    errors.push(`${key}: missing ${file}`);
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

const liveKeys = categoryIds.map((id) => `cat.${id}`);
const sharedKeys = ['prompt.what', 'cat.else', 'nav.back', 'confirm.right', 'ok.clip', 'ok.next', 'clip.want', 'clip.call', 'clip.say'];
const answerKeys = answerIds.map((id) => `answer.${id}`);

console.log('manifest-files');
for (const [key, row] of rows) console.log(`${key}\t${row.file}`);
console.log('live-categories');
for (const key of liveKeys) console.log(describe(key));
console.log('seed-items');
for (const key of seedKeys) console.log(describe(key));
console.log('shared-phrases');
for (const key of sharedKeys) console.log(describe(key));
console.log('answer-backs');
for (const key of answerKeys) console.log(describe(key));
console.log('retired-manifest-rows');
for (const key of ['cat.use', 'cat.food']) console.log(describe(key));
if (orphans.length > 0) {
  console.log('orphan-mp3');
  for (const name of orphans) console.log(name);
}
if (categoryIds.length !== 6) errors.push(`expected 6 category ids, found ${categoryIds.length}`);
if (seedKeys.length !== 19) errors.push(`expected 19 seed items, found ${seedKeys.length}`);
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

if (errors.length > 0) {
  console.error(errors.join('\n'));
  console.error(`verify-marathi-clips: FAIL ${errors.length}`);
  process.exit(1);
}

console.log(
  `verify-marathi-clips: PASS files=${rows.length} orphans=${orphans.length} categories=${categoryIds.length} seeds=${seedKeys.length} answerBacks=${answerClips}`,
);
