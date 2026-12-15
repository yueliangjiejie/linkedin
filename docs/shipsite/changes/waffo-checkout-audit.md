# Waffo 支付链路核验：pricing 结账入口与首月优惠参数

- 任务：`task_b98f2734a3824183be06`（核验 pricing 结账入口与首月优惠参数）
- 关联 Change：Waffo 支付链路接入核验（仅预览不开放收费）
- 基线：pinned base `93e61b776d8e4d418d98f3a84caa86b684d7f5dd`（平台核验：与默认分支当前 head 一致）
- 方式：纯静态核验。只读仓库快照，唯一写入是本报告文件；未调用 Waffo、未发起任何真实或测试扣款、未写 owner-confirmation、未改动收费开关。
- 行号说明：行号按基线快照逐行计数，关键引用附原文片段；若后续提交使行漂移，以片段检索为准。

## 1. 结论摘要

1. **/pricing/ 与 /zh/pricing/ 当前没有任何结账按钮**。站点按 free-first（`publicSalesAllowed=false`）发布：定价组件只渲染「即将上线」文案，页面上不存在指向 `/api/pay` 的链接（见 §5）。因此「每档结账按钮的商品变量与 coupon 参数」按**未接线**记录，预期取值见 §2。
2. **四档价格与 `content/pricing.json` 定价契约完全一致**：Pro 月付 $9、Pro 年付 $90、Team 月付 $29、Team 年付 $290（见 §3）。
3. **首月优惠是本次核验出的最大缺口**：任务口径为「首月 $1（WAFFO_COUPON_PRO_INTRO）」，而定价契约、页面、FAQ 与结构化数据一致写的是「首月 $2」，且快照内没有任何前端代码把 coupon 传给 checkout（缺口 G2、G5，见 §7）。
4. **免费评分路径零改动**（见 §4）。
5. **默认英文与 /zh/ 切换行为不变**（见 §6）。

## 2. 逐档核验表：结账按钮 × 商品变量 × coupon

两条路由（`/pricing/`、`/zh/pricing/`）由同一组件渲染（`components/native/PricingPage.tsx` L43–46 按 `pageLanguage` 取文案分支，档位数据同源），以下结论对两条路由同时成立。

| 档位 | 页面价格 | 结账按钮（现状） | 预期商品变量及取值（来源行号） | 预期 coupon 及取值（来源行号） | 状态 |
| --- | --- | --- | --- | --- | --- |
| Free | $0（PricingPage.tsx L48–59） | 无（免费档，无结账） | 无 | 无 | 免费路径 ✓ 未改动 |
| Pro · 月付 | 首月 $2，之后 $9/月（PricingPage.tsx L79–81） | **无按钮**，仅 coming-soon 文案（PricingPlans.tsx L68–74） | `WAFFO_PRODUCT_PRO` = `PROD_6sLGjYpmJpjEFsaf4EiPMe`（wrangler.toml L54 preview / L97 production） | `WAFFO_COUPON_PRO_INTRO`（wrangler.toml L58 preview = `CPN_6cogWp6pgZPOiGM6tbv8IG`；L101 production = `CPN_6FKHWxK4nkDLR9vxwozFdC`） | **未接线**（G1、G2、G5） |
| Team · 月付 | $29/月（PricingPage.tsx L88–89） | **无按钮**，同上 | `WAFFO_PRODUCT_TEAM` = `PROD_605FR3NcLZhvVZkVsxa5YP`（wrangler.toml L56 / L99） | 无（契约无首月优惠） | **未接线**（G1） |
| Pro · 年付 | $7.50/月，按年 $90（PricingPage.tsx L99–102） | **无按钮**，同上 | `WAFFO_PRODUCT_PRO_ANNUAL` = `PROD_4fVBC286EO4xr6fikJaPMV`（wrangler.toml L55 / L98） | 无 | **未接线**（G1） |
| Team · 年付 | $24.17/月，按年 $290（PricingPage.tsx L108–111） | **无按钮**，同上 | `WAFFO_PRODUCT_TEAM_ANNUAL` = `PROD_12bnowTJ6bjIuda2a06il5`（wrangler.toml L57 / L100） | 无 | **未接线**（G1） |

「预期商品变量」依据：`wrangler.toml` 在 preview 与 production 的 `[*.vars]` 里各配一套 `WAFFO_PRODUCT_*` 与 `WAFFO_COUPON_PRO_INTRO`（注释 L51–53 说明 preview 走 `PAYMENT_TEST_*` 测试密钥；L92–96 说明 production 走正式 `PAYMENT_*` 且「never goes live before the owner's explicit approval」）。快照内的定价前端代码没有任何位置读取这些变量或构造 checkout 链接——它们目前只是 Worker 环境变量。

