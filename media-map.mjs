// site/media 의 실제 파일에서 "몇 바이트를 받으면 어디까지 보이는지"를 재서 data/media.json 에 적는다.
// 사진: JPEG 줄마다 넣어 둔 다시 시작 표시(RST)의 바이트 위치. 영상: 0.1초마다 그때까지 필요한 바이트.
// 실행: node media-map.mjs (ffprobe 필요). 파일을 바꿨을 때만 다시 돌린다.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const DIR = new URL('./site/media/', import.meta.url);

export function jpegRows(buf) {
  let i = 2, height = 0, sos = -1;
  while (i < buf.length) { // 머리 구간을 건너 화면 자료가 시작하는 곳(SOS)을 찾는다
    const marker = buf[i + 1], len = buf.readUInt16BE(i + 2);
    if (marker === 0xc0) height = buf.readUInt16BE(i + 5);
    if (marker === 0xda) { sos = i + 2 + len; break; }
    i += 2 + len;
  }
  const rows = [];
  for (let j = sos; j < buf.length - 1; j++) {
    if (buf[j] === 0xff && buf[j + 1] >= 0xd0 && buf[j + 1] <= 0xd7) rows.push(j); // 여기까지 받으면 한 줄이 끝난다
  }
  rows.push(buf.length);
  return { bytes: buf.length, height, rows };
}

function videoNeed(file) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time,pos,size:format=duration,size', '-of', 'json', file], { maxBuffer: 1 << 26 });
  const j = JSON.parse(out), dur = Number(j.format.duration);
  const packets = j.packets.map(p => ({ t: Number(p.pts_time), end: Number(p.pos) + Number(p.size) })).sort((a, b) => a.t - b.t);
  const need = [];
  let k = 0, max = 0;
  for (let t = 0; t <= dur + 1e-9; t += 0.1) {
    while (k < packets.length && packets[k].t <= t + 0.1) max = Math.max(max, packets[k++].end);
    need.push(max);
  }
  return { bytes: Number(j.format.size), seconds: Math.round(dur * 10) / 10, mbps: Math.round(Number(j.format.size) * 8 / dur / 1e4) / 100, need };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = readdirSync(DIR);
  const photos = files.filter(f => /^photo-\d+\.jpg$/.test(f)).sort().map(f => ({ file: f, ...jpegRows(readFileSync(new URL(f, DIR))) }));
  const videos = Object.fromEntries(files.filter(f => /^sea-\d+p\.mp4$/.test(f)).map(f => [f.match(/\d+/)[0], { file: f, ...videoNeed(new URL(f, DIR).pathname) }]));
  writeFileSync(new URL('./data/media.json', import.meta.url), JSON.stringify({ photos, videos }) + '\n');
  console.log('사진', photos.map(p => `${p.file} ${p.bytes}B ${p.rows.length}줄`).join(', '));
  console.log('영상', Object.entries(videos).map(([k, v]) => `${k}p ${v.bytes}B ${v.seconds}초 ${v.mbps}Mbps`).join(', '));
}
