// Renders the App Store screenshots: node compose.mjs <captures dir> <fonts dir> <bezel.png> <out dir>
// All slides share one wide canvas so the ink mountains run across neighbouring screens.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('../../web/package.json', import.meta.url));
const { chromium } = require('@playwright/test');

const [caps, fonts, bezel, out] = process.argv.slice(2).map((p) => resolve(p));
const url = (p) => pathToFileURL(p).href;
const W = 1320, H = 2868;
const RED = '#b83a2b';

// x/y/w place the bezel (1470x3000, screen cutout 1320x2868 at 75,66) inside a slide.
const slides = [
  { bg: 'paper', head: '看漢字<br>打讀音<br><em>出招！</em>', size: 240, sub: '', phones: [{ shot: 'fight', w: 1080, x: 120, y: 1030 }], seal: '打字俠' },
  { bg: 'ink', head: '答對連擊<br><em>必殺一擊</em>', size: 236, sub: '限時對決，愈打愈快', phones: [{ shot: 'fight-special', w: 1130, x: 95, y: 860 }],
    extra: `<div class="tag" style="left:560px;top:2390px;width:800px;font-size:200px;transform:rotate(-7deg)">5 連擊！</div>` },
  { bg: 'paper', head: '錯在哪裡<br><em>一看就明</em>', size: 236, sub: '聲母、韻母、聲調逐項拆解', phones: [{ shot: 'reason', w: 1130, x: 95, y: 860 }] },
  { bg: 'red', head: '讀名家散文<br><em>逐字打音</em>', size: 214, sub: '魯迅、朱自清選段', phones: [{ shot: 'paragraph', w: 1130, x: 95, y: 800 }] },
  { bg: 'paper', flip: true, head: '哪個音不熟<br><em>就練哪個</em>', size: 214, sub: '普通話拼音・粵語粵拼', phones: [{ shot: 'charts', w: 1130, x: 95, y: -250 }] },
  { bg: 'paper', head: '每次測試<br><em>看見進步</em>', size: 236, sub: '成績、準確率、錯誤分析', phones: [{ shot: 'result', w: 1130, x: 95, y: 860 }] },
  { bg: 'ink', head: '墨夜練功<br><em>離線也行</em>', size: 236, sub: '無需註冊・無廣告・不收集資料', phones: [{ shot: 'home-dark', w: 1130, x: 95, y: 860 }] },
];
const BG = { paper: ['#f4ecd8', '#1d1a17', RED, '#5d5548', '#3b3226'], ink: ['#1b1813', '#f4ecd8', '#ff8a70', '#c9bda4', '#e9dec4'], red: ['#9c2e21', '#fbf3e4', '#ffd58a', '#f6dccb', '#2a0905'] };

const phone = (p) => {
  const k = p.w / 1470;
  return `<div class="phone" style="left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${3000 * k}px">
    <img class="cap" src="${url(`${caps}/${p.shot}.png`)}" style="left:${75 * k}px;top:${66 * k}px;width:${W * k}px;height:${H * k}px;border-radius:${190 * k}px">
    <img class="bez" src="${url(bezel)}"></div>`;
};
// One mountain range across the whole deck, drawn per slide in that slide's tint.
const T = W * slides.length;
const ridge = (base, amp, step, seed) => {
  let d = `M0 ${H}`;
  for (let x = 0, i = 0; x <= T + step; x += step, i++) d += ` L${x} ${Math.round(base - amp * (i % 2 ? 0.55 + 0.45 * Math.sin(i * seed) : 0.08 + 0.12 * Math.cos(i * seed)))}`;
  return `${d} L${T + step} ${H}Z`;
};
const RIDGES = [[ridge(1700, 620, 390, 1.7), 0.09], [ridge(2150, 560, 310, 2.3), 0.12], [ridge(2620, 420, 450, 0.9), 0.16]];
const mountains = (i, color) => `<svg class="ink" width="${W}" height="${H}" viewBox="${i * W} 0 ${W} ${H}" style="left:${i * W}px;top:0">${RIDGES.map(([d, o]) => `<path d="${d}" fill="${color}" opacity="${o}"/>`).join('')}</svg>`;

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:S;font-weight:900;src:url(${url(fonts)}/900Black/NotoSerifTC_900Black.ttf)}
@font-face{font-family:S;font-weight:600;src:url(${url(fonts)}/600SemiBold/NotoSerifTC_600SemiBold.ttf)}
*{margin:0;box-sizing:border-box}body{width:${W * slides.length}px;height:${H}px;position:relative;overflow:hidden;font-family:S}
.bg{position:absolute;top:0;width:${W}px;height:${H}px}
.grain{position:absolute;inset:0;opacity:.16;mix-blend-mode:multiply;filter:url(#paper)}
.ink{position:absolute}
.slide{position:absolute;top:0;width:${W}px;height:${H}px;overflow:hidden}
h1{position:absolute;left:0;right:0;top:150px;text-align:center;font-weight:900;line-height:1.13;letter-spacing:.01em}
em{font-style:normal}
p{position:absolute;left:0;right:0;text-align:center;font-weight:600;font-size:62px;letter-spacing:.04em}
.phone{position:absolute;filter:drop-shadow(0 46px 60px rgba(20,12,4,.42))}.cap,.bez{position:absolute}.bez{inset:0;width:100%;height:100%}
.tag{position:absolute;background:${RED};color:#fbf3e4;font-weight:900;text-align:center;line-height:1;padding:44px 0 56px;border-radius:34px;box-shadow:0 34px 60px rgba(10,5,0,.45)}
.seal{position:absolute;right:92px;top:176px;width:132px;padding:20px 0;background:${RED};color:#fbf3e4;font-weight:900;font-size:80px;line-height:1.1;text-align:center;border-radius:14px;filter:url(#rough)}
</style>
<svg width="0" height="0" style="position:absolute"><defs>
<filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .28  0 0 0 0 .18  0 0 0 .9 -.2"/></filter>
<filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter></defs></svg>
${slides.map((s, i) => `<div class="bg" style="left:${i * W}px;background:${BG[s.bg][0]}"></div>${mountains(i, BG[s.bg][4])}`).join('')}
<div class="grain"></div>
${slides.map((s, i) => {
  const [, fg, em, sub] = BG[s.bg];
  const lines = s.head.split('<br>').length;
  const top = s.flip ? 2130 : 150;
  return `<div class="slide" style="left:${i * W}px;color:${fg}"><style>#s${i} em{color:${em}}</style>
  <h1 id="s${i}" style="top:${top}px;font-size:${s.size}px">${s.head}</h1>
  ${s.sub ? `<p style="top:${top + lines * s.size * 1.13 + 36}px;color:${sub}">${s.sub}</p>` : ''}
  ${s.seal ? `<div class="seal">${[...s.seal].join('<br>')}</div>` : ''}
  ${s.phones.map(phone).join('')}${s.extra ?? ''}</div>`;
}).join('')}`;

mkdirSync(out, { recursive: true });
const { writeFileSync, unlinkSync } = await import('node:fs');
const tmp = `${out}/.deck.html`;
writeFileSync(tmp, html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W * slides.length, height: H } });
await page.goto(url(tmp));
await page.evaluate(async () => {
  await document.fonts.ready;
  const bad = [...document.images].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.src);
  if (bad.length) throw new Error(`missing images: ${bad}`);
});
for (let i = 0; i < slides.length; i++) {
  // JPEG has no alpha channel, which App Store Connect rejects.
  await page.screenshot({ path: `${out}/${String(i + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 94, clip: { x: i * W, y: 0, width: W, height: H } });
}
await browser.close();
unlinkSync(tmp);
