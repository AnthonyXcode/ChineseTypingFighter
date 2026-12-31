import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useParams } from "react-router";
import type { Paragraph } from "@ctf/engine";
import type { HintLevel, RomanSystem } from "@ctf/engine";
import type {
  ParagraphCharResult,
  ParagraphRecord,
  ParagraphSummary,
} from "@ctf/engine";
import {
  addParagraphRecord,
  autoHintLevel,
  checkAnswer,
  getHint,
  loadParagraphRecent,
  loadParagraphRecords,
  loadParagraphs,
  pickParagraph,
  reviewCard,
  summarizeParagraph,
  tokenQuestion,
  typeableIndices,
} from "@ctf/engine";
import { sfx } from "../audio/sfx";
import { PauseOverlay, ScreenHeader, Seg } from "../components/Common";
import { ToneColored } from "../components/ToneColored";
import { paths, useNav } from "../nav";
import { useApp } from "../store";
import { LEVEL_NAME, chapterName, fmtDate } from "@ctf/engine";

/** seconds per hint stage: 聲母 → 無調拼音 → 完整拼音 */
type Pace = 2 | 3 | 5;
const PACE_NAME: Record<Pace, string> = { 2: "快", 3: "中", 5: "慢" };
const HINT_NAME = ["", "聲母", "無調", "答案"];
const TICK_MS = 200;
const OPENING = new Set(["「", "『", "“", "‘", "（", "(", "《", "〈"]);

/** Token indices grouped so punctuation never starts or ends a line on its own:
 *  opening marks stick to the next char, everything else to the previous one. */
function groupTokens(tokens: Paragraph["tokens"]): number[][] {
  const out: number[][] = [];
  let pending: number[] = [];
  tokens.forEach((t, i) => {
    const han = !!t.py && !!t.jp;
    if (han) {
      out.push([...pending, i]);
      pending = [];
    } else if (OPENING.has(t.t) || !out.length) {
      pending.push(i);
    } else {
      out[out.length - 1].push(i);
    }
  });
  if (pending.length) out.push(pending);
  return out;
}

type Phase =
  | { k: "setup" }
  | { k: "run"; para: Paragraph; system: RomanSystem }
  | {
      k: "result";
      para: Paragraph;
      system: RomanSystem;
      results: ParagraphCharResult[];
      summary: ParagraphSummary;
      ms: number;
    };

