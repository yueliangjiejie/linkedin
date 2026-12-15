# Waffo 支付链路审计：支付后权益开通、云端改写门控与取消续订入口

- Task: task_8853149690e545089e08（核验支付后权益开通、云端改写门控与取消续订入口）
- 基线: main @ 93e61b776d8e（pinned base，即当前默认分支头）
- 方式: 纯静态核验。不构建、不预览执行、不调用 Waffo、不发起任何扣款、不写 owner-confirmation、零业务代码改动。

## 0. 证据面与限制

- 本轮上下文加载了内容的 14 个文件：migrations/0002_create_plans_orders.sql、migrations/0003_create_usage_counters.sql、backend/billing.mjs、lib/capabilities.ts、lib/capability-runtime.ts、lib/capability-ops/text-transform.ts、components/AccountArea.tsx、components/Paywall.tsx、components/native/PricingPlans.tsx、components/native/ScoreRewriteTool.tsx、wrangler.toml、package.json、next.config.ts、tsconfig.json。
- backend/pay.mjs 与 package-lock.json 只出现在文件索引里，内容未进入本轮上下文；对本轮核验必需的 backend/pay.mjs 的作用域请求已被运行时拒绝（agent_scope_request_conflict，按修复要求本轮不再重复请求）。因此 webhook / checkout / /api/pay/portal 的处理器内部逻辑在本报告中一律标记为「未验证跳」，由并行任务「核验 Waffo webhook 签名校验、幂等与商品变量配置」负责确认，其结论应回填本报告 1.2。

## 1. 权益开通：从 webhook/回跳到生效的完整代码路径

### 1.1 已验证跳（逐条核对于本轮加载代码）

| # | 跳 | 证据 |
| --- | --- | --- |
| V1 | 订单落库锚点：orders 表含 user_id、tier、billing_period、status、provider_order_id（UNIQUE 约束）、provider_session_id / customer_id / subscription_id / payment_id、amount_usd、created_at，并建 orders_user_idx | migrations/0002_create_plans_orders.sql |
| V2 | 权益读取：backend/billing.mjs 的 activeTier(env, user) 按 user_id 取 orders 中 status='paid' 的最新一条（ORDER BY created_at DESC LIMIT 1），monthly 自 created_at 起 32 天、annual 371 天内有效 | backend/billing.mjs activeTier |
| V3 | 续期与到期：续费 webhook 刷新订单 created_at 即延续有效期（文件头注释明确此契约）；到期时 activeTier 主动 UPDATE users SET tier='free'；到期只关新访问，已产出内容按自身 7 天窗口保留 | backend/billing.mjs 文件头注释与 activeTier |
| V4 | 计划真源：plans 表是唯一真源（migration 0002 的 upsert 种子：额度 free 0 / pro 200 / team 600，席位 1/3，$9 / $90 / $29 / $290）；billing.mjs 的 TIER_* 常量仅为表缺失时兜底，数值与表一致 | migrations/0002、backend/billing.mjs planRows / allowanceFor / TIER_* |
| V5 | 前端可见性：GET /api/auth/me 返回 {user, plan, subscription}；AccountArea 的 accountOf 解析该信封（兼容 {data:…} 外层），subscription = data.subscription === true（字段缺省时按 plan !== 'free' 推断） | components/AccountArea.tsx accountOf 及文件头 Worker 契约注释 |
| V6 | 回跳即刷新：登录链接 /api/auth/google/start?returnTo=<当前页>；useAccount 在页面加载与 pageshow（含 Back 恢复）时重读 /api/auth/me，支付回跳落地页无需手动刷新即可显示新 plan 与入口 | components/AccountArea.tsx useAccount |
| V7 | 入口可达：signed-in 菜单的同一份 items 同时渲染在头部 layout=menu 与手机菜单 layout=list，凡挂载 <AccountArea /> 的页面都可达 | components/AccountArea.tsx AccountAreaView |

