// Paragraph drill: type the reading of every Han char of a 50-100 char passage, one at a time.

import type { Level, Paragraph, ParagraphFile, ParagraphToken } from '../types/data';
import type { HintLevel, Question, RomanSystem, TestRecord } from '../types/engine';
import { baseUrl } from './questions';
import { HINT_PENALTY } from './hints';
import { gradeFor } from './scoring';

let cache: Promise<Paragraph[]> | null = null;

/** Fetch /data/paragraphs.json (cached). Resolves to [] when the file is missing or malformed. */
export function loadParagraphs(): Promise<Paragraph[]> {
  if (!cache) {
    cache = (async () => {
      const res = await fetch(`${baseUrl()}data/paragraphs.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as Partial<ParagraphFile>;
      return Array.isArray(json.paragraphs) ? json.paragraphs : [];
    })().catch(() => {
      cache = null; // allow a retry
      return [];
    });
  }
  return cache;
}

export function isHanToken(t: ParagraphToken): boolean {
  return !!t.py && !!t.jp;
}

/** Indices of the tokens the player has to type (Han chars), in order. */
export function typeableIndices(p: Paragraph): number[] {
  const out: number[] = [];
  p.tokens.forEach((t, i) => {
    if (isHanToken(t)) out.push(i);
  });
  return out;
}

/** Random passage, avoiding recently played ones while any other is left. */
export function pickParagraph(paras: Paragraph[], recentIds: string[] = [], rng: () => number = Math.random): Paragraph | null {
  if (!paras.length) return null;
  const recent = new Set(recentIds);
  const fresh = paras.filter((p) => !recent.has(p.id));
  const pool = fresh.length ? fresh : paras;
  return pool[Math.floor(rng() * pool.length)] ?? pool[0];
}

/** A one-syllable question for a single Han token, so checkAnswer / getHint can be reused. */
export function tokenQuestion(t: ParagraphToken, system: RomanSystem, chapter = 1): Question {
  const pinyin = t.py ?? '';
  const jyutping = t.jp ?? '';
  return {
    item: {
      id: `pg:${t.s}`,
      kind: 'char',
      text: t.s,
      textTrad: t.t,
      syllables: [
        {
          hanzi: t.s,
          hanziTrad: t.t,
          pinyin,
          jyutping,
          polyphonic: !!(t.pyAlt?.length || t.jpAlt?.length),
          pinyinAlt: t.pyAlt,
          jyutpingAlt: t.jpAlt,
        },
      ],
      level: 1,
      freq: 0,
      chapter,
    },
    system,
    answer: system === 'pinyin' ? pinyin : jyutping,
    timeLimitMs: null,
  };
}

/** Hint level reached after dwelling `ms` on a char: one more level every `stepMs` (0 before the first step). */
export function autoHintLevel(ms: number, stepMs: number): HintLevel {
  if (stepMs <= 0 || ms < stepMs) return 0;
  return Math.min(3, Math.floor(ms / stepMs)) as HintLevel;
}

export interface ParagraphCharResult {
  /** token index in the paragraph */
  index: number;
  raw: string;
  correct: boolean;
  hintLevel: HintLevel;
  ms: number;
}

export interface ParagraphSummary {
  total: number;
  correct: number;
  accuracy: number;
  /** 0..1: correct chars, each reduced by the hint penalty it used */
  score: number;
  hintsUsed: number;
  /** Han chars per minute */
  cpm: number;
  grade: TestRecord['grade'];
}

export function summarizeParagraph(results: ParagraphCharResult[], totalMs: number): ParagraphSummary {
  const total = results.length;
  const correct = results.filter((r) => r.correct).length;
  const accuracy = total ? correct / total : 0;
  const points = results.reduce((a, r) => a + (r.correct ? 1 - HINT_PENALTY[r.hintLevel] : 0), 0);
  const score = total ? points / total : 0;
  const minutes = totalMs / 60000;
  return {
    total,
    correct,
    accuracy,
    score,
    hintsUsed: results.filter((r) => r.hintLevel > 0).length,
    cpm: minutes > 0 ? Math.round(total / minutes) : 0,
    grade: gradeFor(score),
  };
}

export interface ParagraphRecord {
  date: number;
  id: string;
  system: RomanSystem;
  level: Level;
  total: number;
  correct: number;
  score: number;
  cpm: number;
  ms: number;
  grade: TestRecord['grade'];
}
