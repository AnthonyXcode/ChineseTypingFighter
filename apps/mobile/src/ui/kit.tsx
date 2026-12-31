import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toDiacritic, toneOf, type RomanSystem } from '@ctf/engine';
import { speak } from '../audio';
import { useApp } from '../store';
import { F, toneColor, useTheme } from '../theme';

type TProps = TextProps & { size?: number; black?: boolean; mono?: boolean; muted?: boolean; color?: string; center?: boolean };

export function T({ size = 16, black, mono, muted, color, center, style, ...rest }: TProps) {
  const t = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={1.25}
      {...rest}
      style={[
        {
          fontFamily: mono ? F.mono : black ? F.black : F.body,
          fontSize: size,
          lineHeight: Math.round(size * 1.45),
          color: color ?? (muted ? t.inkMute : t.ink),
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
    />
  );
}

export function Screen({
  title,
  onBack,
  right,
  children,
  footer,
  scroll = true,
  contentStyle,
}: {
  title?: string;
  onBack?: () => void;
  right?: ReactNode;
  children: ReactNode;
  /** pinned under the scroll area (keyboard, main action) */
  footer?: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.paper }} edges={footer ? ['top', 'left', 'right'] : ['top', 'left', 'right']}>
      {title !== undefined && (
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="返回"
            hitSlop={8}
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
            style={({ pressed }) => [styles.headerBtn, pressed && { opacity: 0.5 }]}
          >
            <T size={26} color={t.seal} style={{ lineHeight: 30 }}>
              ‹
            </T>
            <T size={16} color={t.seal}>
              返回
            </T>
          </Pressable>
          <T black size={19} numberOfLines={1} accessibilityRole="header" style={{ flex: 1, textAlign: 'center' }}>
            {title}
          </T>
          <View style={[styles.headerBtn, { justifyContent: 'flex-end' }]}>{right}</View>
        </View>
      )}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[{ padding: 16, paddingBottom: footer ? 16 : 48, gap: 14 }, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
      {footer}
    </SafeAreaView>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return (
    <View style={[{ backgroundColor: t.paper2, borderColor: t.line, borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 }, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <T black size={18} accessibilityRole="header" style={{ borderLeftWidth: 4, borderLeftColor: t.seal, paddingLeft: 10 }}>
      {children}
    </T>
  );
}

export function Btn({
  label,
  onPress,
  kind = 'plain',
  disabled,
  style,
  a11y,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'ghost';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  a11y?: string;
}) {
  const t = useTheme();
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: primary ? t.seal : kind === 'ghost' ? 'transparent' : t.paper3,
          borderColor: primary ? t.sealDark : t.line,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      <T black size={16} center color={primary ? t.sealInk : t.ink} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

export function Seg<V extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
  label: string;
}) {
  const t = useTheme();
  return (
    <View accessibilityLabel={label} style={{ flexDirection: 'row', borderRadius: 10, borderWidth: 1, borderColor: t.line, overflow: 'hidden', backgroundColor: t.paper3 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityLabel={`${label}：${o.label}`}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.value)}
            style={{ flexGrow: 1, minHeight: 44, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.ink : 'transparent' }}
          >
            <T size={15} black={on} color={on ? t.paper : t.inkSoft} numberOfLines={1}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PauseModal({ visible, onResume, onQuit }: { visible: boolean; onResume: () => void; onQuit: () => void }) {
  return (
    <Dialog visible={visible} onClose={onResume}>
      <T black size={28} center>
        暫停
      </T>
      <Btn kind="primary" label="繼續" onPress={onResume} />
      <Btn label="離開" onPress={onQuit} />
    </Dialog>
  );
}

export function Dialog({ visible, onClose, children }: { visible: boolean; onClose?: () => void; children: ReactNode }) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait']}>
      <View style={{ flex: 1, backgroundColor: 'rgba(20,14,8,0.55)', justifyContent: 'center', padding: 24 }}>
        <ScrollView
          style={{ flexGrow: 0, borderRadius: 16, backgroundColor: t.paper2, borderWidth: 1, borderColor: t.line }}
          contentContainerStyle={{ padding: 22, gap: 14 }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** "zhong1 guo2" -> zhōng guó, each syllable in its tone colour. */
export function Roman({ text, system, colored = true, size = 17 }: { text: string; system: RomanSystem; colored?: boolean; size?: number }) {
  const t = useTheme();
  const syls = text.trim().split(/\s+/).filter(Boolean);
  return (
    <T size={size}>
      {syls.map((s, i) => (
        <T key={i} size={size} color={colored ? toneColor(t, system, toneOf(s)) : t.ink}>
          {system === 'pinyin' ? toDiacritic(s) : s}
          {i < syls.length - 1 ? ' ' : ''}
        </T>
      ))}
    </T>
  );
}

export function SysTag({ system }: { system: RomanSystem }) {
  const t = useTheme();
  return (
    <View style={{ borderRadius: 6, paddingHorizontal: 9, paddingVertical: 1, backgroundColor: system === 'pinyin' ? t.seal : t.dark ? '#3f8f8b' : '#1f6f6c' }}>
      <T size={13} black color={t.dark ? '#15120d' : '#fff8ea'}>
        {system === 'pinyin' ? '普通話拼音' : '粵語粵拼'}
      </T>
    </View>
  );
}

export function SpeakBtn({ text, system, onSpeak, note }: { text: string; system: RomanSystem; onSpeak?: () => void; note?: string }) {
  const t = useTheme();
  const on = useApp((s) => s.settings.ttsOn);
  if (!on) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${system === 'pinyin' ? '普通話' : '粵語'}讀音${note ? `（${note}）` : ''}`}
      hitSlop={6}
      onPress={() => {
        speak(text, system);
        onSpeak?.();
      }}
      style={({ pressed }) => ({ minWidth: 40, minHeight: 36, paddingHorizontal: 8, flexDirection: 'row', gap: 4, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: t.paper3, opacity: pressed ? 0.6 : 1 })}
    >
      <T size={16}>🔊</T>
      {note && (
        <T size={12} muted>
          {note}
        </T>
      )}
    </Pressable>
  );
}

export function Progress({ ratio }: { ratio: number }) {
  const t = useTheme();
  return (
    <View style={{ height: 4, backgroundColor: t.paper3 }}>
      <View style={{ height: 4, width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, backgroundColor: t.seal }} />
    </View>
  );
}

export function Stats({ rows }: { rows: [string, string][] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
      {rows.map(([k, v]) => (
        <View key={k} style={{ width: '50%' }}>
          <T size={13} muted>
            {k}
          </T>
          <T black size={20}>
            {v}
          </T>
        </View>
      ))}
    </View>
  );
}

/** Light table: first row is the header. `flex` sets relative column widths. */
export function Table({ head, rows, flex }: { head: string[]; rows: string[][]; flex: number[] }) {
  const t = useTheme();
  const row = (cells: string[], key: number, header = false) => (
    <View key={key} style={{ flexDirection: 'row', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.line }}>
      {cells.map((c, i) => (
        <T key={i} size={header ? 12 : 14} muted={header} style={{ flex: flex[i] as TextStyle['flex'] }} numberOfLines={1} adjustsFontSizeToFit={!header} minimumFontScale={0.7}>
          {c}
        </T>
      ))}
    </View>
  );
  return (
    <View>
      {row(head, -1, true)}
      {rows.map((r, i) => row(r, i))}
    </View>
  );
}

export function GradeSeal({ grade }: { grade: string }) {
  const t = useTheme();
  const c = grade === 'S' ? t.gold : grade === 'A' ? t.ok : grade === 'D' ? t.inkMute : t.seal;
  return (
    <View accessible accessibilityLabel={`等級 ${grade}`} style={{ width: 86, height: 86, borderRadius: 14, borderWidth: 5, borderColor: c, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-7deg' }] }}>
      <T black size={52} color={c} style={{ lineHeight: 64 }}>{grade}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 12 },
  headerBtn: { width: 78, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  btn: { minHeight: 48, borderRadius: 10, borderWidth: 1, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
});