### 1.2 未验证跳（本报告读不到实现，归入 GAP-2 / GAP-4）

1. Waffo webhook → 验签 → 幂等写 orders(status='paid', provider_order_id, created_at) → 写 users.tier=<tier>：V1 的 UNIQUE 与索引在 DB 层支持幂等 upsert，但处理器（backend/pay.mjs）本轮不可读，验签与写库顺序未核。
2. 支付回跳 → 订单确认 → 会话与订单状态最终一致：worker.mjs 与回跳页不在本轮可读集。
3. /api/auth/me 的服务端组装：plan 是否直接取自 activeTier 目前只有 AccountArea 文件头注释中的契约描述，handler 本体未读（GAP-4）。

### 1.3 关键更正性发现：lib/capabilities.ts 与付费权益无关

lib/capabilities.ts 是引擎生成的 capability 契约清单，当前只绑定 contact-message（execution client、privacy in-browser、pipeline [count]）。它不含任何权益写入逻辑，也不含付费能力绑定。因此「支付后权益生效」的实际生效点是 orders 行 + users.tier 经 billing.activeTier（V2–V3），再经 /api/auth/me → AccountArea（V5–V6）呈现，而不是写入 lib/capabilities.ts。若「云端改写」要作为付费 capability 接入该运行时，其契约在 capabilityContracts 中缺失（GAP-1）。

## 2. 云端改写付费门控

### 2.1 判定位置：不存在（缺口 GAP-1，判为未实现而非位置未找到）

- components/native/ScoreRewriteTool.tsx 全部在浏览器内执行：评分走 lib/scoring 的 scoreDim / scoreComplete / scoreAll，草稿走 lib/draft 的 editDraft；组件内没有任何网络调用（仅有的异步是剪贴板 copyText 与 setTimeout 分步动画）。
- 该组件未引入 useAccount / AccountArea，未使用 Paywall.tsx 的 OfferCard / LimitCard / WaitCompare，无 data-shipsite-paywall / data-shipsite-checkout 标记，无任何 plan 判定分支。
- lib/capabilities.ts 未绑定 score-rewrite 能力（组件上的 data-capability 标记只是标注，运行时不据此做门控）。
- usage_counters 表（migration 0003）与 backend/billing.mjs 的 monthlyUsed 读取已就位，但本轮加载代码中没有写入点，也没有以 allowanceFor / monthlyUsed 结果做放行或拒绝的调用方；wrangler.toml 的 D1 注释虽把「cloud-rewrite store」列为库内概念，没有任何已加载代码读写它。

结论：当前代码不存在「云端改写」服务端路径，付费门控判定点因此不存在 → GAP-1（高严重度，直接阻断「支付后云端改写可用」的产品验收）。未来落位点应在云端改写入口处：以 activeTier（或 /api/auth/me 的 plan）判定付费，用 allowanceFor + monthlyUsed 对 usage_counters 做额度校验与扣减，并接 Paywall 的 wait / limit / result 时刻。

### 2.2 免费额度不受影响：结论明确成立（含证据边界）

- 评分与草稿生成完全在浏览器内、无需登录、不经过任何后端计数（2.1 证据），免费路径没有任何会被付费门控触碰的点；免费评分功能本次未被改动（本任务零代码改动）。
- 边界说明：该结论的证据面是本轮加载的 14 个文件；若未加载文件（如 worker.mjs、其他页面）存在云端调用，按 GAP-2 口径由后续核验覆盖。就本轮证据而言，免费额度不受影响的结论成立。

## 3. 取消续订入口：存在性核验结论

