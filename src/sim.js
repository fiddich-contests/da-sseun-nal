// 화면 없이도 돌릴 수 있는 계산만 모았다(브라우저와 node 테스트가 같이 쓴다).

export const SPEEDS = [0.4, 1, 3, 5];

// 사진 여러 장을 차례로 받을 때, 받은 바이트로 장마다 몇 줄까지 그릴 수 있는지(0~1).
export function photoRows(photos, bytes) {
  let left = bytes;
  return photos.map(p => {
    const got = Math.max(0, Math.min(p.bytes, left)); left -= p.bytes;
    let n = 0; while (n < p.rows.length && p.rows[n] <= got) n++;
    return n / p.rows.length;
  });
}

// 받은 바이트로 영상을 몇 초까지 틀 수 있는지. need[i]는 i/10초 장면까지 필요한 바이트다.
export function bufferedSeconds(video, bytes) {
  if (bytes >= video.bytes) return video.seconds;
  let lo = 0, hi = video.need.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (video.need[mid] <= bytes) lo = mid + 1; else hi = mid; }
  return Math.min(video.seconds, lo / 10);
}

// 영상을 처음부터 끝까지 볼 때 걸리는 시간과 멈춘 횟수. 2초 치가 모이면 틀고, 받은 데까지 다 보면 멈춘다.
export function playback(video, mbps, step = 0.02) {
  let t = 0, p = 0, play = false, stalls = 0;
  while (p < video.seconds && t < 600) {
    t += step;
    const buf = bufferedSeconds(video, t * mbps * 125000);
    if (play) { p += step; if (p < video.seconds && p >= buf) { p = buf; play = false; stalls++; } }
    else if (buf >= video.seconds || buf - p >= 2) play = true;
  }
  return { seconds: Math.round(t * 10) / 10, stalls };
}

// 참은 시간에서 필요한 속도를 구한다. 끝까지 기다렸으면 그 속도가 곧 참는 속도다.
export function needMbps(totalBytes, seconds, speed, waited) {
  return waited ? speed : totalBytes * 8 / seconds / 1e6;
}

export function verdicts(need) { return SPEEDS.map(speed => ({ speed, ok: speed >= need - 1e-9 })); }

