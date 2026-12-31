import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { addRecent, addTest, analyzeTest, buildQuestions, fmtSec, loadRecent, reviewCard, type TestAnalysis, type TestRecord } from '@ctf/engine';
import { play } from '../../audio';
import { useApp } from '../../store';
import { useTheme } from '../../theme';
import { Btn, GradeSeal, Panel, PauseModal, Roman, Screen, SectionTitle, Stats, T } from '../../ui/kit';
import { Hanzi, Reason } from '../../ui/quiz';
import { QuestionList, type Row } from '../../ui/Runner';

interface Outcome {
  rows: Row[];
  record: TestRecord;
  analysis: TestAnalysis;
}

export default function TestRun() {
  const router = useRouter();
  const p = useLocalSearchParams<{ count?: string; chapters?: string }>();
  const { items, settings } = useApp();
  const [paused, setPaused] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [questions] = useState(() =>
    buildQuestions(items, {
      mode: 'test',
      level: settings.level,
      system: settings.system,
      count: Number(p.count) || 10,
      chapters: p.chapters ? p.chapters.split(',').map(Number) : undefined,
      recentIds: loadRecent(),
    }),
  );

  function finish(rows: Row[]) {
    addRecent(rows.map((r) => r.q.item.id));
    const analysis = analyzeTest(rows.map(({ q, res }) => ({ q, r: res.r })));
    const wrong = rows.filter((r) => !r.res.r.correct);
    const record: TestRecord = {
      date: Date.now(),
      level: settings.level,
      system: settings.system,
      total: rows.length,
      correct: rows.length - wrong.length,
      avgMs: rows.reduce((a, r) => a + r.res.ms, 0) / rows.length,
      hintsUsed: rows.filter((r) => r.res.hintLevel > 0).length,
      grade: analysis.grade,
      wrongIds: [...new Set(wrong.map((r) => r.q.item.id))],
    };
    addTest(record);
    play('victory');
    setOutcome({ rows, record, analysis });
  }

  if (outcome) return <Result {...outcome} />;
  if (!questions.length)
    return (
      <Screen title="測試模式">
        <T center>此範圍及強度沒有足夠字詞。</T>
        <Btn label="返回" onPress={() => router.back()} />
      </Screen>
    );
  return (
    <Screen title="測試模式" scroll={false} onBack={() => setPaused(true)}>
      <QuestionList mode="test" questions={questions} showFeedback={settings.testInstantFeedback} onFinish={finish} />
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

const top = (rec: Record<string, number>) => Object.entries(rec).sort((a, b) => b[1] - a[1]).slice(0, 6);

function Result({ rows, record, analysis }: Outcome) {
  const t = useTheme();
  const router = useRouter();
  const { settings, srs, setSrs } = useApp();
  const [added, setAdded] = useState(false);
  const wrong = rows.filter((r) => !r.res.r.correct);
  const reviewIds = [...new Set([...record.wrongIds, ...rows.filter((r) => r.res.hintLevel >= 3).map((r) => r.q.item.id)])];
  const tones: [string, number][] = Object.entries(analysis.toneConfusion).flatMap(([want, got]) =>
    Object.entries(got).filter(([g, n]) => g !== want && n > 0).map(([g, n]): [string, number] => [`${want}→${g}`, n]),
  );
  const groups: [string, [string, number][]][] = [
    ['聲母混淆', top(analysis.initialErrors)],
    ['韻母混淆', top(analysis.finalErrors)],
    ['聲調混淆', top(Object.fromEntries(tones))],
  ];
  return (
    <Screen title="測試結果">
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <GradeSeal grade={record.grade} />
        <View style={{ flex: 1 }}>
          <Stats rows={[['正確率', `${Math.round(analysis.accuracy * 100)}%`], ['答對', `${record.correct} / ${record.total}`], ['平均作答', fmtSec(record.avgMs)], ['用提示', `${record.hintsUsed} 題`]]} />
        </View>
      </Panel>
      <Panel>
        <SectionTitle>錯誤分析</SectionTitle>
        {groups.every(([, g]) => !g.length) ? (
          <T muted>沒有錯誤，好功夫！</T>
        ) : (
          groups.map(([name, list]) =>
            list.length ? (
              <View key={name} style={{ gap: 4 }}>
                <T black size={15}>{name}<T size={12} muted>　正確→你打的</T></T>
                {list.map(([k, n]) => (
                  <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <T mono size={14} style={{ width: 92 }}>{k}</T>
                    <View style={{ flex: 1 }}>
                      <View style={{ height: 10, borderRadius: 5, backgroundColor: t.seal, width: `${Math.min(100, n * 20)}%` }} />
                    </View>
                    <T size={14}>{n}</T>
                  </View>
                ))}
              </View>
            ) : null,
          )
        )}
      </Panel>
      {reviewIds.length > 0 && (
        <Panel>
          <SectionTitle>錯題（{wrong.length}）</SectionTitle>
          <Btn
            kind="primary"
            label={added ? '✓ 已加入複習' : `加入複習（${reviewIds.length}）`}
            disabled={added}
            onPress={() => {
              setSrs(reviewIds.reduce((s, id) => reviewCard(s, id, false), srs));
              setAdded(true);
            }}
          />
          {wrong.map(({ q, res }, i) => (
            <View key={i} style={{ borderTopWidth: 1, borderTopColor: t.line, paddingTop: 10, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Hanzi item={q.item} script={settings.script} tone={q.system} size={q.item.syllables.length > 4 ? 24 : 34} />
                <View style={{ flex: 1 }}>
                  <T size={14} muted>你打 <T mono size={14} color={t.bad}>{res.raw}</T></T>
                  <Roman text={q.answer} system={q.system} />
                </View>
              </View>
              <Reason item={q.item} system={q.system} local />
            </View>
          ))}
        </Panel>
      )}
      <Btn kind="primary" label="再測一次" onPress={() => router.back()} />
    </Screen>
  );
}
