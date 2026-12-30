// 다 쓴 날: 고른 속도로 받았다면 지금까지 도착했을 바이트만큼만 사진과 영상을 보여 준다.
// 사진은 파일 안 줄마다의 실제 바이트 위치(D.photos[].rows), 영상은 0.1초마다 필요한 바이트(D.videos[].need)를 쓴다.
import { SPEEDS, photoRows, bufferedSeconds, needMbps, verdicts, icsFor, shareQuery, readShare, weekBlock, readUse, slowWords, runOutWords, againWords, newPlans, calendar, dayIcs, monthsFrom, pickPlan } from './sim.js';

const D = JSON.parse(document.getElementById('d').textContent);
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const KEY = 'dasseunnal:1';
const store = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
let kept = true; // 저장을 막은 브라우저에서는 남는다고 말하지 않는다
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { kept = false; } };
const seen = store.seen || (store.result && store.result.week); // 지난번에 본 측정 주
const LABEL = { 0.4: '400kbps', 1: '1Mbps', 3: '3Mbps', 5: '5Mbps' };
const TOTAL = D.photos.reduce((a, p) => a + p.bytes, 0);
const mb = b => (b / 1e6).toFixed(2) + 'MB';
const sec = t => t.toFixed(1) + '초';
const dur = t => (t >= 60 ? `${Math.floor(t / 60)}분 ${Math.round(t % 60)}초` : sec(t));
const mbps = n => (n >= 10 ? Math.round(n) : n.toFixed(1)) + 'Mbps';
// 필요한 속도가 1.05처럼 고를 수 있는 속도를 살짝 넘으면 '1.0Mbps가 필요한데 1Mbps는 못 참는다'로 읽히지 않게 둘째 자리까지 올려 적는다
const needText = n => (SPEEDS.includes(Number(n.toFixed(1))) && n > Number(n.toFixed(1)) ? (Math.ceil(n * 100) / 100).toFixed(2) + 'Mbps' : mbps(n));
const week = w => `${Number(w.slice(5, 7))}월 ${Number(w.slice(8))}일`;

const tiles = $$('.tiles img'), video = $('.stage video'), clock = $('#clock'), state = $('#state'), hold = $('#hold'), result = $('#result'), verdict = $('#verdict'), why = $('#why');
const st = { speed: 1, item: 'photos', t0: 0, raf: 0, hold: false, done: true, m: null, last: 0 };
const use = $('#use'), ymSel = $('#ym'), planSel = $('#plan');
const mineView = $('#mine-view'), mineImg = mineView.querySelector('img');
let mine = null; // 내가 고른 사진: { bytes, url, raw }. raw 는 브라우저가 그리지 못하는 형식
// 주소로 받은 다른 사람의 결과. back이 있으면 내가 보낸 링크에 대한 답이다.
const from = readShare(location.search);
if (from) from.need = needMbps(TOTAL, from.t, from.speed, from.waited);
const again = !from && !!store.result; // 이 기기에서 전에 재 본 사람이 다시 열었다

function select(group, attr, value) {
  for (const b of $$(`${group} button`)) b.setAttribute('aria-checked', String(b.dataset[attr] === String(value)));
}

function start() {
  cancelAnimationFrame(st.raf);
  st.t0 = st.last = performance.now(); st.done = false;
  if (st.item === 'mine' && !mine) st.item = 'photos';
  const v = D.videos[st.item], own = st.item === 'mine';
  $('.tiles').hidden = !!v || own; video.hidden = !v; mineView.hidden = !own;
  const long = own ? mine.bytes / (st.speed * 125000) : 0; // 아주 큰 파일은 걸릴 시간을 먼저 알린다
  $('#mine-long').hidden = long <= 120;
  if (long > 120) { $('#mine-size').textContent = mb(mine.bytes); $('#mine-min').textContent = dur(long); }
  if (v) {
    st.m = { p: 0, play: false, started: false, stalls: 0, waited: 0 };
    if (!video.src.endsWith(v.file)) video.src = 'media/' + v.file;
    video.pause(); try { video.currentTime = 0; } catch { /* 아직 머리 정보를 못 받았다 */ }
  } else { video.pause(); }
  hold.style.setProperty('--p', 0);
  st.raf = requestAnimationFrame(frame);
}

