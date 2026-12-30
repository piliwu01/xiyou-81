// 影子挑戰勝率試算：node tools/shadow_balance.cjs [每格場數]。隊伍取正式遊戲的師徒、魔王與融合妖怪。
const fs=require('node:fs'),R=Math.random,N=+process.argv[2]||3000
const C=new Function(fs.readFileSync('src/shadow-rules.js','utf8')+';return Shadow')()
const g=fs.readFileSync('src/game.js','utf8').replace(/\r\n/g,'\n'),B=g.slice(g.indexOf('const BOSS={'),g.indexOf('const MINI='))
const heads=[...B.matchAll(/^ (\w+):\{n:"[^"]*",.*?\be:"(.)"/gm)],ais=[...B.matchAll(/\bai:"(\w+)"/g)].map(m=>m[1])
if(heads.length!==32||ais.length!==32)throw Error('魔王資料解析失敗 '+heads.length+'/'+ais.length)
const pool={wk:'金',bj:'木',ss:'土',bl:'水'};for(const k in pool)pool[k]={k,e:pool[k],as:C.HERO[k].as,max:C.HERO[k].hp}
heads.forEach((m,i)=>{const x=C.KIND[ais[i]];pool[m[1]]={k:m[1],e:m[2],as:x.as,max:x.hp}})
for(const m of fs.readFileSync('src/fusion.js','utf8').matchAll(/^ *\['\w+','\w+','([^']+)','(.)'/gm))pool['fu'+m[1]]={k:'fu',e:m[2],as:'atk',max:C.KIND.atk.hp}
const P={較弱:[.55,.45,.3],一般:[.75,.62,.48],較強:[.9,.8,.68]},low=S=>C.live(S.foe).slice().sort((a,b)=>a.hp-b.hp)[0].id
const PLAN={只出招:S=>['skill',0,C.lead(S.foe).id],會用能量:S=>[S.me.energy>=3?'ult':'skill',0,low(S)],愛蓄力:S=>['skill',Math.min(2,S.me.energy),low(S)],
 常防禦:S=>[S.me.energy>=3?'ult':S.round%2?'def':'skill',0,low(S)],亂按:S=>[S.me.energy>=3&&R()<.5?'ult':R()<.2?'def':'skill',Math.floor(R()*(Math.min(2,S.me.energy)+1)),C.live(S.foe)[Math.floor(R()*C.live(S.foe).length)].id]}
function play(a,b,p,plan,tier){const S=C.start(a,b);while(!C.over(S))for(const w of ['me','foe']){if(C.over(S))break;C.begin(S,w)
 let cmd,bo,ok,t;if(w==='me'){[cmd,bo,t]=plan(S);if(cmd!=='skill')bo=0;ok=R()<p['emh'.indexOf(C.level(cmd,bo))]}else{const m=C.think(S,tier);cmd=m.cmd;bo=m.boost;ok=m.ok;t=C.aimOf(S,tier)}
 const L=C.lead(S[w]);C.act(S,w,cmd,bo,ok,t);for(const u of S[w].us)if(u!==L&&u.hp>0&&!C.over(S))C.assist(S,u,w==='me'?t:C.aimOf(S,tier));if(w==='foe')C.end(S)}
 return [C.result(S),Math.min(S.round,C.ROUNDS)]}
const L=['wk','bj','ss','bl'],T=Object.keys(pool),any=a=>a[Math.floor(R()*a.length)],mix=a=>a.slice().sort(()=>R()-.5)
const team=(l=any(L),must)=>[l,...(must?[must]:[]),...mix(T.filter(k=>k!==l&&k!==must))].slice(0,4).map(k=>pool[k])
const rate=f=>{let w=0,r=0;for(let i=0;i<N;i++){const [x,n]=f();if(x==='win')w++;r+=n}return Math.round(100*w/N)+'%('+(r/N).toFixed(1)+')'}
for(const n in P)for(const m in PLAN)console.log(n,m,Object.keys(C.TIER).map(t=>C.TIER[t].n+rate(()=>play(team(),team(),P[n],PLAN[m],t))).join('　'))
const base=(a)=>rate(()=>play(a(),team(),P.一般,PLAN.會用能量,'even'))
console.log('主角',L.map(l=>l+base(()=>team(l))).join('　'));console.log('類型',Object.keys(C.AS).map(as=>C.AS[as][0]+base(()=>{const l=any(L);return team(l,any(T.filter(k=>k!==l&&pool[k].as===as)))})).join('　'))
console.log('五行',[...'金木水火土'].map(e=>e+base(()=>{const l=any(L);return team(l,any(T.filter(k=>k!==l&&pool[k].e===e)))})).join('　'))