export function ParagraphDrill() {
  const settings = useApp((s) => s.settings);
  const [paras, setParas] = useState<Paragraph[] | null>(null);
  const { open, swap, up } = useNav();
  const { view } = useParams(); // /paragraph, /paragraph/run, /paragraph/result
  const [session, setSession] = useState<Phase>({ k: "setup" });
  const phase: Phase = view ? session : { k: "setup" };
  const [system, setSystem] = useState<RomanSystem>(
    settings.system === "jyutping" ? "jyutping" : "pinyin",
  );
  const [pace, setPace] = useState<Pace>(3);
  const [paused, setPaused] = useState(false);
  const [records, setRecords] = useState(() => loadParagraphRecords());

  useEffect(() => {
    let alive = true;
    void loadParagraphs().then((p) => alive && setParas(p));
    return () => {
      alive = false;
    };
  }, []);

  function start() {
    const para = paras && pickParagraph(paras, loadParagraphRecent());
    if (!para) return;
    setPaused(false); // the browser's back button may have left a paused run
    setSession({ k: "run", para, system });
    open(paths.paragraphRun);
  }

  function finish(
    para: Paragraph,
    sys: RomanSystem,
    results: ParagraphCharResult[],
    ms: number,
  ) {
    const summary = summarizeParagraph(results, ms);
    const rec: ParagraphRecord = {
      date: Date.now(),
      id: para.id,
      system: sys,
      level: settings.level,
      total: summary.total,
      correct: summary.correct,
      score: summary.score,
      cpm: summary.cpm,
      ms,
      grade: summary.grade,
    };
    setRecords(addParagraphRecord(rec));
    if (settings.soundOn) sfx.victory();
    setSession({ k: "result", para, system: sys, results, summary, ms });
    swap(paths.paragraphResult);
  }

  const quit = () => {
    setPaused(false);
    up(paths.paragraph);
  };

  // reloaded or bookmarked: the session only lives in memory, so start from the setup page
  if (view && session.k === "setup")
    return <Navigate to={paths.paragraph} replace />;

  return (
    <main className="screen">
      <ScreenHeader
        title="段落測試"
        onBack={
          phase.k === "run"
            ? () => setPaused(true)
            : phase.k === "result"
              ? quit
              : undefined
        }
      />

      {phase.k === "setup" && (
        <>
          <section className="panel paper">
            <p className="muted small">
              隨機抽一段《奔龍》原文（50–100 字），逐字打
              {system === "pinyin" ? "拼音" : "粵拼"}，按 <kbd>空白鍵</kbd> 或{" "}
              <kbd>Enter</kbd> 確認。停留越久，字上的提示會逐級浮現（聲母 → 無調
              → 答案），用了提示會扣分。
            </p>
            <div className="opt-row">
              <span className="opt-label">系統</span>
              <Seg<RomanSystem>
                label="系統"
                value={system}
                onChange={setSystem}
                options={[
                  { value: "pinyin", label: "拼音" },
                  { value: "jyutping", label: "粵拼" },
                ]}
              />
            </div>
            <div className="opt-row">
              <span className="opt-label">提示速度</span>
              <Seg<Pace>
                label="提示速度"
                value={pace}
                onChange={setPace}
                options={([5, 3, 2] as Pace[]).map((p) => ({
                  value: p,
                  label: PACE_NAME[p],
                  title: `每 ${p} 秒多一級提示`,
                }))}
              />
              {!settings.hintsEnabled && (
                <span className="muted small">提示已關（主頁可開）</span>
              )}
            </div>
            <p className="muted small">
              強度：{LEVEL_NAME[settings.level]}
              {settings.level === 1 ? "（聲調打錯仍算對）" : "（必須打中聲調）"}
            </p>
            <div className="center">
              {paras === null ? (
                <p className="muted" role="status">
                  載入段落中…
                </p>
              ) : paras.length === 0 ? (
                <p className="error-box" role="alert">
                  找不到段落資料。
                </p>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={start}
                  autoFocus
                >
                  開始
                </button>
              )}
            </div>
          </section>
          <History records={records} />
        </>
      )}

      {phase.k === "run" && (
        <Runner
          key={phase.para.id}
          para={phase.para}
          system={phase.system}
          stepMs={settings.hintsEnabled ? pace * 1000 : 0}
          paused={paused}
          onPause={() => setPaused(true)}
          onFinish={(results, ms) =>
            finish(phase.para, phase.system, results, ms)
          }
        />
      )}

      {phase.k === "result" && (
        <Result
          {...phase}
          onAgain={() => {
            const para = paras && pickParagraph(paras, loadParagraphRecent());
            if (!para) return;
            setSession({ k: "run", para, system: phase.system });
            swap(paths.paragraphRun);
          }}
          onBack={quit}
        />
      )}

      {paused && phase.k === "run" && (
        <PauseOverlay onResume={() => setPaused(false)} onQuit={quit} />
      )}
    </main>
  );
}

