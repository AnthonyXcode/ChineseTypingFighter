import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  JP_FINALS, JP_INITIALS, JP_TONES, PY_FINALS, PY_INITIALS, PY_TONES,
  cardKey, chartParts, focusIsEmpty, focusLabel,
  type RomanSystem,
} from '@ctf/engine';
import { useApp } from '../store';
import { toneColor, useTheme } from '../theme';
import { Btn, Panel, Roman, Screen, SectionTitle, Seg, SpeakBtn, T } from '../ui/kit';

type Cat = 'initials' | 'finals' | 'tones';

export default function Charts() {
  const t = useTheme();
  const router = useRouter();
  const practice = useApp((s) => s.settings.system);
  const [tab, setTab] = useState<RomanSystem>(practice === 'jyutping' ? 'jyutping' : 'pinyin');
  const py = tab === 'pinyin';
  const focus = useApp((s) => s.focus[tab]);
  const setFocus = useApp((s) => s.setFocus);
  const baseItems = useApp((s) => s.items);
  const extraItems = useApp((s) => s.extraItems);
  // cards whose sound occurs nowhere in the word lists cannot be drilled
  const present = useMemo(() => {
    const seen = { initials: new Set<string>(), finals: new Set<string>() };
    for (const it of [...baseItems, ...extraItems])
      for (const syl of it.syllables) {
        if (!syl[tab]) continue;
        const p = chartParts(syl[tab], tab);
        seen.initials.add(p.initial);
        seen.finals.add(p.final);
      }
    return seen;
  }, [baseItems, extraItems, tab]);
  const toggle = (cat: Cat, key: string) => {
    const cur = focus[cat];
    setFocus(tab, { ...focus, [cat]: cur.includes(key) ? cur.filter((x) => x !== key) : [...cur, key] });
  };
  const empty = focusIsEmpty(focus);

  const grid = (cat: 'initials' | 'finals', rows: [string, string, string][]) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {rows.map(([r, ch, rom]) => {
        const key = cardKey(r);
        const on = focus[cat].includes(key);
        const none = !present[cat].has(key) && !on;
        return (
          <Pressable
            key={r + rom}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on, disabled: none }}
            accessibilityLabel={`${cat === 'initials' ? '聲母' : '韻母'} ${r}，例字 ${ch}`}
            disabled={none}
            onPress={() => toggle(cat, key)}
            style={{ width: '22.8%', alignItems: 'center', paddingVertical: 6, borderRadius: 10, borderWidth: on ? 2 : 1, borderColor: on ? t.seal : t.line, backgroundColor: on ? t.paper3 : 'transparent', opacity: none ? 0.35 : 1 }}
          >
            <T black size={17} color={on ? t.seal : t.ink} numberOfLines={1}>{r}</T>
            <T size={18}>{ch}</T>
            <Roman text={rom} system={tab} size={13} />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Screen
      title={py ? '拼音表' : '粵拼表'}
      footer={
        <View style={{ padding: 14, paddingBottom: 30, gap: 8, borderTopWidth: 1, borderTopColor: t.line, backgroundColor: t.paper2 }}>
          <T size={13} muted numberOfLines={2}>{empty ? '點選卡片標記為重點，再按「練習所選」' : `已選 ${focusLabel(focus)}`}</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {!empty && <Btn label="清除" onPress={() => setFocus(tab, { initials: [], finals: [], tones: [] })} />}
            <Btn kind="primary" label="練習所選 →" disabled={empty} onPress={() => router.push(`/drill/${tab}`)} style={{ flex: 1 }} />
          </View>
        </View>
      }
    >
      <Seg<RomanSystem> label="表格" value={tab} onChange={setTab} options={[{ value: 'pinyin', label: '普通話拼音' }, { value: 'jyutping', label: '粵語粵拼' }]} />
      <Panel>
        <SectionTitle>聲調</SectionTitle>
        {(py ? PY_TONES : JP_TONES).map(([n, desc, ch, rom]) => {
          const on = focus.tones.includes(n);
          return (
            <Pressable
              key={n}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`聲調 ${n} ${desc}`}
              onPress={() => toggle('tones', n)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 10, borderRadius: 10, borderWidth: on ? 2 : 1, borderColor: on ? t.seal : t.line, backgroundColor: on ? t.paper3 : 'transparent' }}
            >
              <T black size={24} color={toneColor(t, tab, n)}>{n}</T>
              <T size={22}>{ch}</T>
              <Roman text={rom} system={tab} />
              <T size={13} muted style={{ flex: 1 }} numberOfLines={1}>{desc}</T>
              <SpeakBtn text={ch} system={tab} />
            </Pressable>
          );
        })}
      </Panel>
      <Panel>
        <SectionTitle>聲母</SectionTitle>
        {grid('initials', py ? PY_INITIALS : JP_INITIALS)}
      </Panel>
      <Panel>
        <SectionTitle>韻母</SectionTitle>
        {grid('finals', py ? PY_FINALS : JP_FINALS)}
      </Panel>
    </Screen>
  );
}
