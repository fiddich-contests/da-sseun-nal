// 다 쓴 날을 만드는 한 줄기: GenRank.com API → data/answers.json → site/
//   1) 받기    GenRank.com API v2에서 측정이 끝난 주와, 알뜰폰 질문 5개의 그 주 답 원문을 받는다
//   2) 뽑기    답에서 '다 쓴 뒤 속도' 문장과 요금제 구성을 뽑아 data/answers.json 에 쌓는다 (lib/extract.mjs)
//   3) 만들기  읽어 확인한 문장(data/review.json)만 세어 site/ 의 페이지와, 화면이 불러오는 site/data/latest.json 을 만든다
//
// node build.mjs          GENRANK_API_KEY 가 있으면 새 주를 받고, 없으면 받아 둔 자료로만 만든다
// node build.mjs --all    가진 주까지 모두 다시 뽑는다(.cache/raw/ 에 없는 응답만 다시 받는다)
// node build.mjs review   아직 읽어 확인하지 않은 문장과 답을 찍는다
// 매일 06:10(KST)에 .github/workflows/site.yml 이 이 파일을 돌린다. 새 주가 있으면 data/ 를 커밋하고 다시 배포한다.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { extract, merge } from './lib/extract.mjs';
import { facts, SPEED_INFO, qUrl } from './lib/facts.mjs';
import { pages } from './lib/pages.mjs';

