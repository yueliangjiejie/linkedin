# Waffo 支付链路静态核验：webhook 签名校验、幂等与商品变量

- 变更：Waffo 支付链路接入核验（仅预览，不开放收费）
- 本报告对应任务：核验 Waffo webhook 签名校验、幂等与商品变量配置（三条并行审计线之一）
- 基线：main `93e61b776d8e4d418d98f3a84caa86b684d7f5dd`（默认分支当前 head）
- 方法：纯静态读取。审计输入：backend/auth.mjs、backend/billing.mjs、backend/util.mjs、worker.mjs、wrangler.toml、migrations/0002_create_plans_orders.sql、package.json。未对 Waffo 发起任何调用、未产生任何扣款、未改动任何密钥或环境变量、未改动任何代码。
- 核验盲区声明：backend/pay.mjs 在仓库文件索引中存在（worker.mjs 从中导入 `handlePay`），但本次执行提供的仓库快照未载入其文件内容。凡位于 pay.mjs 内部的逻辑一律记为「未能核验」并进入缺口清单 G-1，不做臆测。

## 结论速览

| 环节 | 结论 | 关键位置 |
|---|---|---|
| Checkout 跳转（路由与配置侧） | 存在且一致；pay.mjs 内部逻辑未能核验（G-1） | worker.mjs `apiResponse`、wrangler.toml |
| Google 登录回跳 | 存在、链路完整；两处薄弱（W-1 回跳落点、W-2 密钥未挂） | backend/auth.mjs |
| Webhook 签名校验 | 未能核验（实现位于 pay.mjs，本次快照未载入）；外围证据存在 | backend/pay.mjs（盲区）、worker.mjs |
| 幂等键 | 设计层存在（UNIQUE + event_dedupe）；执行层未能核验（G-1） | migrations/0002、worker.mjs `scheduled` |
| 商品/优惠券变量 | 两环境取值已记录，命名与契约逐字一致；pay.mjs 读取点未能核验（G-1） | wrangler.toml |

## 1. Checkout 跳转

**结论：外围存在且一致；会话创建与跳转实现位于 backend/pay.mjs，未能核验（G-1）。**

