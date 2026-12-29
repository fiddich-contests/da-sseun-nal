// 휴대폰 화면 여섯 크기에서 첫 화면을 열어 재고, docs/phone.md 의 표와 docs/phone.jpg 를 다시 만든다.
// 실행: npm run build && npm start 로 서버를 띄운 뒤
//       PUPPETEER_CORE=<puppeteer-core 폴더> node docs/measure.mjs [주소]
// puppeteer-core 와 Chrome 이 필요하다(앱에는 쓰지 않아 저장소에 넣지 않았다). Chrome 자리가 다르면 CHROME 으로 준다.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const puppeteer = createRequire(import.meta.url)(process.env.PUPPETEER_CORE || 'puppeteer-core');
const root = process.argv[2] || 'http://127.0.0.1:8741/';
const at = f => new URL(f, import.meta.url);
const SIZES = [[320, 568], [360, 740], [375, 667], [390, 844], [412, 915], [430, 932]];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });

// 사람마다 저장된 결과가 섞이지 않게 창을 따로 연다. block 을 주면 그 주소의 요청을 끊고(자료를 못 받는 상황),
// kept 를 주면 전에 재 본 사람의 기기처럼 그 값을 넣어 두고 연다.
async function open(w, h, { block, kept } = {}) {
  const page = await (await browser.createBrowserContext()).newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  if (block) { await page.setRequestInterception(true); page.on('request', r => (block.test(r.url()) ? r.abort() : r.continue())); }
  if (kept) await page.evaluateOnNewDocument(v => localStorage.setItem('dasseunnal:1', v), JSON.stringify(kept));
  await page.goto(root, { waitUntil: 'networkidle0' });
  return page;
}
async function hold(page, ms) {
  const b = await (await page.$('#hold')).boundingBox();
  await page.touchscreen.touchStart(b.x + b.width / 2, b.y + b.height / 2);
  await sleep(ms);
  await page.touchscreen.touchEnd();
  await sleep(300);
}
const KEPT = { result: { t: 3.5, speed: 1, waited: false, need: 1.83, week: '2026-12-27' }, use: '25.6', seen: '2026-12-27' };
const weekState = (page, name) => page.waitForFunction(n => !document.querySelector(`#week [data-state="${n}"]`).hidden, { timeout: 20000 }, name);

// 첫 화면: 스크롤하지 않고 보이는 것
const firstScreen = () => {
  const box = s => document.querySelector(s).getBoundingClientRect(), why = document.querySelector('#why');
  return {
    over: document.documentElement.scrollWidth - innerWidth,
    holdBottom: Math.round(box('#hold').bottom), stage: `${Math.round(box('#stage').width)}×${Math.round(box('#stage').height)}`,
    whyLines: Math.round(box('#why').height / parseFloat(getComputedStyle(why).lineHeight)),
    topLines: Math.round(box('.top span').height / 44),
  };
};

// 쪽 전체: 접힌 줄을 모두 펴고, 손을 뗀 결과가 떠 있는 상태에서 보이는 글자와 누르는 것을 모두 잰다
const wholePage = () => {
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
  const bgOf = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0) return c; } return [255, 255, 255]; };
  const seen = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
  const least = (rows, key) => rows.reduce((a, r) => (r[key] < a[key] ? r : a));
  const texts = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const e = n.parentElement, t = n.textContent.trim();
    if (!t || !seen(e) || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName)) continue;
    const cs = getComputedStyle(e), fg = lum(rgb(cs.color)), bg = lum(bgOf(e));
    texts.push({ t: t.slice(0, 20), px: parseFloat(cs.fontSize), ratio: Math.round((Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05) * 100) / 100 });
  }
  // 누르는 것: 단추, 접는 줄, 입력 칸, 그리고 혼자 서 있는 링크. 문장 속 링크(display: inline)는 따로 센다
  const taps = [...document.querySelectorAll('button,summary,input,select,a')].filter(seen).map(e => ({
    t: (e.innerText || e.getAttribute('aria-label') || '').trim().split('\n')[0].slice(0, 20), h: Math.round(e.getBoundingClientRect().height),
    inline: e.tagName === 'A' && getComputedStyle(e).display === 'inline',
  }));
  const alone = taps.filter(x => !x.inline), inline = taps.filter(x => x.inline);
  // 누르는 단추는 누르는 동안 물색이 차오른다. 그 위의 흰 글자 대비도 따로 잰다
  const water = lum(rgb(getComputedStyle(document.querySelector('.act.on')).backgroundColor));
  const cal = document.querySelector('#cal .cal').getBoundingClientRect(), cell = document.querySelector('#cal .d').getBoundingClientRect();
  return { cal: `${Math.round(cal.width)}×${Math.round(cal.height)}, 한 칸 ${Math.round(cell.width)}×${Math.round(cell.height)}`, texts: texts.length, font: least(texts, 'px'), contrast: least(texts, 'ratio'), onWater: Math.round(1.05 / (water + 0.05) * 100) / 100, taps: alone.length, tap: least(alone, 'h'), inline: inline.length, inlineH: least(inline, 'h').h, over: document.documentElement.scrollWidth - innerWidth };
};

