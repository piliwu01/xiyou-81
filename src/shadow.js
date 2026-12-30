/* ---------- 影子挑戰畫面（2026-12-30）：4 對 4，對手是同班同學最後儲存的編隊，由電腦操作 ----------
   規則在 shadow-rules.js；獎勵與存檔合併在 game.js（SH_GAIN、shFix、shDan、shMerge）；答題用原本的 ask()，題庫、錯題本、AI 小老師都相同。 */
const shToday=()=>gcDay();
const shBook=(d=shToday())=>{if(save.shadow.d!==d)save.shadow={d,got:{},t:save.shadow.t};return save.shadow};
/* 記錄一場：每天前 3 位同學有獎勵，同一位每天只算一次（日期以開戰那天為準）；回傳實得妖丹 */
const shRecord=(d,key,res)=>{const b=shBook(d);if(!key||b.got[key]||Object.keys(b.got).length>=SH_DAY)return 0;b.got[key]=SH_GAIN[res];save.dan+=SH_GAIN[res];return SH_GAIN[res]};
const shLeft=()=>SH_DAY-Object.keys(shBook().got).length;
const shUnit=k=>{
  if(CH[k])return {k,e:CH[k].e,max:Shadow.HERO[k].hp,as:Shadow.HERO[k].as,n:CH[k].n,s:CH[k].s,skill:CH[k].skill,line:CH[k].line,img:CH[k].img,fr:CH[k].fr,flip:false};
  const t=fuMap.get(k);if(t)return {k,e:t.e,max:Shadow.KIND.atk.hp,as:"atk",n:t.n,s:t.n,skill:t.skill,img:fuPic(t,false),fr:"",flip:true};
  const b=BOSS[k],x=Shadow.KIND[b.ally.ai];return {k,e:b.e,max:x.hp,as:x.as,n:b.n,s:b.s,skill:b.ally.skill,img:b.img,fr:b.fr,flip:true}};
/* 玩家當下的加成（2026-12-30 使用者要求）。s＝自己的存檔，或伺服器給的同班摘要（欄位名相同）。
   只取能換算成百分比的加成：神佛加持、靈台方寸、神兵、天賦、星等、覺醒、真身。關卡卷數的倍率不算。
   妖氣盾、士氣上限、大招、窩裡反、道具在這裡沒有對應，不生效。lead＝只給主角。數字要和 SF 的說明一致。 */
const SH_SF={taibai:{atk:10},guanyin:{hp:10},lingji:{cut:10},weituo:{hp:15,cut:8},laojun:{atk:12},wenshu:{cut:10},lijing:{lead:5},nezha:{lead:12,hp:10},yudi:{cut:10},longwang:{heal:3},maori:{atk:10},dizang:{cut:10},erlang:{lead:15,hp:10},mile:{cut:10},puxian:{},nanji:{hp:10},taiyi:{atk:5,energy:1},taiyin:{cut:12},juling:{lead:8},sitian:{cut:12}};
const SH_AB={"guanyin-0":{heal:2},"longwang-0":{heal:2},"taiyin-0":{heal:2},"laojun-1":{energy:1},"juling-1":{lead:8},"sitian-0":{hp:8},"nanji-0":{hp:5}};
const SH_ARM=[0,8,12,16,20],SH_TIER=["","靈品","仙品","神品","混沌"]; /* 靈品的攻擊 +4 約為主角基礎攻擊的 8%；往上每階再 +4% */
function shPow(s,ids){
  const g={atk:0,hp:0,lead:0,cut:0,heal:0,energy:0},own=s.gacha?.own||{},won=s.cleared||{},sf=s.sf||{},from=[],add=o=>{for(const k in o)g[k]+=o[k]};
  if(SF[sf.eq]&&(SF[sf.eq].start||won["t"+SF[sf.eq].vol])){add(SH_SF[sf.eq]);from.push(SF[sf.eq].n)}
  const ab=Object.keys(SH_AB).filter(k=>{const [a,i]=k.split("-");return (sf.on||[]).includes(k)&&(sf.dao?.[a]||0)>=SF_NODES[+i]});ab.forEach(k=>add(SH_AB[k]));if(ab.length)from.push("靈台方寸");
  const h=["wk","bj","ss","bl"].indexOf(ids[0]),lv=won.t1?Math.min(4,s.relic?.lv?.[h]||0):0;if(lv){g.lead+=SH_ARM[lv];from.push(SH_TIER[lv]+"神兵")}
  const t=cleanTalents(s)[ids[0]]||{};let lhp=0;if(t.war){g.lead+=3}if(t.guard)lhp=5;if(t.war||t.guard)from.push("天賦");
  const us=ids.map((k,i)=>{let n=0;if(CH[k])n=own["h-"+k]?5:0;else{const cy=fuMap.has(k)?"融合・"+fuMap.get(k).n:BOSS[k].cy;n=10*(Math.min(2,Math.floor((s.bond?.[cy]||0)/BOND_PER))+(!fuMap.has(k)&&own["b-"+k]?1:0))}
    return {atk:g.atk+n+(i?0:g.lead),hp:g.hp+n+(i?0:lhp),own:n}});
  if(us.some(u=>u.own))from.push("星等");
  const avg=k=>Math.round(us.reduce((a,u)=>a+u[k],0)/us.length);
  return {us,cut:g.cut,heal:g.heal,energy:g.energy,from,atk:avg("atk"),hp:avg("hp")}}
