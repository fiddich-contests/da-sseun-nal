# 다 쓴 날

알뜰폰 요금제 "15GB+3Mbps"의 뒤쪽 숫자는 기본 데이터를 다 쓴 뒤의 속도입니다. 이 사이트는 그 느림을 **사기 전에 직접 기다려 보게** 합니다. 꾹 누르면 사진 여섯 장이 그 속도로 차오르고, 못 참겠을 때 손을 떼면 내가 참은 시간과 여섯 장이 다 뜨는 시간(1Mbps 6.4초, 400kbps 15.9초)이 나옵니다. **그 느림을 링크로 보내면 가족의 화면이 같은 속도로 차오르고**, 가족이 참은 시간이 돌아옵니다.

며칠에 다 쓰는지는 그 아래 한 줄입니다. 다 쓴 뒤 속도를 숫자로 적은 AI 답 194편을 처음부터 끝까지 읽었더니 170편이 쓰는 양에 맞춰 고르라고 하거나 사용량을 물었지만, **그 양이면 며칠에 다 쓰는지 적은 답은 0편**이었습니다. 그래서 여기서 계산해 달력으로 보여 줍니다.

- **써 보기:** https://fiddich-contests.github.io/da-sseun-nal/ (가입 없음). 열면 1Mbps로 사진이 차오릅니다. 3.5초에 손을 떼면 "사진 여섯 장이 다 뜨는 6.4초까지 2.9초 남았습니다"와 참는 속도, '이 느림을 가족에게 보내기'가 나오고, 그 아래에 다 쓰는 날이 이어집니다.
- **누가 언제:** 약정이 끝난 달에 요금제를 고르는 사람, 부모님 요금제를 대신 고르는 자녀. 받은 사람도 눌러 보고 제 결과를 돌려보냅니다([받은 링크 예](https://fiddich-contests.github.io/da-sseun-nal/?t=4&s=1)). 서버 없이 주소 값만 씁니다.
- **다시 찾는 이유:** 참는 속도와 사용량은 그 기기에 남습니다. 다음에 열면 사진 바로 아래에 "이번 달은 1월 19일에 다 씁니다, 7일 남음"이 먼저 나오고, 그날을 휴대폰 달력에 담을 수 있습니다. 그사이 새 측정 주가 들어왔으면 지난번에 없던 구성이 몇 개인지 알립니다.
- **화면:** 흰 바탕, 먹색 `#14181c`, 물색 `#0a72b0` 셋이고 물색은 데이터가 흐르는 것에만 씁니다. 속도는 빨대 굵기로 그립니다. [정한 까닭](docs/screen.md), [휴대폰 여섯 크기에서 잰 값](docs/phone.md)
- **시연 영상(45초):** https://youtu.be/rPMn2XI8OOM (날짜 계산을 넣기 전에 찍었습니다)
- **출처: GenRank.com.** 화면의 AI 답은 모두 [GenRank.com](https://www.genrank.com/ko-kr) API로 받은 것입니다.

![휴대폰 화면 여섯 장: 첫 화면, 손을 뗀 순간, 찾은 것, 다시 열었을 때, 다 쓰는 날 달력, 자료를 못 받았을 때](docs/phone.jpg)

## 실행

Node 22 이상이 필요하고 따로 설치할 패키지는 없습니다.

```sh
npm run build       # 받아 둔 data/ 로 site/ 를 만든다
npm test            # 규칙, 계산, API 받기, 만든 페이지 검사 32개(먼저 build)
npm start           # http://127.0.0.1:8741/ 에서 본다
GENRANK_API_KEY=… npm run build   # GenRank.com API에서 새 측정 주를 받아 만든다
```

## GenRank.com API를 쓰는 곳

받기, 뽑기, 만들기가 [`build.mjs`](build.mjs) 한 파일에서 이어집니다.

```js
const API = 'https://www.genrank.com/api/v2';
const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` } });

const { runs } = await genrank('/runs?language=ko');             // 측정이 끝난 주
for (const week of newWeeks) for (const slug of QUESTIONS)       // 알뜰폰 질문 5개
  raw.push(await genrank(`/questions/${slug}/results?language=ko&week=${week}`));
