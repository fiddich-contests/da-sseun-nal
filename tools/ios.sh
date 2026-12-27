#!/bin/zsh
# 아이폰 Safari(iOS 시뮬레이터)에서 첫 화면을 손가락 입력으로 눌러 보고 화면을 찍는다.
# 쓰는 법: tools/ios.sh <주소> <켜 둔 기기 UDID> [저장 폴더]   (xcrun simctl, axe 필요)
# 누르는 자리는 iPhone 18 Pro(402×874pt)에서 꾹 누르는 단추의 가운데다. 다른 기기면 HOLD_X, HOLD_Y 로 준다.
set -e
cd "$(dirname "$0")/.."
URL=$1; U=$2; OUT=${${3:-docs/screens}:A}; X=${HOLD_X:-201}; Y=${HOLD_Y:-732}
TMP=$(mktemp -d)   # 화면은 임시 폴더에 찍고 옮긴다. 외장 디스크에 바로 찍으면 권한 창을 기다리며 멈출 수 있다
shot(){ xcrun simctl io $U screenshot $TMP/ios-$1.png >/dev/null 2>&1; }
xcrun simctl openurl $U "$URL"; sleep 5; shot 1-first
sleep 6                                              # 처음 차오르기가 끝나기를 기다린다
axe touch -x $X -y $Y --down --udid $U >/dev/null; sleep 1.6; shot 2-holding
axe touch -x $((X+14)) -y $((Y+9)) --down --udid $U >/dev/null; sleep 1.4   # 누른 채 손가락을 조금 옮긴다
axe touch -x $((X+14)) -y $((Y+9)) --up --udid $U >/dev/null; sleep 0.6; shot 3-result
xcrun simctl openurl $U "$URL?s=3&i=1080"; sleep 6; shot 4-video-playing   # 3Mbps 로 1080p
sleep 4.5; shot 5-video-stalled; sleep 1; shot 6-video-resumed    # 멈췄다가 다시 재생
xcrun simctl openurl $U "$URL?t=4&s=1"; sleep 3; shot 7-invited             # 받은 사람의 링크
mv $TMP/ios-*.png $OUT/; rmdir $TMP
