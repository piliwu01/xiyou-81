/* ---------- 今日一難（2026-12-16；build.py 把這個檔放進 game.js 同一個範圍）----------
   每天（台北時間）全部學生遇到同一隻妖怪、同一條規則，最多 5 題。打完蓋「到」、打倒蓋「勝」，當月集章領獎。
   獎勵數字與存檔合併在 game.js（DY_GAIN、DY_MILES、dyFix、dyDan、dyMerge）；答題用原本的 ask()，所以題庫、錯題本、AI 小老師都相同。 */
const DY_BASE={e:25,h:35},DY_TURNS=5;
/* dmg(難度, 狀態)＝答對的傷害；狀態：n 第幾題（0 起）、run 已連對幾題、brk 下次加倍 */
const DY_FOES={
 huangfeng:{t:"順風蓄勢",d:"每多連對 1 題，傷害再 +8。",bg:"huangfeng",hp:80,line:"嘗嘗我的三昧神風！",dmg:(k,s)=>DY_BASE[k]+8*s.run},
 baigu:{t:"屍魔三變",d:"前 2 題傷害減半，第 3 題起 ×1.5。",bg:"baihu",hp:80,line:"你猜，哪個才是我？",dmg:(k,s)=>Math.round(DY_BASE[k]*(s.n<2?.5:1.5))},
 honghai:{t:"三昧真火",d:"全力一擊 +10 傷害；答錯他回 5 血。",bg:"haoshan",hp:80,heal:5,line:"看我的三昧真火！",dmg:k=>DY_BASE[k]+(k==="h"?10:0)},
 niumo:{t:"皮粗肉厚",d:"全力一擊答對後，下次傷害加倍。",bg:"huoyan",hp:100,line:"俺老牛皮厚得很！",dmg:(k,s)=>DY_BASE[k]*(s.brk?2:1)},
 liuer:{t:"真假難辨",d:"第一次答錯不算，可以再選一次。",bg:"huaguo",hp:90,line:"我才是真的孫悟空！",retry:true,dmg:k=>DY_BASE[k]}};
const DY_IDS=Object.keys(DY_FOES);
const dyStep=(id,s,k,ok)=>{const f=DY_FOES[id];
  return {...s,...(f.fest?{hit:(s.hit||0)+(ok?1:0)}:{}),n:s.n+1,run:ok?s.run+1:0,brk:ok?(id==="niumo"||f.crack)&&k==="h"&&!s.brk:s.brk,hp:ok?Math.max(0,s.hp-f.dmg(k,s)):Math.min(f.hp,s.hp+(f.heal||0))}};
const dyToday=(t=Date.now())=>{const day=gcDay(t);return {m:day.slice(0,7),d:+day.slice(8),foe:DY_IDS[Math.floor((t+8*36e5)/864e5)%DY_IDS.length]}};
/* 換月就換一張新日曆 */
const dyBook=(m=dyToday().m)=>{if(save.daily.m!==m)save.daily={m,d:{}};return save.daily};
/* 集章送的籤：每個門檻每月只送一次；兩台裝置合併後才達標的，也在這裡補 */
const dyTickets=b=>{let n=0;for(const [need,,g] of DY_MILES)if(dyCount(b)>=need)for(let i=0;i<(g.tix||0);i++)if(gcTicket(`dy-${b.m}-${need}-${i}`))n++;return n};
/* 結算：第一次蓋章；同一天的「到」可以升級成「勝」 */
const dyRecord=(m,day,win)=>{const b=dyBook(m),had=b.d[day]||0,now=Math.max(had,win?2:1),n0=dyCount(b),before=dyDan(b,m);
  b.d[day]=now;const dan=dyDan(b,m)-before;save.dan+=dan;const tix=dyTickets(b),n=dyCount(b),mile=n>n0?DY_MILES.find(x=>x[0]===n):null;
  return {first:!had,up:had===1&&now===2,dan:dan-(mile?.[2].dan||0),tix,mile,stamp:now}};

