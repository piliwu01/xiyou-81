#!/bin/bash
# 聖誕雪鹿大王與雪夜背景：只用 Codex 內建 image_gen（ChatGPT 帳號），不走 API
cd "$(dirname "$0")"; unset OPENAI_API_KEY
eval "$(sed -n '/^RULES=/p;/^SAME=/p;/^ATK=/p;/^WIND=/p;/^FOL=/p' /d/chinese-raid-online/work/xiyou-art/mid2.sh)"
gen(){ local out=$1 txt=$2; shift 2; local IMG=(); for f in "$@"; do IMG+=(-i "$f"); done; [ -s "$out.png" ] && return
 codex exec --skip-git-repo-check -s workspace-write -C "$PWD" "${IMG[@]}" > "log-$out.txt" 2>&1 <<EOF
$RULES

$txt

After generating, copy the final PNG into the current folder as $out.png and print its full path.
EOF
}
gen bg-xmas "The attached image is ONLY a style reference: match its 2D HD pixel-art background rendering. Draw a NEW wide landscape battle background (16:9): a snowy ancient Chinese mountain town on a Christmas-season winter night, snow on curved tiled roofs, tall snow-covered pine trees decorated with warm glowing lights, golden stars and red ribbons, gentle snowfall, aurora in the sky, open flat snowy stone plaza across the lower 40% of the picture for characters to stand on. No people, no text, no letters, no frame." ref-bg-chechi.png &
gen px-xmas "The attached image is ONLY a style reference: match its 2D HD pixel-art rendering (crisp visible square pixels, limited palette, soft rim light, small dark outline) and stocky chibi proportions. Draw a DIFFERENT, original character: the SNOW REINDEER DEMON KING, a mischievous grand demon-king-class boss who steals presents: an upright two-legged burly reindeer demon with frosty silver-white and ice-blue fur, huge branching icy antlers hung with small golden bells and red ribbons, a dark brown nose, a deep-green and crimson ancient Chinese general's armor with white fur trim, one hand gripping a candy-striped red-and-white war staff, the other holding a big bulging sack of wrapped gift boxes over the shoulder, smug grin. Full-body side view battle sprite in idle stance, FACING RIGHT, standing on its feet. Plain solid pale magenta background (#FF00FF pure magenta, flat), no shadow, no ground, no text, no frame, no other characters. Original design, not resembling any existing game, film or anime character." ref-px-qingshi.png
SAME="${SAME//solid pure white background (#FFFFFF)/solid flat pure magenta background (#FF00FF)}"
gen atk-xmas "$SAME $ATK The reindeer demon king swings the striped staff forward, ice-blue and white swoosh. No magenta or pink in the effect." px-xmas.png
gen wind-xmas "$SAME $WIND The reindeer demon king pulls the striped staff far back." px-xmas.png atk-xmas.png &
wait; ls -la *xmas.png
