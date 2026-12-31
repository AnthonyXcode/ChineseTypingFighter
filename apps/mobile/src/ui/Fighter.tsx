import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { useTheme, type Theme } from '../theme';

export type FighterKind = 'hero' | 'bandit' | 'saber' | 'sword' | 'shadow' | 'boss';
export type FighterAnim = 'idle' | 'attack' | 'hurt' | 'dead' | 'special' | 'win';

function Weapon({ kind, t }: { kind: FighterKind; t: Theme }) {
  const ink = t.ink;
  switch (kind) {
    case 'hero':
    case 'sword':
      return (
        <G>
          <Line x1="86" y1="66" x2="117" y2="30" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
          <Line x1="84" y1="60" x2="93" y2="69" stroke={ink} strokeWidth="3" strokeLinecap="round" />
          {kind === 'hero' && <Path d="M85 68 q-4 8 -1 14" stroke={t.seal} strokeWidth="1.6" fill="none" />}
        </G>
      );
    case 'bandit':
      return <Line x1="88" y1="66" x2="112" y2="26" stroke={ink} strokeWidth="7" strokeLinecap="round" />;
    case 'saber':
      return (
        <G>
          <Path d="M88 64 Q104 42 118 28 Q112 50 94 68 Z" fill={ink} />
          <Line x1="84" y1="62" x2="92" y2="70" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
        </G>
      );
    case 'shadow':
      return <Path d="M88 64 L106 54 L90 68 Z" fill={ink} stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />;
    case 'boss':
      return (
        <G>
          <Line x1="96" y1="12" x2="88" y2="152" stroke={ink} strokeWidth="4" strokeLinecap="round" />
          <Path d="M95 18 Q114 22 116 40 Q106 34 94 36 Z" fill={ink} />
          <Path d="M95 18 Q80 22 80 34 Q88 30 94 32 Z" fill={ink} opacity={0.8} />
        </G>
      );
  }
}

function Headwear({ kind, t }: { kind: FighterKind; t: Theme }) {
  const ink = t.ink;
  switch (kind) {
    case 'hero':
      return (
        <G>
          <Path d="M52 34 Q40 42 26 38 Q38 36 46 30" stroke={t.seal} strokeWidth="2" fill="none" strokeLinecap="round" />
          <Path d="M37 33 L60 17 L83 33 Q60 30 37 33 Z" fill={t.wash} stroke={ink} strokeWidth="2" strokeLinejoin="round" />
        </G>
      );
    case 'bandit':
      return (
        <G>
          <Path d="M50 33 L70 32" stroke={t.rust} strokeWidth="5" strokeLinecap="round" />
          <Path d="M50 33 q-8 2 -12 8 M50 33 q-6 -2 -11 0" stroke={t.rust} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Path d="M53 44 Q60 56 68 44" fill={ink} />
        </G>
      );
    case 'saber':
      return <Circle cx="58" cy="25" r="4.5" fill={ink} />;
    case 'sword':
      return (
        <G>
          <Path d="M56 28 L62 22 L66 28" fill={ink} />
          <Path d="M54 30 Q42 34 34 46" stroke={ink} strokeWidth="1.6" fill="none" />
        </G>
      );
    case 'shadow':
      return (
        <G>
          <Circle cx="60" cy="38" r="11" fill={ink} />
          <Rect x="58" y="35" width="10" height="2.6" rx="1.3" fill={t.paper} />
          <Path d="M50 40 Q40 46 36 58" stroke={ink} strokeWidth="2.4" fill="none" />
        </G>
      );
    case 'boss':
      return (
        <G>
          <Path d="M50 30 L54 20 L60 27 L66 19 L70 30 Z" fill={t.seal} stroke={ink} strokeWidth="1.5" />
          <Path d="M52 44 Q60 62 69 44 Q60 50 52 44 Z" fill={ink} />
        </G>
      );
  }
}

/** [time fraction, x (of width), y (of height), rotation deg, opacity] keyframes; `side` mirrors x and rotation. */
type Key = [number, number, number, number, number];
const MOVES: Record<Exclude<FighterAnim, 'idle'>, { ms: number; hold?: boolean; keys: Key[] }> = {
  attack: { ms: 420, keys: [[0, 0, 0, 0, 1], [0.45, 1.15, 0, 6, 1], [1, 0, 0, 0, 1]] },
  special: { ms: 900, keys: [[0, 0, 0, 0, 1], [0.2, 0, -0.3, -10, 1], [0.5, 1.35, -0.1, 20, 1], [1, 0, 0, 0, 1]] },
  hurt: { ms: 450, keys: [[0, 0, 0, 0, 1], [0.15, -0.08, 0, -5, 0.6], [0.4, 0.05, 0, 3, 1], [1, 0, 0, 0, 1]] },
  dead: { ms: 700, hold: true, keys: [[0, 0, 0, 0, 1], [0.5, -0.2, 0.02, -55, 0.9], [1, -0.3, 0.2, -88, 0.12]] },
  win: { ms: 700, keys: [[0, 0, 0, 0, 1], [0.4, 0, -0.18, 0, 1], [1, 0, 0, 0, 1]] },
};

