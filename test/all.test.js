import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { lines, sentences, speedsIn, claims, unlimited, plans } from '../lib/extract.mjs';
import { facts, PLAN_KEYS, planSlug } from '../lib/facts.mjs';
import { photoRows, bufferedSeconds, playback, needMbps, verdicts, icsFor } from '../src/sim.js';
import { completedWeeks, get } from '../collect.mjs';
import { merge } from '../extract.mjs';
import { jpegRows } from '../media-map.mjs';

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
});

test('화면 숫자는 사람이 확정한 문장만 센다', () => {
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
  const f = new URL('../site/media/photo-1.jpg', import.meta.url);
  if (!existsSync(f)) return;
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

test('달력 파일은 할인이 끝나는 달 1일의 일주일 전이다', () => {
  const ics = icsFor('15GB + 다 쓰면 3Mbps', '2027-01', 7, new Date('2027-01-05T00:00:00Z'));
  assert.match(ics, /DTSTART;VALUE=DATE:20270725/);
  assert.match(ics, /DTEND;VALUE=DATE:20270726/);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

test('끝난 전국 한국어 주만 고르고, 새 주만 합친다', () => {
  const runs = [{ week_start: '2026-12-20', scope: 'national', language: 'ko', status: 'completed' }, { week_start: '2026-12-27', scope: 'national', language: 'ko', status: 'running' }, { week_start: '2026-12-20', scope: 'regional', language: 'ko', status: 'completed' }];
  assert.deepEqual(completedWeeks(runs), ['2026-12-20']);
  const old = { weeks: ['a'], questions: {}, models: {}, answers: [{ week: 'a' }], claims: [{ a: 'q|a|m' }], plans: [] };
  const fresh = { weeks: ['b'], questions: {}, models: {}, answers: [{ week: 'b' }], claims: [], plans: [{ a: 'q|b|m' }] };
  const m = merge(old, fresh);
  assert.deepEqual([m.weeks, m.answers.length, m.claims.length, m.plans.length], [['a', 'b'], 2, 1, 1]);
});

test('API가 바쁘면 기다렸다 다시 받고, 키가 없으면 알린다', async () => {
  let n = 0;
  const fetchFn = async () => (++n < 2 ? { status: 429, ok: false, headers: new Map([['retry-after', '1']]) } : { status: 200, ok: true, json: async () => ({ ok: 1 }) });
  assert.deepEqual(await get('/runs', { key: 'k', fetchFn, wait: async () => {} }), { ok: 1 });
  await assert.rejects(get('/runs', { key: '' }), /GENRANK_API_KEY/);
  await assert.rejects(get('/x', { key: 'k', fetchFn: async () => ({ status: 404, ok: false, headers: new Map() }) }), /API 404/);
});

test('만든 페이지: 첫 HTML에 본문, 제목, 설명, 공유 그림, GenRank 링크와 측정 주가 있다', () => {
  for (const p of ['index.html', 'speed/3mbps/index.html', 'plan/15gb-3mbps/index.html', 'q/telecom-best-general-4/index.html', 'how/index.html']) {
    const h = readFileSync(new URL('../site/' + p, import.meta.url), 'utf8');
    assert.match(h, /<title>[^<]{10,}<\/title>/); assert.match(h, /name="description" content="[^"]{30,}/); assert.match(h, /property="og:image"/);
    const og = /property="og:image" content="([^"]+)"/.exec(h)[1]; // 가리키는 그림 파일이 실제로 있어야 한다(배포 주소가 붙어 있어도 site 안의 같은 파일)
    const ogFile = new URL('../site/' + /((?:speed\/[^/]+\/)?og\.png)$/.exec(og)[1], import.meta.url);
    assert.ok(readFileSync(ogFile).length > 20000, og);
    assert.match(h, /출처: <a href="https:\/\/www\.genrank\.com/);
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
