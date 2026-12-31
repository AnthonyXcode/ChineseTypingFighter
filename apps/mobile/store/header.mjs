// Renders the App Store header / search-results asset (5244x2950, Apple's universal size):
//   node header.mjs <fonts dir> <out.png>
// The message stays inside Apple's art safe area (x 1921-3323, y 660-1622); the rest is scenery that may be cropped.
import { createRequire } from 'node:module';
import { writeFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const web = fileURLToPath(new URL('../../web/', import.meta.url));
const require = createRequire(`${web}package.json`);
const { chromium } = require('@playwright/test');
const viteRequire = createRequire(require.resolve('vite'));
const { build } = viteRequire('esbuild');
const [fonts, out] = process.argv.slice(2).map((p) => resolve(p));

// the web app's own fighter artwork, server-rendered to SVG
const bundle = `${web}.fighter-tmp.cjs`;
await build({
  stdin: { contents: `import {renderToStaticMarkup as r} from 'react-dom/server';import {createElement as e} from 'react';import {Fighter} from './src/ui/components/Fighter';export const svg=(kind,side)=>r(e(Fighter,{kind,side,anim:'idle',label:kind}));`, resolveDir: web, loader: 'js' },
  bundle: true, platform: 'node', format: 'cjs', outfile: bundle, jsx: 'automatic', logLevel: 'error',
});
const { svg } = require(bundle);
unlinkSync(bundle);

const W = 5244, H = 2950, GROUND = 1650;
const fighter = (kind, side, cx, h, o = 1) => {
  const uid = `${kind}${cx}`;
  const art = svg(kind, side).replace(/ink-[\w«»_-]+/g, `ink-${uid}`);
  return `<div class="f" style="left:${cx - h * 0.375}px;top:${GROUND - h * 0.955}px;width:${h * 0.75}px;height:${h}px;opacity:${o}">${art}</div>`;
};
const ridge = (base, amp, step, k) => {
  let d = `M0 ${H}`;
  for (let x = 0, i = 0; x <= W + step; x += step, i++) d += ` L${x} ${Math.round(base - amp * (i % 2 ? 0.6 + 0.4 * Math.sin(i * k) : 0.12 * Math.cos(i * k)))}`;
  return `${d} L${W} ${H}Z`;
};
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:S;font-weight:900;src:url(${pathToFileURL(fonts).href}/900Black/NotoSerifTC_900Black.ttf)}
:root{--ink:#1d1a17;--ink-soft:#4a443c;--paper:#f4ecd8;--seal:#b83a2b;--wash:#cfc4ab;--rust:#8a4a2a;--face:#f1e6cf;--robe-hero:#e7dfcd;--robe-bandit:#b59b78;--robe-saber:#8f9a8c;--robe-sword:#c9d2d6;--robe-boss:#5b4b46}
*{margin:0;box-sizing:border-box}body{width:${W}px;height:${H}px;background:#f4ecd8;position:relative;overflow:hidden;font-family:S;font-weight:900}
.bg,.f{position:absolute}.f div{width:100%;height:100%}
h1{position:absolute;left:1921px;width:1402px;top:640px;text-align:center;font-size:318px;line-height:1.1;letter-spacing:.02em;color:#1d1a17}h1 em{font-style:normal;color:#b83a2b}
</style>
<svg class="bg" width="${W}" height="${H}"><circle cx="2622" cy="1190" r="560" fill="#b83a2b" opacity=".13"/>
<path d="${ridge(1500, 760, 520, 1.7)}" fill="#3b3226" opacity=".1"/><path d="${ridge(1640, 520, 380, 2.3)}" fill="#3b3226" opacity=".13"/>
<path d="M0 1610 Q1300 1560 2622 1600 T5244 1590 V${H} H0Z" fill="#b7ab93"/><path d="M0 1880 Q1500 1790 3000 1890 T5244 1850 V${H} H0Z" fill="#a3967e"/><path d="M0 2350 Q1700 2230 3300 2360 T5244 2300 V${H} H0Z" fill="#8f836d"/>
<text x="1010" y="1330" text-anchor="middle" font-family="S" font-weight="900" font-size="1250" fill="#b83a2b" opacity=".1">俠</text></svg>
${fighter('bandit', 'right', 4420, 560, 0.9)}${fighter('sword', 'right', 3860, 600)}${fighter('saber', 'right', 4900, 520, 0.8)}
${fighter('hero', 'left', 2215, 640)}${fighter('boss', 'right', 3020, 560)}
<h1>一字<em>一招</em></h1>`;
const tmp = `${out}.html`;
writeFileSync(tmp, html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto(pathToFileURL(tmp).href);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: out });
await browser.close();
unlinkSync(tmp);
