const $=id=>document.getElementById(id),U=Core.U,HEROES=['wk','bj','ss','bl'],IDS=Object.keys(U)
const A=n=>ASSETS[n]||`../public/art/${n}.webp`
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches,FAST=new URLSearchParams(location.search).has('fast')
const wait=ms=>new Promise(r=>setTimeout(r,FAST?1:ms/(db?.speed||1)))
for(const [k,n] of Object.entries({bg:'bg-huaguo',wood:'btn-wood',red:'btn-red',scroll:'scroll-px-wide',qscroll:'quiz-scroll',qcard:'quiz-card',qseal:'quiz-seal'}))document.documentElement.style.setProperty('--'+k,`url("${ASSETS[n]||new URL(A(n),location.href)}")`)
const shuffle=a=>{a=a.slice();for(let i=a.length;i>1;){const j=Math.floor(Math.random()*i--);[a[i],a[j]]=[a[j],a[i]]}return a}
/* 示範同學，皆為虛構 */
const PEERS=[['小安','wk',['bj','ss','bl']],['阿哲','bj',['honghai','tieshan','ss']],['小雨','ss',['baigu','yin','bl']],['子晴','bl',['huangpao','wk','niumo']],['阿凱','wk',['tieshan','honghai','niumo']],['小霖','ss',['bj','niumo','baigu']]].map(([n,l,a])=>({n,l,a}))
const KEY='xy-shadow-demo4',today=()=>new Date(Date.now()+288e5).toISOString().slice(0,10)
let db;try{db=JSON.parse(localStorage.getItem(KEY))}catch{}
const fresh=()=>({day:today(),fought:[],prized:0,dan:0,lead:'wk',allies:['bj','ss','bl'],tier:'easy',speed:1})
const okDb=d=>d&&HEROES.includes(d.lead)&&Array.isArray(d.allies)&&d.allies.length===3&&new Set(d.allies).size===3&&d.allies.every(k=>U[k]&&k!==d.lead)&&Core.TIER[d.tier]&&Array.isArray(d.fought)
if(!okDb(db))db=fresh()
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch{}}
const roll=()=>{if(db.day!==today())Object.assign(db,{day:today(),fought:[],prized:0})}
let shown=[],peer,S,gen=0,busy=false,log=[],wrongs=[],pools={e:[],m:[],h:[]},aim='',boost=0,hpNow={}
const show=id=>{for(const x of document.querySelectorAll('.scr'))x.classList.toggle('on',x.id===id);$('fight').classList.toggle('under',id==='quiz');$(id).scrollTop=0}
// 圖片原本的方向：師徒朝左、妖怪朝右。影子在左邊要朝右，我方在右邊要朝左
const flip=(k,foe)=>!!U[k].hero===foe
const pic=(k,foe,c='')=>`<img class="${c} ${flip(k,foe)?'flip':''}" src="${A('px-'+U[k].img)}" alt="${U[k].n}">`
const trio=(l,a,foe)=>pic(a[0],foe)+pic(l,foe,'lead')+pic(a[1],foe)+pic(a[2],foe)
const deal=()=>{const left=PEERS.filter(p=>!db.fought.includes(p.n)),old=shown;shown=shuffle(left).sort((a,b)=>old.includes(a)-old.includes(b)).slice(0,3)}
function home(){
 gen++;roll();deal();draw();show('home')
}
function draw(){
 $('peers').innerHTML=shown.length?shown.map((p,i)=>`<button class="peer" data-i="${i}"><div class="trio shade">${trio(p.l,p.a,true)}</div><b>${p.n}的隊伍</b><span>主角 ${U[p.l].s}・隊友 ${p.a.map(k=>U[k].s).join('、')}</span></button>`).join(''):'<p style="grid-column:1/-1">今天已經和全部示範同學切磋過了。按「重設試玩」可以再玩一輪。</p>'
 $('swap').disabled=PEERS.length-db.fought.length<=3
 $('quota').textContent=db.prized<3?`今天還有 ${3-db.prized} 場可以領獎勵，試玩已得 ${db.dan} 妖丹`:`今天的獎勵領完了，仍可繼續練習。試玩已得 ${db.dan} 妖丹`
}
const intro=(l,a)=>`絕技「${U[l].ult[0]}」：${U[l].ult[1]}<br>${[l,...a].map(k=>`${U[k].s}（${U[k].e}・${Core.AS[U[k].as][0]}）`).join('、')}`
function prep(){
 $('pn').textContent=peer.n+'的影子';$('pt').innerHTML=trio(peer.l,peer.a,true);$('pt').className='trio shade';$('pd').innerHTML=intro(peer.l,peer.a)
 $('mt').innerHTML=trio(db.lead,db.allies,false);$('md').innerHTML=intro(db.lead,db.allies)
 const chip=(k,on,g)=>`<button class="pick ${on?'on':''}" aria-pressed="${on}" data-${g}="${k}">${pic(k,false)}${U[k].s}<em>${U[k].e}${g==='a'?Core.AS[U[k].as][0]:''}</em></button>`
 $('leads').innerHTML=HEROES.map(k=>chip(k,k===db.lead,'l')).join('')
 $('allies').innerHTML=IDS.filter(k=>k!==db.lead).map(k=>chip(k,db.allies.includes(k),'a')).join('')
 $('an').innerHTML='選 3 位，每回合自動出手<span class="wide">（攻：傷害高　守：擋一擊　補：回血　助：加主角攻擊）</span>'
 $('tiers').innerHTML=Object.entries(Core.TIER).map(([k,t])=>`<button class="tier ${k===db.tier?'on':''}" aria-pressed="${k===db.tier}" data-t="${k}">${t.n}</button>`).join('')
 show('prep')
}
$('peers').onclick=e=>{const b=e.target.closest('.peer');if(b){peer=shown[b.dataset.i];prep()}}
const again=(e,fn)=>{const y=$('prep').scrollTop;fn();keep();prep();$('prep').scrollTop=y;document.querySelector(e)?.focus({preventScroll:true})}
$('leads').onclick=e=>{const k=e.target.closest('button')?.dataset.l;if(k&&k!==db.lead)again(`[data-l=${k}]`,()=>{const i=db.allies.indexOf(k);if(i>=0)db.allies[i]=db.lead;db.lead=k})}
// 固定 3 位，新選的取代最早選的那位
$('allies').onclick=e=>{const k=e.target.closest('button')?.dataset.a;if(k&&!db.allies.includes(k))again(`[data-a=${k}]`,()=>{db.allies=[...db.allies.slice(1),k]})}
$('tiers').onclick=e=>{const k=e.target.closest('button')?.dataset.t;if(k)again(`[data-t=${k}]`,()=>{db.tier=k})}