已核验的代码路径：
- 路由入口（worker.mjs）：`import { handlePay } from "./backend/pay.mjs"`；`apiResponse()` 中 `pathname.startsWith("/api/pay/")` → `handlePay(request, env, pathname)`。/api/* 在资产层之前应答、永不被尾斜杠重定向；handler 抛错统一 500 `internal_error`，栈只进日志不回给调用方。
- 定价契约（migrations/0002 与 backend/billing.mjs 回退常量，两处一致）：pro $9/月、$90/年；team $29/月、$290/年；free $0；额度 pro 200、team 600；席位 1/3。四档价格与免费评分未被本次改动。
- 商品与门店变量：wrangler.toml 在 [env.preview.vars] 与 [env.production.vars] 各自定义 WAFFO_STORE_ID、四个 WAFFO_PRODUCT_* 与 WAFFO_COUPON_PRO_INTRO（取值见 §6）。
- SDK：package.json 依赖 `@waffo/pancake-ts@0.30.0`。

未能核验（G-1）：pay.mjs 是否读取上述变量、checkout 会话如何创建、跳转方式（顶层 302 / 表单提交 / SDK 托管页）、结账是否做登录门控。

## 2. Google 登录回跳

**结论：存在且链路完整；两处薄弱点（W-1、W-2），安全形态无缺口。**

已核验的代码路径（backend/auth.mjs）：
- `/api/auth/config` → `{ sign_in_ready }`，由 `signInReady()`（GOOGLE_CLIENT_ID 与 GOOGLE_CLIENT_SECRET 是否都已存在）决定。
- `/api/auth/google/start`：限流 10 次/60s（D1 固定窗口，backend/util.mjs `rateLimited`，限流器出错时失败开放）；未配置密钥时对 HTML 请求 302 回 `/?sign_in=google_auth_not_configured`（绝不 503），JSON 请求 409；就绪后生成 16 字节随机 state、写入 `oauth_states`，302 到 `accounts.google.com/o/oauth2/v2/auth`，`redirect_uri = {请求 origin}/api/auth/google/callback`，scope `openid email profile`，`prompt=select_account`。
- `/api/auth/google/callback`：限流 10 次/60s；code 与 state 必填；**state 单次使用**——`DELETE FROM oauth_states WHERE state = ?1 AND created_at > ?2`（1 小时窗口），`meta.changes` 为 0 即 400 `invalid_state`（已用或过期 state 一律拒绝，防重放）；向 `oauth2.googleapis.com/token` 换 code（redirect_uri 与 start 一致，均由请求 origin 构造，不依赖 NEXT_PUBLIC_SITE_URL）；解码 id_token 取 `sub`/`email`；users 表按 google_sub upsert（新用户 tier='free'）；写 sessions（30 天）并下发 `li_session` cookie（`HttpOnly; Secure; SameSite=Lax; Max-Age=30d`）；302 到 `/?signed_in=1`。
- 清理（worker.mjs `scheduled()`）：每日删除创建超过 1 小时的 oauth_states。

薄弱点：
- W-1（结账相关）：callback 固定回首页 `/`，无 return_to 参数——从 /pricing/ 触发登录的访客被送回首页，需自行返回结账位置。cookie 为 SameSite=Lax，Google 顶层 302 回跳可正常携带，回跳本身可用。
- W-2（部署事实）：GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET 尚未挂到 Worker（auth.mjs 文件头注释与 /api/auth/config 的降级形态一致），登录链路代码就绪但未激活，等待站主在平台侧完成 Google 授权后自动打开。

## 3. Webhook 签名校验

**结论：未能核验——实现位于 backend/pay.mjs（本次快照未载入其内容，G-1）；外围证据存在。**

已核验的外围事实：
- worker.mjs 把全部 /api/pay/* 交给 handlePay，异常统一 500 且不外泄栈。
- wrangler.toml 注释明确：preview 用 PAYMENT_TEST_* 密钥对、production 用正式 PAYMENT_* 密钥对；两组密钥都不在 toml 中（Worker secrets，无泄漏面）。
- worker.mjs 的 http→https 重定向对非 GET/HEAD 用 308（保留方法与 body），webhook 若被 http 打到不会被降级为无 body 的 GET。

未能核验（G-1）：pay.mjs 是否对 Waffo webhook 做签名/HMAC 校验、算法与常量时间比较、引用的密钥名（如 PAYMENT_WEBHOOK_SECRET / PAYMENT_TEST_WEBHOOK_SECRET）、校验失败时的拒绝路径与状态码。

对照平台侧事实（owner 会话记录，非仓库证据）：Waffo 正式商户已验证、正式密钥平台侧已保存，但本站 webhook 登记与订单回执未确认——与「仓库内未能核验」结论一致。

## 4. 幂等键

**结论：设计层存在；执行层（pay.mjs 写入点）未能核验（G-1）。**

已核验：
- 模式层（migrations/0002）：`orders.provider_order_id TEXT UNIQUE`——同一 provider 订单号无法重复成单，是幂等的最后防线；orders 表另备 provider_session_id / provider_customer_id / provider_subscription_id / provider_payment_id 列，可承载 Waffo 各级外部 id。
- 清理层（worker.mjs `scheduled()`）：`DELETE FROM event_dedupe WHERE created_at < ?1`（保留 30 天），批内注释写明 `seen webhook ids after a month`，即设计上已处理的 webhook 事件 id 记录在 `event_dedupe` 表。

未能核验（G-1）：pay.mjs 是否在处理 webhook 前先写/查 event_dedupe 去重、是否用 ON CONFLICT 消化 provider_order_id UNIQUE 冲突、续订事件是否按 billing.mjs 注释约定「刷新 orders.created_at」。
- 附注：event_dedupe 的建表语句不在本次可读迁移集（0002 仅 plans/orders），其列结构无法静态确认。

## 5. 支付后权益读侧与取消入口（读侧核对）

- 读侧存在（backend/billing.mjs `activeTier()`）：取该用户最近一条 status='paid' 订单，月付 32 天、年付 371 天（自 created_at 起）；到期将 users.tier 写回 'free'；`/api/auth/me` 返回 tier / generation_allowance / generation_used。billing.mjs 注释明确「续订 webhook 刷新订单 created_at」是这套读侧的前提——该写侧在 pay.mjs，未能核验（G-1）。
- 取消续订入口：在本次全部可读文件（auth/billing/util/worker/wrangler/migration/package.json）中未出现任何 cancel 代码路径 → 记为缺失（G-3），由权益与取消主线的报告跟进。

## 6. wrangler.toml 商品与优惠券变量对照（两环境）

| 变量 | preview | production | 一致性结论 |
|---|---|---|---|
| WAFFO_STORE_ID | `STO_0z8cvwq4BwoQJPusM2rX5n`（顶层 [vars] 与两环境 vars 同值） | 同左 | 一致，同一门店 |
| WAFFO_PRODUCT_PRO | `PROD_6sLGjYpmJpjEFsaf4EiPMe` | `PROD_6sLGjYpmJpjEFsaf4EiPMe` | 一致（注释：测试环境建品后发布，生产复用同一商品 ID） |
| WAFFO_PRODUCT_PRO_ANNUAL | `PROD_4fVBC286EO4xr6fikJaPMV` | `PROD_4fVBC286EO4xr6fikJaPMV` | 一致 |
| WAFFO_PRODUCT_TEAM | `PROD_605FR3NcLZhvVZkVsxa5YP` | `PROD_605FR3NcLZhvVZkVsxa5YP` | 一致 |
| WAFFO_PRODUCT_TEAM_ANNUAL | `PROD_12bnowTJ6bjIuda2a06il5` | `PROD_12bnowTJ6bjIuda2a06il5` | 一致 |
| WAFFO_COUPON_PRO_INTRO | `CPN_6cogWp6pgZPOiGM6tbv8IG` | `CPN_6FKHWxK4nkDLR9vxwozFdC` | 两环境不同值，符合 toml 注释「测试券 / 正式环境券」分工 |

- 与引用处的一致性：变量命名与变更契约（WAFFO_PRODUCT_PRO / _PRO_ANNUAL / _TEAM / _TEAM_ANNUAL、WAFFO_COUPON_PRO_INTRO）逐字一致；pay.mjs 内的读取点未能核验（G-1），名字级引用确认待补。首月 $1 的实际金额由 Waffo 门店侧券配置决定，仓库内无法静态确认（G-4）。
- PAYMENT 密钥对引用方式：wrangler.toml 不含任何 PAYMENT_* 取值（正确：secrets 不落 toml）；仅注释指明 preview→PAYMENT_TEST_*、production→PAYMENT_*。运行时引用点在 pay.mjs，具体密钥名未能核验（G-1）。同类对照：GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET 亦为 secrets，auth.mjs 以 `env.` 判存。
- 其余核对：SHIPSITE_ENVIRONMENT 两环境分别为 preview / production，取值正确；D1 分库正确（preview = linkedin-preview `def53f59-4c08-4d91-ae50-4ccc60f42552`，production = linkedin-prod `b93df06f-c164-4104-9a52-e53b11858ed1`）。
- **发现 G-2**：[env.production.vars] 的 NEXT_PUBLIC_SITE_URL = `https://prj-e2dbb3c3-ed6-linkedin.shipsite-preview.dev`，与 preview 同值，而生产主机是 linkedinoptimizer.org。Google 登录回跳不受影响（redirect_uri 用请求 origin 构造）；若 pay.mjs 用该变量构造结账回跳 URL，生产结账会回预览域。按本任务约束（不改环境变量）仅记录、不修改。

## 7. 缺口清单

| # | 缺口 | 位置 | 严重度 | 建议跟进 |
|---|---|---|---|---|
| G-1 | backend/pay.mjs 内容未随本次快照载入：checkout 会话创建与跳转方式、WAFFO_* 与 coupon 读取点、webhook 签名校验（算法 / 常量时间比较 / 密钥名 / 拒绝路径）、event_dedupe 幂等写入、provider_order_id UNIQUE 冲突消化、续订刷新 created_at、users.tier 提升，均无法静态确认 | backend/pay.mjs | 高（本任务核验盲区） | 携带 pay.mjs 内容重跑本审计，或对该文件做一次人工 review |
| G-2 | 生产环境 NEXT_PUBLIC_SITE_URL 指向预览域，而非 linkedinoptimizer.org | wrangler.toml [env.production.vars] | 中 | 改为生产域名（环境变量改动，本次按约束不动，仅记录） |
| G-3 | 未发现任何「取消续订」代码路径 | 本次全部可读文件 | 中 | 由权益与取消主线核验/补齐 |
| G-4 | 首月 $1 是否生效取决于 Waffo 门店侧 CPN 券配置，且两环境券 ID 不同，需在门店后台分别确认金额 | wrangler.toml + Waffo 后台 | 低 | 开通收款后按 toml 注释中的 P48/P50 首单核验确认 |
| G-5 | 登录回跳固定回首页 `/` 不回结账位置（W-1）；GOOGLE 密钥未挂、登录未激活（W-2） | backend/auth.mjs | 低/中 | 增加 return_to 回跳；站主完成 Google 授权后链路自动激活 |
| G-6 | 页面 CSP `form-action` 白名单含 `connect.stripe.com`（历史遗留）而无任何 Waffo 域；`frame-src` 仅 self + youtube-nocookie。若 Waffo checkout 走 iframe 内嵌或 form POST 托管页会被拦；走顶层 302 跳转则不受影响——取决于 pay.mjs 实现（G-1） | worker.mjs 响应头 CSP | 待定 | G-1 关闭后按 checkout 打开方式决定是否加域 |

## 8. 总结

- 仓库外围（路由、变量、库表、清理、权益读侧、Google 回跳）代码路径完整且互相一致；四档价格（$9/$90/$29/$290）与免费评分未被触碰，本次无任何改动会打开收费。
- 核心待确认项集中在 backend/pay.mjs（G-1）：webhook 签名校验与幂等的执行逻辑本次无法静态背书。wrangler.toml 注释声明 production 收款需站主明确批准后才上线、首单需按 P48/P50 核验；该门控是否在代码内强制同样待 G-1 确认。在 G-1、G-2 关闭并通过首单核验之前不应开放收费。
- 本报告为纯静态核验产物：未调用 Waffo、未发起任何扣款、未写 owner-confirmation、未修改密钥、环境变量或任何代码。
