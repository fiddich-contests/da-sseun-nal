# 다 쓴 날

알뜰폰 요금제를 고를 때 "7GB+1Mbps", "15GB+3Mbps"의 뒤쪽 숫자는 기본 데이터를 다 쓴 뒤의 속도입니다. 이 사이트는 그 속도(400kbps, 1Mbps, 3Mbps, 5Mbps)로 사진 여섯 장과 영상을 **사기 전에 직접 기다려 보게** 합니다. 꾹 누르고 있다가 못 참겠을 때 손을 떼면 내가 참는 속도가 정해지고, AI가 말한 요금제 구성이 그 속도로 갈립니다.

- **누가 언제:** 약정이 끝난 달, 요금제 표 앞에서 고르는 사람. 부모님 요금제를 대신 고르는 자녀.
- **첫 화면:** 열자마자 1Mbps로 사진 6장이 차오르고 초가 올라갑니다. 손을 떼는 순간 결과가 사진 자리 안에 뜹니다.
- **주고받는 링크:** 결과를 가족에게 보내면, 받은 사람 화면은 보낸 사람이 고른 속도로 차오르고, 받은 사람이 꾹 눌러 자기 시간을 재서 돌려보냅니다. 돌아온 링크를 열면 요금제가 **받은 사람이 참는 속도**로 갈립니다. 서버 없이 주소 값(`?t=초&s=속도&b=처음 보낸 사람의 초`)으로만 합니다.
- **써 보기:** https://fiddich-contests.github.io/da-sseun-nal/ (가입 없음. 받은 사람의 링크 예: [?t=4&s=1](https://fiddich-contests.github.io/da-sseun-nal/?t=4&s=1))
- **시연 영상(45초):** https://youtu.be/rPMn2XI8OOM (자녀가 엄마 요금제를 고르다 링크를 보내고, 엄마가 눌러 보고, 결과가 돌아오는 장면)
- **출처: GenRank.com.** 화면의 AI 답은 모두 [GenRank.com](https://www.genrank.com/ko-kr) API로 받은 것입니다.
- **휴대폰 화면:** 폭 320부터 430까지 여섯 크기에서 잰 값과 화면을 정한 까닭은 [docs/phone.md](docs/phone.md)에 있습니다.

![휴대폰 화면 네 장: 첫 화면, 손을 뗀 순간, 요금제 가르기, 자료를 못 받았을 때](docs/phone.jpg)

## GenRank.com API를 쓰는 곳

받기, 뽑기, 만들기가 [`build.mjs`](build.mjs) 한 파일에서 이어집니다. API를 부르는 코드는 이것입니다(`build.mjs`의 `genrank`, `collect`).

```js
const API = 'https://www.genrank.com/api/v2';
const QUESTIONS = ['telecom-best-general-4', 'telecom-best-general-5', 'telecom-mvno-best-general', 'telecom-mvno-best-general-2', 'telecom-mvno-transactional-general'];

const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${process.env.GENRANK_API_KEY}` } });

const { runs } = await genrank('/runs?language=ko');            // 측정이 끝난 주
for (const week of newWeeks) for (const slug of QUESTIONS)
  raw.push(await genrank(`/questions/${slug}/results?language=ko&week=${week}`));  // 그 주의 답 원문
