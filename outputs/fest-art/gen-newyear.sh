#!/bin/bash
# 跨年倒數鐘王與煙火背景：只用 Codex 內建 image_gen（ChatGPT 帳號），不走 API
cd "$(dirname "$0")"; unset OPENAI_API_KEY
eval "$(sed -n '/^RULES=/p;/^SAME=/p;/^ATK=/p;/^WIND=/p;/^FOL=/p' /d/chinese-raid-online/work/xiyou-art/mid2.sh)"
gen(){ local out=$1 txt=$2; shift 2; local IMG=(); for f in "$@"; do IMG+=(-i "$f"); done; [ -s "$out.png" ] && return
 codex exec --skip-git-repo-check -s workspace-write -C "$PWD" "${IMG[@]}" > "log-$out.txt" 2>&1 <<EOF
$RULES

$txt

After generating, copy the final PNG into the current folder as $out.png and print its full path.
EOF
}
gen bg-newyear "The attached image is ONLY a style reference: match its 2D HD pixel-art background rendering. Draw a NEW wide landscape battle background (16:9): New Year's Eve midnight over an ancient Chinese city, huge colorful fireworks filling the night sky, a tall wooden bell tower and city walls lit with warm lights, river reflecting the fireworks, open flat stone plaza across the lower 40% of the picture for characters to stand on. No people, no text, no letters, no numerals, no frame." ref-bg-chechi.png &
gen px-newyear "The attached image is ONLY a style reference: match its 2D HD pixel-art rendering (crisp visible square pixels, limited palette, soft rim light, small dark outline) and stocky chibi proportions. Draw a DIFFERENT, original character: the BELL DEMON KING, a grand demon-king-class boss who refuses to let the old year end: a burly living ancient Chinese BRONZE BELL with a fierce but slightly comical face on the bell body, glowing amber eyes, dragon-shaped bell loop on top like a crown, green patina and gold cloud patterns, strong bronze arms and short sturdy armored legs, deep-blue starry cape, holding a big wooden bell-striking log like a battering club, a small golden hourglass hanging at the waist. Full-body side view battle sprite in idle stance, FACING RIGHT, standing on its feet. Plain solid flat pure magenta background (#FF00FF), no shadow, no ground, no text, no letters, no numerals, no frame, no other characters. Original design, not resembling any existing game, film or anime character." ref-px-qingshi.png
SAME="${SAME//solid pure white background (#FFFFFF)/solid flat pure magenta background (#FF00FF)}"
gen atk-newyear "$SAME $ATK The bell demon king rams the wooden log forward, amber-gold sound-wave swoosh. No magenta or pink in the effect." px-newyear.png
gen wind-newyear "$SAME $WIND The bell demon king pulls the wooden log far back." px-newyear.png atk-newyear.png &
wait; ls -la *newyear.png
