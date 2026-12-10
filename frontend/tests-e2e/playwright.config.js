const { defineConfig } = require('@playwright/test');
const path = require('path');

const FRONTEND_DIR = path.resolve(__dirname, '..');

// Os testes usam a API mockada (ver fixtures/api.js): o endereço do backend
// só precisa ser uma URL válida, pois nenhuma requisição /api sai do navegador.
// Para rodar contra o backend real, suba o backend e informe REACT_APP_BACKEND_URL
// no build, e rode os testes com E2E_REAL_API=1 (sem mocks).
module.exports = defineConfig({
  testDir: './tests',
  timeout: 60 * 1000,
  expect: { timeout: 10 * 1000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'test-results/html' }]],
  outputDir: 'test-results/artifacts',
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 360, height: 800 },
  },
  webServer: {
    // Sobe o app em modo dev (sempre o código atual). Não abre navegador.
    command: 'npm start',
    url: 'http://127.0.0.1:3000',
    cwd: FRONTEND_DIR,
    timeout: 240 * 1000,
    reuseExistingServer: true,
    env: {
      ...process.env,
      BROWSER: 'none',
      REACT_APP_BACKEND_URL: 'http://127.0.0.1:4173',
    },
  },
});