data = merge(data, extract(raw));                                // 속도 문장과 요금제 구성을 뽑아 쌓는다
```

| 경로 | 쓰는 곳 |
|---|---|
| `GET /api/v2/runs?language=ko` | 새 측정 주가 있는지 확인 |
| `GET /api/v2/questions/{slug}/results?language=ko&week=` | 그 주의 답 원문(`response_text`), 답한 AI |

키는 환경 변수에서만 읽고 저장소와 만든 페이지에는 들어가지 않습니다. 브라우저는 API를 직접 부르지 않고, 하루 한 번 받아 둔 응답으로 만든 `data/latest.json`을 불러옵니다.

## 늦음, 실패, 빈 결과를 알리는 곳

첫 화면의 '이번 주 AI 답에 나온 구성'은 열 때마다 `data/latest.json`을 불러와 그립니다. 안내 문구는 첫 HTML의 `<section id="week">` 안에 있고(`lib/pages.mjs`), [`src/app.js`](src/app.js)의 `loadWeek`가 상황에 맞는 것만 보입니다.

```js
const show = name => { for (const el of $$('#week [data-state]')) el.hidden = el.dataset.state !== name; $('#week-retry').hidden = name !== 'fail'; };
show('loading');
const slow = setTimeout(() => show('slow'), 4000), stop = setTimeout(() => ctl.abort(), 15000);
try {
  const res = await fetch('data/latest.json', { cache: 'no-cache', signal: ctl.signal });
  if (!res.ok) throw new Error(`응답 ${res.status}`);
  …
  $('#week-empty').hidden = j.plans.some(p => p.byWeek[j.week] > 0);   // 이번 주에 구성이 없으면 알림
} catch (e) { …; show('fail'); }
```

| 상황 | 요소 | 화면에 보이는 말 |
|---|---|---|
| 늦음(4초) | `[data-state="slow"]` | "응답 파일이 늦게 오고 있습니다. 올 때까지 위 목록은 이 페이지를 만들 때(12월 27일 주)의 값입니다." |
| 못 받음(끊김, 오류, 15초) | `[data-state="fail"]` | "이번 주 자료를 불러오지 못했습니다(연결 안 됨)." 과 '다시 불러오기' 단추(`#week-retry`) |
| 빈 결과 | `#week-empty` | "이번 주 AI 답에는 다 쓴 뒤 속도가 적힌 구성이 없습니다. 지난 주까지의 구성은 아래에 있습니다." |
| 그날 API가 답하지 않음 | `[data-state="down"]` | "GenRank.com API가 답하지 않았습니다(API 503: /runs). 위 목록은 그 전에 받아 둔 응답입니다." |

