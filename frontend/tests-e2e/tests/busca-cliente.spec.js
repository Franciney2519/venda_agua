// busca-cliente.spec.js — campo "Buscar cliente para adicionar à rota".
//
// Relato do Franciney (22/12): ao tocar no campo de busca da rota, nada
// aparecia e não ficava claro se era para adicionar cliente ou só procurar.
// Agora focar no campo (mesmo vazio) lista os clientes fora da rota para
// adicionar com um toque; digitando, filtra.

const { test, expect } = require('@playwright/test');
const { mockApi, loginAs } = require('../fixtures/api');

async function startRoute(page) {
  await page.getByTestId('mob-start-planned-button').first().click();
  await page.getByRole('button', { name: 'Iniciar Rota 12', exact: true }).click();
  await expect(page.getByTestId('mob-trip-banner')).toContainText('Rota em execução');
}

test.describe('busca de cliente para adicionar à rota', () => {
  test('focar no campo vazio mostra clientes fora da rota; tocar adiciona e abre o lançamento', async ({ page }) => {
    await mockApi(page, { role: 'driver' });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');
    await startRoute(page);

    const input = page.getByTestId('mob-search-input');
    await expect(input).toHaveAttribute('placeholder', /adicionar à rota/);
    await expect(page.getByTestId('mob-off-route')).toHaveCount(0);

    // Foco com campo vazio: lista quem está fora da rota (João Pereira, c3),
    // sem repetir quem já está nela (c1, c2).
    await input.click();
    await expect(page.getByTestId('mob-off-route')).toBeVisible();
    await expect(page.getByTestId('mob-off-route')).toContainText('Adicionar à rota');
    await expect(page.getByTestId('mob-picker-row-c3')).toBeVisible();
    await expect(page.getByTestId('mob-picker-row-c1')).toHaveCount(0);
    await expect(page.getByTestId('mob-picker-row-c2')).toHaveCount(0);

    // Tocar adiciona à rota e já abre o lançamento dele.
    await page.getByTestId('mob-picker-row-c3').click();
    await expect(page.getByTestId('mob-launch-panel')).toBeVisible();
    await expect(page.getByTestId('mob-launch-panel')).toContainText('João Pereira');
  });

  test('digitar filtra as sugestões; ESC e tocar fora fecham a lista', async ({ page }) => {
    await mockApi(page, { role: 'driver' });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');
    await startRoute(page);

    const input = page.getByTestId('mob-search-input');
    await input.click();
    await input.fill('pereira');
    await expect(page.getByTestId('mob-picker-row-c3')).toBeVisible();

    await input.fill('ninguem-com-esse-nome');
    await expect(page.getByTestId('mob-picker-row-c3')).toHaveCount(0);
    await expect(page.getByTestId('mob-off-route')).toContainText('Nenhum cliente fora da rota');

    // ESC limpa e fecha.
    await input.press('Escape');
    await expect(input).toHaveValue('');
    await expect(page.getByTestId('mob-off-route')).toHaveCount(0);

    // Tocar fora também fecha, sem apagar a rota.
    await input.click();
    await expect(page.getByTestId('mob-off-route')).toBeVisible();
    await page.getByTestId('mob-trip-banner').click();
    await expect(page.getByTestId('mob-off-route')).toHaveCount(0);
  });

  for (const vp of [{ name: 'celular-360', width: 360, height: 800 }, { name: 'tablet-768', width: 768, height: 1024 }, { name: 'desktop-1280', width: 1280, height: 800 }]) {
    test(`lista de adicionar sem rolagem horizontal (${vp.name})`, async ({ page }) => {
      await mockApi(page, { role: 'driver' });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await loginAs(page, 'driver');
      await startRoute(page);
      await page.getByTestId('mob-search-input').click();
      await expect(page.getByTestId('mob-off-route')).toBeVisible();
      const overflow = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 1);
      await page.screenshot({ path: `test-results/screenshots/busca-cliente-${vp.name}.png` });
    });
  }
});
