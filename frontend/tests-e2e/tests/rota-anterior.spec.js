// rota-anterior.spec.js — continuar no dia seguinte uma rota que ficou aberta.
//
// Caso real: o entregador começou a lançar ontem, parou, e hoje a rota de
// ontem só oferecia Concluir/Voltar — ele concluiu sem terminar de lançar.
// Agora o cartão da rota anterior oferece "Continuar lançamentos" (principal)
// e "Concluir rota" (com confirmação avisando quem ficou sem lançamento).
// Continuando, os lançamentos entram na data da rota anterior.

const { test, expect } = require('@playwright/test');
const { mockApi, loginAs, todayISO } = require('../fixtures/api');
const fs = require('fs');
const path = require('path');

function yesterdayISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const ONTEM = yesterdayISO();

// Rota de ontem em execução: Adriano já lançado, Maria ainda pendente.
// Mais a rota planejada de hoje, que só libera depois de concluir a de ontem.
function viagensFixture() {
  return [
    {
      id: 'v-ontem', numero: 3, turno: 0, date: ONTEM, status: 'execucao',
      codigo_viagem: 'ONTEM001', carga_total: 10,
      carga_items: [{ brand: 'Minalar', quantity: 8 }, { brand: 'Água Boa', quantity: 2 }],
      rotas: [{
        id: 'r-ontem', numero: 1, clientes: [
          { id: 'c1', name: 'Adriano Jorge', brand: 'Minalar', sale_type: 'exchange', quantity: 2, status: 'pendente', notes: '' },
          { id: 'c2', name: 'Maria Silva', brand: 'Água Boa', sale_type: 'exchange', quantity: 1, status: 'pendente', notes: '' },
        ],
      }],
    },
    {
      id: 'v-hoje', numero: 1, turno: 0, date: todayISO(), status: 'planejada',
      codigo_viagem: 'HOJE001', carga_total: 20, carga_items: [{ brand: 'Minalar', quantity: 20 }],
      rotas: [{
        id: 'r-hoje', numero: 1, clientes: [
          { id: 'c3', name: 'João Pereira', brand: 'Minalar', sale_type: 'exchange', quantity: 1, status: 'pendente', notes: '' },
        ],
      }],
    },
  ];
}

function entriesFixture() {
  return [{
    id: 'e-ontem-1', entry_number: 90, customer: 'Adriano Jorge', driver: 'João Entregador',
    date: ONTEM, viagem_id: 'v-ontem', rota_id: 'r-ontem',
    items: [{ brand: 'Minalar', quantity: 2, price: 5.25 }], billed_quantity: 2,
    total: 10.5, pix_value: 10.5, cash_value: 0, comp_value: 0,
    created_at: new Date().toISOString(), warnings: [],
  }];
}

async function expectNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `${label}: rolagem horizontal (scrollWidth ${overflow.scrollWidth} > innerWidth ${overflow.innerWidth})`,
  ).toBeLessThanOrEqual(overflow.innerWidth + 1);
}

