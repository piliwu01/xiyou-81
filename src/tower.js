/* ---------- 鎮妖塔畫面（2026-12-04；build.py 把這個檔放進 game.js 同一個範圍）----------
   資料、規則與戰鬥掛鉤在 game.js（TOWER_SETS、towerStage、twR）；這裡是大廳入口、塔的畫面、結算紀錄、班級排行與老師設定。 */
let twSel=1,twTab="floor",twCfg={units:[]},twRank=null,twTeach=null,twCls="",twPools=null,twBusy=false;
/* 換月就清掉本月進度（稱號留著） */
const twNow=()=>{const t=save.tower,m=towerMonth();if(t.m!==m){t.m=m;t.best=0;t.got={};t.rd={};t.miss={}}return t};
const towerOpen=()=>!!sealOf(1);
const twTitle=()=>save.tower.title.top?"鎮妖塔・塔頂":save.tower.title.ten?"鎮妖塔・十層":"";
/* 結算：endBattle 呼叫。答錯的題目記次數給老師看（最多留 40 題）；打贏記最高層、最少回合、第一次通過的妖丹與稱號 */
const twRecord=r=>{const t=twNow(),f=stage.floor,o={dan:0,title:"",frame:false,tix:false};
  for(const q of stats.wrongs){const k=String(q.q).slice(0,80);t.miss[k]=(t.miss[k]||0)+1}
  const ks=Object.keys(t.miss);if(ks.length>40)ks.sort((a,b)=>t.miss[a]-t.miss[b]).slice(0,ks.length-40).forEach(k=>delete t.miss[k]);
  if(r!=="win")return o;
  t.best=Math.max(t.best,f);t.rd[f]=Math.min(t.rd[f]||1e9,round);
  if(!t.got[f]){t.got[f]=1;o.dan=stage.dan;save.dan+=stage.dan;if(twGuard(f))o.tix=gcTicket(`tw-${t.m}-${f}`)} /* 守關層每月第一次通過送取經籤筒的籤 1 支 */
  if(f===10&&!t.title.ten){t.title.ten=t.m;o.title="鎮妖塔・十層"}
  if(f===20&&!t.title.top){t.title.top=t.m;o.title="鎮妖塔・塔頂";o.frame=true}
  return o};
/* 老師指定單元時，整輪只從指定範圍出題。 */
const twBuildPools=()=>{
  const units=new Set(twCfg.units||[]);
  if(!units.size){twPools=null;return}
  const e=EASY.filter(q=>units.has(q.u)),m=MED.filter(q=>units.has(q.u)),h=HARD.filter(q=>units.has(q.u));
  twPools={all:questionPool({e,m,h}),onlyHard:h.length?questionPool({h}):null,empty:!e.length&&!m.length&&!h.length};
};
twDraw=(level,hard)=>twPools?drawFromPool((hard&&twPools.onlyHard)||twPools.all,level):undefined;
twDraw.hasScope=()=>twPools!==null;
const twUnitsInBank=()=>[...new Set([...EASY,...MED,...HARD].map(q=>q.u).filter(Boolean))];

/* 塔上 20 個層數圓章：左右交錯，越往上越靠近塔身（tower.webp 的塔門約在下方 16%，塔尖下約 88%） */
const twPos=i=>({x:50+(i%2?1:-1)*(23-i*.6),y:16+i*72/19});
const twFoes=st=>[st.boss,...(st.boss2?[st.boss2]:[])].map(k=>BOSS[k].n).concat([].concat(st.partner||[]).map(k=>PARTNER[k].n));
const twShort=st=>twFoes(st).map(n=>n==="青毛獅子怪"?"青獅":n.replace(/大王|大仙|魔君|元聖|金翅鵰|國丈|夫人|公主|精$|怪$/,"")).join("・"); /* 塔上守關名字用短名，例如「黃袍・銀角」 */
const twRules=st=>{const r=st.rules.map(twRuleInfo);const nb=1+(st.boss2?1:0)+[].concat(st.partner||[]).length;
  if(nb>1)r.unshift([nb===2?"雙魔王":"三魔王",`${nb===2?"兩":"三"}位魔王輪流蓄力大招。`]);return r};
const twLeft=()=>{const t=new Date(Date.now()+8*36e5),next=Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,1)-8*36e5,left=next-Date.now();
  return {mo:t.getUTCMonth()+1,y:t.getUTCFullYear(),d:Math.floor(left/864e5),h:Math.floor(left%864e5/36e5)}};

