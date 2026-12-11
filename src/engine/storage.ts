// localStorage wrapper. Never throws; falls back to defaults.

import type { LeaderboardEntry, RomanSystem, Settings, SrsState, TestRecord } from '../types/engine';
import type { ParagraphRecord } from './paragraphs';

export const STORAGE_PREFIX = 'ctf:';
const KEYS = {
  settings: STORAGE_PREFIX + 'settings',
  srs: STORAGE_PREFIX + 'srs',
  tests: STORAGE_PREFIX + 'tests',
  leaderboard: STORAGE_PREFIX + 'leaderboard',
  progress: STORAGE_PREFIX + 'progress',
  recent: STORAGE_PREFIX + 'recent',
  focus: STORAGE_PREFIX + 'focusTones',
};

export const DEFAULT_SETTINGS: Settings = {
  system: 'pinyin',
  level: 1,
  hintsEnabled: true,
  script: 'trad',
  soundOn: true,
  ttsOn: true,
  testInstantFeedback: false,
  theme: 'auto',
  showReason: false,
};

export interface Progress {
  unlockedStage: number;
  lessonsDone: string[];
}
export const DEFAULT_PROGRESS: Progress = { unlockedStage: 1, lessonsDone: [] };

const MAX_TESTS = 50;
const MAX_LEADERBOARD = 10;

function read<T>(key: string): T | undefined {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (raw == null) return undefined;
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    /* quota / private mode / unavailable: ignore */
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function loadSettings(): Settings {
  const s = read<unknown>(KEYS.settings);
  return isObject(s) ? { ...DEFAULT_SETTINGS, ...(s as Partial<Settings>) } : { ...DEFAULT_SETTINGS };
}
export function saveSettings(s: Settings): void {
  write(KEYS.settings, s);
}

export function loadSrs(): SrsState {
  const s = read<unknown>(KEYS.srs);
  return isObject(s) ? (s as SrsState) : {};
}
export function saveSrs(s: SrsState): void {
  write(KEYS.srs, s);
}

export function loadTests(): TestRecord[] {
  const t = read<unknown>(KEYS.tests);
  return Array.isArray(t) ? (t as TestRecord[]) : [];
}
export function addTest(r: TestRecord): void {
  write(KEYS.tests, [...loadTests(), r].slice(-MAX_TESTS));
}

export function loadLeaderboard(): LeaderboardEntry[] {
  const l = read<unknown>(KEYS.leaderboard);
  return Array.isArray(l) ? (l as LeaderboardEntry[]) : [];
}
/** Inserts, sorts by score desc (earlier date wins ties), keeps top 10, returns the new board. */
export function addLeaderboard(e: LeaderboardEntry): LeaderboardEntry[] {
  const board = [...loadLeaderboard(), e]
    .sort((a, b) => b.score - a.score || a.date - b.date)
    .slice(0, MAX_LEADERBOARD);
  write(KEYS.leaderboard, board);
  return board;
}

export function loadProgress(): Progress {
  const p = read<unknown>(KEYS.progress);
  if (!isObject(p)) return { ...DEFAULT_PROGRESS, lessonsDone: [] };
  return {
    unlockedStage: typeof p.unlockedStage === 'number' ? p.unlockedStage : DEFAULT_PROGRESS.unlockedStage,
    lessonsDone: Array.isArray(p.lessonsDone) ? (p.lessonsDone as string[]) : [],
  };
}
export function saveProgress(p: Progress): void {
  write(KEYS.progress, p);
}

/** Recently practised item ids (newest last), used to avoid repeating the same questions across rounds. */
const MAX_RECENT = 300;
export function loadRecent(): string[] {
  const r = read<unknown>(KEYS.recent);
  return Array.isArray(r) ? r.filter((x): x is string => typeof x === 'string') : [];
}
export function addRecent(ids: string[]): string[] {
  const set = new Set(ids);
  const next = [...loadRecent().filter((id) => !set.has(id)), ...set].slice(-MAX_RECENT);
  write(KEYS.recent, next);
  return next;
}

/** Chart cards (initials / finals / tones) the learner highlighted for focused review, per system. */
export interface FocusCards {
  initials: string[];
  finals: string[];
  tones: string[];
}
export type FocusState = Record<RomanSystem, FocusCards>;
const EMPTY_FOCUS: FocusCards = { initials: [], finals: [], tones: [] };

function readCards(v: unknown): FocusCards {
  const strs = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []);
  if (Array.isArray(v)) return { ...EMPTY_FOCUS, tones: strs(v) }; // older saves kept tones only
  if (!isObject(v)) return { ...EMPTY_FOCUS };
  return { initials: strs(v.initials), finals: strs(v.finals), tones: strs(v.tones) };
}
export function loadFocus(): FocusState {
  const f = read<unknown>(KEYS.focus);
  return isObject(f) ? { pinyin: readCards(f.pinyin), jyutping: readCards(f.jyutping) } : { pinyin: { ...EMPTY_FOCUS }, jyutping: { ...EMPTY_FOCUS } };
}
export function saveFocus(f: FocusState): void {
  write(KEYS.focus, f);
}

/** Paragraph drill history (last MAX_PARAGRAPH_RECORDS) and recently played passage ids. */
const PARAGRAPH_KEY = STORAGE_PREFIX + 'paragraphs';
const PARAGRAPH_RECENT_KEY = STORAGE_PREFIX + 'paragraphRecent';
const MAX_PARAGRAPH_RECORDS = 30;
const MAX_PARAGRAPH_RECENT = 20;
export function loadParagraphRecords(): ParagraphRecord[] {
  const r = read<unknown>(PARAGRAPH_KEY);
  return Array.isArray(r) ? (r.filter((x) => isObject(x) && typeof x.date === 'number' && typeof x.total === 'number') as ParagraphRecord[]) : [];
}
export function addParagraphRecord(rec: ParagraphRecord): ParagraphRecord[] {
  const next = [...loadParagraphRecords(), rec].slice(-MAX_PARAGRAPH_RECORDS);
  write(PARAGRAPH_KEY, next);
  const recent = [...loadParagraphRecent().filter((id) => id !== rec.id), rec.id].slice(-MAX_PARAGRAPH_RECENT);
  write(PARAGRAPH_RECENT_KEY, recent);
  return next;
}
export function loadParagraphRecent(): string[] {
  const r = read<unknown>(PARAGRAPH_RECENT_KEY);
  return Array.isArray(r) ? r.filter((x): x is string => typeof x === 'string') : [];
}
