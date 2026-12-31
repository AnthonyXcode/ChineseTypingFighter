import { useMemo } from 'react';
import type { RomanSystem as Tab } from '@ctf/engine';
import { ScreenHeader, Seg } from '../components/Common';
import { ToneColored } from '../components/ToneColored';
import { TtsButton } from '../components/TtsButton';
import { paths, useNav } from '../nav';
import { useApp } from '../store';
import { JP_FINALS, JP_INITIALS, JP_TONES, PY_FINALS, PY_INITIALS, PY_TONES, cardKey, chartParts, focusIsEmpty } from '@ctf/engine';
import { focusLabel } from '@ctf/engine';

type Cat = 'initials' | 'finals' | 'tones';

export function Charts({ tab }: { tab: Tab }) {
  const { open, swap } = useNav();
  const initials = tab === 'pinyin' ? PY_INITIALS : JP_INITIALS;
  const finals = tab === 'pinyin' ? PY_FINALS : JP_FINALS;
  const tones = tab === 'pinyin' ? PY_TONES : JP_TONES;
  const focus = useApp((s) => s.focus[tab]);
  const setFocus = useApp((s) => s.setFocus);
  const dataReady = useApp((s) => !s.loading && !s.error);
  const baseItems = useApp((s) => s.items);
  const extraItems = useApp((s) => s.extraItems);
  const items = useMemo(() => [...baseItems, ...extraItems], [baseItems, extraItems]);
  // initials / finals that occur somewhere in the word list (cards outside it cannot be drilled)
  const present = useMemo(() => {
    const ini = new Set<string>();
    const fin = new Set<string>();
    for (const it of items)
      for (const syl of it.syllables) {
        if (!syl[tab]) continue;
        const p = chartParts(syl[tab], tab);
        ini.add(p.initial);
        fin.add(p.final);
      }
    return { ini, fin };
  }, [items, tab]);
  const known = items.length > 0;
  const toggle = (cat: Cat, key: string) => {
    const cur = focus[cat];
    setFocus(tab, { ...focus, [cat]: cur.includes(key) ? cur.filter((x) => x !== key) : [...cur, key] });
  };
  const empty = focusIsEmpty(focus);
  return (
    <main className="screen">
      <ScreenHeader title={tab === 'pinyin' ? '拼音表' : '粵拼表'} />
      <div className="center">
        <Seg<Tab>
          label="表格"
          value={tab}
          onChange={(t) => swap(paths.charts(t))}
          options={[
            { value: 'pinyin', label: '普通話拼音' },
            { value: 'jyutping', label: '粵語粵拼' },
          ]}
        />
      </div>
      <p className="muted small center">點選聲調、聲母、韻母卡標記為重點溫習，再按最底的「練習所選」。</p>
      <section className="panel paper">
        <h2 className="section-title">聲調</h2>
        <div className="tone-grid">
          {tones.map(([t, desc, ch, rom]) => {
            const on = focus.tones.includes(t);
            return (
              <div key={t} className={`tone-card ${on ? 'focus' : ''}`}>
                <button
                  type="button"
                  className="tone-toggle"
                  aria-pressed={on}
                  aria-label={`聲調 ${t} ${desc}`}
                  onClick={() => toggle('tones', t)}
                >
                  <span className={`tone-num ${tab === 'pinyin' ? 'py' : 'jp'}-t${t} tone`}>{t}</span>
                  <span className="tone-mark" aria-hidden="true">{on ? '★ 重點' : '☆'}</span>
                </button>
                <div className="tone-ex">
                  <span className="ex-char">{ch}</span>
                  <ToneColored text={rom} system={tab} />
                  <TtsButton text={ch} system={tab} />
                </div>
                <div className="muted small">{desc}</div>
              </div>
            );
          })}
        </div>
        {tab === 'pinyin' ? (
          <p className="muted small">輸入時以數字標調：zhong1guo2 → zhōng guó；輕聲打 5 或不打；ü 打 v。</p>
        ) : (
          <p className="muted small">粵拼以數字 1–6 標調；入聲（-p -t -k 結尾）讀 1、3、6 調。</p>
        )}
      </section>
      <RomanTable
        title="聲母"
        rows={initials}
        system={tab}
        selected={focus.initials}
        missing={(k) => known && !present.ini.has(k)}
        onToggle={(k) => toggle('initials', k)}
      />
      <RomanTable
        title="韻母"
        rows={finals}
        system={tab}
        selected={focus.finals}
        missing={(k) => known && !present.fin.has(k)}
        onToggle={(k) => toggle('finals', k)}
      />
      <section className="panel paper focus-bar" aria-label="練習所選">
        <div className="focus-summary">
          <strong>已選</strong>
          <span className="muted small" aria-live="polite">
            {empty ? '未選任何卡' : focusLabel(focus)}
          </span>
          {!empty && <span className="muted small">練習時每個字都會符合以上所有類別。</span>}
        </div>
        <div className="row-btns">
          {!empty && (
            <button type="button" className="btn btn-ghost" onClick={() => setFocus(tab, { initials: [], finals: [], tones: [] })}>
              清除
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={empty || !dataReady}
            onClick={() => open(paths.drill(tab))}
          >
            練習所選 →
          </button>
        </div>
      </section>
    </main>
  );
}

function RomanTable({
  title,
  rows,
  system,
  selected,
  missing,
  onToggle,
}: {
  title: string;
  rows: [string, string, string][];
  system: Tab;
  selected: string[];
  missing: (key: string) => boolean;
  onToggle: (key: string) => void;
}) {
  return (
    <section className="panel paper">
      <h2 className="section-title">{title}</h2>
      <ul className="roman-grid">
        {rows.map(([r, ch, rom]) => {
          const key = cardKey(r);
          const on = selected.includes(key);
          const none = missing(key) && !on; // still allow un-selecting an old pick
          return (
            <li key={r + rom}>
              <button
                type="button"
                className={`roman-cell ${on ? 'focus' : ''}`}
                aria-pressed={on}
                aria-label={`${title} ${r}${none ? '（字庫沒有，不能練習）' : ''}`}
                title={none ? '字庫裏沒有這個音的字，不能選來練習' : undefined}
                disabled={none}
                onClick={() => onToggle(key)}
              >
                <span className="roman-key">{r}</span>
                <span className="ex-char">{ch}</span>
                <ToneColored text={rom} system={system} className="small" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
