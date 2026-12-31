import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { itemText } from '@ctf/engine';
import { chapterTitle } from '../../../content';
import { lessonKey, lessonsOf } from '../../../lessons';
import { useApp } from '../../../store';
import { useTheme } from '../../../theme';
import { Screen, T } from '../../../ui/kit';
import { hanziFont } from '../../../ui/quiz';

export default function Lessons() {
  const t = useTheme();
  const router = useRouter();
  const ch = Number(useLocalSearchParams<{ chapter: string }>().chapter);
  const { items, settings, progress } = useApp();
  const lessons = useMemo(() => lessonsOf(items, ch, settings.level), [items, ch, settings.level]);
  return (
    <Screen title={chapterTitle(ch)} contentStyle={{ gap: 10 }}>
      {lessons.map((l, li) => {
        const done = progress.lessonsDone.includes(lessonKey(settings.level, ch, li));
        return (
          <Pressable
            key={li}
            accessibilityRole="button"
            onPress={() => router.push(`/learn/${ch}/${li + 1}`)}
            style={({ pressed }) => ({ padding: 14, borderRadius: 12, borderWidth: 1, borderColor: done ? t.ok : t.line, backgroundColor: t.paper2, opacity: pressed ? 0.7 : 1, gap: 4 })}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T black>第 {li + 1} 課</T>
              <T size={14} color={done ? t.ok : t.inkMute}>{done ? '✓ 已完成' : `${l.length} 個`}</T>
            </View>
            <T size={17} numberOfLines={1} style={{ fontFamily: hanziFont(settings.script) }} color={t.inkSoft}>
              {l.slice(0, 7).map((i) => itemText(i, settings.script)).join('・')}
            </T>
          </Pressable>
        );
      })}
    </Screen>
  );
}
