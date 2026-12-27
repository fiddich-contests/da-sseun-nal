// data/answers.json(규칙으로 뽑은 것)과 data/review.json(사람이 읽고 확정한 것)을 합쳐 화면에 쓸 사실을 만든다.
// 화면에 세어 보이는 숫자는 review에 있는 문장만 쓴다.
import { SPEEDS } from './extract.mjs';

export const SPEED_INFO = {
  0.4: { slug: '400kbps', label: '400kbps' },
  1: { slug: '1mbps', label: '1Mbps' },
  3: { slug: '3mbps', label: '3Mbps' },
  5: { slug: '5mbps', label: '5Mbps' },
};

// 화면에 싣는 구성. 뽑힌 줄을 구성마다 눈으로 읽어 맞게 뽑혔는지 확인한 것만 넣는다(2026-12-27).
export const PLAN_KEYS = ['2GB+400kbps', '4GB+1Mbps', '4.5GB+1Mbps', '7GB+1Mbps', '8GB+1Mbps', '10GB+1Mbps', '15GB+3Mbps', '11GB+일2GB+3Mbps', '100GB+5Mbps', '150GB+5Mbps'];

// 유튜브 고객센터 "시스템 요구사항"의 화질별 권장 지속 속도(Mbps). 2026-12-27에 원문을 읽어 옮겼다.
export const YOUTUBE = { url: 'https://support.google.com/youtube/answer/78358?hl=ko', read: '2026-12-27', mbps: { 360: 0.7, 480: 1.1, 720: 2.5, 1080: 5 } };

export const planSlug = key => key.toLowerCase().replace(/일/g, 'daily').replace(/\+/g, '-').replace(/\./g, '_');
export const planLabel = key => key.replace('+일', ' + 매일 ').replace(/\+(?=\d+(?:Mbps|kbps))/, ' + 다 쓰면 ');
export const qUrl = slug => `https://www.genrank.com/ko-kr/q/${slug}`;

export function facts(d, review) {
  const row = (a, text) => { const [q, week, model] = a.split('|'); return { text, q, week, model: d.models[model] || model }; };
  const latest = d.weeks.at(-1);
  const confirmed = d.claims.filter(c => c.id in review.claims && c.a.split('|')[1] <= review.through).map(c => ({ ...c, ...review.claims[c.id] }));
  const speeds = SPEEDS.map(v => {
    const cs = confirmed.filter(c => c.speed === v);
    const pick = f => cs.filter(f).map(c => row(c.a, c.text));
    return {
      v, ...SPEED_INFO[v],
      videoYes: pick(c => c.v === 'yes'), videoNo: pick(c => c.v === 'no'),
      photoYes: pick(c => c.p === 'yes'), photoNo: pick(c => c.p === 'no'),
      q: Object.fromEntries([480, 720, 1080].map(q => [q, pick(c => c.q === q)])),
    };
  });
  const said = d.answers.filter(a => a.unlimited && a.week <= review.through);
  const silent = said.filter(a => !a.withSpeed && review.unlimited[a.id]);
  const plans = PLAN_KEYS.map(key => {
    const rows = d.plans.filter(p => p.key === key);
    const byWeek = Object.fromEntries(d.weeks.map(w => [w, new Set(rows.filter(p => p.a.split('|')[1] === w).map(p => p.a)).size]));
    const seen = new Set();
    const quotes = rows.map(p => row(p.a, p.text)).sort((a, b) => b.week.localeCompare(a.week)).filter(r => !seen.has(r.text) && seen.add(r.text));
    return { key, slug: planSlug(key), label: planLabel(key), speed: rows[0].speed, answers: new Set(rows.map(p => p.a)).size, byWeek, lastWeek: d.weeks.filter(w => byWeek[w]).at(-1), quotes };
  });
  const questions = Object.entries(d.questions).map(([slug, text]) => ({ slug, text, answers: d.answers.filter(a => a.q === slug).length }));
  return {
    weeks: d.weeks, latest, through: review.through, reviewed: review.reviewed,
    answers: d.answers.filter(a => a.week <= review.through).length, questions, speeds, plans,
    weekAnswers: d.answers.filter(a => a.week === latest).length, prev: d.weeks.at(-2),
    unlimited: {
      said: said.length, noSpeed: silent.map(a => row(a.id, a.unlimitedQuote)),
      byWeek: Object.fromEntries(d.weeks.filter(w => w <= review.through).map(w => [w, { said: said.filter(a => a.week === w).length, noSpeed: silent.filter(a => a.week === w).length }])),
    },
  };
}
