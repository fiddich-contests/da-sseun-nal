import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { lines, sentences, speedsIn, claims, unlimited, plans, extract, merge } from '../lib/extract.mjs';
import { facts, PLAN_KEYS, planSlug, planLabel, USAGE, usageGb } from '../lib/facts.mjs';
import { photoRows, bufferedSeconds, playback, needMbps, verdicts, icsFor, planParts, monthOf, monthsFrom, readUse, runOut, runOutWords, calendar, dayIcs, pickPlan, againWords, newPlans, slowWords } from '../src/sim.js';
import { completedWeeks, genrank, collect, latestFile, API, QUESTIONS } from '../build.mjs';
import { jpegRows } from '../lib/media-map.mjs';
import { weekBlock } from '../src/sim.js';

const json = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const D = json('../data/answers.json'), R = json('../data/review.json'), M = json('../data/media.json');

test('출처 목록 줄과 주소는 AI 문장으로 세지 않는다', () => {
  const raw = '- **3Mbps**: 유튜브 720p 가능 [1]\n[1] [모요 3Mbps 요금제](https://example.com/a) — 1080p 재생\nhttps://x.y/5Mbps';
  assert.deepEqual(lines(raw), ['3Mbps: 유튜브 720p 가능']);
});

test('속도 표기를 Mbps로 읽고 범위의 앞 숫자는 따로 표시한다', () => {
  assert.deepEqual(speedsIn('소진 후 400Kbps').map(x => x.v), [0.4]);
  assert.deepEqual(speedsIn('1~3Mbps 속도').map(x => [x.v, !!x.range]), [[1, true], [3, false]]);
  assert.deepEqual(speedsIn('주소 끝 dB5M 같은 글자').length, 0);
});

test('한 문장에서 속도마다 붙은 말을 가른다', () => {
  const c = claims('1Mbps는 영상 보기엔 답답할 수 있고, 3Mbps는 720p 영상, 5Mbps는 1080p 영상에 더 적합합니다');
  assert.deepEqual(c.map(x => [x.speed, x.rule, x.quality.join()]), [[1, 'bad', ''], [3, 'none', '720'], [5, 'ok', '1080']]);
  assert.equal(claims('데이터 4GB + 소진 후 1Mbps 무제한. 1Mbps면 유튜브 480p 시청 가능').length, 1);
});

test('무제한이라면서 속도 숫자가 없는 답을 가린다', () => {
  assert.deepEqual([unlimited('데이터 무제한 요금제가 좋아요').said, unlimited('데이터 무제한 요금제가 좋아요').withSpeed], [true, false]);
  assert.equal(unlimited('데이터 무제한(소진 후 5Mbps) 요금제').withSpeed, true);
  assert.equal(unlimited('통화 무제한').said, false);
});

test('요금제 구성을 뽑는다', () => {
  const k = l => plans(l).map(p => p.key);
  assert.deepEqual(k('7GB + 1Mbps, 월 9,900원'), ['7GB+1Mbps']);
  assert.deepEqual(k('11GB + 일 2GB + 3Mbps (가장 인기)'), ['11GB+일2GB+3Mbps']);
  assert.deepEqual(k('매일 2GB + 3Mbps 무제한'), ['일2GB+3Mbps']);
  assert.deepEqual(k('데이터 2GB + 소진 후 400Kbps'), ['2GB+400kbps']);
  assert.deepEqual(k('| KT망 | 25,000원 | 100GB | 5Mbps |'), ['100GB+5Mbps']);
  assert.deepEqual(k('4.5GB ~ 7GB + 1Mbps'), []);
  assert.deepEqual(k('이지모바일 100GB+5Mbps(월 9,900원)'), ['100GB+5Mbps']); // 사업자 이름 끝의 '일'은 '매일'이 아니다
  assert.deepEqual(k('LG헬로모바일 11GB+일 2GB+3Mbps'), ['11GB+일2GB+3Mbps']);
});

test('화면 숫자는 읽고 판정한 문장만 센다', () => {
  const f = facts(D, R), ids = new Set(D.claims.map(c => c.id));
  for (const id of Object.keys(R.claims)) assert.ok(ids.has(id), `확정 기록에 있는 문장이 자료에 없음: ${id}`);
  const counted = f.speeds.flatMap(s => [...s.videoYes, ...s.videoNo, ...s.photoYes, ...s.photoNo]).length;
  const labelled = Object.values(R.claims).reduce((n, l) => n + (l.v ? 1 : 0) + (l.p ? 1 : 0), 0);
  assert.equal(counted, labelled);
  const fake = { ...D, claims: [...D.claims, { ...D.claims[0], id: 'zzzzzzz' }] };
  assert.equal(facts(fake, R).speeds.flatMap(s => s.videoYes).length, f.speeds.flatMap(s => s.videoYes).length, '확정하지 않은 문장이 세어짐');
  assert.deepEqual(f.plans.map(p => p.key), PLAN_KEYS);
  assert.equal(new Set(f.plans.map(p => p.slug)).size, PLAN_KEYS.length);
  assert.equal(planSlug('11GB+일2GB+3Mbps'), '11gb-daily2gb-3mbps');
});