function frame(now) {
  const t = (now - st.t0) / 1000, dt = (now - st.last) / 1000; st.last = now;
  const bytes = t * st.speed * 125000;
  const v = D.videos[st.item];
  if (st.item === 'mine') {
    // 내 사진: 줄마다의 바이트 위치를 모르므로 받은 비율만큼 위에서부터 보여 준다. 그리지 못하는 형식이면 물이 아래에서 차오른다.
    const done = bytes >= mine.bytes, shown = done ? mine.bytes / (st.speed * 125000) : t, rest = (1 - Math.min(1, bytes / mine.bytes)) * 100;
    mineView.style.clipPath = mine.raw ? `inset(${rest}% 0 0 0)` : `inset(0 0 ${rest}% 0)`;
    clock.innerHTML = `${shown.toFixed(1)}<small>초</small>`;
    state.textContent = done ? `${LABEL[st.speed]}로 내 사진 한 장(${mb(mine.bytes)})이 뜨는 데 ${dur(shown)}`
      : mine.raw ? `그리지 못하는 형식이라 물로 대신합니다. ${mb(bytes)} / ${mb(mine.bytes)}` : `${LABEL[st.speed]}로 내 사진 받는 중 ${mb(bytes)} / ${mb(mine.bytes)}`;
    if (done) return finish(shown, false);
  } else if (!v) {
    const done = bytes >= TOTAL;
    const shown = done ? TOTAL / (st.speed * 125000) : t;
    const rows = photoRows(D.photos, bytes);
    tiles.forEach((img, i) => { img.style.clipPath = `inset(0 0 ${(1 - rows[i]) * 100}% 0)`; });
    clock.innerHTML = `${shown.toFixed(1)}<small>초</small>`;
    hold.style.setProperty('--p', Math.min(1, bytes / TOTAL));
    const failed = tiles.some(img => img.complete && !img.naturalWidth), missing = failed || tiles.some(img => !img.complete);
    state.textContent = failed && t > 1.5 ? '사진을 받지 못했습니다. 연결을 확인하고 화면을 눌러 다시 받아 주세요.'
      : missing && (done || t > 1.5) ? `지금 쓰는 회선이 ${LABEL[st.speed]}보다 느려서 사진이 아직 덜 왔습니다.${done ? ` ${LABEL[st.speed]}라면 ${sec(shown)}에 다 뜹니다.` : ''}`
      : done ? `${LABEL[st.speed]}로 사진 6장(${mb(TOTAL)})이 뜨는 데 ${sec(shown)}` : `${LABEL[st.speed]}로 받는 중 ${mb(Math.min(bytes, TOTAL))} / ${mb(TOTAL)}`;
    if (done && (failed || !missing)) return finish(shown, true); // 실제 사진이 덜 왔으면 올 때까지 안내를 띄워 둔다
  } else {
    const m = st.m, buf = bufferedSeconds(v, bytes);
    if (m.play) {
      m.p += dt;
      if (m.p >= v.seconds) { m.p = v.seconds; }
      else if (m.p >= buf) { m.p = buf; m.play = false; m.stalls++; video.pause(); }
    } else {
      if (m.started) m.waited += dt;
      if (buf >= v.seconds || buf - m.p >= 2) { m.play = true; m.started = true; video.play().catch(() => {}); }
    }
    if (m.play && Math.abs(video.currentTime - m.p) > 0.5) { try { video.currentTime = m.p; } catch { /* 준비 전 */ } }
    clock.innerHTML = `${t.toFixed(1)}<small>초</small>`;
    const head = `${LABEL[st.speed]}로 ${st.item}p 영상(초당 ${v.mbps}Mbps)`;
    if (m.p >= v.seconds) {
      video.pause();
      state.textContent = `${head} ${v.seconds}초를 보는 데 ${sec(t)}, 중간에 ${m.stalls}번 멈춤`;
      return finish(t, false);
    }
    state.textContent = !m.started ? `${head} 받는 중, 아직 시작 전` : m.play ? `${head} 재생 중, 지금까지 ${m.stalls}번 멈춤` : `${head} 멈춤, 다음 장면을 받는 중`;
  }
  st.raf = requestAnimationFrame(frame);
}