사진을 못 받았을 때, 사용량을 잘못 넣었을 때, 다 쓰지 않는 달일 때의 말은 [docs/how.md](docs/how.md#잘못됐을-때-화면이-하는-말)에 있습니다.

## 화면을 이렇게 정했습니다

휴대폰에서 한 손으로 쓰는 것을 기준으로 만들었습니다. 카드, 그림자, 아이콘, 그라데이션 배경은 없습니다.

- **순서가 곧 쓰는 순서입니다.** 기다리기, AI 답에서 찾은 것, 이번 주 자료, 내 사용량과 달력, 요금제 목록. 꾹 누르는 단추까지가 스크롤 없이 한 화면에 들어오고, 손을 뗀 결과는 누르던 단추 바로 위에 뜹니다.
- **속도는 굵기로, 답은 칸으로 그립니다.** 빨대의 단면적이 속도에 비례해서 숫자를 읽기 전에 400kbps와 5Mbps의 차이가 보입니다. 194편은 칸 194개이고, 달력의 빈 칸에는 다 쓴 뒤 속도 굵기의 물줄기가 섭니다.
- **글꼴은 기기의 기본 한글 글꼴입니다.** 바깥 글꼴을 받지 않아 느린 회선에서도 글자가 먼저 보입니다.
- **작은 화면:** 폭 340 이하에서 결과 상자의 글자와 여백을 줄이고 구성 고르기를 다음 줄로 내립니다(`src/style.css`의 `@media`). 다시 열었을 때도 꾹 누르는 단추까지 한 화면에 들어옵니다. 폭 320부터 430까지 여섯 크기에서 가로 넘침 없음, 가장 작은 글자 13px, 누르는 것 44px 이상, 글자 대비 5.19:1 이상입니다. 색 표와 `@media` 줄은 [docs/screen.md](docs/screen.md), 크기마다의 값은 [docs/phone.md](docs/phone.md)에 있습니다.
- **쪽마다 제 제목과 공유 그림이 있습니다.** 쪽 24개(없는 주소 안내 포함)가 저마다 `<title>`, `description`, `og:title`, `og:url`을 갖고 공유 그림은 16장입니다. 예를 들어 `/plan/15gb-3mbps/`의 공유 그림은 그 구성의 달력입니다. [전체 표](docs/pages.md)

## 데이터에서 찾은 것

GenRank.com이 매주 여러 AI에게 묻는 알뜰폰 질문 5개의 답 358편(2026-10-25 주부터 2026-12-27 주까지 10주)에서 찾았습니다. 문장과 답을 읽고 판정하는 일은 Claude Code가 했고, 판정은 `data/review.json`에 답마다 적었습니다. 새 주의 답은 읽고 적은 뒤에만 숫자에 더합니다.

| 찾은 것 | 값 |
|---|---|
| 다 쓴 뒤 속도를 숫자로 적은 답 | 194편 |
| 그 가운데 쓰는 양에 맞춰 고르라고 하거나 사용량을 물은 답 | 170편 |
| 그 양이면 며칠에 다 쓰는지 적은 답 | **0편** ([주마다 읽은 답](https://fiddich-contests.github.io/da-sseun-nal/days/)) |
| '데이터 무제한'을 말한 답 가운데 다 쓴 뒤 속도를 숫자로 적지 않은 답 | 149편 중 24편 ([모두 보기](https://fiddich-contests.github.io/da-sseun-nal/unlimited/)) |
| 3Mbps에 유튜브 화질을 적은 문장 가운데 1080p까지 된다는 문장 | 30문장 중 8문장. [유튜브 권장](https://support.google.com/youtube/answer/78358?hl=ko) 1080p 속도는 5Mbps |

그래서 그 계산을 넣었습니다. 과학기술정보통신부 통계의 휴대폰 가입자 1명당 사용량(2026년 10월, 25.6GB)을 2027년 1월에 날마다 같은 양으로 쓰면 15GB+3Mbps는 1월 19일에, 7GB+1Mbps는 1월 9일에 다 씁니다. 100GB+5Mbps는 다 쓰지 않습니다. 계산식과 통계 출처는 [docs/how.md](docs/how.md)에 있습니다.

인용문마다 AI 이름, 측정 주, GenRank.com의 그 질문 링크가 붙습니다.

## 구조

| 파일 | 하는 일 |
|---|---|
| `build.mjs` | 줄기. API에서 새 주를 받고, 뽑아 쌓고, `site/`를 만든다 |
| `lib/extract.mjs`, `lib/facts.mjs` | 답 원문에서 문장과 구성을 뽑는 규칙, 읽고 판정한 것만 세는 곳 |
| `lib/pages.mjs`, `src/style.css` | 쪽 23개의 틀과 모양. [쪽마다 제목, 설명, 공유 그림](docs/pages.md)이 따로 있다 |
| `src/app.js`, `src/sim.js` | 첫 화면의 동작과 계산(받은 바이트, 참는 속도, 다 쓰는 날, 달력 파일) |
| `data/` | 뽑은 문장, 판정, 사진과 영상의 바이트 위치 |
| `media/` | 직접 찍은 사진과 영상, 공유 그림 |
| `.github/workflows/site.yml` | 매일 06:10(KST)에 새 주 확인, 만들기, 테스트, GitHub Pages 배포 |

## 한계와 라이선스

- 요금제를 추천하지 않고 사업자의 실제 속도를 재지 않습니다. 속도는 실제 파일의 바이트로 흉내 낸 것입니다.
- 다 쓰는 날은 매달 1일에 기본 데이터가 채워지고 날마다 같은 양을 쓴다고 본 계산입니다.
- 코드와 `media/`의 사진, 영상은 MIT 라이선스입니다([LICENSE](LICENSE)). AI 답의 출처는 GenRank.com, 통계의 출처는 과학기술정보통신부입니다.