const rows = [], shots = [], chrome = (await browser.version()).replace('Headless', '');
try {
  for (const [w, h] of SIZES) {
    const page = await open(w, h);
    await sleep(2500);
    const first = await page.evaluate(firstScreen);
    if (w === 390) shots.push(['첫 화면: 1Mbps로 사진이 차오르는 중', await page.screenshot({ encoding: 'base64' })]);
    await hold(page, 3000);
    const verdictIn = await page.$eval('#verdict', e => { const b = e.getBoundingClientRect(); return !e.hidden && b.top >= 0 && b.bottom <= innerHeight; });
    if (w === 390) {
      shots.push(['손을 뗀 순간: 결과가 사진 자리에', await page.screenshot({ encoding: 'base64' })]);
      await page.$eval('#found', e => e.scrollIntoView({ block: 'start' }));
      shots.push(['찾은 것: 칸 하나가 답 한 편', await page.screenshot({ encoding: 'base64' })]);
      await page.$eval('#plans', e => e.scrollIntoView({ block: 'start' }));
      shots.push(['다 쓰는 날: 입력 한 줄, 결과 한 줄, 달력', await page.screenshot({ encoding: 'base64' })]);
      await page.evaluate(() => scrollTo(0, 0));
    }
    await weekState(page, 'ok');
    await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
    const row = { w, h, first, verdictIn, ...(await page.evaluate(wholePage)) };
    await page.browserContext().close();
    // 전에 재 본 사람이 다시 열었을 때: 사진 바로 아래 줄과 꾹 누르는 단추가 어디까지 오는지
    const back = await open(w, h, { kept: KEPT });
    await sleep(1500);
    row.back = await back.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(); return { stage: `${Math.round(b('#stage').width)}×${Math.round(b('#stage').height)}`, line: Math.round(b('#again').bottom), hold: Math.round(b('#hold').bottom), over: document.documentElement.scrollWidth - innerWidth }; });
    if (w === 390) shots.splice(3, 0, ['다시 열었을 때: 이번 달에 다 쓰는 날부터', await back.screenshot({ encoding: 'base64' })]);
    rows.push(row);
    await back.browserContext().close();
  }
  // 이번 주 자료를 못 받았을 때
  const page = await open(390, 844, { block: /data\/latest\.json/ });
  await weekState(page, 'fail');
  await page.$eval('#week', e => e.scrollIntoView({ block: 'start' }));
  shots.push(['자료를 못 받았을 때: 안내와 다시 불러오기', await page.screenshot({ encoding: 'base64' })]);
  await page.browserContext().close();

  // 화면 그림 여섯 장을 한 장으로
  const sheet = await browser.newPage();
  await sheet.setViewport({ width: shots.length * (390 + 28) + 28, height: 844 + 28 + 64, deviceScaleFactor: 1 });
  await sheet.setContent(`<body style="margin:0;padding:28px 28px 0;display:flex;gap:28px;background:#eef2f5;font:600 17px/1.4 -apple-system,'Apple SD Gothic Neo',sans-serif;color:#14181c">${shots.map(([t, png]) => `<figure style="margin:0;width:390px"><img src="data:image/png;base64,${png}" width="390" height="844" style="display:block;outline:1px solid #cfd7dd"><figcaption style="padding:12px 0 0">${t}</figcaption></figure>`).join('')}</body>`);
  writeFileSync(at('phone.jpg'), await sheet.screenshot({ type: 'jpeg', quality: 72 }));
} finally { await browser.close(); }

const yes = b => (b ? '예' : '아니오');
const table = [
  `잰 날 ${new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)}, ${chrome} 휴대폰 모드(터치, 화면 배율 2).`,
  '',
  '| 화면 | 가로 넘침 | 첫 화면에 단추까지 | 손 뗀 결과가 화면 안 | 달력 | 가장 작은 글자 | 가장 낮은 누르는 것 | 가장 낮은 글자 대비 |',
  '|---|---|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.w}×${r.h} | ${r.over > 0 || r.first.over > 0 ? r.over + 'px' : '없음'} | ${yes(r.first.holdBottom <= r.h)} (단추 아래 끝 ${r.first.holdBottom}/${r.h}, 사진 ${r.first.stage}, 설명 ${r.first.whyLines}줄, 머리말 ${r.first.topLines}줄) | ${yes(r.verdictIn)} | ${r.cal} | ${r.font.px}px ("${r.font.t}") | ${r.tap.h}px ("${r.tap.t}") | ${r.contrast.ratio}:1 ("${r.contrast.t}") |`),
  '',
  '전에 재 본 사람이 다시 열었을 때(사진 바로 아래에 이번 달에 다 쓰는 날 한 줄이 더 있다):',
  '',
  '| 화면 | 가로 넘침 | 사진 | 그 줄의 아래 끝 | 단추의 아래 끝 |',
  '|---|---|---|---|---|',
  ...rows.map(r => `| ${r.w}×${r.h} | ${r.back.over > 0 ? r.back.over + 'px' : '없음'} | ${r.back.stage} | ${r.back.line}/${r.h} | ${r.back.hold}/${r.h} |`),
  '',
  `글자 ${Math.min(...rows.map(r => r.texts))}곳 이상, 누르는 것 ${Math.min(...rows.map(r => r.taps))}개 이상을 쟀다. 문장 속 링크 ${rows[3].inline}개는 글줄 높이(${rows[3].inlineH}px)대로이고 위 표의 누르는 것에서 뺐다. 누르는 동안 물색이 차오르는 단추 위의 흰 글자 대비는 ${rows[3].onWater}:1이다.`,
].join('\n');
const doc = readFileSync(at('phone.md'), 'utf8');
writeFileSync(at('phone.md'), doc.replace(/(<!-- 잰 값 -->)[\s\S]*?(<!-- \/잰 값 -->)/, `$1\n${table}\n$2`));
console.log(table);
process.exit(); // 크롬이 띄운 업데이트 도우미가 출력 통로를 쥐고 있으면 저절로 끝나지 않는다
