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

function micProject(name: string, file: string, wav: string): Project {
  return {
    name,
    testMatch: new RegExp(`${file}\\.spec\\.ts`),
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
      testIgnore: /mic-.*\.spec\.ts/,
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
    micProject('mic-haha', 'mic-haha', 'ha-ha.wav'),
    micProject('mic-silence', 'mic-silence', 'silence.wav'),
    micProject('mic-tv', 'mic-tv', 'tv-babble.wav'),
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
      testIgnore: /mic-.*\.spec\.ts/,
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
