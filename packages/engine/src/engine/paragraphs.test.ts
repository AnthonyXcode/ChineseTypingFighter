import { describe, expect, it } from 'vitest';
import type { Paragraph } from '../types/data';
import { checkAnswer } from './romanization';
import { getHint } from './hints';
import { autoHintLevel, pickParagraph, summarizeParagraph, tokenQuestion, typeableIndices } from './paragraphs';

const para: Paragraph = {
  id: 'g-0001',
  chapter: 2,
  tokens: [
    { s: '一', t: '一', py: 'yi1', jp: 'jat1', pyAlt: ['yi2', 'yi4'] },
    { s: '个', t: '個', py: 'ge4', jp: 'go3' },
    { s: '，', t: '，' },
    { s: '“', t: '「' },
    { s: '说', t: '說', py: 'shuo1', jp: 'syut3' },
  ],
};

describe('paragraph drill', () => {
  it('lists only Han tokens as typeable', () => {
    expect(typeableIndices(para)).toEqual([0, 1, 4]);
  });

  it('builds a one-syllable question per token and checks it', () => {
    const q = tokenQuestion(para.tokens[4], 'pinyin');
    expect(q.answer).toBe('shuo1');
    expect(checkAnswer('shuo1', q, 2).correct).toBe(true);
    expect(checkAnswer('suo1', q, 2).correct).toBe(false);
    expect(checkAnswer('shuo3', q, 1).correct).toBe(true); // level 1 tolerates tones
    expect(checkAnswer('shuo3', q, 2).correct).toBe(false);
    const jq = tokenQuestion(para.tokens[1], 'jyutping');
    expect(checkAnswer('go3', jq, 3).correct).toBe(true);
  });

  it('accepts tone sandhi alternatives', () => {
    const q = tokenQuestion(para.tokens[0], 'pinyin');
    expect(checkAnswer('yi2', q, 3).correct).toBe(true);
    expect(checkAnswer('yi3', q, 3).correct).toBe(false);
  });

  it('hints work on token questions', () => {
    const q = tokenQuestion(para.tokens[4], 'pinyin');
    expect(getHint(q, 1).text).toBe('sh_');
    expect(getHint(q, 2).text).toBe('shuo');
  });

  it('raises the auto hint one level per step, capped at 3', () => {
    expect(autoHintLevel(0, 3000)).toBe(0);
    expect(autoHintLevel(2999, 3000)).toBe(0);
    expect(autoHintLevel(3000, 3000)).toBe(1);
    expect(autoHintLevel(6500, 3000)).toBe(2);
    expect(autoHintLevel(60000, 3000)).toBe(3);
    expect(autoHintLevel(60000, 0)).toBe(0); // hints off
  });

  it('picks a passage not played recently when possible', () => {
    const b = { ...para, id: 'g-0002' };
    expect(pickParagraph([para, b], ['g-0001'], () => 0)?.id).toBe('g-0002');
    expect(pickParagraph([para], ['g-0001'], () => 0)?.id).toBe('g-0001');
    expect(pickParagraph([], [])).toBeNull();
  });

  it('summarizes accuracy, hint-adjusted score and speed', () => {
    const s = summarizeParagraph(
      [
        { index: 0, raw: 'yi1', correct: true, hintLevel: 0, ms: 1000 },
        { index: 1, raw: 'ge4', correct: true, hintLevel: 3, ms: 9000 },
        { index: 4, raw: 'suo1', correct: false, hintLevel: 1, ms: 2000 },
      ],
      30000,
    );
    expect(s.total).toBe(3);
    expect(s.correct).toBe(2);
    expect(s.accuracy).toBeCloseTo(2 / 3);
    expect(s.score).toBeCloseTo((1 + 0.4) / 3);
    expect(s.hintsUsed).toBe(2);
    expect(s.cpm).toBe(6);
    expect(s.grade).toBe('D');
  });
});