function finish(t, photos) {
  st.done = true;
  if (st.hold && photos) { st.hold = false; record(t, true); }
}

// 꾹 누르기: 지금 속도로 사진 6장을 처음부터 받는다. 다 뜨기 전에 손을 떼면 그 시각이 "참은 시간"이다.
function press(e) {
  if (st.hold) return;
  e.preventDefault();
  st.hold = true; st.item = 'photos'; select('.items', 'item', 'photos');
  verdict.hidden = true;
  hold.querySelector('span').innerHTML = '기다리는 중<small>못 참겠으면 손을 떼세요</small>';
  start();
}
function release() {
  if (!st.hold) return;
  st.hold = false;
  const t = (performance.now() - st.t0) / 1000;
  cancelAnimationFrame(st.raf); st.done = true;
  if (t < 0.3) { state.textContent = '짧게 눌렀습니다. 꾹 누른 채로 기다려 보세요.'; resetHold(); return; }
  state.textContent = `${sec(t)}에 멈춤. ${mb(Math.min(TOTAL, t * st.speed * 125000))} / ${mb(TOTAL)}까지 받았습니다.`;
  record(t, false);
}
function resetHold() { hold.querySelector('span').innerHTML = `${from && !from.back ? '꾹 눌러 내 참는 시간 재기' : '꾹 누르고 기다리기'}<small>못 참겠으면 손을 떼세요</small>`; }
function record(t, waited) {
  store.result = { t: Math.round(t * 10) / 10, speed: st.speed, waited, need: needMbps(TOTAL, t, st.speed, waited), week: D.latest };
  delete store.plan; // 새로 쟀으면 날짜 계산은 방금 나온 참는 속도의 구성부터 보여 준다
  save(); resetHold(); render(true);
  if (navigator.vibrate) navigator.vibrate(30);
}

// 결과 한 건을 문장으로. 느림이 먼저다: 참은 시간과 속도(head), 여섯 장이 다 뜨는 시간(slow), 참는 속도(floor), 그 시간에 맞추려면 필요한 속도(need).
// who는 '' (나) 또는 '받은 사람'.
function words(r, who) {
  const v = verdicts(r.need), ok = v.filter(x => x.ok).map(x => LABEL[x.speed]), no = v.filter(x => !x.ok).map(x => LABEL[x.speed]), by = who ? who + '은 ' : '';
  return {
    head: r.waited ? `${by}${LABEL[r.speed]}로 ${sec(r.t)}를 끝까지 기다렸습니다.` : `${by}${LABEL[r.speed]}에서 ${sec(r.t)}에 손을 뗐습니다.`,
    slow: slowWords(TOTAL, r),
    floor: r.waited ? `${LABEL[r.speed]}는 참는 속도입니다.${who || r.speed === 0.4 ? '' : ' 더 느린 빨대를 골라 다시 눌러 보세요.'}`
      : ok.length ? `${no.length ? no.join(', ') + '는 못 참고 ' : ''}${ok[0]}부터 참습니다.` : '5Mbps도 느리게 느낍니다.',
    need: r.waited ? '' : `사진 여섯 장이 그 안에 뜨려면 <span class="nb">${needText(r.need)}</span>가 필요합니다.`, // 줄 끝에서 '1.'과 '1Mbps'로 갈리지 않게 한다
    least: ok[0] || '5Mbps',
  };
}