test('받은 바이트만큼만 사진 줄이 보인다', () => {
  const photos = [{ bytes: 100, rows: [25, 50, 75, 100] }, { bytes: 50, rows: [25, 50] }];
  assert.deepEqual(photoRows(photos, 0), [0, 0]);
  assert.deepEqual(photoRows(photos, 60), [0.5, 0]);
  assert.deepEqual(photoRows(photos, 130), [1, 0.5]);
  assert.deepEqual(photoRows(photos, 999), [1, 1]);
  for (const p of M.photos) { assert.equal(p.rows.at(-1), p.bytes); assert.ok(p.rows.every((r, i) => i === 0 || r > p.rows[i - 1])); }
});

test('실제 파일의 줄 위치를 다시 재도 같다', () => {
  const f = new URL('../media/photo-1.jpg', import.meta.url);
  assert.deepEqual(jpegRows(readFileSync(f)).rows, M.photos[0].rows);
});

test('영상은 속도가 초당 데이터보다 느리면 멈춘다', () => {
  const v = M.videos[1080];
  assert.equal(bufferedSeconds(v, 0), 0);
  assert.equal(bufferedSeconds(v, v.bytes), v.seconds);
  assert.ok(playback(v, 3).stalls >= 1, '3Mbps로 4.5Mbps 영상을 멈춤 없이 볼 수 없다');
  assert.equal(playback(v, 5).stalls, 0);
  assert.equal(playback(M.videos[720], 3).stalls, 0);
  assert.ok(playback(M.videos[720], 1).stalls >= 1);
});

test('참은 시간에서 필요한 속도와 판정을 낸다', () => {
  assert.equal(needMbps(1e6, 4, 1, false), 2);
  assert.equal(needMbps(1e6, 8, 1, true), 1);
  assert.deepEqual(verdicts(2).map(v => v.ok), [false, false, true, true]);
  assert.deepEqual(verdicts(1).map(v => v.ok), [false, true, true, true]);
});

test('손을 뗀 결과는 여섯 장이 다 뜨는 시간과 남은 시간을 먼저 말한다', () => {
  assert.equal(slowWords(795700, { t: 3.5, speed: 1 }), '사진 여섯 장이 다 뜨는 6.4초까지 2.9초 남았습니다.');
  assert.equal(slowWords(795700, { t: 3.5, speed: 0.4 }), '사진 여섯 장이 다 뜨는 15.9초까지 12.4초 남았습니다.');
  assert.equal(slowWords(795700, { t: 6.4, speed: 1 }), '사진 여섯 장이 다 뜨는 데는 6.4초입니다.'); // 다 뜨기 직전에 떼면 0.0초 남았다고 하지 않는다
  assert.equal(slowWords(795700, { t: 6.4, speed: 1, waited: true }), '사진 여섯 장이 다 뜨는 시간입니다.');
  const js = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8'), box = js.slice(js.indexOf('if (justNow && r)'), js.indexOf('} else if (reply && !justNow)'));
  const at = ['w.head', 'w.slow', 'w.floor', 'data-do="share"', 'href="#plans"'].map(x => box.indexOf(x));
  assert.ok(at.every((x, i) => x > (at[i - 1] ?? 0)), at.join()); // 느림, 가족에게 보내기, 요금제 순서
});

