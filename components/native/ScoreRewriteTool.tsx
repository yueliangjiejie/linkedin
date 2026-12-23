"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import MemberRewrite from "./MemberRewrite";
import { editDraft } from "@/lib/draft";
import { PrimaryAction, ToolFrame } from "@/components/Layout";
import {
  DIM_ORDER,
  scoreAll,
  scoreComplete,
  scoreDim,
  type DimResult,
  type ScoreResult,
} from "@/lib/scoring";
import { fill, type TaskId, type UiStrings } from "@/lib/ui-strings";
import { track } from "@/lib/shipsite-events";

const TICK_MS = 140;
const RING_C = 289.03;

type Phase = "idle" | "working" | "done" | "error";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      const ok = document.execCommand("copy");
      helper.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function buildReport(result: ScoreResult, s: UiStrings): string {
  const out: string[] = [];
  out.push(`# ${s.reportHeading}`, "");
  out.push(`- ${fill(s.reportTask, { label: s.tasks[result.task] })}`);
  out.push(`- ${fill(s.reportTotal, { total: result.total })}`);
  if (result.priority) out.push(`- ${fill(s.reportPriority, { label: s.dims[result.priority].label })}`);
  out.push(`- ${fill(s.reportTimeLine, { label: s.reportTimeLabel, time: new Date().toLocaleString() })}`);
  out.push("");
  for (const dim of result.dims) {
    const meta = s.dims[dim.id];
    out.push(fill(s.reportDimLine, { label: meta.label, score: dim.score, max: meta.max }));
    for (const info of dim.info) out.push(`- ${info}`);
    for (const finding of dim.findings) {
      out.push(`- ${fill(s.reasons[finding.code], { w: finding.from })}`);
      if (finding.from) out.push(`  - ${fill(s.fromLine, { value: finding.from })}`);
      if (finding.to) out.push(`  - ${fill(s.toLine, { value: finding.to })}`);
    }
    out.push("");
  }
  out.push(`> ${s.reportNote}`, "");
  return out.join("\n");
}

function Ring({ total, label }: { total: number; label: string }) {
  const target = RING_C * (1 - Math.max(0, Math.min(100, total)) / 100);
  return (
    <svg className="score-ring" viewBox="0 0 104 104" role="img" aria-label={`${label} ${total} / 100`}>
      <circle className="track" cx="52" cy="52" r="46" fill="none" strokeWidth="9" />
      <circle
        className="fill"
        cx="52"
        cy="52"
        r="46"
        fill="none"
        strokeWidth="9"
        strokeLinecap="round"
        style={{ "--ring-target": String(target), transform: "rotate(-90deg)", transformOrigin: "52px 52px" } as CSSProperties}
      />
    </svg>
  );
}

