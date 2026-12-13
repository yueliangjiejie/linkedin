import { HeroTool, Points, Section, inline } from "@/components/Layout";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import ScoreRewriteTool from "./ScoreRewriteTool";
import { uiStringsFor } from "@/lib/ui-strings";
import type { Route } from "@/lib/content";

type ItemLike = { title: string; body: string };
type StepLike = { title: string; body: string };
type TableLike = {
  caption?: string;
  columns: string[];
  rows: Array<{ cells: string[] }>;
  lastCheckedAt?: string;
};
type SectionLike = {
  id: string;
  title?: string;
  body?: string;
  items?: ItemLike[];
  steps?: StepLike[];
  table?: TableLike;
};
type CtaLike = { label: string; href: string; primary?: boolean };
type HomeContent = {
  h1?: string;
  heroText?: string;
  ctas?: CtaLike[];
  sections?: SectionLike[];
  faq?: Array<{ question: string; answer: string }>;
};
type HomePageProps = { route: Route; content: unknown; config: unknown };

const photoFigure = (
  <figure className="score-figure">
    <img
      src="/images/annotated-scorecard.png"
      alt="一个人用红笔在纸质评分表上逐项批注"
      loading="lazy"
    />
    <figcaption>纸质评分卡上的红笔批注：逐项打分、标出问题（图片：cottonbro studio / Pexels）</figcaption>
  </figure>
);

const freeFlowFigure = (
  <figure className="score-flow">
    <div className="score-flow-track" aria-hidden="true">
      <span className="score-flow-step">粘贴要优化的文本</span>
      <span className="score-flow-arrow">→</span>
      <span className="score-flow-step">浏览器内脚本逐项打分</span>
      <span className="score-flow-arrow">→</span>
      <span className="score-flow-step">得分卡</span>
    </div>
    <figcaption>数据流向：文本从输入框到得分卡全程在你的设备里，不经过任何服务器。</figcaption>
  </figure>
);

const extensionCompare = (
  <div className="ss-scroll">
    <table className="score-table">
      <caption>浏览器扩展类工具与本工具的差别</caption>
      <thead>
        <tr>
          <th scope="col">对比项</th>
          <th scope="col">浏览器扩展</th>
          <th scope="col">本工具（网页）</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">浏览器权限</th>
          <td>申请「读取并更改你在网站上的数据」权限</td>
          <td>不申请任何浏览器权限</td>
        </tr>
        <tr>
          <th scope="row">平台改版</th>
          <td>依赖页面结构，改版可能失效</td>
          <td>输入是你粘贴的纯文本，不受影响</td>
        </tr>
        <tr>
          <th scope="row">手机</th>
          <td>多数手机浏览器装不了扩展</td>
          <td>网页直接打开，与电脑一致</td>
        </tr>
      </tbody>
    </table>
  </div>
);

export default function HomePage({ route, content, config }: HomePageProps) {
  const c = content as HomeContent;
  const language = (config as { language?: string } | undefined)?.language;
  const s = uiStringsFor(language);
  const sections = c.sections ?? [];
  const faq = c.faq ?? [];
  const ctas = c.ctas ?? [];

  return (
    <>
      <SkipLink />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <HeroTool id="tool" title={c.h1} intro={c.heroText}>
          <ScoreRewriteTool labels={s} />
        </HeroTool>

        {sections.map((section) => {
          switch (section.id) {
            case "tool":
              return (
                <Section key={section.id} id="scoring-trio" title={section.title} lead={section.body}>
                  <Points items={(section.items ?? []).map((item) => ({ title: item.title, text: item.body }))} />
                </Section>
              );
            case "how-it-works":
              return (
                <Section key={section.id} id={section.id} title={section.title} lead={section.body} aside={photoFigure}>
                  <ul className="score-steps">
                    {(section.steps ?? []).map((step) => (
                      <li key={step.title}>
                        <strong>{step.title}</strong>
                        <p>{inline(step.body)}</p>
                      </li>
                    ))}
                  </ul>
                </Section>
              );
            case "scoring-dimensions": {
              const table = section.table;
              return (
                <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                  {table ? (
                    <>
                      <div className="ss-scroll">
                        <table className="score-table">
                          {table.caption ? <caption>{table.caption}</caption> : null}
                          <thead>
                            <tr>
                              {table.columns.map((column) => (
                                <th key={column} scope="col">
                                  {column}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {table.rows.map((row, index) => (
                              <tr key={index}>
                                {row.cells.map((cell, cellIndex) => (
                                  <td key={cellIndex}>{inline(cell)}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {table.lastCheckedAt ? (
                        <p className="score-table-note">
                          规则最后核对于{" "}
                          <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
                          ；工具就按这张表在浏览器里计算。
                        </p>
                      ) : null}
                    </>
                  ) : null}
                </Section>
              );
            }
            case "free-unlimited":
              return (
                <Section key={section.id} id={section.id} title={section.title} lead={section.body} aside={freeFlowFigure}>
                  <Points items={(section.items ?? []).map((item) => ({ title: item.title, text: item.body }))} />
                </Section>
              );
            case "no-extension":
              return (
                <Section key={section.id} id={section.id} title={section.title} lead={section.body} aside={extensionCompare}>
                  <Points items={(section.items ?? []).map((item) => ({ title: item.title, text: item.body }))} />
                </Section>
              );
            case "faq":
              return (
                <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                  <div className="faq-open">
                    {faq.map((entry) => (
                      <div key={entry.question} className="faq-item">
                        <h3>{entry.question}</h3>
                        <p>{inline(entry.answer)}</p>
                      </div>
                    ))}
                  </div>
                </Section>
              );
            default:
              return (
                <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
                  {section.items ? (
                    <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
                  ) : null}
                </Section>
              );
          }
        })}

        <Section id="start-again" band className="ss-closing">
          <div className="ss-closing-ctas">
            {ctas.map((cta) => (
              <a
                key={cta.label}
                className={cta.primary ? "ss-primary" : "ss-secondary"}
                href={cta.href === "/" ? "/#tool" : cta.href}
              >
                {cta.label}
              </a>
            ))}
          </div>
          <p>
            不知道从哪改起？先照<a href="/profile/">个人主页优化指南</a>逐项过一遍，再回来评分。
          </p>
        </Section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