test('달력 파일은 할인이 끝나는 달 1일의 일주일 전이다', () => {
  const ics = icsFor('15GB + 다 쓰면 3Mbps', '2027-01', 7, new Date('2027-01-05T00:00:00Z'));
  assert.match(ics, /DTSTART;VALUE=DATE:20270725/);
  assert.match(ics, /DTEND;VALUE=DATE:20270726/);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

test('끝난 전국 한국어 주만 고르고, 새 주만 합친다', () => {
  const runs = [{ week_start: '2026-12-20', scope: 'national', language: 'ko', status: 'completed' }, { week_start: '2026-12-27', scope: 'national', language: 'ko', status: 'running' }, { week_start: '2026-12-20', scope: 'regional', language: 'ko', status: 'completed' }];
  assert.deepEqual(completedWeeks(runs), ['2026-12-20']);
  const old = { weeks: ['b'], questions: {}, models: {}, answers: [{ id: 'q|b|m', week: 'b' }], claims: [{ a: 'q|b|m' }], plans: [] };
  const fresh = { weeks: ['a'], questions: {}, models: {}, answers: [{ id: 'q|a|m', week: 'a' }], claims: [], plans: [{ a: 'q|a|m' }] };
  const m = merge(old, fresh);
  assert.deepEqual([m.weeks, m.answers.map(a => a.week), m.claims.length, m.plans.length], [['a', 'b'], ['a', 'b'], 1, 1]); // 받은 차례와 상관없이 주 순서
});

test('API가 바쁘면 기다렸다 다시 받고, 키가 없으면 알린다', async () => {
  let n = 0;
  const fetchFn = async () => (++n < 2 ? { status: 429, ok: false, headers: new Map([['retry-after', '1']]) } : { status: 200, ok: true, json: async () => ({ ok: 1 }) });
  assert.deepEqual(await genrank('/runs', { key: 'k', fetchFn, wait: async () => {} }), { ok: 1 });
  await assert.rejects(genrank('/runs', { key: '' }), /GENRANK_API_KEY/);
  await assert.rejects(genrank('/x', { key: 'k', fetchFn: async () => ({ status: 404, ok: false, headers: new Map() }) }), /API 404/);
});

test('만든 페이지: 첫 HTML에 본문, 제목, 설명, 공유 그림, GenRank 링크와 측정 주가 있다', () => {
  for (const p of ['index.html', 'speed/3mbps/index.html', 'plan/15gb-3mbps/index.html', 'q/telecom-best-general-4/index.html', 'unlimited/index.html', 'days/index.html', 'how/index.html']) {
    const h = readFileSync(new URL('../site/' + p, import.meta.url), 'utf8');
    assert.match(h, /<title>[^<]{10,}<\/title>/); assert.match(h, /name="description" content="[^"]{30,}/); assert.match(h, /property="og:image"/);
    const og = /property="og:image" content="([^"]+)"/.exec(h)[1]; // 가리키는 그림 파일이 실제로 있어야 한다(배포 주소가 붙어 있어도 site 안의 같은 파일)
    const ogFile = new URL('../site/' + /((?:(?:speed|plan)\/[^/]+\/|days\/)?og\.png)$/.exec(og)[1], import.meta.url);
    assert.ok(readFileSync(ogFile).length > 20000, og);
    const src = h.indexOf('>출처: GenRank.com</a>'); // 글자가 끊기지 않게 링크 안에 통째로, 본문 맨 앞에
    assert.ok(src > 0 && src < 3000 && src < h.indexOf('<main>'), `${p}: 출처가 앞쪽에 없음(${src})`);
    assert.ok(src < h.lastIndexOf('<style>'), `${p}: 출처가 꾸밈 코드보다 뒤에 있음`);
    if (p !== 'how/index.html') { assert.match(h, /genrank\.com\/ko-kr\/q\//); assert.match(h, /\d+월 \d+일 주/); }
    assert.doesNotMatch(h, /undefined|NaN|\[object/);
  }
});

test('보내는 주소는 값만으로 결과를 옮기고, 이상한 값은 버린다', async () => {
  const { shareQuery, readShare } = await import('../src/sim.js');
  assert.equal(shareQuery({ t: 3.5, speed: 1, waited: false }, null), 't=3.5&s=1');
  assert.deepEqual(readShare('?' + shareQuery({ t: 8.2, speed: 1, waited: true }, 3.5)), { t: 8.2, speed: 1, waited: true, back: 3.5 });
  assert.deepEqual(readShare('?t=3.5&s=1'), { t: 3.5, speed: 1, waited: false, back: null });
  for (const bad of ['', '?t=abc&s=1', '?t=3&s=2', '?t=-1&s=1', '?t=99999&s=1', '?s=1', '?t=<script>&s=1']) assert.equal(readShare(bad), null, bad);
  assert.equal(readShare('?t=3&s=1&b=x').back, null);
});

test('구성 목록은 마지막으로 나온 주를 안다', () => {
  const f = facts(D, R);
  for (const p of f.plans) { assert.ok(p.byWeek[p.lastWeek] > 0); assert.ok(f.weeks.filter(w => w > p.lastWeek).every(w => p.byWeek[w] === 0)); }
});

test('줄기 파일 하나에 API 호출, 뽑기, 만들기가 이어진다', () => {
  const b = readFileSync(new URL('../build.mjs', import.meta.url), 'utf8');
  assert.ok(Buffer.byteLength(b) < 8192, 'build.mjs 가 8KB를 넘음');
  for (const s of ["'https://www.genrank.com/api/v2'", 'Authorization: `Bearer ${key}`', "genrank('/runs?language=ko'", '/questions/${slug}/results?language=ko&week=${week}', 'merge(data, extract(raw))', 'pages({']) assert.ok(b.includes(s), s);
  assert.equal(API, 'https://www.genrank.com/api/v2'); assert.equal(QUESTIONS.length, 5);
  assert.ok(!existsSync(new URL('../collect.mjs', import.meta.url)), '받는 코드는 build.mjs 한 곳에만 둔다');
});

test('API 응답 모양에서 바로 답, 속도 문장, 구성을 뽑는다', async () => {
  const res = { week_start: '2027-01-03', question: { slug: 'q1', text: '질문' }, models: [{ model_id: 'm', name: 'AI' }],
    responses: [{ status: 'ok', model_id: 'm', entities: [{ name: '가나모바일' }], response_text: '- 가나모바일 15GB + 3Mbps: 유튜브 720p 시청 가능\n데이터 무제한 요금제도 있어요.' }, { status: 'error', model_id: 'x', entities: [], response_text: null }] };
  const d = extract([res]);
  assert.deepEqual([d.weeks, d.answers.length, d.claims.map(c => [c.speed, c.quality.join()]), d.plans.map(p => [p.key, p.brand])], [['2027-01-03'], 1, [[3, '720']], [['15GB+3Mbps', '가나모바일']]]);
  // 받기: 끝난 주 목록 → 없는 주만 질문마다 한 번씩
  const calls = [], cache = f => new URL(`../.cache/raw/${f}_1999-01-03.json`, import.meta.url);
  const fetchFn = async url => { calls.push(url.replace(API, '')); return { status: 200, ok: true, json: async () => (url.includes('/runs') ? { runs: [{ week_start: '1999-01-03', scope: 'national', language: 'ko', status: 'completed' }, { week_start: '2026-12-27', scope: 'national', language: 'ko', status: 'completed' }] } : res) }; };
  try {
    const raw = await collect(['2026-12-27'], false, { key: 'k', fetchFn, wait: async () => {} });
    assert.deepEqual(calls, ['/runs?language=ko', ...QUESTIONS.map(q => `/questions/${q}/results?language=ko&week=1999-01-03`)]);
    assert.equal(raw.length, 5);
  } finally { for (const q of QUESTIONS) rmSync(cache(q), { force: true }); }
});

test('화면이 불러오는 자료 파일은 사실에서 나오고, 이번 주 목록은 그 파일로 그린다', () => {
  const f = facts(D, R), j = latestFile(f, 'ok');
  assert.deepEqual([j.week, j.answers, j.plans.length, j.status], [f.latest, f.answers, PLAN_KEYS.length, 'ok']);
  const site = JSON.parse(readFileSync(new URL('../site/data/latest.json', import.meta.url), 'utf8'));
  assert.deepEqual(site.plans, j.plans); assert.equal(site.week, j.week);
  const html = weekBlock(j), now = j.plans.filter(p => p.byWeek[j.week] > 0);
  assert.equal((html.match(/<li>/g) || []).length, now.length);
  for (const p of j.plans) assert.ok(QUESTIONS.some(q => p.url === `https://www.genrank.com/ko-kr/q/${q}`), p.url);
  assert.equal((weekBlock({ ...j, plans: [] }).match(/<li>/g) || []).length, 0);
  assert.ok(readFileSync(new URL('../site/index.html', import.meta.url), 'utf8').includes(html), '첫 HTML에도 같은 목록이 들어 있다');
});

// 만든 HTML 파일을 모두 읽는다.
function htmlFiles(dir = new URL('../site/', import.meta.url)) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? htmlFiles(new URL(e.name + '/', dir)) : e.name.endsWith('.html') ? [[decodeURI(dir.pathname.split('/site/')[1]) + e.name, readFileSync(new URL(e.name, dir), 'utf8')]] : []));
}

