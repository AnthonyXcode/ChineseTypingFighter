import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import {
  addParagraphRecord, autoHintLevel, checkAnswer, getHint, isHanToken, loadParagraphRecent, loadParagraphs, pickParagraph,
  reviewCard, summarizeParagraph, toDiacritic, tokenQuestion, toneOf, typeableIndices,
  type HintLevel, type Paragraph, type ParagraphCharResult, type RomanSystem,
} from '@ctf/engine';
import { buzz, play } from '../../audio';
import { CLASSIC_CHAPTERS } from '../../content';
import { useApp } from '../../store';
import { toneColor, useTheme } from '../../theme';
import { AnswerBox, RomanKeyboard } from '../../ui/Keyboard';
import { Btn, GradeSeal, Panel, PauseModal, Progress, Roman, Screen, SectionTitle, Stats, T } from '../../ui/kit';
import { hanziFont } from '../../ui/quiz';

const TICK_MS = 200;
const OPENING = new Set(['「', '『', '“', '‘', '（', '《']);

/** Punctuation sticks to its neighbour so it never starts a line. */
function groupTokens(tokens: Paragraph['tokens']): number[][] {
  const out: number[][] = [];
  let pending: number[] = [];
  tokens.forEach((tok, i) => {
    if (isHanToken(tok)) {
      out.push([...pending, i]);
      pending = [];
    } else if (OPENING.has(tok.t) || !out.length) pending.push(i);
    else out[out.length - 1].push(i);
  });
  if (pending.length) out.push(pending);
  return out;
}

const sourceOf = (p: Paragraph) => `${CLASSIC_CHAPTERS[p.chapter - 1].author}《${CLASSIC_CHAPTERS[p.chapter - 1].title}》`;

export default function ParagraphRun() {
  const router = useRouter();
  const p = useLocalSearchParams<{ system?: string; pace?: string }>();
  const system: RomanSystem = p.system === 'jyutping' ? 'jyutping' : 'pinyin';
  const settings = useApp((s) => s.settings);
  const [para, setPara] = useState<Paragraph | null>(null);
  const [round, setRound] = useState(0);
  const [done, setDone] = useState<{ results: ParagraphCharResult[]; ms: number } | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let alive = true;
    void loadParagraphs().then((all) => alive && setPara(pickParagraph(all, loadParagraphRecent())));
    return () => {
      alive = false;
    };
  }, [round]);

  if (!para) return <Screen title="段落測試"><T center muted>載入段落中…</T></Screen>;
  if (done)
    return (
      <Result
        para={para}
        system={system}
        {...done}
        onAgain={() => {
          setDone(null);
          setPara(null);
          setRound(round + 1);
        }}
      />
    );
  return (
    <Screen title="段落測試" scroll={false} onBack={() => setPaused(true)}>
      <Typing
        key={round}
        para={para}
        system={system}
        stepMs={settings.hintsEnabled ? (Number(p.pace) || 3) * 1000 : 0}
        paused={paused}
        onFinish={(results, ms) => {
          const s = summarizeParagraph(results, ms);
          addParagraphRecord({ date: Date.now(), id: para.id, system, level: settings.level, total: s.total, correct: s.correct, score: s.score, cpm: s.cpm, ms, grade: s.grade });
          play('victory');
          setDone({ results, ms });
        }}
      />
      <PauseModal
        visible={paused}
        onResume={() => setPaused(false)}
        onQuit={() => {
          setPaused(false);
          router.back();
        }}
      />
    </Screen>
  );
}

function Typing({ para, system, stepMs, paused, onFinish }: { para: Paragraph; system: RomanSystem; stepMs: number; paused: boolean; onFinish: (r: ParagraphCharResult[], ms: number) => void }) {
  const settings = useApp((s) => s.settings);
  const order = useMemo(() => typeableIndices(para), [para]);
  const [value, setValue] = useState('');
  const [results, setResults] = useState<ParagraphCharResult[]>([]);
  const [charMs, setCharMs] = useState(0);
  const [totalMs, setTotalMs] = useState(0);
  const [manual, setManual] = useState<HintLevel>(0);
  const pos = results.length;
  const finished = pos >= order.length;
  const cur = order[pos];
  const q = cur === undefined ? null : tokenQuestion(para.tokens[cur], system, para.chapter);
  const hintLevel: HintLevel = stepMs ? (Math.max(manual, autoHintLevel(charMs, stepMs)) as HintLevel) : 0;

  useEffect(() => {
    if (paused || finished) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      setCharMs((m) => m + dt);
      setTotalMs((m) => m + dt);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [paused, finished]);

  function submit(raw: string) {
    if (!q || cur === undefined || paused || !raw.trim()) return;
    const r = checkAnswer(raw, q, settings.level);
    const all = [...results, { index: cur, raw, correct: r.correct, hintLevel, ms: charMs }];
    play(r.correct ? 'click' : 'wrong');
    if (!r.correct) buzz('bad');
    setResults(all);
    setValue('');
    setCharMs(0);
    setManual(0);
    if (all.length >= order.length) onFinish(all, totalMs);
  }

  const right = results.filter((r) => r.correct).length;
  const cpm = totalMs > 1000 ? Math.round(pos / (totalMs / 60000)) : 0;
  return (
    <View style={{ flex: 1 }}>
      <Progress ratio={pos / order.length} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 6 }}>
        <T size={13} muted>{Math.min(pos + 1, order.length)} / {order.length} 字</T>
        <T size={13} muted>答對 {right}</T>
        <T size={13} muted>{Math.floor(totalMs / 1000)} 秒</T>
        <T size={13} muted>{cpm} 字/分</T>
      </View>
      <Passage para={para} system={system} results={results} current={cur} hint={q && hintLevel > 0 ? (hintLevel === 3 ? q.answer : getHint(q, hintLevel).text) : null} fullHint={hintLevel === 3} />
      <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}>
        <AnswerBox value={value} system={system} placeholder={system === 'pinyin' ? '例：zhong1' : '例：zung1'} />
      </View>
      <RomanKeyboard
        system={system}
        value={value}
        onChange={setValue}
        onSubmit={submit}
        submitOnTone
        submitLabel="確認"
        locked={paused || finished}
        onHint={stepMs ? () => setManual(Math.min(3, hintLevel + 1) as HintLevel) : undefined}
        hintDisabled={hintLevel >= 3}
      />
    </View>
  );
}

