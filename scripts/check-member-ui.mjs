import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ baseURL: "http://localhost:4173", viewport: { width, height: 850 },
      permissions: ["clipboard-read", "clipboard-write"] });
    page.setDefaultTimeout(10000);
    let paid = false;
    let calls = 0;
    await page.route("**/api/pay/plan", route => route.fulfill({ json: {
      paid, signedIn: true, checkoutReady: true, provider: "deepseek",
      limits: { cloud_generation: 200 }, used: { cloud_generation: 198 },
    } }));
    await page.route("**/api/generate", route => {
      const data = route.request().postDataJSON();
      assert.equal(data.text, "Garden designer");
      assert.equal(data.language, calls ? "zh" : "en");
      calls++;
      return route.fulfill({ json: { text: calls === 1 ? "I design gardens." : "我设计花园。", remaining: 2 - calls } });
    });
    await page.goto("/pricing/");
    for (const suffix of ["", "-annual"]) {
      if (suffix) await page.locator(".plan-toggle button").last().click();
      for (const id of ["pro", "team"]) {
        const link = page.locator('[data-tier="' + id + suffix + '"] a.plan-cta');
        assert.equal(new URL(await link.getAttribute("href"), page.url()).searchParams.get("plan"), id + suffix);
      }
    }
    paid = true;
    await page.goto("/pricing/?checkout=success");
    await page.getByText("Manage subscription", { exact: true }).waitFor();
    await page.getByText("Use AI rewrite", { exact: true }).click();
    await page.locator("#score-text").fill("Garden designer");
    await page.getByRole("button", { name: "Start free scoring" }).click();
    const run = page.getByRole("button", { name: "Rewrite with AI" });
    await run.waitFor();
    assert.equal(calls, 0);
    await run.click();
    await page.getByText("I design gardens.", { exact: true }).waitFor();
    await page.locator("#rewrite-language").selectOption("zh");
    await run.click();
    await page.getByText("我设计花园。", { exact: true }).waitFor();
    assert.ok(await run.isDisabled());
    await page.getByRole("button", { name: "Copy AI draft" }).click();
    await page.locator("[data-member-rewrite]").getByText("Copied", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "我设计花园。");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log(width, "checkout links, active plan, bilingual rewrite and zero balance passed (mock transport)");
    await page.close();
  }
} finally {
  await browser.close();
}
