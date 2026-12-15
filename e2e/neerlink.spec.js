const { test, expect } = require('@playwright/test');

const api = 'http://127.0.0.1:5019/api/v1';
const dashboards = {
  citizen: /Welcome,/,
  supplier: 'Supplier Operations Console',
  official: 'BWSSB Regulatory Dashboard',
  admin: 'Platform Admin Console',
};

async function login(page, role) {
  await page.goto('/login?role=' + role);
  await page.locator('input[name=email]').fill(role + '@neerlink.in');
  await page.locator('input[name=password]').fill('Demo@123');
  await page.getByRole('button', { name: /Sign In as/i }).click();
  await expect(page).toHaveURL('/' + role);
  await expect(page.getByRole('heading', { name: dashboards[role] })).toBeVisible();
}

for (const role of Object.keys(dashboards)) {
  test(role + ' signs in to the correct dashboard', async ({ page }) => {
    await login(page, role);
  });
}

test('a citizen can register on a narrow mobile screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/register');
  await page.locator('[name=name]').fill('Neerlink Tester');
  await page.locator('[name=email]').fill('qa-' + Date.now() + '@example.test');
  await page.locator('[name=phone]').fill('9876543210');
  await page.locator('[name=password]').fill('TestOnly@123');
  await page.locator('form button[type=submit]').scrollIntoViewIfNeeded();
  await expect(page.locator('form button[type=submit]')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('heading', { name: /Welcome, Neerlink/ })).toBeVisible();
});

test('search, book, track delivery and file a complaint', async ({ page, request }) => {
  await login(page, 'citizen');
  await page.goto('/search');
  await page.getByPlaceholder('Business name...').fill('Cauvery Pure Tankers');
  const link = page.getByRole('link', { name: 'Compare & Book Tanker' });
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page.getByRole('heading', { name: 'Cauvery Pure Tankers' })).toBeVisible();
  await page.getByRole('button', { name: /Book Now/ }).first().click();
  await page.getByPlaceholder(/Apartment/).fill('Test flat 123, Whitefield');
  const booking = page.waitForResponse(r => r.url() === api + '/orders' && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Confirm Booking' }).click();
  const response = await booking;
  expect(response.status()).toBe(201);
  const { data: order } = await response.json();
  await expect(page).toHaveURL('/orders');
  const card = page.getByTestId('order-' + order._id);
  await expect(card).toContainText(order.orderCode);
  await expect(card).toContainText(/requested/i);

  // Drive the second actor through the real local API, keeping the citizen signed in.
  const session = await request.post(api + '/auth/login', {
    data: { email: 'supplier@neerlink.in', password: 'Demo@123' },
  });
  expect(session.ok()).toBeTruthy();
  const { data: { accessToken } } = await session.json();
  for (const status of ['ACCEPTED', 'ON_THE_WAY', 'DELIVERED']) {
    const update = await request.patch(api + '/orders/' + order._id + '/status', {
      headers: { Authorization: 'Bearer ' + accessToken }, data: { status },
    });
    expect(update.status()).toBe(200);
  }
  // The citizen confirms delivery by marking the pay-on-delivery order as paid.
  await page.reload();
  await card.getByRole('button', { name: 'Confirm & Pay on Delivery' }).click();
  await expect(card).toContainText(/completed/i);
  await expect(card).toContainText(/completed/i);
  await card.getByRole('button', { name: 'Report Issue' }).click();
  await page.getByPlaceholder(/Provide details/).fill('Test invoice exceeded the locked price.');
  await page.getByRole('button', { name: 'Submit Complaint' }).click();
  await expect(card).toContainText('Complaint: OPEN');
});
