#!/bin/bash
# Assembles the 25 s silent vertical draft from raw/ clips and cards/. Usage: build.sh <work dir>
set -e; W=$1; X=0.2667
E="-c:v libx264 -crf 12 -preset fast -pix_fmt yuv420p -r 30"
scr(){ ffmpeg -v error -y -loop 1 -framerate 30 -i cards/bg.png -loop 1 -framerate 30 -i cards/frame.png -ss $2 -i raw/$1.mp4 -loop 1 -framerate 30 -i cards/mask.png -loop 1 -framerate 30 -i cards/$1.png -filter_complex "[3]crop=760:1548:0:0,format=gray[m];[2]setpts=PTS-STARTPTS,fps=30,crop=1080:2200:0:140,scale=760:1548:flags=lanczos,tpad=stop_mode=clone:stop_duration=5,format=rgba[v];[v][m]alphamerge[p];[4]format=rgba,fade=in:st=0.15:d=0.5:alpha=1[c];[0][1]overlay[a];[a][p]overlay=160:314[b];[b][c]overlay,format=yuv420p" -t $3 $E $W/$1.mp4; }
still(){ ffmpeg -v error -y -loop 1 -framerate 30 -i cards/bg.png -loop 1 -framerate 30 -i cards/$1.png -filter_complex "[0][1]overlay,scale=3240:-1,zoompan=z='1+0.0004*on':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=1:s=1080x1920:fps=30,format=yuv420p$3" -t $2 $E $W/$1.mp4; }
still hook 3.2667 ",fade=in:st=0:d=0.5" & still end 4 ",fade=out:st=3.6:d=0.4" &
scr vrat 1.2 4.2667 & scr panchang ${PSTART:-3.6} 4.2667 & wait
scr japa 2 4.2667 & scr dharmveer 1.6 3.2667 & scr panchatantra 1.5 3.2667 & wait
f=fade:duration=$X
ffmpeg -v error -y -i $W/hook.mp4 -i $W/vrat.mp4 -i $W/panchang.mp4 -i $W/japa.mp4 -i $W/dharmveer.mp4 -i $W/panchatantra.mp4 -i $W/end.mp4 -filter_complex "[0][1]xfade=$f:offset=3[a];[a][2]xfade=$f:offset=7[b];[b][3]xfade=$f:offset=11[c];[c][4]xfade=$f:offset=15[d];[d][5]xfade=$f:offset=18[e];[e][6]xfade=$f:offset=21,format=yuv420p" -an -c:v libx264 -crf 18 -preset slow -r 30 -movflags +faststart exports/shoonaya-android-vertical-draft1.mp4
