/**
 * Copy the installed MediaPipe audio Wasm next to the app and download YAMNet.
 *
 *   npm run setup:yamnet
 *
 * Runtime loads only public/models/yamnet/ via resolvePublicPath(). This script
 * is the only place that contacts the model host.
 */
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite';
const MIN_MODEL_BYTES = 3 * 1024 * 1024;
const WASM_FILES = ['audio_wasm_internal.js', 'audio_wasm_internal.wasm'];

function packageRoot() {
  const entry = require.resolve('@mediapipe/tasks-audio');
  let dir = dirname(entry);
  for (let hop = 0; hop < 4; hop += 1) {
    if (existsSync(join(dir, 'package.json')) && existsSync(join(dir, 'wasm'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error('Could not find @mediapipe/tasks-audio. Install it, then run this again.');
}

function copyWasm(root) {
  const source = join(root, 'wasm');
  const dest = join('public', 'models', 'yamnet', 'wasm');
  mkdirSync(dest, { recursive: true });
  for (const name of WASM_FILES) {
    const from = join(source, name);
    if (!existsSync(from)) throw new Error(`Missing ${from}`);
    cpSync(from, join(dest, name));
  }
  return dest;
}

async function ensureModel() {
  const dest = join('public', 'models', 'yamnet', 'yamnet.tflite');
  mkdirSync(join('public', 'models', 'yamnet'), { recursive: true });
  if (existsSync(dest) && statSync(dest).size > MIN_MODEL_BYTES) {
    console.log(`yamnet.tflite already present (${statSync(dest).size} bytes)`);
    return dest;
  }
  const response = await fetch(MODEL_URL);
  if (!response.ok) throw new Error(`YAMNet download failed: ${response.status} ${response.statusText}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length <= MIN_MODEL_BYTES) {
    throw new Error(`yamnet.tflite is ${bytes.length} bytes; expected more than ${MIN_MODEL_BYTES}.`);
  }
  writeFileSync(dest, bytes);
  console.log(`Downloaded yamnet.tflite (${bytes.length} bytes)`);
  return dest;
}

const root = packageRoot();
const wasmDir = copyWasm(root);
const model = await ensureModel();
const wasmBytes = statSync(join(wasmDir, 'audio_wasm_internal.wasm')).size;
console.log(`Wasm ${wasmBytes} bytes in ${wasmDir}`);
console.log(`Model ${statSync(model).size} bytes at ${model}`);
if (wasmBytes < 1000 || statSync(model).size <= MIN_MODEL_BYTES) {
  throw new Error('YAMNet assets are incomplete.');
}
