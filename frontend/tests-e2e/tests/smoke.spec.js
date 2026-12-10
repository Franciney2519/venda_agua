// smoke.spec.js — o app sobe e as telas principais carregam sem erro.
//
// Cobre: (1) login renderiza; (2) login de admin abre o painel e as telas
// principais (Visão geral, Clientes, Estoque, Financeiro) carregam;
// (3) login de entregador abre o app mobile com a navegação inferior.
// Qualquer erro de JavaScript na página (pageerror) ou requisição /api
// com falha reprova o teste.

const { test, expect } = require('@playwright/test');
const { mockApi, loginAs } = require('../fixtures/api');

function watchErrors(page, errors) {
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('response', (res) => {
    if (res.url().includes('/api/') && res.status() >= 400) {
      errors.push(`api ${res.status()}: ${res.url()}`);
    }
  });
}

test.describe('boot e telas principais', () => {
  test('login renderiza em celular pequeno (360px)', async ({ page }) => {
    const errors = [];
    watchErrors(page, errors);
    await mockApi(page, { role: 'admin' });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    await expect(page.getByTestId('login-email-input')).toBeVisible();
    await expect(page.getByTestId('login-password-input')).toBeVisible();
    await expect(page.getByTestId('login-submit-button')).toBeVisible();
    // No celular a arte lateral com a marca é oculta pelo CSS (.login-art),
    // então o que identifica a tela é o título do formulário.
    await expect(page.getByText('Acesse sua operação')).toBeVisible();
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('admin: painel e telas principais carregam', async ({ page }) => {
    const errors = [];
    watchErrors(page, errors);
    await mockApi(page, { role: 'admin' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await loginAs(page, 'admin');

    // Visão geral
    await expect(page.getByText('Olá, Diane')).toBeVisible();

    // Clientes
    await page.goto('/clientes');
    await expect(page.getByText('Adriano Jorge')).toBeVisible();
    await expect(page.getByText('Maria Silva')).toBeVisible();

    // Estoque
    await page.goto('/estoque');
    await expect(page.getByText('Minalar 20L')).toBeVisible();

    // Financeiro
    await page.goto('/financeiro');
    await expect(page.getByRole('heading', { name: 'Financeiro' })).toBeVisible();

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('entregador: app mobile abre com as abas', async ({ page }) => {
    const errors = [];
    watchErrors(page, errors);
    await mockApi(page, { role: 'driver' });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await expect(page.getByTestId('mobile-driver-app')).toBeVisible();
    await expect(page.getByTestId('mob-tab-rota')).toBeVisible();
    await expect(page.getByTestId('mob-tab-diario')).toBeVisible();
    await expect(page.getByTestId('mob-tab-caixa')).toBeVisible();
    await expect(page.getByTestId('mob-tab-despesas')).toBeVisible();
    await expect(page.getByTestId('mob-tab-mais')).toBeVisible();
    await expect(page.getByTestId('mob-title')).toHaveText('Rota de hoje');

    expect(errors, errors.join('\n')).toEqual([]);
  });
});
