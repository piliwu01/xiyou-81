#!/bin/bash
# 年獸與元宵背景：只用 Codex 內建 image_gen（ChatGPT 帳號），不走 API
cd "$(dirname "$0")"; unset OPENAI_API_KEY
eval "$(sed -n '/^RULES=/p;/^SAME=/p;/^ATK=/p;/^WIND=/p;/^FOL=/p' /d/chinese-raid-online/work/xiyou-art/mid2.sh)"
gen(){ local out=$1 txt=$2; shift 2; local IMG=(); for f in "$@"; do IMG+=(-i "$f"); done; [ -s "$out.png" ] && return
 codex exec --skip-git-repo-check -s workspace-write -C "$PWD" "${IMG[@]}" > "log-$out.txt" 2>&1 <<EOF
$RULES

$txt

After generating, copy the final PNG into the current folder as $out.png and print its full path.
EOF
}
gen bg-yuanxiao "The attached image is ONLY a style reference: match its 2D HD pixel-art background rendering. Draw a NEW wide landscape battle background (16:9): an ancient Chinese town street on Lantern Festival night, rows of glowing red and gold paper lanterns, a full moon, distant pagoda and river with floating lanterns, open flat stone plaza across the lower 40% of the picture for characters to stand on. No people, no text, no letters, no frame." ref-bg-chechi.png &
gen px-nian "The attached image is ONLY a style reference: match its 2D HD pixel-art rendering (crisp visible square pixels, limited palette, soft rim light, small dark outline) and stocky chibi proportions. Draw a DIFFERENT, original character: the NIAN beast (年獸) of Chinese New Year folklore, a grand demon-king-class boss: a big four-legged lion-like beast with ONE horn, dark indigo-blue shaggy fur, a wild flame-shaped crimson and gold mane, golden cloud patterns on its shoulders, huge fangs, round fierce but slightly comical eyes, thick clawed paws, a bushy curled tail. Full-body side view battle sprite in idle stance, FACING RIGHT, standing on the ground on its paws. Plain solid pure white background (#FFFFFF), no shadow, no ground, no text, no frame, no other characters. Original design, not resembling any existing game or anime character." ref-px-qingshi.png
gen atk-nian "$SAME $ATK The Nian beast lunging and pouncing forward with one clawed paw swiping, crimson-gold swoosh." px-nian.png
gen wind-nian "$SAME $WIND The Nian beast crouches back ready to pounce." px-nian.png atk-nian.png &
gen fol-nian "$SAME $FOL The Nian beast landing after its pounce." px-nian.png atk-nian.png &
wait; ls -la *.png
