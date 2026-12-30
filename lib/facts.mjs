// data/answers.json(규칙으로 뽑은 것)과 data/review.json(Claude Code가 읽고 판정한 것)을 합쳐 화면에 쓸 사실을 만든다.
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

// 과학기술정보통신부 「유·무선통신서비스 가입 현황 및 무선데이터 트래픽 통계」(2026년 10월 말 기준, 2026-12-22 게시)의
// 첨부 엑셀 '트래픽통계' 시트, 표 '2. 휴대폰 단말기별 트래픽 현황'의 2026년 10월 1가입자당 트래픽(MB). 2026-12-29에 파일을 열어 옮겼다.
export const USAGE = {
  url: 'https://www.msit.go.kr/bbs/view.do?sCode=user&mId=99&mPid=74&bbsSeqNo=79&nttSeqNo=3173730',
  month: '2026년 10월', read: '2026-12-29',
  mb: [['휴대폰 전체', 26196], ['5G 스마트폰', 36900], ['4G(LTE) 스마트폰', 3380]], // [통계의 이름, MB]
  // 아이폰에서 사용량을 보는 자리와 '통계 재설정' 뒤부터의 합계라는 설명이 있는 Apple 지원 문서. 2026-12-29에 읽었다.
  iphone: 'https://support.apple.com/ko-kr/109323',
  // 삼성 휴대폰에서 사용량을 보는 자리가 있는 삼성전자서비스 안내 글(2026-09-30). 2026-12-31에 읽었다.
  samsung: 'https://www.samsungsvc.co.kr/solution/39181',
  // 안드로이드(Pixel)에서 사용량을 보는 자리가 있는 Google 고객센터 문서. 2026-12-29에 읽었다. 제조사마다 자리가 다르다.
  android: 'https://support.google.com/pixelphone/answer/2819524?hl=ko',
};
export const usageGb = mb => Math.round(mb / 1024 * 10) / 10; // 요금제의 1GB는 1,024MB다

export const planSlug =key => key.toLowerCase().replace(/일/g, 'daily').replace(/\+/g, '-').replace(/\./g, '_');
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
  // 다 쓴 뒤 속도를 숫자로 적은 답 가운데 통째로 읽은 것만 센다. 새 주의 답은 읽어서 review.runout 에 적은 뒤에 더해진다.
  const told = d.answers.filter(a => a.withSpeed), read = told.filter(a => a.week <= review.through && a.id in review.runout);
  const flag = (a, f) => review.runout[a.id].includes(f);
  const runout = {
    read: read.map(a => row(a.id, '')), days: read.filter(a => flag(a, 'd')).length, usage: read.filter(a => flag(a, 'u')).length,
    unread: told.length - read.length, asked: review.asked.map(n => row(n.a, n.text)), near: review.near.map(n => row(n.a, n.text)),
    byWeek: Object.fromEntries(d.weeks.filter(w => w <= review.through).map(w => { const r = read.filter(a => a.week === w); return [w, { read: r.length, usage: r.filter(a => flag(a, 'u')).length, days: r.filter(a => flag(a, 'd')).length }]; })),
  };
  const questions = Object.entries(d.questions).map(([slug, text]) => ({ slug, text, answers: d.answers.filter(a => a.q === slug).length }));
  return {
    weeks: d.weeks, latest, through: review.through, reviewed: review.reviewed,
    answers: d.answers.filter(a => a.week <= review.through).length, questions, speeds, plans, runout,
    weekAnswers: d.answers.filter(a => a.week === latest).length, prev: d.weeks.at(-2),
    unlimited: {
      said: said.length, noSpeed: silent.map(a => row(a.id, a.unlimitedQuote)),
      byWeek: Object.fromEntries(d.weeks.filter(w => w <= review.through).map(w => [w, { said: said.filter(a => a.week === w).length, noSpeed: silent.filter(a => a.week === w).length }])),
    },
  };
}
