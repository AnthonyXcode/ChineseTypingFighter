import { useState } from 'react';
import { dueIds, readableIn } from '@ctf/engine';
import { useApp } from '../store';
import { LessonFlow } from '../ui/Runner';

export default function Review() {
  const { items, extraItems, srs, settings } = useApp();
  const [due] = useState(() => {
    const ids = new Set(dueIds(srs));
    return [...items, ...extraItems].filter((i) => ids.has(i.id) && readableIn(i, settings.system)).slice(0, 50);
  });
  return <LessonFlow title="複習" items={due} system={settings.system} banner={`複習 ${due.length} 個字詞`} empty="今日沒有需要複習的字詞。" />;
}
