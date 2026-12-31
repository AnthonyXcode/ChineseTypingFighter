// App-wide state shared by the web and mobile apps. Each app wraps it in its own zustand store:
//   export const useApp = create<AppState>(createAppState);

import type { Item } from '../types/data';
import type { RomanSystem, Settings, SrsState } from '../types/engine';
import { loadData, loadExtra } from './questions';
import {
  loadFocus,
  loadProgress,
  loadSettings,
  loadSrs,
  saveFocus,
  saveProgress,
  saveSettings,
  saveSrs,
} from './storage';
import type { FocusCards, FocusState, Progress } from './storage';

export interface AppState {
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
  setFocus: (system: RomanSystem, cards: FocusCards) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  init: () => Promise<void>;
  setSrs: (s: SrsState) => void;
  setProgress: (p: Progress) => void;
}

export const createAppState = (set: (patch: Partial<AppState>) => void, get: () => AppState): AppState => ({
  settings: loadSettings(),
  items: [],
  extraItems: [],
  loading: true,
  error: null,
  srs: loadSrs(),
  progress: loadProgress(),
  focus: loadFocus(),
  setFocus: (system, cards) => {
    const focus = { ...get().focus, [system]: cards };
    saveFocus(focus);
    set({ focus });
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
});
