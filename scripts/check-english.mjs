import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const { routes } = JSON.parse(readFileSync(new URL("../lib/site-config.json", import.meta.url), "utf8"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({
      baseURL: process.env.REVIEW_URL || "http://localhost:4173",
      viewport: { width, height: 850 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    page.setDefaultTimeout(10000);
    for (const slug of ["linkedin-content-calendar", "profile", "pricing", "contact", "privacy", "cookies", "terms", "refund", ""]) {
      const path = slug ? "/" + slug + "/" : "/";
      assert.equal((await page.goto(path)).status(), 200, path);
      assert.equal(await page.locator("html").getAttribute("lang"), "en");
      const alternate = page.locator('link[hreflang="zh"]');
      if (routes.find(route => route.path === path)?.index) {
        assert.equal(new URL(await alternate.getAttribute("href")).pathname, "/zh" + path);
      } else {
        assert.equal(await alternate.count(), 0);
        assert.match(await page.locator('meta[name="robots"]').first().getAttribute("content"), /noindex/);
      }
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href").then(href => new URL(href).pathname), path);
      const body = await page.locator("body").innerText();
      assert.doesNotMatch((await page.title()) + body.replace("中文", ""), /[一-龥]/, path + ": " + body.split("\n").filter(line => /[一-龥]/.test(line)).join(", "));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path + " overflow at " + width);
    }
    const sample = "Product designer helping teams simplify onboarding. I utilized research to reduce abandoned carts by 20% in three months.";
    await page.locator("#score-text").fill(sample);
    await page.getByRole("button", { name: "Start free scoring" }).click();
    await page.locator('[data-state="success"]').first().waitFor();
    await page.locator("[data-copy-draft]").click();
    await page.getByText("Copied", { exact: true }).first().waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "Product designer | Helping teams simplify onboarding.\n\nI used research to reduce abandoned carts by 20% in three months.");
    for (const [task, input, expected] of [
      ["company", "We utilize local materials.\n- Wood\n- Glass", "We use local materials.\n\n- Wood\n- Glass"],
      ["post", "Hi everyone! We launched today. Try the demo!", "We launched today.\n\nTry the demo!"],
    ]) {
      await page.locator("#score-task").selectOption(task);
      await page.locator("#score-text").fill(input);
      await page.getByRole("button", { name: "Start free scoring" }).click();
      await page.locator("[data-copy-draft]").click();
      await page.getByText("Copied", { exact: true }).first().waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), expected);
    }
    // Returning visitors may still have the previous site's saved language.
    await page.evaluate(() => localStorage.setItem("lio.locale", "zh"));
    for (const path of ["/", "/pricing/", "/profile/"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      assert.equal(new URL(page.url()).pathname, path);
      assert.equal(await page.locator("html").getAttribute("lang"), "en");
      await page.locator(".language-link").click();
      await page.waitForURL("/zh" + path);
      await page.reload();
      assert.equal(await page.locator("html").getAttribute("lang"), "zh");
      await page.locator(".language-link").click();
      await page.waitForURL(path);
      assert.equal(await page.locator("html").getAttribute("lang"), "en");
    }
    await page.goto("/zh/");
    await page.goto("/", { waitUntil: "networkidle" });
    assert.equal(await page.locator("html").getAttribute("lang"), "en");
    console.log(width, "English entry and explicit language switching passed");

    const campaign = "?utm_source=qa&utm_campaign=link%20test&utm_content=A%2BB&utm_content=C";
    for (const [path, suffix] of [["/", campaign], ["/pricing/", "#plans"], ["/profile/", campaign + "#faq"]]) {
      await page.goto(path + suffix, { waitUntil: "networkidle" });
      for (const prefix of ["/zh", ""]) {
        const target = prefix + path + suffix;
        await page.locator(`a.language-link[href="${target}"]`).click();
        await page.waitForURL(target);
        if (suffix.includes("#")) {
          await page.waitForFunction(() => {
            const rect = document.querySelector(":target")?.getBoundingClientRect();
            return rect && rect.top < innerHeight && rect.bottom > 0;
          });
        }
      }
    }
    await page.evaluate(() => { location.hash = "checklist"; });
    await page.locator(`a.language-link[href="/zh/profile/${campaign}#checklist"]`).click();
    await page.waitForURL("/zh/profile/" + campaign + "#checklist");
    console.log(width, "Campaign parameters and anchors survived language switching");
    await page.close();
  }
} finally {
  await browser.close();
}
