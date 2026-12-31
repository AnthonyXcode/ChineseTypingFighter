import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { LEVEL_NAME, SYSTEM_NAME, chapterName } from '@ctf/engine';
import { CLASSIC_CHAPTERS } from '../../content';
import { lessonKey, lessonsOf } from '../../lessons';
import { useApp } from '../../store';
import { useTheme } from '../../theme';
import { Screen, T } from '../../ui/kit';

export default function Chapters() {
  const t = useTheme();
  const router = useRouter();
  const { items, settings, progress } = useApp();
  const counts = useMemo(() => CLASSIC_CHAPTERS.map((_, i) => lessonsOf(items, i + 1, settings.level).length), [items, settings.level]);
  return (
    <Screen title="學習模式" contentStyle={{ gap: 10 }}>
      <T center muted size={13}>{SYSTEM_NAME[settings.system]}・{LEVEL_NAME[settings.level]}（可於主頁更改）</T>
      {CLASSIC_CHAPTERS.map((c, i) => {
        const ch = i + 1;
        const total = counts[i];
        const done = Array.from({ length: total }, (_, li) => li).filter((li) => progress.lessonsDone.includes(lessonKey(settings.level, ch, li))).length;
        const all = total > 0 && done === total;
        return (
          <Pressable
            key={ch}
            accessibilityRole="button"
            disabled={!total}
            onPress={() => router.push(`/learn/${ch}`)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: all ? t.ok : t.line, backgroundColor: t.paper2, opacity: total ? (pressed ? 0.7 : 1) : 0.45 })}
          >
            <View style={{ flex: 1 }}>
              <T size={13} muted>{chapterName(ch)}・{c.author}</T>
              <T black size={18}>{c.title}</T>
            </View>
            <T size={14} color={all ? t.ok : t.inkMute}>{all ? '✓ ' : ''}{done} / {total} 課</T>
          </Pressable>
        );
      })}
    </Screen>
  );
}