// 사진 자리 안에 바로 뜨는 결과. 손을 뗀 순간과, 답으로 온 링크를 열었을 때 보인다.
function showVerdict(html) { verdict.innerHTML = html; verdict.hidden = false; }

function render(justNow) {
  const r = store.result, reply = from && from.back ? from : null, invite = from && !from.back ? from : null;
  const send = invite ? '내 결과 돌려보내기' : '이 느림을 가족에게 보내기'; // 받은 사람 화면은 내가 잰 속도로 차오른다
  const shown = reply || r; // 요금제를 가르는 기준: 답으로 온 결과가 있으면 그 사람, 없으면 나
  // 받은 사람에게는 부탁하는 말만 보인다. 보낸 사람의 시간을 먼저 보면 따라 하게 되므로 손을 뗀 뒤 결과에서만 보여 준다.
  if (invite) why.innerHTML = `요금제를 <b>이 속도</b>로 바꿔도 괜찮은지 눌러서 알려 주세요.`;
  else why.innerHTML = `알뜰폰 요금제의 '다 쓰면 <b>${LABEL[st.speed]}</b>'가 이 속도입니다.`;

  if (justNow && r) {
    const w = words(r, '');
    showVerdict(`<strong>${w.head}</strong><p>${invite ? `보낸 사람은 ${sec(invite.t)}였습니다. ` : ''}${w.slow}<br>${w.floor}</p><div class="acts"><button class="act on" data-do="share">${send}</button><a class="act" href="#plans">이 속도로 요금제 가르기</a></div>`);
  } else if (reply && !justNow) {
    const w = words(reply, '받은 사람');
    showVerdict(`<strong>${w.head}</strong><p>내가 보낼 때는 ${sec(reply.back)}였습니다. ${w.slow}<br>${w.floor}</p><div class="acts"><a class="act on" href="#plans">받은 사람이 참는 속도로 요금제 가르기</a></div>`);
  }

  let html = '';
  if (r) {
    const w = words(r, '');
    html += `<strong>${w.head} ${w.floor}</strong>${w.need && `<p class="note">${w.need}</p>`}<div class="acts"><button class="act" data-do="share">${send}</button><button class="act" data-do="ask" data-floor="${w.least}">AI에게 다시 물을 문장 복사</button></div>`;
  }
  if (reply) { const w = words(reply, '받은 사람'); html += `<p>${w.head} ${w.floor} 아래 요금제는 받은 사람이 참는 속도로 갈랐습니다.</p>`; }
  const saved = Object.entries(store.saved || {});
  if (saved.length) {
    html += '<h3>담아 둔 구성</h3><ul class="rows">' + saved.map(([key, s]) => {
      const p = D.plans.find(x => x.key === key); if (!p) return '';
      const now = p.byWeek[D.latest] || 0, then = p.byWeek[s.week] || 0;
      const moved = s.week === D.latest ? `이번 주(${week(D.latest)}) AI 답 ${now}편` : `이번 주(${week(D.latest)}) AI 답 ${now}편, 담은 주(${week(s.week)})에는 ${then}편`;
      return `<li><a href="plan/${p.slug}/"><strong>${p.label}</strong><span>${moved}</span></a><a class="q" href="${p.url}">GenRank.com 질문</a></li>`;
    }).join('') + '</ul>';
  }
  result.innerHTML = html;

  for (const el of $$('.tier')) {
    const ok = shown ? Number(el.dataset.speed) >= shown.need - 1e-9 : null;
    el.classList.toggle('ok', ok === true);
    el.querySelector('em').textContent = ok === null ? '' : `${reply ? '받은 사람이 ' : ''}${ok ? '참는 속도' : '못 참는 속도'}`;
  }
  for (const b of $$('.straws button')) {
    if (shown) b.dataset.ok = String(Number(b.dataset.speed) >= shown.need - 1e-9); else delete b.dataset.ok;
  }
  $$('[data-save]').forEach(b => { const on = !!(store.saved || {})[b.dataset.save]; b.classList.toggle('on', on); b.textContent = on ? '담아 둠, 누르면 뺌' : '담아 두기'; });
  drawCalc(shown, !!reply);
}