const shPowUp=(units,p)=>units.map((u,i)=>({...u,atk:p.us[i].atk,max:Math.round(u.max*(1+p.us[i].hp/100))}));
/* 綜合戰力：每回合輸出 × 耐打程度，沒有加成是 100 */
const shScore=p=>Math.round(100*(1+p.atk/100)*(1+p.hp/100)/(1-p.cut/100)*(1+p.heal*.04));
/* 給學生看的戰力說明，規則頁與「戰力怎麼算」共用（2026-12-30）；數字直接取自上面的算式與換算表 */
const SH_NEAR=[.87,1.15];
const SH_SRC=()=>[["神佛加持","依神佛說明加攻擊、血量、減傷或回血。「敵人攻擊下降」在這裡算減傷；普賢菩薩只影響妖氣盾，沒有加成。"],
  ["靈台方寸","已點亮、固定加攻擊、血量、回血或能量的能力。"],
  ["神兵（只加主角）",SH_ARM.slice(1).map((n,i)=>`${SH_TIER[i+1]}攻擊 +${n}%`).join("、")+"。流派和符文不算。"],
  ["天賦（只加主角）","「精準」攻擊 +3%、「強身」血量 +5%。"],
  ["妖怪升星","每多 1 顆星（含覺醒星），那隻妖怪攻擊和血量 +10%。"],
  ["師徒真身","那位師徒攻擊和血量 +5%。"]];
const shPowRule=()=>`<b>戰力 = 100 ×（1＋攻擊加成）×（1＋血量加成）÷（1－減傷）×（1＋回血加分）</b><br>攻擊和血量加成取全隊 4 人的平均；每回合回血 1%，回血加分就是 4%。沒有任何加成的隊伍是 100。例如攻擊 +20%、血量 +10%、減傷 10%：100 × 1.2 × 1.1 ÷ 0.9，約 ${shScore({atk:20,hp:10,cut:10,heal:0})}。`;
const shPowNote=()=>`對方戰力超過你的 ${SH_NEAR[1]} 倍是「比你強」，不到 ${SH_NEAR[0]} 倍是「比你弱」，中間是「和你差不多」。`;
const shPowSkip="答對率、五行相剋、妖怪分工和能量加成會影響勝負，但不算進戰力；關卡進度和道具在這裡完全不算。戰力比較低，題目答得好還是有機會贏。";
const shPowText=p=>[p.atk&&`攻 +${p.atk}%`,p.hp&&`血 +${p.hp}%`,p.cut&&`減傷 ${p.cut}%`,p.heal&&`每回合回血 ${p.heal}%`,p.energy&&`能量 +${p.energy}`].filter(Boolean).join("・")||"還沒有加成";
/* 挑對手（2026-12-30 使用者選定）：2 位戰力最接近＋1 位隨機；今天切磋過的排後面。
   shown 記住看過的人，換一批時先給沒看過的；剩不到 3 位就重新輪。rows 每筆要有 score、done */