function Runner({
  para,
  system,
  stepMs,
  paused,
  onPause,
  onFinish,
}: {
  para: Paragraph;
  system: RomanSystem;
  /** ms per auto-hint stage; 0 = hints off */
  stepMs: number;
  paused: boolean;
  onPause: () => void;
  onFinish: (results: ParagraphCharResult[], totalMs: number) => void;
}) {
  const { settings } = useApp();
  const order = useMemo(() => typeableIndices(para), [para]);
  const [pos, setPos] = useState(0);
  const [value, setValue] = useState("");
  const [results, setResults] = useState<ParagraphCharResult[]>([]);
  const [charMs, setCharMs] = useState(0);
  const [totalMs, setTotalMs] = useState(0);
  const [manualHint, setManualHint] = useState<HintLevel>(0);
  const [flash, setFlash] = useState<"ok" | "bad" | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const curRef = useRef<HTMLSpanElement>(null);
  const done = pos >= order.length;

  // dwell / total timers; frozen while paused
  useEffect(() => {
    if (paused || done) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      setCharMs((m) => m + dt);
      setTotalMs((m) => m + dt);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [paused, done]);

  useEffect(() => {
    if (!paused) inputRef.current?.focus();
  }, [paused]);

  useEffect(() => {
    curRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [pos]);

  const curIndex = order[pos];
  const curTok = curIndex === undefined ? undefined : para.tokens[curIndex];
  const q = curTok ? tokenQuestion(curTok, system, para.chapter) : null;
  const hintsOn = stepMs > 0;
  const hintLevel: HintLevel = hintsOn
    ? (Math.max(manualHint, autoHintLevel(charMs, stepMs)) as HintLevel)
    : 0;
  const byIndex = useMemo(
    () => new Map(results.map((r) => [r.index, r])),
    [results],
  );

  function submit() {
    if (!q || curIndex === undefined || paused) return;
    const raw = value.trim();
    if (!raw) return;
    const r = checkAnswer(raw, q, settings.level);
    const res: ParagraphCharResult = {
      index: curIndex,
      raw,
      correct: r.correct,
      hintLevel,
      ms: charMs,
    };
    const all = [...results, res];
    if (settings.soundOn) {
      if (r.correct) sfx.click();
      else sfx.wrong();
    }
    setResults(all);
    setValue("");
    setCharMs(0);
    setManualHint(0);
    setFlash(r.correct ? "ok" : "bad");
    window.setTimeout(() => setFlash(null), 250);
    if (pos + 1 >= order.length) {
      setPos(pos + 1);
      onFinish(all, totalMs);
    } else {
      setPos(pos + 1);
    }
  }

  const correct = results.filter((r) => r.correct).length;
  const cpm =
    totalMs > 1000 ? Math.round(results.length / (totalMs / 60000)) : 0;

  return (
    <>
      <div className="progress-line" aria-hidden="true">
        <div style={{ width: `${(pos / order.length) * 100}%` }} />
      </div>
      <div className="pg-stats" aria-live="off">
        <span>{chapterName(para.chapter)}</span>
        <span>
          第 <strong>{Math.min(pos + 1, order.length)}</strong> / {order.length}{" "}
          字
        </span>
        <span>
          答對 <strong>{correct}</strong>
        </span>
        <span>
          <strong>{Math.floor(totalMs / 1000)}</strong> 秒
        </span>
        <span>
          <strong>{cpm}</strong> 字/分
        </span>
      </div>

      <section
        className="panel paper pg-passage"
        lang="zh-Hant"
        aria-label="段落"
      >
        {groupTokens(para.tokens).map((g) => (
          <span key={g[0]} className="pg-group">
            {g.map((i) => {
              const t = para.tokens[i];
              const text = settings.script === "trad" ? t.t : t.s;
              if (!t.py || !t.jp) {
                return (
                  <span key={i} className="pg-cell pg-punct" aria-hidden="true">
                    <span className="pg-ruby" />
                    <span className="pg-han">{text}</span>
                  </span>
                );
              }
              const r = byIndex.get(i);
              const isCur = i === curIndex;
              const reading = system === "pinyin" ? t.py : t.jp;
              let ruby: ReactNode = null;
              let cls = "pg-todo";
              if (r) {
                cls = r.correct
                  ? r.hintLevel
                    ? "pg-ok pg-hinted"
                    : "pg-ok"
                  : "pg-bad";
                ruby = (
                  <ToneColored
                    text={reading}
                    system={system}
                    colored={r.correct}
                  />
                );
              } else if (isCur) {
                cls = `pg-cur ${flash ?? ""}`;
                if (q && hintLevel > 0) {
                  ruby = (
                    <span
                      key={hintLevel}
                      className="pg-hint"
                      title={`提示：${HINT_NAME[hintLevel]}`}
                    >
                      {hintLevel === 3 ? (
                        <ToneColored text={q.answer} system={system} />
                      ) : (
                        getHint(q, hintLevel).text
                      )}
                    </span>
                  );
                }
              }
              return (
                <span
                  key={i}
                  ref={isCur ? curRef : undefined}
                  className={`pg-cell ${cls}`}
                  title={r && !r.correct ? `你打：${r.raw}` : undefined}
                >
                  <span className="pg-ruby">{ruby}</span>
                  <span className="pg-han">{text}</span>
                </span>
              );
            })}
          </span>
        ))}
      </section>

      <div className={`answer-input pg-input ${flash ?? ""}`}>
        <label className="answer-label">
          <span>
            {curTok ? (
              <>
                打「
                <strong>
                  {settings.script === "trad" ? curTok.t : curTok.s}
                </strong>
                」的{system === "pinyin" ? "拼音" : "粵拼"}，<kbd>空白鍵</kbd>／
                <kbd>Enter</kbd> 確認
                {hintsOn && hintLevel < 3 && (
                  <>
                    ，<kbd>Tab</kbd> 立即提示
                  </>
                )}
              </>
            ) : (
              "完成！"
            )}
          </span>
          <input
            ref={inputRef}
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            value={value}
            disabled={done}
            placeholder={system === "pinyin" ? "例：zhong1" : "例：zung1"}
            onChange={(e) => setValue(e.target.value.replace(/\s+/g, ""))}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                submit();
              } else if (e.key === "Tab" && !e.shiftKey && hintsOn) {
                e.preventDefault();
                if (hintLevel < 3) setManualHint((hintLevel + 1) as HintLevel);
              } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                onPause();
              }
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-primary answer-submit"
          disabled={done || !value.trim()}
          onClick={() => {
            submit();
            inputRef.current?.focus();
          }}
        >
          確認
        </button>
      </div>
    </>
  );
}

