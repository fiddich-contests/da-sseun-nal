// 링크를 메신저로 받았을 때 보이는 공유 그림(1200×630)을 만든다. 첫 화면과 속도 네 쪽에 한 장씩.
// 사진이 그 속도로 3초 동안 받은 만큼만 차 있는 장면을 실제 줄 위치(data/media.json)로 그린다.
// 실행: node tools/og.mjs   (Chrome, puppeteer-core 필요. 사진이나 영상을 바꿨을 때만 다시 돌린다)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { photoRows } from '../src/sim.js';
import { SPEED_INFO } from '../lib/facts.mjs';

const require = createRequire(import.meta.url);
const puppeteer = require(process.env.PUPPETEER_CORE || '../../video/hf-cli/node_modules/puppeteer-core');
const site = fileURLToPath(new URL('../site/', import.meta.url));
const M = JSON.parse(readFileSync(new URL('../data/media.json', import.meta.url)));
const total = M.photos.reduce((a, p) => a + p.bytes, 0);
const SPEEDS = [0.4, 1, 3, 5], AT = 3; // 3초 시점

function html(speed) {
  const rows = photoRows(M.photos, AT * speed * 125000), all = total / (speed * 125000);
  const done = all <= AT;
  const tiles = M.photos.map((p, i) => `<img src="media/${p.file}" style="clip-path:inset(0 0 ${(1 - rows[i]) * 100}% 0)">`).join('');
  const straws = SPEEDS.map(v => `<div class="${v === speed ? 'on' : ''}"><i style="width:${Math.sqrt(v) * 14}px"></i>${SPEED_INFO[v].label}</div>`).join('');
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#fff;color:#14181c;font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;display:flex;align-items:center;gap:64px;padding:0 72px;letter-spacing:-.03em}
.stage{position:relative;flex:none;width:400px;height:500px;background:#e4f1f9;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,1fr);gap:2px;overflow:hidden}
.stage img{width:100%;height:100%;min-height:0;object-fit:cover}
.clock{position:absolute;left:0;bottom:0;background:#fff;padding:4px 16px 0 0;font-size:84px;line-height:1.05;font-weight:800;letter-spacing:-.04em}
.clock small{font-size:32px}
.brand{font-size:28px;font-weight:800}
h1{margin:18px 0 20px;font-size:66px;line-height:1.22;font-weight:800;letter-spacing:-.045em}
p{font-size:31px;line-height:1.45;color:#56616b}
p b{color:#14181c}
.straws{display:flex;gap:44px;margin-top:40px;font-size:24px;color:#56616b}
.straws div{display:flex;flex-direction:column;align-items:center;gap:8px}
.straws i{display:block;height:44px;border:3px solid #14181c;border-top:0;border-bottom:0}
.straws .on{color:#0a72b0;font-weight:800}
.straws .on i{background:#0a72b0;border-color:#0a72b0}
</style>
<div class="stage">${tiles}<div class="clock">${(done ? all : AT).toFixed(1)}<small>초</small></div></div>
<div>
<div class="brand">다 쓴 날</div>
<h1>사진이 다 뜰 때까지<br>참을 수 있나요?</h1>
<p>알뜰폰 요금제의 <b>‘다 쓰면 ${SPEED_INFO[speed].label}’</b>,<br>사기 전에 직접 기다려 보세요.</p>
<div class="straws">${straws}</div>
</div>`;
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const tmp = site + '_og.html';
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  for (const [speed, out] of [[1, 'og.png'], ...SPEEDS.map(v => [v, `speed/${SPEED_INFO[v].slug}/og.png`])]) {
    writeFileSync(tmp, html(speed)); // 사진을 상대 주소로 읽도록 site 안에 잠깐 둔다
    await page.goto('file://' + tmp, { waitUntil: 'load' });
    await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
    mkdirSync(new URL('.', new URL(out, new URL('../site/', import.meta.url))), { recursive: true });
    await page.screenshot({ path: site + out });
    console.log(out);
  }
} finally { await browser.close(); rmSync(tmp, { force: true }); }