data = merge(data, extract(raw));                                // 속도 문장과 요금제 구성을 뽑아 쌓는다
```

| 경로 | 쓰는 곳 |
|---|---|
| `GET /api/v2/runs?language=ko` | 전국 한국어 측정이 끝난 주 목록. 새 주가 있는지 확인 |
| `GET /api/v2/questions/{slug}/results?language=ko&week=` | 알뜰폰 질문 5개의 주별 답 원문(`response_text`), 답한 AI, 언급된 사업자 |

**API 응답이 화면이 되는 길**

1. **받기:** `.github/workflows/site.yml`이 매일 06:10(KST)에 `node build.mjs`를 돌립니다. 새 주가 있으면 질문 5개의 응답을 받습니다.
2. **뽑기:** `lib/extract.mjs`가 응답의 `response_text`에서 다 쓴 뒤 속도 문장과 요금제 구성을 뽑아 `data/answers.json`에 쌓고, 워크플로가 `data/`만 커밋합니다.
3. **세기:** `lib/facts.mjs`가 `data/review.json`에 읽어 확인했다고 적힌 문장만 셉니다.
4. **만들기:** `lib/pages.mjs`가 페이지 22개를 만들고, `build.mjs`가 화면이 불러오는 `site/data/latest.json`을 씁니다. 본문과 꾸밈(`src/style.css`)은 쪽마다 첫 HTML 안에 들어가고, 동작(`src/sim.js`, `src/app.js`)만 `site/app.js`로 따로 나갑니다. `site/`는 저장소에 넣지 않고 워크플로가 만들어 GitHub Pages에 올립니다.
5. **화면:** 첫 화면은 `data/latest.json`을 불러와 '이번 주 AI 답에 나온 구성'을 그립니다. 늦음, 빈 결과, 못 받음, 다시 불러오기 안내는 첫 HTML의 `#week` 안에 요소로 들어 있고 `app.js`의 `loadWeek`가 보이고 숨깁니다([아래 표](#이번-주-자료의-네-가지-안내)). 브라우저는 API를 직접 부르지 않습니다(키를 드러낼 수 없어서). 하루 한 번 받아 둔 응답입니다.

API 키는 환경 변수 `GENRANK_API_KEY`에서만 읽습니다. 저장소, 만든 페이지, 브라우저로 가는 파일 어디에도 들어가지 않습니다. 받은 원문은 `.cache/`에만 두고 저장소에는 뽑은 문장(`data/answers.json`)만 넣습니다.

## 데이터에서 찾은 것

GenRank.com이 매주 여러 AI에게 묻는 알뜰폰 질문 5개의 답 358편(2026-10-25 주부터 2026-12-27 주까지 10주)에서, 속도 표기가 있는 문장을 규칙으로 뽑은 뒤 **한 문장씩 읽어 확인한 것만** 셌습니다(확인 기록은 `data/review.json`). 아래는 2026-12-27 주까지의 값이고, 새 주가 들어오면 사이트의 숫자가 따라 바뀝니다.

| 속도 | AI 답이 한 말 | 견줄 것 |
|---|---|---|
| 400kbps | 사진이 충분하다 3문장, 느리거나 답답하다 8문장. 영상이 된다는 문장 0개 | 이 사이트의 사진 6장(0.80MB)은 16초 |
| 1Mbps | 영상이 된다 20문장(14개는 유튜브 480p), 답답하다거나 끊긴다 8문장 | 유튜브 권장 480p 속도는 1.1Mbps |
| 3Mbps | 유튜브 화질을 적은 30문장 중 22개는 720p, 8개는 1080p까지 된다 | 유튜브 권장 1080p 속도는 5Mbps. 이 사이트의 1080p 파일은 3Mbps에서 멈춤 |
| 5Mbps | 1080p가 된다 7문장, 안 된다는 문장 0개 | 유튜브 권장과 같음 |