// ---------- 1) 받기: GenRank.com API
export const API = 'https://www.genrank.com/api/v2';
export const QUESTIONS = ['telecom-best-general-4', 'telecom-best-general-5', 'telecom-mvno-best-general', 'telecom-mvno-best-general-2', 'telecom-mvno-transactional-general'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const at = p => new URL(p, import.meta.url);
const json = p => JSON.parse(readFileSync(at(p), 'utf8'));

// 키는 환경 변수에서만 읽고 어디에도 찍지 않는다. 바쁘다고 하면(429, 5xx) 기다렸다 네 번까지 다시 받는다.
export async function genrank(path, { key = process.env.GENRANK_API_KEY, fetchFn = fetch, wait = sleep } = {}) {
  if (!key) throw new Error('GENRANK_API_KEY 가 없습니다. .env.local 이나 저장소 비밀값에 넣어 주세요.');
  for (let i = 0; i < 4; i++) {
    const res = await fetchFn(`${API}${path}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30000) });
    if (res.status === 429 || res.status >= 500) { await wait((Number(res.headers.get('retry-after')) || 20 * (i + 1)) * 1000); continue; }
    if (!res.ok) throw new Error(`API ${res.status}: ${path.split('?')[0]}`);
    return res.json();
  }
  throw new Error(`API가 계속 바쁩니다: ${path.split('?')[0]}`);
}

// 전국 한국어 측정이 끝난 주만 고른다.
export function completedWeeks(runs) {
  return [...new Set(runs.filter(r => r.scope === 'national' && r.language === 'ko' && r.status === 'completed').map(r => r.week_start))].sort();
}

// 아직 없는 주의 답 원문을 받는다. 받은 원문은 .cache/raw/ 에만 두고 저장소에는 넣지 않는다.
export async function collect(have, all, opt) {
  const { runs } = await genrank('/runs?language=ko', opt);
  const done = completedWeeks(runs), raw = [];
  const weeks = all ? [...new Set([...have, ...done])].sort() : done.filter(w => !have.includes(w));
  mkdirSync(at('./.cache/raw/'), { recursive: true });
  for (const week of weeks) for (const slug of QUESTIONS) {
    const file = at(`./.cache/raw/${slug}_${week}.json`);
    if (!existsSync(file)) {
      writeFileSync(file, JSON.stringify(await genrank(`/questions/${slug}/results?language=ko&week=${week}`, opt)));
      await (opt?.wait || sleep)(2200); // 분당 30건 한도 안쪽
    }
    raw.push(JSON.parse(readFileSync(file, 'utf8')));
  }
  return raw;
}

// ---------- 3) 만들기에서 화면이 불러오는 자료. 브라우저는 API를 직접 부르지 않고(키를 드러낼 수 없다) 이 파일을 읽는다.
export function latestFile(F, status, error) {
  return {
    source: 'GenRank.com API v2: /runs, /questions/{slug}/results', status, error, checked: new Date().toISOString(),
    week: F.latest, prev: F.prev, through: F.through, answers: F.answers, weekAnswers: F.weekAnswers,
    plans: F.plans.map(p => ({ key: p.key, slug: p.slug, label: p.label, speed: p.speed, byWeek: p.byWeek, url: qUrl(p.quotes[0].q) })),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let data = json('./data/answers.json');
  const review = json('./data/review.json'), all = process.argv.includes('--all');
  if (process.argv[2] === 'review') {
    for (const c of data.claims) if (!(c.id in review.claims)) console.log([c.id, c.speed, c.rule, c.video ? 'V' : '-', c.quality.join('/') || '-', c.a, c.text].join('\t'));
    // 속도를 적은 답 가운데 아직 통째로 읽지 않은 것. 읽고 review.runout 에 d(며칠에 다 쓰는지 말함), u(사용량을 말함)를 적는다.
    for (const a of data.answers) if (a.withSpeed && !(a.id in review.runout)) console.log(['runout', a.id, qUrl(a.q), ...(a.days || [])].join('\t'));
    process.exit(0);
  }

  // 1) 받기 → 2) 뽑기. API가 답하지 않으면 받아 둔 자료로 만들고, 그 사실을 화면이 읽는 파일에 적는다.
  let status = 'no-key', error;
  if (process.env.GENRANK_API_KEY) {
    try {
      const raw = await collect(data.weeks, all);
      status = 'ok';
      if (raw.length) {
        data = merge(data, extract(raw));
        writeFileSync(at('./data/answers.json'), JSON.stringify(data, null, 1) + '\n');
        console.log(`GenRank.com API에서 응답 ${raw.length}건을 받아 뽑았습니다. 주 ${data.weeks.length}개, 답 ${data.answers.length}편, 속도 문장 ${data.claims.length}개(확인 ${data.claims.filter(c => c.id in review.claims).length}개)`);
      } else console.log(`새 주가 없습니다. 마지막 측정 주 ${data.weeks.at(-1)}`);
    } catch (e) {
      status = 'error'; error = e.message;
      console.log(`::warning::GenRank.com API에서 새 주를 받지 못했습니다(${e.message}). 받아 둔 자료로 만듭니다.`);
    }
  } else console.log('GENRANK_API_KEY 가 없어 받아 둔 data/answers.json 으로 만듭니다.');

  // 3) 만들기
  const F = facts(data, review), M = json('./data/media.json'), latest = latestFile(F, status, error);
  const src = f => readFileSync(at(`./src/${f}`), 'utf8');
  // 꾸밈(src/style.css)은 모든 쪽의 첫 HTML <style> 에 넣고, 동작(src/sim.js + src/app.js)은 site/app.js 한 파일로 내보낸다.
  const script = src('sim.js').replace(/^export /gm, '') + src('app.js').replace(/^import .*\n/m, '');
  const built = pages({ F, D0: data, R0: review, M, origin: (process.env.SITE_ORIGIN || '').replace(/\/$/, ''), css: src('style.css'), script, latest });

  rmSync(at('./site/'), { recursive: true, force: true });
  const put = (p, body) => { mkdirSync(at(`./site/${p}`.replace(/[^/]*$/, '')), { recursive: true }); writeFileSync(at(`./site/${p}`), body); };
  for (const [p, body] of built.files) put(p, body);
  put('data/latest.json', JSON.stringify(latest));
  for (const f of readdirSync(at('./media/'))) if (/\.(jpg|mp4)$/.test(f)) put(`media/${f}`, readFileSync(at(`./media/${f}`)));
  put('og.png', readFileSync(at('./media/og/first.png')));
  for (const s of Object.values(SPEED_INFO)) put(`speed/${s.slug}/og.png`, readFileSync(at(`./media/og/${s.slug}.png`)));
  for (const p of F.plans) put(`plan/${p.slug}/og.png`, readFileSync(at(`./media/og/plan-${p.slug}.png`)));
  put('days/og.png', readFileSync(at('./media/og/days.png')));
  console.log(`페이지 ${built.pages.length}개, 측정 주 ${F.latest}, 확정 문장 기준 ${F.through}, API 확인 ${status}`);
}
