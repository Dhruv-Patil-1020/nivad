/**
 * Records the real Nivad app and assembles a YouTube demo.
 * Playwright drives Chrome. Piper (Lessac, open source) speaks the English lines.
 * ffmpeg joins the cards, the app recording, the Marathi clips, and the captions.
 *
 * Requires the app at http://127.0.0.1:3000 and scripts/tts/.venv.
 * Output: ~/Desktop/nivad-record/nivad-demo.mp4
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '..');
const work = '/tmp/nivad-demo-build';
const outDir = path.join(homedir(), 'Desktop', 'nivad-record');
const outFile = path.join(outDir, 'nivad-demo.mp4');
const srtFile = path.join(outDir, 'nivad-demo.srt');
const python = path.join(root, 'scripts/tts/.venv/bin/python');
const voice = path.join(root, 'scripts/tts/.cache/en_US-lessac-medium.onnx');
const appUrl = 'http://127.0.0.1:3000/';
const cardsUrl = 'file://' + path.join(outDir, 'cards.html');
const clipsDir = path.join(root, 'public/audio/mr');

const lines = [
  { id: 'card1', text: 'He understood us.' },
  { id: 'card2', text: 'He could not say the word.' },
  { id: 'card3', text: 'We guessed.' },
  {
    id: 'home',
    text: 'Nivad speaks his own things in Marathi, one at a time. A tap, or one short sound, marks a possible choice.',
  },
  { id: 'result', text: 'The family still confirms. Only then does it count.' },
  { id: 'after', text: 'A no is respected. Stop ends it.' },
  { id: 'close', text: 'It runs with one command. No API key. No account.' },
];

mkdirSync(work, { recursive: true });
mkdirSync(outDir, { recursive: true });

function run(args, label) {
  const result = spawnSync(args[0], args.slice(1), { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`${label} failed\n${result.stderr || result.stdout}`);
  }
  return result.stdout.trim();
}

function durationOf(file) {
  return Number(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], file));
}

function speak(id, text) {
  const raw = path.join(work, `${id}.wav`);
  const norm = path.join(work, `${id}.norm.wav`);
  const py = `
from piper import PiperVoice
from piper.config import SynthesisConfig
import wave
voice = PiperVoice.load(${JSON.stringify(voice)})
with wave.open(${JSON.stringify(raw)}, "wb") as handle:
    voice.synthesize_wav(${JSON.stringify(text)}, handle, syn_config=SynthesisConfig(length_scale=1.02))
`;
  run([python, '-c', py], `piper ${id}`);
  run(
    ['ffmpeg', '-y', '-i', raw, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', norm],
    `loudnorm ${id}`,
  );
  return { id, text, file: norm, seconds: durationOf(norm) };
}

function stamp(seconds) {
  const ms = Math.round(seconds * 1000);
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const f = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(f).padStart(3, '0')}`;
}

function encodeStill(image, audio, seconds, dest) {
  run(
    [
      'ffmpeg', '-y',
      '-loop', '1', '-framerate', '30', '-i', image,
      '-i', audio,
      '-filter_complex', '[1:a]aresample=48000,aformat=channel_layouts=stereo,apad[a]',
      '-map', '0:v', '-map', '[a]',
      '-t', seconds.toFixed(3),
      '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18',
      '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2',
      dest,
    ],
    dest,
  );
}

const spoken = Object.fromEntries(lines.map((line) => [line.id, speak(line.id, line.text)]));
console.log('English lines ready');

const silence = path.join(work, 'mic-silence.wav');
run(
  ['ffmpeg', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', '180', '-c:a', 'pcm_s16le', silence],
  'silence',
);

const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${silence}%noloop`,
  ],
});

const cards = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const cardPage = await cards.newPage();
await cardPage.goto(cardsUrl);
const cardShots = [];
for (let i = 0; i < 3; i += 1) {
  const file = path.join(work, `card${i + 1}.png`);
  await cardPage.screenshot({ path: file });
  cardShots.push(file);
  await cardPage.keyboard.press('ArrowRight');
  await cardPage.waitForTimeout(100);
}
await cardPage.keyboard.press('End');
await cardPage.waitForTimeout(100);
const closeShot = path.join(work, 'close.png');
await cardPage.screenshot({ path: closeShot });
await cards.close();

const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  deviceScaleFactor: 1,
  recordVideo: { dir: work, size: { width: 1280, height: 720 } },
  permissions: ['microphone'],
});
await context.addInitScript(() => {
  const cues = [];
  window.__demoCues = cues;
  const urls = new WeakMap();
  let lastUrl = '';
  const origFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const response = await origFetch(input, init);
    const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
    const clean = url.split('?')[0];
    if (clean.includes('/audio/mr/') && clean.endsWith('.mp3')) lastUrl = clean;
    return response;
  };
  const origDecode = AudioContext.prototype.decodeAudioData;
  AudioContext.prototype.decodeAudioData = function (data) {
    const url = lastUrl;
    return Promise.resolve(origDecode.call(this, data)).then((buffer) => {
      urls.set(buffer, url);
      return buffer;
    });
  };
  const origStart = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    cues.push({
      ms: performance.now(),
      url: this.buffer ? urls.get(this.buffer) ?? '' : '',
    });
    return origStart.apply(this, args);
  };
});

const page = await context.newPage();
const openedAt = Date.now();
page.setDefaultTimeout(20_000);

async function mark(name) {
  const clock = await page.evaluate(() => ({ ms: performance.now(), origin: performance.timeOrigin }));
  return { name, ...clock };
}

try {
  await page.goto(appUrl);
  await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).waitFor();
  const home = await mark('home');
  await page.waitForTimeout(Math.ceil(spoken.home.seconds * 1000) + 400);
  await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).click();
  const error = page.getByRole('button', { name: 'स्पर्श वापरा' });
  if (await error.isVisible().catch(() => false)) await error.click();
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).waitFor();
  await page.getByText('ऐकतोय…').waitFor({ timeout: 8_000 }).catch(() => undefined);
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
  await page.getByRole('button', { name: 'काठी' }).waitFor();
  await page.getByText('ऐकतोय…').waitFor({ timeout: 8_000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'काठी' }).click();
  await page.getByRole('button', { name: 'हो' }).waitFor();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'हो' }).click();
  await page.locator('.result-line').waitFor();
  await page.waitForFunction(() => {
    const state = document.querySelector('.run')?.getAttribute('data-audio-state');
    if (state !== 'idle') {
      window.__idleSince = 0;
      return false;
    }
    if (!window.__idleSince) window.__idleSince = performance.now();
    return performance.now() - window.__idleSince > 700;
  });
  const result = await mark('result');
  await page.waitForTimeout(Math.ceil(spoken.result.seconds * 1000) + 500);
  await page.getByRole('button', { name: 'पुन्हा विचारा' }).click();
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).waitFor();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'वापरायची वस्तू' }).click();
  await page.getByRole('button', { name: 'काठी' }).waitFor();
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: 'काठी' }).click();
  await page.getByRole('button', { name: 'नाही' }).waitFor();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'नाही' }).click();
  await page.getByText('ठीक आहे, पुढे पाहू', { exact: true }).waitFor();
  await page.waitForTimeout(2200);
  await page.getByRole('button', { name: 'थांबा' }).click();
  await page.getByRole('button', { name: 'काय हवंय? — सुरू करा' }).waitFor();
  const after = await mark('after');
  await page.waitForTimeout(Math.ceil(spoken.after.seconds * 1000) + 600);
  const cues = await page.evaluate(() => window.__demoCues);
  const origin = home.origin;
  const video = page.video();
  await context.close();
  const appVideo = await video.path();
  await browser.close();

  const toVideoMs = (ms) => Math.max(0, origin + ms - openedAt);
  const homeAt = toVideoMs(home.ms) / 1000;
  const resultAt = toVideoMs(result.ms) / 1000;
  const afterAt = toVideoMs(after.ms) / 1000;

  const audioInputs = [];
  for (const cue of cues) {
    if (!cue.url.endsWith('.mp3')) continue;
    const file = path.join(clipsDir, path.basename(cue.url));
    audioInputs.push({ file, at: toVideoMs(cue.ms) / 1000 });
  }
  audioInputs.push({ file: spoken.home.file, at: homeAt });
  audioInputs.push({ file: spoken.result.file, at: resultAt });
  audioInputs.push({ file: spoken.after.file, at: afterAt });

  const mix = ['ffmpeg', '-y', '-i', appVideo];
  audioInputs.forEach((input) => mix.push('-i', input.file));
  const filters = ['[0:v]fps=30,scale=1280:720,format=yuv420p[v]'];
  const pads = [];
  audioInputs.forEach((input, index) => {
    const delay = Math.round(input.at * 1000);
    const tag = `a${index}`;
    filters.push(
      `[${index + 1}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${delay}|${delay}[${tag}]`,
    );
    pads.push(`[${tag}]`);
  });
  filters.push(
    `${pads.join('')}amix=inputs=${pads.length}:duration=longest:dropout_transition=0:normalize=0[a]`,
  );
  const appOut = path.join(work, 'app.mp4');
  mix.push(
    '-filter_complex', filters.join(';'),
    '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18',
    '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2',
    appOut,
  );
  run(mix, 'mix app');

  const cardFiles = [];
  let cardCursor = 0;
  const captions = [];
  for (let i = 0; i < 3; i += 1) {
    const line = spoken[`card${i + 1}`];
    const seconds = Math.max(line.seconds + 0.55, 3.4);
    const dest = path.join(work, `card${i + 1}.mp4`);
    encodeStill(cardShots[i], line.file, seconds, dest);
    cardFiles.push(dest);
    captions.push({ start: cardCursor, end: cardCursor + line.seconds, text: line.text });
    cardCursor += seconds;
  }
  const closeSeconds = Math.max(spoken.close.seconds + 1.1, 5);
  const closeMp4 = path.join(work, 'close.mp4');
  encodeStill(closeShot, spoken.close.file, closeSeconds, closeMp4);

  const appSeconds = durationOf(appOut);
  captions.push(
    { start: cardCursor + homeAt, end: cardCursor + homeAt + spoken.home.seconds, text: spoken.home.text },
    { start: cardCursor + resultAt, end: cardCursor + resultAt + spoken.result.seconds, text: spoken.result.text },
    { start: cardCursor + afterAt, end: cardCursor + afterAt + spoken.after.seconds, text: spoken.after.text },
    {
      start: cardCursor + appSeconds,
      end: cardCursor + appSeconds + spoken.close.seconds,
      text: spoken.close.text,
    },
  );

  const list = path.join(work, 'list.txt');
  writeFileSync(list, [...cardFiles, appOut, closeMp4].map((file) => `file '${file}'`).join('\n'));
  const joined = path.join(work, 'joined.mp4');
  run(['ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', joined], 'concat');

  const srt = captions
    .map((cue, index) => `${index + 1}\n${stamp(cue.start)} --> ${stamp(cue.end)}\n${cue.text}\n`)
    .join('\n');
  writeFileSync(path.join(work, 'demo.srt'), srt);
  writeFileSync(srtFile, srt);
  const ass = path.join(work, 'demo.ass');
  writeFileSync(
    ass,
    `[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Helvetica,28,&H00FFFFFF,&H000000FF,&H001B1B1C,&H64000000,-1,0,0,0,100,100,0,0,1,2,0,2,64,560,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${captions
  .map((cue) => {
    const start = stamp(cue.start).replace(',', '.').replace(/^00:/, '0:');
    const end = stamp(cue.end).replace(',', '.').replace(/^00:/, '0:');
    return `Dialogue: 0,${start.slice(0, -1)},${end.slice(0, -1)},Default,,0,0,0,,${cue.text}`;
  })
  .join('\n')}
`,
  );
  run(
    [
      'ffmpeg', '-y', '-i', joined,
      '-vf', `ass=${ass}`,
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18',
      '-c:a', 'copy', '-movflags', '+faststart',
      outFile,
    ],
    'subtitles',
  );

  const total = durationOf(outFile);
  console.log(`cues ${cues.length}`);
  console.log(`duration ${total.toFixed(2)}s`);
  console.log(outFile);
  if (total > 180) throw new Error(`Video is ${total.toFixed(1)}s, over the 180s limit`);
  for (const at of [1, cardCursor + 0.4, cardCursor + homeAt + 1, cardCursor + resultAt + 0.4]) {
    const frame = path.join(work, `frame-${Math.round(at)}.png`);
    run(['ffmpeg', '-y', '-ss', at.toFixed(2), '-i', outFile, '-frames:v', '1', frame], frame);
  }
} catch (error) {
  await page.screenshot({ path: path.join(work, 'failed.png') }).catch(() => undefined);
  await browser.close().catch(() => undefined);
  throw error;
}
