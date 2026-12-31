// Public engine API. UI imports only from here.

export {
  normalizeInput,
  checkAnswer,
  toDiacritic,
  splitSyllable,
  toneOf,
  chartParts,
  canonicalSyllable,
  acceptedReadings,
} from './romanization';
export { createAppState } from './appState';
export type { AppState } from './appState';
export { getHint, HINT_PENALTY } from './hints';
export { explainAnswer } from './explain';
export {
  loadData,
  loadExtra,
  buildQuestions,
  lessonItems,
  itemLevel,
  timeLimitFor,
  makeQuestion,
  resetDataCache,
  itemMatchesFocus,
  itemTouchesFocus,
  focusDrillItems,
  focusIsEmpty,
} from './questions';
export { LEVEL_MULTIPLIER, scoreAnswer, gradeFor, analyzeTest, comboMultiplierFor } from './scoring';
export { reviewCard, dueIds, BOX_INTERVAL_DAYS, DAY_MS } from './srs';
export {
  DEFAULT_SETTINGS,
  DEFAULT_PROGRESS,
  loadSettings,
  saveSettings,
  loadSrs,
  saveSrs,
  loadTests,
  addTest,
  loadLeaderboard,
  addLeaderboard,
  loadProgress,
  saveProgress,
  loadRecent,
  addRecent,
  loadFocus,
  saveFocus,
  loadParagraphRecords,
  addParagraphRecord,
  loadParagraphRecent,
} from './storage';
export type { Progress, FocusCards, FocusState } from './storage';
export type { FocusSelection, FocusDrill } from './questions';
export {
  loadParagraphs,
  isHanToken,
  typeableIndices,
  pickParagraph,
  tokenQuestion,
  autoHintLevel,
  summarizeParagraph,
} from './paragraphs';
export type { ParagraphCharResult, ParagraphSummary, ParagraphRecord } from './paragraphs';
export {
  PINYIN_SYLLABLES,
  JYUTPING_SYLLABLES,
  PINYIN_INITIALS,
  JYUTPING_INITIALS,
  JYUTPING_FINALS,
  isLegalSyllable,
} from './syllables';
export * from './labels';
export * from './chartTables';
export { fetchFrom, setDataLoader } from './dataSource';
export type * from '../types/engine';
export type * from '../types/data';
