import { useColorScheme } from 'react-native';
import type { RomanSystem } from '@ctf/engine';
import { useApp } from './store';

// Same ink-and-paper palette as apps/web/src/index.css.
const light = {
  dark: false,
  paper: '#f4ecd8',
  paper2: '#fbf6ea',
  paper3: '#e9dec4',
  ink: '#1d1a17',
  inkSoft: '#4a443c',
  inkMute: '#6f6658',
  line: 'rgba(29,26,23,0.18)',
  seal: '#b83a2b',
  sealDark: '#8e2a1f',
  sealInk: '#fbf3e4',
  gold: '#96691a',
  ok: '#2f7d4f',
  bad: '#b83a2b',
  wash: '#cfc4ab',
  rust: '#8a4a2a',
  robeHero: '#e7dfcd',
  robeBandit: '#b59b78',
  robeSaber: '#8f9a8c',
  robeSword: '#c9d2d6',
  robeBoss: '#5b4b46',
  face: '#f1e6cf',
  key: '#fffaf0',
  tones: { 1: '#d3382a', 2: '#c76606', 3: '#2c8a3e', 4: '#2560c8', 5: '#777777', 6: '#8a3fb8' } as Record<string, string>,
  jp5: '#1b8d8a',
};
export type Theme = typeof light;

const dark: Theme = {
  ...light,
  dark: true,
  paper: '#17150f',
  paper2: '#211e17',
  paper3: '#2c281f',
  ink: '#ece3cf',
  inkSoft: '#c2b79f',
  inkMute: '#9d927d',
  line: 'rgba(236,227,207,0.16)',
  seal: '#d65a44',
  sealDark: '#b0412f',
  sealInk: '#1a1510',
  gold: '#d3a24c',
  ok: '#5cc26f',
  bad: '#ff7a66',
  wash: '#3c362b',
  robeHero: '#3a352b',
  robeBandit: '#5c4b35',
  robeSaber: '#44503f',
  robeSword: '#4a5459',
  robeBoss: '#2b2220',
  key: '#332e24',
  tones: { 1: '#ff6b5b', 2: '#ffa14a', 3: '#5cc26f', 4: '#6c9cff', 5: '#a8a8a8', 6: '#c288f0' },
  jp5: '#4fc9c4',
};

export function useTheme(): Theme {
  const pref = useApp((s) => s.settings.theme);
  const system = useColorScheme();
  return (pref === 'auto' ? system === 'dark' : pref === 'dark') ? dark : light;
}

export function toneColor(t: Theme, system: RomanSystem, tone: string): string {
  if (system === 'jyutping' && tone === '5') return t.jp5;
  return t.tones[tone] ?? t.ink;
}

export const F = { body: 'CTFSerif', black: 'CTFSerifBlack', blackSC: 'CTFSerifBlackSC', mono: 'Menlo' };