「无按钮」依据：PricingPlans.tsx L27–32 注释「paid plans carry a coming-soon note instead of a checkout control; the CTA markup goes in when payments are turned on」，以及 L68–74 输出的唯一付费提示 `<p className="plan-freenote plan-soon">{labels.comingSoon}</p>`；PricingPage.tsx L39–41 注释「paid tiers show the coming-soon note instead of a checkout control — no link into /api/pay anywhere — until payments are turned on」。`labels.comingSoon` 由 `s.plansProTeamPrefix + s.plansComingSoon` 拼出（PricingPage.tsx L119；`lib/ui-strings.ts` zh L68–69，en 对应键）。

## 3. 价格一致性核验（页面 ↔ content/pricing.json）

| 价格 | 页面证据（components/native/PricingPage.tsx） | 契约证据（content/pricing.json） | 结论 |
| --- | --- | --- | --- |
| Pro 月付 $9 | L80 `strike: zh ? "$9/月" : "$9/month"`；L81 `note: … "Then $9/month. Cancel anytime."` | en L17 Pro 条目「$2 for the first month, then the standard monthly price」；en L4 description「then $9/month」；en schema offers `"price": "9.00"`（L78）；zh L112 | ✓ 一致 |
| Pro 年付 $90 | L101 `note: … "$90 billed annually · Save 17%"`；L102 `"One annual payment of $90"` | en L19「Pro annually $90 ($7.50 a month, 17% off)」；zh L114「专业版年付 $90（合每月 $7.50，省 17%）」；en FAQ 答案 L52「a single $90 payment」 | ✓ 一致 |
| Team 月付 $29 | L88 `headline: "$29"`；L89 `unit: … "/month"` | en L18「$29/month. 600 cloud rewrites…」；en schema `"price": "29.00"`（L84）；zh L113「$29/月」 | ✓ 一致 |
| Team 年付 $290 | L110 `note: … "$290 billed annually · Save 17%"`；L111 `"One annual payment of $290"` | en L19「Team annually $290 ($24.17 a month, 17% off)」；zh L114「团队版年付 $290（合每月 $24.17，省 17%）」 | ✓ 一致 |

四档主价全部与契约一致，无缺口；免费档 $0 亦一致（en L16 / zh L111 ↔ PricingPage.tsx L51 `headline: "$0"`）。

## 4. 免费评分路径核验结论

**结论：免费评分代码路径未被改动。**

- 本次变更对源码的 diff 为空：唯一写入是本报告 `docs/shipsite/changes/waffo-checkout-audit.md`，未触碰任何 `.ts`/`.tsx`/`.json`/`.mjs` 文件，因此免费评分路径相对基线 `93e61b7` 零改动。
- 免费档卡片原样保留：$0、不限次评分、「无需注册」「文本全程不出设备」（PricingPage.tsx L48–59）。
- 免费入口 CTA 原样保留：契约 `ctas`「Start with a free score」/「先去免费评分」→ `href: "/"`（pricing.json en L8、zh L103），PricingPage 末尾 ctas 渲染块把 `href === "/"` 改写为 `/#tool`（`href={cta.href === "/" ? "/#tool" : cta.href}`）；免费入口不被任何付费元素拦截。

## 5. 真实扣款调用路径核验

**结论：静态代码中不存在可从 /pricing/ 或 /zh/pricing/ 触发真实扣款的路径。**

- 页面自身渲染的链接（不含未随快照提供的站头/站脚组件）只有：`/#tool`（免费 CTA）、`/refund/`、`/profile/`；没有 `/api/pay/*` 锚点（PricingPage.tsx L39–41 注释明示「no link into /api/pay anywhere」）。
- 定价相关客户端组件没有对 `/api/pay` 的 fetch：PricingPlans.tsx 只有计费切换 `useState`（L42）；`components/Paywall.tsx` 的 Checkout 只输出 `rel="nofollow"` 锚点（L211；注释 L29–30 说明 nofollow 是防止爬虫跟随打开真实 checkout），且未被 PricingPage 引用。
- `components/ShipsitePlanAction.tsx` 只处理回跳 query（`?checkout=canceled|failed`，L48–51），恢复既有按钮可见性，注释明示「A return query is neither an order nor a price」（L3–5）；不创建订单、不发起扣款。
- Worker 侧 `/api/pay/*` 路由到 `backend/pay.mjs` 的 `handlePay`（worker.mjs L52 `import { handlePay } from "./backend/pay.mjs";`，`apiResponse()` 内分发约 L246 `else if (pathname.startsWith("/api/pay/")) …`），但定价页面不会触达该路径；`backend/pay.mjs` 内容未随本快照提供（见 G3），本报告不对其内部断言。
- `wrangler.toml` L94–96 注释：production 在站主明确批准前不开放，首个真实结账须届时核验（P48/P50）。

## 6. 默认英文与 /zh/ 切换行为