let dyGen=0,dyS=null,dyLog=[],dyBusy=false,dyFresh=false,dyInfo=null,dyFest=false;
const dyShow=id=>["daily","dyfight","dyend"].forEach(x=>$(x).classList.toggle("on",x===id||x==="dyfight"&&id==="dyend"));
const dyImg=(id,kind="px")=>`art/${kind}-${id}.webp`;
const dyDraw=()=>{const t=dyInfo=dyToday(),f=DY_FOES[t.foe],b=dyBook(),done=b.d[t.d]||0,n=dyCount(b),[y,mo]=t.m.split("-").map(Number);
  $("dy-box").style.backgroundImage=`url(art/bg-${f.bg}.webp)`;$("dy-img").src=dyImg(t.foe);$("dy-img").alt=BOSS[t.foe].n;
  $("dy-name").textContent=`${BOSS[t.foe].n}・${f.t}`;$("dy-rule").textContent=f.d;
  $("dy-gain").textContent=done===2?"今天的獎勵領完了，再練不會重複給。":done?`再挑戰一次，打倒妖怪就補 ${DY_GAIN.win} 妖丹，換成「勝」章。`:`打完就蓋章，得 ${DY_GAIN.done} 妖丹；打倒妖怪再加 ${DY_GAIN.win} 妖丹。`;
  $("dy-go").textContent=done===2?"再練一次":done?"再挑戰":"出戰";
  $("dy-ch").textContent=`取經日曆　${mo} 月已蓋 ${n} 個章`;
  const days=new Date(Date.UTC(y,mo,0)).getUTCDate(),lead=new Date(Date.UTC(y,mo-1,1)).getUTCDay();
  $("dy-cal").innerHTML=[..."日一二三四五六"].map(x=>`<i>${x}</i>`).join("")+"<span></span>".repeat(lead)+Array.from({length:days},(_,i)=>{const d=i+1,s=b.d[d];
    return `<div class="dy-day${d===t.d?" today":""}${d>t.d?" off":""}${s?" sealed":""}">${d}${s?`<span class="dy-seal${dyFresh&&d===t.d?" new":""}">${s===2?"勝":"到"}</span>`:""}</div>`}).join("");
  $("dy-miles").innerHTML=DY_MILES.map(([k,x])=>`<div class="dy-mile${n>=k?" got":""}"><b>${k} 個章</b>${n>=k?"已領":x}</div>`).join("");dyFresh=false};
const openDaily=()=>{leaveLobby();stage=null;bgm("menu");dyDraw();dyShow("daily");coach("daily").then(()=>$("dy-go").focus({preventScroll:true}))};
const dyLeave=()=>{dyGen++;dyFight=null;stats=null;dyShow("");openLobby()};

const dyWho=id=>BOSS[id]||FEST_FOE[id]; /* 節慶妖怪只在活動期間出現（fest.js） */
const dySay=t=>{$("dy-say").textContent=t};
const dyHud=()=>{const f=DY_FOES[dyFight.foe];$("dy-hp").textContent=`血量 ${dyS.hp}／${f.hp}`;$("dy-hp1").style.width=$("dy-hp2").style.width=dyS.hp/f.hp*100+"%";
  $("dy-dots").innerHTML=Array.from({length:DY_TURNS},(_,i)=>`<span class="${dyLog[i]===undefined?i===dyS.n?"now":"":dyLog[i]?"ok":"no"}">${dyLog[i]===undefined?i+1:dyLog[i]?"對":"錯"}</span>`).join("");
  if(dyS.n<DY_TURNS){$("dy-es").textContent=`易題，傷害 ${f.dmg("e",dyS)}`;$("dy-hs").textContent=`難題，傷害 ${f.dmg("h",dyS)}`}
  $("dy-e").disabled=$("dy-h").disabled=dyBusy};