- 存在：components/AccountArea.tsx 中，signed-in 且 subscription 为 true 时渲染「Manage subscription」→ portalHref（默认 /api/pay/portal），带 data-shipsite-billing-portal 标记；menu 与 list 两种布局共享同一份 items（V7），头部与手机菜单均可达。
- 行为自洽：到期后 activeTier 把 users.tier 写回 free，/api/auth/me 的 plan 随之为 free，入口自动消失；free 用户看到的是 Upgrade → /pricing/。
- 未验证跳：/api/pay/portal 的 handler 是否真打开 Waffo 侧的订阅管理（含取消续订）本轮不可读 → GAP-3。
- 定价页说明：components/native/PricingPlans.tsx 当前为 free-first——付费卡只渲染 coming-soon 文案，完全没有 checkout 控件（组件注释明确 no checkout control anywhere），因此定价页没有、也不应有取消入口；这不计为缺口。
- 结论：取消续订入口存在且静态可达（账户菜单 → /api/pay/portal）；其后端取消动作未验证，按 GAP-3 记录，缺失风险不在入口本身而在 handler。

## 4. 收费开放与 owner-confirmation 核验

- 未开放收费：PricingPlans 无任何 checkout 控件；Paywall.tsx 的 checkout 卡片是 starter 组件，本轮加载的页面都没有实例化它们；ScoreRewriteTool 无 checkout 链接；已加载文件中没有任何启用收费的开关被置真。
- wrangler.toml 注释明确：生产用 live PAYMENT_* 密钥、never goes live before the owner's explicit approval，首个真实 checkout 留待批准后核验（P48/P50）。WAFFO_PRODUCT_PRO / PRO_ANNUAL / TEAM / TEAM_ANNUAL 与 WAFFO_COUPON_PRO_INTRO 在 preview 与 production 均已配置（coupon id 两环境不同：preview CPN_6cogWp6pgZPOiGM6tbv8IG / production CPN_6FKHWxK4nkDLR9vxwozFdC）。
- 本次任务未写入任何 owner-confirmation 工件，未发起任何 Waffo 请求或扣款。
- 顺带一致性核验：migration 0002 与 billing.mjs 兜底常量均为 pro $9/$90、team $29/$290、额度 200/600、席位 1/3，与四档定价契约一致；免费评分未被触碰。

## 5. 缺口清单

| 编号 | 缺口 | 严重度 | 说明与建议落点 |
| --- | --- | --- | --- |
| GAP-1 | 云端改写付费门控未实现 | 高（阻断「支付后云端改写可用」验收） | ScoreRewriteTool 无服务端调用、无 plan 判定、无 Paywall 时刻；lib/capabilities.ts 未绑定付费能力；usage_counters 无写入点。需专门任务实现云端改写 + activeTier / allowanceFor / monthlyUsed 门控 + Paywall 时刻接入 |
| GAP-2 | webhook / 回跳 → orders 落库 + users.tier 开通的处理器未验证 | 高（权益链路上半段依赖它） | backend/pay.mjs 本轮不可读（作用域请求被运行时拒绝）；验签、幂等写库、tier 写入待并行 webhook 审计任务确认并回填 1.2 |
| GAP-3 | /api/pay/portal 是否提供真实取消续订未验证 | 中 | 入口存在且可达（第 3 节）；handler 实现待读 backend/pay.mjs 后确认 |
| GAP-4 | /api/auth/me 的 plan / subscription 组装 handler 未读 | 中 | 目前只有 AccountArea 文件头注释的契约描述；需确认服务端以 activeTier 结果回填 plan |
| 观察 A | activeTier 在读路径上写 users.tier='free'（读函数带副作用）；同用户多张 paid 订单时取 created_at 最新一条；users 表建表迁移不在本轮可读集（billing.activeTier 的 UPDATE 是唯一可见引用） | 低 | 行为说明而非缺陷定论；若未来支持降级 / 并行订阅需复核 |

## 6. 本次任务的动作边界

本任务仅新增本报告文件（docs/shipsite/changes/waffo-entitlements-audit.md），零代码改动：不改四档价格、不改免费评分（ScoreRewriteTool 原样）、不触碰默认英文与 /zh/ 中文切换、不开放收费、不发起扣款、不写 owner-confirmation。验收检查 shipline-review 由运行时执行，本报告不自我判定其结果。
