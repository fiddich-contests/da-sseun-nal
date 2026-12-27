// .cache/raw 의 API 응답(질문×주)을 읽어 data/answers.json 을 만든다.
// node extract.mjs          → data/answers.json 갱신
// node extract.mjs review   → 아직 사람이 확정하지 않은 문장을 표로 찍는다
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { lines, sentences, claims, unlimited, plans, sentenceId, SPEEDS } from './lib/extract.mjs';

const RAW = new URL('./.cache/raw/', import.meta.url);
const OUT = new URL('./data/answers.json', import.meta.url);
const REVIEW = new URL('./data/review.json', import.meta.url);

export function build() {
  const files = existsSync(RAW) ? readdirSync(RAW).filter(f => f.endsWith('.json')).sort() : [];
  const questions = {}, models = {}, answers = [], claimRows = [], planRows = [], weeks = new Set();
  for (const f of files) {
    const r = JSON.parse(readFileSync(new URL(f, RAW), 'utf8'));
    const q = r.question.slug, week = r.week_start;
    questions[q] = r.question.text; weeks.add(week);
    for (const m of r.models) models[m.model_id] = m.name;
    for (const x of r.responses) {
      if (x.status !== 'ok' || !x.response_text) continue;
      const id = `${q}|${week}|${x.model_id}`;
      const u = unlimited(x.response_text);
      const names = x.entities.map(e => e.name).sort((a, b) => b.length - a.length);
      answers.push({ id, q, week, model: x.model_id, unlimited: u.said, withSpeed: u.withSpeed, unlimitedQuote: u.said && !u.withSpeed ? u.quotes[0] : undefined });
      for (const s of sentences(x.response_text)) {
        for (const c of claims(s)) {
          if (!SPEEDS.includes(c.speed) || (c.rule === 'none' && !c.quality.length)) continue;
          claimRows.push({ id: sentenceId(id, s, c.speed), a: id, speed: c.speed, text: s.length > 260 ? s.slice(0, 259) + '…' : s, video: c.video, quality: c.quality, rule: c.rule });
        }
      }
      for (const l of lines(x.response_text)) {
        for (const p of plans(l)) {
          planRows.push({ a: id, ...p, brand: names.find(n => l.includes(n)) || null, text: l.length > 220 ? l.slice(0, 219) + '…' : l });
        }
      }
    }
  }
  const fresh = { weeks: [...weeks].sort(), questions, models, answers, claims: claimRows, plans: planRows };
  return existsSync(OUT) ? merge(JSON.parse(readFileSync(OUT, 'utf8')), fresh) : fresh;
}

// 원문을 다시 받지 않은 주는 전에 뽑아 둔 것을 그대로 둔다(자동 갱신은 새 주만 받는다).
export function merge(old, fresh) {
  const keep = w => !fresh.weeks.includes(w), wk = id => id.split('|')[1];
  return {
    weeks: [...new Set([...old.weeks, ...fresh.weeks])].sort(),
    questions: { ...old.questions, ...fresh.questions }, models: { ...old.models, ...fresh.models },
    answers: [...old.answers.filter(a => keep(a.week)), ...fresh.answers],
    claims: [...old.claims.filter(c => keep(wk(c.a))), ...fresh.claims],
    plans: [...old.plans.filter(p => keep(wk(p.a))), ...fresh.plans],
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const d = build();
  const review = existsSync(REVIEW) ? JSON.parse(readFileSync(REVIEW, 'utf8')) : { claims: {} };
  if (process.argv[2] === 'review') {
    for (const c of d.claims) if (!(c.id in review.claims)) console.log([c.id, c.speed, c.rule, c.video ? 'V' : '-', c.quality.join('/') || '-', c.a.split('|').slice(1).join(' ').replace(/^\S+ \S+\//, m => m), c.text].join('\t'));
  } else {
    writeFileSync(OUT, JSON.stringify(d, null, 1) + '\n');
    const un = d.answers.filter(a => a.unlimited);
    console.log(`주 ${d.weeks.length}개 ${d.weeks[0]}~${d.weeks.at(-1)}, 답 ${d.answers.length}편, 속도 문장 ${d.claims.length}개(확정 ${d.claims.filter(c => c.id in review.claims).length}), 구성 ${d.plans.length}건`);
    console.log(`무제한을 말한 답 ${un.length}편, 그중 속도 숫자 없음 ${un.filter(a => !a.withSpeed).length}편`);
  }
}
