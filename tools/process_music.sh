#!/bin/bash
# Suno 配樂處理：裁頭尾空白、統一響度 -16 LUFS、128kbps、改成英文檔名。
# 用法：bash process_music.sh <來源資料夾> <輸出資料夾>
# 依實際的中文檔名修改下方對照表（左：來源檔名，右：英文場景名）。
SRC="$1"; OUT="$2"; mkdir -p "$OUT"; cd "$SRC" || exit 1
conv(){ [ -f "$1" ] || { echo "找不到：$1"; return; }
  ffmpeg -y -loglevel error -i "$1" -af "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,loudnorm=I=-16:TP=-1.5:LRA=11" -ar 44100 -ac 2 -b:a 128k "$OUT/$2.mp3" && echo "$2 <- $1"; }
conv "標題畫面.mp3" title & conv "大廳.mp3" lobby & conv "取經路（地圖、選關）.mp3" map & conv "編隊、神佛譜、煉丹爐、圖鑑（停留思考的畫面）.mp3" menu & wait
conv "劇情對話（一般）.mp3" story & conv "劇情（妖怪出場、緊張段落）.mp3" story-tense & conv "一般戰鬥（打小妖、魔王半血以上）.mp3" battle & conv "魔王戰（半血暴走後可以換成這首）.mp3" boss & wait
conv "卷末試煉（雙魔王）.mp3" trial & conv "勝利.mp3" win & conv "收服妖怪（葫蘆收妖）.mp3" catch & conv "戰敗.mp3" lose & conv "八十一難全部圓滿（最終結局）.mp3" ending & wait
cd "$OUT"; for f in *.mp3; do echo "$f $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" | cut -d. -f1)s"; done