test.describe('rota anterior ainda aberta', () => {
  test('continuar lançamentos no dia seguinte, lançar na data de ontem e concluir', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    const { state } = await mockApi(page, { role: 'driver', viagens: viagensFixture(), entries: entriesFixture() });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    // Cartão com as duas opções claras, continuar como principal.
    await expect(page.getByTestId('mob-stuck-trips')).toBeVisible();
    await expect(page.getByTestId('mob-stuck-trip-v-ontem')).toContainText('1 cliente sem lançamento');
    await expect(page.getByTestId('mob-stuck-continuar-v-ontem')).toHaveText(/Continuar lançamentos/);
    await expect(page.getByTestId('mob-stuck-finalizar-v-ontem')).toHaveText(/Concluir rota/);
    await expect(page.getByTestId('mob-start-planned-button')).toHaveCount(0);
    await expectNoHorizontalOverflow(page, 'cartão rota anterior (360px)');

    // Continuar: a rota de ontem vira a ativa, com carga/progresso dela.
    await page.getByTestId('mob-stuck-continuar-v-ontem').click();
    await expect(page.getByTestId('mob-trip-banner')).toContainText('Rota anterior');
    await expect(page.getByTestId('mob-retomada-note')).toBeVisible();
    await expect(page.getByTestId('mob-carga-label')).toContainText('2/10');
    await expect(page.getByTestId('mob-next-stop')).toContainText('Maria Silva');
    await expect(page.getByTestId('mob-stuck-trips')).toHaveCount(0);

    // Lançar a entrega que faltava (quantidade → Pix → assinatura).
    await page.getByTestId('mob-order-launch-c2').click();
    await expect(page.getByTestId('mob-launch-panel')).toBeVisible();
    await page.getByTestId('mob-qty-exchange-0-plus').click();
    await page.getByTestId('mob-launch-next').click();
    await page.getByTestId('mob-pay-pix').click();
    await page.getByTestId('mob-launch-next').click();
    await page.getByTestId('signature-name-input').fill('Maria Silva');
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

    // O lançamento entrou na data da rota anterior, não na de hoje.
    const lancada = state.entries.find((e) => e.customer === 'Maria Silva');
    expect(lancada).toBeTruthy();
    expect(lancada.date).toBe(ONTEM);
    expect(lancada.viagem_id).toBe('v-ontem');

    // Concluir normalmente pelo botão da retomada, com confirmação.
    await expect(page.getByTestId('mob-all-done')).toBeVisible();
    await page.getByTestId('mob-retomada-concluir').click();
    await expect(page.getByTestId('mob-retomada-finish-confirm')).toBeVisible();
    await page.getByTestId('mob-retomada-finish-confirm-ok').click();

    // Rota de ontem concluída e a de hoje liberada para iniciar.
    await expect(page.getByTestId('mob-stuck-trips')).toHaveCount(0);
    await expect(page.getByTestId('mob-start-planned-button').first()).toBeVisible();
    expect(state.viagens.find((v) => v.id === 'v-ontem').status).toBe('finalizada');

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('voltar sem concluir mantém a rota anterior aberta', async ({ page }) => {
    await mockApi(page, { role: 'driver', viagens: viagensFixture(), entries: entriesFixture() });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await page.getByTestId('mob-stuck-continuar-v-ontem').click();
    await expect(page.getByTestId('mob-retomada-note')).toBeVisible();
    await page.getByTestId('mob-retomada-voltar').click();
    await expect(page.getByTestId('mob-stuck-trips')).toBeVisible();
    await expect(page.getByTestId('mob-stuck-continuar-v-ontem')).toBeVisible();
  });

  test('concluir direto avisa quem ficou sem lançamento', async ({ page }) => {
    const { state } = await mockApi(page, { role: 'driver', viagens: viagensFixture(), entries: entriesFixture() });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await page.getByTestId('mob-stuck-finalizar-v-ontem').click();
    await expect(page.getByTestId('mob-stuck-confirm-v-ontem')).toContainText('1 cliente ainda está sem lançamento');
    // Voltar não conclui nada.
    await page.getByTestId('mob-stuck-confirm-v-ontem-cancel').click();
    await expect(page.getByTestId('mob-stuck-continuar-v-ontem')).toBeVisible();
    expect(state.viagens.find((v) => v.id === 'v-ontem').status).toBe('execucao');
  });

  test('dia anterior fechado: continuar avisa e não abre lançamento', async ({ page }) => {
    await mockApi(page, { role: 'driver', viagens: viagensFixture(), entries: entriesFixture(), closedDates: [ONTEM] });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await page.getByTestId('mob-stuck-continuar-v-ontem').click();
    await expect(page.getByTestId('mob-toast')).toContainText(/já foi fechado.*administrador para reabrir/);
    await expect(page.getByTestId('mob-retomada-note')).toHaveCount(0);
    await expect(page.getByTestId('mob-stuck-trips')).toBeVisible();
  });

  for (const vp of [
    { name: 'celular-360', width: 360, height: 800 },
    { name: 'tablet-768', width: 768, height: 1024 },
    { name: 'desktop-1280', width: 1280, height: 800 },
  ]) {
    test(`cartão e retomada sem rolagem horizontal (${vp.width}px)`, async ({ page }) => {
      await mockApi(page, { role: 'driver', viagens: viagensFixture(), entries: entriesFixture() });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await loginAs(page, 'driver');

      await expect(page.getByTestId('mob-stuck-continuar-v-ontem')).toBeVisible();
      await expect(page.getByTestId('mob-stuck-finalizar-v-ontem')).toBeVisible();
      await expectNoHorizontalOverflow(page, `cartão rota anterior (${vp.width}px)`);

      await page.getByTestId('mob-stuck-continuar-v-ontem').click();
      await expect(page.getByTestId('mob-retomada-note')).toBeVisible();
      await expect(page.getByTestId('mob-retomada-concluir')).toBeVisible();
      await expectNoHorizontalOverflow(page, `retomada rota anterior (${vp.width}px)`);

      const dir = path.resolve(__dirname, '..', 'test-results', 'screenshots');
      fs.mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: path.join(dir, `${vp.name}-rota-anterior.png`), fullPage: false });
    });
  }
});