const twDrawTower=()=>{const t=twNow(),el=$("tw-tower");el.innerHTML="";
  for(let i=0;i<20;i++){const f=i+1,p=twPos(i),st=towerStage(f),b=document.createElement("button"),lock=f>t.best+1;
    b.className="twf"+(twGuard(f)?" guard":"")+(f<=t.best?" done":"")+(f===t.best+1?" cur":"")+(lock?" lock":"");
    b.style.left=p.x+"%";b.style.bottom=p.y+"%";b.textContent=f;b.dataset.f=f;
    b.setAttribute("aria-label",`第 ${f} 層 ${twFoes(st).join("、")}${f<=t.best?"（已通過）":lock?"（未開放）":"（可挑戰）"}`);
    b.setAttribute("aria-pressed",f===twSel);el.appendChild(b);
    if(twGuard(f)){const l=document.createElement("span");l.className="twlbl";l.textContent=twShort(st);l.style.bottom=p.y+"%";
      if(i%2)l.style.left=`calc(${p.x}% + 30px)`;else l.style.right=`calc(${100-p.x}% + 30px)`;el.appendChild(l)}}};
const twFig=(k,cls)=>{const u=BOSS[k]||PARTNER[k]||MINI[k];return `<figure class="${cls}"><img src="${u.img}" alt=""><figcaption>${etag(u.e)} ${u.n}</figcaption></figure>`};
const twDrawFloor=()=>{const t=twNow(),f=twSel,st=towerStage(f),lock=f>t.best+1,ok=f<=t.best;
  $("tw-floor").innerHTML=`<h3 class="twh">第 ${f} 層${twGuard(f)?`<span class="twtag">${f===20?"塔頂":"守關"}</span>`:""}${ok?'<span class="twtag ok">已通過</span>':""}</h3>
  <div class="twline">${[st.boss,...(st.boss2?[st.boss2]:[])].map(k=>twFig(k,"boss")).join("")}${[].concat(st.partner||[]).map(k=>twFig(k,"boss")).join("")}${st.mini.map(k=>twFig(k,"")).join("")}</div>
  <h4>本層規則</h4><ul class="twrules">${twRules(st).map(([n,d])=>`<li><b>${n}</b><span>${d}</span></li>`).join("")}<li><b>不能收服</b><span>塔裡的魔王都不能收服。</span></li></ul>
  <h4>第一次通過獎勵（每月一次）</h4>
  <div class="twreward"><span>妖丹 <b>${st.dan}</b> 顆</span>${f===10?'<span class="twtitle">稱號「鎮妖塔・十層」</span>':""}${f===20?'<span class="twtitle">稱號「鎮妖塔・塔頂」＋頭像框</span>':""}${t.got[f]?'<span class="twgot">（本月已領取）</span>':""}</div>
  <div class="twact"><button class="go" id="tw-go" ${lock?"disabled":""}>${ok?"再挑戰":"挑　戰"}</button>${lock?`<span class="twnote">先通過第 ${t.best+1} 層才能挑戰</span>`:""}</div>
  <p class="twhint">塔裡主角的血量、攻擊固定用第 ${TOWER_VOL} 卷的數值（不看破到第幾卷），排行才公平。失敗不會扣東西，可以一直重打。按「挑戰」後會先到出戰編隊。</p>`;
  $("tw-go").onclick=()=>towerGo(f)};
const twDrawAll=()=>{const t=twNow();
  $("tw-all").innerHTML=`<table class="twtbl"><thead><tr><th>層</th><th>敵人</th><th>規則</th><th class="n">妖丹</th></tr></thead><tbody>${
    Array.from({length:20},(_,i)=>{const f=i+1,st=towerStage(f);return `<tr data-f="${f}" class="${twGuard(f)?"g":""}"><td><b>${f}</b>${f<=t.best?" ✓":""}</td><td>${twFoes(st).join("、")}${st.mini.length?"＋"+st.mini.map(k=>MINI[k].n).join("、"):""}</td><td>${twRules(st).map(r=>r[0]).join("、")}</td><td class="n">${st.dan}${f%10===0?"＋稱號":""}</td></tr>`}).join("")
  }</tbody></table><p class="twhint">20 層第一次通過共 ${towerSet().reduce((a,v)=>a+v.d,0)} 顆妖丹。每月 1 日（台北時間）重置，敵人與規則會換一組。</p>`;
  $("tw-all").querySelectorAll("tr[data-f]").forEach(tr=>tr.onclick=()=>{twSel=+tr.dataset.f;twDrawTower();twShow("floor")})};
