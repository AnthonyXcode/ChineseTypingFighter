import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { LEVEL_NAME, SYSTEM_NAME, chapterName, chaptersPresent, loadTests } from '@ctf/engine';
import { CHAPTER_COUNT, chapterTitle } from '../../content';
import { useApp } from '../../store';
import { useTheme } from '../../theme';
import { Btn, Panel, Screen, Seg, T } from '../../ui/kit';
import { TestHistory } from '../../ui/TestHistory';

export default function TestSetup() {
  const t = useTheme();
  const router = useRouter();
  const { settings, items } = useApp();
  const [count, setCount] = useState(10);
  const [all, setAll] = useState(true);
  const [chapters, setChapters] = useState<number[]>([]);
  const [tests, setTests] = useState(() => loadTests());
  useFocusEffect(useCallback(() => setTests(loadTests()), []));
  const present = useMemo(() => new Set(chaptersPresent(items)), [items]);
  return (
    <Screen title="測試模式">
      <Panel>
        <T size={14} muted>
          {SYSTEM_NAME[settings.system]}・{LEVEL_NAME[settings.level]}・提示{settings.hintsEnabled ? '開' : '關'}・{settings.testInstantFeedback ? '即時對錯' : '完成後才顯示對錯'}
        </T>
        <Seg<number> label="題數" value={count} onChange={setCount} options={[10, 20, 50].map((n) => ({ value: n, label: `${n} 題` }))} />
        <Seg<'all' | 'ch'> label="範圍" value={all ? 'all' : 'ch'} onChange={(v) => setAll(v === 'all')} options={[{ value: 'all', label: '全部章節' }, { value: 'ch', label: '指定章節' }]} />
        {!all && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {Array.from({ length: CHAPTER_COUNT }, (_, i) => i + 1).map((c) => {
              const on = chapters.includes(c);
              return (
                <Pressable
                  key={c}
                  accessibilityRole="checkbox"
                  accessibilityLabel={`${chapterName(c)} ${chapterTitle(c)}`}
                  accessibilityState={{ checked: on }}
                  disabled={!present.has(c)}
                  onPress={() => setChapters(on ? chapters.filter((x) => x !== c) : [...chapters, c])}
                  style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: on ? t.seal : t.line, backgroundColor: on ? t.seal : 'transparent' }}
                >
                  <T size={14} color={on ? t.sealInk : t.ink}>{chapterName(c)}</T>
                </Pressable>
              );
            })}
          </View>
        )}
        <Btn
          kind="primary"
          label="開始測試"
          disabled={!all && !chapters.length}
          onPress={() => router.push({ pathname: '/test/run', params: { count: String(count), chapters: all ? '' : chapters.join(',') } })}
        />
      </Panel>
      <TestHistory tests={tests} />
    </Screen>
  );
}
