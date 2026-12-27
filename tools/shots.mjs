// 휴대폰 폭 여섯 가지에서 첫 화면을 열어 재고, 390×760에서 쓰는 순서대로 눌러 화면 그림을 남긴다.
// 실행: npm start 로 서버를 띄운 뒤 node tools/shots.mjs [주소] [저장 폴더]
// puppeteer-core 와 Chrome 이 필요하다. 위치가 다르면 PUPPETEER_CORE, CHROME 환경 변수로 준다.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const puppeteer = require(process.env.PUPPETEER_CORE || '../../video/hf-cli/node_modules/puppeteer-core');
const root = process.argv[2] || 'http://127.0.0.1:8741/';
const out = process.argv[3] || 'docs/screens';
const SIZES = [[320, 568], [360, 740], [375, 667], [390, 844], [412, 915], [430, 932]];
mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [], rows = [], flow = {};
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function open(w, h, url = root, intercept) {
  const ctx = await browser.createBrowserContext(); // 저장된 결과가 섞이지 않게 사람마다 따로
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${w}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error' && !intercept) errors.push(`${w}: ${m.text()}`); });
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  if (intercept) { await page.setRequestInterception(true); page.on('request', r => (intercept(r.url()) ? r.abort() : r.continue())); }
  await page.goto(url, { waitUntil: 'networkidle0' });
  return page;
}
async function holdFor(page, ms) {
  const box = await (await page.$('#hold')).boundingBox();
  await page.touchscreen.touchStart(box.x + box.width / 2, box.y + box.height / 2);
  await sleep(ms / 2);
  await page.touchscreen.touchMove(box.x + box.width / 2 + 14, box.y + box.height / 2 + 9); // 누른 채 손가락이 조금 움직여도 끊기지 않아야 한다
  await sleep(ms / 2);
}
const inView = (page, sel) => page.$eval(sel, e => { const b = e.getBoundingClientRect(); return !e.hidden && b.top >= 0 && b.bottom <= innerHeight; });
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });

