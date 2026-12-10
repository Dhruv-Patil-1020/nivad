import { defineConfig, type Project } from '@playwright/test';
import path from 'node:path';

const audioDir = path.resolve('tests/fixtures/audio');

function fakeAudio(name: string, loop = false): string[] {
  // Default is one pass. A loop is only for the short हा train, whose next
  // pulse has to land inside whatever armed window the workers actually reach.
  const suffix = loop ? '' : '%noloop';
  return [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${path.join(audioDir, name)}${suffix}`,
    '--autoplay-policy=no-user-gesture-required',
  ];
}

function micProject(name: string, file: string, wav: string, grep?: RegExp, loop = false): Project {
  return {
    name,
    testMatch: new RegExp(`${file}\\.spec\\.ts`),
    ...(grep ? { grep } : {}),
    use: {
      baseURL: 'http://localhost:4173',
      permissions: ['microphone'],
      serviceWorkers: 'block',
      launchOptions: { args: fakeAudio(wav, loop) },
    },
  };
}

// webServer is global in Playwright. Omit it when the run is only the docker
// project, which loads the app from the container on port 3000.
const dockerOnly = process.argv.some(
  (arg, index) =>
    arg === '--project=docker' || (arg === '--project' && process.argv[index + 1] === 'docker'),
);
const namedProject = process.argv.some((arg) => arg.startsWith('--project'));

const previewUse = {
  baseURL: 'http://localhost:4173',
  permissions: ['microphone'],
  serviceWorkers: 'block' as const,
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
};

const uiSpecs =
  /mic-.*\.spec\.ts|filter-unavailable\.spec\.ts|filter-url\.spec\.ts|a11y\.spec\.ts|layout\.spec\.ts|offline-pwa\.spec\.ts|audio-recovery\.spec\.ts/;

export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    channel: 'chrome',
  },
  projects: [
    {
      name: 'default',
      testIgnore: uiSpecs,
      use: previewUse,
    },
    {
      name: 'a11y',
      testMatch: /a11y\.spec\.ts/,
      use: previewUse,
    },
    {
      name: 'layout',
      testMatch: /layout\.spec\.ts/,
      use: previewUse,
    },
    {
      name: 'offline-pwa',
      testMatch: /offline-pwa\.spec\.ts/,
      use: {
        ...previewUse,
        serviceWorkers: 'allow',
      },
    },
    micProject('mic-spike', 'mic-debug', 'ha-burst.wav'),
    micProject('mic-ha', 'mic-ha', 'ha-repeat.wav', undefined, true),
    micProject('mic-ha-off', 'mic-ha-off', 'ha-repeat.wav'),
    micProject('mic-haha', 'mic-haha', 'ha-repeat.wav', undefined, true),
    micProject('mic-silence', 'mic-silence', 'silence.wav'),
    micProject('mic-tv', 'mic-tv', 'tv-babble.wav'),
    micProject('mic-yamnet', 'mic-yamnet', 'heldout-ha.wav', /@yamnet-accept/),
    micProject('mic-yamnet-reject', 'mic-yamnet', 'music-distractor.wav', /@yamnet-reject/),
    micProject('mic-reject', 'mic-reject', 'music-distractor.wav'),
    {
      ...micProject('filter-url', 'filter-url', 'ha-repeat.wav', undefined, true),
      metadata: { consoleErrorAllow: ['models/yamnet'] },
    },
    {
      ...micProject('mic-personal', 'mic-personal', 'heldout-ha.wav', /@personal-match/),
      metadata: { consoleErrorAllow: ['models/yamnet'] },
    },
    {
      name: 'audio-recovery',
      testMatch: /audio-recovery\.spec\.ts/,
      metadata: { consoleErrorAllow: ['audio/mr'] },
      use: previewUse,
    },
    micProject('mic-personal-mismatch', 'mic-personal', 'mismatch-speech.wav', /@personal-mismatch/),
    {
      ...micProject('filter-unavailable', 'filter-unavailable', 'tv-babble.wav'),
      use: {
        ...micProject('filter-unavailable', 'filter-unavailable', 'tv-babble.wav').use,
        serviceWorkers: 'block',
      },
      metadata: { consoleErrorAllow: ['models/yamnet'] },
    },
    {
      name: 'mic-denied',
      grep: /@nomic/,
      testMatch: /mic-denied\.spec\.ts/,
      use: {
        baseURL: 'http://localhost:4173',
        permissions: [],
        serviceWorkers: 'block',
      },
    },
    {
      name: 'docker',
      testIgnore: /mic-.*\.spec\.ts|filter-unavailable\.spec\.ts|filter-url\.spec\.ts|offline-pwa\.spec\.ts|audio-recovery\.spec\.ts|track-gate\.spec\.ts|sw-manifest\.spec\.ts/,
      use: {
        baseURL: 'http://localhost:3000',
        permissions: ['microphone'],
        serviceWorkers: 'block',
        launchOptions: {
          args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
        },
      },
    },
  ],
  ...(dockerOnly
    ? {}
    : {
        webServer: [
          {
            command: 'npm run build && npm run preview',
            url: 'http://localhost:4173',
            reuseExistingServer: true,
            timeout: 300_000,
          },
          // A full run includes the docker project. A named --project filter does not.
          ...(namedProject
            ? []
            : [
                {
                  command: 'docker compose up --build',
                  url: 'http://localhost:3000',
                  reuseExistingServer: false,
                  timeout: 300_000,
                },
              ]),
        ],
      }),
});
