import { describe, expect, it } from 'vitest';
import { itemHasOnlyTones, toneDrillItems } from './questions';
import { mkItem } from './testFixtures';

describe('itemHasOnlyTones', () => {
  const zhongguo = mkItem('中国', 'zhong1 guo2', 'zung1 gwok3');
  const de = mkItem('的', 'de5', 'dik1');
  it('requires every character to carry a chosen tone', () => {
    expect(itemHasOnlyTones(zhongguo, 'pinyin', ['1', '2'])).toBe(true);
    expect(itemHasOnlyTones(zhongguo, 'pinyin', ['1'])).toBe(false);
    expect(itemHasOnlyTones(zhongguo, 'jyutping', ['1', '3'])).toBe(true);
    expect(itemHasOnlyTones(zhongguo, 'jyutping', ['1', '2'])).toBe(false);
  });
  it('treats toneless pinyin as neutral tone 5', () => {
    expect(itemHasOnlyTones(mkItem('的', 'de', 'dik1'), 'pinyin', ['5'])).toBe(true);
    expect(itemHasOnlyTones(de, 'pinyin', ['5'])).toBe(true);
  });
  it('rejects empty tone selection', () => {
    expect(itemHasOnlyTones(zhongguo, 'pinyin', [])).toBe(false);
  });
});

describe('toneDrillItems', () => {
  it('only returns items whose every character matches, up to count', () => {
    const items = [
      mkItem('天', 'tian1', 'tin1'),
      mkItem('人', 'ren2', 'jan4'),
      mkItem('中国', 'zhong1 guo2', 'zung1 gwok3'),
      mkItem('天天', 'tian1 tian1', 'tin1 tin1'),
      mkItem('马', 'ma3', 'maa5'),
    ];
    const out = toneDrillItems(items, 'pinyin', ['1'], 1, 10, () => 0.5);
    expect(out.map((i) => i.text).sort()).toEqual(['天', '天天']);
    expect(toneDrillItems(items, 'pinyin', ['1', '2'], 1, 2, () => 0.5)).toHaveLength(2);
  });
});