// 날짜 계산에 쓸 구성: 직접 고른 것이 있으면 그것, 없으면 참는 가장 느린 속도(잰 적이 없으면 지금 고른 속도)가 붙은 구성 가운데 이번 주 AI 답에 가장 많이 나온 것.
function planNow(shown) {
  const floor = shown ? (verdicts(shown.need).find(v => v.ok) || { speed: 5 }).speed : st.speed;
  return D.plans.find(p => p.key === store.plan) || pickPlan(D.plans, floor, D.latest);
}

// 날짜 계산기: 한 달 사용량, 달, 구성으로 문장과 달력을 다시 그린다. 처음 그림과 안내 문구는 첫 HTML에 있다.
function drawCalc(shown, reply) {
  const u = readUse(use.value), plan = planNow(shown), bad = u === null, ok = v => v >= shown.need - 1e-9;
  planSel.value = plan.key;
  for (const g of $$('#plan optgroup')) g.label = `다 쓰면 ${LABEL[g.dataset.speed]}${shown ? (ok(Number(g.dataset.speed)) ? ', 참는 속도' : ', 못 참는 속도') : ''}`;
  $('#calc').classList.toggle('bad', bad); $('#date-bad').hidden = !bad;
  $('#next').hidden = bad || !shown || again; // 다시 연 사람에게는 같은 말이 사진 바로 아래(#again)에 있다
  if (again) drawAgain(plan, bad ? readUse(store.use) ?? readUse(use.defaultValue) : u);
  if (bad) { $('#day-none').hidden = true; return; }
  const w = runOutWords(plan, u, ymSel.value);
  $('#next p').textContent = `한 달 ${u}GB를 쓰면 ${w.m}월${w.out ? ` ${w.out}일에 ${w.daily ? `기본 ${w.base}GB를 ` : ''}다 씁니다` : '에는 다 쓰지 않습니다'}.`;
  $('#next .note').textContent = `${plan.label} 구성입니다. ${w.tail}`;
  $('#keep').hidden = !store.result || !kept;
  $('#date strong').textContent = w.head; $('#date span').textContent = w.tail;
  $('#date-ok').textContent = shown ? `${w.sp}는 ${reply ? '받은 사람이 ' : ''}${ok(w.speed) ? '참는' : '못 참는'} 속도입니다.` : '';
  $('#cal').innerHTML = calendar(plan, u, ymSel.value);
  for (const b of $$('#next [data-do=day],#calc [data-do=day]')) { b.hidden = !w.out; b.textContent = '이 날을 달력에 담기'; }
  $('#day-none').hidden = !!w.out;
  for (const el of $$('[data-when]')) { const p = D.plans.find(x => x.key === el.dataset.when); if (p) el.textContent = runOutWords(p, u, ymSel.value).short; }
}
// 다시 열었을 때 사진 바로 아래: 이번 달에 다 쓰는 날과 남은 날, 지난번에 정한 값, 그 뒤 새로 들어온 주.
function drawAgain(plan, u) {
  const a = againWords(plan, u), box = $('#again'), day = box.querySelector('[data-do=day]'), floor = verdicts(store.result.need).find(v => v.ok), late = !!seen && seen < D.latest;
  box.querySelector('strong').textContent = a.head; box.querySelector('span').textContent = a.tail;
  day.hidden = !a.ym; day.dataset.ym = a.ym || ''; day.textContent = '달력에 담기';
  $('#again-from').textContent = `지난번 값: ${plan.label}, 한 달 ${u}GB${floor ? '' : ', 5Mbps도 느림'}`;
  $('#again-week').hidden = !late;
  if (late) { const n = newPlans(D.plans, seen, D.latest); $('#again-week a').textContent = `${week(D.latest)} 주 답에 지난번에 없던 구성 ${n ? n + '개' : '없음'}`; }
  document.documentElement.classList.add('again'); document.documentElement.classList.toggle('news', late);
  box.classList.add('on');
}
const redraw = () =>drawCalc(from && from.back ? from : store.result, !!(from && from.back));

