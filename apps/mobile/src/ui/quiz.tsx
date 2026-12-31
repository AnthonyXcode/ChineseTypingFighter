import { useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import {
  answerFor,
  charsOf,
  checkAnswer,
  explainAnswer,
  getHint,
  itemContext,
  itemText,
  splitSyllable,
  systemsFor,
  toDiacritic,
  toneOf,
  type CheckResult,
  type HintLevel,
  type Item,
  type Question,
  type RomanSystem,
  type ScriptPref,
} from '@ctf/engine';
import { buzz, play } from '../audio';
import { useApp } from '../store';
import { F, toneColor, useTheme } from '../theme';
import { AnswerBox, RomanKeyboard } from './Keyboard';
import { Btn, Panel, Roman, SpeakBtn, SysTag, T } from './kit';

export const HINT_NAME = ['', '聲母', '無調', '答案'];

export function hanziFont(script: ScriptPref): string {
  return script === 'simp' ? F.blackSC : F.black;
}

export function Hanzi({ item, script, tone, size, testID }: { item: Item; script: ScriptPref; tone?: RomanSystem | null; size?: number; testID?: string }) {
  const t = useTheme();
  const chars = charsOf(item, script);
  const px = size ?? (chars.length === 1 ? 104 : chars.length === 2 ? 84 : chars.length <= 4 ? 58 : 38);
  return (
    <T testID={testID} accessibilityLabel={itemText(item, script)} center numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: hanziFont(script), fontSize: px, lineHeight: px * 1.3 }}>
      {chars.map((c, i) => (
        <T key={i} style={{ fontFamily: hanziFont(script), fontSize: px, lineHeight: px * 1.3 }} color={tone && item.syllables[i] ? toneColor(t, tone, toneOf(item.syllables[i][tone])) : t.ink}>
          {c}
        </T>
      ))}
    </T>
  );
}

const ERR: Record<string, string> = { initial: '聲母', final: '韻母', tone: '聲調', missing: '缺音節', extra: '多打音節' };

