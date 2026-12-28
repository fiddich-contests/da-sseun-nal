// 링크를 메신저로 받았을 때 보이는 공유 그림(1200×630)을 만든다. 첫 화면과 속도 네 쪽, 구성 열 쪽, 며칠에 다 쓰는지 쪽에 한 장씩.
// 첫 화면과 속도 쪽은 사진이 그 속도로 3초 동안 받은 만큼만 차 있는 장면을 실제 줄 위치(data/media.json)로 그린다.
// 실행: node media/og.mjs   (Chrome, puppeteer-core 필요. 사진, 구성 목록, 통계 값을 바꿨을 때만 다시 돌린다)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { photoRows, planParts, runOut } from '../src/sim.js';
import { SPEED_INFO, PLAN_KEYS, planLabel, planSlug, USAGE, usageGb } from '../lib/facts.mjs';

const require = createRequire(import.meta.url);
const puppeteer = require(process.env.PUPPETEER_CORE || '../../video/hf-cli/node_modules/puppeteer-core');
const dir = fileURLToPath(new URL('./', import.meta.url)); // 이 폴더(media/)
const M = JSON.parse(readFileSync(new URL('../data/media.json', import.meta.url)));
const total = M.photos.reduce((a, p) => a + p.bytes, 0);
const SPEEDS = [0.4, 1, 3, 5], AT = 3; // 3초 시점

function html(speed) {
  const rows = photoRows(M.photos, AT * speed * 125000), all = total / (speed * 125000);
  const done = all <= AT;
  const tiles = M.photos.map((p, i) => `<img src="${p.file}" style="clip-path:inset(0 0 ${(1 - rows[i]) * 100}% 0)">`).join('');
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

// 달력 그림: 구성마다 한 장(plan/<구성>/), 그리고 며칠에 다 쓰는지 쪽(days/)에 한 장.
// 통계의 휴대폰 평균(USAGE)을 31일인 달에 날마다 같은 양으로 쓴다고 계산한다. 요일은 그리지 않아 달이 바뀌어도 그대로 쓴다.
function calHtml(plan, days) {
  const use = usageGb(USAGE.mb[0][1]), p = planParts(plan.key), r = runOut(p, use, 31), sp = SPEED_INFO[p.speed].label;
  const cells = r.fill.map((f, i) => `<span class="${f < 1 - 1e-9 ? 's' : ''}${i + 1 === r.out ? ' out' : ''}" style="--f:${Math.round(f * 100)}%">${i + 1}</span>`).join('');
  const h1 = days ? '내 사용량이면<br>며칠에 다 쓸까요?' : !r.out ? '평균만큼 쓰면<br>다 쓰지 않습니다' : p.daily ? `기본 ${p.base}GB는<br>${r.out}일에 다 씁니다` : `평균만큼 쓰면<br>${r.out}일에 다 씁니다`;
  const text = days ? `AI 답은 ‘사용량에 맞춰 고르라’고 합니다.<br>그 양으로 <b>다 쓰는 날</b>을 달력에 그렸습니다.`
    : `<b>${plan.label}</b><br>한 달 ${use}GB를 쓸 때. ${!r.out ? `${sp}로 느려지는 날이 없습니다.` : p.daily ? (r.slowDays ? `${r.slowDays}일은 매일 ${p.daily}GB 뒤 ${sp}.` : `그 뒤는 매일 ${p.daily}GB 안에서 씁니다.`) : `남은 ${31 - r.out}일은 ${sp}.`}`;
  return `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#fff;color:#14181c;font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;display:flex;align-items:center;gap:64px;padding:0 72px;letter-spacing:-.03em}
.cal{flex:none;width:440px;display:grid;grid-template-columns:repeat(7,1fr);gap:4px}
.cal span{position:relative;aspect-ratio:6/5;padding:2px 6px;font-size:19px;border:1.5px solid #dde3e8;background:linear-gradient(to top,#e4f1f9 var(--f),#fff var(--f));font-variant-numeric:tabular-nums}
.cal .s{color:#56616b}
.cal .s::after{content:"";position:absolute;left:50%;bottom:0;width:${Math.sqrt(p.speed) * 12}px;height:46%;transform:translateX(-50%);background:#0a72b0}
.cal .out{border:4px solid #14181c;padding:0 3.5px;color:#14181c;font-weight:800}
.brand{font-size:28px;font-weight:800}
h1{margin:18px 0 20px;font-size:66px;line-height:1.22;font-weight:800;letter-spacing:-.045em}
p{font-size:31px;line-height:1.45;color:#56616b;word-break:keep-all}
p b{color:#14181c}
</style>
<div class="cal">${cells}</div>
<div><div class="brand">다 쓴 날</div><h1>${h1}</h1><p>${text}</p></div>`;
}
const PLANS = PLAN_KEYS.map(key => ({ key, label: planLabel(key), slug: planSlug(key) }));

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const tmp = dir + '_og.html';
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  // build.mjs 가 og.png, speed/<속도>/og.png, plan/<구성>/og.png, days/og.png 로 옮긴다
  const jobs = [[html(1), 'og/first.png'], ...SPEEDS.map(v => [html(v), `og/${SPEED_INFO[v].slug}.png`]), ...PLANS.map(p => [calHtml(p), `og/plan-${p.slug}.png`]), [calHtml(PLANS.find(p => p.key === '15GB+3Mbps'), true), 'og/days.png']];
  for (const [body, out] of jobs) {
    writeFileSync(tmp, body); // 사진을 상대 주소로 읽도록 이 폴더에 잠깐 둔다
    await page.goto('file://' + tmp, { waitUntil: 'load' });
    await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
    await page.screenshot({ path: dir + out });
    console.log(out);
  }
} finally { await browser.close(); rmSync(tmp, { force: true }); }
