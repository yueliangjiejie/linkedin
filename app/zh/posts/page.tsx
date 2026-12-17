import type { Metadata } from "next";

import { isPreviewDeployment, siteConfig } from "@/lib/site-config";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import ScoreRewriteTool from "@/components/native/ScoreRewriteTool";
import { DIM_ORDER } from "@/lib/scoring";
import { uiStringsFor } from "@/lib/ui-strings";

/**
 * /zh/posts/ — the Chinese post-optimizer page (static export:
 * trailingSlash turns this route into dist/zh/posts/index.html).
 *
 * It reuses the home tool as-is: ScoreRewriteTool with the zh dictionary
 * (lib/ui-strings.ts) and the public eight-dimension rules (lib/scoring.ts),
 * preset to the "post" task. Scoring runs entirely in the visitor's browser;
 * nothing on this page calls a server, a paywall, or analytics.
 *
 * The page renders its own document shell (on config-driven routes
 * PageRenderer owns <html>, but this route is not in the site's route table,
 * which is outside this task's writable claims), so the copy below is all
 * the page needs to build and export standalone.
 */

const s = uiStringsFor("zh");

const pageTitle = "LinkedIn 帖子优化评分";
const pageLead =
  "把帖子全文粘进下面的评分卡，点一次按钮：八个维度当场打分，每个扣分点都给一条「原文 → 改后」的改写。评分在你的浏览器里完成，文本不上传。";

const steps = [
  {
    title: "第一步：粘贴帖子全文",
    body: "从 LinkedIn 编辑框或草稿里把帖子全文原样复制进来，中英文都可以。",
  },
  {
    title: "第二步：点「开始免费评分」",
    body: "公开的八维规则逐项检查：首行钩子、篇幅、数字成果、行业关键词、AI 套话……每项给分，并写明扣分原因。",
  },
  {
    title: "第三步：照逐句改写逐条修改",
    body: "每个扣分点都配一条可直接复制的「原文 → 改后」；改完再评一次，对照总分看效果。",
  },
];

const dimRows = DIM_ORDER.map((id) => ({ label: s.dims[id].label, max: s.dims[id].max }));
const dimLine = `${dimRows
  .map((dim) => `${dim.label}（满分 ${dim.max} 分）`)
  .join(s.listSeparator)}。八项合计 100 分，规则与本站首页工具完全一致。`;

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "LinkedIn 帖子优化评分：八维打分与逐句改写",
    description:
      "把 LinkedIn 帖子全文粘进页面，按公开的八个维度当场打分，每个扣分点都给出逐句改写对照。评分在你的浏览器内完成，文本不上传，无需注册。",
    robots: isPreviewDeployment()
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}

export default function ZhPostsPage() {
  return (
    <html lang="zh">
      <body>
        <SkipLink />
        <SiteHeader config={siteConfig} />
        <main id="main">
          <div className="doc">
            <header className="doc-head">
              <h1>{pageTitle}</h1>
              <p className="doc-lede">{pageLead}</p>
            </header>

            <section id="tool" className="doc-section" aria-label="帖子评分卡">
              <ScoreRewriteTool language="zh" labels={s} initialTask="post" />
            </section>

            <section className="doc-section">
              <h2>怎么用</h2>
              <ol className="doc-list">
                {steps.map((step) => (
                  <li key={step.title}>
                    <strong>{step.title}</strong>
                    <p>{step.body}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section className="doc-section">
              <h2>公开的八维规则</h2>
              <p>{dimLine}</p>
              <p>
                帖子模式按 120–1500 字衡量篇幅；首行钩子、具体数字、行业搜索词、AI
                套话与排比模板腔都会被逐条指出，并各给一条改法。
              </p>
              <p>
                {dimRows[0].label}：{s.avatarNote}
              </p>
            </section>

            <section className="doc-section">
              <h2>文本不出你的浏览器</h2>
              <p>评分、改写对照和报告都在你的浏览器内生成：文本不上传，不需要注册，评分次数不限。</p>
            </section>

            <div className="doc-back doc-ctas">
              <a className="ss-primary" href="#tool">
                回到评分卡，粘一段帖子试试
              </a>
              <a className="ss-secondary" href="/">
                打开首页工具（个人主页 / 公司主页 / 帖子）
              </a>
            </div>
          </div>
        </main>
        <SiteFooter config={siteConfig} />
      </body>
    </html>
  );
}
