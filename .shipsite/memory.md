# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-13 · Cloudflare zone linkedinoptimizer.org (id c022430e743755eb080f7277649a1e6b) created 2026-12-13, status pending; nameservers keira.ns.cloudflare.com and max.ns.cloudflare.com must be set at the registrar (Spaceship, origi — why: Owner asked in chat to buy/use linkedinoptimizer.org (orq_rrekqxg4ui); zone had to be created because none existed; platform rule: no routes, DNS records, Email Routing or NEXT_PUBLIC_SITE_URL change until the zone activates. (from run_b3eaf024-290)
- 2026-12-12 · Conversion-check numbers live at GET /api/_site/stats ({results7d, visits7d} from D1 shipsite_events, last 7 days); RealResultsNote on /pricing/ shows the results count only when >0 — a zero or failed fetch stays silent, — why: Owner requests orq_r15vw6dd16 (record visits) / orq_r165vs2ch3 (trust: refund line + real results beside the offer); proof must be real per the owner's 底线. (from run_bfd76874-960)
- 2026-12-12 · Payments run on Waffo store STO_0z8cvwq4BwoQJPusM2rX5n; preview uses test products PROD_6sLGjYpmJpjEFsaf4EiPMe / PROD_4fVBC286EO4xr6fikJaPMV / PROD_605FR3NcLZhvVZkVsxa5YP / PROD_12bnowTJ6bjIuda2a06il5 + coupon CPN_6cogWp — why: The pricing contract's ladder (pro 9/90, team 29/290, intro first month $2 first-time only) must keep matching the store; checkout.go-live must verify the live-key lane (live-mode publish needs a different flow, live coupon CPN_6FKHWxK4nkDLR9vxwozFdC created,  (from run_2dbd2f8e-378)

## Open issues
- 2026-12-13 · 首页首屏绘制（render_draft）连续两轮被 owner_browser_unavailable 拒绝：草稿已就绪并通过 self_check_draft，待平台浏览器恢复后下一轮用空 edits 重发 / 即可（无需重写 HTML）。 — why: render_draft 返回 owner_browser_unavailable:cloud_browser_held（站长未购额外 Cloudflare 浏览器时长）；契约本身已过 check_design，仅剩首屏绘制一件事。 (from run_7f2c7e80-267-design)

## Lessons
- 2026-12-12 · Re-reading a file/output already fetched in the same turn returns a set-aside pointer chain instead of content — never write a file whole from memory when its current text was not actually delivered this turn; restore un — why: In run 8 a blind whole-file rewrite of worker.mjs/wrangler.toml invented structure and a syntax bug; git checkout of the untouched files recovered them, and every later write used freshly delivered text. (from run_2dbd2f8e-378)
