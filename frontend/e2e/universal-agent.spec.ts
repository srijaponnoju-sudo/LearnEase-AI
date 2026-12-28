import { expect, test } from '@playwright/test';

test.describe('LearnEase AI Universal Learner & AI Agent E2E', () => {
  test('full journey: register, skip onboarding, general lesson, inline check, doc RAG citation, settings, a11y, mobile & relogin', async ({
    page,
  }) => {
    const email = `e2e_${Date.now()}@example.com`;
    const password = 'Str0ng!1';

    // 1. Landing Page -> Register
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Understand in Your Language\. Learn at Your Pace\. Improve Every Day\./i }),
    ).toBeVisible();
    await page.getByRole('link', { name: /Get Started/i }).click();

    await page.getByLabel(/Full Name/i).fill('E2E Learner');
    await page.getByLabel(/Email Address/i).fill(email);
    await page.getByLabel(/Password/i).fill(password);
    await page.getByRole('button', { name: /Create Account/i }).click();

    // 2. Path A: Skip optional onboarding questions
    await expect(page).toHaveURL(/\/onboarding/);
    await expect(page.getByRole('tab', { name: /Start Learning Immediately/i })).toBeVisible();
    await page.getByRole('button', { name: /Skip Optional Questions & Enter Workspace/i }).click();

    // 3. Dashboard loads with universal prompt & Learning Strategy
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/What would you like to learn today\?/i)).toBeVisible();
    await expect(page.getByText(/Your Learning Strategy/i)).toBeVisible();
    await page.screenshot({ path: '../assets/screenshots/01-dashboard.png', fullPage: true });

    // 3b. My Learning Curriculum Explorer -> click subject -> verify chapters/actions
    await page.goto('/my-learning');
    await expect(page.getByText(/All-India Curriculum Explorer/i)).toBeVisible();
    await page.getByRole('button', { name: /Mathematics/i }).first().click();
    await expect(page.getByText(/Mathematics — Chapters & Learning Path/i)).toBeVisible();
    await page.screenshot({ path: '../assets/screenshots/02-my-learning.png', fullPage: true });
    await page.goto('/dashboard');

    // 4. Open AI Tutor & start a general Python lesson WITHOUT uploading any document
    await page.getByLabel(/What would you like to learn today\?/i).fill('I want to learn Python programming from zero.');
    await page.getByRole('button', { name: /Learn with AI Tutor/i }).click();
    await expect(page).toHaveURL(/\/tutor/);
    await expect(page.getByText(/Deterministic Dev Mode/i)).toBeVisible();
    await page.getByRole('button', { name: /^Send$/i }).click();

    // 5. Verify structured lesson & inline practice question appear
    await expect(page.getByRole('heading', { name: /Python Programming/i })).toBeVisible();
    await expect(page.getByText(/Quick Knowledge Check/i)).toBeVisible();
    await page.screenshot({ path: '../assets/screenshots/03-ai-tutor.png', fullPage: true });

    // 6. Complete inline practice question & verify mastery feedback
    const answerBox = page.getByPlaceholder(/Type your answer/i).first();
    const hasTextBox = await answerBox.isVisible().catch(() => false);
    if (hasTextBox) {
      await answerBox.fill('8');
    } else {
      await page.locator('input[type="radio"]').first().check();
    }
    await page.getByRole('button', { name: /Check Answer/i }).first().click();
    await expect(page.getByText(/Updated topic mastery estimate/i)).toBeVisible();

    // Save lesson to Library
    await page.getByRole('button', { name: /Save Lesson/i }).first().click();

    // 7. Refresh & verify persisted session still loads
    await page.reload();
    await expect(page.getByText(/Saved Sessions \(1\)/i)).toBeVisible();

    // 8. Seed sample document in Library, inspect it & test cited RAG question
    await page.goto('/library');
    await page.getByLabel(/Choose discipline sample to seed/i).selectOption('Mathematics');
    await expect(page.getByText(/Mathematics — Curated Sample Lesson/i)).toBeVisible();
    await page.getByRole('button', { name: /^Inspect$/i }).first().click();
    await expect(page.getByText(/Page 1/i).first()).toBeVisible();
    await page.screenshot({ path: '../assets/screenshots/04-my-library.png', fullPage: true });

    await page.goto('/tutor');
    await page.getByLabel(/Document Context/i).selectOption({ index: 1 });
    await page.getByLabel(/What would you like to learn today\?/i).fill('What does my uploaded textbook say about linear equations?');
    await page.getByRole('button', { name: /^Send$/i }).click();
    await expect(page.getByText(/Verified Source Citations/i).first()).toBeVisible();

    // 9. Settings: update learner preference & verify persistent learning memory
    await page.goto('/settings');
    await expect(page.getByText(/Persistent Learning Memory/i)).toBeVisible();
    await page.getByLabel(/Learning Pace/i).selectOption('relaxed');
    await page.getByRole('button', { name: /Save Changes/i }).click();
    await expect(page.getByLabel(/Learning Pace/i)).toHaveValue('relaxed');

    // 10. Accessibility controls toggle Dark & High Contrast
    await page.goto('/accessibility');
    await page.getByLabel(/Dark Theme/i).check();
    const hasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    expect(hasDark).toBe(true);
    await page.getByLabel(/Dark Theme/i).uncheck();

    // 11. Low-end phone (360px) and mobile (390px) layout checks (no horizontal overflow)
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 740 });
      for (const route of ['/dashboard', '/my-learning', '/tutor']) {
        await page.goto(route);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(4);
      }
    }

    // 12. Logout & Login again verifying persistence (supports EN/TE/HI localized label)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: /(Sign Out|సైన్ అవుట్|साइन आउट)/i }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByRole('tab', { name: /Sign In/i }).click();
    await page.getByLabel(/Email Address/i).fill(email);
    await page.getByLabel(/Password/i).fill(password);
    await page.getByRole('button', { name: /^Sign In$/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto('/settings');
    await expect(page.getByLabel(/Learning Pace/i)).toHaveValue('relaxed');
  });
});