function shPick(rows,me,shown,rnd=Math.random){
  let pool=rows.filter(r=>!shown.has(r.key));
  if(pool.length<3){const keep=new Set(pool);shown.clear();pool=[...pool,...rows.filter(r=>!keep.has(r)).sort(()=>rnd()-.5).slice(0,3-pool.length)]}
  const gap=r=>Math.abs(Math.log(r.score/me)),near=pool.map(r=>[r,rnd()]).sort((a,b)=>a[0].done-b[0].done||gap(a[0])-gap(b[0])||a[1]-b[1]).map(x=>x[0]);
  const out=near.splice(0,2),rest=near.filter(r=>!r.done),any=rest.length?rest:near;
  if(any.length)out.push(any[Math.floor(rnd()*any.length)]);
  out.forEach(r=>shown.add(r.key));return out}
/* 不足 4 人由還沒上場的師徒補位 */
const shTeam=ids=>{const t=ids.filter((k,i)=>(CH[k]||fuMap.has(k)||Object.hasOwn(BOSS,k))&&ids.indexOf(k)===i);for(const k of ["wk","bj","ss","bl"])if(t.length<4&&!t.includes(k))t.push(k);return t.slice(0,4)};
/* 我方沿用自己的異色與心魔造型 */
const shMine=()=>shTeam([CH[pickMain]?pickMain:"wk",...pickAllies.filter(k=>CH[k]||fuHave(k)&&!jrAway(k))]).map(k=>{const u=unitOf(k);return {...shUnit(k),img:u.img,fr:u.fr,flip:!!u.flip}});
const SH_PRACTICE=[{name:"花果山練習隊",team:["wk","bj","ss","bl"]},{name:"火焰山練習隊",team:["bj","niumo","honghai","ss"]},{name:"白虎嶺練習隊",team:["ss","baigu","huangpao","wk"]}];

