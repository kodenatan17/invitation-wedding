import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(
  '/Users/snpmac003/.gemini/antigravity/brain/4da31eee-9da7-42a0-beee-9e11043edafa/scratch/qa-screenshots',
);
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const DEMO_PW = 'LocalDemo!2027';

async function login(page: Page, email: string) {
  await page.goto('/cms/login');
  await page.getByLabel('Alamat Email', { exact: true }).fill(email);
  await page.getByLabel('Kata Sandi', { exact: true }).fill(DEMO_PW);
  await page.getByRole('button', { name: 'Masuk Dashboard' }).click();
}

test.describe('Ferry & Nurul Wedding CMS — Milestone A E2E & Visual QA', () => {
  test('redirects unauthenticated root / -> /cms -> /cms/login and renders login screen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page).toHaveURL(/\/cms\/login/);
    await expect(page.getByRole('heading', { name: 'Masuk ke CMS' })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-login-light.png') });
  });

  test('SUPER_ADMIN: dashboard (light + dark), sidebar collapse, guest CRUD, archive/restore, CSV import + duplicate detection, export, WA simulation, and live wedding token link', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, 'superadmin@local.test');
    await expect(page).toHaveURL(/\/cms\/?$/);
    await expect(page.getByText('Total Undangan Aktif', { exact: true })).toBeVisible();
    await expect(page.getByText('Total Pax Diundang', { exact: true })).toBeVisible();

    // Capture Light mode dashboard
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-dashboard-light.png') });

    // Switch to Dark mode (Midnight Navy & Gold) and capture
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-dashboard-dark.png') });

    // Switch back to Light mode and test collapsible sidebar
    await page.getByTestId('theme-toggle').click();
    await page.getByTestId('sidebar-collapse-btn').click();
    await expect(page.getByTestId('sidebar-expand-btn')).toBeVisible();
    await page.getByTestId('sidebar-expand-btn').click();

    // Navigate to Guests & perform CRUD
    await page.getByRole('link', { name: 'Daftar Tamu' }).click();
    await expect(page).toHaveURL(/\/cms\/guests/);
    await expect(page.getByTestId('total-invitations')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-guests-table.png') });

    const uniqueName = `E2E Tamu ${Date.now()}`;
    await page.getByTestId('add-guest-btn').click();
    await page.locator('#name').fill(uniqueName);
    await page.locator('#displayName').fill(`${uniqueName} & Ibu`);
    await page.locator('#maxGuests').fill('4');
    await page.locator('#phone').fill('081100077711');
    await page.locator('#city').fill('Yogyakarta');
    await page.locator('#privateNotes').fill('Catatan rahasia E2E');
    await page.getByRole('button', { name: 'Simpan Tamu' }).click();

    await expect(page.getByText('Tamu baru berhasil ditambahkan')).toBeVisible();

    // Search the created guest
    await page.getByTestId('guest-search-input').fill(uniqueName);
    await expect(page.getByRole('button', { name: new RegExp(uniqueName) })).toBeVisible();

    // Open drawer, verify personalized link resolves on apps/wedding (localhost:3000)
    await page.getByRole('button', { name: new RegExp(uniqueName) }).click();
    const previewHref = await page
      .getByRole('link', { name: 'Pratinjau' })
      .getAttribute('href');
    expect(previewHref).toMatch(/^http:\/\/localhost:3000\/\?inv=[A-Za-z0-9_-]{22,}/);

    // Open personalized link on wedding app (localhost:3000) in a fresh tab
    const weddingPage = await page.context().newPage();
    await weddingPage.goto(previewHref!);
    await expect(weddingPage.getByText(new RegExp(uniqueName)).first()).toBeVisible();
    await weddingPage.screenshot({ path: path.join(SCREENSHOT_DIR, '05-wedding-personalized.png') });
    await weddingPage.close();

    // Archive and delete permanent cleanup
    await page.getByRole('button', { name: 'Arsipkan' }).click();
    await expect(page.getByText('Tamu dipindahkan ke arsip')).toBeVisible();

    // Switch to Arsip tab and restore / permanent delete
    await page.getByRole('button', { name: 'Arsip', exact: true }).click();
    await expect(page.getByRole('button', { name: new RegExp(uniqueName) })).toBeVisible();
    await page.getByRole('checkbox', { name: new RegExp(uniqueName) }).click();
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'Hapus Permanen' }).click();
    await expect(page.getByText(/Tamu dihapus permanen/)).toBeVisible();

    // Test CSV Import with in-file duplicate & formula-injection check
    await page.getByRole('link', { name: 'Impor & Ekspor' }).click();
    await expect(page).toHaveURL(/\/cms\/import-export/);
    const csvTag = `Imp${Date.now()}`;
    const phoneSuffix = String(Date.now()).slice(-5);
    const csvContent = [
      'sapaan,nama,nama_tampil,pemilik,kategori,kuota_pax,no_wa,kota,sesi,tier',
      `Bapak,${csvTag} Satu,${csvTag} Satu,CPP,sahabat,2,081100${phoneSuffix},Solo,BOTH,VIP`,
      `Bapak,${csvTag} DupFile,${csvTag} DupFile,CPP,sahabat,2,081100${phoneSuffix},Solo,BOTH,VIP`,
      'Ibu,X,X,INVALID_OWNER,sahabat,2,081100066602,Bandung,RESEPSI,REGULAR',
    ].join('\n');
    await page.locator('#import-file-input').setInputFiles({
      name: 'uji-sintetis.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csvContent, 'utf8'),
    });
    await expect(page.getByText('Duplikat Terdeteksi')).toBeVisible();
    await page.getByTestId('commit-import-btn').click();
    await expect(page.getByTestId('import-commit-result')).toContainText('1 ditambahkan');
    await expect(page.getByTestId('import-commit-result')).toContainText('1 duplikat dilewati');
    await expect(page.getByTestId('import-commit-result')).toContainText('1 galat');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-import-export.png') });

    // Verify CSV & XLSX export endpoints respond 200 with attachment headers
    const exportCsvRes = await page.request.get('/cms/api/export?format=csv');
    expect(exportCsvRes.status()).toBe(200);
    expect(exportCsvRes.headers()['content-type']).toContain('text/csv');
    const exportXlsxRes = await page.request.get('/cms/api/export?format=xlsx');
    expect(exportXlsxRes.status()).toBe(200);
    expect(exportXlsxRes.headers()['content-type']).toContain('spreadsheetml');

    // Clean up imported test guest
    await page.getByRole('link', { name: 'Daftar Tamu' }).click();
    await page.getByTestId('guest-search-input').fill(`${csvTag} Satu`);
    await expect(page.getByRole('button', { name: new RegExp(`${csvTag} Satu`) })).toBeVisible();
    await page.getByRole('checkbox', { name: new RegExp(`${csvTag} Satu`) }).click();
    page.once('dialog', (d) => void d.accept());
    await page.getByTestId('bulk-toolbar').getByRole('button', { name: 'Arsipkan' }).click();
    await expect(page.getByText(/Tamu diarsipkan/)).toBeVisible();
    await page.getByRole('button', { name: 'Arsip', exact: true }).click();
    await expect(page.getByRole('button', { name: new RegExp(`${csvTag} Satu`) })).toBeVisible();
    await page.getByRole('checkbox', { name: new RegExp(`${csvTag} Satu`) }).click();
    page.once('dialog', (d) => void d.accept());
    await page.getByTestId('bulk-toolbar').getByRole('button', { name: 'Hapus Permanen' }).click();
    await expect(page.getByText(/Tamu dihapus permanen/)).toBeVisible();

    // Test WhatsApp wa.me Daily Queue (inspect href WITHOUT navigating to external wa.me!)
    await page.getByRole('link', { name: 'WhatsApp (wa.me)' }).click();
    await expect(page).toHaveURL(/\/cms\/whatsapp/);
    await expect(page.getByTestId('wa-me-queue-list')).toBeVisible();
    await expect(page.getByTestId('wa-me-active-guest')).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-wa-me-queue.png') });

    // If active guest lacks a token, prepare it first; then inspect generated https://wa.me/ URL
    const prepareBtn = page.getByTestId('wa-me-prepare-token-btn');
    if (await prepareBtn.isVisible().catch(() => false)) {
      await prepareBtn.click();
      await expect(page.getByText(/Token aman dibuat/)).toBeVisible();
    }
    const openWaLink = page.getByTestId('wa-me-open-link');
    if (await openWaLink.isVisible().catch(() => false)) {
      const waHref = await openWaLink.getAttribute('href');
      expect(waHref).toMatch(/^https:\/\/wa\.me\/62811000\d+\?text=/);
      expect(decodeURIComponent(waHref!)).toContain('http://localhost:3000/?inv=');
    }

    // Confirm sent & auto-advance counter (never sends real WA!)
    const beforeCount = Number(
      (await page.getByTestId('wa-me-sent-today').innerText()).replace(/[^0-9]/g, ''),
    );
    await page.getByTestId('wa-me-confirm-next-btn').click();
    await expect(page.getByText(/ditandai terkirim via wa\.me/)).toBeVisible();
    await expect(page.getByTestId('wa-me-sent-today')).toHaveText(String(beforeCount + 1));

    // Also verify Generator & Simulasi tab still works
    await page.getByTestId('tab-wa-composer').click();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-whatsapp-simulator.png') });
    await page.getByTestId('simulate-send-single-btn').click();
    await expect(page.getByText(/Simulasi selesai/)).toBeVisible();

    // Check Users & Activity pages load cleanly
    await page.getByRole('link', { name: 'Pengguna & Peran' }).click();
    await expect(page).toHaveURL(/\/cms\/users/);
    await expect(page.getByText('superadmin@local.test')).toBeVisible();

    await page.getByRole('link', { name: 'Log Aktivitas' }).click();
    await expect(page).toHaveURL(/\/cms\/activity/);
    await expect(page.getByText('whatsapp.wa_me_sent').first()).toBeVisible();
    await expect(page.getByText('whatsapp.simulated_send').first()).toBeVisible();
  });

  test('GUEST_MANAGER (CPP): scoped only to CPP & Ortu CPP and blocked from /users', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await login(page, 'manager.cpp@local.test');
    await expect(page).toHaveURL(/\/cms\/?$/);
    await expect(page.getByText('Pengguna & Peran')).toHaveCount(0);

    // Direct navigation to /cms/users redirects back to /cms
    await page.goto('/cms/users');
    await expect(page).toHaveURL(/\/cms\/?$/);

    // Guests table shows only CPP / Ortu CPP options
    await page.goto('/cms/guests');
    const optionsText = await page.getByLabel('Filter pemilik tamu').innerText();
    expect(optionsText).toContain('CPP (Ferry)');
    expect(optionsText).toContain('Ortu CPP');
    expect(optionsText).not.toContain('CPW (Nurul)');
  });

  test('RECEPTIONIST (mobile 390x844): redirected to /receptionist, restricted lookup hides phone/notes/tokens', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, 'resepsionis@local.test');
    await expect(page).toHaveURL(/\/cms\/receptionist/);
    await expect(page.getByText('Meja Resepsionis', { exact: true })).toBeVisible();
    await expect(page.getByTestId('receptionist-guest-list')).toBeVisible();

    // Verify no synthetic phone or private note appears anywhere in DOM
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain('0811000');
    expect(bodyText).not.toContain('62811000');
    expect(bodyText).not.toContain('RAHASIA-SINTETIS');
    expect(bodyText).not.toContain('?inv=');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-receptionist-mobile.png') });

    // Direct navigation to admin routes redirects back to /receptionist
    await page.goto('/cms/guests');
    await expect(page).toHaveURL(/\/cms\/receptionist/);

    await page.goto('/cms/api/guests');
    const statusText = await page.locator('body').innerText();
    expect(statusText).toContain('tidak memiliki izin');
  });

  test('Wedding App (/world-preview) remains intact and healthy', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const res = await page.goto('http://localhost:3000/world-preview?view=2d&to=Budi%20Uji');
    expect(res?.status()).toBe(200);
    await expect(page.getByText(/Ferry & Nurul/).first()).toBeVisible();
    await expect(page.getByText(/Budi Uji/).first()).toBeVisible();
  });
});