export function Feedback({ result, system }: { result: CheckResult; system: RomanSystem }) {
  const t = useTheme();
  const good = result.correct ? t.ok : t.bad;
  const errs = result.errorTypes.map((e) => ERR[e] ?? e).join('、');
  const c = (ok: boolean) => (ok ? t.ok : t.bad);
  return (
    <View accessibilityLiveRegion="polite" style={{ borderRadius: 10, borderWidth: 1.5, borderColor: good, padding: 10, gap: 6, backgroundColor: t.paper2 }}>
      <T black size={16} color={good}>
        {result.correct ? '✓' : '✗'} {result.perfect ? '完全正確' : result.correct ? '正確（聲調有誤）' : `錯誤${errs ? `：${errs}` : ''}`}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {result.syllables.map((s, i) => {
          const p = s.given ? splitSyllable(s.given, system) : null;
          return (
            <View key={i} style={{ alignItems: 'center', backgroundColor: t.paper3, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
              {p ? (
                <T mono size={17}>
                  <T mono size={17} color={c(s.initialOk)}>{p.initial}</T>
                  <T mono size={17} color={c(s.finalOk)}>{p.final}</T>
                  <T mono size={17} color={c(s.toneOk)}>{p.tone}</T>
                </T>
              ) : (
                <T size={15} color={t.bad}>（缺）</T>
              )}
              {!!s.expected && (
                <T size={14} muted>
                  {system === 'pinyin' ? toDiacritic(s.expected) : s.expected}
                </T>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** "為甚麼？" — open state is remembered across questions, unless `local`. */
export function Reason({ item, system, local = false }: { item: Item; system: RomanSystem; local?: boolean }) {
  const saved = useApp((s) => s.settings.showReason);
  const update = useApp((s) => s.updateSettings);
  const [own, setOwn] = useState(false);
  const open = local ? own : saved;
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        onPress={() => (local ? setOwn(!open) : update({ showReason: !open }))}
        style={{ alignSelf: 'center', minHeight: 32, justifyContent: 'center' }}
      >
        <T size={15} muted>
          📖 {open ? '收起解說' : '為甚麼？'}
        </T>
      </Pressable>
      {open && <ReasonBox item={item} system={system} />}
    </View>
  );
}

function ReasonBox({ item, system }: { item: Item; system: RomanSystem }) {
  const t = useTheme();
  const script = useApp((s) => s.settings.script);
  const e = explainAnswer(item, system);
  return (
    <Panel style={{ padding: 12, gap: 10 }}>
      {e.syllables.map((s, i) => (
        <View key={i} style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <T size={24} style={{ fontFamily: hanziFont(script) }}>{script === 'trad' ? s.hanziTrad || s.hanzi : s.hanzi}</T>
            <T black size={19} color={toneColor(t, system, s.tone)}>{s.display}</T>
            {!!s.other && <T size={13} muted>{system === 'pinyin' ? '粵拼' : '普通話'} {s.other}</T>}
          </View>
          <T size={14}>
            聲母 {s.initial || '（零聲母）'} ＋ 韻母 {s.final} ＋ 聲調 {s.toneName || s.tone} {s.contour}
          </T>
          {s.notes.map((n, k) => (
            <T key={k} size={13} muted>・{n}</T>
          ))}
        </View>
      ))}
      {e.notes.map((n, k) => (
        <T key={k} size={13} muted>・{n}</T>
      ))}
    </Panel>
  );
}

export interface PanelResult {
  raw: string;
  r: CheckResult;
  hintLevel: HintLevel;
  ms: number;
}

/** One untimed question with the keyboard underneath (learn, review, drill, test). Remount per question. */
export function QuestionView({
  q,
  mode,
  reveal = false,
  showFeedback,
  requireCorrect = false,
  counter,
  banner,
  onDone,
}: {
  q: Question;
  mode: 'learn' | 'test';
  /** show the answer above the input ("照打一次") */
  reveal?: boolean;
  showFeedback: boolean;
  /** a wrong answer must be typed again until right */
  requireCorrect?: boolean;
  counter: string;
  banner?: ReactNode;
  onDone: (res: PanelResult) => void;
}) {
  const settings = useApp((s) => s.settings);
  const [value, setValue] = useState('');
  const [hintLevel, setHintLevel] = useState<HintLevel>(0);
  const [feedback, setFeedback] = useState<CheckResult | null>(null);
  const first = useRef<PanelResult | null>(null);
  const [start] = useState(() => performance.now());
  const learn = mode === 'learn';
  const hints = settings.hintsEnabled || learn;
  const done = feedback !== null && (!requireCorrect || feedback.correct);
  const word = q.item.textTrad || q.item.text;
  const ctx = reveal ? itemContext(q.item, settings.script) : undefined;
  const hint = hintLevel > 0 ? getHint(q, hintLevel) : null;

  function submit(raw: string) {
    if (done || !raw.trim()) return;
    const r = checkAnswer(raw, q, settings.level);
    first.current ??= { raw, r, hintLevel, ms: performance.now() - start };
    if (!showFeedback) {
      onDone(first.current);
      return;
    }
    play(r.correct ? 'correct' : 'wrong');
    buzz(r.correct ? 'ok' : 'bad');
    setFeedback(r);
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1, justifyContent: 'center' }}>
        {banner}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <T size={14} muted>{counter}</T>
          <SysTag system={q.system} />
          {reveal && <T size={14} muted>照打一次</T>}
        </View>
        <Hanzi testID={`prompt-${q.system}`} item={q.item} script={settings.script} tone={hints && (reveal || done) ? q.system : null} />
        {reveal &&
          systemsFor(settings.system).map((sys) => (
            <View key={sys} style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, opacity: sys === q.system ? 1 : 0.55 }}>
              <Roman text={answerFor(q.item, sys)} system={sys} size={27} />
              <SpeakBtn text={word} system={sys} />
            </View>
          ))}
        {!!ctx && <T center muted size={15}>「{ctx}」</T>}
        {!reveal && !done && hints && (
          <View style={{ minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            {hint ? hintLevel === 3 ? <Roman text={q.answer} system={q.system} size={20} /> : <T mono size={19}>{hint.text}</T> : <T size={14} muted>{learn ? '想不起？按提示' : '每級提示會扣分'}</T>}
            {learn && <SpeakBtn text={word} system={q.system} />}
          </View>
        )}
        <AnswerBox value={value} system={q.system} status={feedback ? (feedback.correct ? 'ok' : 'bad') : null} />
        {feedback && <Feedback result={feedback} system={q.system} />}
        {feedback && !done && <T center muted size={14}>再試一次（照上面答案打）</T>}
        {(reveal || feedback) && <Reason item={q.item} system={q.system} />}
      </ScrollView>
      {done ? (
        <View style={{ padding: 16, paddingBottom: 34 }}>
          <Btn kind="primary" label="下一題 →" onPress={() => first.current && onDone(first.current)} />
        </View>
      ) : (
        <RomanKeyboard
          system={q.system}
          value={value}
          onChange={(v) => {
            setValue(v);
            if (feedback) setFeedback(null);
          }}
          onSubmit={submit}
          onHint={hints && !reveal ? () => setHintLevel((l) => Math.min(3, l + 1) as HintLevel) : undefined}
          hintDisabled={hintLevel >= 3}
        />
      )}
    </View>
  );
}
