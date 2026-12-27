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

// 할인이 끝나는 달 1일의 일주일 전에 하루 종일 일정을 넣는 달력 파일.
export function icsFor(label, startMonth, months, now = new Date()) {
  const [y, m] = startMonth.split('-').map(Number);
  const end = new Date(Date.UTC(y, m - 1 + months, 1));
  const day = d => d.toISOString().slice(0, 10).replace(/-/g, '');
  const remind = new Date(end - 7 * 864e5), next = new Date(+remind + 864e5);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//da-sseun-nal//KO', 'BEGIN:VEVENT',
    `UID:${day(remind)}-${encodeURIComponent(label)}@da-sseun-nal`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`,
    `DTSTART;VALUE=DATE:${day(remind)}`, `DTEND;VALUE=DATE:${day(next)}`,
    `SUMMARY:알뜰폰 할인이 일주일 뒤 끝남 (${label})`,
    `DESCRIPTION:${end.getUTCFullYear()}년 ${end.getUTCMonth() + 1}월부터 할인 전 요금이 나옵니다. 다 쓴 뒤 속도를 다시 확인하고 갈아탈지 정하세요.`,
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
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
export function weekBlock(j) {
  const day = w => `${Number(w.slice(5, 7))}월 ${Number(w.slice(8))}일`;
  const rows = j.plans.filter(p => p.byWeek[j.week] > 0).sort((a, b) => b.byWeek[j.week] - a.byWeek[j.week]);
  const list = rows.map(p => `<li><a href="plan/${p.slug}/">${p.label}</a> <b>${p.byWeek[j.week]}편</b>${j.prev ? ` <span class="note">지난주 ${p.byWeek[j.prev] || 0}편</span>` : ''} <a class="note" href="https://www.genrank.com/ko-kr/q/${p.q}">GenRank.com 질문</a></li>`).join('');
  return `<h3>이번 주(${day(j.week)}) AI 답 ${j.weekAnswers}편에 나온 구성</h3>` + (rows.length ? `<ul class="week">${list}</ul>` : `<p>이번 주 AI 답에는 다 쓴 뒤 속도가 적힌 구성이 없습니다. 지난 주까지의 구성은 아래에 있습니다.</p>`);
}