shadowUI=(()=>{
const {show:jrShow,btn}=journeyUI,LV={e:"易題",m:"中題",h:"難題"},KS={px:1,wind:.95,atk:.92,fol:.88};
let peers=[],peerDay="",practice=false,pick=0,note="",gen=0,shown=new Set(),S=null,foe=null,busy=false,boost=0,aim="",hp={},leads={},log=[],day="",nth=0;
const online=()=>cloudReady()&&cloud.user.role==="student"&&!!cloud.user.className;
const wait=ms=>sleep(ms/battleSpeed);
/* 影子站左邊要朝右；我方站右邊要朝左。師徒原圖朝左、妖怪原圖朝右 */
const pic=(u,left,cls="")=>`<img class="${cls} ${u.flip!==left?"sh-flip":""}" src="${u.img}" alt="${u.n}">`;
const trio=(us,left)=>`<div class="sh-trio ${left?"shade":""}">${pic(us[1],left)}${pic(us[0],left,"lead")}${pic(us[2],left)}${pic(us[3],left)}</div>`;
const roster=us=>us.map(u=>`<span>${u.s}<small>${u.e}・${Shadow.AS[u.as][0]}</small></span>`).join("　");
const seen=p=>p.key&&shBook().got[p.key];
const powOf=p=>shPow(p.grow||{},shTeam(p.team)),myPow=()=>shPow(save,shMine().map(u=>u.k));
const versus=(p,m)=>{const r=shScore(p)/shScore(m);return r>SH_NEAR[1]?"比你強":r<SH_NEAR[0]?"比你弱":"和你差不多"};

/* ---- 選對手 ---- */
function list(msg=note){
  note="";const b=shBook(),mine=shMine(),mp=myPow(),n=Object.keys(b.got).length,u=Shadow.ULT[mine[0].k],left=SH_DAY-n;
  const tip=msg||(practice?"練習隊伍不給妖丹，可以放心試招。":left?`今天還有 ${left} 場有獎勵：贏或平手 ${SH_GAIN.win} 妖丹，輸也有 ${SH_GAIN.lose} 妖丹。`:"今天 3 場獎勵都領完了，還是可以繼續切磋。");
  jrShow("影子挑戰",`<p role="status">${tip}</p>
  <div class="jgrid sh-peers">${peers.map((p,i)=>{const us=shTeam(p.team).map(shUnit);return btn("sh-peer:"+i,`<b>${esc(p.name)}</b>${trio(us,true)}<p>${roster(us)}<br><span class="sh-pow">戰力 ${shScore(powOf(p))}・${versus(powOf(p),mp)}</span></p>${seen(p)?`<em>今天切磋過了</em>`:""}`,false,i===pick?"chosen":"")}).join("")}</div>
  <div class="sh-tiers"><b>影子的本事</b>${Object.entries(Shadow.TIER).map(([k,t])=>btn("sh-tier:"+k,t.n,false,k===b.t?"chosen":"")).join("")}</div>
  <div class="sh-mine"><div>${trio(mine,false)}</div><p><b>我的隊伍　戰力 ${shScore(mp)}</b><br>${roster(mine)}<br><span class="sh-pow">${shPowText(mp)}</span>${mp.from.length?`<span class="sh-from">（${mp.from.join("、")}）</span>`:""}<br>絕技「${u[0]}」：${u[1]}</p></div>
  <footer>${btn("sh-go","開戰",false,"gold")}${btn("sh-team","更換編隊")}${practice?"":btn("sh-swap","換一批對手")}${btn("sh-why","戰力怎麼算")}</footer>`);
}
/* 戰力說明：先用自己的隊伍算一次，再列加成來源 */
function why(){
  const us=shMine(),p=myPow(),v=n=>n?`+${n}%`:"—",x=n=>String(+(1+n/100).toFixed(2));
  jrShow("戰力怎麼算",`<div class="sh-why">
  <h2>你的隊伍　戰力 ${shScore(p)}</h2>
  <table><thead><tr><th>角色</th><th>攻擊</th><th>血量</th></tr></thead><tbody>${us.map((u,i)=>`<tr><td>${u.s}${i?"":"（主角）"}</td><td>${v(p.us[i].atk)}</td><td>${v(p.us[i].hp)}</td></tr>`).join("")}<tr class="sum"><td>全隊平均</td><td>${v(p.atk)}</td><td>${v(p.hp)}</td></tr></tbody></table>
  <p class="sh-sum">100 × ${x(p.atk)} × ${x(p.hp)}${p.cut?` ÷ ${String(+(1-p.cut/100).toFixed(2))}（減傷 ${p.cut}%）`:""}${p.heal?` × ${x(p.heal*4)}（每回合回血 ${p.heal}%）`:""} ≈ <b>${shScore(p)}</b></p>
  <h2>算法</h2><p>${shPowRule()}</p>
  <h2>加成從哪裡來</h2><dl>${SH_SRC().map(([t,d])=>`<dt>${t}</dt><dd>${d}</dd>`).join("")}</dl>
  <h2>強弱怎麼看</h2><p>${shPowNote()}</p><p>${shPowSkip}</p></div>
  <footer>${btn("sh-list","回到選對手",false,"gold")}</footer>`);
}
async function open(fresh=false){
  const g=++gen,cg=cloud.generation;
  if(!fresh&&peers.length&&peerDay===shToday()&&practice!==online())return list();
  jrShow("影子挑戰",`<p role="status">正在尋找對手……</p>`);
  let rows=[],msg="";
  if(online())try{const r=await api("/class/shadow",{method:"POST",body:{all:1},signal:typeof AbortSignal.timeout==="function"?AbortSignal.timeout(6000):undefined});
    rows=r.peers||[];if(!rows.length)msg="班上還沒有同學存過編隊，先和練習隊伍過招。練習不給妖丹。"}
  catch{msg="目前連不上同班名單，先和練習隊伍過招。練習不給妖丹。"}
  if(g!==gen||cg!==cloud.generation||$("jr").hidden)return;
  if(peerDay!==shToday())shown.clear();
  practice=!rows.length;peers=practice?SH_PRACTICE:shPick(rows.map(p=>({...p,score:shScore(powOf(p)),done:seen(p)?1:0})),shScore(myPow()),shown);peerDay=shToday();const me=shScore(myPow());
  pick=peers.map((p,i)=>[seen(p)?1:0,Math.abs(shScore(powOf(p))-me),i]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2])[0][2]; /* 先選還沒切磋過、戰力最接近的 */list(msg);
}
function click(act,k){
  if(act==="sh-swap")open(true);
  else if(act==="sh-go")fight();
  else if(act==="sh-why")why();
  else if(act==="sh-list")list();
  else if(act==="sh-team"){gen++;$("jr").hidden=true;partyBack=()=>open();openParty()}
  else{const y=$("jr").scrollTop;if(act==="sh-peer")pick=+k;else{shBook().t=k;persist()}list();$("jr").scrollTop=y;$("jr").querySelector(`[data-act="${act}:${k}"]`)?.focus({preventScroll:true})}
}

/* ---- 戰鬥 ---- */
const node=id=>$("sh-field").querySelector(`[data-u="${id}"]`),unit=id=>S[id.startsWith("me")?"me":"foe"].us.find(u=>u.id===id);
const pose=(id,p)=>{const u=unit(id),i=node(id).querySelector("img");if(!u.fr)return;i.src=p==="px"?u.img:`art/${p}-${u.fr}.webp`;i.style.setProperty("--k",KS[p])};
const actor=(u,i)=>{const L=u.w==="foe";return `<div class="sh-act idle ${L?"foe":"mine"} s${i}" data-u="${u.id}"><div class="sh-pic">${pic(u,L)}</div><div class="sh-plate"><em>${u.e}</em> ${u.s}<i><u></u></i></div>${L?`<button type="button" class="sh-tap" data-t="${u.id}" aria-label="攻擊${u.n}"></button>`:""}</div>`};
/* 字幕一律一行，太長就縮字 */
const line=t=>{const s=$("sh-say");s.style.fontSize="";s.textContent=t;let f=parseFloat(getComputedStyle(s).fontSize);while(s.scrollWidth>s.clientWidth&&f>11)s.style.fontSize=--f+"px"};
const ultName=u=>Shadow.ULT[u.k]?.[0]||"奮力重擊",who=u=>(u.w==="me"?"":foe.name+"的")+u.s;
function hud(){
  for(const [w,p] of [["me","m"],["foe","f"]]){const t=S[w],v=Math.ceil(100*t.us.reduce((a,u)=>a+hp[u.id],0)/t.us.reduce((a,u)=>a+u.max,0));
    $("sh-"+p+"h").textContent=`全隊 ${v}%`;$("sh-"+p+"1").style.width=$("sh-"+p+"2").style.width=v+"%";
    $("sh-"+p+"s").innerHTML=[`能量 <span class="sh-orbs">${"●".repeat(t.energy)}${"○".repeat(3-t.energy)}</span>`,t.def&&"防禦",t.cut>0&&`減傷 ${t.cut}%`,t.taunt>0&&"鐵壁",t.calm>0&&"護體",t.up&&"主角 +25%"].filter(Boolean).join("・");
    for(const u of t.us){const n=node(u.id);n.querySelector(".sh-plate u").style.width=100*hp[u.id]/u.max+"%";n.classList.toggle("out",hp[u.id]<=0);n.classList.toggle("aim",!busy&&u.id===aim)}}
  $("sh-round").textContent=`第 ${Math.min(S.round,Shadow.ROUNDS)} / ${Shadow.ROUNDS} 回合`;$("sh-speed").textContent=`動畫 ×${battleSpeed}`;
  const u=Shadow.lead(S.me);if(!u)return;const E=S.me.energy;
  $("sh-kn").textContent=u.skill;$("sh-ks").textContent=LV[Shadow.level("skill",boost)]+(boost?`・連打 ${boost+1} 下`:"");
  $("sh-un").textContent=ultName(u);$("sh-us").textContent=E>=3?"難題・用 3 格能量":`能量 ${E} / 3`;
  for(const b of $("sh-moves").children)b.disabled=busy||b.dataset.c==="ult"&&E<3;
  $("sh-boost").innerHTML=[1,2,3].map(i=>`<button type="button" class="${i<=boost?"on":""}" data-b="${i}" aria-label="蓄力 ${i} 格" ${busy||i>E?"disabled":""}>${i}</button>`).join("");
}
const pos=id=>{const f=$("sh-field").getBoundingClientRect(),r=node(id).getBoundingClientRect();return {x:r.left-f.left,b:f.bottom-r.bottom,h:r.height}};
function num(id,t,good){const p=pos(id),e=document.createElement("div");e.className="sh-num"+(good?" good":"");e.textContent=t;e.style.left=p.x+(good?0:(nth++%3-1)*p.h*.2)+"px";e.style.bottom=p.b+p.h*.62+"px";$("sh-field").append(e);setTimeout(()=>e.remove(),1250)}
/* 像素特效與主線同一套；圖沒載好或減少動態時略過，仍有受擊閃光與傷害數字 */
const fx=(from,id,big)=>{const u=unit(from),box=node(id).querySelector(".sh-pic"),f=$("sh-field").getBoundingClientRect().height,h=box.getBoundingClientRect().height;
  for(const row of pixelRows({id:u.fr&&!CH[u.k]?"f-"+u.k:u.k,e:u.e},false))void pixelPlay(row,box,Math.min(big?1.15:.8,f/(h*row[1])),u.w==="foe")};
/* 演出一次出手：蓄勢 → 衝到目標前 → 逐下命中 → 收招。規則已先算好，血條在命中瞬間才動 */
async function play(id,ev,big,g){
  const n=node(id),hits=ev.filter(e=>e.dmg!==undefined),heals=ev.filter(e=>e.heal!==undefined),all=new Set(hits.map(e=>e.u)).size>1;
  n.classList.remove("idle");pose(id,"wind");await wait(big?340:200);if(g!==gen)return;
  if(hits.length){
    const a=pos(id),b=pos(hits[0].u),gap=a.h*.85*(id.startsWith("me")?1:-1);
    n.classList.add("rush");n.style.translate=all?`${($("sh-field").clientWidth*.5-a.x)*.7}px 0`:`${b.x+gap-a.x}px ${a.b-b.b}px`;await wait(200);if(g!==gen)return;pose(id,"atk");
    const land=e=>{const t=node(e.u);hp[e.u]=e.hp;t.classList.remove("hit","idle");void t.offsetWidth;t.classList.add("hit");num(e.u,"−"+e.dmg+(e.weak?" 剋":""));fx(id,e.u,big);hud()};
    if(all){hits.forEach(land);await wait(520)}else for(const e of hits){land(e);await wait(hits.length>1?260:380);if(g!==gen)return}
    if(g!==gen)return;pose(id,"fol");n.style.translate="";await wait(220);if(g!==gen)return;
    n.classList.remove("rush");for(const e of hits){const t=node(e.u);t.classList.remove("hit");t.classList.add("idle")}
  }
  if(heals.length){for(const e of heals){hp[e.u]=e.hp;num(e.u,"+"+e.heal,true)}hud();await wait(650);if(g!==gen)return}
  pose(id,"px");n.classList.add("idle");
}
async function turn(w,cmd,bo,ok,g){
  const t=S[w],a=Shadow.lead(t),tid=()=>w==="me"?aim:Shadow.aimOf(S,foe.tier);
  Shadow.begin(S,w);
  const name=cmd==="def"?"防禦蓄氣":cmd==="ult"?ultName(a):a.skill,ev=Shadow.act(S,w,cmd,bo,ok,tid());
  line(`${who(a)}：${name}${ok?"！全隊士氣大振":"……失手了，全隊氣勢變弱"}`);hud();
  if(cmd==="def"){num(a.id,ok?"防禦":"沒擋好",ok);await wait(850)}else await play(a.id,ev,cmd==="ult"&&ok,g);
  if(g!==gen)return;
  for(const u of t.us){
    if(u===a||u.hp<=0||Shadow.over(S))continue;
    await wait(90);if(g!==gen)return;
    const r=Shadow.assist(S,u,tid()),on=t.us.find(x=>x.id===r.on);
    line(`${who(u)}：${r.kind==="heal"?`替${on.s}補血`:u.skill}${r.kind==="def"?`，並護住${on===u?"自己":on.s}`:r.kind==="up"?"，並替主角助攻":""}`);
    await play(u.id,r.ev,false,g);if(g!==gen)return;
  }
  hud();
  const l=Shadow.lead(S[w==="me"?"foe":"me"]);
  if(l&&l.id!==leads[l.w]){leads[l.w]=l.id;line(`${l.w==="me"?"":foe.name+"的"}主角倒下了，${l.s}接手！`);await wait(1200)}
}
const view=id=>{for(const x of ["shfight","shend"])$(x).classList.toggle("on",x===id||x==="shfight"&&id==="shend")};
async function fight(){
  if(busy)return;const p=peers[pick],g=++gen;if(!p)return;busy=true;
  await bankReady;if(g!==gen){busy=false;return}
  if(bankEmpty()){busy=false;$("jr").hidden=true;setRet("lobby");await noBank();return}
  const mine=shMine();day=shToday();foe={...p,tier:shBook().t};
  {const m=myPow(),f=powOf(p);S=Shadow.start(shPowUp(mine,m),shPowUp(shTeam(p.team).map(shUnit),f),m,f)}log=[];boost=0;aim="foe0";leads={me:"me0",foe:"foe0"};hp={};
  const us=[...S.me.us,...S.foe.us];for(const u of us)hp[u.id]=u.hp;
  stage=null;stats={asked:0,right:0,learned:new Set(),wrongs:[]};
  $("jr").hidden=true;$("sh-field").innerHTML=S.foe.us.map(actor).join("")+S.me.us.map(actor).join("");
  for(const f of new Set(us.map(u=>u.fr).filter(Boolean)))for(const k of ["wind","atk","fol"])new Image().src=`art/${k}-${f}.webp`; /* 先載好出招圖，換姿勢才不會閃 */
  pixelLoad(us.map(u=>({id:u.fr&&!CH[u.k]?"f-"+u.k:u.k,e:u.e})),"");quizArt();
  $("sh-fn").innerHTML=esc(foe.name)+(practice?"":"<small>的影子</small>");view("shfight");bgm("battle");hud();
  line(`${foe.name}的${S.foe.us[0].s}：${S.foe.us[0].line}`);await wait(1700);if(g===gen)ready();
}
function ready(){busy=false;boost=0;if(unit(aim).hp<=0)aim=Shadow.lead(S.foe).id;hud();line(S.round===Shadow.ROUNDS?"最後一回合，決勝負！":"選一招出手，點對方可以換目標")}
async function move(cmd){
  if(busy||!S)return;busy=true;const bo=cmd==="skill"?boost:0,g=gen,k=Shadow.level(cmd,bo),u=Shadow.lead(S.me);hud();
  shHero={...u,id:u.k};const ok=await ask(draw(k),`${cmd==="def"?"防禦蓄氣":cmd==="ult"?ultName(u):u.skill}・${LV[k]}`);if(g!==gen)return;
  log.push(ok);save.stat.asked++;if(ok)save.stat.right++;persist();
  await turn("me",cmd,bo,ok,g);if(g!==gen)return;
  if(!Shadow.over(S)){await wait(350);if(g!==gen)return;const m=Shadow.think(S,foe.tier);await turn("foe",m.cmd,m.boost,m.ok,g);if(g!==gen)return}
  if(Shadow.live(S.me).length&&Shadow.live(S.foe).length){const ev=Shadow.end(S);
    if(ev.length){line("神佛加持，回復血量");for(const e of ev){hp[e.u]=e.hp;num(e.u,"+"+e.heal,true)}hud();await wait(650);if(g!==gen)return}}
  if(Shadow.over(S))return finish(g);
  await wait(300);if(g===gen)ready();
}
async function finish(g){
  /* 先記錄再演出：這時關掉網頁也不會白打 */
  const res=Shadow.result(S),again=!practice&&day===save.shadow.d&&!!save.shadow.got[foe.key],dan=practice?0:shRecord(day,foe.key,res);persist();if(cloudReady())cloudSave();
  line(res==="win"?"這場切磋，我方獲勝！":res==="lose"?`${foe.name}${practice?"":"的影子"}略勝一籌`:"勢均力敵，不分勝負！");await wait(1200);if(g!==gen)return;
  const pc=t=>Math.round(Shadow.pct(t)*100);
  $("sh-rh").textContent={win:"切磋得勝",lose:"下次再會",draw:"平分秋色"}[res];
  $("sh-rp").textContent=`答對 ${log.filter(Boolean).length} 題，共 ${log.length} 題。我方剩 ${pc(S.me)}% 血，對方剩 ${pc(S.foe)}%。`;
  $("sh-rl").textContent=dan?`妖丹 +${dan}`:practice?"練習隊伍不給妖丹":again?"今天和這位同學切磋過了，不重複給獎":"今天 3 場獎勵已經領完";
  $("sh-rw").innerHTML=stats.wrongs.map(q=>`<li>${esc(q.q)}<br><b>答案：${esc(q.shownAnswer)}</b></li>`).join("");$("sh-rn").hidden=!stats.wrongs.length;
  shHero=null;stats=null;busy=false;view("shend");bgm(res==="lose"?"menu":"win");$("sh-ok").focus({preventScroll:true});
}
function leave(){gen++;busy=false;shHero=null;stats=null;S=null;view("");$("sh-field").innerHTML="";bgm("menu");open()}
$("sh-moves").onclick=e=>{const b=e.target.closest("button");if(b&&!b.disabled)move(b.dataset.c)};
$("sh-field").onclick=e=>{const b=e.target.closest(".sh-tap");if(!b||busy||unit(b.dataset.t).hp<=0)return;aim=b.dataset.t;hud();const l=Shadow.lead(S.me),t=unit(aim);line(`目標：${t.n}${Shadow.weak(l,t)?`，${l.s}剋他，傷害 +30%`:""}`)};
$("sh-boost").onclick=e=>{const b=e.target.closest("button");if(b&&!busy){const v=+b.dataset.b;boost=boost===v?v-1:v;hud()}};
$("sh-speed").onclick=()=>{battleSpeed=battleSpeed===1?2:1;try{localStorage.setItem(BATTLE_SPEED_KEY,String(battleSpeed))}catch{}$("sh-speed").textContent=`動畫 ×${battleSpeed}`};
$("sh-quit").onclick=()=>{if(confirm("要離開這場切磋嗎？這場不計次數，也沒有妖丹。"))leave()};
$("sh-ok").onclick=leave;
const stop=()=>{gen++;peers=[];shown.clear();if(S)stats=null;busy=false;S=null;shHero=null;view("")}; /* 換帳號時清掉上一位的對手與戰鬥 */
return {open,click,stop,cancel:()=>{gen++}};
})();
