# 화면을 이렇게 정했습니다

휴대폰에서 한 손으로 쓰는 것을 기준으로 만들었습니다. 모양은 [`src/style.css`](../src/style.css) 한 파일이고, 쪽마다 첫 HTML의 `<style>`에 들어갑니다. 첫 화면에서는 요금제 목록과 달력에만 쓰는 꾸밈을 그 자리 바로 앞에 두어, 느린 회선에서 기다리기와 찾은 것이 먼저 옵니다.

## 색은 셋

물색은 데이터가 흐르는 것에만 씁니다. 카드, 그림자, 아이콘, 그라데이션 배경은 없습니다.

| 값 | 쓰는 곳 |
|---|---|
| `#fff` | 바탕 |
| `--ink: #14181c` | 글자, 꾹 누르는 단추, 답을 센 칸, 달력의 다 쓰는 날 테두리 |
| `--sub: #56616b` | 설명 글(흰 바탕에서 대비 6.3:1) |
| `--water: #0a72b0` | 고른 속도의 빨대, 누르는 동안 차오르는 단추, 참는 속도, 달력의 다 쓴 뒤 물줄기 |
| `--wet: #e4f1f9` | 아직 안 받은 사진 자리, 달력에서 제 속도로 쓰는 날 |

## 글꼴, 굵기, 칸

- **글꼴은 기기의 기본 한글 글꼴입니다**(`-apple-system, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic"`). 바깥 글꼴을 받지 않아 느린 회선에서도 글자가 먼저 보입니다. 본문 16px, 가장 작은 글자 13px, 숫자는 자리 폭이 같은 숫자(`tabular-nums`)라 초가 올라갈 때 흔들리지 않습니다.
- **속도는 굵기로 그립니다.** 네 속도의 빨대는 지름이 속도의 제곱근에 비례해서(`Math.sqrt(v) * 8`) 단면적이 속도에 비례합니다. 숫자를 읽기 전에 400kbps와 5Mbps의 차이가 보입니다. 달력의 물줄기도 같은 굵기입니다.
- **찾은 것은 칸으로 셉니다.** 칸 하나가 답 한 편입니다. 194칸을 세 줄 되풀이하고 해당하는 답만 먹색으로 칠해, 170편과 0편의 차이가 숫자를 읽기 전에 보입니다.
- **달력은 모양으로도 갈립니다.** 제 속도로 쓰는 날은 옅은 물이 찬 칸, 다 쓰는 날은 먹색 테두리, 그 뒤는 빈 칸에 물줄기입니다. 칸의 비가 6:5라서 폭 320에서도 한 달이 231px 높이에 들어옵니다.
- **사용량 칸은 숫자 자판으로 열립니다**(`inputmode="decimal"`). 글자가 16px 이상이라 아이폰에서 누를 때 화면이 확대되지 않습니다.

## 첫 화면의 순서

쓰는 순서입니다. 꾹 누르는 단추까지가 스크롤 없이 한 화면에 들어옵니다.

1. 제목과 한 줄 설명, 빨대 네 개(속도 고르기)
2. 사진 여섯 장과 초 시계. 손을 뗀 결과도 이 자리 아래쪽, 누르던 단추 바로 위에 뜹니다. 참은 시간과 속도, 여섯 장이 다 뜨기까지 남은 시간, 참는 속도, '이 느림을 가족에게 보내기' 순서입니다
3. 전에 재 본 사람에게는 이번 달에 다 쓰는 날과 남은 날, 달력에 담기
4. 꾹 누르는 단추. 처음 재 본 사람에게는 손을 뗀 다음 그 아래에 다 쓰는 날 한 줄과, 이 기기에 무엇이 남는지가 나옵니다
5. 받을 것 고르기(사진, 영상 480p, 720p, 1080p), 내 사진 한 장으로 기다려 보기
6. AI 답을 읽고 찾은 것
7. 이번 주 AI 답에 나온 구성과, 늦거나 못 받았을 때의 안내
8. 내 사용량이면 며칠에 다 쓰는지(입력 한 줄, 결과 한 줄, 달력)
9. AI가 말한 요금제를 다 쓴 뒤 속도로 가른 목록

## 작은 화면에서 바뀌는 것

`@media` 줄은 `src/style.css`에 있는 그대로이고, `.stage`, `h1`, `.wrap`은 크기를 정하는 속성만 옮겼습니다.

```css
/* 사진 크기는 화면 높이에서 나머지 높이를 뺀 값으로 정한다. 높이 568인 화면에서도 단추가 잘리지 않는다 */
.stage{aspect-ratio:4/5;width:min(100%,calc((100svh - var(--low,284px))*.8));min-width:200px}
h1{font-size:clamp(19px,5.6vw,25px)}
/* 전에 재 본 사람에게는 사진 아래 한 줄이 더 있어서 그만큼 사진을 줄인다. 폭이 좁으면 그 줄이 꺾이는 만큼 더 줄이고, 낮은 화면에서는 설명을 빼고 사진 자리를 가로로 넓게 쓴다 */
.again{--low:380px}
@media (max-width:374px){.again{--low:416px}}
@media (max-height:700px){.again .why,#again-from{display:none}.again{--low:345px}.news{--low:368px}.again .stage{aspect-ratio:auto;width:100%;height:calc(100svh - var(--low));min-height:196px}}
/* 폭 340 이하: 머리말 간격, 손을 뗀 결과 상자, 달력 칸 사이를 줄이고 구성 고르기를 다음 줄로 */
@media (max-width:340px){.top span{gap:8px;letter-spacing:-.02em}}
@media (max-width:340px){.verdict{padding:8px 10px 10px}.verdict p{font-size:13px}.verdict .act{flex:1 1 120px;padding:0 9px;line-height:1.3;text-align:left}}
@media (max-width:340px){.cal{gap:1px}.cal .d{padding:0 3px}.cal .out{padding:0 1.5px}.calc .row{flex-wrap:wrap}#plan{flex:1 1 100%}}
/* 넓은 화면에서는 사진이 400px보다 커지지 않는다 */
@media (min-width:700px){.stage{width:min(100%,400px)}}
/* 가로로 눕힌 아이폰의 카메라 자리만큼 양옆 여백을 더한다 */
.wrap{max-width:560px;padding:0 max(var(--pad),env(safe-area-inset-right)) 0 max(var(--pad),env(safe-area-inset-left))}
/* 움직임을 줄이도록 설정한 기기에서는 빨대의 물결을 멈춘다 */
@media (prefers-reduced-motion:reduce){.straws [aria-checked=true] i{animation:none}}
```

여섯 크기에서 잰 값과 재는 스크립트는 [phone.md](phone.md)에 있습니다.
