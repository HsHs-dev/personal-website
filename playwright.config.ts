import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Locally: the browser suite in your own Chrome. On GitHub (the "Browsers" workflow, ENGINES=1): the
// same suite in Chromium, Firefox, WebKit (Safari's engine) and Microsoft Edge, plus the screenshot matrix (MATRIX=1).
const engines = !!process.env.ENGINES;

export default defineConfig({
  testDir: './tests/browser',
  outputDir: engines ? 'test-results-ci' : join(tmpdir(), 'hds-door-test-results'),
  workers: 1,
  timeout: 240_000,
  reporter: engines ? [['list'], ['json', { outputFile: 'test-results-ci/report.json' }]] : 'list',
  use: { ...(engines ? {} : { channel: 'chrome' }), baseURL: 'http://127.0.0.1:5176', viewport: { width: 1440, height: 1100 } },
  projects: engines
    ? [{ name: 'chromium', use: { browserName: 'chromium', channel: 'chromium' } } /* the full browser in new headless mode: the bare headless shell stalls animation frames and screenshots under software 3D */, {
        name: 'firefox',
        // A headless Linux runner has no GPU, and Firefox refuses WebGL there unless told to use its
        // software path, so the 3D hall would never be tested in Firefox.
        use: { browserName: 'firefox', headless: !process.env.HEADED_FIREFOX, launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false, 'webgl.enable-webgl2': true, 'layers.acceleration.disabled': true } } },
      }, { name: 'webkit', use: { browserName: 'webkit' } }, { name: 'edge', use: { browserName: 'chromium', channel: 'msedge' } }]
    : undefined,
  webServer: { command: 'npm run dev -- --host 127.0.0.1 --port 5176 --strictPort', url: 'http://127.0.0.1:5176', reuseExistingServer: false },
});