test('모든 쪽: 꾸밈은 첫 HTML 안에, 동작은 바깥 파일에, GenRank.com 링크는 실제 질문 주소만', () => {
  const files = htmlFiles(), ok = new Set(['https://www.genrank.com/ko-kr', ...QUESTIONS.map(q => `https://www.genrank.com/ko-kr/q/${q}`)]);
  assert.equal(files.length, 24); // 쪽 23개와 없는 주소 안내
  let links = 0;
  for (const [p, h] of files) {
    assert.ok(!h.includes('${'), `${p}: 채우지 않은 자리 글자가 남음`);
    for (const [, url] of h.matchAll(/href="(https?:\/\/[^"]*genrank\.com[^"]*)"/g)) { assert.ok(ok.has(url), `${p}: ${url}`); links++; }
    assert.doesNotMatch(h, /<link rel="stylesheet"/, `${p}: 꾸밈이 바깥 파일에 있음`);
    if (p !== '404.html') assert.match(h, /<style>[^<]*@media \(max-width:340px\)/, `${p}: 작은 화면용 꾸밈이 첫 HTML에 없음`); // 없는 주소 안내는 제 꾸밈 몇 줄만 쓴다
    assert.doesNotMatch(h, /<script type="module">/, `${p}: 동작 코드가 HTML 안에 있음`);
  }
  assert.ok(links > 500, `GenRank.com 링크 ${links}개`);
  // 공유 그림: 첫 화면 1, 속도 4, 구성 10, 며칠 쪽 1. 가리키는 파일이 모두 있고, 제목과 설명은 쪽마다 다르다
  const ogs = new Set(), titles = new Set(), descs = new Set();
  for (const [p, h] of files) {
    if (p === '404.html') continue;
    const og = /((?:(?:speed|plan)\/[^/]+\/|days\/)?og\.png)$/.exec(/property="og:image" content="([^"]+)"/.exec(h)[1])[1];
    assert.ok(existsSync(new URL('../site/' + og, import.meta.url)), `${p}: ${og}`);
    if (/^(speed|plan|days)\//.test(p)) assert.equal(og, p.replace('index.html', 'og.png'), `${p}: 제 공유 그림이 아님`);
    ogs.add(og); titles.add(/<title>([^<]+)/.exec(h)[1]); descs.add(/name="description" content="([^"]+)/.exec(h)[1]);
  }
  assert.deepEqual([ogs.size, titles.size, descs.size], [16, files.length - 1, files.length - 1]);
  const first = files.find(([p]) => p === 'index.html')[1], app = /<script type="module" src="(app\.js)\?v=\w+"><\/script>/.exec(first);
  assert.ok(app && first.includes(`<link rel="modulepreload" href="app.js?v=`));
  const js = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  assert.ok(js.includes('function loadWeek') && !/^(import|export) /m.test(js), '동작 파일이 한 파일로 묶이지 않음');
  assert.ok(!js.includes('genrank.com/ko-kr/q/'), '동작 파일이 GenRank.com 주소를 조립함');
});