const dyReady=()=>{dyBusy=false;dyHud();dySay(dyS.n===DY_TURNS-1?"最後一題，選一招決勝負！":`第 ${dyS.n+1} 題，選一招出手`)};
const dyStart=async fest=>{
  if(dyBusy)return;dyBusy=true;const g=++dyGen;
  await bankReady;if(g!==dyGen)return;
  if(bankEmpty()){dyBusy=false;dyShow("");setRet("lobby");await noBank();return}
  const t=fest?{foe:fest.k,fest}:dyToday(),f=DY_FOES[t.foe],k=CH[pickMain]?pickMain:"wk",hero={...CH[k],id:k};
  dyFight={...t,hero,retry:!!f.retry};dyS={n:0,run:0,brk:false,hp:f.hp};dyLog=[];
  stats={asked:0,right:0,learned:new Set(),wrongs:[]};
  $("dyfight").style.backgroundImage=`url(art/bg-${f.bg}.webp)`;$("dy-fn").textContent=dyWho(t.foe).n;$("dy-fr").textContent=`${f.t}：${f.d}`;
  $("dy-foe").className="dy-act idle";$("dy-foe").alt=dyWho(t.foe).n;$("dy-foe").src=dyImg(t.foe);
  $("dy-hero").className="dy-act idle";$("dy-hero").alt=hero.n;$("dy-hero").src=dyImg(hero.fr);
  pixelLoad([dyUnit(false),dyUnit(true)],"");quizArt();dyShow("dyfight");bgm("battle");dyHud();dySay(`${dyWho(t.foe).n}：${f.line}`);await sleep(1300);if(g===dyGen)dyReady()};
const dyAsk=async k=>{
  if(dyBusy||!dyFight)return;dyBusy=true;dyHud();const g=dyGen;
  const ok=await ask(draw(k),k==="e"?"穩紮穩打・易題":"全力一擊・難題");
  if(g!==dyGen)return;
  dyLog.push(ok);save.stat.asked++;if(ok)save.stat.right++;persist();await dyHit(k,ok,g)};
const dyNum=(t,cls,side)=>{const e=document.createElement("div");e.className="dy-num "+cls;e.style[side]="16%";e.textContent=t;$("dy-field").appendChild(e);setTimeout(()=>e.remove(),1150)};
const dyBoom=async n=>{const b=$("dy-boom");b.style.backgroundImage=`url(art/${n}.webp)`;b.style.display="block";for(let i=0;i<9;i++){b.style.backgroundPosition=`${i%3*50}% ${Math.floor(i/3)*50}%`;await sleep(50)}b.style.display="none"};
/* 像素特效（2026-12-24）：與主線同一套；圖沒載好或減少動態時照舊播九格特效 */
const dyUnit=foe=>foe?{id:"f-"+dyFight.foe,e:dyWho(dyFight.foe).e}:{id:dyFight.hero.id,e:dyFight.hero.e};
const dyPixel=(foe,img,scale)=>{
  const rows=pixelRows(dyUnit(foe));if(RM||!rows.length||!rows.every(r=>pixelReady(r[0]))||!img.naturalWidth)return false;
  const F=$("dy-field"),f=F.getBoundingClientRect(),r=img.getBoundingClientRect(),h=Math.min(r.height,r.width*img.naturalHeight/img.naturalWidth),b=document.createElement("div");
  b.className="dy-pix";b.style.cssText=`left:${r.left-f.left}px;top:${r.bottom-f.top-h}px;width:${r.width}px;height:${h}px`;F.appendChild(b);
  /* 最高不超過戰場，才不會蓋到上方的妖怪血量 */
  Promise.all(rows.map(row=>pixelPlay(row,b,Math.min(scale,f.height/(h*row[1])),foe))).finally(()=>b.remove());return true};
const dyHit=async(k,ok,g)=>{
  const id=dyFight.foe,f=DY_FOES[id],H=dyFight.hero,h=$("dy-hero"),e=$("dy-foe"),was=dyS,next=dyStep(id,dyS,k,ok),gone=()=>g!==dyGen;
  if(ok){
    dySay(`${H.s}：${k==="h"?H.line:"看招！"}`);h.className="dy-act";h.src=dyImg(H.fr,"wind");await sleep(260);if(gone())return;
    h.classList.add("rush");await sleep(200);if(gone())return;
    h.src=dyImg(H.fr,"atk");e.className="dy-act hit";dyNum(f.dmg(k,was),"","left");dyS=next;dyHud();if(dyPixel(false,e,k==="h"?1.2:.8))await sleep(450);else await dyBoom(k==="h"?"fx-ult":"fx-atk");if(gone())return;
    h.className="dy-act idle";h.src=dyImg(H.fr);e.className="dy-act idle";
    if(dyS.hp>0&&dyS.n<DY_TURNS){
      if(dyS.brk)dySay(f.crack?"冰甲敲碎了！下一次答對，傷害 ×1.5。":"破甲了！下一次答對，傷害加倍。");
      else if(f.note){const t=f.note({hit:0,...dyS});if(t)dySay(t)}
      else if(id==="huangfeng"&&dyS.run>1)dySay(`連對 ${dyS.run} 題，威力越來越強！`);
      else if(id==="baigu"&&was.n===1)dySay("看穿假身了！接下來傷害 ×1.5。")}
  }else{
    dySay(`${dyWho(id).n}：${f.line}`);e.className="dy-act rush";e.src=dyImg(id,"atk");await sleep(260);if(gone())return;
    h.className="dy-act hit";dyPixel(true,h,.8);dyNum("沒打中","miss","right");dyS=next;if(dyS.hp>was.hp)dyNum("+"+(dyS.hp-was.hp),"heal","left");dyHud();await sleep(520);if(gone())return;
    e.className="dy-act idle";e.src=dyImg(id);h.className="dy-act idle"}
  await sleep(900);if(gone())return;
  if(dyS.hp<=0||dyS.n>=DY_TURNS)return dyOver(g);
  dyReady()};