**'무제한'이라면서 속도를 말하지 않은 답:** '데이터 무제한'을 말한 답 149편 가운데 24편에는 다 쓴 뒤 속도가 숫자로 한 번도 나오지 않습니다(2026-12-27 주에는 13편 중 3편). 그 24편은 [무제한 쪽](https://fiddich-contests.github.io/da-sseun-nal/unlimited/)에 주별로 모았습니다.

**3Mbps로 1080p가 된다는 문장:** 30문장 중 8문장이 그렇게 적었지만 유튜브 권장 1080p 속도는 5Mbps이고, 이 사이트의 1080p 파일(초당 4.58Mbps)은 3Mbps에서 15.6초가 걸리고 한 번 멈춥니다. 첫 화면에서 직접 틀어 볼 수 있습니다.

유튜브 권장 속도는 [YouTube 고객센터, 시스템 요구사항](https://support.google.com/youtube/answer/78358?hl=ko)에서 2026-12-27에 읽었습니다.

화면의 모든 인용문에는 AI 이름, 측정 주, 그 질문의 GenRank.com 페이지 링크가 붙고, 숫자 옆에는 그 숫자를 센 GenRank.com 질문 페이지 링크가 붙습니다.

## 속도를 흉내 내는 방법

- 사진 6장과 영상 3개(480p, 720p, 1080p, 각 10초)는 실제 파일입니다. 만든 사람이 직접 찍은 바다 영상에서 뽑았고, 위치와 촬영 기기 정보는 들어 있지 않습니다.
- 사진과 영상 원본은 `media/`에 있습니다. 바꾸려면 `media/make.sh`의 목록(원본 파일, 장면 시각, 자를 곳)을 고쳐 다시 돌리고 `node lib/media-map.mjs`, `node media/og.mjs`, `npm run build`를 합니다. 화면의 초와 멈춤 횟수는 새 파일에서 다시 계산됩니다.
- `lib/media-map.mjs`가 사진 파일에서 한 줄이 끝나는 바이트 위치를, 영상에서 0.1초마다 그 장면까지 필요한 바이트를 재서 `data/media.json`에 적습니다.
- 화면은 "고른 속도로 받았다면 지금까지 도착했을 바이트"만큼만 보여 줍니다(`src/sim.js`). 영상은 2초 치가 모이면 틀고, 받은 데까지 다 보면 멈춥니다.
- 흉내이므로 실제 통신망과 다를 수 있다는 점을 모든 페이지 아래에 적었습니다.

## 실행

Node 22 이상이 필요하고 따로 설치할 패키지는 없습니다.

```sh
npm run build       # 받아 둔 data/ 로 site/ 를 만든다
npm test            # 규칙, 계산, API 받기, 만든 페이지 검사 22개(먼저 build)
npm start           # http://127.0.0.1:8741/ 에서 본다

GENRANK_API_KEY=… npm run build   # GenRank.com API에서 새 측정 주를 받아 뽑고 만든다
npm run review      # 아직 사람이 확인하지 않은 문장을 찍는다
```

새 주가 들어오면 문장과 구성은 바로 실립니다. 숫자에는 `data/review.json`에 확인을 적은 뒤에 더해집니다.

## 구조

| 파일 | 하는 일 |
|---|---|
| `build.mjs` | 줄기. GenRank.com API에서 새 주를 받고, 뽑아서 `data/answers.json`에 쌓고, `site/`를 만든다. API가 바쁘면(429) 기다렸다 다시 받는다 |
| `lib/extract.mjs` | 답 원문에서 속도 문장과 요금제 구성을 뽑는 규칙 |
| `data/answers.json`, `data/review.json` | 뽑은 문장과, 사람이 읽고 확정한 판정 |
| `lib/facts.mjs` | 확정한 것만 세어 화면에 쓸 사실로 묶는다 |
| `lib/pages.mjs` | 첫 화면, 속도 4쪽, 구성 10쪽, 질문 5쪽, 무제한 1쪽, 방법 1쪽의 틀. 본문과 꾸밈은 모두 첫 HTML에 있다 |
| `src/style.css` | 모양. 쪽마다 첫 HTML의 `<style>`에 그대로 들어간다(작은 화면용 `@media` 포함) |
| `src/app.js`, `src/sim.js` | 첫 화면의 동작과 계산. `site/app.js` 한 파일로 나간다 |
| `docs/phone.md`, `docs/phone.jpg`, `docs/measure.mjs` | 휴대폰 화면 여섯 크기에서 잰 값, 화면 그림, 재는 스크립트 |
| `media/`, `lib/media-map.mjs`, `data/media.json` | 사진과 영상 원본, 공유 그림, 바이트 위치를 잰 값 |
| `lib/serve.mjs` | 로컬 서버 |
| `.github/workflows/site.yml` | 매일 새 주 확인, 만들기, 배포 |

## 휴대폰 화면

폭 320, 360, 375, 390, 412, 430 여섯 크기에서 `docs/measure.mjs`로 쟀습니다(2026-12-28, 값은 [docs/phone.md](docs/phone.md)).

| 잰 것 | 여섯 크기 모두 |
|---|---|
| 가로 넘침 | 없음 |
| 첫 화면 | 제목, 속도 네 가지, 사진, 초 시계, 꾹 누르는 단추가 스크롤 없이 들어옴 |
| 손을 뗀 결과 | 스크롤 없이 화면 안에 보임 |
| 가장 작은 글자 | 13px |
| 가장 낮은 누르는 것(단추, 접는 줄, 입력 칸, 혼자 서 있는 링크) | 44px |
| 가장 낮은 글자 대비 | 5.19:1 |

작은 화면용 꾸밈은 `src/style.css`에 있고, 만든 쪽마다 첫 HTML의 `<style>`에 들어갑니다. 사진 크기는 화면 높이에 맞춰 정하고(`100svh`), 폭 340 이하에서는 머리말과 결과 상자의 간격을 줄이며, 가로로 눕힌 아이폰의 안전 영역을 여백에 더합니다.

## 이번 주 자료의 네 가지 안내

첫 화면의 '이번 주 AI 답에 나온 구성'은 `data/latest.json`(하루 한 번 받은 API 응답으로 만든 파일)을 불러와 그립니다. 안내 문구는 첫 HTML에 숨긴 요소로 들어 있고, `src/app.js`의 `loadWeek`가 상황에 맞는 것만 보입니다. 그동안 목록에는 페이지를 만들 때의 값이 그대로 보입니다.

| 상황 | 첫 HTML의 요소 | 화면에 보이는 말 |
|---|---|---|
| 늦음(4초 넘게 안 옴) | `#week [data-state="slow"]` | "응답 파일이 늦게 오고 있습니다. 올 때까지 위 목록은 이 페이지를 만들 때(12월 27일 주)의 값입니다." 오면 목록을 바꿔 그림 |
| 빈 결과(이번 주 답에 구성이 없음) | `#week-empty` | "이번 주 AI 답에는 다 쓴 뒤 속도가 적힌 구성이 없습니다. 지난 주까지의 구성은 아래에 있습니다." |
| 못 받음(연결 끊김, 서버 오류, 형식이 다름, 15초 동안 답 없음) | `#week [data-state="fail"]` | "이번 주 자료를 불러오지 못했습니다(연결 안 됨). 위 목록은 이 페이지를 만들 때(12월 27일 주)의 값입니다." |
| 다시 불러오기 | `#week-retry` | 못 받았을 때만 보이는 단추. 누르면 저장된 것 없이 다시 받음 |

그날 GenRank.com API가 답하지 않았으면 `#week [data-state="down"]`이 "12월 28일 오전 6:10에 GenRank.com API가 답하지 않았습니다(API 503: /runs). 위 목록은 그 전에 받아 둔 응답입니다."를 보이고, 사이트는 받아 둔 자료로 그대로 만들어집니다.

## 그 밖에 잘못됐을 때 화면이 하는 말

| 상황 | 화면 |
|---|---|
| 새 주 자료가 16일 넘게 안 들어옴 | 페이지 아래에 마지막 측정 주를 알림 |
| 사진을 못 받음 | "사진을 받지 못했습니다. 연결을 확인하고 화면을 눌러 다시 받아 주세요." 화면을 누르면 다시 받음 |
| 실제 회선이 고른 속도보다 느림 | "지금 쓰는 회선이 5Mbps보다 느려서 사진이 아직 덜 왔습니다. 5Mbps라면 1.3초에 다 뜹니다." 사진이 오면 보통 화면으로 돌아감 |
| 회선 재기 실패 | "재지 못했습니다. 연결을 확인하고 다시 눌러 주세요." |
| 너무 짧게 누름 | "짧게 눌렀습니다. 꾹 누른 채로 기다려 보세요." |
| 주소 값이 이상한 링크 | 값을 버리고 보통 첫 화면으로 연다(숫자와 범위를 확인) |
| 공유와 복사가 막힌 브라우저 | 보낼 주소를 창에 직접 보여 준다 |
| 저장을 막은 브라우저 | 담아 두기 없이 나머지는 그대로 동작 |

## 한계

- 요금제를 추천하지 않고 사업자의 실제 속도를 재지 않습니다.
- AI 답에 적힌 값은 할인 기간 값, 할인 뒤 값, 여러 달 합계가 섞여 있어 계산하지 않고 문장 그대로 보여 줍니다.
- 영상이 멈추는 방식은 유튜브와 똑같지 않습니다.

## 라이선스

코드와 `media/`의 사진, 영상은 MIT 라이선스입니다([LICENSE](LICENSE)). 화면에 인용한 AI 답의 출처는 GenRank.com입니다.
