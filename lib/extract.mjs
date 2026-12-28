// AI 답 원문에서 "데이터를 다 쓴 뒤 속도"에 관한 문장과 요금제 구성을 뽑는 규칙.
// 여기서 나온 판정은 어림이다. 화면에는 data/review.json에서 Claude Code가 문장을 읽고 판정한 것만 센다.

export const SPEEDS = [0.4, 1, 3, 5]; // Mbps. AI 답에 가장 많이 나오는 네 가지

export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36).padStart(7, '0');
}

// 답 원문을 사람이 읽는 줄로 바꾼다. 출처 목록 줄은 AI가 쓴 문장이 아니므로 뺀다.
export function lines(raw) {
  return String(raw || '').split('\n')
    .filter(l => !/^\s*\[\d+\]\s*\[/.test(l) && !/^\s*\[\d+\]:?\s*https?:/.test(l) && !/^\s*[\w-]{15,}\s*:/.test(l))
    .map(l => l
      .replace(/\(\[[^\]]*\]\([^)]*\)\)/g, '')
      .replace(/\[([^\]]*)\]\((?:https?:)?[^)]*\)/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/\\([+\-~()[\]|!.*_#])/g, '$1')
      .replace(/\*\*|__|`/g, '')
      .replace(/\s*\[\d+(?:,\s*\d+)*\]/g, '')
      .replace(/^\s*(?:[-*•]|#+|\d+\.)\s+/, '')
      .replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function sentences(raw) {
  return lines(raw).flatMap(l => l.split(/(?<=[다요죠음임함됨])\.\s+/)).map(s => s.trim()).filter(Boolean);
}

const SPEED_RE = /(\d+(?:\.\d+)?)\s*(Mbps|Kbps|메가|M(?![A-Za-z가-힣])|K(?![A-Za-z가-힣]))/gi;

// 문장 안의 속도 표기를 Mbps 숫자로 읽는다. "1~3Mbps"처럼 범위로 쓴 것은 양 끝을 모두 낸다.
export function speedsIn(s) {
  const out = [];
  for (const m of s.matchAll(SPEED_RE)) {
    const unit = m[2].toLowerCase();
    const v = Number(m[1]) / (unit.startsWith('k') ? 1000 : 1);
    if (/^(m|k)$/i.test(m[2]) && !/속도|제한|QoS|소진|무제한/.test(s)) continue; // "5M"만 있으면 속도인지 알 수 없다
    const range = s.slice(0, m.index).match(/(\d+(?:\.\d+)?)\s*(?:Mbps)?\s*[~∼\-–]\s*$/);
    if (range && unit.startsWith('m')) out.push({ v: Number(range[1]), at: m.index, range: true });
    out.push({ v, at: m.index, end: m.index + m[0].length });
  }
  return out;
}

const VIDEO = /유튜브|영상|동영상|화질|시청|스트리밍|넷플릭스|OTT|480|720|1080/;
const GOOD = /가능|무난|충분|볼 만|볼만|끊김 ?없|문제 ?없|원활|무리 ?없|쓸 만|쓸만|적합|괜찮|버틸|불편 ?없|넉넉/;
const BAD = /답답|불편(?! ?없)|어렵|힘들|부족|끊기|끊길|버퍼링|느리|느림|느려|불가|아쉽|한계|버겁|저화질만|못 ?(?:보|봅)/;

// 한 문장에서 속도마다 그 속도에 붙은 말만 떼어 낸다(속도 표기부터 다음 속도 표기 전까지).
// 설명이 속도보다 앞에 오는 문장("720p를 보려면 3Mbps")은 앞부분을 쓴다.
export function claims(s) {
  const sp = speedsIn(s).filter(x => !x.range);
  const parts = new Map(); // 같은 속도를 한 문장에서 두 번 적으면 붙은 말을 합쳐 한 번만 센다
  sp.forEach((x, i) => {
    const next = sp[i + 1] ? sp[i + 1].at : s.length;
    let part = s.slice(x.end, next);
    if (part.replace(/[^가-힣A-Za-z0-9]/g, '').length < 6) part = s.slice(sp[i - 1] ? sp[i - 1].end : 0, x.at) + part;
    parts.set(x.v, ((parts.get(x.v) || '') + ' ' + part).trim());
  });
  return [...parts].map(([speed, part]) => {
    const good = GOOD.test(part), bad = BAD.test(part);
    return {
      speed, part,
      video: VIDEO.test(part),
      quality: [...new Set((part.match(/(?<!\d)(360|480|720|1080)(?!\d)/g) || []).map(Number))].sort((x, y) => x - y),
      rule: good && bad ? 'mixed' : good ? 'ok' : bad ? 'bad' : 'none',
    };
  });
}

const UNLIMITED = /데이터\s*(?:완전\s*)?무제한|무제한\s*(?:데이터|요금제)|완전\s*무제한|속도\s*(?:제한\s*)?무제한|무제한으로\s*(?:쓸|이용|사용)/;

// 답 한 편이 '데이터 무제한'을 말하는지, 그리고 다 쓴 뒤 속도를 숫자로 적었는지.
export function unlimited(raw) {
  const ss = sentences(raw);
  const said = ss.filter(s => UNLIMITED.test(s));
  return { said: said.length > 0, withSpeed: ss.some(s => speedsIn(s).length > 0), quotes: said.slice(0, 3) };
}

const WHEN = /(?:\d+\s*일|며칠|이틀|사흘|나흘|열흘|일주일|\d+\s*주|보름|중순|월말|말일|월초)\s*(?:만에|안에|이면|쯤|째|정도면|도 안|도 못|이 지나|만 지나|부터|까지)|(?:하루|매일|일)\s*(?:평균\s*)?\d+(?:\.\d+)?\s*(?:GB|기가|MB)\s*(?:씩|정도|를|을)?\s*(?:쓰|사용)/;
const GONE = /다 쓰|다 써|소진|바닥|동나|떨어지|남은|남지|버티|모자라/;

// 기본 데이터를 며칠 만에 다 쓰는지 말했을 법한 문장. 후보일 뿐이고, 답을 통째로 읽은 판정은 data/review.json 의 runout 에 둔다.
export function runoutHints(raw) {
  return sentences(raw).filter(s => WHEN.test(s) && GONE.test(s)).slice(0, 2).map(s => (s.length > 200 ? s.slice(0, 199) + '…' : s));
}

const NUM = String.raw`(\d+(?:\.\d+)?)`;
const PLAN_RES = [
  // 7GB+1Mbps, 15GB + 3Mbps, 11GB + 일 2GB + 3Mbps, 매일 2GB + 3Mbps, 2GB + 소진 후 400Kbps, 15GB 소진 후 3Mbps, 11GB 이후 5Mbps
  // 앞의 '일'은 '매일'의 줄임일 때만 읽는다. '이지모바일 100GB'의 끝 글자를 '일 100GB'로 읽지 않는다.
  new RegExp(`(?:(?<![가-힣])(매일|일))?\\s*${NUM}\\s*GB\\+?\\s*(?:\\+\\s*(?:매일|일)\\s*${NUM}\\s*GB\\s*)?(?:\\+|,|\\(|이후|에)?\\s*(?:(?:데이터\\s*)?(?:소진|다 쓴)\\s*(?:후|시|뒤)|이후)?\\s*(?:최대\\s*)?${NUM}\\s*(Mbps|Kbps)`, 'gi'),
  // 표: | 100GB | 5Mbps |
  new RegExp(`()${NUM}\\s*GB\\s*\\|\\s*()${NUM}\\s*(Mbps|Kbps)`, 'gi'),
];

// 한 줄에서 "기본 데이터 + 다 쓴 뒤 속도" 구성을 뽑는다. 값은 뽑지 않는다(할인 값, 합계, 정상가가 섞여 규칙으로 가릴 수 없다).
export function plans(line) {
  const out = [];
  for (const re of PLAN_RES) {
    for (const m of line.matchAll(re)) {
      if (/[~∼]\s*$/.test(line.slice(0, m.index))) continue; // "4.5GB ~ 7GB + 1Mbps" 같은 범위는 구성 하나가 아니다
      const speed = Number(m[4]) / (m[5].toLowerCase().startsWith('k') ? 1000 : 1);
      const sp = speed >= 1 ? speed + 'Mbps' : speed * 1000 + 'kbps';
      const key = m[1] ? `일${m[2]}GB+${sp}` : `${m[2]}GB${m[3] ? `+일${m[3]}GB` : ''}+${sp}`;
      if (!out.some(p => p.key === key)) out.push({ key, speed });
    }
    if (out.length) break;
  }
  return out;
}

export function sentenceId(answerId, text, speed) { return hash(`${answerId}|${speed}|${text}`); }

// GenRank.com API의 /questions/{slug}/results 응답(질문×주) 여러 건에서 답, 속도 문장, 요금제 구성을 뽑는다.
export function extract(raw) {
  const questions = {}, models = {}, answers = [], claimRows = [], planRows = [], weeks = new Set();
  for (const r of raw) {
    const q = r.question.slug, week = r.week_start;
    questions[q] = r.question.text; weeks.add(week);
    for (const m of r.models) models[m.model_id] = m.name;
    for (const x of r.responses) {
      if (x.status !== 'ok' || !x.response_text) continue;
      const id = `${q}|${week}|${x.model_id}`;
      const u = unlimited(x.response_text);
      const names = x.entities.map(e => e.name).sort((a, b) => b.length - a.length);
      const days = u.withSpeed ? runoutHints(x.response_text) : [];
      answers.push({ id, q, week, model: x.model_id, unlimited: u.said, withSpeed: u.withSpeed, unlimitedQuote: u.said && !u.withSpeed ? u.quotes[0] : undefined, days: days.length ? days : undefined });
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
  return { weeks: [...weeks].sort(), questions, models, answers, claims: claimRows, plans: planRows };
}

// 원문을 다시 받지 않은 주는 전에 뽑아 둔 것을 그대로 둔다(자동 갱신은 새 주만 받는다).
// 언제 받았든 순서가 같도록 질문, 주 순으로 놓는다. 화면에 먼저 보이는 인용문이 받은 차례에 따라 바뀌지 않는다.
export function merge(old, fresh) {
  const keep = w => !fresh.weeks.includes(w), wk = id => id.split('|')[1];
  const key = id => id.split('|').slice(0, 2).join('_'), order = (rows, id) => rows.map((r, i) => [key(id(r)), i, r]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1])).map(x => x[2]);
  return {
    weeks: [...new Set([...old.weeks, ...fresh.weeks])].sort(),
    questions: { ...old.questions, ...fresh.questions }, models: { ...old.models, ...fresh.models },
    answers: order([...old.answers.filter(a => keep(a.week)), ...fresh.answers], a => a.id),
    claims: order([...old.claims.filter(c => keep(wk(c.a))), ...fresh.claims], c => c.a),
    plans: order([...old.plans.filter(p => keep(wk(p.a))), ...fresh.plans], p => p.a),
  };
}
