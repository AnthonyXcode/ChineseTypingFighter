import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { chapterTitle } from '../../../content';
import { lessonKey, lessonsOf } from '../../../lessons';
import { useApp } from '../../../store';
import { LessonFlow } from '../../../ui/Runner';

export default function Lesson() {
  const router = useRouter();
  const p = useLocalSearchParams<{ chapter: string; lesson: string }>();
  const ch = Number(p.chapter);
  const index = Number(p.lesson) - 1;
  const { items, settings, progress, setProgress } = useApp();
  const lessons = useMemo(() => lessonsOf(items, ch, settings.level), [items, ch, settings.level]);
  return (
    <LessonFlow
      key={`${ch}-${index}`}
      title={`${chapterTitle(ch)}・第 ${index + 1} 課`}
      items={lessons[index] ?? []}
      system={settings.system}
      study
      empty="找不到這一課。"
      onComplete={() => {
        const key = lessonKey(settings.level, ch, index);
        if (!progress.lessonsDone.includes(key)) setProgress({ ...progress, lessonsDone: [...progress.lessonsDone, key] });
      }}
      next={lessons.length > index + 1 ? { label: '下一課 →', run: () => router.replace(`/learn/${ch}/${index + 2}`) } : undefined}
    />
  );
}