function download(text, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' }));
  a.download = name; a.click();
}

async function act(b) {
  const r = store.result;
  if (b.dataset.do === 'share') {
    const invite = from && !from.back;
    const url = `${location.origin}${location.pathname}?${shareQuery(r, invite ? from.t : null)}`;
    const text = invite
      ? `나는 ${LABEL[r.speed]}에서 ${sec(r.t)}${r.waited ? '를 끝까지 기다렸어' : '에 손을 뗐어'}. 내가 참는 속도로 요금제를 골라 줘.`
      : `요금제를 이 속도(다 쓰면 ${LABEL[r.speed]})로 바꿔도 괜찮은지 봐 줘. 사진이 뜰 때까지 꾹 누르고 있다가 못 참겠으면 손을 떼면 돼.`; // 내 시간은 적지 않는다. 먼저 보면 따라 하게 된다
    try { if (navigator.share) await navigator.share({ title: '다 쓴 날', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); b.textContent = '주소를 복사했습니다'; } } catch (e) { if (e.name !== 'AbortError') prompt('아래 주소를 복사해 보내세요', url); }
  } else if (b.dataset.do === 'ask') {
    const text = `알뜰폰 요금제를 추천해 줘. 기본 데이터를 다 쓴 뒤 속도가 ${b.dataset.floor} 이상인 것만, 다 쓴 뒤 속도를 숫자로 적고, 할인이 끝난 뒤 요금과 할인이 끝나는 달도 같이 알려 줘.`;
    try { await navigator.clipboard.writeText(text); b.textContent = '복사했습니다. AI에게 붙여 넣으세요'; } catch { prompt('아래 문장을 복사하세요', text); }
  } else if (b.dataset.save) {
    store.saved = store.saved || {};
    if (store.saved[b.dataset.save]) delete store.saved[b.dataset.save]; else store.saved[b.dataset.save] = { week: D.latest };
    save(); render();
  } else if (b.dataset.do === 'ics') {
    const box = b.closest('.row'), ym = box.querySelector('input').value, months = Number(box.querySelector('select').value);
    if (!ym) { box.querySelector('input').focus(); return; }
    download(icsFor(b.dataset.label, ym, months), 'halin-kkeut.ics');
    b.textContent = '달력 파일을 만들었습니다';
  } else if (b.dataset.do === 'day') {
    const ics = dayIcs(planNow(from && from.back ? from : r), readUse(use.value) ?? readUse(store.use) ?? readUse(use.defaultValue), b.dataset.ym || ymSel.value, `${location.origin}${location.pathname}#plans`);
    if (ics) { download(ics, 'da-sseun-nal.ics'); b.textContent = '달력 파일을 만들었습니다'; }
  } else if (b.dataset.plan) { store.plan = b.dataset.plan; save(); redraw(); $('#calc').scrollIntoView({ block: 'start' }); }
  else if (b.dataset.do === 'line') { measure(b); }
  else if (b.dataset.try) { const [s, i] = b.dataset.try.split(','); setSpeed(Number(s)); setItem(i); $('#stage').scrollIntoView({ block: 'center' }); }
}

