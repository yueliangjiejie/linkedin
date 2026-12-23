import { pageLanguage } from "@/lib/i18n";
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
type CompareTable = {
  caption?: string;
  columns: string[];
  rows: Array<{ cells: string[] }>;
};
type FollowBlock = {
  id: string;
  title: string;
  body?: string;
  items?: ItemLike[];
  compare?: CompareTable;
  note?: string;
  cta?: CtaLike;
};
type HomeContent = {
  h1?: string;
  heroText?: string;
  ctas?: CtaLike[];
  toolFollow?: FollowBlock[];
  sections?: SectionLike[];
  faq?: Array<{ question: string; answer: string }>;
};
type HomePageProps = { route: Route; content: unknown; config: unknown };

export default function HomePage({ route, content, config }: HomePageProps) {
  const c = content as HomeContent;
  const language = pageLanguage(route.path);
  const zh = language === "zh";
  const s = uiStringsFor(language);
  const sections = c.sections ?? [];
  const faq = c.faq ?? [];
  const ctas = c.ctas ?? [];

  const photoFigure = (
    <figure className="score-figure">
      <img
        src="/images/annotated-scorecard.png"
        alt={zh ? "一个人用红笔在纸质评分表上逐项批注" : "A paper scorecard marked in red"}
        loading="lazy"
      />
      <figcaption>{zh ? "纸质评分卡上的红笔批注：逐项打分、标出问题（图片：cottonbro studio / Pexels）" : "A line-by-line review in red ink. Photo by cottonbro studio on Pexels."}</figcaption>
    </figure>
  );

  const freeFlowFigure = (
    <figure className="score-flow">
      <div className="score-flow-track" aria-hidden="true">
        <span className="score-flow-step">{zh ? "粘贴要优化的文本" : "Paste your text"}</span>
        <span className="score-flow-arrow">→</span>
        <span className="score-flow-step">{zh ? "浏览器内脚本逐项打分" : "Score it in your browser"}</span>
        <span className="score-flow-arrow">→</span>
        <span className="score-flow-step">{zh ? "得分卡" : "Review your scorecard"}</span>
      </div>
      <figcaption>{zh ? "数据流向：文本从输入框到得分卡全程在你的设备里，不经过任何服务器。" : "Free scoring runs on your device. Your text stays in the browser."}</figcaption>
    </figure>
  );

  const extensionCompare = (
    <div className="ss-scroll">
      <table className="score-table">
        <caption>{zh ? "浏览器扩展类工具与本工具的差别" : "How this tool compares with browser extensions"}</caption>
        <thead>
          <tr>
            <th scope="col">{zh ? "对比项" : "Feature"}</th>
            <th scope="col">{zh ? "浏览器扩展" : "Browser extension"}</th>
            <th scope="col">{zh ? "本工具（网页）" : "This web tool"}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">{zh ? "浏览器权限" : "Permissions"}</th>
            <td>{zh ? "申请「读取并更改你在网站上的数据」权限" : "May request access to read and change data on websites"}</td>
            <td>{zh ? "不申请任何浏览器权限" : "No extension permissions required"}</td>
          </tr>
          <tr>
            <th scope="row">{zh ? "平台改版" : "LinkedIn updates"}</th>
            <td>{zh ? "依赖页面结构，改版可能失效" : "Layout changes may break an extension"}</td>
            <td>{zh ? "输入是你粘贴的纯文本，不受影响" : "Works with plain text you paste"}</td>
          </tr>
          <tr>
            <th scope="row">{zh ? "手机" : "Mobile"}</th>
            <td>{zh ? "多数手机浏览器装不了扩展" : "Many mobile browsers do not support extensions"}</td>
            <td>{zh ? "网页直接打开，与电脑一致" : "Open in your mobile browser"}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <SkipLink />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <HeroTool id="tool" title={c.h1} intro={c.heroText}>
          <p><a className="ss-secondary" href={(zh ? "/zh" : "") + "/linkedin-content-calendar/"}>{zh ? "免费规划30天内容" : "Plan 30 days of posts →"}</a>{" "}
            <a href={(zh ? "/zh" : "") + "/profile/"}>{zh ? "查看个人主页指南" : "Read the profile guide"}</a></p>
          <ScoreRewriteTool language={language} labels={s} />
        </HeroTool>

        {(c.toolFollow ?? []).map((block) => (
          <Section key={block.id} id={block.id} title={block.title} lead={block.body}>
            {block.items ? (
              <Points items={block.items.map((item) => ({ title: item.title, text: item.body }))} />
            ) : null}
            {block.compare ? (
              <div className="ss-scroll">
                <table className="score-table">
                  {block.compare.caption ? <caption>{block.compare.caption}</caption> : null}
                  <thead>
                    <tr>
                      {block.compare.columns.map((column) => (
                        <th key={column} scope="col">
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.compare.rows.map((row, index) => (
                      <tr key={index}>
                        {row.cells.map((cell, cellIndex) => (
                          <td key={cellIndex}>{inline(cell)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {block.note ? <p className="score-table-note">{block.note}</p> : null}
            {block.cta ? (
              <p>
                <a
                  className="ss-secondary"
                  href={(zh ? "/zh" : "") + (block.cta.href === "/" ? "/#tool" : block.cta.href)}
                >
                  {block.cta.label}
                </a>
              </p>
            ) : null}
          </Section>
        ))}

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
                          {zh ? "规则最后核对于" : "Rules last reviewed on"}{" "}
                          <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
                          {zh ? "；工具就按这张表在浏览器里计算。" : ". Your browser uses these rules to calculate the score."}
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
            {zh ? "不知道从哪改起？先照" : "Not sure where to start? Read the "}<a href="/profile/">{zh ? "个人主页优化指南" : "profile guide"}</a>{zh ? "逐项过一遍，再回来评分。" : " and score your updated profile here."}
          </p>
          <p>
            {zh ? "LinkedIn 优化收费多少、免费范围有多大，" : "Wondering what LinkedIn optimization costs and what stays free? The "}
            <a href={zh ? "/zh/pricing-guide/" : "/pricing-guide/"}>{zh ? "收费指南" : "pricing guide"}</a>
            {zh ? "按档位逐条讲清。" : " walks through it tier by tier."}
          </p>
        </Section>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}