function ScoreCard({
  result,
  labels: s,
  copied,
  onCopy,
}: {
  result: ScoreResult;
  labels: UiStrings;
  copied: string | null;
  onCopy: (key: string, dimLabel: string, from: string, to: string) => void;
}) {
  const report = useMemo(() => buildReport(result, s), [result, s]);
  const reportUrl = useMemo(
    () => URL.createObjectURL(new Blob([report], { type: "text/markdown;charset=utf-8" })),
    [report],
  );
  useEffect(() => () => URL.revokeObjectURL(reportUrl), [reportUrl]);

  return (
    <div className="score-card" data-tool-output="scorecard" role="region" aria-label={s.resultAria}>
      <div className="score-head">
        <div className="score-ring-block">
          <Ring total={result.total} label={s.scoreLabel} />
          <div className="score-total-text">
            <div>
              <span className="score-total-number">{result.total}</span>{" "}
              <span className="score-total-denominator">/ 100 {s.scoreLabel}</span>
            </div>
          </div>
        </div>
        <div className="score-side">
          {result.priority ? (
            <p className="score-priority">{fill(s.priorityLine, { label: s.dims[result.priority].label })}</p>
          ) : (
            <p className="score-perfect">{s.perfectNote}</p>
          )}
          <a className="ss-secondary score-report-link" href={reportUrl} download="linkedin-scorecard.md" data-shipsite-export>
            {s.downloadLabel}
          </a>
        </div>
      </div>
      <div className="score-rows">
        {result.dims.map((dim, index) => {
          const meta = s.dims[dim.id];
          const ratio = dim.max > 0 ? dim.score / dim.max : 0;
          const fillClass =
            ratio >= 1 ? "score-fill-ok" : ratio >= 0.7 ? "score-fill-mid" : ratio >= 0.4 ? "score-fill-low" : "score-fill-bad";
          const expandable = dim.findings.length > 0;
          const head = (
            <div className="score-dim-head">
              <span className="score-dim-label">
                {expandable ? <span className="score-dim-mark" aria-hidden="true" /> : null}
                {meta.label}
              </span>
              <span className="score-dim-score">
                {dim.score} / {meta.max}
              </span>
            </div>
          );
          const bar = (
            <div className={`score-bar ${fillClass}`} aria-hidden="true">
              <i style={{ width: `${Math.round(ratio * 100)}%` }} />
            </div>
          );
          const body = (
            <>
              {dim.info.map((info) => (
                <p key={info} className="score-note-info">
                  {info}
                </p>
              ))}
              {dim.findings.length > 0 ? (
                <ul className="score-findings">
                  {dim.findings.map((finding, fi) => {
                    const key = `${dim.id}-${fi}`;
                    return (
                      <li key={key}>
                        <span className="score-finding">{fill(s.reasons[finding.code], { w: finding.from })}</span>
                        {finding.from || finding.to ? (
                          <div className="score-rewrite">
                            <p className="score-rewrite-title">{s.rewriteTitle}</p>
                            {finding.from ? (
                              <p className="score-rewrite-from">
                                {fill(s.fromLine, { value: finding.from })}
                              </p>
                            ) : null}
                            {finding.to ? (
                              <p className="score-rewrite-to">
                                {fill(s.toLine, { value: finding.to })}
                              </p>
                            ) : null}
                            {finding.from && finding.to ? (
                              <button
                                type="button"
                                className="ss-secondary score-rewrite-copy"
                                aria-label={fill(s.copyAria, { label: meta.label })}
                                onClick={() => onCopy(key, meta.label, finding.from ?? "", finding.to ?? "")}
                              >
                                {copied === key ? s.copiedLabel : s.copyLabel}
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </>
          );
          return expandable ? (
            <details className="score-row" key={dim.id} style={{ "--i": String(index) } as CSSProperties}>
              <summary className="score-dim-toggle">
                {head}
                {bar}
              </summary>
              {body}
            </details>
          ) : (
            <div className="score-row" key={dim.id} style={{ "--i": String(index) } as CSSProperties}>
              {head}
              {bar}
              {dim.info.map((info) => (
                <p key={info} className="score-note-info">
                  {info}
                </p>
              ))}
            </div>
          );
        })}
      </div>
      <div className="score-meta">
        <span>{s.metaNote}</span>
      </div>
    </div>
  );
}

export default function ScoreRewriteTool({
  labels: s,
  language,
  initialTask = "profile",
}: {
  labels: UiStrings;
  language: "en" | "zh";
  /** Preset the scorer for a given page: "post" preselects 帖子 mode (embedded on /profile). */
  initialTask?: TaskId;
}) {
  const [task, setTask] = useState<TaskId>(initialTask);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [doneCount, setDoneCount] = useState(0);
  const [partial, setPartial] = useState<DimResult[]>([]);
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const runIdRef = useRef(0);
  /** Runs started on this page load, so a later start reports retry=true. */
  const startedRunsRef = useRef(0);

  const ready = text.trim().length > 0;
  const working = phase === "working";
  const totalDims = DIM_ORDER.length;

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const reset = useCallback(() => {
    runIdRef.current += 1;
    setPhase("idle");
    setResult(null);
    setPartial([]);
    setDoneCount(0);
    setText("");
    setCopied(null);
  }, []);

  const run = useCallback(async () => {
    if (!text.trim()) {
      textRef.current?.focus();
      return;
    }
    if (working) return;
    const runId = ++runIdRef.current;
    // The visitor starts the tool: the shared helper reports task_start at
    // this moment, and the kit's watcher drops its own report of the same
    // step, so the run still counts exactly once.
    const startProps: { retry?: boolean } = {};
    if (startedRunsRef.current > 0) startProps.retry = true;
    track("task_start", startProps);
    startedRunsRef.current += 1;
    setPhase("working");
    setResult(null);
    setPartial([]);
    setDoneCount(0);
    const acc: DimResult[] = [];
    try {
      for (let i = 0; i < totalDims - 1; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, TICK_MS));
        if (runId !== runIdRef.current) return;
        acc.push(scoreDim(task, text, DIM_ORDER[i] as never, s));
        setPartial([...acc]);
        setDoneCount(i + 1);
      }
      await new Promise((resolve) => setTimeout(resolve, TICK_MS));
      if (runId !== runIdRef.current) return;
      acc.push(scoreComplete(task, text, acc, s));
      setPartial([...acc]);
      setDoneCount(totalDims);
      setResult(scoreAll(task, text, s));
      setPhase("done");
      // The result is there: task_complete is reported at this moment, once
      // for this run (an abandoned run returns above and reports nothing).
      track("task_complete");
    } catch {
      if (runId === runIdRef.current) {
        setPhase("error");
        // The core action failed: a short code of the site's own — never the
        // error's text or anything the visitor gave.
        track("task_error", { reason: "scoring_failed" });
      }
    }
  }, [text, working, task, s, totalDims]);

  const onCopy = useCallback(
    (key: string, dimLabel: string, from: string, to: string) => {
      void copyText(`${fill(s.fromLine, { value: from })}\n${fill(s.toLine, { value: to })}`).then((ok) => {
        setCopied(ok ? key : null);
      });
    },
    [s],
  );

  const lastDim = partial.length > 0 ? partial[partial.length - 1] : undefined;
  const status =
    phase === "working"
      ? fill(s.workingStatus, { label: lastDim ? s.dims[lastDim.id].label : s.dims.avatar.label, n: doneCount, total: totalDims })
      : phase === "done" && result
        ? fill(s.doneStatus, { total: result.total })
        : phase === "error"
          ? s.errorLead
          : "";

  const buttonLabel =
    phase === "working"
      ? s.workingLabel
      : phase === "done"
        ? s.againLabel
        : phase === "error"
          ? text.trim() ? s.retryLabel : s.notReadyLabel
          : ready
            ? s.startLabel
            : s.notReadyLabel;

  const input = (
    <div className="score-fields">
      <div>
        <label className="score-label" htmlFor="score-task">
          {s.taskLabel}
        </label>
        <select
          id="score-task"
          data-tool-input="task"
          className="score-select"
          value={task}
          disabled={working}
          onChange={(event) => { setPhase("idle"); setCopied(null); setTask(event.target.value as TaskId); }}
        >
          {(Object.keys(s.tasks) as TaskId[]).map((id) => (
            <option key={id} value={id}>
              {s.tasks[id]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="score-label" htmlFor="score-text">
          {s.textLabel}
        </label>
        <textarea
          id="score-text"
          data-tool-input="text"
          ref={textRef}
          className="score-textarea"
          placeholder={s.textPlaceholder}
          value={text}
          rows={5}
          disabled={working}
          onChange={(event) => { setPhase("idle"); setCopied(null); setText(event.target.value); }}
        />
        <div className="score-tool-note">
          <span>{ready ? s.charCount.replace("{n}", String(text.replace(/\s+/g, "").length)) : null}</span>
        </div>
      </div>
      <PrimaryAction
        data-jtbd-action=""
        aria-busy={working ? true : undefined}
        className={working ? "is-working" : undefined}
        hint={phase === "idle" && !ready ? s.notReadyHint : undefined}
        onClick={() => {
          if (phase === "done") {
            reset();
            return;
          }
          if (phase === "error" || (phase === "idle" && ready)) {
            void run();
            return;
          }
          setPhase("error");
          textRef.current?.focus();
        }}
      >
        {buttonLabel}
      </PrimaryAction>
      {status ? (
        <p className="score-status" role="status" aria-live="polite">
          {status}
        </p>
      ) : null}
    </div>
  );

  let resultPart: ReactNode = null;
  if (working) {
    resultPart = (
      <div role="group" className="score-card" data-tool-output="progress" aria-label={s.progressLabel}>
        <p className="score-status">{status || s.workingLabel}</p>
        <div
          className="score-progress"
          role="progressbar"
          aria-label={s.progressLabel}
          aria-valuemin={0}
          aria-valuemax={totalDims}
          aria-valuenow={doneCount}
        >
          <i style={{ width: `${Math.round((doneCount / totalDims) * 100)}%` }} />
        </div>
        <ol className="score-progress-steps">
          {DIM_ORDER.map((id, i) => (
            <li key={id} data-done={i < doneCount ? "" : undefined}>
              {s.dims[id].label}
            </li>
          ))}
        </ol>
      </div>
    );
  } else if (phase === "done" && result) {
    const draft = editDraft(text, task);
    resultPart = (
      <div data-tool-output="result">
        <section className="score-card">
          <h2>{draft === text.trim() ? s.originalTitle : s.draftTitle}</h2>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} data-draft="">{draft}</p>
          <button type="button" className="ss-secondary" data-copy-draft=""
            onClick={async () => setCopied(await copyText(draft) ? "draft" : "failed")}>
            {copied === "draft" ? s.copiedLabel : s.copyDraft}
          </button>
          {copied === "failed" && <p role="alert">{s.copyFailed}</p>}
        </section>
        <MemberRewrite text={text} task={task} language={language} copyText={copyText} />
        <ScoreCard result={result} labels={s} copied={copied} onCopy={onCopy} />
      </div>
    );
  } else if (phase === "error") {
    const missing = !text.trim();
    resultPart = (
      <div className="score-error" data-tool-output="error" role="alert">
        <p>
          <strong>{missing ? s.notReadyHint : s.errorLead}</strong>
        </p>
        {missing ? null : <p>{s.errorBody}</p>}
      </div>
    );
  }

  return (
    <div
      data-capability="score-rewrite"
      data-operation="tool-spec"
      data-state={phase === "done" ? "success" : phase}
      className="score-capability"
    >
      <ToolFrame
        id="score-tool"
      label={s.toolLabel}
      state={phase === "working" ? "working" : phase === "done" ? "success" : phase === "error" ? "error" : "idle"}
        input={input}
        result={resultPart}
      />
    </div>
  );
}
