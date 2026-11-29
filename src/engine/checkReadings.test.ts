import { describe, expect, it } from 'vitest';
import { checkReadings } from './romanization';

describe('checkReadings', () => {
  it('accepts exact single syllable with tone', () => {
    expect(checkReadings('ma3', [['ma3']], 'pinyin', 3).perfect).toBe(true);
  });
  it('flags tone error but keeps initial/final', () => {
    const r = checkReadings('ma4', [['ma3']], 'pinyin', 3);
    expect(r.correct).toBe(false);
    expect(r.errorTypes).toEqual(['tone']);
  });
  it('accepts v for ü and diacritics', () => {
    expect(checkReadings('lv4', [['lv4']], 'pinyin', 3).perfect).toBe(true);
    expect(checkReadings('lǜ', [['lv4']], 'pinyin', 3).perfect).toBe(true);
  });
  it('checks jyutping initial errors', () => {
    expect(checkReadings('zau2', [['saam1']], 'jyutping', 3).errorTypes).toContain('initial');
  });
});