function Result({
  para,
  system,
  results,
  summary,
  ms,
  onAgain,
  onBack,
}: {
  para: Paragraph;
  system: RomanSystem;
  results: ParagraphCharResult[];
  summary: ParagraphSummary;
  ms: number;
  onAgain: () => void;
  onBack: () => void;
}) {
  const { settings, items, srs, setSrs } = useApp();
  const [added, setAdded] = useState(false);
  const wrong = results.filter((r) => !r.correct);
  // wrong chars that exist as single-char items can go into 複習
  const reviewIds = useMemo(() => {
    const byText = new Map(
      items.filter((i) => i.kind === "char").map((i) => [i.text, i.id]),
    );
    return Array.from(
      new Set(
        wrong
          .map((r) => byText.get(para.tokens[r.index].s))
          .filter((x): x is string => !!x),
      ),
    );
  }, [items, wrong, para]);

  return (
    <>
      <section className="panel paper result-head">
        <div
          className={`grade grade-${summary.grade}`}
          aria-label={`等級 ${summary.grade}`}
        >
          {summary.grade}
        </div>
        <dl className="stats">
          <div>
            <dt>正確率</dt>
            <dd>{Math.round(summary.accuracy * 100)}%</dd>
          </div>
          <div>
            <dt>得分（扣提示）</dt>
            <dd>{Math.round(summary.score * 100)}%</dd>
          </div>
          <div>
            <dt>用時</dt>
            <dd>{Math.round(ms / 1000)} 秒</dd>
          </div>
          <div>
            <dt>速度</dt>
            <dd>{summary.cpm} 字/分</dd>
          </div>
          <div>
            <dt>使用提示</dt>
            <dd>{summary.hintsUsed} 字</dd>
          </div>
        </dl>
      </section>

      <section
        className="panel paper pg-passage pg-review"
        lang="zh-Hant"
        aria-label="段落回顧"
      >
        {groupTokens(para.tokens).map((g) => (
          <span key={g[0]} className="pg-group">
            {g.map((i) => {
              const t = para.tokens[i];
              const text = settings.script === "trad" ? t.t : t.s;
              const r = results.find((x) => x.index === i);
              if (!t.py || !t.jp || !r) {
                return (
                  <span key={i} className="pg-cell pg-punct">
                    <span className="pg-ruby" />
                    <span className="pg-han">{text}</span>
                  </span>
                );
              }
              const reading = system === "pinyin" ? t.py : t.jp;
              return (
                <span
                  key={i}
                  className={`pg-cell ${r.correct ? (r.hintLevel ? "pg-ok pg-hinted" : "pg-ok") : "pg-bad"}`}
                >
                  <span className="pg-ruby">
                    <ToneColored text={reading} system={system} />
                  </span>
                  <span className="pg-han">{text}</span>
                </span>
              );
            })}
          </span>
        ))}
      </section>

      {wrong.length > 0 && (
        <section className="panel paper">
          <div className="section-head">
            <h2 className="section-title">打錯的字（{wrong.length}）</h2>
            {reviewIds.length > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={added}
                onClick={() => {
                  let s = srs;
                  for (const id of reviewIds) s = reviewCard(s, id, false);
                  setSrs(s);
                  setAdded(true);
                }}
              >
                {added ? "✓ 已加入複習" : `加入複習（${reviewIds.length}）`}
              </button>
            )}
          </div>
          <ul className="pg-wrong-list">
            {wrong.map((r) => {
              const t = para.tokens[r.index];
              return (
                <li key={r.index}>
                  <span className="pg-wrong-han">
                    {settings.script === "trad" ? t.t : t.s}
                  </span>
                  <span>
                    <span className="muted small">你打 </span>
                    <code className="given">{r.raw}</code>
                  </span>
                  <span>
                    <span className="muted small">答案 </span>
                    <ToneColored
                      text={(system === "pinyin" ? t.py : t.jp) ?? ""}
                      system={system}
                    />
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="center row-btns">
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={onAgain}
          autoFocus
        >
          再來一段
        </button>
        <button type="button" className="btn btn-lg" onClick={onBack}>
          返回
        </button>
      </div>
    </>
  );
}

function History({ records }: { records: ParagraphRecord[] }) {
  if (!records.length) return null;
  const recent = records.slice(-8).reverse();
  return (
    <section className="panel paper">
      <h2 className="section-title">歷史成績</h2>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">日期</th>
              <th scope="col">等級</th>
              <th scope="col">正確</th>
              <th scope="col">得分</th>
              <th scope="col">速度</th>
              <th scope="col">系統</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((t, i) => (
              <tr key={i}>
                <td className="small">{fmtDate(t.date)}</td>
                <td>
                  <strong className={`grade-text grade-${t.grade}`}>
                    {t.grade}
                  </strong>
                </td>
                <td className="num">
                  {t.correct}/{t.total}
                </td>
                <td className="num">{Math.round(t.score * 100)}%</td>
                <td className="small">{t.cpm} 字/分</td>
                <td>{t.system === "pinyin" ? "拼音" : "粵拼"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
