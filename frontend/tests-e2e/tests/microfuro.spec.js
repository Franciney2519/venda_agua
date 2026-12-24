// microfuro.spec.js — MF lançado é troca já feita no cliente (23/12/2026).
//
// O entregador pediu para tirar a pergunta "o que foi decidido?" do
// lançamento: quando lança o microfuro, a troca já está sendo feita.
// Sem sobra na carga, o lançamento bloqueia pedindo um galão a mais.

const { test, expect } = require('@playwright/test');
const { mockApi, loginAs, todayISO } = require('../fixtures/api');

function viagensFixture(cargaTotal) {
  return [{
    id: 'v1', numero: 12, turno: 1, date: todayISO(), status: 'execucao',
    codigo_viagem: 'HOJE001', carga_total: cargaTotal,
    carga_items: [{ brand: 'Minalar', quantity: cargaTotal }],
    rotas: [{
      id: 'r1', numero: 1, clientes: [
        { id: 'c1', name: 'Adriano Jorge', brand: 'Minalar', sale_type: 'exchange', quantity: 2, status: 'pendente', notes: '' },
        { id: 'c2', name: 'Maria Silva', brand: 'Água Boa', sale_type: 'exchange', quantity: 1, status: 'pendente', notes: '' },
      ],
    }],
  }];
}

async function abrirLancamento(page) {
  await page.getByTestId('mob-order-launch-c1').click();
  await expect(page.getByTestId('mob-launch-panel')).toBeVisible();
  // 2 galões pedidos: 1 bom + 1 com microfuro.
  await page.getByTestId('mob-mf-0-plus').click();
  await expect(page.getByTestId('mob-mf-0-value')).toHaveText('1');
}

test.describe('microfuro sem pergunta de decisão', () => {
  test('lança MF direto como troca feita, sem opções', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    const { state } = await mockApi(page, { role: 'driver', viagens: viagensFixture(40) });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');
    await abrirLancamento(page);

    // Nada de pergunta nem botões de decisão.
    await expect(page.getByTestId('mob-mf-decision')).toHaveCount(0);
    await expect(page.getByTestId('mob-mf-swap')).toHaveCount(0);
    await expect(page.getByTestId('mob-mf-refused')).toHaveCount(0);
    await expect(page.getByTestId('mob-mf-reschedule')).toHaveCount(0);
    await expect(page.getByText('o que foi decidido?')).toHaveCount(0);
    await expect(page.getByTestId('mob-mf-swap-note')).toContainText('troca feita agora no cliente');

    // Continua sem precisar decidir nada; total cobra o galão da troca.
    await expect(page.getByTestId('mob-launch-next')).toBeEnabled();
    await page.getByTestId('mob-launch-next').click();
    await expect(page.getByTestId('mob-launch-total')).toContainText('10,50');
    await page.getByTestId('mob-pay-pix').click();
    await page.getByTestId('mob-launch-next').click();

    const canvas = page.getByTestId('signature-canvas');
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(box.x + box.width * (0.2 + i * 0.05), box.y + box.height * (0.5 + (i % 2 === 0 ? 0.15 : -0.15)), { steps: 2 });
    }
    await page.mouse.up();
    await page.getByTestId('signature-save').click();

    await expect(page.getByTestId('mob-toast')).toContainText(/Entrega Nº \d+ registrada/);
    expect(state.entries[0].mf_plan).toBe('swap');
    expect(state.entries[0].items[0].mf_quantity).toBe(1);
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('sem sobra na carga, bloqueia pedindo um galão a mais', async ({ page }) => {
    // Carga de 3: Adriano pede 2 e Maria pede 1. Com MF, a troca usa
    // 1 bom + 2 da troca + 1 da Maria = 4 > 3: não tem sobra.
    await mockApi(page, { role: 'driver', viagens: viagensFixture(3) });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');
    await abrirLancamento(page);

    await expect(page.getByTestId('mob-mf-no-spare')).toContainText('não tem sobra para trocar o galão com microfuro agora');
    await expect(page.getByTestId('mob-mf-no-spare')).toContainText('galão a mais na carga');
    await expect(page.getByTestId('mob-launch-next')).toBeDisabled();
    await expect(page.getByTestId('mob-launch-next')).toContainText('Sem sobra na carga');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
