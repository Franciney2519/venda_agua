// responsivo.spec.js — layout em celular pequeno, tablet e desktop.
//
// Para cada largura, abre as telas principais e verifica:
//   (1) não há rolagem horizontal (nada estourando a largura da tela);
//   (2) os elementos principais estão visíveis;
//   (3) salva um print da tela em test-results/screenshots/ para revisão visual.
//
// Larguras: 360px (celular pequeno), 768px (tablet), 1280px (desktop).

const { test, expect } = require('@playwright/test');
const { mockApi, loginAs } = require('../fixtures/api');
const fs = require('fs');
const path = require('path');

const VIEWPORTS = [
  { name: 'celular-360', width: 360, height: 800 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1280', width: 1280, height: 800 },
];

async function expectNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return { scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth };
  });
  expect(
    overflow.scrollWidth,
    `${label}: rolagem horizontal (scrollWidth ${overflow.scrollWidth} > innerWidth ${overflow.innerWidth})`,
  ).toBeLessThanOrEqual(overflow.innerWidth + 1);
}

async function shot(page, name) {
  const dir = path.resolve(__dirname, '..', 'test-results', 'screenshots');
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: false });
}

for (const vp of VIEWPORTS) {
  test.describe(`layout ${vp.name}`, () => {
    test(`login sem rolagem horizontal (${vp.width}px)`, async ({ page }) => {
      await mockApi(page, { role: 'admin' });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByTestId('login-submit-button')).toBeVisible();
      await expectNoHorizontalOverflow(page, 'login');
      await shot(page, `${vp.name}-login`);
    });

    test(`app do entregador sem rolagem horizontal (${vp.width}px)`, async ({ page }) => {
      await mockApi(page, { role: 'driver' });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await loginAs(page, 'driver');
      await expect(page.getByTestId('mobile-driver-app')).toBeVisible();
      await expectNoHorizontalOverflow(page, 'app entregador (rota)');
      await shot(page, `${vp.name}-entregador-rota`);

      // Aba Diário também precisa caber na largura.
      await page.getByTestId('mob-tab-diario').click();
      await expectNoHorizontalOverflow(page, 'app entregador (diário)');
      await shot(page, `${vp.name}-entregador-diario`);
    });

    test(`painel admin sem rolagem horizontal (${vp.width}px)`, async ({ page }) => {
      await mockApi(page, { role: 'admin' });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await loginAs(page, 'admin');
      await expect(page.getByText('Olá, Diane')).toBeVisible();
      await expectNoHorizontalOverflow(page, 'admin (visão geral)');
      await shot(page, `${vp.name}-admin-dashboard`);

      await page.goto('/clientes');
      await expect(page.getByText('Adriano Jorge')).toBeVisible();
      await expectNoHorizontalOverflow(page, 'admin (clientes)');
      await shot(page, `${vp.name}-admin-clientes`);
    });
  });
}
