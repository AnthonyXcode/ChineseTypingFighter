import { useState } from 'react';
import { checkReadings, toDiacritic } from '../../engine';
import type { CheckResult, RomanSystem } from '../../types/engine';
import { speak } from '../audio/tts';
import { useHasVoice } from '../hooks/useHasVoice';
import { AnswerInput } from './AnswerInput';
import { Seg } from './Common';
import { SyllableFeedback } from './SyllableFeedback';

export type DrillScope = 'initials' | 'finals' | 'tones' | 'all';
export interface DrillItem {
  char: string;
  rom: string; // numbered, e.g. "ma3"
}

interface Props {
  system: RomanSystem;
  pools: Record<Exclude<DrillScope, 'all'>, DrillItem[]>;
}

// Single characters whose isolated TTS reading is unreliable (interjections / polyphones).
const SKIP_CHARS = new Set(['啊', '哦', '的']);

function buildPool(pools: Props['pools'], scope: DrillScope, system: RomanSystem): DrillItem[] {
  const src = scope === 'all' ? [...pools.initials, ...pools.finals, ...pools.tones] : pools[scope];
  const seen = new Set<string>();
  return src.filter((it) => {
    const key = it.char + it.rom;
    if (seen.has(key) || SKIP_CHARS.has(it.char)) return false;
    if (system === 'pinyin' && it.rom.endsWith('5')) return false; // neutral tone does not exist in isolation
    seen.add(key);
    return true;
  });
}

function pick(pool: DrillItem[], prev: DrillItem | null): DrillItem {
  if (pool.length < 2) return pool[0];
  let it: DrillItem;
  do it = pool[Math.floor(Math.random() * pool.length)];
  while (prev && it.char === prev.char && it.rom === prev.rom);
  return it;
}

/** 聽音打拼音: the voice reads a chart example character, the learner types its romanization. */
export function ListenDrill({ system, pools }: Props) {
  const available = useHasVoice(system);
  const [scope, setScope] = useState<DrillScope>('all');
  const [item, setItem] = useState<DrillItem | null>(null);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<CheckResult | null>(null);
  const [stats, setStats] = useState({ right: 0, total: 0 });
  const name = system === 'pinyin' ? '普通話' : '粵語';

  if (!available) {
    return (
      <section className="panel paper">
        <h2 className="section-title">聽音練習</h2>
        <p className="muted small">此瀏覽器沒有{name}語音，無法使用聽音練習。可在系統設定加入{name}語音後重新載入。</p>
      </section>
    );
  }

  const next = (s: DrillScope = scope) => {
    const it = pick(buildPool(pools, s, system), item);
    setItem(it);
    setInput('');
    setResult(null);
    speak(it.char, system); // called from a click/keypress so mobile browsers allow audio
  };

  const submit = (raw: string) => {
    if (!item) return;
    if (result) {
      next();
      return;
    }
    const r = checkReadings(raw, [[item.rom]], system, 3);
    setResult(r);
    setStats((s) => ({ right: s.right + (r.perfect ? 1 : 0), total: s.total + 1 }));
  };

  return (
    <section className="panel paper listen-drill">
      <h2 className="section-title">聽音練習</h2>
      <p className="muted small">
        聽{name}讀音，輸入{system === 'pinyin' ? '拼音（數字標調，ü 打 v）' : '粵拼（聲調 1–6）'}。
        聲母不能單獨發音，所以會讀表中的例字，請打出整個音節。
      </p>
      <div className="center">
        <Seg<DrillScope>
          label="練習範圍"
          value={scope}
          onChange={(s) => {
            setScope(s);
            if (item) next(s);
          }}
          options={[
            { value: 'all', label: '全部' },
            { value: 'initials', label: '聲母' },
            { value: 'finals', label: '韻母' },
            { value: 'tones', label: '聲調' },
          ]}
        />
      </div>
      {!item ? (
        <div className="center">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => next()}>
            ▶ 開始聽音
          </button>
        </div>
      ) : (
        <div className="drill-body">
          <div className="drill-top">
            <button type="button" className="btn tts-btn" onClick={() => speak(item.char, system)}>
              🔊 再聽一次
            </button>
            <span className="muted small" aria-live="polite">
              答對 {stats.right} / {stats.total}
            </span>
          </div>
          <AnswerInput
            value={input}
            onChange={setInput}
            onSubmit={submit}
            system={system}
            status={result ? (result.perfect ? 'ok' : 'bad') : null}
            placeholder={system === 'pinyin' ? '例：ma3' : '例：si1'}
          />
          {result && (
            <>
              <div className="drill-answer">
                <span className="ex-char">{item.char}</span>
                <span className="drill-rom">{system === 'pinyin' ? toDiacritic(item.rom) : item.rom}</span>
              </div>
              <SyllableFeedback result={result} system={system} />
              <div className="center">
                <button type="button" className="btn btn-primary" onClick={() => next()}>
                  下一題 <kbd>Enter</kbd>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