test('이번 주 자료의 네 가지 안내(늦음, 빈 결과, 못 받음, 다시 불러오기)가 첫 HTML에 요소로 있다', () => {
  const h = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  for (const s of ['data-state="slow" hidden>응답 파일이 늦게 오고 있습니다.', 'id="week-empty" hidden>이번 주 AI 답에는 다 쓴 뒤 속도가 적힌 구성이 없습니다.', 'data-state="fail" hidden>이번 주 자료를 불러오지 못했습니다(', 'id="week-retry" hidden>다시 불러오기</button>', 'data-state="down" hidden>', 'data-state="loading" hidden>']) assert.ok(h.includes(s), s);
  const js = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  for (const s of ["show('slow')", "show('fail')", "show('down')", "$('#week-empty').hidden ="]) assert.ok(js.includes(s), s);
});

test('무제한 숫자는 주별 합과 같고, 숫자 옆에 질문 링크가 있다', () => {
  const f = facts(D, R), w = Object.values(f.unlimited.byWeek);
  assert.equal(w.reduce((a, x) => a + x.said, 0), f.unlimited.said);
  assert.equal(w.reduce((a, x) => a + x.noSpeed, 0), f.unlimited.noSpeed.length);
  const h = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.match(h, new RegExp(`${f.unlimited.said}편 중 ${f.unlimited.noSpeed.length}편</b>`));
  assert.ok((h.match(/class="src">이 숫자를 센 GenRank\.com 질문: <a href="https:\/\/www\.genrank\.com\/ko-kr\/q\//g) || []).length >= 6);
});

const P = key => ({ key, label: planLabel(key) });

test('다 쓰는 날: 한 달 사용량을 날 수로 나눠 기본 데이터가 바닥나는 날을 낸다', () => {
  for (const k of PLAN_KEYS) assert.ok(planParts(k), k); // 화면에 싣는 구성은 모두 읽힌다
  assert.deepEqual(planParts('11GB+일2GB+3Mbps'), { base: 11, daily: 2, speed: 3 });
  assert.deepEqual(planParts('2GB+400kbps'), { base: 2, daily: 0, speed: 0.4 });
  assert.equal(planParts('일2GB+3Mbps'), null);
  // 통계의 휴대폰 평균(25.6GB)으로 1월(31일)에 15GB를 쓰면 19일에 다 쓰고 12일이 남는다
  const w = runOutWords(P('15GB+3Mbps'), usageGb(USAGE.mb[0][1]), '2027-01');
  assert.equal(usageGb(26196), 25.6);
  assert.deepEqual([w.out, w.slowFrom, w.slowDays], [19, 19, 13]);
  assert.equal(`${w.head} ${w.tail}`, '15GB + 다 쓰면 3Mbps는 1월 19일에 다 씁니다. 남은 12일은 3Mbps입니다.');
  // 다 쓰지 않는 달, 0GB
  assert.equal(runOut({ base: 15, daily: 0 }, 0, 31).out, 0);
  assert.match(runOutWords(P('100GB+5Mbps'), 25.6, '2027-01').head, /1월에 다 쓰지 않습니다/);
  assert.match(runOutWords(P('7GB+1Mbps'), 6.99, '2027-04').tail, /10MB 남고/);
  // 말일: 딱 맞게 다 쓰면 느려지는 날이 없고, 조금 넘으면 그날만 느려진다
  const even = runOutWords(P('15GB+3Mbps'), 15, '2027-02'), over = runOutWords(P('15GB+3Mbps'), 15.5, '2027-02');
  assert.deepEqual([even.out, even.slowDays, over.out, over.slowDays], [28, 0, 28, 1]);
  assert.match(even.head, /2월 28일, 말일에 딱 맞게 다 씁니다/); assert.match(over.tail, /그날 남은 시간만 3Mbps/);
  // 아주 큰 값은 1일에 다 쓰고, 윤년 2월은 29일이다
  const big = runOutWords(P('2GB+400kbps'), 9999, '2028-02');
  assert.deepEqual([big.out, big.days, big.slowDays], [1, 29, 29]);
  assert.equal(big.tail, '남은 28일은 400kbps입니다.');
  assert.deepEqual([monthOf('2027-02').days, monthOf('2028-02').days, monthOf('2027-12').days, monthOf('2027-01').first], [28, 29, 31, 5]);
});

test('매일 주는 데이터가 있는 구성은 기본 데이터를 다 쓴 날부터 그만큼을 먼저 쓴다', () => {
  // 하루 1.94GB(31일에 60GB)는 매일 2GB 안이라 느려지지 않는다
  const ok = runOutWords(P('11GB+일2GB+3Mbps'), 60, '2027-01');
  assert.deepEqual([ok.out, ok.slowDays], [6, 0]); assert.match(ok.tail, /느려지는 날이 없습니다/);
  // 하루 3.2GB(31일에 100GB)는 4일에 기본 11GB를 다 쓰고 5일부터 날마다 2GB 뒤에 느려진다
  const slow = runOutWords(P('11GB+일2GB+3Mbps'), 100, '2027-01');
  assert.deepEqual([slow.out, slow.slowFrom, slow.slowDays], [4, 5, 27]);
  assert.ok(Math.abs(slow.fill[3] - 1) < 1e-9 && Math.abs(slow.fill[4] - 2 / (100 / 31)) < 1e-9); // 4일은 남은 기본과 그날 2GB로 채우고, 5일은 2GB만 제 속도
  assert.equal(slow.tail, '5일부터 27일 동안은 매일 2GB를 쓴 뒤에 3Mbps입니다.');
});

test('입력 값과 달 목록: 이상한 값은 버리고, 달은 한국 시각으로 센다', () => {
  for (const bad of ['', ' ', 'abc', '-1', '99999', null, undefined]) assert.equal(readUse(bad), null, String(bad));
  assert.deepEqual([readUse('0'), readUse('25,6'), readUse(' 7 '), readUse('9999'), readUse(3.14)], [0, 25.6, 7, 9999, 3.1]);
  assert.deepEqual(monthsFrom(new Date('2026-12-31T16:00:00Z'), 2), ['2027-01', '2027-02', '2027-03']); // 한국은 이미 1월 1일
  assert.deepEqual(monthsFrom(new Date('2026-12-31T14:00:00Z'), 1), ['2026-12', '2027-01']);
});

test('달력과 달력 파일은 같은 계산에서 나온다', () => {
  const html = calendar(P('7GB+1Mbps'), 25.6, '2027-01');
  assert.equal((html.match(/class="d[ "]/g) || []).length, 31);
  assert.equal((html.match(/ out"/g) || []).length, 1); assert.match(html, /class="d s out" style="--f:\d+%">9</);
  assert.equal((html.match(/class="d s/g) || []).length, 23); // 9일부터 31일까지
  assert.equal((html.match(/<span><\/span>/g) || []).length, 5); // 2027년 1월 1일은 금요일
  assert.match(html, /aria-label="2027년 1월 달력\. 7GB \+ 다 쓰면 1Mbps는 1월 9일에 다 씁니다\. 남은 22일은 1Mbps입니다\."/);
  const ics = dayIcs(P('15GB+3Mbps'), 25.6, '2027-01', 'https://example.com/#plans', new Date('2027-01-05T00:00:00Z'));
  assert.match(ics, /DTSTART;VALUE=DATE:20270119\r\nDTEND;VALUE=DATE:20270120/);
  assert.match(ics, /SUMMARY:데이터 다 쓰는 날 \(15GB \+ 다 쓰면 3Mbps\)/);
  assert.ok(!/DESCRIPTION:.*[^\\],/.test(ics), '설명의 쉼표에 역빗금이 없음');
  assert.match(dayIcs(P('15GB+3Mbps'), 15, '2027-02', 'u'), /DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301/); // 말일 다음 날은 다음 달 1일
  assert.equal(dayIcs(P('100GB+5Mbps'), 25.6, '2027-01', 'u'), null);
});

test('며칠에 다 쓰는지 적은 답의 수는 통째로 읽은 판정에서만 나온다', () => {
  const f = facts(D, R), told = D.answers.filter(a => a.withSpeed && a.week <= R.through);
  for (const id of Object.keys(R.runout)) assert.ok(told.some(a => a.id === id), `판정에 있는 답이 자료에 없거나 속도를 적지 않음: ${id}`);
  for (const v of Object.values(R.runout)) assert.match(v, /^d?u?$/);
  assert.equal(f.runout.read.length, Object.keys(R.runout).length);
  assert.equal(f.runout.days, Object.values(R.runout).filter(v => v.includes('d')).length);
  assert.equal(f.runout.usage, Object.values(R.runout).filter(v => v.includes('u')).length);
  assert.equal(f.runout.unread, told.length - f.runout.read.length);
  const w = Object.values(f.runout.byWeek);
  assert.deepEqual([w.reduce((a, x) => a + x.read, 0), w.reduce((a, x) => a + x.usage, 0), w.reduce((a, x) => a + x.days, 0)], [f.runout.read.length, f.runout.usage, f.runout.days]);
  for (const n of R.near) assert.ok(n.a in R.runout && n.text.length > 10, n.a);
  // 아직 읽지 않은 새 답은 세지 않고, 읽지 않은 수로만 잡힌다
  const fresh = { ...D, answers: [...D.answers, { ...told[0], id: 'q|new|m' }] };
  assert.deepEqual([facts(fresh, R).runout.read.length, facts(fresh, R).runout.unread], [f.runout.read.length, f.runout.unread + 1]);
  const h = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8'), d = readFileSync(new URL('../site/days/index.html', import.meta.url), 'utf8');
  assert.ok(h.includes(`AI 답 ${f.runout.read.length}편 가운데`) && h.includes(`며칠에 다 쓰는지 적은 답은 ${f.runout.days}편</h2>`)); assert.ok(d.includes(`${f.runout.read.length}편 중 ${f.runout.days}편</h1>`));
  // 칸 하나가 답 한 편: 세 줄에 칠한 칸 수가 판정 수와 같다
  const list = h.slice(h.indexOf('class="count"'), h.indexOf('</ul>', h.indexOf('class="count"')));
  const drawn = [...list.matchAll(/<path( class="yes")? d="([^"]+)"/g)].map(m => [!!m[1], [...m[2].matchAll(/h(\d+)/g)].reduce((a, x) => a + +x[1], 0)]);
  assert.deepEqual(drawn.filter(x => x[0]).map(x => x[1]), [f.runout.read.length, f.runout.usage, f.runout.days].filter(Boolean));
  assert.deepEqual(drawn.filter(x => !x[0]).map(x => x[1]), Array(3).fill(f.runout.read.length));
  // 화면에 옮긴 답은 사용량을 말했지만 며칠에 다 쓰는지는 적지 않은 답이다
  assert.ok(R.asked.length >= 2);
  for (const n of R.asked) { assert.equal(R.runout[n.a], 'u', n.a); assert.ok(h.includes(n.text), n.text); }
});

test('다시 열었을 때의 한 줄: 이번 달에 다 쓰는 날, 남은 날, 지난 뒤에는 다음 달', () => {
  const p = key => ({ key }), at = d => new Date(`${d}T09:00:00+09:00`);
  assert.deepEqual(againWords(p('15GB+3Mbps'), 25.6, at('2027-01-12')), { ym: '2027-01', head: '이번 달은 1월 19일에 다 씁니다', tail: '7일 남음, 그 뒤 12일은 3Mbps' });
  assert.deepEqual(againWords(p('15GB+3Mbps'), 25.6, at('2027-01-19')), { ym: '2027-01', head: '오늘(1월 19일) 다 씁니다', tail: '그 뒤 12일은 3Mbps' });
  assert.deepEqual(againWords(p('15GB+3Mbps'), 25.6, at('2027-01-20')), { ym: '2027-02', head: '이번 달은 1월 19일에 다 썼습니다', tail: '다음 달은 2월 17일' });
  assert.deepEqual(againWords(p('15GB+3Mbps'), 25.6, at('2026-12-31')), { ym: '2027-01', head: '이번 달은 12월 19일에 다 썼습니다', tail: '다음 달은 1월 19일' }); // 해가 바뀐다
  assert.deepEqual(againWords(p('15GB+3Mbps'), 15, at('2027-02-10')), { ym: '2027-02', head: '이번 달은 2월 28일에 다 씁니다', tail: '18일 남음, 그날이 말일' });
  assert.deepEqual(againWords(p('100GB+5Mbps'), 25.6, at('2027-01-12')), { ym: null, head: '이번 달에는 다 쓰지 않습니다', tail: '말일에 74.4GB 남음' });
  assert.equal(againWords(p('11GB+일2GB+3Mbps'), 25.6, at('2027-01-12')).tail, '2일 남음, 그 뒤 매일 2GB 안');
  assert.equal(againWords(p('15GB+3Mbps'), 25.6, new Date('2027-01-18T15:30:00Z')).head, '오늘(1월 19일) 다 씁니다'); // 한국 시각으로 센다
  // 지난번에 본 주의 답에는 없다가 이번 주 답에 나온 구성만 센다
  const all = [['2026-12-13', '2026-12-27'], ['2026-12-20', '2026-12-27'], ['2026-12-20']].map(ws => ({ byWeek: Object.fromEntries(ws.map(w => [w, 1])) }));
  assert.deepEqual([newPlans(all, '2026-12-20', '2026-12-27'), newPlans(all, '2026-12-27', '2026-12-27')], [1, 0]);
});

test('첫 HTML의 순서: 기다리기, 찾은 것, 이번 주 자료, 계산과 달력, 요금제 목록. 다시 열기 줄은 사진 자리 바로 아래', () => {
  const h = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const at = ['id="stage"', 'id="again"', 'id="hold"', 'id="next"', 'id="found"', 'id="week"', 'id="plans"', 'id="calc"', 'id="tiers"', 'id="more"'].map(s => h.indexOf(s));
  assert.ok(at.every((x, i) => x > (at[i - 1] ?? 0)), at.join());
  assert.ok(at[5] < 15000, `이번 주 자료가 ${at[5]}번째 글자에 있음`); // 느린 회선에서도 먼저 오도록 앞쪽을 짧게 둔다
  for (const s of ['id="again-from"', 'id="again-week"', 'id="keep"']) assert.ok(h.includes(s), s);
});

test('날짜 계산기의 처음 문장, 달력, 통계 출처, 안내 문구가 첫 HTML에 요소로 있다', () => {
  const h = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8'), f = facts(D, R);
  const plan = pickPlan(f.plans, 1, f.latest), use = usageGb(USAGE.mb[0][1]);
  assert.equal(plan.speed, 1);
  const ym = /<option value="(\d{4}-\d\d)" selected>/.exec(h)[1], w = runOutWords(plan, use, ym);
  assert.ok(h.includes(`<strong>${w.head}</strong> <span>${w.tail}</span>`));
  assert.ok(h.includes(calendar(plan, use, ym)));
  assert.ok(h.includes(`id="use" type="number" inputmode="decimal" min="0" max="9999" step="0.1" value="${use}"`));
  for (const s of ['data-do="day">이 날을 달력에 담기</button>', 'id="date-bad" hidden>한 달에 쓰는 양을 0에서 9,999 사이 숫자로', 'id="day-none" hidden>이 달에는 기본 데이터를 다 쓰지 않아', '날마다 같은 양을 쓴다고 계산', 'href="days/#count"', 'id="mine-raw" hidden>', 'id="mine-long" hidden>', '사진은 이 기기 안에서만 읽고 어디에도 보내지 않습니다']) assert.ok(h.includes(s), s);
  assert.equal((h.match(/data-when="/g) || []).length, PLAN_KEYS.length); // 구성 줄마다 날짜가 붙는다
  // 평균값의 출처, 사용량 보는 길, 계산식은 며칠 쪽에 있다
  const d = readFileSync(new URL('../site/days/index.html', import.meta.url), 'utf8');
  for (const s of ['id="count"', `href="${USAGE.url}"`]) assert.ok(d.includes(s), s);
  const js = readFileSync(new URL('../site/app.js', import.meta.url), 'utf8');
  // 고른 사진을 밖으로 보내는 길이 없다: 받는 요청은 이 사이트의 영상 파일과 이번 주 자료 둘뿐이고, 올리는 코드는 없다
  assert.deepEqual([...js.matchAll(/fetch\(`([a-z]+\/)/g)].map(m => m[1]), ['media/', 'data/']);
  assert.equal((js.match(/fetch\(/g) || []).length, 2);
  assert.doesNotMatch(js, /FormData|XMLHttpRequest|sendBeacon|WebSocket|method:/);
});

test('docs/screen.md에 옮긴 색 값과 작은 화면용 꾸밈 줄은 src/style.css에 그대로 있다', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8'), md = readFileSync(new URL('../docs/screen.md', import.meta.url), 'utf8');
  const quoted = md.split('\n').filter(l => l.startsWith('@media'));
  assert.equal(quoted.length, css.split('\n').filter(l => l.startsWith('@media')).length);
  for (const l of quoted) assert.ok(css.includes(l), l);
  for (const c of ['#14181c', '#56616b', '#0a72b0', '#e4f1f9']) assert.ok(css.includes(c) && md.includes(c), c);
});
