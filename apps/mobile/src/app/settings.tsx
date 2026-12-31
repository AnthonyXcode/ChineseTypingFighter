import type { ReactNode } from 'react';
import { Switch, View } from 'react-native';
import { LEVEL_NAME, LEVEL_RULE, type Level, type PracticeSystem, type ScriptPref, type Settings as S } from '@ctf/engine';
import { useApp } from '../store';
import { useTheme } from '../theme';
import { Panel, Screen, SectionTitle, Seg, T } from '../ui/kit';

type BoolKey = 'hintsEnabled' | 'soundOn' | 'ttsOn' | 'testInstantFeedback' | 'showReason';
const SWITCHES: [BoolKey, string, string][] = [
  ['hintsEnabled', '提示', '逐級提示、聲調顏色、錯處標示'],
  ['soundOn', '音效', '跟隨靜音鍵'],
  ['ttsOn', '讀音 🔊', '使用 iOS 內置普通話及粵語語音'],
  ['testInstantFeedback', '測試即時對錯', '關閉時，完成後才顯示成績'],
  ['showReason', '答案解說', '答題後自動展開「為甚麼？」'],
];

export default function Settings() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  return (
    <Screen title="設定">
      <Panel style={{ gap: 16 }}>
        <Choice label="練習系統">
          <Seg<PracticeSystem> label="練習系統" value={settings.system} onChange={(system) => updateSettings({ system })} options={[{ value: 'pinyin', label: '拼音' }, { value: 'jyutping', label: '粵拼' }, { value: 'both', label: '雙拼' }]} />
        </Choice>
        <Choice label="強度" note={LEVEL_RULE[settings.level]}>
          <Seg<Level> label="強度" value={settings.level} onChange={(level) => updateSettings({ level })} options={([1, 2, 3] as Level[]).map((l) => ({ value: l, label: LEVEL_NAME[l] }))} />
        </Choice>
        <Choice label="練習字體">
          <Seg<ScriptPref> label="練習字體" value={settings.script} onChange={(script) => updateSettings({ script })} options={[{ value: 'trad', label: '繁體' }, { value: 'simp', label: '簡體' }]} />
        </Choice>
        <Choice label="外觀">
          <Seg<S['theme']> label="外觀" value={settings.theme} onChange={(theme) => updateSettings({ theme })} options={[{ value: 'auto', label: '自動' }, { value: 'light', label: '宣紙' }, { value: 'dark', label: '墨夜' }]} />
        </Choice>
      </Panel>
      <Panel style={{ gap: 16 }}>
        {SWITCHES.map(([key, label, note]) => (
          <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T black>{label}</T>
              <T size={13} muted>{note}</T>
            </View>
            <Switch accessibilityLabel={label} value={settings[key]} onValueChange={(v) => updateSettings({ [key]: v })} trackColor={{ true: t.seal, false: t.wash }} />
          </View>
        ))}
      </Panel>
      <Panel>
        <SectionTitle>輸入規則</SectionTitle>
        <T size={15}>・拼音：字母後按聲調，例如 zhong1guo2。ü 有獨立按鍵；輕聲按 5 或不打。</T>
        <T size={15}>・粵拼：聲調 1–6，例如 gwong2dung1。</T>
        <T size={15}>・雙拼：同一字先打拼音，再打粵拼。</T>
        <T size={15}>・長按 ⌫ 清除全部。</T>
      </Panel>
      <T size={12} muted center>
        字詞及段落取自魯迅、朱自清作品（公有領域）。{'\n'}所有紀錄只存於本機，不會上傳。{'\n'}字體：Noto Serif（SIL Open Font License 1.1）
      </T>
    </Screen>
  );
}

function Choice({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <T black>{label}</T>
      {children}
      {note && <T size={13} muted>{note}</T>}
    </View>
  );
}
