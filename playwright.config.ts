import { defineConfig } from '@playwright/test';

// webServer is global in Playwright. Omit it when the run is only the docker
// project, which loads the app from the container on port 3000.
const dockerOnly = process.argv.some(
  (arg, index) =>
    arg === '--project=docker' || (arg === '--project' && process.argv[index + 1] === 'docker'),
);

export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    channel: 'chrome',
  },
  projects: [
    {
      name: 'default',
      use: {
        baseURL: 'http://localhost:4173',
        permissions: ['microphone'],
        launchOptions: {
          args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
        },
      },
    },
    {
      name: 'docker',
      use: {
        baseURL: 'http://localhost:3000',
      },
    },
  ],
  ...(dockerOnly
    ? {}
    : {
        webServer: {
          command: 'npm run build && npm run preview',
          url: 'http://localhost:4173',
          reuseExistingServer: true,
          timeout: 180_000,
        },
      }),
});
