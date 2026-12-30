// 後期難度試算（唯讀）：先把學生進度匯出成 JSON（nan、data 兩欄，放專案外，用完刪除，不可提交），再執行
// QI=1 node tools/endgame_balance.cjs <進度.json> <每格場數> 28,32,t7,t8 "血倍率,攻擊倍率;…" [第幾位，0 起算]　QI=1 代表每回合用一顆聚氣丹
const fs=require('fs');const [,,PF,N0,ST,VARS,PR]=process.argv,N=+N0;
const rf=fs.readFileSync.bind(fs);const reps=[['H=bossHP(nn)*ease,A=bossAtk(nn)*ease','H=bossHP(nn)*ease*(globalThis.KHP||1),A=bossAtk(nn)*ease*(globalThis.KATK||1)'],["let relic=null;","let relic=globalThis.__R=null;"]];
fs.readFileSync=(f,...a)=>{let t=rf(f,...a);if(typeof t==='string'&&/game\.js$/.test(String(f))&&!/relic-preview/.test(f))for(const [o,n] of reps){if(!t.includes(o))throw Error('找不到 '+o);t=t.split(o).join(n)}return t};
const game=fs.readFileSync('src/game.js','utf8'),tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const loop=game.slice(game.indexOf('const loop=async()=>{')+'const loop='.length,game.indexOf('const startBattle=async()=>{')).trim().replace(/;$/,'');
const XTQ=+(game.match(/abOn\("erlang-1"\)&&f&&f\.hp>0&&Math\.random\(\)<([.\d]+)/)||[0,.25])[1];
const R=rf('src/relic.js','utf8').replace(/\r\n/g,'\n'),rp=rf('relic-preview/game.js','utf8').replace(/\r\n/g,'\n');
const cut=(t,a,b)=>{const i=t.indexOf(a);if(i<0)throw Error(a);return t.slice(i,t.indexOf(b,i))};
const RELIC=`relic=(()=>{const union=(a,b)=>[...new Set([...a,...b])];const flash=()=>{},hud=()=>{},samplePace=()=>{},sound=()=>{},mix=()=>{},score=()=>{},cinema=()=>{},keys=['wk','bj','ss','bl'];
const data=()=>save.relic;const combos=[0,1,2,3,4],cards=[...Array(12).keys()],runes=[[],[],[]];
${cut(R,'function power(b)','function gainLine')}
const count=${cut(R,'const count=','function protect').slice('const count='.length)}
async function choose(b,gold){const o=shuffle(cards.filter(i=>!b.c.includes(i)));let pr=o.find(j=>j<10&&b.c.includes(j^1));const j=pr??o[0]??1;const g=gold&&j!==4&&j!==6?2:1;for(let k=0;k<g;k++)b.c.push(j);if(j===2)b.shield+=24*g;if(gold&&g===1)b.shield+=30}
${cut(R,'function protect(','function settle')}
function start(){const s=data(),h=keys.indexOf(pickMain);if(stage.tower){stats.relic=null;return}const lv=s.lv[h],i=h*3+s.p[h];stats.relic={i,h,lv,path:lv>=2?i:-1,rune:lv>=3?s.rune:-1,chain:0,c:[],hits:0,shield:0,rule:-1,earned:[0,0,0],ret:0};if(lv)main.atk+=4}
return {start,answer,protect,reflect,endRound,gain:()=>'',broken(){},defeat(){},leave(){},quit(){},settle:()=>'',entry:()=>'',buffs:()=>null,pace:{level:0}}})();`;
const rows=JSON.parse(rf(PF,'utf8'));const all=(rows[0]||rows).results.map(x=>({nan:x.nan,s:JSON.parse(x.data)})).sort((a,b)=>b.nan-a.nan);
const pick=(PR||'0,1,2,3').split(',').map(Number);
async function battle(sv,st,p,seed,[kh,ka]){const c=fixture();let q=seed>>>0;c.Math.random=()=>{q=(Math.imul(q,1664525)+1013904223)>>>0;return q/4294967296};
 Object.assign(c,{P:p,QI:process.env.QI==="1",POL:process.env.POL||"b3",SID:st,XTQ_P:XTQ,SV:JSON.stringify(sv),KHP:kh,KATK:ka});
 c.run(`update=()=>{if(foes[target]&&foes[target].hp<=0){const i=foes.findIndex(f=>f.hp>0);if(i>=0)target=i}};
 xtq=async f=>{if(abOn("erlang-1")&&f&&f.hp>0&&Math.random()<XTQ_P){await strike(main,f,{mult:.6})}};
 const lvOf=l=>/易|基本/.test(l)?.05:/難|挑戰/.test(l)?-.05:0;
 ask=async(q,label)=>{shuffle(q.a.slice());const ok=Math.random()<Math.max(0,Math.min(1,P+lvOf(label)));stats.asked++;if(ok){stats.right++;if(inBattle)sfGain(label)}else stats.wrongs.push(q);if(inBattle&&!fuBusy)await relic?.answer(ok,q);return ok};
 playerTurn=async()=>{if(round>200)throw Error('round cap');party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});update();boost=0;menuMode='main';resolveTurn=()=>{};cmdOn=true;const f=foes[target];if(QI){energy=3;morale=Math.min(10,morale+1)}
  let k=sfNow&&round>=sfReady?'sf':energy>=3&&POL!=='spc'?'skill':sfNow&&morale>=10&&energy>=3?'ult':energy>=3?'spc':f&&!f.mini&&f.weak.some(w=>!w[1])&&POL==='spc'?'rev':'skill';if(k==='skill')boost=energy>=3?3:0;await act(k)};
 for(const k of Object.keys(save))delete save[k];Object.assign(save,JSON.parse(SV));saveDefaults();save.tut={skip:1,sfskip:1,featskip:1};persist=()=>{};
 save.relic={lv:[0,0,0,0],p:[0,0,0,0],runes:[],rune:-1,energy:0,total:[0,0,0],at:0,book:[],...(save.relic||{})};
 EASY=[];MED=[];HARD=[];LORE={};pools={e:[],m:[],h:[]};for(const l of [EASY,MED,HARD])for(let i=0;i<40;i++)l.push({q:'測試'+i,a:['a','b','c','d'],t:'',x:'',drawLevel:l===HARD?'h':'m'});
 stage=typeof SID==='string'?makeTrial(+SID.slice(1)):STAGES.find(s=>s.id===SID);pickMain=save.lastMain;pickAllies=save.lastAllies.slice();lastResult=null;
 ${RELIC}
 const realLoop=${loop};loop=()=>{globalThis.bp=realLoop()};`.replace('persist=()=>{};',''));
 try{await c.run('startBattle()');await c.bp;return c.run('({r:lastResult.r,round,asked:stats.asked,dan:stats.dan})')}catch(e){return {r:'error',error:e.stack.slice(0,300)}}}
(async()=>{const errs=new Set();for(const v of VARS.split(';')){const k=v.split(',').map(Number);for(const i of pick){const {s}=all[i];const acc=s.stat.right/s.stat.asked;let out=[];for(const st0 of ST.split(',')){const st=/^t/.test(st0)?st0:+st0;let w=0,n=0,a=0,d=0;for(let j=0;j<N;j++){const r=await battle(s,st,acc,777+j*7919+i*131,k);if(r.r==='error'){errs.add(r.error);continue}n++;a+=r.asked;d+=r.dan;if(r.r==='win')w++}out.push(`${st0}:${Math.round(100*w/n)}%/${(a/n).toFixed(1)}題/丹${(d/n).toFixed(1)}`)}
 console.log(`血×${k[0]} 攻×${k[1]} #${i+1}(${Math.round(acc*100)}%)`,out.join('  '))}}if(errs.size)console.log('ERR',[...errs].slice(0,3).join('\n'))})()