try {
  for (const [w, h] of SIZES) {
    const page = await open(w, h);
    await sleep(2500);
    const m = await page.evaluate(() => {
      const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const small = [...document.querySelectorAll('.straws button,.items button,.hold,.act,summary')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).length;
      return { scrollW: document.documentElement.scrollWidth, stage: r('#stage'), hold: r('#hold'), why: r('#why'), small, font: getComputedStyle(document.querySelector('h1')).fontSize, clock: document.querySelector('#clock').textContent };
    });
    await shot(page, `${w}-1-filling`);
    await holdFor(page, 3000);
    await page.touchscreen.touchEnd();
    await sleep(300);
    m.verdictInView = await inView(page, '#verdict');
    rows.push({ w, h, ...m });
    if (w === 320) await shot(page, '320-2-result');
    await page.browserContext().close();
  }

  // 쓰는 순서: 보낸 사람
  let page = await open(390, 760);
  await sleep(7200);
  await shot(page, '390-2-done');
  await holdFor(page, 3400);
  await shot(page, '390-3-holding');
  await page.touchscreen.touchEnd();
  await sleep(300);
  await shot(page, '390-4-result');
  flow.sender = await page.$eval('#verdict', e => e.innerText.replace(/\n+/g, ' / '));
  flow.senderInView = await inView(page, '#verdict');
  const mine = await page.evaluate(() => JSON.parse(localStorage.getItem('dasseunnal:1')).result);
  await page.evaluate(() => { document.querySelector('#verdict .act.on').click(); });
  await sleep(300);
  await page.evaluate(() => document.querySelector('.tier.ok details summary').click());
  await sleep(200);
  await shot(page, '390-5-plans');
  await page.evaluate(() => { document.querySelector('[data-try="3,1080"]').click(); });
  await sleep(9000);
  flow.video = await page.$eval('#state', e => e.textContent);
  await shot(page, '390-6-video');
  await page.evaluate(() => document.querySelector('#said').scrollIntoView({ block: 'start' }));
  await sleep(200);
  await shot(page, '390-7-said');
  await page.browserContext().close();

  // 받은 사람: 보낸 사람의 속도로 차오르고, 꾹 눌러 자기 시간을 잰다
  page = await open(390, 760, `${root}?t=${mine.t}&s=${mine.speed}`);
  await sleep(2000);
  flow.invite = await page.$eval('#why', e => e.textContent);
  await shot(page, '390-8-invited');
  await holdFor(page, 5600);
  await page.touchscreen.touchEnd();
  await sleep(300);
  flow.receiver = await page.$eval('#verdict', e => e.innerText.replace(/\n+/g, ' / '));
  await shot(page, '390-9-invited-result');
  const theirs = await page.evaluate(() => JSON.parse(localStorage.getItem('dasseunnal:1')).result);
  await page.browserContext().close();

  // 답으로 돌아온 링크를 보낸 사람이 연다
  page = await open(390, 760, `${root}?t=${theirs.t}&s=${theirs.speed}${theirs.waited ? '&w=1' : ''}&b=${mine.t}`);
  await sleep(1500);
  flow.reply = await page.$eval('#verdict', e => e.innerText.replace(/\n+/g, ' / '));
  await shot(page, '390-10-reply');
  await page.evaluate(() => document.querySelector('#plans').scrollIntoView({ block: 'start' }));
  await sleep(200);
  flow.replyTiers = await page.$$eval('.tier', els => els.map(e => e.querySelector('h3').innerText.replace(/\s+/g, ' ')).join(' / '));
  await shot(page, '390-11-reply-plans');
  await page.browserContext().close();

  // 사진을 못 받을 때
  page = await open(390, 760, root, u => /photo-\d\.jpg/.test(u));
  await sleep(2500);
  flow.noPhoto = await page.$eval('#state', e => e.textContent);
  await shot(page, '390-12-no-photo');
  await page.browserContext().close();

  // 가장 작은 화면에서 받은 링크를 열어도 누르는 단추가 첫 화면 안에 있어야 한다
  page = await open(320, 568, `${root}?t=12.5&s=0.4&w=1`);
  await sleep(600);
  flow.inviteSmall = await page.evaluate(() => `${document.querySelector('#why').textContent} 단추 아래 끝 ${Math.round(document.querySelector('#hold').getBoundingClientRect().bottom)}/${innerHeight}`);
  await page.browserContext().close();

  // 실제 회선이 고른 속도보다 느릴 때: 받는 속도를 0.2Mbps 로 묶고 5Mbps 를 고른다
  {
    const ctx = await browser.createBrowserContext(), slow = await ctx.newPage();
    await slow.setViewport({ width: 390, height: 760, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await slow.emulateNetworkConditions({ download: 25000, upload: 25000, latency: 100 });
    await slow.goto(`${root}?s=5`, { waitUntil: 'domcontentloaded' });
    await sleep(3500);
    flow.slowLine = await slow.$eval('#state', e => e.textContent);
    await shot(slow, '390-13-slow-line');
    await ctx.close();
  }

  // 지금 내 회선 재기: 될 때와 파일을 못 받을 때
  page = await open(390, 760);
  await page.evaluate(() => document.querySelector('[data-do="line"]').click());
  await page.waitForFunction(() => /약 |못했습니다/.test(document.querySelector('#line-out').textContent), { timeout: 15000 });
  flow.measure = await page.$eval('#line-out', e => e.textContent);
  await page.evaluate(() => document.querySelector('#line').scrollIntoView({ block: 'center' }));
  await shot(page, '390-14-line');
  await page.browserContext().close();
  page = await open(390, 760, root, u => /sea-1080p\.mp4/.test(u));
  await page.evaluate(() => document.querySelector('[data-do="line"]').click());
  await sleep(1500);
  flow.measureFail = await page.$eval('#line-out', e => e.textContent);
  await page.browserContext().close();

  // 이상한 주소 값
  page = await open(390, 760, `${root}?t=%3Cscript%3E&s=9&b=x`);
  await sleep(800);
  flow.badQuery = await page.$eval('#why', e => e.textContent);
  await page.browserContext().close();
} finally { await browser.close(); }
writeFileSync(`${out}/measure.json`, JSON.stringify({ sizes: rows, flow }, null, 1) + '\n');
for (const r of rows) console.log(`${r.w}x${r.h}: 가로 넘침 ${r.scrollW > r.w ? '있음 ' + r.scrollW : '없음'}, 제목 ${r.font}, 한 줄 설명 높이 ${r.why.h}, 사진 ${r.stage.w}x${r.stage.h}, 누르는 단추 아래 끝 ${r.hold.bottom}/${r.h}, 손 뗀 결과가 화면 안 ${r.verdictInView ? '예' : '아니오'}, 44px보다 작은 단추 ${r.small}개`);
for (const [k, v] of Object.entries(flow)) console.log(`${k}: ${v}`);
if (errors.length) { console.log('오류:\n' + errors.join('\n')); process.exitCode = 1; }