// 하루 종일 일정 하나가 든 달력 파일. 쉼표와 쌍반점은 달력 파일 규칙대로 역빗금을 붙인다.
function allDay(date, label, summary, description, now) {
  const day = d => d.toISOString().slice(0, 10).replace(/-/g, ''), text = s => s.replace(/([\\,;])/g, '\\$1');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//da-sseun-nal//KO', 'BEGIN:VEVENT',
    `UID:${day(date)}-${encodeURIComponent(label)}@da-sseun-nal`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${day(date)}`, `DTEND;VALUE=DATE:${day(new Date(+date + 864e5))}`,
    `SUMMARY:${text(summary)}`, `DESCRIPTION:${text(description)}`,
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

// 할인이 끝나는 달 1일의 일주일 전에 하루 종일 일정을 넣는 달력 파일.
export function icsFor(label, startMonth, months, now = new Date()) {
  const [y, m] = startMonth.split('-').map(Number);
  const end = new Date(Date.UTC(y, m - 1 + months, 1));
  return allDay(new Date(end - 7 * 864e5), label, `알뜰폰 할인이 일주일 뒤 끝남 (${label})`,
    `${end.getUTCFullYear()}년 ${end.getUTCMonth() + 1}월부터 할인 전 요금이 나옵니다. 다 쓴 뒤 속도를 다시 확인하고 갈아탈지 정하세요.`, now);
}

// 빨대 굵기(px). 지름이 속도의 제곱근에 비례하면 단면적이 속도에 비례한다.
export const straw = v => Math.round(Math.sqrt(v) * 8 * 10) / 10;

// '15GB+3Mbps', '11GB+일2GB+3Mbps' 같은 구성 이름에서 기본 데이터(GB), 매일 주는 양(GB), 다 쓴 뒤 속도(Mbps)를 읽는다.
export function planParts(key) {
  const m = /^(\d+(?:\.\d+)?)GB(?:\+일(\d+(?:\.\d+)?)GB)?\+(\d+)(Mbps|kbps)$/.exec(key);
  return m ? { base: Number(m[1]), daily: Number(m[2] || 0), speed: Number(m[3]) / (m[4] === 'kbps' ? 1000 : 1) } : null;
}

// 'YYYY-MM' 달의 날 수와 1일의 요일(0이 일요일). 윤년 2월도 달력대로 나온다.
export function monthOf(ym) {
  const [y, m] = ym.split('-').map(Number);
  return { y, m, days: new Date(Date.UTC(y, m, 0)).getUTCDate(), first: new Date(Date.UTC(y, m - 1, 1)).getUTCDay() };
}

// 한국 시각으로 이번 달부터 n달 뒤까지의 'YYYY-MM' 목록. 둘째가 다음 달이다.
export function monthsFrom(now, n) {
  const k = new Date(+now + 9 * 3600e3);
  return Array.from({ length: n + 1 }, (_, i) => new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth() + i, 1)).toISOString().slice(0, 7));
}

// 입력 칸에 적힌 한 달 사용량(GB). 0에서 9,999 사이 숫자가 아니면 null.
export function readUse(v) {
  const s = String(v ?? '').trim().replace(',', '.'), n = Number(s);
  return s !== '' && n >= 0 && n <= 9999 ? Math.round(n * 10) / 10 : null;
}

// 한 달에 use GB를 날마다 같은 양으로 쓴다고 보고 기본 데이터가 바닥나는 날을 구한다. 기본 데이터는 매달 1일에 새로 채워진다고 본다.
// out 기본 데이터를 다 쓰는 날(그 달에 다 쓰지 않으면 0), fill[k-1] k일에 쓴 양 가운데 제 속도로 쓴 몫(0~1),
// slowFrom 과 slowDays 느린 속도가 섞이는 첫 날과 그런 날의 수, left 말일에 남는 기본 데이터(GB)
export function runOut({ base, daily }, use, days) {
  const u = use / days, E = 1e-9, fill = [];
  let out = 0;
  for (let k = 1; k <= days; k++) {
    const rest = Math.max(0, base - (k - 1) * u); // 그날 아침에 남은 기본 데이터
    const fast = rest >= u - E ? u : rest + Math.min(u - rest, daily); // 기본 데이터를 다 쓴 날부터 매일 주는 양을 쓴다
    fill.push(u > 0 ? Math.min(1, fast / u) : 1);
    if (!out && u > 0 && k * u >= base - E) out = k;
  }
  const slow = fill.map((f, i) => (f < 1 - E ? i + 1 : 0)).filter(Boolean);
  return { out, fill, slowFrom: slow[0] || 0, slowDays: slow.length, left: Math.max(0, base - use) };
}

// 그 속도가 붙은 구성 가운데 그 주 AI 답에 가장 많이 나온 것. 편수가 같으면 목록에서 앞선 것.
export function pickPlan(plans, speed, week) {
  return plans.filter(p => p.speed === speed).sort((a, b) => (b.byWeek[week] || 0) - (a.byWeek[week] || 0))[0] || plans[0];
}

// 손을 뗀 결과를 느림으로 읽어 준다: 그 속도에서 사진 여섯 장(bytes)이 다 뜨는 시간과, 손을 뗀 뒤 남은 시간.
export function slowWords(bytes, r) {
  const full = Math.round(bytes * 8 / r.speed / 1e5) / 10, rest = Math.round((full - r.t) * 10) / 10;
  if (r.waited) return '사진 여섯 장이 다 뜨는 시간입니다.';
  return rest > 0 ? `사진 여섯 장이 다 뜨는 ${full.toFixed(1)}초까지 ${rest.toFixed(1)}초 남았습니다.` : `사진 여섯 장이 다 뜨는 데는 ${full.toFixed(1)}초입니다.`;
}

// 날짜 계산을 문장으로 옮긴다. head 는 굵게 적는 줄, tail 은 그 뒤 설명, short 는 목록에 적는 짧은 말. plan 은 { key, label }.
export function runOutWords(plan, use, ym) {
  const p = planParts(plan.key), { m, days } = monthOf(ym), r = runOut(p, use, days);
  const sp = p.speed < 1 ? p.speed * 1000 + 'kbps' : p.speed + 'Mbps', left = r.left < 1 ? Math.round(r.left * 1024) + 'MB' : Math.round(r.left * 10) / 10 + 'GB';
  let head, tail, short;
  if (!r.out) {
    head = `${plan.label}는 ${m}월에 다 쓰지 않습니다.`; tail = `기본 데이터가 ${left} 남고 ${sp}로 느려지는 날이 없습니다.`; short = `${m}월에는 다 쓰지 않음, ${left} 남음`;
  } else if (p.daily) {
    head = `${plan.label}의 기본 ${p.base}GB는 ${m}월 ${r.out}일에 다 씁니다.`;
    tail = r.slowDays ? `${r.slowFrom}일부터 ${r.slowDays}일 동안은 매일 ${p.daily}GB를 쓴 뒤에 ${sp}입니다.` : `그 뒤로는 매일 주는 ${p.daily}GB 안에서 쓰니 ${sp}로 느려지는 날이 없습니다.`;
    short = `${m}월 ${r.out}일에 기본 ${p.base}GB를 다 씀, ${r.slowDays ? `${r.slowDays}일은 매일 ${p.daily}GB 뒤 ${sp}` : '느려지는 날 없음'}`;
  } else if (r.out < days) {
    head = `${plan.label}는 ${m}월 ${r.out}일에 다 씁니다.`; tail = `남은 ${days - r.out}일은 ${sp}입니다.`; short = `${m}월 ${r.out}일에 다 씀, 남은 ${days - r.out}일은 ${sp}`;
  } else {
    head = `${plan.label}는 ${m}월 ${days}일, 말일에 ${r.slowDays ? '' : '딱 맞게 '}다 씁니다.`; tail = r.slowDays ? `그날 남은 시간만 ${sp}입니다.` : `${sp}로 느려지는 날이 없습니다.`; short = `${m}월 ${days}일(말일)에 다 씀`;
  }
  return { ...r, days, m, speed: p.speed, sp, daily: p.daily, base: p.base, rest: left, head, tail, short };
}

// 다시 열었을 때 맨 먼저 보일 말: 이번 달(한국 시각)에 다 쓰는 날과 오늘부터 남은 날. 그날이 지났으면 다음 달 날짜도 적는다.
// ym 은 달력에 담을 달이고, 담을 날이 없으면 null 이다.
export function againWords(plan, use, now = new Date()) {
  const [ym, next] = monthsFrom(now, 1), today = new Date(+now + 9 * 3600e3).getUTCDate(), w = runOutWords(plan, use, ym), left = w.out - today;
  if (!w.out) return { ym: null, head: '이번 달에는 다 쓰지 않습니다', tail: `말일에 ${w.rest} 남음` };
  const on = `${w.m}월 ${w.out}일`;
  if (left < 0) {
    const n = runOutWords(plan, use, next);
    return { ym: n.out ? next : null, head: `이번 달은 ${on}에 다 썼습니다`, tail: n.out ? `다음 달은 ${n.m}월 ${n.out}일` : '다음 달에는 다 쓰지 않음' };
  }
  const after = w.daily ? (w.slowDays ? `그 뒤 매일 ${w.daily}GB 다음은 ${w.sp}` : `그 뒤 매일 ${w.daily}GB 안`) : w.out < w.days ? `그 뒤 ${w.days - w.out}일은 ${w.sp}` : '그날이 말일';
  return { ym, head: left ? `이번 달은 ${on}에 다 씁니다` : `오늘(${on}) 다 씁니다`, tail: `${left ? `${left}일 남음, ` : ''}${after}` };
}

// 지난번에 본 주에는 없다가 이번 주 AI 답에 나온 구성의 수
export const newPlans = (plans, seen, week) => plans.filter(p => p.byWeek[week] > 0 && !(p.byWeek[seen] > 0)).length;

// 한 달 달력. 칸에 찬 물의 높이는 그날 제 속도로 쓴 몫이고, 느린 속도가 섞이는 날에는 그 속도 굵기의 물줄기가 선다.
export function calendar(plan, use, ym) {
  const w = runOutWords(plan, use, ym), { y, first } = monthOf(ym);
  const cell = (f, i) => `<span class="${['d', f < 1 - 1e-9 && 's', i + 1 === w.out && 'out'].filter(Boolean).join(' ')}" style="--f:${Math.round(f * 100)}%">${i + 1}</span>`;
  return `<div class="cal" role="img" aria-label="${y}년 ${w.m}월 달력. ${w.head} ${w.tail}" style="--d:${straw(w.speed)}px">${[...'일월화수목금토'].map(d => `<span class="h">${d}</span>`).join('')}${'<span></span>'.repeat(first)}${w.fill.map(cell).join('')}</div>`;
}

// 기본 데이터를 다 쓰는 날에 하루 종일 일정을 넣는 달력 파일. 다 쓰지 않는 달이면 null.
export function dayIcs(plan, use, ym, url, now = new Date()) {
  const w = runOutWords(plan, use, ym), { y, m } = monthOf(ym);
  if (!w.out) return null;
  return allDay(new Date(Date.UTC(y, m - 1, w.out)), plan.label, `데이터 다 쓰는 날 (${plan.label})`,
    `한 달 ${use}GB를 날마다 같은 양으로 쓴다고 계산한 날짜입니다. ${w.head} ${w.tail} 지난달 사용량을 넣어 다시 계산하기: ${url}`, now);
}

// 결과를 주소 값으로만 주고받는다(서버 없음). t 참은 초, s 속도, w 끝까지 기다렸는지, b 답일 때 처음 보낸 사람의 초.
export function shareQuery(r, back) {
  return `t=${r.t}&s=${r.speed}${r.waited ? '&w=1' : ''}${back != null ? `&b=${back}` : ''}`;
}

// 주소 값은 남이 쓴 것이므로 숫자와 범위를 확인하고, 맞지 않으면 버린다.
export function readShare(search) {
  const q = new URLSearchParams(search), t = Number(q.get('t')), speed = Number(q.get('s'));
  if (!q.has('t') || !(t >= 0.3 && t <= 600) || !SPEEDS.includes(speed)) return null;
  const b = Number(q.get('b'));
  return { t: Math.round(t * 10) / 10, speed, waited: q.get('w') === '1', back: q.has('b') && b >= 0.3 && b <= 600 ? Math.round(b * 10) / 10 : null };
}

// 이번 주 AI 답에 나온 구성 목록. 페이지를 만들 때와, 브라우저가 data/latest.json 을 받았을 때 같은 틀로 그린다.
// 구성이 하나도 없을 때의 안내는 첫 HTML에 있는 #week-empty 가 맡는다.
export function weekBlock(j) {
  const day = w => `${Number(w.slice(5, 7))}월 ${Number(w.slice(8))}일`;
  const rows = j.plans.filter(p => p.byWeek[j.week] > 0).sort((a, b) => b.byWeek[j.week] - a.byWeek[j.week]);
  const list = rows.map(p => `<li><a href="plan/${p.slug}/"><strong>${p.label}</strong><span><b>${p.byWeek[j.week]}편</b>${j.prev ? `, 지난주 ${p.byWeek[j.prev] || 0}편` : ''}</span></a><a class="q" href="${p.url}">GenRank.com 질문</a></li>`).join('');
  return `<h2>이번 주(${day(j.week)}) AI 답 ${j.weekAnswers}편에 나온 구성</h2><ul class="rows">${list}</ul>`;
}
