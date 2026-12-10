// fluxo-cliente.spec.js — os fluxos principais do cliente final.
//
// O cliente final (quem compra a água) encontra o app na entrega: o
// entregador lança a venda na porta, o cliente assina no celular e recebe
// o comprovante (PDF/WhatsApp). Este spec percorre esse fluxo inteiro no
// app mobile do entregador: iniciar a rota, lançar a entrega (quantidade
// → pagamento → assinatura), concluir e emitir o comprovante em PDF.

const { test, expect } = require('@playwright/test');
const { mockApi, loginAs } = require('../fixtures/api');

test.describe('fluxo do cliente final (entrega na porta)', () => {
  test('iniciar rota, lançar entrega, assinar e emitir comprovante', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    await mockApi(page, { role: 'driver' });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    // 1. Iniciar a rota do dia.
    await expect(page.getByTestId('mob-trip-banner')).toBeVisible();
    await page.getByTestId('mob-start-planned-button').first().click();
    await page.getByRole('button', { name: 'Iniciar Rota 12', exact: true }).click();
    await expect(page.getByTestId('mob-trip-banner')).toContainText('Rota em execução');

    // 2. Abrir o lançamento da próxima parada (Adriano Jorge).
    await expect(page.getByTestId('mob-next-stop')).toBeVisible();
    await page.getByTestId('mob-order-launch-c1').click();
    await expect(page.getByTestId('mob-launch-panel')).toBeVisible();
    await expect(page.getByTestId('mob-step-1')).toHaveClass(/now/);

    // Passo 1 — Quantidade: aumentar 1 galão e continuar.
    await page.getByTestId('mob-qty-exchange-0-plus').click();
    await expect(page.getByTestId('mob-launch-next')).toBeEnabled();
    await page.getByTestId('mob-launch-next').click();

    // Passo 2 — Pagamento: total visível, escolher Pix e continuar.
    await expect(page.getByTestId('mob-launch-total')).toHaveText(/R\$\s?\d+,\d{2}/);
    await page.getByTestId('mob-pay-pix').click();
    await page.getByTestId('mob-launch-next').click();

    // Passo 3 — Assinatura: nome de quem recebeu + assinatura com o dedo.
    await expect(page.getByTestId('mob-step-3')).toHaveClass(/now/);
    await page.getByTestId('signature-name-input').fill('Adriano Jorge');
    // Cor da caneta: o cliente assina com a cor que enxerga melhor.
    await expect(page.getByTestId('signature-color-azul')).toBeVisible();
    await page.getByTestId('signature-color-azul').click();
    await expect(page.getByTestId('signature-color-azul')).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: 'test-results/screenshots/fluxo-passo3-assinatura.png' });
    const canvas = page.getByTestId('signature-canvas');
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(box.x + box.width * (0.2 + i * 0.05), box.y + box.height * (0.5 + (i % 2 === 0 ? 0.15 : -0.15)), { steps: 2 });
    }
    await page.mouse.up();
    await expect(page.getByTestId('signature-save')).toBeEnabled();
    await page.getByTestId('signature-save').click();

    // 3. Entrega registrada: toast de confirmação e parada concluída.
    await expect(page.getByTestId('mob-toast')).toContainText(/Entrega Nº \d+ registrada/);
    await expect(page.getByText('1 de 2 paradas')).toBeVisible();

    // 4. Comprovante: expandir a entrega concluída, abrir o recibo e baixar o PDF.
    await page.getByTestId('mob-done-row-c1').click();
    await page.getByTestId(/mob-entry-receipt-/).first().click();
    await expect(page.getByTestId('mob-receipt-send')).toBeVisible();
    await expect(page.getByText('Enviar o comprovante para o cliente?')).toBeVisible();
    const downloadPromise = page.waitForEvent('download', { timeout: 15000 });
    await page.getByTestId('mob-receipt-download').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^comprovante-\d+\.pdf$/);

    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('entrega sem assinatura não conclui', async ({ page }) => {
    await mockApi(page, { role: 'driver' });
    await page.setViewportSize({ width: 360, height: 800 });
    await loginAs(page, 'driver');

    await page.getByTestId('mob-start-planned-button').first().click();
    await page.getByRole('button', { name: 'Iniciar Rota 12', exact: true }).click();
    await page.getByTestId('mob-order-launch-c1').click();
    await page.getByTestId('mob-qty-exchange-0-plus').click();
    await page.getByTestId('mob-launch-next').click();
    await page.getByTestId('mob-pay-pix').click();
    await page.getByTestId('mob-launch-next').click();

    // Sem assinar, o botão final fica bloqueado com o aviso.
    await expect(page.getByTestId('signature-save')).toBeDisabled();
    await expect(page.getByTestId('signature-save')).toHaveText('Aguardando assinatura');
  });
});