const twMy=()=>{const t=twNow();return `<div class="twmy"><div>我本月最高<b>第 ${t.best} 層</b></div><div>本月已拿妖丹<b>${Object.keys(t.got).reduce((a,f)=>a+towerStage(+f).dan,0)} 顆</b></div>${twTitle()?`<div>稱號<b>${twTitle().replace("鎮妖塔・","")}</b></div>`:""}</div>`};
const twDrawRank=()=>{const box=$("tw-rank");
  if(!cloudReady()){box.innerHTML=twMy()+'<p class="twhint">離線模式沒有班級排行；登入學生帳號後，會看到同班同學爬到第幾層。</p>';return}
  if(cloud.user.role==="teacher"){box.innerHTML='<p class="twhint">老師請到「老師設定」選班級，看全班進度與排行。</p>';return}
  if(!twRank){box.innerHTML=twMy()+'<p class="twhint">讀取排行中……</p>';twLoad().then(()=>twTab==="rank"&&twDrawRank());return}
  if(twRank.error){box.innerHTML=twMy()+`<p class="twhint">${esc(twRank.error)}</p>`;return}
  box.innerHTML=twMy()+twBoard(twRank)};
const twBoard=d=>{const rows=d.top||[];if(!rows.length)return '<p class="twhint">本月班上還沒有人通過第 1 層。</p>';
  return `<table class="twtbl"><thead><tr><th>名次</th><th>同學</th><th class="n">最高層</th><th class="n">總回合</th></tr></thead><tbody>${
    rows.map(r=>`<tr class="${r.me?"mine":""}"><td>${r.rank}</td><td>${esc(r.name)}</td><td class="n">${r.best}</td><td class="n">${r.rounds}</td></tr>`).join("")}${
    d.mine&&!rows.some(r=>r.me)?`<tr class="mine"><td>${d.mine.rank}</td><td>${esc(d.mine.name)}</td><td class="n">${d.mine.best}</td><td class="n">${d.mine.rounds}</td></tr>`:""}</tbody></table>
  <p class="twhint">只看自己班。同層數比總回合（每層最少回合相加）少的排前面。</p>`};
const twDrawTeach=()=>{const box=$("tw-teach");
  if(!twTeach){box.innerHTML='<p class="twhint">讀取班級資料中……</p>';twTeachLoad();return}
  if(twTeach.error){box.innerHTML=`<p class="twhint">${esc(twTeach.error)}</p>`;return}
  const d=twTeach,U=d.unitsAll||[],sel=new Set(d.units||[]),mx=Math.max(1,...d.dist);
  box.innerHTML=`<label class="twcls">班級 <select id="tw-cls">${(d.classes||[]).map(c=>`<option value="${esc(c.class_name)}" ${c.class_name===twCls?"selected":""}>${esc(c.class_name||"（未分班）")}（${c.n} 人）</option>`).join("")}</select></label>
  <h4>本月題目範圍</h4>${U.length?`<p class="twhint">不勾＝全部題庫。勾選後，鎮妖塔只會從這些單元抽題；範圍內沒有可用題目時，請更新設定或題庫。</p>
  <div class="twchips">${U.map(u=>`<label><input type="checkbox" value="${esc(u)}" ${sel.has(u)?"checked":""}> ${esc(u)}</label>`).join("")}</div>
  <div class="twact"><button class="go2" id="tw-save">儲存範圍</button><span class="twnote" id="tw-smsg"></span></div>`
  :'<p class="twhint">這班的題庫沒有填「單元」欄，所以目前出全部題庫。想指定範圍，請在題庫 Excel 的「單元」欄填課次（例如「第 3 課」），再到「題庫設定」重新匯入發布。</p>'}
  <h4>全班進度（本月停在第幾層的人數）</h4>
  <div class="twbars">${d.dist.map(v=>`<i class="${v?"":"z"}" style="height:${Math.max(2,v/mx*100)}%" title="${v} 人"></i>`).join("")}</div>
  <div class="twbarl">${d.dist.map((v,i)=>`<span>${i||"未過"}</span>`).join("")}</div>
  ${twBoard(d)}
  <h4>塔裡最常答錯的題目（全班合計）</h4>${d.miss&&d.miss.length?`<table class="twtbl"><thead><tr><th>題目</th><th class="n">答錯次數</th></tr></thead><tbody>${d.miss.map(m=>`<tr><td>${esc(m.q)}</td><td class="n">${m.n}</td></tr>`).join("")}</tbody></table>`:'<p class="twhint">本月還沒有答錯紀錄。</p>'}`;
  $("tw-cls").onchange=e=>{twCls=e.target.value;twTeach=null;twDrawTeach()};
  if($("tw-save"))$("tw-save").onclick=async()=>{const units=[...box.querySelectorAll(".twchips input:checked")].map(x=>x.value);$("tw-smsg").textContent="儲存中……";
    try{await api("/class/tower",{method:"POST",body:{className:twCls,units}});twTeach.units=units;$("tw-smsg").textContent="已儲存，學生下次打開鎮妖塔就會套用。"}catch(e){$("tw-smsg").textContent=e.message}}};
