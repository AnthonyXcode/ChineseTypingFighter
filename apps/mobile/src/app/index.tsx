import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { LEVEL_NAME, LEVEL_RULE, dueIds, readableIn, type Level, type PracticeSystem } from '@ctf/engine';
import { useApp } from '../store';
import { useTheme } from '../theme';
import { Btn, Panel, Screen, Seg, T } from '../ui/kit';

const MODES: { ch: string; name: string; desc: string; href: Href; red?: boolean }[] = [
  { ch: '戰', name: '挑戰模式', desc: '打字俠武俠對決', href: '/challenge', red: true },
  { ch: '學', name: '學習模式', desc: '按章節照打記讀音', href: '/learn' },
  { ch: '試', name: '測試模式', desc: '檢驗程度，分析錯處', href: '/test' },
  { ch: '段', name: '段落測試', desc: '名家散文逐字打', href: '/paragraph' },
];

export default function Home() {
  const t = useTheme();
  const router = useRouter();
  const { settings, updateSettings, srs, items, extraItems, error, init } = useApp();
  // "due today" depends on the clock: recount whenever the home screen comes back
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => setNow(Date.now()), []));
  const due = new Set(dueIds(srs, now));
  const dueCount = [...items, ...extraItems].filter((i) => due.has(i.id) && readableIn(i, settings.system)).length;

  return (
    <Screen contentStyle={{ paddingTop: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 62, height: 62, borderRadius: 10, backgroundColor: t.seal, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-4deg' }] }}>
          <T black size={38} color={t.sealInk} style={{ lineHeight: 50 }}>俠</T>
        </View>
        <View style={{ flex: 1 }}>
          <T black size={31} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>拼音打字俠</T>
          <T size={14} muted>練普通話拼音・粵語粵拼</T>
        </View>
      </View>

      {error && (
        <Panel>
          <T color={t.bad}>資料載入失敗：{error}</T>
          <Btn label="重試" onPress={() => void init()} />
        </Panel>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {MODES.map((m) => (
          <Pressable
            key={m.name}
            accessibilityRole="button"
            accessibilityLabel={`${m.name}，${m.desc}`}
            onPress={() => router.push(m.href)}
            style={({ pressed }) => ({
              flexBasis: '46%',
              flexGrow: 1,
              minHeight: 148,
              padding: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: m.red ? t.sealDark : t.line,
              backgroundColor: m.red ? t.seal : t.paper2,
              justifyContent: 'space-between',
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <T black size={48} color={m.red ? t.sealInk : t.ink} style={{ lineHeight: 62 }}>{m.ch}</T>
            <View>
              <T black size={18} color={m.red ? t.sealInk : t.ink}>{m.name}</T>
              <T size={13} color={m.red ? t.sealInk : t.inkMute}>{m.desc}</T>
            </View>
          </Pressable>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        disabled={!dueCount}
        onPress={() => router.push('/review')}
        style={({ pressed }) => ({ minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: dueCount ? t.gold : t.line, backgroundColor: t.paper2, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: dueCount ? (pressed ? 0.7 : 1) : 0.6 })}
      >
        <T size={16}>📜 今日需複習 <T black size={18} color={t.seal}>{dueCount}</T> 個</T>
        {dueCount > 0 && <T black size={15} color={t.gold}>開始 →</T>}
      </Pressable>

      <Panel>
        <Seg<PracticeSystem>
          label="練習系統"
          value={settings.system}
          onChange={(system) => updateSettings({ system })}
          options={[{ value: 'pinyin', label: '拼音' }, { value: 'jyutping', label: '粵拼' }, { value: 'both', label: '雙拼' }]}
        />
        <Seg<Level>
          label="強度"
          value={settings.level}
          onChange={(level) => updateSettings({ level })}
          options={([1, 2, 3] as Level[]).map((l) => ({ value: l, label: LEVEL_NAME[l] }))}
        />
        <T size={13} muted>{LEVEL_RULE[settings.level]}</T>
      </Panel>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn kind="ghost" label="拼音表" onPress={() => router.push('/charts')} style={{ flex: 1, paddingHorizontal: 4 }} />
        <Btn kind="ghost" label="排行榜" onPress={() => router.push('/leaderboard')} style={{ flex: 1, paddingHorizontal: 4 }} />
        <Btn kind="ghost" label="設定" onPress={() => router.push('/settings')} style={{ flex: 1, paddingHorizontal: 4 }} />
      </View>
    </Screen>
  );
}
