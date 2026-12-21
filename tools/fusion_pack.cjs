// 開發用離線試玩，獨立存檔和故事題。直接沿用已建好的主線，圖片與音樂從 public 載入。
const fs=require('node:fs')
const read=f=>fs.readFileSync(f,'utf8')
const lore=JSON.parse(read('fusion/lore.js').split('=')[1])
const demo=`
$("titlescr").classList.remove("on")
// 舊試玩版曾強制跳過所有畫面說明，保留已讀的煉妖教學。
save.tut={skip:true,sfskip:true,prologue:true,fusion:save.tut.fusion}
for(const [k,t] of Object.entries(TUT))if(t.g==="feat"&&k!=="fusion")save.tut[k]=1
for(const s of STAGES)save.caught[s.boss]=true
save.cleared.t1=1
for(const s of volStages(1))save.cleared[s.id]=1
EASY=${JSON.stringify(lore)}.map(([q,...a])=>({q,a}))
MED=[];HARD=[]
fuEnter()
`
let html=read('public/index.html')
if(!html.includes('function fuEnter()'))throw Error('請先執行 build.py')
html=html.replace('<head>','<head><base href="../public/">').replace('xiyou-ch1-v1','xiyou.fusion.demo.main.v2')
 .replace('xiyou-bank-v1','xiyou.fusion.demo.questions').replace('<b>乾坤煉妖爐</b>','<b>煉妖爐・試玩</b>')
 .replace('if(FAST){$("titlescr")','if(true){'+demo+'}else if(FAST){$("titlescr")')
fs.mkdirSync('outputs',{recursive:true})
fs.writeFileSync('outputs/乾坤煉妖爐試玩版.html',html)
