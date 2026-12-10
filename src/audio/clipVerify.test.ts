import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const script = path.resolve('scripts/verify-marathi-clips.mjs');

function run(extra: NodeJS.ProcessEnv = {}) {
  return spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    env: { ...process.env, ...extra },
  });
}

describe('verify-marathi-clips', () => {
  it('passes the reachable spoken set and keeps rights blocked', () => {
    const result = run();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('audio-reachability: PASS');
    expect(result.stdout).not.toContain('BLOCKED');
    expect(result.stdout).toContain('घरच्यांना बोलवा');
  });

  it('exits non-zero when a required clip is missing', () => {
    const result = run({ NIVAD_REQUIRE_ABSENT: 'prompt.what' });
    expect(result.status).not.toBe(0);
    expect(`${result.stdout}\n${result.stderr}`).toContain('prompt.what');
    expect(result.stdout).toContain('audio-reachability: FAIL');
    expect(result.stdout).not.toContain('BLOCKED');
  });

  it('fails when the reachable seed clip item_stick is absent', () => {
    const result = run({ NIVAD_REQUIRE_ABSENT: 'seed.use.stick' });
    expect(result.status, result.stdout).not.toBe(0);
    expect(result.stdout).toContain('audio-reachability: FAIL');
    expect(`${result.stdout}\n${result.stderr}`).toContain('seed.use.stick');
  });

  it('fails when another reachable seed clip, item_water, is absent', () => {
    const result = run({ NIVAD_REQUIRE_ABSENT: 'seed.food.water' });
    expect(result.status, result.stdout).not.toBe(0);
    expect(result.stdout).toContain('audio-reachability: FAIL');
    expect(`${result.stdout}\n${result.stderr}`).toContain('seed.food.water');
  });

  it('fails when a required manifest mp3 is missing from disk', () => {
    const result = run({ NIVAD_OMIT_FILE: 'item_water.mp3' });
    expect(result.status, result.stdout).not.toBe(0);
    expect(result.stdout).toContain('audio-reachability: FAIL');
    expect(`${result.stdout}\n${result.stderr}`).toContain('item_water.mp3');
  });
});