/* 學生：本月排行＋老師設定的範圍；老師：班級清單、進度分布、常錯題 */
const twLoad=async()=>{if(!cloudReady()||cloud.user.role!=="student")return;
  try{twRank=await api("/class/tower?m="+towerMonth());twCfg={units:twRank.units||[]}}catch(e){twRank={error:e.message}}};
let twClasses=null;
const twTeachLoad=async()=>{if(twBusy)return;twBusy=true;
  try{twClasses=twClasses||(await api("/admin/classes")).classes;if(!twCls)twCls=(twClasses[0]||{}).class_name||"";
    const d=await api("/class/tower?m="+towerMonth()+"&class="+encodeURIComponent(twCls));twTeach={...d,classes:twClasses}}
  catch(e){twTeach={error:e.message,classes:twClasses||[]}}twBusy=false;if(twTab==="teach")twDrawTeach()};
const twShow=t=>{twTab=t;document.querySelectorAll("[data-twtab]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.twtab===t));
  ["floor","all","rank","teach"].forEach(k=>$("tw-"+k).hidden=k!==t);
  ({floor:twDrawFloor,all:twDrawAll,rank:twDrawRank,teach:twDrawTeach})[t]()};
const openTower=()=>{leaveLobby();stage=null;bgm("menu");
  if(!towerOpen()){story([["","鎮妖塔在第一卷通關（打贏「卷末試煉」）後開放。"]]).then(openLobby);return}
  const t=twNow(),L=twLeft(),teacher=cloudReady()&&cloud.user.role==="teacher";
  $("tw-month").textContent=`${L.y} 年 ${L.mo} 月・共 20 層`;$("tw-reset").textContent=`${L.mo===12?1:L.mo+1} 月 1 日 0:00 重置・還剩 ${L.d} 天 ${L.h} 小時`;
  $("tw-tab-teach").hidden=!teacher;$("tw-tab-rank").hidden=teacher;
  twSel=Math.min(20,t.best+1);twRank=null;if(teacher)twTeach=null;
  twDrawTower();twShow(twTab==="teach"&&!teacher||twTab==="rank"&&teacher?"floor":twTab);$("tower").classList.add("on");
  twLoad().then(()=>{if(twTab==="rank")twDrawRank()});coach("tower").then(()=>$("tw-back").focus({preventScroll:true}))};
const towerGo=async f=>{
  await bankReady;
  twBuildPools();
  $("tower").classList.remove("on");
  if(twPools?.empty){
    await story([["","老師指定的單元目前沒有可用題目，請老師檢查鎮妖塔的範圍或題庫。"]]);
    $("tower").classList.add("on");
    return;
  }
  await goStage(towerStage(f));
};
$("tw-tower").addEventListener("click",ev=>{const b=ev.target.closest(".twf");if(!b)return;twSel=+b.dataset.f;twDrawTower();twShow("floor")});
document.querySelectorAll("[data-twtab]").forEach(b=>b.onclick=()=>twShow(b.dataset.twtab));
$("tw-back").onclick=()=>{$("tower").classList.remove("on");openLobby()};
$("lb-tower").onclick=openTower;
/* 大廳：入口按鈕顯示本月進度；有稱號時名字旁加稱號，登上塔頂後頭像換上頭像框 */
const twLobby=()=>{const t=twNow();$("lb-tower-p").textContent=towerOpen()?(t.best?`本月爬到第 ${t.best} 層`:"每月 20 層挑戰"):"第一卷通關後開放";
  gcLobby()}; /* 稱號與頭像框改由取經籤筒的 gcWear 決定（可在收藏冊選） */
