import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { HEARTS, LEVEL_NAME, SYSTEM_NAME, chapterName, loadLeaderboard } from '@ctf/engine';
import { CHAPTER_COUNT, chapterTitle } from '../../content';
import { useApp } from '../../store';
import { useTheme } from '../../theme';
import { Panel, Screen, T } from '../../ui/kit';

function bestScores(): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of loadLeaderboard()) m.set(String(e.stage), Math.max(m.get(String(e.stage)) ?? 0, e.score));
  return m;
}

export default function Stages() {
  const t = useTheme();
  const router = useRouter();
  const { settings, progress } = useApp();
  const unlocked = progress.unlockedStage;
  const [best, setBest] = useState(bestScores);
  useFocusEffect(useCallback(() => setBest(bestScores()), []));
  return (
    <Screen title="挑戰模式">
      <T center muted size={14}>
        {SYSTEM_NAME[settings.system]}・{LEVEL_NAME[settings.level]}・{HEARTS[settings.level]} 心・提示{settings.hintsEnabled ? '開（扣分）' : '關'}
      </T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="無盡模式"
        onPress={() => router.push('/challenge/endless')}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 14, backgroundColor: t.seal, opacity: pressed ? 0.8 : 1 })}
      >
        <T black size={40} color={t.sealInk} style={{ lineHeight: 50 }}>∞</T>
        <View style={{ flex: 1 }}>
          <T black size={19} color={t.sealInk}>無盡模式</T>
          <T size={13} color={t.sealInk}>{best.has('endless') ? `最高 ${best.get('endless')!.toLocaleString()}` : '對手越來越快，看你撐多久'}</T>
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {Array.from({ length: CHAPTER_COUNT }, (_, i) => i + 1).map((s) => {
          const locked = s > unlocked;
          const score = best.get(String(s));
          return (
            <Pressable
              key={s}
              accessibilityRole="button"
              accessibilityLabel={`${chapterName(s)} ${chapterTitle(s)}${locked ? '（未解鎖）' : ''}`}
              accessibilityState={{ disabled: locked }}
              disabled={locked}
              onPress={() => router.push(`/challenge/${s}`)}
              style={({ pressed }) => ({ flexBasis: '46%', flexGrow: 1, minHeight: 96, borderRadius: 12, borderWidth: 1, borderColor: s < unlocked ? t.ok : t.line, backgroundColor: t.paper2, padding: 12, opacity: locked ? 0.45 : pressed ? 0.7 : 1 })}
            >
              <T size={13} muted>{chapterName(s)}</T>
              <T black size={16} numberOfLines={1}>{chapterTitle(s)}</T>
              <T size={13} color={s < unlocked ? t.ok : t.inkMute}>{locked ? '🔒 未解鎖' : score ? `最高 ${score.toLocaleString()}` : s < unlocked ? '✓ 已通關' : '挑戰 →'}</T>
            </Pressable>
          );
        })}
      </View>
      <Panel>
        <T size={14}>・限時內打出讀音即出招；答錯或超時失一心。</T>
        <T size={14}>・連擊 5／10／20 傷害 ×1.2／×1.5／×2，並施展絕招。</T>
        <T size={14}>・每擊敗五個對手，頭目登場。擊敗頭目即通關。</T>
      </Panel>
    </Screen>
  );
}
