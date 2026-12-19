import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, prefix] of [[360, ""], [390, "/zh"], [1280, ""]]) {
    const page = await browser.newPage({ baseURL: "http://localhost:4173", viewport: { width, height: 840 } });
    page.setDefaultTimeout(7000);
    const events = [];
    let calls = 0;
    let paid = false;
    await page.route("**/api/_site/events", route => {
      events.push(route.request().postDataJSON());
      return route.fulfill({ json: { ok: true } });
    });
    await page.route("**/api/pay/plan", route => route.fulfill({ json: {
      signedIn: true, paid, checkoutReady: true, provider: "deepseek",
      limits: { cloud_generation: 200 }, used: { cloud_generation: 199 }
    } }));
    await page.route("**/api/generate", route => {
      calls++;
      assert.equal(route.request().postDataJSON().task, "strategy");
      return route.fulfill({ json: { text: "Strategy fixture", remaining: 0 } });
    });
    await page.goto(prefix + "/pricing/");
    await page.locator("a.plan-cta").first().waitFor();
    await page.waitForResponse(res => res.request().postData()?.includes('"price_view"'));
    assert.equal(events.filter(e => e.name === "price_view").length, 1);
    for (paid of [false, true]) {
      await page.goto(prefix + "/linkedin-content-calendar/");
      await page.waitForResponse(res => res.request().postData()?.includes('"page_view"'));
      const input = page.locator("main form input");
      for (const [i,v] of ["Landscape design","Developers","Reduce upkeep","2026-12-19"].entries()) await input.nth(i).fill(v);
      await page.locator("main form button").click();
      await page.locator("main ol li").last().waitFor();
      assert.equal(await page.locator("main ol li").count(), 30);
      assert.match(await page.locator("main ol li").last().innerText(), /2027-01-17/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.equal(calls, 0);
      if (!paid) {
        const ready = page.waitForEvent("download");
        await page.locator("main a[download]").click();
        assert.match(await readFile(await (await ready).path(), "utf8"), /2027-01-17/);
        assert.equal(await page.locator("main [data-shipsite-cta]").getAttribute("href"), prefix + "/pricing/");
      } else {
        const run = page.getByRole("button", {name: prefix ? "生成 AI 策略" : "Create AI strategy"});
        await run.click();
        await page.getByText("Strategy fixture").waitFor();
        assert.ok(await run.isDisabled());
        assert.equal(calls, 1);
      }
    }
    await page.route("**/api/pay/plan", route => route.fulfill({ status: 503 }));
    await page.reload();
    await page.waitForResponse(res => res.request().postData()?.includes('"page_view"'));
    for (const field of await page.locator('main input[type="text"]').all()) await field.fill("Sample");
    await page.locator("main form button").click();
    await page.locator("main [data-shipsite-cta]").click();
    await page.waitForURL(url => url.pathname === prefix + "/pricing/");
    assert.equal(calls, 1);
    assert.doesNotMatch(JSON.stringify(events), /Developers|Landscape design/);
    console.log(width, prefix || "en", "pricing, 30 dates, download, free and paid gates passed");
    await page.close();
  }
} finally { await browser.close(); }
