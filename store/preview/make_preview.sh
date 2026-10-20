#!/bin/sh
# App Store app preview (6.9" iPhone, 886x1920, ~20 s, app footage only: Apple rule 2.3.4).
# Sources: the simulator screen recordings behind the reels (Desktop/Sahada-Stories) and the new Kartım capture.
# Writes app-preview-6.9.mp4 next to this script. Run: sh store/preview/make_preview.sh
set -e
cd "$(dirname "$0")"
ST=~/Desktop/Sahada-Stories
python3 - <<'PY'
from PIL import Image, ImageDraw, ImageFont
F = '../../apps/mobile/node_modules/@expo-google-fonts/barlow-condensed/800ExtraBold_Italic/BarlowCondensed_800ExtraBold_Italic.ttf'
for i, (w, a) in enumerate([('YAKININDAKİ', 'MAÇI BUL'), ('İKİ DOKUNUŞLA', 'KADRODASIN'), ('KADRO DOLUNCA', 'MAÇ ONAYLANIR'),
                            ('TAKIM ARKADAŞLARINI', 'PUANLA'), ('KARTIN HER MAÇLA', 'GELİŞİR')], 1):
    im = Image.new('RGBA', (886, 1920), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for y in range(260): d.line([(0, y), (886, y)], fill=(4, 10, 7, int(235 * (1 - y / 260) ** 0.6)))
    f = ImageFont.truetype(F, 64)
    for k, (t, c) in enumerate([(w, (255, 255, 255)), (a, (198, 242, 58))]):
        d.text((443, 40 + k * 68), t, font=f, fill=c, anchor='ma')
    im.save(f'cap{i}.png')
PY
V="scale=886:-2,crop=886:1920:0:0,fps=30,setsar=1"
ffmpeg -v error -y -i $ST/reel4/join30.mp4 -i $ST/reel2/lobby30.mp4 -i $ST/reel3/rate30.mp4 -loop 1 -t 2.3 -i ../raw/06-kart.png \
 -loop 1 -i cap1.png -loop 1 -i cap2.png -loop 1 -i cap3.png -loop 1 -i cap4.png -loop 1 -i cap5.png -i $ST/reel4/music.wav \
 -filter_complex "\
[0:v]trim=16.6:20.3,setpts=PTS-STARTPTS,$V[a];\
[0:v]trim=21.6:23.0,setpts=PTS-STARTPTS,$V[b];\
[0:v]trim=27.3:30.3,setpts=(PTS-STARTPTS)/1.5,$V[c];\
[0:v]trim=30.5:33.0,setpts=PTS-STARTPTS,$V[d];\
[1:v]trim=2.6:12.0,setpts=(PTS-STARTPTS)/2.5,$V[e];\
[1:v]trim=12.0:13.6,setpts=PTS-STARTPTS,$V[f];\
[2:v]trim=19.5:25.5,setpts=(PTS-STARTPTS)/2,$V[g];\
[3:v]scale=886:-2,crop=886:1920:0:0,fps=30,setsar=1,zoompan=z='1+0.0008*on':x='iw/2-(iw/zoom/2)':y='0':d=1:s=886x1920:fps=30[h];\
[a][b][c][d][e][f][g][h]concat=n=8:v=1:a=0,format=rgba[v0];\
[v0][4:v]overlay=enable='between(t,0,3.7)'[v1];[v1][5:v]overlay=enable='between(t,3.7,9.6)'[v2];\
[v2][6:v]overlay=enable='between(t,9.6,14.96)'[v3];[v3][7:v]overlay=enable='between(t,14.96,17.96)'[v4];\
[v4][8:v]overlay=enable='gte(t,17.96)',format=yuv420p[out];\
[9:a]atrim=6.5:27,asetpts=PTS-STARTPTS,afade=t=in:d=0.3,afade=t=out:st=19.4:d=0.8,aresample=44100[aud]" \
 -map "[out]" -map "[aud]" -t 20.26 -r 30 -c:v libx264 -profile:v high -b:v 10M -maxrate 12M -bufsize 20M -c:a aac -b:a 256k -ac 2 -movflags +faststart app-preview-6.9.mp4
rm -f cap*.png
ffprobe -v error -show_entries format=duration:stream=width,height,r_frame_rate -of csv=p=0 app-preview-6.9.mp4
