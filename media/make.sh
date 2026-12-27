#!/bin/zsh
# 체험용 사진 6장과 영상 3개를 원본 영상에서 만든다. 원본은 저장소에 넣지 않는다.
# 쓰는 법: SRC=<원본 폴더> media/make.sh [video]      (ffmpeg, cjpeg 필요)
# 사진이나 영상을 바꾸려면 아래 목록의 파일, 시각, 자를 곳만 고치고 다시 돌린 뒤 node lib/media-map.mjs, node media/og.mjs, npm run build 를 한다.
set -e
cd "$(dirname "$0")/.."
: ${SRC:?원본 폴더를 SRC 로 주세요}
O=media; T=$(mktemp -d); mkdir -p $O
FIT="crop='min(iw,ih*1.2)':'min(ih,iw/1.2)'"   # 가로 6, 세로 5 로 가운데를 자른다

# 번호, 원본, 장면 시각(초), 자를 곳. 한 줄씩 차오르게 하려고 줄마다 다시 시작 표시를 넣는다(-restart 1).
photo(){ ffmpeg -v error -y -ss $3 -i "$SRC/$2" -frames:v 1 -vf "$4,scale=864:720:flags=lanczos" $T/p.ppm; cjpeg -quality ${5:-93} -baseline -restart 1 -outfile $O/photo-$1.jpg $T/p.ppm; }
photo 1 bali/IMG_3695.MOV 3 "crop=900:750:0:480"
photo 2 jeju/IMG_8956.MP4 1.5 "$FIT"
photo 3 bali/IMG_3539.MOV 1.5 "crop=1080:900:0:300"
photo 4 jeju/IMG_0453.MP4 1.5 "crop=864:720:0:0"
photo 5 jeju/IMG_9450.MP4 1.5 "$FIT"
photo 6 jeju/IMG_9453.MP4 1.5 "$FIT"
VIDEO_SRC=bali/IMG_3695.MOV; VIDEO_AT=3.5
VIDEO_CROP="crop=iw*0.85:ih*0.85:0:ih*0.075"   # 오른쪽 끝의 가게와 사람이 나오지 않게 왼쪽 85%만 쓴다
# 아이폰 원본은 HDR(HLG, bt2020)이다. 그대로 두면 아이폰 Safari 에서 하얗게 뜨므로 일반 색(bt709)으로 바꾼다.
SDR="setparams=color_primaries=bt2020:color_trc=bt2020-10:colorspace=bt2020nc,colorspace=all=bt709:iall=bt2020:fast=0,format=yuv420p"
if [ "$1" = video ]; then
  for spec in "480 854 1000k 1100k" "720 1280 2380k 2500k" "1080 1920 4850k 5000k"; do
    set -- ${=spec}
    ffmpeg -v error -y -ss $VIDEO_AT -t 10 -i "$SRC/$VIDEO_SRC" -an -map_metadata -1 -vf "$VIDEO_CROP,scale=$1:$2,fps=30,$SDR" -c:v libx264 -preset slow -profile:v high -g 30 -b:v $3 -maxrate $4 -bufsize $4 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart $O/sea-$1p.mp4
  done
  ffmpeg -v error -y -i $O/sea-1080p.mp4 -frames:v 1 -vf "scale=540:960" -q:v 5 $O/sea-poster.jpg
fi
rm -rf $T
ls -l $O | awk '{print $5, $9}'
