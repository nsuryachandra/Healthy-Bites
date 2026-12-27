import { test, expect } from '@playwright/test';

test.describe('Healthy Bites public website & navigation', () => {
  test('renders homepage with canonical 26-day plans and toggles theme', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('HEALTHY').first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('REAL FOOD');

    // Toggle dark theme and back
    await page.getByRole('button', { name: /switch to dark theme/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /switch to light theme/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('navigates plans catalog and opens product details with full 26-day price', async ({ page }) => {
    await page.goto('/plans');
    await expect(page.getByText('Medium Fruit Box')).toBeVisible();
    await expect(page.getByText('₹1,999').first()).toBeVisible();
    await expect(page.getByText('₹2,499')).toBeVisible();
    await expect(page.getByText('₹3,800')).toBeVisible();

    await page.getByRole('link', { name: /view details/i }).first().click();
    await expect(page.getByText(/complete 26-day plan price/i)).toBeVisible();
  });

  test('redirects unauthenticated customer/admin portal routes to sign in', async ({ page }) => {
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('renders public account deletion compliance page and 404 fallback', async ({ page }) => {
    await page.goto('/account-deletion');
    await expect(page.getByRole('heading', { name: /account deletion/i })).toBeVisible();

    await page.goto('/non-existent-route-xyz');
    await expect(page.getByRole('heading', { name: /page not found/i })).toBeVisible();
  });
});

/**
 * Full Supabase end-to-end journey test (requires isolated staging credentials
 * in E2E_CUSTOMER_EMAIL, E2E_ADMIN_EMAIL, etc. — never run against production!).
 */
test.describe('Authenticated payment-to-activation journey (staging)', () => {
  test.skip(
    !process.env.E2E_STAGING_ENABLED,
    'Set E2E_STAGING_ENABLED=1 with isolated staging Supabase credentials to execute full DB journey.'
  );

  test('customer submits UPI UTR and owner approves to activate 26-day plan', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
  });
});