/* 戰鬥 */
const KS={px:1,wind:.95,atk:.92,fol:.88}
const node=id=>$('field').querySelector(`[data-u="${id}"]`),unit=id=>S[id.startsWith('me')?'me':'foe'].us.find(u=>u.id===id)
const pose=(n,p)=>{const i=n.querySelector('img');i.src=A(p+'-'+U[n.dataset.k].img);i.style.setProperty('--k',KS[p])}
const actor=(u,i)=>{const foe=u.w==='foe',x=U[u.k];return `<div class="act idle ${foe?'foe':'mine'} s${i}" data-k="${u.k}" data-u="${u.id}"><img class="${flip(u.k,foe)?'flip':''}" src="${A('px-'+x.img)}" alt="${x.n}"><div class="plate"><em>${x.e}</em> ${x.s}<i><u></u></i></div>${foe?`<button class="tap" data-t="${u.id}" aria-label="攻擊${x.n}"></button>`:''}</div>`}
const say=t=>{const s=$('say');s.style.fontSize='';s.textContent=t;let f=parseFloat(getComputedStyle(s).fontSize);while(s.scrollWidth>s.clientWidth&&f>11)s.style.fontSize=--f+'px'}
const LV={e:'易題',m:'中題',h:'難題'}
function hud(){
 for(const [w,p] of [['me','m'],['foe','f']]){
  const t=S[w],v=Math.ceil(100*t.us.reduce((a,u)=>a+hpNow[u.id],0)/t.us.reduce((a,u)=>a+u.max,0))
  $(p+'h').textContent=`全隊 ${v}%`;$(p+'b').style.width=$(p+'b2').style.width=v+'%'
  $(p+'s').innerHTML=[`能量 <span class="orbs">${'●'.repeat(t.energy)}${'○'.repeat(3-t.energy)}</span>`,t.def&&'防禦',t.taunt>0&&'鐵壁',t.calm>0&&'護體',t.up&&'下擊 +25%'].filter(Boolean).join('・')
  for(const u of t.us){const n=node(u.id);n.querySelector('.plate u').style.width=100*hpNow[u.id]/u.max+'%';n.classList.toggle('out',hpNow[u.id]<=0);n.classList.toggle('aim',!busy&&u.id===aim)}
 }
 $('dots').innerHTML=`<span class="now">${Math.min(S.round,Core.ROUNDS)}<small>/${Core.ROUNDS}</small></span>`
 const l=Core.lead(S.me);if(!l)return
 const x=U[l.k],ready=S.me.energy>=3
 $('kn').textContent=x.skill;$('ks').textContent=`${LV[Core.level('skill',boost)]}${boost?`・連打 ${boost+1} 下`:''}`
 $('un').textContent=x.ult?x.ult[0]:'奮力重擊';$('us').textContent=ready?'難題・用 3 格能量':`能量 ${S.me.energy} / 3`
 for(const b of document.querySelectorAll('.moves button'))b.disabled=busy||b.dataset.c==='ult'&&!ready
 $('boost').innerHTML=[1,2,3].map(i=>`<button class="${i<=boost?'on':''}" data-b="${i}" aria-label="蓄力 ${i} 格" ${busy||i>S.me.energy?'disabled':''}>${i}</button>`).join('')
 $('speed').textContent=`${db.speed} 倍速`
}
const pos=n=>{const f=$('field').getBoundingClientRect(),r=n.getBoundingClientRect();return {x:r.left-f.left,b:f.bottom-r.bottom,h:r.height}}
function num(n,t,good){const p=pos(n),e=document.createElement('div');e.className='num '+(good?'good':'');e.textContent=t;e.style.left=p.x+'px';e.style.bottom=p.b+p.h*.62+'px';$('field').append(e);setTimeout(()=>e.remove(),1250)}
async function boom(n,big){if(RM||FAST)return;const p=pos(n),e=document.createElement('div');e.className='boom';e.style.cssText=`left:${p.x}px;bottom:${p.b}px;background-image:url("${A(big?'fx-ult':'fx-atk')}")`;$('field').append(e);for(let i=0;i<9;i++){e.style.backgroundPosition=`${i%3*50}% ${Math.floor(i/3)*50}%`;await wait(45)}e.remove()}
/* 演出一次出手：蓄勢 → 衝到目標前 → 逐下命中 → 收招。規則已先算好，血條在命中瞬間才動 */
async function show1(id,ev,big,g){
 const n=node(id),hits=ev.filter(e=>e.dmg!==undefined),heals=ev.filter(e=>e.heal!==undefined),all=new Set(hits.map(e=>e.u)).size>1
 n.classList.remove('idle');pose(n,'wind');await wait(big?340:200);if(g!==gen)return
 if(hits.length){
  const a=pos(n),b=pos(node(hits[0].u)),gap=parseFloat(getComputedStyle(n).height)*.85*(id.startsWith('me')?1:-1)
  n.classList.add('rush');n.style.translate=all?`${(innerWidth*.5-a.x)*.7}px 0`:`${b.x+gap-a.x}px ${a.b-b.b}px`;await wait(200);if(g!==gen)return;pose(n,'atk')
  const land=e=>{const t=node(e.u);hpNow[e.u]=e.hp;t.classList.remove('hit','idle');void t.offsetWidth;t.classList.add('hit');num(t,'−'+e.dmg+(e.weak?' 剋':''));hud();return boom(t,big)}
  if(all)await Promise.all(hits.map(land));else for(const e of hits){land(e);await wait(hits.length>1?260:380);if(g!==gen)return}
  if(g!==gen)return
  pose(n,'fol');n.style.translate='';await wait(220);if(g!==gen)return
  n.classList.remove('rush');for(const e of hits){const t=node(e.u);t.classList.remove('hit');t.classList.add('idle')}
 }
 if(heals.length){for(const e of heals){hpNow[e.u]=e.hp;num(node(e.u),'+'+e.heal,true)}hud();await wait(650);if(g!==gen)return}
 pose(n,'px');n.classList.add('idle')
}
const who=u=>(u.w==='me'?'':peer.n+'的')+U[u.k].s
async function turn(w,cmd,bo,ok,g){
 const t=S[w],a=Core.lead(t),x=U[a.k],aimW=()=>w==='me'?aim:Core.aimOf(S,db.tier)
 Core.begin(S,w)
 const name=cmd==='def'?'防禦蓄氣':cmd==='ult'?(x.ult?x.ult[0]:'奮力重擊'):x.skill,ev=Core.act(S,w,cmd,bo,ok,aimW())
 say(`${who(a)}：${name}${ok?'！全隊士氣大振':'……失手了，全隊氣勢變弱'}`);hud()
 if(cmd==='def'){num(node(a.id),ok?'防禦':'沒擋好',ok);await wait(850)}else await show1(a.id,ev,cmd==='ult'&&ok,g)
 if(g!==gen)return
 for(const u of t.us){
  if(u===a||u.hp<=0||Core.over(S))continue
  await wait(90);if(g!==gen)return
  const r=Core.assist(S,u,aimW()),k=U[u.k]
  say(`${who(u)}：${r.kind==='heal'?'替'+U[unit(r.ev[0].u).k].s+'補血':k.skill}${r.kind==='def'?`，並護住${U[unit(r.on).k].s}`:r.kind==='up'?'，並替主角助攻':''}`)
  await show1(u.id,r.ev,false,g);if(g!==gen)return
 }
 hud()
 const l=Core.lead(S[w==='me'?'foe':'me']);if(l&&l.id!==leads[l.w]){leads[l.w]=l.id;say(`${l.w==='me'?'主角倒下了，':peer.n+'的主角倒下了，'}${U[l.k].s}接手！`);await wait(1200)}
}
let leads={}
async function fight(){
 const g=++gen;S=Core.start([db.lead,...db.allies],[peer.l,...peer.a]);log=[];wrongs=[];busy=true;boost=0;aim='foe0';leads={me:'me0',foe:'foe0'}
 hpNow=Object.fromEntries([...S.me.us,...S.foe.us].map(u=>[u.id,u.hp]))
 $('field').innerHTML=S.foe.us.map(actor).join('')+S.me.us.map(actor).join('')
 // 先載好出招圖，換姿勢才不會閃
 for(const k of new Set([db.lead,...db.allies,peer.l,...peer.a]))for(const p of ['wind','atk','fol']){const i=new Image();i.src=A(p+'-'+U[k].img)}
 $('fn').textContent=peer.n+'的影子';$('mn').textContent='我的隊伍';show('fight');hud()
 say(`${peer.n}的${U[peer.l].s}：${U[peer.l].line}`);await wait(1700);if(g===gen)ready()
}
const ready=()=>{busy=false;boost=0;if(!unit(aim)||unit(aim).hp<=0)aim=Core.lead(S.foe).id;hud();say(S.round===Core.ROUNDS?'最後一回合，決勝負！':'選一招出手，點對方可以換目標')}
async function move(cmd){
 if(busy)return;busy=true;const bo=cmd==='skill'?boost:0,g=gen,k=Core.level(cmd,bo);hud()
 const ok=await ask(k,cmd==='def'?'防禦蓄氣':cmd==='ult'?$('un').textContent:$('kn').textContent);if(g!==gen)return
 log.push(ok);show('fight');hud();await wait(150)
 await turn('me',cmd,bo,ok,g);if(g!==gen)return
 if(!Core.over(S)){await wait(350);if(g!==gen)return;const m=Core.shadow(S,db.tier);await turn('foe',m.cmd,m.boost,m.ok,g);if(g!==gen)return}
 if(Core.live(S.me).length&&Core.live(S.foe).length)Core.end(S)
 await wait(300);if(g!==gen)return
 if(Core.over(S))finish(g);else ready()
}
document.querySelector('.moves').onclick=e=>{const b=e.target.closest('button');if(b)move(b.dataset.c)}
$('field').onclick=e=>{const b=e.target.closest('.tap');if(b&&!busy&&unit(b.dataset.t).hp>0){aim=b.dataset.t;hud();const l=Core.lead(S.me),t=unit(aim);say(`目標：${U[t.k].n}${Core.weak(l,t)?`，${U[l.k].s}剋他，傷害 +30%`:''}`)}}
$('boost').onclick=e=>{const b=e.target.closest('button');if(b&&!busy){const v=+b.dataset.b;boost=boost===v?v-1:v;hud()}}
$('speed').onclick=()=>{db.speed=db.speed===1?2:1;keep();$('speed').textContent=`${db.speed} 倍速`}
$('quit').onclick=()=>{if(confirm('要離開這場切磋嗎？這場不計次數，也沒有獎勵。'))home()}

