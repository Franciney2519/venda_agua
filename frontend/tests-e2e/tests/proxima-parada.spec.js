// proxima-parada.spec.js — cartão da próxima parada em destaque.
//
// Inspirado nas telas de entrega do Mercado Livre (aprovado em 22/12/2026):
// contador de paradas pendentes, próximo cliente com endereço/pedido,
// Como chegar, Ligar/WhatsApp (quando há telefone) e botões grandes
// Entregar / Não consegui entregar. Mapa continua desligado.

const { test, expect } = require('@playwright/test');
const { mockApi, loginAs } = require('../fixtures/api');

// O app usa a data de Manaus; o todayISO da fixture usa a do sistema, que
// diverge de madrugada. Aqui a rota é sempre "de hoje" para o app.
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Manaus' }).format(new Date());

function viagensFixture(clientes) {
  return [{
    id: 'v1', numero: 12, turno: 1, date: todayISO(), status: 'execucao',
    codigo_viagem: 'HOJE001', carga_total: 40,
    carga_items: [{ brand: 'Minalar', quantity: 30 }, { brand: 'Água Boa', quantity: 10 }],
    rotas: [{ id: 'r1', numero: 1, clientes }],
  }];
}

const TRES_CLIENTES = [
  { id: 'c1', name: 'Adriano Jorge', brand: 'Minalar', sale_type: 'exchange', quantity: 2, status: 'pendente', notes: 'Portão azul, deixar na portaria' },
  { id: 'c2', name: 'Maria Silva', brand: 'Água Boa', sale_type: 'exchange', quantity: 1, status: 'pendente', notes: '' },
  { id: 'c3', name: 'João Pereira', brand: 'Minalar', sale_type: 'exchange', quantity: 1, status: 'pendente', notes: '' },
];

async function expectNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(overflow.scrollWidth, `${label}: rolagem horizontal`).toBeLessThanOrEqual(overflow.innerWidth + 1);
}

test.describe('cartão da próxima parada', () => {
  test('mostra próxima parada, pendentes, como chegar, ligar e WhatsApp', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    await mockApi(page, { role: 'driver', viagens: viagensFixture(TRES_CLIENTES) });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    const card = page.getByTestId('mob-next-stop');
    await expect(card).toBeVisible();
    await expect(page.getByTestId('mob-next-pending-count')).toHaveText('3 paradas pendentes');
    await expect(card).toContainText('Adriano Jorge');
    await expect(card).toContainText('Rua das Flores, 123 - Centro');
    await expect(card).toContainText('Portão azul, deixar na portaria');
    await expect(card).toContainText('Minalar');

    await expect(page.getByTestId('mob-next-navigate')).toHaveAttribute('href', /google\.com\/maps\/dir/);
    await expect(page.getByTestId('mob-next-call')).toHaveAttribute('href', 'tel:+5592999990001');
    await expect(page.getByTestId('mob-next-whatsapp')).toHaveAttribute('href', 'https://wa.me/5592999990001');
    await expect(page.getByTestId('mob-next-no-phone')).toHaveCount(0);
    await expect(page.getByTestId('mob-next-no-address')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, 'celular 360px');

    // Entregar abre o lançamento existente da parada.
    await page.getByTestId('mob-order-launch-c1').click();
    await expect(page.getByTestId('mob-launch-panel')).toBeVisible();
    await expect(page.getByTestId('mob-step-1')).toHaveClass(/now/);
    expect(errors).toEqual([]);
  });

  test('não consegui entregar marca a parada e avança para a próxima', async ({ page }) => {
    await mockApi(page, { role: 'driver', viagens: viagensFixture(TRES_CLIENTES) });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await page.getByTestId('mob-next-fail').click();
    await expect(page.getByTestId('mob-next-fail-confirm')).toBeVisible();
    await page.getByTestId('mob-next-fail-confirm-ok').click();

    const card = page.getByTestId('mob-next-stop');
    await expect(card).toContainText('Maria Silva');
    await expect(page.getByTestId('mob-next-pending-count')).toHaveText('2 paradas pendentes');
    await expect(page.getByTestId('mob-done-row-c1')).toContainText('Não entregue');
  });

  test('cliente sem telefone: sem botão quebrado, com explicação', async ({ page }) => {
    await mockApi(page, { role: 'driver', viagens: viagensFixture([TRES_CLIENTES[2]]) });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    const card = page.getByTestId('mob-next-stop');
    await expect(card).toContainText('João Pereira');
    await expect(page.getByTestId('mob-next-pending-count')).toHaveText('1 parada pendente');
    await expect(page.getByTestId('mob-next-call')).toHaveCount(0);
    await expect(page.getByTestId('mob-next-whatsapp')).toHaveCount(0);
    await expect(page.getByTestId('mob-next-no-phone')).toContainText('Sem telefone cadastrado');
    // Entregar continua disponível.
    await expect(page.getByTestId('mob-order-launch-c3')).toBeVisible();
  });

  test('cliente sem endereço: sem Como chegar, com aviso', async ({ page }) => {
    const semEndereco = [{ id: 'c4', name: 'Cliente Sem Endereço', code: '0050', address: '', phone: '5592999990004', payment_type: 'normal', cep: '', lat: null, lng: null, brands: [{ brand: 'Minalar', price: 5.5 }] }];
    const clientes = [{ id: 'c4', name: 'Cliente Sem Endereço', brand: 'Minalar', sale_type: 'exchange', quantity: 1, status: 'pendente', notes: '' }];
    await mockApi(page, { role: 'driver', viagens: viagensFixture(clientes), customers: semEndereco });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    const card = page.getByTestId('mob-next-stop');
    await expect(card).toContainText('Cliente Sem Endereço');
    await expect(page.getByTestId('mob-next-navigate')).toHaveCount(0);
    await expect(page.getByTestId('mob-next-no-address')).toContainText('Sem endereço cadastrado — cadastre o endereço do cliente para usar o Como chegar.');
    // Ligar/WhatsApp e Entregar continuam disponíveis.
    await expect(page.getByTestId('mob-next-call')).toBeVisible();
    await expect(page.getByTestId('mob-order-launch-c4')).toBeVisible();
    await expectNoHorizontalOverflow(page, 'celular 360px sem endereço');
  });

  test('sem paradas pendentes não mostra o cartão', async ({ page }) => {
    const clientes = TRES_CLIENTES.map((c) => ({ ...c, status: 'nao_entregue' }));
    await mockApi(page, { role: 'driver', viagens: viagensFixture(clientes) });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await expect(page.getByTestId('mob-next-stop')).toHaveCount(0);
    await expect(page.getByTestId('mob-all-done')).toBeVisible();
  });

  test('responsivo em tablet e desktop, sem rolagem horizontal', async ({ page }) => {
    await mockApi(page, { role: 'driver', viagens: viagensFixture(TRES_CLIENTES) });
    await loginAs(page, 'driver');
    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.getByTestId('mob-next-stop')).toBeVisible();
      await expect(page.getByTestId('mob-next-call')).toBeVisible();
      await expectNoHorizontalOverflow(page, `${width}px`);
    }
  });
});
