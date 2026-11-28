import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const srcRoot = path.resolve(import.meta.dirname, '..', 'src');
const extensions = new Set(['.ts', '.tsx', '.css']);

async function filesIn(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const found = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'test') continue;
      found.push(...(await filesIn(full)));
      continue;
    }
    if (!extensions.has(path.extname(entry.name))) continue;
    if (entry.name.includes('.test.')) continue;
    found.push(full);
  }
  return found;
}

function meaningfulLines(source) {
  let inBlock = false;
  let count = 0;
  for (const raw of source.split(/\r?\n/)) {
    let line = raw.trim();
    if (inBlock) {
      const end = line.indexOf('*/');
      if (end === -1) continue;
      inBlock = false;
      line = line.slice(end + 2).trim();
    }
    for (;;) {
      const start = line.indexOf('/*');
      if (start === -1) break;
      const end = line.indexOf('*/', start + 2);
      if (end === -1) {
        line = line.slice(0, start).trim();
        inBlock = true;
        break;
      }
      line = `${line.slice(0, start)} ${line.slice(end + 2)}`.trim();
    }
    if (line.startsWith('//')) continue;
    if (line.length === 0) continue;
    count += 1;
  }
  return count;
}

const files = (await filesIn(srcRoot)).sort();
let total = 0;
for (const file of files) {
  const lines = meaningfulLines(await readFile(file, 'utf8'));
  total += lines;
  console.log(`${String(lines).padStart(4)}  ${path.relative(srcRoot, file)}`);
}
console.log(`meaningful lines: ${total}`);
