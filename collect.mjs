// GenRank.com API에서 알뜰폰 질문의 주별 답 원문을 받아 .cache/raw/ 에 둔다(저장소에는 넣지 않는다).
// 키는 환경 변수 GENRANK_API_KEY 에서만 읽고 어디에도 찍지 않는다.
// node collect.mjs            → data/answers.json 에 없는 완료 주만 받는다
// node collect.mjs --all      → 완료된 주를 모두 다시 받는다(질문 수 × 주 수만큼 한도를 쓴다)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const BASE = 'https://www.genrank.com/api/v2';
export const QUESTIONS = ['telecom-best-general-4', 'telecom-best-general-5', 'telecom-mvno-best-general', 'telecom-mvno-best-general-2', 'telecom-mvno-transactional-general'];
const RAW = new URL('./.cache/raw/', import.meta.url);
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function get(path, { key = process.env.GENRANK_API_KEY, fetchFn = fetch, wait = sleep } = {}) {
  if (!key) throw new Error('GENRANK_API_KEY 가 없습니다. .env.local 이나 저장소 비밀값에 넣어 주세요.');
  for (let i = 0; i < 4; i++) {
    const res = await fetchFn(`${BASE}${path}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30000) });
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

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync(RAW, { recursive: true });
  const have = existsSync(new URL('./data/answers.json', import.meta.url)) ? JSON.parse(readFileSync(new URL('./data/answers.json', import.meta.url), 'utf8')).weeks : [];
  const weeks = completedWeeks((await get('/runs?language=ko')).runs).filter(w => process.argv.includes('--all') || !have.includes(w));
  if (!weeks.length) { console.log(`새 주가 없습니다. 마지막 측정 주 ${have.at(-1)}`); process.exit(0); }
  let n = 0;
  for (const week of weeks) for (const slug of QUESTIONS) {
    const file = new URL(`${slug}_${week}.json`, RAW);
    if (existsSync(file)) continue;
    writeFileSync(file, JSON.stringify(await get(`/questions/${slug}/results?language=ko&week=${week}`)));
    n++; await sleep(2200); // 분당 30건 한도 안쪽
  }
  console.log(`받은 주 ${weeks.join(', ')}, 새로 받은 응답 ${n}건`);
}
