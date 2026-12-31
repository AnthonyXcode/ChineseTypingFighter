import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { questionsFor, reviewCard, shuffle, type Item, type PracticeSystem, type Question } from '@ctf/engine';
import { useApp } from '../store';
import { Btn, Panel, PauseModal, Progress, Roman, Screen, T } from './kit';
import { Hanzi, QuestionView, type PanelResult } from './quiz';

export interface Row {
  q: Question;
  res: PanelResult;
}

export function QuestionList({
  questions,
  study,
  onFinish,
  banner,
  mode = 'learn',
  showFeedback = true,
}: {
  questions: Question[];
  study?: boolean;
  banner?: string;
  mode?: 'learn' | 'test';
  showFeedback?: boolean;
  onFinish: (rows: Row[]) => void;
}) {
  const [qs] = useState(questions);
  const [rows, setRows] = useState<Row[]>([]);
  const idx = rows.length;
  const q = qs[idx];
  if (!q) return null;
  return (
    <View style={{ flex: 1 }}>
      <Progress ratio={idx / qs.length} />
      <QuestionView
        key={idx}
        q={q}
        mode={mode}
        reveal={study}
        requireCorrect={study}
        showFeedback={showFeedback}
        counter={`${idx + 1} / ${qs.length}`}
        banner={banner ? <T center size={13} muted>{banner}</T> : undefined}
        onDone={(res) => {
          const all = [...rows, { q, res }];
          setRows(all);
          if (all.length >= qs.length) onFinish(all);
        }}
      />
    </View>
  );
}

/** study (optional) -> quiz -> summary, used by lessons, 複習 and the charts drill. */
export function LessonFlow({
  title,
  items,
  system,
  study,
  banner,
  empty,
  onComplete,
  next,
}: {
  title: string;
  items: Item[];
  system: PracticeSystem;
  study?: boolean;
  banner?: string;
  empty: string;
  onComplete?: () => void;
  /** extra action on the summary, e.g. 下一課 */
  next?: { label: string; run: () => void };
}) {
  const router = useRouter();
  const { srs, setSrs, settings } = useApp();
  const [phase, setPhase] = useState<'study' | 'quiz' | 'summary'>(study ? 'study' : 'quiz');
  const [questions, setQuestions] = useState(() => questionsFor(shuffle(items), system));
  const [wrong, setWrong] = useState<Item[]>([]);
  const [paused, setPaused] = useState(false);
  const leave = () => {
    setPaused(false);
    router.back();
  };

  function finishQuiz(rows: Row[]) {
    const ok = new Map<string, boolean>();
    for (const { q, res } of rows) ok.set(q.item.id, (ok.get(q.item.id) ?? true) && res.r.correct && res.hintLevel < 3);
    let s = srs;
    for (const [id, good] of ok) s = reviewCard(s, id, good);
    setSrs(s);
    onComplete?.();
    setWrong(items.filter((i) => ok.get(i.id) === false));
    setPhase('summary');
  }

  if (!items.length)
    return (
      <Screen title={title}>
        <Panel>
          <T center>{empty}</T>
          <Btn kind="primary" label="返回" onPress={() => router.back()} />
        </Panel>
      </Screen>
    );

  if (phase === 'summary')
    return (
      <Screen title={title}>
        <Panel style={{ alignItems: 'center' }}>
          <T black size={34} accessibilityRole="header">{wrong.length ? '完成' : '全對！'}</T>
          <T black size={44}>{items.length - wrong.length} / {items.length}</T>
          {wrong.length > 0 && <T muted size={14}>以下字詞已放入複習，明天再見：</T>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>
            {wrong.map((i) => (
              <View key={i.id} style={{ alignItems: 'center' }}>
                <Hanzi item={i} script={settings.script} size={30} />
                {system !== 'jyutping' && <Roman system="pinyin" size={14} text={i.syllables.map((x) => x.pinyin).join(' ')} />}
                {system !== 'pinyin' && <Roman system="jyutping" size={14} text={i.syllables.map((x) => x.jyutping).join(' ')} />}
              </View>
            ))}
          </View>
        </Panel>
        {next && <Btn kind="primary" label={next.label} onPress={next.run} />}
        <Btn label="返回" onPress={() => router.back()} />
      </Screen>
    );

  let body: ReactNode;
  if (phase === 'study')
    body = (
      <QuestionList
        key="study"
        study
        questions={questions}
        onFinish={() => {
          setQuestions(questionsFor(shuffle(items), system));
          setPhase('quiz');
        }}
      />
    );
  else body = <QuestionList key="quiz" questions={questions} banner={banner ?? '自己試：答案已隱藏'} onFinish={finishQuiz} />;

  return (
    <Screen title={title} scroll={false} onBack={() => setPaused(true)}>
      {body}
      <PauseModal visible={paused} onResume={() => setPaused(false)} onQuit={leave} />
    </Screen>
  );
}
