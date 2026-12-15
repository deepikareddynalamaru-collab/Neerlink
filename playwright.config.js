const { defineConfig } = require('@playwright/test');

const baseURL = 'http://127.0.0.1:5179';
const api = 'http://127.0.0.1:5019/api/v1';

module.exports = defineConfig({
  testDir: './e2e',
  workers: 1,
  forbidOnly: !!process.env.CI,
  timeout: 60000,
  expect: { timeout: 10000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: [
    {
      command: 'node server/src/server.js',
      env: { USE_IN_MEMORY_DB: 'true', NODE_ENV: 'test', PORT: '5019',
        CLIENT_URL: baseURL, SMTP_HOST: '', CLOUDINARY_CLOUD_NAME: '' },
      url: api + '/health',
      timeout: 180000,
    },
    {
      command: 'npm run dev --prefix client -- --host 127.0.0.1 --port 5179 --strictPort',
      env: { VITE_API_URL: api },
      url: baseURL,
      timeout: 90000,
    },
  ],
});
