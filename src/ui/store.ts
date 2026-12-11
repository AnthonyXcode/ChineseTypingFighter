import { create } from 'zustand';
import type { Item } from '../types/data';
import type { RomanSystem, Settings, SrsState } from '../types/engine';
import type { FocusCards, FocusState } from '../engine';
import {
  loadData,
  loadExtra,
  loadFocus,
  loadProgress,
  loadSettings,
  loadSrs,
  saveFocus,
  saveProgress,
  saveSettings,
  saveSrs,
} from '../engine';

export type Screen =
  | 'home'
  | 'settings'
  | 'learn'
  | 'review'
  | 'test'
  | 'challenge'
  | 'leaderboard'
  | 'charts'
  | 'focusDrill'
  | 'paragraph';

export interface Progress {
  unlockedStage: number;
  lessonsDone: string[];
}

interface AppState {
  screen: Screen;
  settings: Settings;
  items: Item[];
  /** supplementary words used only by the charts focus drill (and 複習 of those words) */
  extraItems: Item[];
  loading: boolean;
  error: string | null;
  srs: SrsState;
  progress: Progress;
  /** chart cards (initials / finals / tones) highlighted for focused review, per system */
  focus: FocusState;
  /** system whose highlighted cards the focus drill practises */
  focusDrillSystem: RomanSystem;
  setFocus: (system: RomanSystem, cards: FocusCards) => void;
  startFocusDrill: (system: RomanSystem) => void;
  go: (s: Screen) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  init: () => Promise<void>;
  setSrs: (s: SrsState) => void;
  setProgress: (p: Progress) => void;
}

export const useApp = create<AppState>((set, get) => ({
  screen: 'home',
  settings: loadSettings(),
  items: [],
  extraItems: [],
  loading: true,
  error: null,
  srs: loadSrs(),
  progress: loadProgress(),
  focus: loadFocus(),
  focusDrillSystem: 'pinyin',
  setFocus: (system, cards) => {
    const focus = { ...get().focus, [system]: cards };
    saveFocus(focus);
    set({ focus });
  },
  startFocusDrill: (system) => {
    set({ focusDrillSystem: system });
    get().go('focusDrill');
  },
  go: (screen) => {
    set({ screen });
    window.scrollTo?.(0, 0);
  },
  updateSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    saveSettings(settings);
    set({ settings });
  },
  init: async () => {
    set({ loading: true, error: null });
    try {
      const items = await loadData();
      if (!items.length) throw new Error('沒有字詞資料');
      set({ items, loading: false });
      void loadExtra().then((extraItems) => set({ extraItems }));
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : String(e) });
    }
  },
  setSrs: (srs) => {
    saveSrs(srs);
    set({ srs });
  },
  setProgress: (progress) => {
    saveProgress(progress);
    set({ progress });
  },
}));