export function Fighter({ kind, anim, animKey, side, height }: { kind: FighterKind; anim: FighterAnim; animKey: number; side: 'left' | 'right'; height: number }) {
  const t = useTheme();
  const p = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const width = height * 0.75;
  const dir = side === 'left' ? 1 : -1;
  const scale = kind === 'boss' ? 1.12 : 1;
  const robe = { hero: t.robeHero, bandit: t.robeBandit, saber: t.robeSaber, sword: t.robeSword, shadow: t.ink, boss: t.robeBoss }[kind];
  const sash = kind === 'hero' || kind === 'boss' ? t.seal : kind === 'shadow' ? '#444' : t.inkSoft;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [breathe]);

  useEffect(() => {
    p.setValue(0);
    if (anim === 'idle') return;
    const a = Animated.timing(p, { toValue: 1, duration: MOVES[anim].ms, easing: Easing.linear, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [anim, animKey, p]);

  const move = anim === 'idle' ? null : MOVES[anim];
  const track = (i: 1 | 2 | 4, mul: number) =>
    move ? p.interpolate({ inputRange: move.keys.map((k) => k[0]), outputRange: move.keys.map((k) => k[i] * mul) }) : i === 4 ? 1 : 0;
  const rotate = move ? p.interpolate({ inputRange: move.keys.map((k) => k[0]), outputRange: move.keys.map((k) => `${k[3] * dir}deg`) }) : '0deg';

  return (
    <Animated.View
      accessible={false}
      style={{
        width,
        height,
        opacity: track(4, 1),
        transform: [
          { translateX: track(1, dir * width) },
          { translateY: track(2, height) },
          { translateY: breathe.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
          { rotate },
          { scaleX: dir * scale },
          { scaleY: scale },
        ],
        transformOrigin: 'bottom',
      }}
    >
      <Svg viewBox="0 0 120 160" width="100%" height="100%">
        <Ellipse cx="60" cy="153" rx="34" ry="5" fill={t.ink} opacity={0.18} />
        <Path d="M56 112 L44 150 L36 151" stroke={t.ink} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M64 112 L80 150 L88 151" stroke={t.ink} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M52 58 Q38 74 42 92" stroke={t.ink} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <Path d="M50 50 Q45 86 38 120 Q60 124 82 120 Q75 86 70 50 Q60 46 50 50 Z" fill={robe} stroke={t.ink} strokeWidth="2.4" strokeLinejoin="round" />
        <Path d="M60 50 L56 86" stroke={t.ink} strokeWidth="1.2" opacity={0.6} />
        {kind === 'boss' && <Path d="M46 52 l4 -6 l4 6 l4 -6 l4 6 l4 -6 l4 6 l4 -6 l2 6" stroke={t.ink} strokeWidth="2.5" fill="none" />}
        <Path d="M46 82 L74 81 L73 88 L47 89 Z" fill={sash} />
        <Path d="M48 88 q-4 10 -8 14" stroke={sash} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <Weapon kind={kind} t={t} />
        <Path d="M67 57 Q80 64 88 64" stroke={t.ink} strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <Circle cx="88" cy="64" r="3.2" fill={t.ink} />
        {kind !== 'shadow' && <Circle cx="60" cy="38" r="10.5" fill={t.face} stroke={t.ink} strokeWidth="2.4" />}
        {kind !== 'shadow' && <Path d="M64 36 l3 0" stroke={t.ink} strokeWidth="2" strokeLinecap="round" />}
        <Headwear kind={kind} t={t} />
      </Svg>
    </Animated.View>
  );
}

export function Backdrop() {
  const t = useTheme();
  return (
    <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">
        <Circle cx="320" cy="48" r="22" fill={t.seal} opacity={0.75} />
        <Path d="M0 140 L40 92 L70 118 L110 70 L150 112 L190 84 L230 120 L270 78 L320 116 L360 90 L400 120 L400 200 L0 200 Z" fill={t.ink} opacity={0.08} />
        <Path d="M0 160 L50 126 L90 148 L140 118 L200 152 L250 128 L300 150 L350 124 L400 150 L400 200 L0 200 Z" fill={t.ink} opacity={0.13} />
        <Path d="M0 178 Q100 168 200 176 T400 172 L400 200 L0 200 Z" fill={t.ink} opacity={0.22} />
        <G stroke={t.ink} opacity={0.55} fill="none">
          <Path d="M30 176 L34 120" strokeWidth="2.5" />
          <Path d="M18 132 Q34 124 48 132 M14 146 Q34 136 52 146 M22 120 Q34 114 44 120" strokeWidth="3" />
        </G>
      </Svg>
    </View>
  );
}