/* 答題 */
let stopClock=()=>{}
function ask(k,title){return new Promise(done=>{
 if(!pools[k].length)pools[k]=shuffle(QUIZ[k])
 const q=pools[k].pop(),opts=shuffle(q.a),g=gen;let left=60,over=false
 $('qt').textContent=`${title}・${LV[k]}`;$('qq').textContent=q.q;$('qx').hidden=$('qn').hidden=true
 $('qo').innerHTML=opts.map((t,i)=>`<button class="opt" data-i="${i}"><i>${'ABCD'[i]}</i><span>${t}</span></button>`).join('')
 const tick=()=>{$('qs').textContent=`剩 ${left} 秒`},iv=setInterval(()=>{left--;tick();if(left<=0)pick(-1)},1000);stopClock=()=>clearInterval(iv);tick()
 function pick(i){
  if(over||g!==gen)return;over=true;clearInterval(iv);const ok=opts[i]===q.a[0];if(!ok)wrongs.push(q)
  ;[...$('qo').children].forEach((b,j)=>{b.disabled=true;b.classList.add(opts[j]===q.a[0]?'ok':j===i?'no':'dim')})
  $('qx').innerHTML=`<b>${ok?'答對了！':i<0?'時間到。':'答錯了。'}</b>${ok?'':`答案是「${q.a[0]}」。`}${q.x}`;$('qx').hidden=$('qn').hidden=false
  $('qn').onclick=()=>done(ok);$('qn').focus({preventScroll:true});$('qn').scrollIntoView({block:'nearest'})
 }
 $('qo').onclick=e=>{const b=e.target.closest('button');if(b)pick(+b.dataset.i)}
 show('quiz');$('qq').focus({preventScroll:true})
})}