- `lib/i18n.ts` L1 `DEFAULT_LOCALE = "en"`；L3–5 `pageLanguage` 以 `/zh/` 前缀判 zh、否则 en —— 行为不变。
- `PricingPage.tsx` L44、L46 以 `pageLanguage(route.path)` 分支文案；两条路由共用同一组件与同一份档位数据（仅字符串分支不同）；月/年切换（PricingPlans.tsx L42）与文案表（`lib/ui-strings.ts`：zh L65–70 与 en 对应键 `pricingToggleAria` / `pricingMonth` / `pricingYear` / `plansComingSoon` / `plansProTeamPrefix` / `paymentMarks`；`uiStringsFor` 对缺失语言回退 en）均未改动。
- 中文文案来自现有组件分支与 ui-strings 表，未引入任何旧中文版本文件；本次零源码改动，故「不用旧中文版本覆盖」自动满足。

## 7. 缺口清单（启用收费前必须逐项关闭）

- **G1 · 结账按钮不存在（阻断项）**：/pricing/ 与 /zh/pricing/ 的付费档只渲染 coming-soon（PricingPlans.tsx L27–32、L68–74；PricingPage.tsx L39–42）。启用收费时需为四个付费档新增 `/api/pay/checkout` 按钮，并把 `plan=pro / pro-annual / team / team-annual` 映射到 §2 表中的 `WAFFO_PRODUCT_*`；该映射代码不在本快照内（依赖 G3）。
- **G2 · 首月优惠金额口径不一致（需站主裁决）**：本任务口径为「首月 $1（WAFFO_COUPON_PRO_INTRO）」，而契约与页面一致写「首月 $2」，共五处：pricing.json en L4（description）、en L17（Pro 条目）、en FAQ L51–52、en schema FAQPage L89、zh L112 与 zh FAQ L137；另有 PricingPage.tsx L79 headline 与 L36 注释。裁决前不得把「首月 $1」写进页面或 checkout 参数：若真实优惠是 $2，只需修正任务口径；若是 $1，需另行开任务修改 `content/pricing.json`（本次不可写，且 Change 明确不改四档主价）。同时 `WAFFO_COUPON_PRO_INTRO` 的实际折扣金额无法从仓库代码证实。
- **G3 · backend/pay.mjs 证据缺口**：该文件在仓库索引中存在并被 worker.mjs L52 引用，但其内容未随本次快照提供，checkout→Waffo 的商品变量取值、coupon/offer 参数名、签名校验与幂等键无法在本报告给出行号级证据。worker.mjs 能证明的仅有：路由分发（约 L246）与定时清理 `event_dedupe`（注释 L222–224「seen webhook ids after a month」，`DELETE FROM event_dedupe` 约 L231）——提示存在 webhook 幂等存储，但 `backend/pay.mjs` 是否使用它未证实。该线由并行任务「核验 Waffo webhook 签名校验、幂等与商品变量配置」覆盖；其结论未落地前 G3 保持开放。
- **G4 · 回跳组件的 DOM 契约不匹配**：`ShipsitePlanAction.tsx` 依赖 `.ss-plans-wrap` / `.ss-plan-action` / `.ss-plan[data-billing]` / `.ss-plan-periods` 标记（L53–55、L58–59），而本仓库定价组件输出的是 `.plans` / `.plans-grid` / `.plan-card` / `.plan-toggle`；快照内没有任何文件生成 `ss-*` 标记。即 Google 登录/checkout 回跳后的「恢复套餐按钮与计费周期」逻辑在定价页没有挂载点（若该标记由平台注入则不在本仓库可见，需平台侧确认）。启用收费时需补齐。
- **G5 · 首月优惠传递通道未接线**：checkout URL 契约只有 `?plan=…`（Paywall.tsx L52 示例注释；L68–70 `offerIsShowable` 正则只校验 href 以 `/api/pay/checkout` 开头）；没有任何代码路径携带 coupon/首月优惠参数。启用时必须决定传递方式（如 `?offer=<id>`，id 须满足 `ShipsitePlanAction.tsx` L29 的 tag 正则与 L50–51 的校验），并确认 `backend/pay.mjs` 接受该参数并映射到 `WAFFO_COUPON_PRO_INTRO`（未证实，依赖 G3）。

## 8. 启用收费前的非代码前提（本报告仅记录，不执行）

- 站主本人完成 Google 登录授权并在 Studio 确认「开通登录和收款」（平台侧统一卡点，来自本轮站主会话；代码核验不能替代该授权）。
- 站主明确批准后才写 owner-confirmation、开放收费；首个真实结账须届时核验（`wrangler.toml` L92–96 注释亦如此要求）。
- 本次未调用 Waffo、未发起任何真实或测试扣款、未写 owner-confirmation、未改动收费开关、未改四档价格与免费评分、未动默认语言与 /zh/ 行为。

## 9. 核验方法

逐文件静态阅读平台提供的基线快照（12 个已加载文件：PricingPage.tsx、PricingPlans.tsx、Paywall.tsx、ShipsitePlanAction.tsx、content/pricing.json、lib/i18n.ts、lib/ui-strings.ts、worker.mjs、next.config.ts、tsconfig.json、package.json、wrangler.toml），对引用处逐行计数行号；`backend/pay.mjs` 仅确认其存在与被引用（G3，内容未随快照提供）。未运行任何命令、未访问网络、未触发任何构建或支付调用。
