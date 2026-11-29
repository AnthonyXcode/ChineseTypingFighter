import { describe, expect, it } from 'vitest';
import { focusDrillItems, itemMatchesFocus, type FocusSelection } from './questions';
import { chartParts } from './romanization';
import { mkItem } from './testFixtures';

const sel = (f: Partial<FocusSelection>): FocusSelection => ({ initials: [], finals: [], tones: [], ...f });

describe('chartParts', () => {
  it('maps pinyin y/w spellings and j/q/x+u to chart finals', () => {
    expect(chartParts('you3', 'pinyin')).toEqual({ initial: 'y', final: 'iu', tone: '3' });
    expect(chartParts('wei4', 'pinyin').final).toBe('ui');
    expect(chartParts('yu2', 'pinyin').final).toBe('v');
    expect(chartParts('yue4', 'pinyin').final).toBe('ve');
    expect(chartParts('ju4', 'pinyin').final).toBe('v');
    expect(chartParts('xue2', 'pinyin').final).toBe('ve');
    expect(chartParts('lv4', 'pinyin').final).toBe('v');
    expect(chartParts('zhong1', 'pinyin')).toEqual({ initial: 'zh', final: 'ong', tone: '1' });
    expect(chartParts('de', 'pinyin').tone).toBe('5');
  });
  it('keeps jyutping parts as spelled', () => {
    expect(chartParts('gwok3', 'jyutping')).toEqual({ initial: 'gw', final: 'ok', tone: '3' });
    expect(chartParts('jyu5', 'jyutping')).toEqual({ initial: 'j', final: 'yu', tone: '5' });
  });
});

describe('itemMatchesFocus', () => {
  const zhongguo = mkItem('中国', 'zhong1 guo2', 'zung1 gwok3');
  it('requires every character to fit each selected category', () => {
    expect(itemMatchesFocus(zhongguo, 'pinyin', sel({ tones: ['1', '2'] }))).toBe(true);
    expect(itemMatchesFocus(zhongguo, 'pinyin', sel({ tones: ['1'] }))).toBe(false);
    expect(itemMatchesFocus(zhongguo, 'pinyin', sel({ initials: ['zh', 'g'] }))).toBe(true);
    expect(itemMatchesFocus(zhongguo, 'pinyin', sel({ initials: ['zh'] }))).toBe(false);
    expect(itemMatchesFocus(zhongguo, 'pinyin', sel({ finals: ['ong', 'uo'], tones: ['1', '2'] }))).toBe(true);
    expect(itemMatchesFocus(zhongguo, 'pinyin', sel({ finals: ['ong', 'uo'], tones: ['1'] }))).toBe(false);
    expect(itemMatchesFocus(zhongguo, 'jyutping', sel({ initials: ['z', 'gw'], tones: ['1', '3'] }))).toBe(true);
  });
  it('rejects an empty selection', () => {
    expect(itemMatchesFocus(zhongguo, 'pinyin', sel({}))).toBe(false);
  });
});

describe('focusDrillItems', () => {
  it('only returns matching items, up to count', () => {
    const items = [
      mkItem('天', 'tian1', 'tin1'),
      mkItem('人', 'ren2', 'jan4'),
      mkItem('中国', 'zhong1 guo2', 'zung1 gwok3'),
      mkItem('天天', 'tian1 tian1', 'tin1 tin1'),
      mkItem('马', 'ma3', 'maa5'),
    ];
    const out = focusDrillItems(items, 'pinyin', sel({ tones: ['2'] }), 1, 10, () => 0.5);
    // strict first (人), then top-up with items containing a tone-2 char (中国)
    expect(out.strict).toBe(1);
    expect(out.items.map((i) => i.text)).toEqual(['人', '中国']);
    expect(focusDrillItems(items, 'pinyin', sel({ tones: ['1', '2'] }), 1, 2, () => 0.5)).toEqual(
      expect.objectContaining({ strict: 2 }),
    );
  });
  it('includes rare single chars that fully match (粵 oe only appears in rare 鋸)', () => {
    const items = [mkItem('鋸', 'ju4', 'goe3', { level: 3 }), mkItem('鋸齒', 'ju4 chi3', 'goe3 ci2'), mkItem('天', 'tian1', 'tin1')];
    const out = focusDrillItems(items, 'jyutping', sel({ finals: ['oe'] }), 1, 20, () => 0.5);
    expect(out.strict).toBe(1);
    expect(out.items.map((i) => i.text)).toEqual(['鋸', '鋸齒']);
  });
  it('returns nothing when no character anywhere matches', () => {
    expect(focusDrillItems(items0(), 'pinyin', sel({ finals: ['iong'] }), 1, 20).items).toEqual([]);
  });
});

function items0() {
  return [mkItem('天', 'tian1', 'tin1')];
}