async function finish(g){
 const r=Core.result(S);roll()
 if(!db.fought.includes(peer.n))db.fought.push(peer.n)
 const gain=db.prized<3?r==='lose'?2:5:0;if(gain){db.prized++;db.dan+=gain}keep()
 say(r==='win'?'切磋獲勝！':r==='draw'?'勢均力敵，不分上下！':`${peer.n}的影子略勝一籌`);await wait(1300);if(g!==gen)return
 $('eh').textContent=r==='win'?'切磋獲勝':r==='draw'?'不分上下':'下次再會'
 $('et').innerHTML=trio(db.lead,db.allies,false)
 $('ep').textContent=`答對 ${log.filter(Boolean).length} 題，共 ${log.length} 題。全隊剩 ${Math.round(Core.pct(S.me)*100)}% 血，影子剩 ${Math.round(Core.pct(S.foe)*100)}%。`
 $('el').textContent=gain?`妖丹 +${gain}（試玩）`:'今天的獎勵領完了，這場算練習'
 $('ew').hidden=!wrongs.length;$('eu').innerHTML=wrongs.map(q=>`<li>${q.q}<br><b>答案：${q.a[0]}</b>　${q.x}</li>`).join('')
 $('ea').textContent=shown.some(p=>!db.fought.includes(p.n))||PEERS.length>db.fought.length?'找下一位':'重設再玩'
 busy=false;show('end')
}
$('go').onclick=()=>{if(!db.fought.includes(peer.n))fight()}
$('back').onclick=home;$('eb').onclick=home
$('ea').onclick=()=>{if(PEERS.length===db.fought.length)reset();home()}
$('swap').onclick=()=>{deal();draw()}
function reset(){const {lead,allies,tier,speed}=db;db={...fresh(),lead,allies,tier,speed};keep()}
$('reset').onclick=()=>{reset();home()}
$('rules').onclick=()=>$('dlg').showModal();$('dc').onclick=()=>$('dlg').close()
home()
