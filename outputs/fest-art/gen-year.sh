#!/bin/bash
# 全年節慶怪物（每隻站姿＋出招，同時最多 3 隻）：只用 Codex 內建 image_gen（ChatGPT 帳號），不走 API
cd "$(dirname "$0")"; unset OPENAI_API_KEY
eval "$(sed -n '/^RULES=/p;/^SAME=/p;/^ATK=/p;/^WIND=/p;/^FOL=/p' /d/chinese-raid-online/work/xiyou-art/mid2.sh)"
gen(){ local out=$1 txt=$2; shift 2; local IMG=(); for f in "$@"; do IMG+=(-i "$f"); done; [ -s "$out.png" ] && return
 codex exec --skip-git-repo-check -s workspace-write -C "$PWD" "${IMG[@]}" > "log-$out.txt" 2>&1 <<EOF
$RULES

$txt

After generating, copy the final PNG into the current folder as $out.png and print its full path.
EOF
}
SAME="${SAME//solid pure white background (#FFFFFF)/solid flat pure magenta background (#FF00FF)}"
P="The attached image is ONLY a style reference: match its 2D HD pixel-art rendering (crisp visible square pixels, limited palette, soft rim light, small dark outline) and stocky chibi proportions. Draw a DIFFERENT, original character, a grand demon-king-class boss: "
Q=" Full-body side view battle sprite in idle stance, FACING RIGHT, standing on the ground. No magenta or pink colors on the character. Plain solid flat pure magenta background (#FF00FF), no shadow, no ground, no text, no letters, no frame, no other characters. Original design, not resembling any existing game, film or anime character."
mk(){ gen px-$1 "$P$2$Q" ref-px-qingshi.png; [ -s px-$1.png ] && gen atk-$1 "$SAME $ATK $3 No magenta or pink in the effect." px-$1.png; }
run(){ while [ $(jobs -rp | wc -l) -ge 3 ]; do wait -n; done; mk "$@" & }
run arbor "the WOOD-BORER BEETLE KING, an upright burly longhorn beetle demon with glossy dark-brown shell, long striped antennae, huge jaws, bark-and-leaf armor, holding a big jagged saw-toothed wooden axe." "The beetle king swings the axe forward, green-brown swoosh."
run qingming "the DRIZZLE DEMON, an upright chubby grey-blue rain-cloud demon with a sleepy grumpy face, wearing an ancient Chinese straw rain cape and bamboo hat, holding a big oiled-paper umbrella like a spear, raindrops dripping." "The rain demon thrusts the closed umbrella forward, blue water swoosh."
run mother "the LAZY WORM KING, an upright fat yellow-green caterpillar demon in rumpled ancient Chinese pajamas robe and a tilted small gold crown, many stubby arms, holding a big feather duster it refuses to use, yawning." "The lazy worm king flings a big pillow forward with a bored face, yellow-green swoosh."
run duanwu "the FIVE-POISON TOAD KING, a huge upright warty green toad demon with golden eyes, dark-purple and gold ancient Chinese armor decorated with a centipede, scorpion, snake and spider motifs, holding a venom-green trident." "The toad king thrusts the trident forward, venom-green swoosh."
run dashu "the GREAT-HEAT FIRE CROW KING, an upright three-legged sun-crow demon with blazing orange and red feathers, a golden sun disc behind its back, bronze armor, sweating fiercely, holding a huge flaming palm fan." "The fire crow king sweeps the flaming fan forward, orange fire swoosh."
run qixi "the MILKY-WAY WATER DRAGON, an upright stout river dragon demon with deep-blue starry scales, silver mane like flowing stars, jade horns, silver ancient Chinese armor, holding a long starry water halberd that blocks the river crossing." "The river dragon sweeps the halberd forward, starry blue-silver water swoosh."
run zhongyuan "the GLUTTON GOBLIN KING, a big round-bellied blue-skinned goblin demon with a comical greedy grin, small horns, a red-and-gold ancient Chinese vest, a napkin around the neck, holding a giant ladle, a stack of steamed buns tied on its back. Funny, not scary." "The goblin king swings the giant ladle forward, golden-orange swoosh."
run midautumn "the MOON-EATING CELESTIAL HOUND, a big four-legged black-and-indigo hound beast with silver cloud patterns, glowing golden eyes, gold collar, a glowing round full moon with one bite taken held in its jaws." "The hound leaps forward to bite, the moon glowing in its jaws, silver-gold swoosh."
run chongyang "the MOUNTAIN MIST APE KING, an upright burly grey ape demon with a white misty mane, red face, bamboo-and-stone armor, chrysanthemum flowers on the shoulder, holding a stone-headed climbing staff." "The ape king smashes the staff forward, white mist and golden petals swoosh."
run halloween "the PUMPKIN KING, an upright demon whose head is a big carved orange pumpkin lantern with glowing yellow eyes and comical grin, tattered dark-green ancient Chinese general robe and cape made of vines, holding a scythe-like vine hook and a small bucket of candies. Funny, not gory." "The pumpkin king swings the vine hook forward, orange glowing swoosh."
run lidong "the FROST TORTOISE GENERAL, an upright massive dark-blue tortoise demon with a shell covered in thick ice crystals, white frosty beard, heavy winter fur collar and iron ancient Chinese armor, holding a big ice hammer." "The tortoise general swings the ice hammer forward, icy-blue swoosh."
wait; ls *.png