const dyOver=async g=>{
  const win=dyS.hp<=0,t=dyFight,n=dyWho(t.foe).n;
  /* 先記錄再演出：這時關掉網頁也不會白打 */
  const r=t.fest?{dan:0}:dyRecord(t.m,t.d,win),prize=t.fest?festUI.over(t.fest,win):"";persist();if(cloudReady())cloudSave();
  $("dy-foe").className="dy-act "+(win?"out":"flee");dySay(win?`打倒${n}了！`:`${n}溜走了，下次再來收拾他！`);await sleep(1100);if(g!==dyGen)return;
  const loot=[];if(r.dan)loot.push(`妖丹 +${r.dan}${r.up?"，「到」章換成「勝」章":""}`);
  if(r.mile)loot.push(`集滿 ${r.mile[0]} 個章，再得 ${r.mile[1]}`);
  $("dy-rh").textContent=win?t.fest?FEST[t.fest.k].win:"降妖成功":t.fest?"差一點點":r.first?"今天也走完一難":"差一點點";
  $("dy-rp").textContent=`出手 ${dyLog.length} 次，答對 ${dyLog.filter(Boolean).length} 題。`+(win?"":`${n}還剩 ${dyS.hp} 血。`);
  $("dy-rl").textContent=prize||loot.join("；")||(r.stamp===2?"今天的獎勵已經領完了":"再試一次，打倒妖怪就能換成「勝」章");
  $("dy-rw").innerHTML=stats.wrongs.map(q=>`<li>${esc(q.q)}<br><b>答案：${esc(q.shownAnswer)}</b></li>`).join("");$("dy-rn").hidden=!stats.wrongs.length;
  dyFresh=r.first||r.up;$("dy-ok").textContent=t.fest?"返回活動":dyFresh?"去蓋章":"返回日曆";dyFest=!!t.fest;
  dyFight=null;stats=null;dyBusy=false;dyShow("dyend");bgm(win?"win":"menu");$("dy-ok").focus({preventScroll:true})};
$("dy-entry").onclick=openDaily;$("dy-back").onclick=dyLeave;$("dy-go").onclick=()=>dyStart();
$("dy-e").onclick=()=>dyAsk("e");$("dy-h").onclick=()=>dyAsk("h");
$("dy-quit").onclick=()=>{const fest=dyFight?.fest;dyBusy=false;dyLeave();if(fest)festUI.open()};
$("dy-ok").onclick=()=>{if(dyFest){dyFest=false;dyLeave();festUI.open();return}bgm("menu");dyDraw();dyShow("daily");$("dy-back").focus({preventScroll:true})};
/* 大廳入口：今天還沒打有紅點；蓋「到」時提醒可以再挑戰 */
const dyLobby=()=>{const t=dyToday(),b=dyBook(),done=b.d[t.d]||0;if(dyTickets(b))persist();
  $("dy-ei").src=dyImg(t.foe);$("dy-es1").textContent=`${+t.m.slice(5)} 月 ${t.d} 日　${dyWho(t.foe).n}`;
  $("dy-ep").textContent=done===2?"今天已蓋「勝」章":done?"再挑戰，換成「勝」章":"最多 5 題，約 3 分鐘";$("dy-edot").hidden=!!done};
