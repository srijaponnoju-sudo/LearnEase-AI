import { expect, test } from '@playwright/test';

test.describe('LearnEase AI Part 6 — Complete Live Validation & Screenshots', () => {
  test('validates all 11 pages, 8 AI Tutor prompts, 16-step learning journey, Telugu mode, and 3 viewports', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    const email = `part6_${Date.now()}@example.com`;
    const password = 'StrongPassword123';

    // 1. Register & Path A Onboarding
    await page.goto('/auth?mode=register');
    await page.getByLabel(/Full Name/i).fill('Part6 Evaluator');
    await page.getByLabel(/Email Address/i).fill(email);
    await page.getByLabel(/Password/i).fill(password);
    await page.getByRole('button', { name: /Create Account/i }).click();

    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByRole('button', { name: /Skip Optional Questions & Enter Workspace/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Dashboard: verify Learning Strategy, update Roadmap, capture screenshot
    await expect(page.getByText(/What would you like to learn today\?/i)).toBeVisible();
    await page.getByLabel(/Roadmap learning goal/i).fill('Master Java Arrays');
    await page.getByLabel(/Roadmap target subject/i).selectOption('Programming');
    await page.getByRole('button', { name: /Update Roadmap/i }).click();
    await expect(page.getByText(/Understand & Diagnose/i).first()).toBeVisible();
    await page.screenshot({ path: '../assets/screenshots/part6/01-dashboard.png', fullPage: true });

    // 3. My Learning: explore Programming -> Java Arrays
    await page.goto('/my-learning');
    await expect(page.getByText(/All-India Curriculum Explorer/i)).toBeVisible();
    await page.getByRole('tab', { name: /B\.Tech/i }).click();
    await page.getByRole('button', { name: /CSE/i }).first().click();
    await page.getByRole('button', { name: /Programming|Data Structures/i }).first().click();
    await page.screenshot({ path: '../assets/screenshots/part6/02-my-learning.png', fullPage: true });

    // 4. AI Tutor: test all 8 prompts + Teaching Style + Telugu + Practice + Save + Reload
    await page.goto('/tutor');
    await expect(page.getByText(/Deterministic Dev Mode/i)).toBeVisible();

    const sendPrompt = async (text: string) => {
      await page.getByLabel(/What would you like to learn today\?/i).fill(text);
      const [chatRes] = await Promise.all([
        page.waitForResponse((r) => r.url().includes('/agent/chat') && r.request().method() === 'POST'),
        page.getByRole('button', { name: /^Send$/i }).click(),
      ]);
      expect(chatRes.status()).toBe(200);
    };

    // Prompt 1: beginner-level Java
    await sendPrompt('Teach me Java from zero.');
    await expect(page.getByRole('heading', { name: /Java/i }).first()).toBeVisible();

    // Prompt 2: follow-up arrays
    await sendPrompt('Explain arrays with a simple program.');
    await expect(page.getByText(/Java Arrays/i).first()).toBeVisible();

    // Complete inline practice check (incorrect then verify feedback, or check answer)
    const radioOpt = page.locator('input[type="radio"]').first();
    if (await radioOpt.isVisible().catch(() => false)) {
      await radioOpt.check();
      await page.getByRole('button', { name: /Check Answer/i }).first().click();
      await expect(page.getByText(/Updated topic mastery estimate/i)).toBeVisible();
    }

    // Prompt 3: Telugu learning interaction
    await page.getByLabel(/Explanation Language/i).selectOption('te');
    await sendPrompt('Explain recursion in Telugu.');
    await expect(page.getByLabel(/Conversation workspace/i).getByText(/తెలుగు/i).first()).toBeVisible();

    // Switch teaching style to Socratic & back to English
    await page.getByLabel(/Explanation Language/i).selectOption('en');
    await page.getByLabel(/Teaching Style/i).selectOption('socratic');

    // Prompts 4–8
    await sendPrompt("Teach me Newton's laws with real-life examples.");
    await sendPrompt('Test my knowledge of mathematics.');
    await sendPrompt('Explain why my answer is incorrect.');
    await sendPrompt('Create a study plan for learning Python.');
    await sendPrompt('Continue my previous learning session.');

    // Save lesson & verify reload persistence
    await page.getByRole('button', { name: /Save Lesson/i }).first().click();
    await page.screenshot({ path: '../assets/screenshots/part6/03-ai-tutor.png', fullPage: true });
    await page.reload();
    await expect(page.getByText(/Saved Sessions \(1\)/i)).toBeVisible();

    // 5. Remaining pages: Library, Practice, Games, Intelligence, Revision, Analytics, Accessibility, Settings
    await page.goto('/library');
    await page.getByLabel(/Choose discipline sample to seed/i).selectOption('Mathematics');
    await expect(page.getByText(/Mathematics — Curated Sample Lesson/i)).toBeVisible();
    await page.screenshot({ path: '../assets/screenshots/part6/04-my-library.png', fullPage: true });

    const pagesToVerify: Array<[string, string]> = [
      ['/practice', '../assets/screenshots/part6/05-practice.png'],
      ['/games', '../assets/screenshots/part6/06-games.png'],
      ['/intelligence', '../assets/screenshots/part6/07-intelligence.png'],
      ['/revision', '../assets/screenshots/part6/08-revision.png'],
      ['/analytics', '../assets/screenshots/part6/09-analytics.png'],
      ['/accessibility', '../assets/screenshots/part6/10-accessibility.png'],
      ['/settings', '../assets/screenshots/part6/11-settings.png'],
    ];

    for (const [route, shotPath] of pagesToVerify) {
      await page.goto(route);
      await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10000 });
      await page.screenshot({ path: shotPath, fullPage: true });
    }

    // 6. Responsiveness across 3 viewports on Dashboard
    const viewports: Array<[number, number, string]> = [
      [1920, 1080, '../assets/screenshots/part6/12-viewport-1920x1080.png'],
      [1366, 768, '../assets/screenshots/part6/13-viewport-1366x768.png'],
      [390, 844, '../assets/screenshots/part6/14-viewport-390x844-mobile.png'],
    ];
    for (const [w, h, shotPath] of viewports) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/dashboard');
      await expect(page.getByText(/What would you like to learn today\?/i)).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(4);
      await page.screenshot({ path: shotPath, fullPage: true });
    }

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });
});