// 지금 쓰는 회선: 가장 큰 영상 파일을 저장된 것 없이 다시 받아 5초까지 잰다.
async function measure(b) {
  const out = $('#line-out'), v = D.videos[1080];
  b.disabled = true; out.textContent = '재는 중입니다. 5초쯤 걸립니다.';
  try {
    const ctl = new AbortController(), res = await fetch(`media/${v.file}?m=${Date.now()}`, { cache: 'no-store', signal: ctl.signal });
    if (!res.ok || !res.body) throw new Error(res.status);
    const reader = res.body.getReader(); let bytes = 0; const t0 = performance.now();
    for (;;) { const { done, value } = await reader.read(); if (done) break; bytes += value.length; if (performance.now() - t0 > 5000) { ctl.abort(); break; } }
    const s = Math.max(0.05, (performance.now() - t0) / 1000), now = bytes * 8 / s / 1e6; // 아주 빠른 회선은 0.05초로 쳐서 낮춰 잡는다
    out.innerHTML = `지금 회선은 약 <b>${mbps(now)}</b>입니다(${mb(bytes)}를 ${sec(s)}에 받음). 다 쓴 날의 1Mbps는 지금의 ${Math.max(1, Math.round(now))}분의 1, 400kbps는 ${Math.max(1, Math.round(now / 0.4))}분의 1입니다.`;
  } catch { out.textContent = '재지 못했습니다. 연결을 확인하고 다시 눌러 주세요.'; }
  b.disabled = false;
}

// 이번 주 자료: 하루 한 번 GenRank.com API 응답으로 다시 만든 data/latest.json 을 불러와 목록을 그린다.
// 안내 문구(불러오는 중, 늦음, 못 받음, 빈 결과, 그날 API 오류)는 첫 HTML의 #week 안에 있고, 여기서는 보이고 숨기기만 한다.
async function loadWeek(again) {
  const show = name => { for (const el of $$('#week [data-state]')) el.hidden = el.dataset.state !== name; $('#week-retry').hidden = name !== 'fail'; };
  show('loading');
  const ctl = new AbortController();
  const slow = setTimeout(() => show('slow'), 4000), stop = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(`data/latest.json${again ? '?r=' + Date.now() : ''}`, { cache: 'no-cache', signal: ctl.signal });
    if (!res.ok) throw new Error(`응답 ${res.status}`);
    const j = await res.json();
    if (!j || !/^\d{4}-\d\d-\d\d$/.test(j.week) || !Array.isArray(j.plans) || !j.plans.every(p => String(p.url).startsWith('https://www.genrank.com/'))) throw new Error('자료 형식이 다름');
    D.latest = j.week; D.plans = j.plans;
    $('#week-body').innerHTML = weekBlock(j);
    $('#week-empty').hidden = j.plans.some(p => p.byWeek[j.week] > 0);
    const when = new Date(j.checked).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    if (j.status === 'error') { $('#week-down-when').textContent = when; $('#week-down-why').textContent = j.error; show('down'); }
    else { $('#week-when').textContent = `${week(j.week)} 주${j.status === 'ok' ? `, 마지막 확인 ${when}` : ''}`; show('ok'); }
    if (store.result) { store.seen = j.week; save(); } // 다음에 열 때 이 주 뒤로 새로 들어온 것을 알린다
    render();
  } catch (e) {
    $('#week-why').textContent = e.name === 'AbortError' ? '15초 동안 답이 없음' : e.name === 'TypeError' ? '연결 안 됨' : e.name === 'SyntaxError' ? '자료 형식이 다름' : e.message;
    show('fail');
  } finally { clearTimeout(slow); clearTimeout(stop); }
}

function setSpeed(v) { st.speed = v; select('.straws', 'speed', v); verdict.hidden = true; render(); start(); }
function setItem(i) { st.item = i; select('.items', 'item', i); verdict.hidden = true; start(); }

