import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RomanSystem } from '@ctf/engine';
import { buzz } from '../audio';
import { toneColor, useTheme } from '../theme';
import { T } from './kit';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const TONES: Record<RomanSystem, [string, string][]> = {
  pinyin: [['1', 'ˉ'], ['2', 'ˊ'], ['3', 'ˇ'], ['4', 'ˋ'], ['5', '輕']],
  jyutping: [['1', '高平'], ['2', '高升'], ['3', '中平'], ['4', '低降'], ['5', '低升'], ['6', '低平']],
};
const MAX_LEN = 60;

/**
 * Built-in romanization keyboard: letters and tone digits on one page. (The iOS keyboard needs a
 * layout switch for every tone, and its autocorrect fights pinyin.)
 */
export function RomanKeyboard({
  system,
  value,
  onChange,
  onSubmit,
  submitLabel = '確定',
  submitOnTone = false,
  locked = false,
  onHint,
  hintLabel = '💡 提示',
  hintDisabled,
}: {
  system: RomanSystem;
  value: string;
  onChange: (v: string) => void;
  onSubmit: (v: string) => void;
  submitLabel?: string;
  /** one-syllable answers: the tone digit ends the answer, so submit right away */
  submitOnTone?: boolean;
  locked?: boolean;
  onHint?: () => void;
  hintLabel?: string;
  hintDisabled?: boolean;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  // Fast typists press the next key before React re-renders with the previous one
  const live = useRef(value);
  useEffect(() => {
    live.current = value;
  }, [value]);

  const set = (v: string) => {
    live.current = v;
    onChange(v);
  };
  const press = (ch: string) => {
    if (locked || live.current.length >= MAX_LEN) return;
    buzz('key');
    set(live.current + ch);
  };
  const tone = (d: string) => {
    if (locked) return;
    const body = live.current.replace(/\d$/, ''); // a second tone key corrects the first
    if (!body) return;
    buzz('key');
    set(body + d);
    if (submitOnTone) onSubmit(body + d);
  };
  const erase = (all = false) => {
    if (locked || !live.current) return;
    buzz('key');
    set(all ? '' : live.current.slice(0, -1));
  };
  const canSubmit = !locked && !!value.trim();

  const keyStyle = (pressed: boolean) => ({
    flex: 1,
    height: 44,
    borderRadius: 7,
    backgroundColor: pressed ? t.wash : t.key,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderBottomWidth: 1.5,
    borderBottomColor: t.dark ? '#0d0b08' : '#c3b697',
  });

  return (
    <View style={{ backgroundColor: t.paper3, borderTopWidth: 1, borderTopColor: t.line, paddingHorizontal: 4, paddingTop: 7, paddingBottom: Math.max(insets.bottom, 8), gap: 7 }}>
      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 2 }}>
        {TONES[system].map(([d, mark]) => (
          <Pressable key={d} testID={`key-${d}`} accessibilityRole="keyboardkey" accessibilityLabel={`聲調 ${d}`} onPressIn={() => tone(d)} style={({ pressed }) => [keyStyle(pressed), { flexDirection: 'row', gap: 4 }]}>
            <T black size={20} color={toneColor(t, system, d)}>
              {d}
            </T>
            <T size={system === 'pinyin' ? 18 : 11} color={toneColor(t, system, d)}>
              {mark}
            </T>
          </Pressable>
        ))}
      </View>
      {ROWS.map((row, i) => (
        <View key={row} style={{ flexDirection: 'row', gap: 5, paddingHorizontal: i === 1 ? '5%' : 0 }}>
          {i === 2 && <View style={{ flex: 0.6 }} />}
          {[...row].map((ch) => (
            <Pressable
              key={ch}
              testID={`key-${ch}`}
              accessibilityRole="keyboardkey"
              accessibilityLabel={ch === 'v' && system === 'pinyin' ? 'ü' : ch}
              onPressIn={() => press(ch)}
              hitSlop={{ top: 3, bottom: 3, left: 2, right: 2 }}
              style={({ pressed }) => keyStyle(pressed)}
            >
              <T size={21} style={{ lineHeight: 28 }}>
                {ch === 'v' && system === 'pinyin' ? 'ü' : ch}
              </T>
            </Pressable>
          ))}
          {i === 2 && (
            <Pressable testID="key-delete" accessibilityRole="keyboardkey" accessibilityLabel="刪除" onPressIn={() => erase()} onLongPress={() => erase(true)} style={({ pressed }) => [keyStyle(pressed), { flex: 1.5 }]}>
              <T size={19}>⌫</T>
            </Pressable>
          )}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 2 }}>
        {onHint && (
          <Pressable testID="key-hint" accessibilityRole="button" accessibilityLabel={hintLabel} disabled={hintDisabled} onPress={onHint} style={({ pressed }) => [keyStyle(pressed), { height: 48, flex: 1, opacity: hintDisabled ? 0.45 : 1 }]}>
            <T black size={15} color={t.gold} numberOfLines={1}>
              {hintLabel}
            </T>
          </Pressable>
        )}
        <Pressable
          testID="key-submit"
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          accessibilityState={{ disabled: !canSubmit }}
          disabled={!canSubmit}
          onPress={() => onSubmit(live.current)}
          style={({ pressed }) => ({ flex: 2, height: 48, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: t.seal, opacity: canSubmit ? (pressed ? 0.75 : 1) : 0.45 })}
        >
          <T black size={18} color={t.sealInk}>
            {submitLabel}
          </T>
        </Pressable>
      </View>
    </View>
  );
}

/** Shows what has been typed on the RomanKeyboard. */
export function AnswerBox({ value, system, status, placeholder }: { value: string; system: RomanSystem; status?: 'ok' | 'bad' | null; placeholder?: string }) {
  const t = useTheme();
  const hint = placeholder ?? (system === 'pinyin' ? '例：zhong1guo2' : '例：gwong2dung1');
  return (
    <View
      accessible
      accessibilityLabel={value ? `已輸入 ${value}` : '輸入框'}
      style={{ minHeight: 50, borderRadius: 10, borderWidth: 2, borderColor: status === 'ok' ? t.ok : status === 'bad' ? t.bad : t.ink, backgroundColor: t.paper2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}
    >
      <T mono size={value ? 22 : 16} color={value ? t.ink : t.inkMute} numberOfLines={1} adjustsFontSizeToFit>
        {value ? (system === 'pinyin' ? value.replace(/v/g, 'ü') : value) : hint}
        {!!value && !status && <T mono size={22} color={t.seal}>|</T>}
      </T>
    </View>
  );
}
