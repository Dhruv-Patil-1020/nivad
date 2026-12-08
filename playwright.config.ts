import { defineConfig, type Project } from '@playwright/test';
import path from 'node:path';

const audioDir = path.resolve('tests/fixtures/audio');

function fakeAudio(name: string): string[] {
  return [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${path.join(audioDir, name)}%noloop`,
    '--autoplay-policy=no-user-gesture-required',
  ];
}

function micProject(name: string, file: string, wav: string, grep?: RegExp): Project {
  return {
    name,
    testMatch: new RegExp(`${file}\\.spec\\.ts`),
    ...(grep ? { grep } : {}),
    use: {
      baseURL: 'http://localhost:4173',
      permissions: ['microphone'],
      launchOptions: { args: fakeAudio(wav) },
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

export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    channel: 'chrome',
  },
  projects: [
    {
      name: 'default',
      testIgnore: /mic-.*\.spec\.ts|filter-unavailable\.spec\.ts/,
      use: {
        baseURL: 'http://localhost:4173',
        permissions: ['microphone'],
        launchOptions: {
          args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
        },
      },
    },
    micProject('mic-spike', 'mic-debug', 'ha-burst.wav'),
    micProject('mic-ha', 'mic-ha', 'ha-burst.wav'),
    micProject('mic-ha-off', 'mic-ha-off', 'ha-repeat.wav'),
    micProject('mic-haha', 'mic-haha', 'ha-ha.wav'),
    micProject('mic-silence', 'mic-silence', 'silence.wav'),
    micProject('mic-tv', 'mic-tv', 'tv-babble.wav'),
    micProject('mic-yamnet', 'mic-yamnet', 'heldout-ha.wav', /@yamnet-accept/),
    micProject('mic-yamnet-reject', 'mic-yamnet', 'music-distractor.wav', /@yamnet-reject/),
    micProject('mic-reject', 'mic-reject', 'music-distractor.wav'),
    micProject('mic-personal', 'mic-personal', 'heldout-ha.wav', /@personal-match/),
    micProject('mic-personal-mismatch', 'mic-personal', 'mismatch-speech.wav', /@personal-mismatch/),
    {
      ...micProject('filter-unavailable', 'filter-unavailable', 'tv-babble.wav'),
      metadata: { consoleErrorAllow: ['models/yamnet'] },
    },
    {
      name: 'mic-denied',
      grep: /@nomic/,
      testMatch: /mic-denied\.spec\.ts/,
      use: {
        baseURL: 'http://localhost:4173',
        permissions: [],
      },
    },
    {
      name: 'docker',
      testIgnore: /mic-.*\.spec\.ts|filter-unavailable\.spec\.ts/,
      use: {
        baseURL: 'http://localhost:3000',
        permissions: ['microphone'],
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
            timeout: 180_000,
          },
          // A full run includes the docker project. A named --project filter does not.
          ...(namedProject
            ? []
            : [
                {
                  command: 'docker compose up --build',
                  url: 'http://localhost:3000',
                  reuseExistingServer: false,
                  timeout: 180_000,
                },
              ]),
        ],
      }),
});
