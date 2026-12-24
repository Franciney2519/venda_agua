// completo.spec.js — garrafão completo com valor negociado na hora.
//
// O entregador vende completo sem preço fixo e usava um produto gambiarra
// chamado "completo". A opção nativa agora aparece desde o início do
// lançamento, com o valor editável, sem precisar adicionar outro produto.

const { test, expect } = require('@playwright/test');
const { mockApi, loginAs, todayISO, CUSTOMERS } = require('../fixtures/api');

function viagensFixture() {
  return [{
    id: 'v1', numero: 12, turno: 1, date: todayISO(), status: 'execucao',
    codigo_viagem: 'HOJE001', carga_total: 40,
    carga_items: [{ brand: 'Minalar', quantity: 30 }, { brand: 'Água Boa', quantity: 10 }],
    rotas: [{
      id: 'r1', numero: 1, clientes: [
        { id: 'c1', name: 'Adriano Jorge', brand: 'Minalar', sale_type: 'exchange', quantity: 2, status: 'pendente', notes: '' },
        { id: 'c2', name: 'Maria Silva', brand: 'Água Boa', sale_type: 'exchange', quantity: 1, status: 'pendente', notes: '' },
      ],
    }],
  }];
}

test.describe('completo com valor negociado', () => {
  test('visível desde o início mesmo sem preço cadastrado, lança com valor negociado', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    // Cliente sem preço de completo no cadastro (o caso do entregador).
    const customers = CUSTOMERS.map((c) => c.id === 'c1'
      ? { ...c, brands: [{ brand: 'Minalar', price: 5.25 }] }
      : c);
    const { state } = await mockApi(page, { role: 'driver', viagens: viagensFixture(), customers });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await page.getByTestId('mob-order-launch-c1').click();
    await expect(page.getByTestId('mob-launch-panel')).toBeVisible();

    // Completo já está na tela, sem adicionar outro produto.
    await expect(page.getByTestId('mob-qty-full-0-plus')).toBeVisible();
    await expect(page.getByTestId('mob-sale-full-price-0')).toBeVisible();
    await expect(page.getByTestId('mob-sale-full-price-0')).toHaveValue('');

    // 1 completo negociado a R$ 35, além dos 2 somente água do pedido.
    await page.getByTestId('mob-qty-full-0-plus').click();
    await page.getByTestId('mob-sale-full-price-0').fill('35');
    await expect(page.getByTestId('mob-launch-next')).toBeEnabled();
    await page.getByTestId('mob-launch-next').click();
    await expect(page.getByTestId('mob-launch-total')).toContainText('45,50'); // 2×5,25 + 35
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
    const full = state.entries[0].items.find((it) => it.sale_type === 'full');
    expect(full).toMatchObject({ brand: 'Minalar', quantity: 1, price: 35 });
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('preço cadastrado vem preenchido e pode ser renegociado', async ({ page }) => {
    await mockApi(page, { role: 'driver', viagens: viagensFixture() });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await page.getByTestId('mob-order-launch-c1').click();
    await expect(page.getByTestId('mob-sale-full-price-0')).toHaveValue('28,00');
    await page.getByTestId('mob-qty-full-0-plus').click();
    await page.getByTestId('mob-sale-full-price-0').fill('30');
    await page.getByTestId('mob-launch-next').click();
    await expect(page.getByTestId('mob-launch-total')).toContainText('40,50'); // 2×5,25 + 30
  });
});
