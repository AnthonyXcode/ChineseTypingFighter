import { chapterName, setDataLoader } from '@ctf/engine';

/**
 * Word lists bundled with the app, built by pipeline/run_classics.py from public-domain texts.
 * (The web app's lists come from a novel that is still under copyright; never bundle those here.)
 */
const FILES: Record<string, () => unknown> = {
  'chars.json': () => require('../assets/data/chars.json'),
  'words.json': () => require('../assets/data/words.json'),
  'phrases.json': () => require('../assets/data/phrases.json'),
  'extra.json': () => require('../assets/data/extra.json'),
  'paragraphs.json': () => require('../assets/data/paragraphs.json'),
};

setDataLoader(async (file) => {
  const load = FILES[file];
  if (!load) throw new Error(`${file} is not bundled`);
  return load();
});

/** Keep in step with CHAPTER_PAGES in pipeline/scrape_classics.py. */
export const CLASSIC_CHAPTERS: { author: string; title: string }[] = [
  { author: '魯迅', title: '孔乙己' },
  { author: '魯迅', title: '一件小事・兔和貓' },
  { author: '魯迅・朱自清', title: '鴨的喜劇・匆匆' },
  { author: '魯迅', title: '故鄉' },
  { author: '魯迅', title: '社戲' },
  { author: '朱自清', title: '背影・荷塘月色' },
  { author: '魯迅', title: '阿長與山海經' },
  { author: '魯迅', title: '五猖會' },
  { author: '魯迅', title: '從百草園到三味書屋' },
  { author: '魯迅', title: '父親的病' },
  { author: '魯迅', title: '瑣記' },
  { author: '魯迅', title: '藤野先生' },
  { author: '魯迅', title: '范愛農' },
];
export const CHAPTER_COUNT = CLASSIC_CHAPTERS.length;

export function chapterTitle(ch: number): string {
  return CLASSIC_CHAPTERS[ch - 1]?.title ?? chapterName(ch);
}