function Passage({ para, system, results, current, hint, fullHint, scroll = true }: { para: Paragraph; system: RomanSystem; results: ParagraphCharResult[]; current?: number; hint?: string | null; fullHint?: boolean; scroll?: boolean }) {
  const t = useTheme();
  const script = useApp((s) => s.settings.script);
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowY = useRef(new Map<number, number>());
  const byIndex = useMemo(() => new Map(results.map((r) => [r.index, r])), [results]);
  const groups = useMemo(() => groupTokens(para.tokens), [para]);
  useEffect(() => {
    if (current === undefined) return;
    const y = rowY.current.get(current);
    if (y !== undefined) ref.current?.scrollTo({ y: Math.max(0, y - 80), animated: true });
  }, [current]);

  const body = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {groups.map((grp) => (
        <View key={grp[0]} style={{ flexDirection: 'row' }} onLayout={(e) => grp.forEach((i) => rowY.current.set(i, e.nativeEvent.layout.y))}>
          {grp.map((i) => {
            const tok = para.tokens[i];
            const text = script === 'trad' ? tok.t : tok.s;
            const han = isHanToken(tok);
            const r = byIndex.get(i);
            const isCur = i === current;
            const reading = (system === 'pinyin' ? tok.py : tok.jp) ?? '';
            const shown = r ? reading : isCur && hint ? hint : '';
            const color = r ? (r.correct ? toneColor(t, system, toneOf(reading)) : t.bad) : fullHint ? toneColor(t, system, toneOf(reading)) : t.gold;
            return (
              <View key={i} testID={isCur ? 'prompt-current' : undefined} accessible={isCur} accessibilityLabel={isCur ? `${text} ${i}` : undefined} style={{ width: han ? 42 : 22, alignItems: 'center', paddingVertical: 2, borderRadius: 7, backgroundColor: isCur ? t.paper3 : 'transparent', borderWidth: 1.5, borderColor: isCur ? t.seal : 'transparent' }}>
                <T size={12} color={color} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ lineHeight: 17, height: 17 }}>
                  {(r || fullHint) && system === 'pinyin' && shown ? toDiacritic(shown) : shown}
                </T>
                <T size={27} style={{ fontFamily: hanziFont(script), lineHeight: 36 }} color={r ? (r.correct ? t.ink : t.bad) : isCur ? t.ink : t.inkMute}>{text}</T>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
  if (!scroll) return body;
  return (
    <ScrollView ref={ref} style={{ flex: 1, marginHorizontal: 12, marginBottom: 8, borderRadius: 12, borderWidth: 1, borderColor: t.line, backgroundColor: t.paper2 }} contentContainerStyle={{ padding: 10 }}>
      {body}
    </ScrollView>
  );
}

function Result({ para, system, results, ms, onAgain }: { para: Paragraph; system: RomanSystem; results: ParagraphCharResult[]; ms: number; onAgain: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const { items, srs, setSrs, settings } = useApp();
  const [added, setAdded] = useState(false);
  const s = summarizeParagraph(results, ms);
  const wrong = results.filter((r) => !r.correct);
  const byText = new Map(items.filter((i) => i.kind === 'char').map((i) => [i.text, i.id]));
  const ids = [...new Set(wrong.map((r) => byText.get(para.tokens[r.index].s)).filter((x): x is string => !!x))];
  return (
    <Screen title="段落成績">
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <GradeSeal grade={s.grade} />
        <View style={{ flex: 1 }}>
          <Stats rows={[['正確率', `${Math.round(s.accuracy * 100)}%`], ['得分', `${Math.round(s.score * 100)}%`], ['速度', `${s.cpm} 字/分`], ['用提示', `${s.hintsUsed} 字`]]} />
        </View>
      </Panel>
      <Panel>
        <T size={13} muted>{sourceOf(para)}</T>
        <Passage para={para} system={system} results={results} scroll={false} />
      </Panel>
      {wrong.length > 0 && (
        <Panel>
          <SectionTitle>打錯的字（{wrong.length}）</SectionTitle>
          {ids.length > 0 && (
            <Btn
              label={added ? '✓ 已加入複習' : `加入複習（${ids.length}）`}
              disabled={added}
              onPress={() => {
                setSrs(ids.reduce((acc, id) => reviewCard(acc, id, false), srs));
                setAdded(true);
              }}
            />
          )}
          {wrong.map((r) => {
            const tok = para.tokens[r.index];
            return (
              <View key={r.index} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <T size={26} style={{ fontFamily: hanziFont(settings.script) }}>{settings.script === 'trad' ? tok.t : tok.s}</T>
                <T mono size={15} color={t.bad} style={{ flex: 1 }}>{r.raw}</T>
                <Roman text={(system === 'pinyin' ? tok.py : tok.jp) ?? ''} system={system} />
              </View>
            );
          })}
        </Panel>
      )}
      <Btn kind="primary" label="再來一段" onPress={onAgain} />
      <Btn label="返回" onPress={() => router.back()} />
    </Screen>
  );
}
