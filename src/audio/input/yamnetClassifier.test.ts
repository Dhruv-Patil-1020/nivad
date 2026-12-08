import { beforeEach, describe, expect, it, vi } from 'vitest';

const tasks = vi.hoisted(() => ({
  forAudioTasks: vi.fn(),
  createFromOptions: vi.fn(),
  classify: vi.fn(),
  close: vi.fn(),
}));

vi.mock('@mediapipe/tasks-audio', () => ({
  FilesetResolver: { forAudioTasks: tasks.forAudioTasks },
  AudioClassifier: { createFromOptions: tasks.createFromOptions },
}));

import {
  classifySlice,
  ensureYamnet,
  readingFromTop,
  resetYamnetForTests,
  topClassesFromResult,
  yamnetModelUrl,
  yamnetWasmUrl,
} from './yamnetClassifier';

describe('yamnet paths', () => {
  it('stays on local public files', () => {
    expect(yamnetWasmUrl()).toBe('/models/yamnet/wasm');
    expect(yamnetModelUrl()).toBe('/models/yamnet/yamnet.tflite');
    expect(yamnetWasmUrl()).not.toMatch(/^https?:/i);
    expect(yamnetModelUrl()).not.toMatch(/^https?:/i);
  });

  it('keeps the top three classes and marks a reject class', () => {
    const top = topClassesFromResult([
      {
        classifications: [
          {
            categories: [
              { categoryName: 'Cough', score: 0.7 },
              { categoryName: 'Speech', score: 0.4 },
              { categoryName: 'Cough', score: 0.2 },
              { categoryName: 'Silence', score: 0.3 },
              { categoryName: 'Music', score: 0.1 },
            ],
          },
        ],
      },
    ]);
    expect(top.map((row) => row.label)).toEqual(['Cough', 'Speech', 'Silence']);
    expect(readingFromTop(top, 'ready').rejected).toBe(true);
    expect(readingFromTop([{ label: 'Speech', score: 0.5 }], 'ready').rejected).toBe(false);
  });
});

describe('ensureYamnet', () => {
  beforeEach(() => {
    resetYamnetForTests();
    tasks.forAudioTasks.mockReset();
    tasks.createFromOptions.mockReset();
    tasks.classify.mockReset();
    tasks.close.mockReset();
  });

  it('classifies from the local model once it is ready', async () => {
    tasks.forAudioTasks.mockResolvedValue({ wasmLoaderPath: '/models/yamnet/wasm/audio_wasm_internal.js' });
    tasks.createFromOptions.mockResolvedValue({ classify: tasks.classify, close: tasks.close });
    tasks.classify.mockReturnValue([
      {
        classifications: [
          {
            categories: [
              { categoryName: 'Cough', score: 0.8 },
              { categoryName: 'Speech', score: 0.2 },
              { categoryName: 'Silence', score: 0.1 },
            ],
          },
        ],
      },
    ]);
    await expect(ensureYamnet()).resolves.toBe('ready');
    expect(tasks.forAudioTasks).toHaveBeenCalledWith('/models/yamnet/wasm');
    const options = tasks.createFromOptions.mock.calls[0]?.[1] as {
      baseOptions: { modelAssetPath: string };
    };
    expect(options.baseOptions.modelAssetPath).toBe('/models/yamnet/yamnet.tflite');
    expect(options.baseOptions.modelAssetPath).not.toMatch(/^https?:/i);
    const samples = new Float32Array(15600);
    samples.fill(0.2);
    const reading = classifySlice(samples, 16000);
    expect(reading.status).toBe('ready');
    expect(reading.topClass).toBe('Cough');
    expect(reading.top).toHaveLength(3);
    expect(reading.rejected).toBe(true);
  });

  it('does not call YAMNet for empty PCM and does not treat an empty class list as ready', async () => {
    tasks.forAudioTasks.mockResolvedValue({});
    tasks.createFromOptions.mockResolvedValue({ classify: tasks.classify, close: tasks.close });
    tasks.classify.mockReturnValue([{ classifications: [{ categories: [] }] }]);
    await ensureYamnet();
    const silent = classifySlice(new Float32Array(15_600));
    expect(silent).toMatchObject({ status: 'unavailable', fault: 'pcm', top: [] });
    expect(tasks.classify).not.toHaveBeenCalled();
    const voiced = new Float32Array(15_600);
    voiced.fill(0.2, 0, 4_000);
    const empty = classifySlice(voiced);
    expect(tasks.classify).toHaveBeenCalledTimes(1);
    expect(empty).toMatchObject({ status: 'unavailable', fault: 'empty', topClass: null, rejected: false });
    expect(empty.status).not.toBe('ready');
  });

  it('reports unavailable when the local files cannot be opened', async () => {
    tasks.forAudioTasks.mockRejectedValue(new Error('missing wasm'));
    await expect(ensureYamnet()).resolves.toBe('unavailable');
    expect(classifySlice(new Float32Array(8))).toMatchObject({ status: 'unavailable', rejected: false, top: [] });
  });
});
