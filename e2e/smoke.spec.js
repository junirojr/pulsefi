import { expect, test } from '@playwright/test';

test.describe('PulseFi smoke E2E', () => {
  test('loads in guest mode with zero console/page errors, switches tabs, adds subscription, and persists on reload', async ({
    page,
  }) => {
    const pageErrors = [];
    const consoleErrors = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/');
    await expect(page).toHaveTitle(/PulseFi/i);

    // Open "Nova Assinatura" from the welcome checklist or header CTA
    const addButton = page
      .getByRole('button', { name: /Nova Assinatura|Adicionar Assinatura/i })
      .first();
    await expect(addButton).toBeVisible();
    await addButton.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await dialog.getByLabel(/Nome do Serviço/i).fill('Spotify Duo');
    await dialog.getByLabel(/Valor/i).fill('27.90');
    await dialog.getByRole('button', { name: /Salvar|Adicionar/i }).click();

    await expect(dialog).toBeHidden();

    // Switch to Assinaturas tab and verify the item is listed
    const subscriptionsTab = page.getByRole('tab', { name: /Assinaturas/i });
    await subscriptionsTab.click();
    await expect(page.getByRole('heading', { name: 'Spotify Duo' })).toBeVisible();

    // Switch to Dashboard tab and verify it renders
    await page.getByRole('tab', { name: /Dashboard/i }).click();

    // Reload and verify persistence in localStorage
    await page.reload();
    await page.getByRole('tab', { name: /Assinaturas/i }).click();
    await expect(page.getByRole('heading', { name: 'Spotify Duo' })).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