$('.straws').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setSpeed(Number(b.dataset.speed)); });
$('.items').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setItem(b.dataset.item); });
$('#stage').addEventListener('click', e => {
  if (e.target.closest('#verdict')) return;
  if (tiles.some(img => img.complete && !img.naturalWidth)) tiles.forEach(img => { img.src = img.src.split('?')[0] + '?r=' + Date.now(); });
  verdict.hidden = true; start();
});
hold.addEventListener('pointerdown', e => { try { hold.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 터치 */ } press(e); });
hold.addEventListener('pointerup', release); hold.addEventListener('pointercancel', release);
for (const ev of ['contextmenu', 'selectstart', 'dragstart']) hold.addEventListener(ev, e => e.preventDefault());
hold.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // 아이폰에서 길게 누를 때 글자 선택과 돋보기를 막는다
hold.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(e); });
hold.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') release(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-do],[data-save],[data-try],[data-plan]'); if (b) act(b); });
use.addEventListener('input', () => { if (readUse(use.value) !== null) { store.use = use.value; save(); } redraw(); });
ymSel.addEventListener('change', redraw);
planSel.addEventListener('change', () => { store.plan = planSel.value; save(); redraw(); });
// 내 사진: 고른 파일을 이 기기 안에서만 열어 그 크기만큼 지금 속도로 차오르게 한다. 어디에도 보내지 않는다.
$('#mine-file').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0];
  e.target.value = ''; // 같은 사진을 다시 골라도 받게 한다
  if (!f || !f.size) return; // 고르기를 취소했거나 빈 파일
  if (mine) URL.revokeObjectURL(mine.url);
  const it = mine = { bytes: f.size, url: URL.createObjectURL(f), raw: false };
  mineView.classList.remove('raw'); $('#mine-raw').hidden = true;
  mineImg.onerror = () => { if (mine !== it) return; it.raw = true; mineView.classList.add('raw'); $('#mine-raw').hidden = false; };
  mineImg.src = it.url;
  setItem('mine'); $('#stage').scrollIntoView({ block: 'center' });
});

const q = new URLSearchParams(location.search);
if (LABEL[q.get('s')]) st.speed = Number(q.get('s'));
if (D.videos[q.get('i')]) st.item = q.get('i');
// 구성 쪽에서 넘어오면(?p=구성) 날짜 계산이 그 구성으로 시작한다
const asked = D.plans.find(p => p.slug === q.get('p'));
if (asked) { store.plan = asked.key; save(); }
select('.straws', 'speed', st.speed); select('.items', 'item', st.item);
for (const el of $$('input[type=month]')) if (!el.value) el.value = new Date().toISOString().slice(0, 7);
// 날짜 계산의 처음 값: 전에 넣은 사용량이 있으면 그것, 달은 다음 달. 만든 지 오래된 페이지면 달 목록을 오늘 기준으로 다시 채운다.
if (readUse(store.use) !== null) use.value = store.use;
const months = monthsFrom(new Date(), 12);
if (ymSel.options[0].value !== months[0]) ymSel.innerHTML = months.map(m => `<option value="${m}">${m.slice(0, 4)}년 ${Number(m.slice(5))}월</option>`).join('');
ymSel.value = again && againWords(planNow(store.result), readUse(use.value)).ym || months[1]; // 다시 연 사람에게는 위에 적은 달의 달력을 먼저 보인다
const age = (Date.now() - new Date(D.latest + 'T00:00:00+09:00')) / 864e5;
if (age > 16) $('#fresh').textContent = `새 주 자료를 아직 받지 못했습니다. 마지막 측정 주는 ${week(D.latest)}입니다.`;
resetHold();
render();
document.documentElement.classList.remove('wait');
start();
$('#week-retry').addEventListener('click', () => loadWeek(true));
// 사진이 먼저 오게, 사진을 다 받았거나 3초가 지난 뒤에 부른다
Promise.race([new Promise(r => addEventListener('load', r)), new Promise(r => setTimeout(r, 3000))]).then(() => loadWeek(false));
