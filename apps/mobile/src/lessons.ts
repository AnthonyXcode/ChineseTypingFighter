import { lessonItems, type Item, type Level } from '@ctf/engine';

const LESSON_SIZE = 20;

export function lessonsOf(items: Item[], ch: number, level: Level): Item[][] {
  const out: Item[][] = [];
  for (let i = 0; ; i++) {
    const l = lessonItems(items, ch, i, LESSON_SIZE, level);
    if (!l.length) return out;
    out.push(l);
  }
}

export const lessonKey = (level: Level, ch: number, index: number) => `L${level}-${ch}-${index}`;
