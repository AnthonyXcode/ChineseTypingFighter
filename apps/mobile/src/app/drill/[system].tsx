import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { focusDrillItems, focusLabel, type RomanSystem } from '@ctf/engine';
import { useApp } from '../../store';
import { LessonFlow } from '../../ui/Runner';

const SIZE = 20;

export default function Drill() {
  const system: RomanSystem = useLocalSearchParams<{ system: string }>().system === 'jyutping' ? 'jyutping' : 'pinyin';
  const [round, setRound] = useState(0);
  return <Round key={round} system={system} again={() => setRound(round + 1)} />;
}

function Round({ system, again }: { system: RomanSystem; again: () => void }) {
  const { items, extraItems, focus, settings } = useApp();
  const cards = focus[system];
  const [drill] = useState(() => focusDrillItems([...items, ...extraItems], system, cards, settings.level, SIZE));
  return (
    <LessonFlow
      title="重點練習"
      items={drill.items}
      system={system}
      banner={`${drill.strict < drill.items.length ? '含' : '每個字都符合'}：${focusLabel(cards)}`}
      empty="字庫沒有符合所有條件的字詞，請選其他卡。"
      next={{ label: '再練一輪 →', run: again }}
    />
  );
}
