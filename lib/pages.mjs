// 페이지 틀. build.mjs 가 넘긴 사실(F), 파일 크기(M), 화면 자료(latest)로 HTML 문자열을 만든다. 파일은 쓰지 않는다.
import { YOUTUBE, USAGE, usageGb, qUrl, SPEED_INFO } from './facts.mjs';
import { hash } from './extract.mjs';
import { playback, SPEEDS, weekBlock, straw, runOutWords, calendar, monthsFrom, pickPlan } from '../src/sim.js';

// [경로, 내용] 목록을 돌려준다. 본문과 꾸밈(<style>)은 모두 첫 HTML에 들어가고, 동작만 app.js 로 따로 나간다.
export function pages({ F, D0, R0, M, origin, css, script, latest, now = new Date() }) {
const ORIGIN = origin, out = [['app.js', script]], pages = [], APP = `app.js?v=${hash(script)}`;
// 꾸밈(src/style.css)은 설명 줄만 빼고 쓰이는 자리 바로 앞에 세 토막으로 넣는다: 머리말은 <head>, 기다리기와 찾은 것은 머리말 아래, 달력과 요금제 목록은 그 앞.
const [CSS_TOP, CSS_BODY, CSS_LATE] = css.split(/\/\* @(?:body|late) \*\//).map(s => s.replace(/\/\*[^]*?\*\//g, '').replace(/\n\s*\n/g, '\n').trim());
const LATE = `<style>\n${CSS_LATE}\n</style>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = w => `${Number(w.slice(5, 7))}월 ${Number(w.slice(8))}일`;
const mb = b => (b / 1e6).toFixed(2) + 'MB';
const span = `${day(F.weeks[0])}부터 ${day(F.through)} 주까지 ${F.weeks.filter(w => w <= F.through).length}주`;
const TOTAL = M.photos.reduce((a, p) => a + p.bytes, 0);
const PLAY = Object.fromEntries(Object.entries(M.videos).map(([q, v]) => [q, Object.fromEntries(SPEEDS.map(s => [s, playback(v, s)]))]));


function quote(r) {
  return `<blockquote>${esc(r.text)}<footer>${esc(r.model)}, ${day(r.week)} 주, <a href="${qUrl(r.q)}">GenRank.com에서 이 질문 보기</a></footer></blockquote>`;
}
const quotes = (rows, n = 99) => rows.slice(0, n).map(quote).join('');
// 숫자 옆에 붙이는 줄: 그 숫자를 센 문장이 나온 GenRank.com 질문 페이지들. unit 이 없으면 건수 없이 질문만 적는다.
function counted(rows, lead = '이 숫자를 센 GenRank.com 질문', unit = '건') {
  const n = {}; for (const r of rows) n[r.q] = (n[r.q] || 0) + 1;
  return `<p class="src">${lead}: ${Object.entries(n).sort((a, b) => b[1] - a[1]).map(([q, c]) => `<a href="${qUrl(q)}">${esc(F.questions.find(x => x.slug === q).text)}</a>${unit ? ` ${c}${unit}` : ''}`).join(', ')}</p>`;
}
const where = rows => counted(rows, '이 구성이 나온 GenRank.com 질문', '');
// 줄 목록의 한 줄: 왼쪽은 이 사이트의 쪽, 오른쪽은 GenRank.com 질문 페이지
const row = (href, title, note, q) => `<li><a href="${href}"><strong>${esc(title)}</strong><span>${note}</span></a>${q ? `<a class="q" href="${qUrl(q)}">GenRank.com 질문</a>` : ''}</li>`;


const ALT_PHOTO = '사진 여섯 장이 뜨다 만 화면과 초 시계. 사진이 다 뜰 때까지 참을 수 있나요?', ALT_CAL = '한 달 달력. 기본 데이터를 다 쓰는 날에 굵은 테두리가 있고, 그 뒤 칸에는 다 쓴 뒤 속도 굵기의 물줄기가 서 있습니다.';
function page(path, { title, desc, body, og = 'og.png', alt = ALT_PHOTO, extra = '' }) {
  const depth = path.split('/').filter(Boolean).length, rel = '../'.repeat(depth) || './';
  const url = ORIGIN ? `${ORIGIN}/${path}` : '';
  const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${url ? `<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">` : ''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="다 쓴 날">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${ORIGIN ? ORIGIN + '/' : rel}${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${rel}icon.svg">
<style>
${CSS_TOP}
</style>
<script>document.documentElement.className='js'+(location.search?' wait':'');setTimeout(function(){document.documentElement.classList.remove('wait')},5000)</script>
${extra}
</head>
<body>
<div class="wrap">
<header class="top"><a class="mark" href="${rel}">다 쓴 날</a><span><a href="https://www.genrank.com/ko-kr">출처: GenRank.com</a> <a href="${rel}how/">측정 주 ${day(F.latest)}</a></span></header>
<style>
${CSS_BODY}
</style>
${body.includes(LATE) ? '' : LATE + '\n'}<main>
${body.replaceAll('{rel}', rel)}
</main>
<footer class="end">
<p><a href="https://www.genrank.com/ko-kr">출처: GenRank.com</a>. GenRank.com API로 받은 AI 답입니다. AI 답에 적힌 요금과 조건은 그 주에 AI가 한 말이고 지금 값과 다를 수 있습니다. 가입 전에 사업자 페이지에서 다시 확인하세요.</p>
<p>속도는 흉내입니다. 고른 속도로 받았다면 그 시각까지 도착했을 바이트만큼만 화면에 보여 줍니다. 실제 통신망은 시간과 장소에 따라 더 느릴 수 있습니다. <a href="${rel}how/">재는 방법과 한계</a></p>
<p id="fresh"></p>
</footer>
</div>
</body>
</html>
`;
  out.push([path + 'index.html', html]);
  pages.push(path);
}

const ASKED = F.questions.map(q => `<a href="${qUrl(q.slug)}">${esc(q.text)}</a>`).join(', ');
const ALT = ['파도가 바위에 부딪히는 흐린 바닷가', '검은 현무암 바위 위에 앉은 주황색 고양이', '바다에서 본 절벽과 동굴', '검은 바위 해안과 초록 섬', '물속에서 본 초록빛 바다', '물속 바위에 붙은 해초'];
const S = v => F.speeds.find(s => s.v === v);

// 속도마다: AI 답이 한 말(확정한 문장 수)과, 같은 속도로 이 사이트 파일을 틀었을 때의 계산
function speedFact(s, full) {
  const tryBtn = (item, text) => full ? `<a class="act" href="{rel}?s=${s.v}${item === 'photos' ? '' : '&i=' + item}">${text}</a>` : `<button class="act" data-try="${s.v},${item}">${text}</button>`;
  const pb = q => { const p = PLAY[q][s.v]; return `${q}p 파일(초당 ${M.videos[q].mbps}Mbps) 10초를 ${LABEL(s.v)}로 받으면 ${p.seconds}초가 걸리고 ${p.stalls}번 멈춥니다`; };
  let lead, list, act;
  if (s.v === 0.4) {
    lead = `<b class="n">${s.photoYes.length} 대 ${s.photoNo.length}</b><p>400kbps에서 사진이 충분하다는 문장이 ${s.photoYes.length}개, 느리거나 답답하다는 문장이 ${s.photoNo.length}개입니다. 영상이 된다는 문장은 없고, 안 된다거나 답답하다는 문장이 ${s.videoNo.length}개입니다.</p>${counted([...s.photoYes, ...s.photoNo, ...s.videoNo])}<p class="note">이 사이트의 사진 6장(${mb(TOTAL)})은 400kbps로 ${(TOTAL * 8 / 0.4 / 1e6).toFixed(1)}초가 걸립니다.</p>`;
    list = [['사진이 충분하다고 한 문장', s.photoYes], ['사진이 느리거나 답답하다고 한 문장', s.photoNo], ['영상이 안 된다고 한 문장', s.videoNo]];
    act = tryBtn('photos', '400kbps로 사진 받아 보기');
  } else if (s.v === 1) {
    lead = `<b class="n">${s.videoYes.length} 대 ${s.videoNo.length}</b><p>1Mbps로 영상이 된다는 문장이 ${s.videoYes.length}개(그중 ${s.q[480].length}개는 유튜브 480p라고 적음), 답답하다거나 끊긴다는 문장이 ${s.videoNo.length}개입니다. 유튜브가 권장하는 480p 속도는 ${YOUTUBE.mbps[480]}Mbps입니다.</p>${counted([...s.videoYes, ...s.videoNo])}<p class="note">${pb(480)}. ${pb(720)}.</p>`;
    list = [['영상이 된다고 한 문장', s.videoYes], ['답답하다, 끊긴다, 안 된다고 한 문장', s.videoNo]];
    act = tryBtn('480', '1Mbps로 480p 직접 보기') + tryBtn('720', '720p도 보기');
  } else if (s.v === 3) {
    const n = s.q[720].length + s.q[1080].length;
    lead = `<b class="n">${n}개 중 ${s.q[1080].length}개</b><p>3Mbps에 유튜브 화질을 숫자로 적은 문장 ${n}개 가운데 ${s.q[720].length}개는 720p, ${s.q[1080].length}개는 1080p까지 된다고 적었습니다. 유튜브가 권장하는 속도는 720p ${YOUTUBE.mbps[720]}Mbps, 1080p ${YOUTUBE.mbps[1080]}Mbps입니다.</p>${counted([...s.q[720], ...s.q[1080]])}<p class="note">${pb(720)}. ${pb(1080)}.</p>`;
    list = [['1080p까지 된다고 한 문장', s.q[1080]], ['720p라고 한 문장', s.q[720]]];
    act = tryBtn('1080', '3Mbps로 1080p 직접 보기') + tryBtn('720', '720p 보기');
  } else {
    lead = `<b class="n">${s.q[1080].length}개</b><p>5Mbps로 유튜브 1080p가 된다고 화질을 적은 문장이 ${s.q[1080].length}개, 영상이 된다는 문장은 모두 ${s.videoYes.length}개입니다. 안 된다는 문장은 없습니다. 유튜브가 권장하는 1080p 속도도 ${YOUTUBE.mbps[1080]}Mbps입니다.</p>${counted(s.videoYes)}<p class="note">${pb(1080)}.</p>`;
    list = [['1080p가 된다고 한 문장', s.q[1080]], ['영상이 된다고 한 그 밖의 문장', s.videoYes.filter(r => !s.q[1080].some(x => x.text === r.text && x.week === r.week))]];
    act = tryBtn('1080', '5Mbps로 1080p 직접 보기');
  }
  const body = full ? list.map(([h, rows]) => rows.length ? `<h3>${h} ${rows.length}개</h3>${quotes(rows)}` : '').join('')
    : quotes(list.flatMap(([, rows]) => rows.slice(0, 1)), 2) + `<p><a class="more" href="speed/${s.slug}/">${s.label} 문장 모두 보기</a></p>`;
  return `${lead}<div class="acts">${act}</div>${body}`;
}
function LABEL(v) { return SPEED_INFO[v].label; }

// 날짜 계산의 처음 값: 공공 통계의 휴대폰 가입자 1명당 사용량, 다음 달, 첫 화면 속도(1Mbps)가 붙은 구성 가운데 이번 주 답에 가장 많이 나온 것
const USE0 = usageGb(USAGE.mb[0][1]), MONTHS = monthsFrom(now, 12), YM0 = MONTHS[1], PLAN0 = pickPlan(F.plans, 1, F.latest);
const ymText = ym => `${ym.slice(0, 4)}년 ${Number(ym.slice(5))}월`;

function planBlock(p) {
  const now = p.byWeek[F.latest];
  return `<details id="p-${p.slug}"><summary>${esc(p.label)}<span>${now ? `이번 주 AI 답 ${now}편` : `마지막 ${day(p.lastWeek)} 주`}, 모두 ${p.answers}편</span><span class="when" data-when="${esc(p.key)}">${runOutWords(p, USE0, YM0).short}</span></summary>
${where(p.quotes)}
${quotes(p.quotes, 3)}
<p class="note">위 값과 조건은 AI 답에 적힌 그대로입니다. 할인 기간 값과 할인 뒤 값이 섞여 있습니다.</p>
<div class="acts"><button class="act" data-plan="${esc(p.key)}">이 구성으로 달력 보기</button><button class="act" data-save="${esc(p.key)}">담아 두기</button><a class="act" href="plan/${p.slug}/">문장 ${p.quotes.length}개와 주별 변화</a></div>
<div class="row"><label>가입한 달 <input type="month" aria-label="가입한 달"></label><label>할인 <select aria-label="할인 개월 수">${[4, 6, 7, 12, 24].map(n => `<option${n === 7 ? ' selected' : ''} value="${n}">${n}개월</option>`).join('')}</select></label><button class="act" data-do="ics" data-label="${esc(p.label)}">할인 끝나기 일주일 전을 달력에</button></div>
</details>`;
}

// ---------- 첫 화면
const U = F.unlimited, uw = U.byWeek[F.through], three = S(3), n3 = three.q[720].length + three.q[1080].length, p3 = PLAY[1080][3];
const RO = F.runout, w0 = runOutWords(PLAN0, USE0, YM0);
// 날짜 계산기: 넣는 것 한 줄, 나온 날짜 한 줄, 달력. 처음 값으로 계산한 문장과 달력을 첫 HTML에 넣어 두고, 값이 바뀌면 app.js 가 같은 함수로 다시 그린다.
// 평균값의 출처, 사용량 보는 길, 계산식은 days/ 쪽에 있다.
const calc = `<div class="calc" id="calc">
<div class="row"><label for="use">한 달</label><input id="use" type="number" inputmode="decimal" min="0" max="9999" step="0.1" value="${USE0}" aria-label="한 달에 쓰는 데이터(GB)"><span>GB</span><select id="plan" aria-label="요금제 구성">${SPEEDS.map(v => `<optgroup label="다 쓰면 ${LABEL(v)}" data-speed="${v}">${F.plans.filter(p => p.speed === v).map(p => `<option value="${esc(p.key)}"${p === PLAN0 ? ' selected' : ''}>${esc(p.label)}</option>`).join('')}</optgroup>`).join('')}</select></div>
<p class="date" id="date" role="status"><strong>${w0.head}</strong> <span>${w0.tail}</span> <span id="date-ok"></span></p>
<p class="note" id="date-bad" hidden>한 달에 쓰는 양을 0에서 9,999 사이 숫자로 넣어 주세요.</p>
<div class="acts"><button class="act on" data-do="day">이 날을 달력에 담기</button><select id="ym" aria-label="계산할 달">${MONTHS.map(ym => `<option value="${ym}"${ym === YM0 ? ' selected' : ''}>${ymText(ym)}</option>`).join('')}</select></div>
<p class="note" id="day-none" hidden>이 달에는 기본 데이터를 다 쓰지 않아 달력에 담을 날이 없습니다.</p>
<div id="cal">${calendar(PLAN0, USE0, YM0)}</div>
<p class="legend"><span><i class="k full"></i>제 속도</span><span><i class="k out"></i>다 쓰는 날</span><span><i class="k slow"></i>다 쓴 뒤 속도</span></p>
<p class="note">처음 값 ${USE0}GB는 휴대폰 가입자 1명의 평균이고, 날마다 같은 양을 쓴다고 계산했습니다. <a href="days/#count">평균값 출처, 내 사용량 보는 길, 계산식</a></p>
</div>`;
// 답 한 편을 칸 하나로 그린다. 네 줄을 왼쪽부터 n 칸 채운다. 칸 사이 틈은 점선(stroke-dasharray)이다.
const cells = n => [0, 1, 2, 3].map(r => `M0 ${r}.5h${Math.floor(n / 4) + (r < n % 4 ? 1 : 0)}`).join('');
const strip = n => `<svg viewBox="0 0 ${Math.ceil(RO.read.length / 4)} 4" aria-hidden="true"><path d="${cells(RO.read.length)}"/>${n ? `<path class="yes" d="${cells(n)}"/>` : ''}</svg>`;
const found = `<section id="found">
<h2>AI 답 ${RO.read.length}편 가운데<br>며칠에 다 쓰는지 적은 답은 ${RO.days}편</h2>
<p class="sub">GenRank.com이 매주 AI에게 묻는 알뜰폰 질문 ${F.questions.length}개의 답(${span}) 가운데 다 쓴 뒤 속도를 적은 것은 모두 처음부터 끝까지 읽었습니다. 칸 하나가 답 한 편입니다.</p>
<ul class="count">
<li>다 쓴 뒤 속도를 숫자로 적은 답<b>${RO.read.length}편</b>${strip(RO.read.length)}</li>
<li>쓰는 양에 맞춰 고르라고 하거나 사용량을 물은 답<b>${RO.usage}편</b>${strip(RO.usage)}</li>
<li>그 양이면 며칠에 다 쓰는지 적은 답<b>${RO.days}편</b>${strip(RO.days)}</li>
</ul>
${counted(RO.read, '이 숫자를 센 GenRank.com 질문', '편')}
<h3>${RO.usage}편 가운데 세 편이 한 말</h3>
${quotes(RO.asked)}
<p>세 편 모두 그 양이면 며칠에 다 쓰는지는 적지 않았습니다. 그래서 여기서 계산합니다.</p>
<div class="acts"><a class="act on" href="#plans">내 사용량이면 며칠인지 보기</a><a class="act" href="days/">주마다 읽은 답과 가장 가까웠던 말</a></div>
</section>
`;
// 이번 주 자료와 네 가지 안내(늦음, 빈 결과, 못 받음, 다시 불러오기). 안내는 여기 요소로 있고 app.js 의 loadWeek 가 보이고 숨긴다.
const thisWeek = `<section id="week">
<div id="week-body">${weekBlock(latest)}</div>
<p id="week-empty"${latest.plans.some(p => p.byWeek[latest.week] > 0) ? ' hidden' : ''}>이번 주 AI 답에는 다 쓴 뒤 속도가 적힌 구성이 없습니다. 지난 주까지의 구성은 아래에 있습니다.</p>
<div id="week-state" role="status">
<p class="state" data-state="made">위 목록은 이 페이지를 만들 때(${day(F.latest)} 주)의 값입니다.</p>
<p class="state" data-state="loading" hidden>GenRank.com API에서 받아 둔 이번 주 응답을 불러오는 중입니다.</p>
<p class="state" data-state="slow" hidden>응답 파일이 늦게 오고 있습니다. 올 때까지 위 목록은 이 페이지를 만들 때(${day(F.latest)} 주)의 값입니다.</p>
<p class="state" data-state="fail" hidden>이번 주 자료를 불러오지 못했습니다(<span id="week-why">연결 안 됨</span>). 위 목록은 이 페이지를 만들 때(${day(F.latest)} 주)의 값입니다.</p>
<p class="state" data-state="down" hidden><span id="week-down-when">오늘 아침</span>에 GenRank.com API가 답하지 않았습니다(<span id="week-down-why">응답 없음</span>). 위 목록은 그 전에 받아 둔 응답입니다.</p>
<p class="state" data-state="ok" hidden>GenRank.com API에서 하루 한 번 받아 둔 응답으로 그렸습니다. <span id="week-when">${day(F.latest)} 주</span>.</p>
</div>
<div class="acts"><button class="act" id="week-retry" hidden>다시 불러오기</button></div>
<p class="note">매일 아침 6시 10분에 GenRank.com API에서 새 측정 주가 나왔는지 확인합니다. 아래 목록에서 구성을 담아 두면 다음에 열 때 그 주의 편수와 견줘 보여 줍니다.</p>
</section>
`;
const more = `<section id="more">
<h2>같은 답 ${F.answers}편에서 더 찾은 것</h2>
<div class="fact"><h3>'무제한'이라면서 다 쓴 뒤 속도는 말하지 않은 답</h3><b class="n">${U.said}편 중 ${U.noSpeed.length}편</b><p>'데이터 무제한'이나 '무제한 요금제'를 말한 답 ${U.said}편 가운데 ${U.noSpeed.length}편에는 다 쓴 뒤 속도가 숫자로 한 번도 나오지 않습니다. ${day(F.through)} 주에는 ${uw.said}편 중 ${uw.noSpeed}편입니다.</p>${counted(U.noSpeed)}${quotes(U.noSpeed.filter(r => /요금제|무제한형/.test(r.text)), 2)}<p><a class="more" href="unlimited/">속도를 적지 않은 ${U.noSpeed.length}편 모두 보기</a></p></div>
<div class="fact"><h3>3Mbps로 유튜브 1080p가 된다는 문장</h3><b class="n">${n3}개 중 ${three.q[1080].length}개</b><p>3Mbps에 유튜브 화질을 적은 문장 ${n3}개 가운데 ${three.q[1080].length}개는 1080p까지 된다고 적었습니다. 유튜브가 권장하는 1080p 속도는 ${YOUTUBE.mbps[1080]}Mbps이고, 이 사이트의 1080p 파일(초당 ${M.videos[1080].mbps}Mbps) 10초는 3Mbps로 ${p3.seconds}초가 걸리고 ${p3.stalls}번 멈춥니다.</p>${counted(three.q[1080])}<div class="acts"><button class="act" data-try="3,1080">3Mbps로 1080p 직접 보기</button><a class="act" href="speed/3mbps/">그 ${three.q[1080].length}문장 읽기</a></div></div>
</section>
`;
const clientData = {
  latest: F.latest,
  photos: M.photos.map(p => ({ bytes: p.bytes, rows: p.rows })),
  videos: M.videos,
  plans: latest.plans,
};
page('', {
  title: '다 쓴 날: 알뜰폰 데이터를 다 쓴 뒤 속도, 사기 전에 기다려 보기',
  desc: `알뜰폰 데이터를 며칠에 다 쓰는지 적은 AI 답은 ${RO.read.length}편 가운데 ${RO.days}편입니다. 다 쓴 뒤 속도로 사진 여섯 장을 기다려 보고, 내 사용량으로 그 날짜를 달력에서 봅니다.`,
  // 동작 파일은 사진보다 먼저 받기 시작한다. 느린 회선에서 사진에 밀려 늦게 오면 첫 화면이 멈춰 있기 때문이다.
  // 이 기기에 지난번 결과가 있으면 그 줄이 들어갈 자리를 처음 그릴 때부터 비워 둔다(again). 그 뒤 새 측정 주가 들어왔으면 한 줄 더(news).
  extra: `<script>try{var s=JSON.parse(localStorage.getItem('dasseunnal:1'));if(s.result&&!/[?&]t=/.test(location.search))document.documentElement.className+=' again'+((s.seen||s.result.week)<'${F.latest}'?' news':'')}catch(e){}</script>\n<link rel="modulepreload" href="${APP}">\n` +M.photos.slice(0, 2).map(p => `<link rel="preload" as="image" href="media/${p.file}">`).join('\n'),
  body: `<h1>데이터를 다 쓴 날,<br>사진 여섯 장이 뜨는 시간</h1>
<p class="why" id="why">알뜰폰 요금제의 '다 쓰면 <b>1Mbps</b>'가 이 속도입니다.</p>
<div class="straws" role="radiogroup" aria-label="데이터를 다 쓴 뒤 속도">
${SPEEDS.map(v => `<button role="radio" aria-checked="${v === 1}" data-speed="${v}"><i style="--d:${straw(v)}px"></i>${LABEL(v)}</button>`).join('\n')}
</div>
<div class="stage" id="stage" aria-label="고른 속도로 받는 사진과 영상. 누르면 처음부터 다시 받습니다">
<div class="tiles">
${M.photos.map((p, i) => `<img src="media/${p.file}" width="864" height="720" alt="${ALT[i]}" decoding="sync">`).join('\n')}
</div>
<video hidden muted playsinline preload="none" poster="media/sea-poster.jpg" aria-label="파도가 치는 바닷가 영상 10초"></video>
<div class="mine-view" id="mine-view" hidden><img alt="내가 고른 사진"></div>
<output class="clock" id="clock" aria-live="off">0.0<small>초</small></output>
<div class="verdict" id="verdict" role="status" hidden></div>
</div>
<div id="again">
<p><strong>이번 달에 다 쓰는 날과 남은 날</strong> <span></span></p>
<button class="act" data-do="day">달력에 담기</button>
<p class="note" id="again-from">지난번 값: 구성과 사용량</p>
<p class="note" id="again-week" hidden><a href="#week"></a></p>
</div>
<p class="state" id="state" role="status">1Mbps로 사진 6장(${mb(TOTAL)})을 받습니다.</p>
<button class="hold" id="hold"><span>꾹 누르고 기다리기<small>못 참겠으면 손을 떼세요</small></span></button>
<div class="next" id="next" hidden>
<p></p>
<p class="note"></p>
<div class="acts"><button class="act" data-do="day">이 날을 달력에 담기</button><a class="act" href="#plans">내 사용량 넣기</a></div>
<p class="note" id="keep">방금 정한 속도와 사용량은 이 기기에 남습니다. 다음에 열면 이번 달에 다 쓰는 날과 남은 날부터 보입니다.</p>
</div>
<div class="items" role="radiogroup" aria-label="받을 것">
<button role="radio" aria-checked="true" data-item="photos">사진 6장</button>
${Object.keys(M.videos).map(q => `<button role="radio" aria-checked="false" data-item="${q}">영상 ${q}p</button>`).join('\n')}
</div>
<section class="result" id="result" aria-live="polite"></section>
<div class="mine" id="mine">
<label class="act"><input type="file" accept="image/*" id="mine-file">내 사진 한 장으로 기다려 보기</label>
<p class="note">고른 사진이 그 파일의 실제 크기만큼, 지금 속도로 차오릅니다. 사진은 이 기기 안에서만 읽고 어디에도 보내지 않습니다.</p>
<p class="note" id="mine-raw" hidden>이 브라우저가 그리지 못하는 사진 형식(HEIC 등)입니다. 사진 대신 파일 크기만큼 물이 차오릅니다.</p>
<p class="note" id="mine-long" hidden>이 파일은 <span id="mine-size"></span>라서 지금 속도로는 <span id="mine-min"></span>가 걸립니다. 더 빠른 속도를 골라 보세요.</p>
</div>
${found}
${thisWeek}
${LATE}
<section id="plans">
<h2>내 사용량이면 며칠에 다 쓰는지</h2>
${calc}
<h2 id="tiers">AI가 말한 요금제를 다 쓴 뒤 속도로 가르면</h2>
<p class="sub">GenRank.com이 잰 알뜰폰 질문 ${F.questions.length}개의 AI 답 ${F.answers}편(${span})에 나온 구성입니다. 꾹 눌러 보면 참는 속도와 못 참는 속도로 갈리고, 다 쓰는 날은 위에 넣은 사용량으로 계산합니다.</p>
<p class="src">이 답을 받은 GenRank.com 질문: ${ASKED}</p>
${SPEEDS.map(v => `<div class="tier" data-speed="${v}"><h3><i style="--d:${straw(v)}px"></i>다 쓰면 ${LABEL(v)}<em></em></h3>
${F.plans.filter(p => p.speed === v).sort((a, b) => b.byWeek[F.latest] - a.byWeek[F.latest] || b.lastWeek.localeCompare(a.lastWeek) || b.answers - a.answers).map(planBlock).join('\n')}</div>`).join('\n')}
</section>
${more}
<section id="said">
<h2>같은 속도를 AI 답은 다르게 말했습니다</h2>
<p class="sub">${span} 동안의 답 ${F.answers}편에서 속도에 붙은 문장을 규칙으로 뽑고, 하나씩 읽어 확인한 것만 셌습니다. 문장마다 그 질문의 GenRank.com 페이지로 갑니다.</p>
${F.speeds.map(s => `<div class="fact" id="s-${s.slug}"><h3>${s.label}</h3>${speedFact(s, false)}</div>`).join('\n')}
</section>

<section id="line">
<h2>지금 쓰는 속도와 견주기</h2>
<p>지금 회선이 얼마나 빠른지 재면, 다 쓴 날의 속도가 그 몇 분의 1인지 나옵니다. 영상 파일 ${mb(M.videos[1080].bytes)}를 한 번 받습니다.</p>
<div class="acts"><button class="act" data-do="line">지금 내 회선 재기</button></div>
<p id="line-out" role="status"></p>
</section>

<section>
<h2>질문마다, 속도마다 따로 보기</h2>
<ul class="rows">
${F.questions.map(q => row(`q/${q.slug}/`, q.text, `${day(F.latest)} 주까지 AI 답 ${q.answers}편`, q.slug)).join('\n')}
${F.speeds.map(s => row(`speed/${s.slug}/`, `다 쓰면 ${s.label}`, 'AI 답이 이 속도를 말한 문장', '')).join('\n')}
</ul>
</section>
<script type="application/json" id="d">${JSON.stringify(clientData).replace(/</g, '\\u003c')}</script>
<script type="module" src="${APP}"></script>`,
});

// ---------- 속도마다
for (const s of F.speeds) {
  page(`speed/${s.slug}/`, {
    title: `알뜰폰 ${s.label}, 데이터를 다 쓴 뒤 이 속도로 되는 것: 다 쓴 날`,
    desc: `AI 답 ${F.answers}편이 ${s.label}를 어떻게 말했는지 문장으로 모으고, 유튜브 권장 속도와 실제 파일을 그 속도로 받은 시간과 견줍니다.`,
    og: `speed/${s.slug}/og.png`,
    body: `<h1>알뜰폰 요금제의 ${s.label},<br>AI 답은 이렇게 말했습니다</h1>
<p class="sub">${span}, 알뜰폰 질문 ${F.questions.length}개의 답 ${F.answers}편에서 읽어 확인한 문장입니다.</p>
${speedFact(s, true)}
<h2>유튜브가 권장하는 속도</h2>
<table><tr><th>화질</th><th>권장 지속 속도</th><th>${s.label}로</th></tr>${Object.entries(YOUTUBE.mbps).map(([q, m]) => `<tr><td>${q}p</td><td>${m}Mbps</td><td>${s.v >= m ? '권장 속도 이상' : '권장 속도에 못 미침'}</td></tr>`).join('')}</table>
<p class="note">출처: <a href="${YOUTUBE.url}">YouTube 고객센터, 시스템 요구사항</a>(${YOUTUBE.read}에 읽음).</p>
<h2>이 속도가 붙은 구성</h2>
${F.plans.some(p => p.speed === s.v) ? `<ul class="rows">${F.plans.filter(p => p.speed === s.v).map(p => row(`{rel}plan/${p.slug}/`, p.label, `AI 답 ${p.answers}편`, p.quotes[0].q)).join('')}</ul>` : '<p>이 속도가 붙은 구성은 답에 드물어 따로 싣지 않았습니다.</p>'}`,
  });
}

// ---------- 구성마다
for (const p of F.plans) {
  page(`plan/${p.slug}/`, {
    title: `${p.label} 알뜰폰 요금제, AI 답에 적힌 문장 ${p.quotes.length}개: 다 쓴 날`,
    desc: `${p.label} 알뜰폰 요금제를 한 달 ${USE0}GB씩 쓰면 며칠에 다 쓰는지 달력으로 보여 주고, AI 답 ${p.answers}편이 이 구성을 어떻게 말했는지, 주마다 몇 편에 나왔는지 모았습니다.`,
    og: `plan/${p.slug}/og.png`, alt: ALT_CAL,
    body: `<h1>${esc(p.label)},<br>AI 답 ${p.answers}편에 적힌 문장</h1>
<p>다 쓴 뒤 속도 ${LABEL(p.speed)}가 어떤 느낌인지 먼저 <a href="{rel}?s=${p.speed}">직접 기다려 보세요</a>. <a href="{rel}speed/${SPEED_INFO[p.speed].slug}/">AI 답이 ${LABEL(p.speed)}를 말한 문장</a>도 있습니다.</p>
<h2>${ymText(YM0)}에 이 구성을 다 쓰는 날</h2>
<p>한 달 ${USE0}GB를 쓰면 ${runOutWords(p, USE0, YM0).head} ${runOutWords(p, USE0, YM0).tail}</p>
${calendar(p, USE0, YM0)}
<table><tr><th>한 달에 쓰는 양</th><th>다 쓰는 날과 그 뒤</th></tr>${USAGE.mb.map(([name, mb]) => `<tr><td>${usageGb(mb)}GB<br><small>${name} 평균</small></td><td>${runOutWords(p, usageGb(mb), YM0).short}</td></tr>`).join('')}</table>
<p class="note">날마다 같은 양을 쓴다고 계산했습니다. 평균은 과학기술정보통신부 무선데이터 트래픽 통계의 ${USAGE.month} 1가입자당 사용량입니다(<a href="${USAGE.url}">통계 원문</a>). </p>
<div class="acts"><a class="act on" href="{rel}?p=${p.slug}#plans">내 사용량으로 달력 보기</a></div>
<h2>주마다 이 구성을 말한 답</h2>
${where(p.quotes)}
<table><tr><th>측정 주</th><th>답</th></tr>${F.weeks.slice().reverse().map(w => `<tr><td>${day(w)} 주</td><td>${p.byWeek[w]}편</td></tr>`).join('')}</table>
<h2>답에 적힌 문장</h2>
<p class="note">값과 조건은 그 주에 AI가 한 말 그대로입니다. 할인 기간 값, 할인 뒤 값, 여러 달 합계가 섞여 있어 이 사이트는 값을 따로 계산하지 않습니다.</p>
${quotes(p.quotes)}`,
  });
}

// ---------- 질문마다
for (const q of F.questions) {
  const mine = D0.claims.filter(c => c.a.startsWith(q.slug + '|') && R0.claims[c.id] && Object.keys(R0.claims[c.id]).length);
  const rows = mine.map(c => ({ text: c.text, q: q.slug, week: c.a.split('|')[1], model: D0.models[c.a.split('|')[2]], speed: c.speed }));
  page(`q/${q.slug}/`, {
    title: `"${q.text}"에 AI가 답한 다 쓴 뒤 속도: 다 쓴 날`,
    desc: `GenRank.com이 매주 AI에게 묻는 질문 "${q.text}"의 답 ${q.answers}편에서, 데이터를 다 쓴 뒤 속도에 대해 한 말 ${rows.length}문장을 모았습니다.`,
    body: `<h1>"${esc(q.text)}"</h1>
<p>GenRank.com이 매주 여러 AI에게 묻는 질문입니다. ${span} 동안 답 ${q.answers}편을 받았고, 그 가운데 다 쓴 뒤 속도로 무엇이 되는지 적은 문장 ${rows.length}개를 읽어 확인했습니다. <a href="${qUrl(q.slug)}">GenRank.com에서 이 질문의 답과 순위 보기</a></p>
${SPEEDS.map(v => { const r = rows.filter(x => x.speed === v); return r.length ? `<h2>${LABEL(v)}에 대해 ${r.length}문장</h2><div class="acts"><a class="act" href="{rel}?s=${v}">${LABEL(v)}로 직접 기다려 보기</a></div>${quotes(r)}` : ''; }).join('')}`,
  });
}

// ---------- 무제한이라면서 속도를 적지 않은 답
page('unlimited/', {
  title: `'무제한'이라면서 다 쓴 뒤 속도를 적지 않은 AI 답 ${U.noSpeed.length}편: 다 쓴 날`,
  desc: `알뜰폰 질문에 '데이터 무제한'을 말한 AI 답 ${U.said}편 가운데 다 쓴 뒤 속도를 숫자로 한 번도 적지 않은 ${U.noSpeed.length}편을, 측정 주와 GenRank.com 질문 링크와 함께 모았습니다.`,
  body: `<h1>'무제한'이라면서<br>다 쓴 뒤 속도는 적지 않은 답 ${U.noSpeed.length}편</h1>
<p>${span} 동안 '데이터 무제한'이나 '무제한 요금제'를 말한 답은 ${U.said}편입니다. 그 가운데 ${U.noSpeed.length}편에는 Mbps나 kbps가 한 번도 나오지 않습니다. 알뜰폰의 '무제한'은 대부분 기본 데이터를 다 쓴 뒤 400kbps에서 5Mbps 사이로 느려지는 요금제입니다. <a href="{rel}">그 속도를 직접 기다려 보세요</a>.</p>
${counted(U.noSpeed)}
<h2>주마다</h2>
<table><tr><th>측정 주</th><th>무제한을 말한 답</th><th>속도를 적지 않은 답</th></tr>${F.weeks.filter(w => U.byWeek[w]).reverse().map(w => `<tr><td>${day(w)} 주</td><td>${U.byWeek[w].said}편</td><td>${U.byWeek[w].noSpeed}편</td></tr>`).join('')}</table>
<h2>그 답에서 무제한을 말한 문장</h2>
${quotes(U.noSpeed.slice().sort((a, b) => b.week.localeCompare(a.week)))}`,
});

// ---------- 며칠에 다 쓰는지 적은 답
page('days/', {
  title: `며칠에 다 쓰는지 적은 AI 답, ${RO.read.length}편 중 ${RO.days}편: 다 쓴 날`,
  desc: `알뜰폰 질문에 다 쓴 뒤 속도를 숫자로 적은 AI 답 ${RO.read.length}편을 처음부터 끝까지 읽었습니다. 사용량에 맞춰 고르라고 한 답은 ${RO.usage}편, 그 양이면 며칠에 다 쓰는지 적은 답은 ${RO.days}편입니다.`,
  og: 'days/og.png', alt: ALT_CAL,
  body: `<h1>며칠에 다 쓰는지 적은 답,<br>${RO.read.length}편 중 ${RO.days}편</h1>
<p>${span} 동안 다 쓴 뒤 속도를 Mbps나 kbps로 적은 답은 ${RO.read.length}편입니다. 이 답을 한 편씩 처음부터 끝까지 읽고 두 가지를 적었습니다. 쓰는 양이나 사용 패턴에 맞춰 고르라고 했거나 사용량을 확인하라, 알려 달라고 했는지, 그리고 그 양이면 기본 데이터를 며칠 만에 다 쓰는지 말했는지입니다. 앞의 것은 ${RO.usage}편, 뒤의 것은 ${RO.days}편입니다. <a href="{rel}#plans">내 사용량으로 다 쓰는 날을 계산해 보세요</a>.</p>
${counted(RO.read, '이 숫자를 센 GenRank.com 질문', '편')}
<h2>주마다</h2>
<table><tr><th>측정 주</th><th>속도를 적은 답</th><th>사용량을 말한 답</th><th>날짜를 적은 답</th></tr>${F.weeks.filter(w => RO.byWeek[w]).reverse().map(w => `<tr><td>${day(w)} 주</td><td>${RO.byWeek[w].read}편</td><td>${RO.byWeek[w].usage}편</td><td>${RO.byWeek[w].days}편</td></tr>`).join('')}</table>
<h2>날짜에 가장 가까웠던 말</h2>
<p class="note">하루에 쓰는 양이나 한 달 총량, 느린 구간의 길이를 말했지만 며칠에 다 쓰는지는 적지 않은 문장입니다.</p>
${quotes(RO.near)}
<h2>읽은 방법</h2>
<p>규칙으로 찾으면 '7개월 뒤', '12월 31일까지' 같은 할인 기간이 섞여 나와서, 답을 통째로 읽고 판정했습니다(${F.reviewed} 확인). 판정은 저장소의 <code>data/review.json</code>에 답마다 적혀 있습니다. 새 측정 주의 답은 읽은 뒤에 이 숫자에 더해집니다.${RO.unread ? ` 지금 아직 읽지 않은 답이 ${RO.unread}편 있습니다.` : ''}</p>
<h2 id="count">첫 화면의 다 쓰는 날을 계산하는 방법</h2>
<p>한 달 사용량을 그 달의 날 수로 나눈 값을 하루에 쓰는 양으로 봅니다. 기본 데이터를 그 양으로 나눠 올림한 날이 다 쓰는 날이고, 그 달의 남은 날은 다 쓴 뒤 속도로 지내는 날입니다. 매일 주는 데이터가 있는 구성은 기본 데이터를 다 쓴 날부터 그만큼을 먼저 쓰고 남는 몫만 다 쓴 뒤 속도로 칩니다. 알뜰폰의 '무제한'은 대부분 기본 데이터를 다 쓴 뒤 느려지는 구성이라 같은 식으로 계산합니다. 달력 칸에 찬 물의 높이는 그날 쓴 양 가운데 제 속도로 쓴 몫이고, 물줄기의 굵기는 다 쓴 뒤 속도입니다.</p>
<p>가정은 두 가지입니다. 기본 데이터가 매달 1일에 새로 채워지고, 날마다 같은 양을 씁니다. 주말이나 여행처럼 많이 쓰는 날이 있으면 더 일찍 다 쓰고, 가입한 날에 따라 채워지는 날이 다른 요금제도 있습니다. 1GB는 1,024MB로 계산합니다.</p>
<h2>처음에 적혀 있는 사용량</h2>
<table><tr><th>통계</th><th>1가입자당 한 달</th><th>GB로</th></tr>${USAGE.mb.map(([name, mb]) => `<tr><td>${name}</td><td>${mb.toLocaleString('en-US')}MB</td><td>${usageGb(mb)}GB</td></tr>`).join('')}</table>
<p class="note">첫 화면의 처음 값은 휴대폰 전체 평균 ${USE0}GB입니다. 출처: <a href="${USAGE.url}">과학기술정보통신부, 유·무선통신서비스 가입 현황 및 무선데이터 트래픽 통계</a>(${USAGE.month} 말 기준, 첨부 파일의 휴대폰 단말기별 트래픽 현황, ${USAGE.read}에 읽음).</p>
<h2>내 사용량을 보는 곳</h2>
<p>통신사 앱의 지난달 사용량이 가장 정확합니다. 휴대폰 설정에서도 볼 수 있습니다. 아이폰은 설정의 셀룰러에 있고 통계를 재설정한 뒤부터의 합계입니다(<a href="${USAGE.iphone}">Apple 지원</a>). 삼성 휴대폰은 설정의 연결에서 데이터 사용을 누르면 모바일 데이터 사용량이 나옵니다(<a href="${USAGE.samsung}">삼성전자서비스</a>). 안드로이드(Pixel)는 설정의 네트워크 및 인터넷에서 인터넷을 누르고 이동통신사 옆의 설정을 누르면 나옵니다(<a href="${USAGE.android}">Google 고객센터</a>). 제조사마다 자리가 다를 수 있습니다.</p>
<div class="acts"><a class="act on" href="{rel}#plans">내 사용량 넣으러 가기</a></div>`,
});

// ---------- 방법
page('how/', {
  title: '재는 방법과 한계: 다 쓴 날',
  desc: '속도를 어떻게 흉내 내는지, AI 답에서 문장을 어떻게 뽑고 확인했는지, 이 기기에 무엇이 남는지, 무엇을 보장하지 않는지 적었습니다.',
  body: `<h1>재는 방법과 한계</h1>
<h2>속도 흉내</h2>
<p>사진 6장(${mb(TOTAL)})과 영상 3개는 실제 파일입니다. 사진은 파일 안에서 한 줄이 끝나는 바이트 위치를, 영상은 0.1초마다 그 장면까지 필요한 바이트를 미리 재 두었습니다. 화면은 "고른 속도로 받았다면 지금까지 도착했을 바이트"만큼만 보여 줍니다. 1Mbps는 1초에 125,000바이트입니다.</p>
<p>영상은 2초 치가 모이면 틀고, 받은 데까지 다 보면 멈춥니다. 유튜브의 재생 방식과 똑같지는 않습니다. 실제 통신망은 붐비는 시간과 장소에 따라 표시된 속도보다 느릴 수 있습니다.</p>
<table><tr><th>파일</th><th>크기</th><th>초당 데이터</th></tr><tr><td>사진 6장</td><td>${mb(TOTAL)}</td><td></td></tr>${Object.entries(M.videos).map(([q, v]) => `<tr><td>영상 ${q}p, ${v.seconds}초</td><td>${mb(v.bytes)}</td><td>${v.mbps}Mbps</td></tr>`).join('')}</table>
<p>사진과 영상은 만든 사람이 직접 찍은 것입니다.</p>
<h2>AI 답에서 뽑은 것</h2>
<p>GenRank.com API의 <code>/questions/{slug}/results</code>에서 알뜰폰 질문 ${F.questions.length}개의 주별 답 원문을 받았습니다. 지금 화면의 숫자는 ${span} 동안의 답 ${F.answers}편에서 나왔습니다. 속도 표기(Mbps, kbps)가 있는 문장을 규칙으로 뽑은 뒤 한 문장씩 읽어 영상이나 사진이 된다고 했는지, 화질을 몇이라고 했는지 적었고, 읽어 확인한 문장만 셌습니다(${F.reviewed} 확인). 새 주가 들어오면 문장은 바로 실리지만 숫자에는 확인한 뒤에 더해집니다. 문장과 답을 읽고 판정하는 일은 Claude Code가 했습니다.</p>
<p class="src">답을 받은 GenRank.com 질문: ${ASKED}</p>
<p>요금제 구성은 "7GB+1Mbps"처럼 기본 데이터와 다 쓴 뒤 속도가 함께 적힌 줄에서 뽑았습니다. 값은 계산하지 않고 문장 그대로 보여 줍니다.</p>
<p>다 쓴 뒤 속도를 숫자로 적은 답 ${RO.read.length}편은 한 편씩 처음부터 끝까지 읽고, 사용량에 맞춰 고르라고 했는지(${RO.usage}편)와 며칠에 다 쓰는지 말했는지(${RO.days}편)를 적었습니다. <a href="{rel}days/">주마다 읽은 답과 가까운 말</a></p>
<h2>다 쓰는 날과 이 기기에 남는 것</h2>
<p>다 쓰는 날은 한 달 사용량을 날마다 똑같이 나눠 쓴다고 보고 계산합니다. <a href="{rel}days/#count">계산식, 처음 값의 통계 출처, 내 사용량 보는 곳</a></p>
<p>손을 뗀 시간과 참는 속도, 넣은 사용량, 고른 구성, 담아 둔 구성, 지난번에 본 측정 주는 이 기기의 브라우저에만 남습니다. 다음에 열 때 그 값으로 이번 달에 다 쓰는 날과 남은 날을 다시 계산합니다. 브라우저에서 이 사이트의 자료를 지우면 사라집니다.</p>
<h2>내 사진으로 기다려 보기</h2>
<p>고른 사진은 브라우저 안에서만 열고 서버로 보내지 않습니다. 이 사이트에는 파일을 받는 서버가 없습니다. 파일 크기만 읽어, 고른 속도로 받았다면 지금까지 도착했을 비율만큼 위에서부터 보여 줍니다. 사진 여섯 장과 달리 줄마다의 실제 바이트 위치는 쓰지 않습니다.</p>
<h2>유튜브 권장 속도</h2>
<table><tr><th>화질</th><th>권장 지속 속도</th></tr>${Object.entries(YOUTUBE.mbps).map(([q, m]) => `<tr><td>${q}p</td><td>${m}Mbps</td></tr>`).join('')}</table>
<p class="note">출처: <a href="${YOUTUBE.url}">YouTube 고객센터, 시스템 요구사항</a>(${YOUTUBE.read}에 읽음).</p>
<h2>보장하지 않는 것</h2>
<p>이 사이트는 요금제를 추천하지 않고, 어느 사업자의 실제 속도도 재지 않습니다. AI 답에 적힌 값은 그 주에 AI가 한 말입니다.</p>`,
});

out.push(['icon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#fff"/><rect x="5" y="4" width="3" height="24" fill="#14181c"/><rect x="12" y="4" width="5" height="24" fill="#14181c"/><rect x="21" y="4" width="8" height="24" fill="#0a72b0"/></svg>\n']);
out.push(['robots.txt', `User-agent: *\nAllow: /\n${ORIGIN ? `Sitemap: ${ORIGIN}/sitemap.xml\n` : ''}`]);
if (ORIGIN) out.push(['sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map(p => `<url><loc>${ORIGIN}/${p}</loc><lastmod>${F.latest}</lastmod></url>`).join('\n')}\n</urlset>\n`]);
out.push(['.nojekyll', '']);
// 없는 주소: 어느 깊이에서 열려도 첫 화면으로 갈 수 있게 주소를 처음부터 적는다
out.push(['404.html', `<!doctype html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>없는 주소입니다: 다 쓴 날</title>
<style>body{margin:0;padding:48px 16px;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#14181c;background:#fff;max-width:560px;margin:0 auto}h1{font-size:24px;letter-spacing:-.03em}a{display:inline-block;min-height:44px;line-height:44px;padding:0 16px;background:#0a72b0;color:#fff;font-weight:700;text-decoration:none}</style>
<h1>없는 주소입니다</h1>
<p>주소가 바뀌었거나 잘못 들어왔습니다. 첫 화면에서는 알뜰폰 데이터를 다 쓴 뒤 속도로 사진 여섯 장을 기다려 볼 수 있습니다.</p>
<p><a href="${ORIGIN ? ORIGIN + '/' : '/'}">첫 화면으로 가기</a></p>
</html>
`]);
return { files: out, pages, play: PLAY };
}
