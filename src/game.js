{
let relic=null;
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
const FAST=/[?&]fast/.test(location.search);/* 只供自動測試 */
const BATTLE_SPEED_KEY="xiyou-battle-speed";
let battleSpeed=(()=>{try{return localStorage.getItem(BATTLE_SPEED_KEY)==="2"?2:1}catch{return 1}})();
/* 題目、網路與載圖仍使用實際時間。 */
const battleMs=ms=>inBattle?ms/battleSpeed:ms;
const battleLater=(fn,ms)=>setTimeout(fn,battleMs(ms));
const sleep=ms=>new Promise(r=>battleLater(r,FAST?ms*.1:RM?ms*.4:ms));
const $=id=>document.getElementById(id);
const loadViewImages=id=>$(id).querySelectorAll("img[data-view-src]").forEach(img=>{img.src=img.dataset.viewSrc;img.removeAttribute("data-view-src")});
const rnd=(a,b)=>a+Math.random()*(b-a);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---------- 存檔（本機快取；登入後另同步雲端） ---------- */
const SAVE_KEY="xiyou-ch1-v1";
const FIRST_THREE_STAR_DAN=10;
const GC_PITY=50;
const save=(()=>{try{return JSON.parse(localStorage.getItem(SAVE_KEY))||{}}catch(e){return {}}})();
const threeStarClaims=state=>Array.isArray(state.threeStarClaims)?state.threeStarClaims:[];
/* 天賦點由首通紀錄推算，不另存可重複領取的點數。舊存檔自動補足。 */
function talentCapacity(state=save){
  const c=state.cleared||{},won=k=>Number.isInteger(c[k])&&c[k]>=1&&c[k]<=3;
  return (won(1)?1:0)+Array.from({length:8},(_,i)=>won('t'+(i+1))?1:0).reduce((a,b)=>a+b,0);
}
function talentCost(build){return ['war','guard','self'].reduce((n,k)=>n+build[k]*(build[k]+1)/2,0)}
function cleanTalents(state){
  const out={},cap=talentCapacity(state);
  for(const id of ['wk','bj','ss','bl']){
    const raw=state.talents?.[id]||{},b={};
    for(const k of ['war','guard','self'])b[k]=Number.isInteger(raw[k])?Math.max(0,Math.min(3,raw[k])):0;
    // 不合格式或超出進度的配點退回最高層，永不保留失去前置的效果。
    while(talentCost(b)>cap){const k=['self','guard','war'].find(k=>b[k]>0);b[k]--}
    out[id]=b;
  }
  return out;
}
/* 鎮妖塔存檔：m 月份、best 本月最高層、got 本月已領獎的層、rd 各層最少回合、miss 塔裡答錯的題目次數（給老師看）、title 稱號（ten、top＝取得的月份） */
function twFix(t){if(typeof t.m!=="string")t.m="";t.best=Number.isInteger(t.best)?Math.max(0,Math.min(20,t.best)):0;for(const k of ["got","rd","miss","title"])if(!t[k]||typeof t[k]!=="object")t[k]={};return t}
function twMerge(r,l,base){const R=twFix(copyProgress(r)),L=twFix(copyProgress(l));const t=R.m>L.m?R:L,o=t===R?L:R;t.title={...o.title,...t.title};
  if(o.m===t.m){t.best=Math.max(t.best,o.best);Object.assign(t.got,o.got);for(const k in o.rd)t.rd[k]=Math.min(t.rd[k]||1e9,o.rd[k]);
    t.miss=mergeCounts(o.miss,t.miss,base&&(base.m===t.m?base.miss||{}:{}));
    t.miss=Object.fromEntries(Object.entries(t.miss).sort((a,b)=>b[1]-a[1]).slice(0,40))}return t}
/* 取經籤筒存檔（2026-12-04）：own 各卡張數、xiang 香火、pity 距上次仙品、n 總抽數、free 免費抽日期、tix 籤、tl 已送過的籤、wear 戴的稱號與頭像框 */
function gcFix(g){if(!g||typeof g!=="object")g={};for(const k of ["own","tl","wear"])if(!g[k]||typeof g[k]!=="object")g[k]={};
  for(const k of ["xiang","pity","n","tix"])g[k]=Number.isFinite(g[k])&&g[k]>0?Math.floor(g[k]):0;if(typeof g.free!=="string")g.free="";return g}
function gcMerge(r,l,base){const R=gcFix(copyProgress(r)),L=gcFix(copyProgress(l)),B=gcFix(copyProgress(base));
  const t=copyProgress(R.n>L.n?R:L);
  t.own=mergeCounts(R.own,L.own,base?B.own:null);t.tl={...R.tl,...L.tl};
  t.free=R.free>L.free?R.free:L.free;
  if(base){
    t.tix=Math.max(0,combineCount(R.tix,L.tix,B.tix)-sharedAwards(R.tl,L.tl,B.tl).length);
    t.xiang=combineCount(R.xiang,L.xiang,B.xiang);
    t.n=combineCount(R.n,L.n,B.n);
    const localDraws=Math.max(0,L.n-B.n);
    t.pity=L.pity<B.pity+localDraws?L.pity:Math.min(GC_PITY-1,R.pity+localDraws);
    if(JSON.stringify(L.wear)===JSON.stringify(B.wear))t.wear=R.wear;
    else t.wear=L.wear;
  }
  return t}
/* 今日一難（2026-12-16）：m 月份、d 各日的章（1＝到、2＝勝）。玩法與畫面在 daily.js；獎勵表放這裡，合併兩台裝置的進度時要用 */
const DY_GAIN={done:5,win:3};
const DY_MILES=[[2,"1 支籤",{tix:1}],[5,"10 妖丹",{dan:10}],[8,"1 支籤",{tix:1}],[12,"15 妖丹",{dan:15}],[16,"1 支籤",{tix:1}],[20,"2 支籤",{tix:2}]];
function dyFix(b){const o={m:typeof b?.m==="string"?b.m:"",d:{}};for(const [k,v] of Object.entries(b?.d||{}))if(+k>=1&&+k<=31&&(v===1||v===2))o.d[k]=v;return o}
const dyCount=b=>Object.keys(b.d).length;
/* 這張日曆在 m 月一共發過多少妖丹（由章數推算，所以同一個章不會算兩次） */
function dyDan(b,m){b=dyFix(b);if(b.m!==m)return 0;const n=dyCount(b);
  return Object.values(b.d).reduce((t,v)=>t+DY_GAIN.done+(v===2?DY_GAIN.win:0),0)+DY_MILES.reduce((t,[k,,g])=>t+(n>=k?g.dan||0:0),0)}
/* 取較新的月份；同月合併，同一天「勝」優先於「到」 */
function dyMerge(r,l){const R=dyFix(r),L=dyFix(l);if(R.m!==L.m)return R.m>L.m?R:L;for(const k in R.d)L.d[k]=Math.max(L.d[k]||0,R.d[k]);return L}
/* 影子挑戰（2026-12-30）：d 日期、got 今天切磋過的同學與得到的妖丹、t 上次選的難度。玩法在 shadow.js；獎勵與合併放這裡 */
const SH_GAIN={win:5,draw:5,lose:2},SH_DAY=3;
function shFix(b){const g=Object.entries(b?.got&&typeof b.got==="object"?b.got:{}).filter(([,v])=>v===SH_GAIN.win||v===SH_GAIN.lose);
  return {d:typeof b?.d==="string"?b.d:"",got:Object.fromEntries(g.sort((x,y)=>y[1]-x[1]||(x[0]<y[0]?-1:1)).slice(0,SH_DAY)),t:["easy","even","hard"].includes(b?.t)?b.t:"easy"}}
const shDan=(b,d)=>{b=shFix(b);return b.d===d?Object.values(b.got).reduce((a,v)=>a+v,0):0};
/* 同一天合併：同一位同學只算一次、取較好的結果，最多 3 位；不同天取較新的一天 */
function shMerge(r,l){const R=shFix(r),L=shFix(l);if(R.d!==L.d)return R.d>L.d?{...R,t:L.t}:L;
  for(const k in R.got)L.got[k]=Math.max(L.got[k]||0,R.got[k]);return shFix(L)}
/* 魔王記仇取較新的一筆；羈絆與隱藏成就取聯集、保留最早時間（2026-12-30，內容在 extras.js） */
/* 每關最佳一場的三星條件（2026-12-30）：save.crit[關卡]=[答對率達標 1／0, 沒有復活 1／0, 答對率 %, 時間]。
   只存打贏的場次；星數高的優先，同星數取較新的一場，所以顯示的條件永遠和地圖上的星數相同 */
const critStars=c=>Array.isArray(c)?1+(c[0]?1:0)+(c[1]?1:0):0;
const critBest=(a,b)=>critStars(a)>critStars(b)||critStars(a)===critStars(b)&&(a?.[3]||0)>(b?.[3]||0)?a:b;
const xtObj=o=>o&&typeof o==="object"&&!Array.isArray(o)?o:{};
function xtMerge(m,R){
  m.jie=mergeCounts(xtObj(R.jie),xtObj(m.jie)); /* 再劫：每關打贏過的最高一重 */
  const g={...xtObj(m.grudge)},f={...xtObj(m.feat)};
  for(const [k,v] of Object.entries(xtObj(R.grudge)))if(Array.isArray(v)&&(!g[k]||v[2]>g[k][2]))g[k]=v;
  for(const [k,v] of Object.entries(xtObj(R.feat)))f[k]=Math.min(f[k]||v,v);
  const c={...xtObj(m.crit)};for(const [k,v] of Object.entries(xtObj(R.crit)))if(Array.isArray(v))c[k]=critBest(v,c[k]);
  m.grudge=g;m.feat=f;m.crit=c}
const saveDefaults=()=>{save.grudge=xtObj(save.grudge);save.feat=xtObj(save.feat);save.crit=xtObj(save.crit);save.jie=xtObj(save.jie);save.jl=xtObj(save.jl);save.cleared=save.cleared||{};save.caught=save.caught||{};save.mastery=save.mastery||{};save.bond=save.bond||{};
  save.wrong=save.wrong||{};save.wrongDone=save.wrongDone||{};pruneWrong(save);save.dan=save.dan||0;save.items=save.items||{};/* 錯題本、妖丹、丹藥 */
  save.sf=save.sf||{eq:"",dao:{},on:[]};save.shiny=save.shiny&&typeof save.shiny==="object"?save.shiny:{};save.look=xtObj(save.look);save.tut=save.tut||{};save.stat=save.stat||{asked:0,right:0};save.wlog=save.wlog||{};save.sl=save.sl&&typeof save.sl==="object"?save.sl:{}; /* sl：每關 [場數, 勝場, 答題, 答對]，給難度分析用（2026-12-03） */
  save.tower=save.tower&&typeof save.tower==="object"?save.tower:{};twFix(save.tower);save.gacha=gcFix(save.gacha);save.daily=dyFix(save.daily);save.shadow=shFix(save.shadow);save.talents=cleanTalents(save);save.talentEdited=save.talentEdited&&typeof save.talentEdited==='object'?save.talentEdited:{}}; /* stat、wlog：給老師看的答題統計 */
saveDefaults();
/* ---------- 配樂（2026-11-30 使用者用 Suno 生成 13 首，music/<場景>.mp3）：換畫面淡出淡入；開／小聲／關三段，記在這台電腦 ---------- */
const BGM_KEY="xiyou-bgm",BGM_LV=[0.7,0.3,0],BGM_TXT=["開","小聲","關"];
let bgmKey="",bgmEl=null,storyMood="";
const bgmVol=()=>{const v=parseFloat(localStorage.getItem(BGM_KEY));return isNaN(v)?BGM_LV[0]:v};
const bgmFade=(a,to,ms,done)=>{if(!a)return;clearInterval(a._fade);const from=a.volume,t0=performance.now();
  a._fade=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/ms);a.volume=Math.max(0,Math.min(1,from+(to-from)*k));if(k>=1){clearInterval(a._fade);done&&done()}},40)};
/* 2026-12-04 修正混播：iPad 音樂檔載入慢，舊曲 play() 還沒開始就換畫面時，舊曲開始播放會把自己的淡出取消，兩首一起播。
   現在每個播放器只要不是目前這首（bgmEl），開始播放的那一刻就直接停掉並釋放；淡出結束也一定停掉。 */
const bgmStop=a=>{if(!a)return;a._dead=true;clearInterval(a._fade);a.pause();a.removeAttribute("src");a.load()}; /* 釋放播放器：iPad Safari 暫停的音樂不會自己清掉 */
const bgmPlay=(a,ms)=>a.play().then(()=>{if(a._dead||a!==bgmEl)bgmStop(a);else bgmFade(a,bgmVol(),ms)}).catch(()=>{});
const bgm=key=>{
  if(FAST||key===bgmKey)return;bgmKey=key;
  const old=bgmEl;bgmEl=null;if(old){old._dead=true;bgmFade(old,0,600,()=>bgmStop(old))} /* iPad 不能調音量，淡出無效，600ms 後直接停 */
  if(!key)return;const a=new Audio(`music/${key}.mp3`);a.loop=true;a.volume=0;a.preload="auto";bgmEl=a;
  if(bgmVol()>0)bgmPlay(a,900); /* 瀏覽器規定要先點一下才能出聲，被擋就等第一次點擊 */
};
const bgmSet=v=>{localStorage.setItem(BGM_KEY,v);document.querySelectorAll("[data-bgm]").forEach(b=>{const t=BGM_TXT[BGM_LV.indexOf(v)];if(b.dataset.bgm==="round"){b.lastElementChild.textContent=t;b.setAttribute("aria-label","切換音樂，目前："+t)}else b.textContent="♪ 音樂："+t});
  const a=bgmEl;if(!a)return;if(v>0)bgmPlay(a,400);else bgmFade(a,0,300,()=>a.pause())};
const bgmCycle=()=>{const i=BGM_LV.indexOf(bgmVol());bgmSet(BGM_LV[(i<0?0:i+1)%3])};
const bgmUnlock=()=>{if(bgmEl&&bgmEl.paused&&bgmVol()>0)bgmPlay(bgmEl,900)};
document.addEventListener("pointerdown",bgmUnlock,true);document.addEventListener("keydown",bgmUnlock,true);document.addEventListener("touchend",bgmUnlock,true); /* iPad 要 touchend 才算使用者點擊 */
document.addEventListener("keydown",e=>{if((e.key==="m"||e.key==="M")&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){bgmCycle()}}); /* 鍵盤 M：切換音樂 */
const persist=()=>{if(cloud.owner!=null)keepPendingProgress();else try{localStorage.setItem(SAVE_KEY,JSON.stringify(save))}catch(e){}cloudDirty()};
/* ---------- 帳號與雲端存檔（2026-11-30 使用者：像題靈一樣用學生帳號；共用題靈帳號） ----------
   cloud.on：這個網址有後端（正式站）；Claude Artifact、本機檔案開啟時沒有後端 → 照舊存在這台電腦。
   進度：persist 後 20 秒內合併成一次上傳；打完一場、離開頁面時立刻上傳（省資料庫寫入次數）。 */
const cloud={on:false,user:null,owner:null,version:0,base:null,attempt:null,generation:0,timer:0,saving:null,again:false,pending:null,fails:0,big:false,expired:false};
const pendingKey=id=>SAVE_KEY+"-pending-"+id;
function keepPendingProgress(){
  cloud.pending=JSON.stringify({version:cloud.version,base:cloud.base,attempt:cloud.attempt,data:save});
  try{localStorage.setItem(pendingKey(cloud.owner),cloud.pending)}catch(e){}
}
function readPendingProgress(id){
  try{return localStorage.getItem(pendingKey(id))}catch(e){return null}
}
function replaceProgress(data){
  Object.keys(save).forEach(k=>delete save[k]);
  Object.assign(save,data||{});
  saveDefaults();
}
async function api(path,opt={}){
  const r=await fetch("/api"+path,{method:opt.method||"GET",credentials:"same-origin",headers:opt.body?{"Content-Type":"application/json"}:{},body:opt.body?JSON.stringify(opt.body):undefined,keepalive:!!opt.keepalive,signal:opt.signal});
  let d={};try{d=await r.json()}catch(e){}
  if(!r.ok&&r.status!==409)throw Object.assign(Error(d.error||"連線失敗，請稍後再試。"),{status:r.status});
  return Object.assign(d,{_status:r.status})}
function cloudReady(){return cloud.on&&cloud.user&&!cloud.user.mustChange}
/* 離開頁面時的 keepalive 請求，瀏覽器只允許約 64 KB。大存檔改用一般請求，平時也提早到 5 秒就存。 */
const KEEPALIVE_MAX=60000;
const utf8Max=text=>text.length+2*(text.match(/[^\x00-\x7f]/g)||[]).length;
/* 存檔失敗會自動重試：20 秒、40 秒……最久 5 分鐘一次 */
const cloudDelay=()=>cloud.fails?Math.min(300000,20000*2**(cloud.fails-1)):cloud.big?5000:20000;
function cloudDirty(){if(!cloudReady())return;clearTimeout(cloud.timer);cloud.timer=setTimeout(()=>cloudSave(),cloudDelay())}
function saveSummary(){return {nan:nanDone(),caught:Object.keys(save.caught).filter(k=>save.caught[k]).length,sf:Object.keys(SF).filter(sfOpen).length,asked:save.stat.asked,right:save.stat.right}}
const copyProgress=data=>JSON.parse(JSON.stringify(data||{}));
const combineCount=(remote,local,base)=>Math.max(0,(remote||0)+(local||0)-(base||0));
const mergeCounts=(remote,local,base=null)=>Object.fromEntries([...new Set([...Object.keys(remote||{}),...Object.keys(local||{})])].map(k=>[
  k,base?combineCount(remote?.[k],local?.[k],base[k]):Math.max(remote?.[k]||0,local?.[k]||0)]));
const sharedAwards=(remote,local,base)=>Object.keys(remote||{}).filter(k=>remote[k]&&local?.[k]&&!base?.[k]);
const receipts=state=>Array.isArray(state.syncReceipts)?state.syncReceipts:[];
/* 取經奇遇。進度每次重新取自 save，雲端衝突合併後不沿用舊物件。 */
const jrIds=["bj","ss","bl","wk"];
const jrRoutes=[
 ["火焰山","火晶石","huoyan",3],["通天河","龍宮寶物","tongtian",4],
 ["廣寒宮","月華","tianzhu",5],["五莊觀","人參果葉","chanyuan",6]
];
/* 遠征寶物每 3 份換 1 件道具，依路線順序。loot 是累計領到的份數（也是合併序號），換掉的另記在 used，不能直接扣 loot。 */
const JR_SWAP=3,jrGoods=["fan","wind","peach","ginseng"];
const jrLeft=(j,r)=>Math.max(0,j.loot[r]-(j.used?.[r]||0));
let journeyUI=null,shadowUI=null,partyBack=null; /* partyBack：編隊按返回時回到哪裡（影子挑戰） */
const jrDark=i=>"art/journey/"+i+".webp";
const jrNew=()=>({skins:{},loot:[0,0,0,0]});
const jrState=()=>save.journey||(save.journey=jrNew());
const jrCount=()=>Math.min(20,new Set(Object.values(save.wrongDone||{})).size);
const jrUnlocked=k=>jrIds.includes(k)&&jrCount()>=(jrIds.indexOf(k)+1)*5;
const jrSkin=k=>save.journey?.skins?.[k]&&jrUnlocked(k)?{img:jrDark(jrIds.indexOf(k)),fr:"",flip:true}:{};
const jrAway=k=>!!save.journey?.trip?.ids.includes(k);
const jrToken=()=>globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random();
const jrTotal=j=>j.loot.reduce((n,v)=>n+v,0);
const jrValue=j=>j.loot.reduce((n,v,r)=>n+v*2*jrRoutes[r][3],0);
function jrAdvance(step=jrToken()){
  const t=save.journey?.trip;
  if(t&&!t.steps.includes(step)&&t.steps.length<jrRoutes[t.r][3]){t.steps.push(step);persist()}
}
function jrClaim(){
  const j=jrState(),t=j.trip;
  if(!t||t.steps.length!==jrRoutes[t.r][3])return 0;
  const n=t.steps.length*2;
  j.loot[t.r]++;delete j.trip;save.dan+=n;persist();return n;
}
function jrSwap(r){
  const j=jrState(),k=jrGoods[r];
  if(!k||jrLeft(j,r)<JR_SWAP||(save.items[k]||0)>=PILL_MAX)return false;
  j.used=j.used||[0,0,0,0];
  j.used[r]+=JR_SWAP;save.items[k]=(save.items[k]||0)+1;persist();return true;
}
function jrMerge(m,R,base){
  if(!m.journey&&!R.journey)return;
  const a=R.journey||jrNew(),b=m.journey||jrNew(),start=base?.journey||jrNew();
  // 序號是已完成的遠征總數。相同序號的兩次領取只保留一份。
  const same=jrTotal(a)===jrTotal(b);
  const winner=jrTotal(a)>=jrTotal(b)?a:b;
  const j=copyProgress(winner);
  if(same){
    if(!a.trip&&b.trip)j.trip=b.trip;
    if(a.trip&&b.trip&&a.trip.uid!==b.trip.uid){
      j.notice="另一台裝置已先派隊前往"+jrRoutes[a.trip.r][0]+"，已保留該隊伍和進度。這次的"+jrRoutes[b.trip.r][0]+"派遣未成立。";
    }
    if(a.trip&&a.trip.uid===b.trip?.uid)
      j.trip.steps=[...new Set([...a.trip.steps,...b.trip.steps])].slice(0,jrRoutes[j.trip.r][3]);
  }
  if(base)m.dan=Math.max(0,m.dan+jrValue(j)+jrValue(start)-jrValue(a)-jrValue(b));
  // 兩台裝置都換過就相加。同一批寶物被換兩次時，只留換得起的次數，多出的道具收回。
  if(a.used||b.used)j.used=jrRoutes.map((_,r)=>{
    const x=a.used?.[r]||0,y=b.used?.[r]||0;
    const n=base?combineCount(x,y,start.used?.[r]):Math.max(x,y),most=Math.floor(j.loot[r]/JR_SWAP)*JR_SWAP;
    if(n>most&&m.items){const k=jrGoods[r];m.items[k]=Math.max(0,(m.items[k]||0)-(n-most)/JR_SWAP)}
    return Math.min(n,most);
  });
  for(const k of jrIds){
    const value=b.skins[k]!==start.skins[k]?b.skins[k]:a.skins[k];
    if(value!=null)j.skins[k]=value;
  }
  // 同一助陣的消耗以先存入雲端的裝置為準。
  const x=a.aid,y=b.aid;
  const aid=!x?y:!y?x:x.seq!==y.seq?(x.seq>y.seq?x:y):x.spent||x.uid!==y.uid?x:y;
  if(aid)j.aid=copyProgress(aid);
  m.journey=j;
  if(j.trip&&m.lastAllies)m.lastAllies=m.lastAllies.filter(k=>!j.trip.ids.includes(k));
}
const teamKey=s=>JSON.stringify([s?.lastMain||"wk",...(s?.lastAllies||["bj","ss","bl"])]);
function saveTeam(){
  const next={lastMain:pickMain,lastAllies:pickAllies.slice()};
  if(teamKey(save)!==teamKey(next))save.teamEdited=Math.max(Date.now(),(save.teamEdited||0)+1);
  Object.assign(save,next);
  persist();
}
function mergeTeam(m,remote,base){
  const remoteChanged=teamKey(remote)!==teamKey(base);
  const localChanged=teamKey(m)!==teamKey(base);
  if(remote.lastMain&&(!m.lastMain||remoteChanged&&(!localChanged||(remote.teamEdited||0)>=(m.teamEdited||0)))){
    m.lastMain=remote.lastMain;
    m.lastAllies=(remote.lastAllies||[]).slice();
    m.teamEdited=remote.teamEdited||0;
  }
}
// 同一輪錯題從相同的上次訂正時間出發。圖片更新後沿用原題代碼。
function correctionId(key,w){
  const keys=[...(w.prior||[]),wrongStamp(key)];
  return "q"+wrongStamp(keys[0]+"|"+Math.max(...keys.map(k=>save.wrongDone[k]||0)));
}
function recordBookAward(key){
  const paid=save.bookPaid||(save.bookPaid={});
  paid[key]=Date.now();
  const keys=Object.keys(paid);if(keys.length>512)delete paid[keys.reduce((a,b)=>paid[a]<paid[b]?a:b)];
}
function mergeBookAwards(m,remote,base){
  if(!m.bookPaid&&!remote.bookPaid)return;
  const a=remote.bookPaid||{},b=m.bookPaid||{};
  if(base){
    const repeated=sharedAwards(a,b,base.bookPaid);
    m.dan=Math.max(0,m.dan-repeated.reduce((n,id)=>n+(id.startsWith("p")?BOOK_PERFECT:BOOK_DAN),0));
  }
  m.bookPaid=Object.fromEntries(Object.entries({...a,...b}).sort((x,y)=>y[1]-x[1]).slice(0,512));
}
/* 只留下需要計算差額的起點，錯題全文和卡片圖片不用再放一份。 */
function progressBase(source){
  const {dan,classDan,threeStarClaims,items,bond,sf,stat,sl,jl,wlog,tower,gacha,daily,shadow,fusion}=source||{};
  return copyProgress({relic:source?.relic,tactic:source?.tactic,lastMain:source?.lastMain,lastAllies:source?.lastAllies,bookPaid:source?.bookPaid,journey:source?.journey,dan,classDan,threeStarClaims,items,bond,sf:{dao:sf?.dao},stat,sl,jl,
    wlog:Object.fromEntries(Object.entries(wlog||{}).map(([k,w])=>[k,w.n])),tower,gacha,daily,shadow,fusion});
}
/* 已知共同版本時，兩邊的新增和消耗都計入。舊草稿沒有起點，沿用原本的保守合併方式。 */
function mergeSave(remote,local,base=null){
  const m=copyProgress(local),R=remote||{},daily=dyMerge(R.daily,m.daily),shadow=shMerge(R.shadow,m.shadow),mx=(a,b)=>Object.assign(a,mergeCounts(b,a));
  mx(m.cleared,R.cleared||{});for(const k in R.caught||{})if(R.caught[k])m.caught[k]=true;m.shiny=m.shiny||{};for(const k in R.shiny||{})if(R.shiny[k])m.shiny[k]=1;
  const look={...xtObj(m.look)};for(const [k,v] of Object.entries(xtObj(R.look)))if(Math.abs(v)>Math.abs(look[k]||0))look[k]=v;m.look=look; /* 原色／異色：兩台裝置以較晚切換的為準 */
  if(R.fusion||m.fusion){
    const a=R.fusion||{},b=m.fusion||{}
    m.fusion={own:mergeCounts(a.own,b.own,base&&(base.fusion?.own||{})),rare:{...a.rare,...b.rare},known:{...a.known,...b.known},miss:{...a.miss,...b.miss}}
    for(const [id,n] of Object.entries(m.fusion.own))if(n>=10)m.fusion.rare[id]=1
  }
  m.bond=mergeCounts(R.bond,m.bond,base&&(base.bond||{}));
  if(base)m.items=mergeCounts(R.items,m.items,base.items||{});
  const classDan=Math.max(m.classDan||0,R.classDan||0);
  const hereClaims=new Set(threeStarClaims(m)),remoteClaims=new Set(threeStarClaims(R));
  const claims=new Set([...hereClaims,...remoteClaims]);
  // 將各裝置尚未領過的關卡獎勵補入，再沿用原本的妖丹餘額合併規則。
  m.dan=Math.max((m.dan||0)+classDan-(m.classDan||0)+(claims.size-hereClaims.size)*FIRST_THREE_STAR_DAN,
    (R.dan||0)+classDan-(R.classDan||0)+(claims.size-remoteClaims.size)*FIRST_THREE_STAR_DAN);
  if(base){
    const startingClaims=new Set(threeStarClaims(base));
    const repeatedStars=[...hereClaims].filter(k=>remoteClaims.has(k)&&!startingClaims.has(k)).length;
    const month=R.tower?.m;
    const repeatedTower=month&&month===m.tower?.m?sharedAwards(R.tower.got,m.tower.got,base.tower?.m===month?base.tower.got:null)
      .reduce((total,f)=>total+(towerSet(month)?.[+f-1]?.d||0),0):0;
    const balance=state=>(state.dan||0)-(state.classDan||0);
    /* 今日一難：兩邊同一天的章只發一次；合起來才達標的集章妖丹在這裡補上 */
    const dailyDan=state=>dyDan(state.daily,daily.m),dailyFix=dailyDan({daily})-dailyDan(R)-dailyDan(local)+dailyDan(base);
    const shadowDan=state=>shDan(state.shadow,shadow.d),shadowFix=shadowDan({shadow})-shadowDan(R)-shadowDan(local)+shadowDan(base);
    m.dan=Math.max(0,balance(R)+balance(local)-balance(base)+classDan-repeatedStars*FIRST_THREE_STAR_DAN-repeatedTower+dailyFix+shadowFix);
  }
  if((R.lossRun?.at||0)>(m.lossRun?.at||0))m.lossRun=R.lossRun;
  mergeTeam(m,R,base);
  if(R.tactic&&(!m.tactic||base&&m.tactic===base.tactic))m.tactic=R.tactic;
  const duplicateFire=base?sharedAwards(R.bookPaid,m.bookPaid,base.bookPaid).filter(k=>k.startsWith('q')).length:0;
  mergeBookAwards(m,R,base);
  jrMerge(m,R,base);
  m.daily=daily;m.shadow=shadow;xtMerge(m,R);
  m.threeStarClaims=[...claims];
  m.classDan=classDan;
  m.sf.dao=mergeCounts(R.sf?.dao,m.sf.dao,base&&(base.sf?.dao||{}));
  for(const k in m.sf.dao)m.sf.dao[k]=Math.min(SF_MAX,m.sf.dao[k]);
  m.wrongDone=m.wrongDone||{};mx(m.wrongDone,R.wrongDone||{});
  for(const [k,w] of Object.entries(R.wrong||{})){
    const here=m.wrong[k],latest=!here||(w.at||0)>(here.at||0)?w:here;
    const prior=[...new Set([...(here?.prior||[]),...(w.prior||[])])];
    m.wrong[k]=prior.length?{...latest,prior}:latest;
  }
  pruneWrong(m);m.tut=Object.assign({},R.tut||{},m.tut);
  for(const [k,w] of Object.entries(R.wlog||{})){
    const here=m.wlog[k];
    if(base&&here)m.wlog[k]={...here,n:combineCount(w.n,here.n,base.wlog?.[k])};
    else if(!here||here.n<w.n)m.wlog[k]=w;
  }
  m.wlog=Object.fromEntries(Object.entries(m.wlog).slice(-300));
  m.stat=mergeCounts(R.stat,m.stat,base&&(base.stat||{}));
  for(const f of ['sl','jl']){ /* 一般關卡與再劫的勝敗紀錄，合併規則相同 */
    m[f]=xtObj(m[f]);
    for(const [k,row] of Object.entries(R[f]||{}))if(Array.isArray(row)){
      const here=m[f][k];
      if(base&&Array.isArray(here))m[f][k]=[0,1,2,3].map(i=>combineCount(row[i],here[i],base[f]?.[k]?.[i]));
      else if(!Array.isArray(here)||here[0]<row[0])m[f][k]=row;
    }
  }
  // 每位主角整套取較新配置；逐項取最大會把免費洗點前後的效果重複相加。
  m.talents=m.talents||{};m.talentEdited=m.talentEdited||{};
  for(const id of ['wk','bj','ss','bl'])if((R.talentEdited?.[id]||0)>(m.talentEdited[id]||0)){
    m.talents[id]=R.talents?.[id]||{};m.talentEdited[id]=R.talentEdited[id];
  }
  m.gacha=gcMerge(R.gacha,m.gacha,base&&(base.gacha||{}));
  if(relic&&(R.relic||m.relic))m.relic=relic.merge(R.relic,m.relic,base?(base.relic||{}):null,duplicateFire);
  m.tower=twMerge(R.tower,m.tower,base&&(base.tower||{}));
  m.syncReceipts=[...new Set([...receipts(local),...receipts(R)])].slice(-32);
  m.questionRounds=mergeQuestionRounds(R.questionRounds,m.questionRounds);
  m.talents=cleanTalents(m);
  return m}
function reconcileProgress(remote){
  const data=remote.data||{};
  // 回覆中斷時，同一份進度可能已寫入。用收據確認後，只合併送出之後的操作。
  const delivered=cloud.attempt&&receipts(data).includes(cloud.attempt.id);
  const base=delivered?progressBase(cloud.attempt.data):cloud.base;
  const unchanged=delivered&&JSON.stringify(save)===JSON.stringify(cloud.attempt.data);
  const previous=teamKey(save);
  replaceProgress(unchanged?data:mergeSave(data,save,base));
  if(previous!==teamKey(save)&&!stage?.tower){
    pickMain=save.lastMain||"wk";pickAllies=(save.lastAllies||["bj","ss","bl"]).slice();
    if($("team").classList.contains("on"))openTeam();
    if($("party").classList.contains("on")){ptFill();ptDraw()}
  }
  cloud.version=remote.version;
  cloud.base=progressBase(data);
  cloud.attempt=null;
  if(unchanged)clearPendingProgress(cloud.pending);
  else keepPendingProgress();
}
function clearPendingProgress(sent){
  if(readPendingProgress(cloud.owner)===sent)try{localStorage.removeItem(pendingKey(cloud.owner))}catch(e){}
  cloud.pending=null;
}
async function cloudSave(keepalive=false,signal){
  if(!cloudReady())return false;
  clearTimeout(cloud.timer);
  if(cloud.saving){cloud.again=true;return cloud.saving}
  const owner=cloud.owner;
  const generation=cloud.generation;
  const current=()=>generation===cloud.generation;
  const request=(async()=>{
    try{
      for(let retry=0;retry<3;retry++){
        if(!cloud.attempt){
          const id=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`;
          cloud.attempt={id,data:copyProgress(save),summary:saveSummary()};
          keepPendingProgress();
        }
        const sent=cloud.pending,attempt=cloud.attempt;
        const syncReceipts=[...receipts(attempt.data),attempt.id].slice(-32);
        const body={accountId:owner,data:{...attempt.data,syncReceipts},version:cloud.version,summary:attempt.summary};
        cloud.big=utf8Max(JSON.stringify(body))>KEEPALIVE_MAX;
        const r=await api("/save",{method:"PUT",body,keepalive:keepalive&&!cloud.big,signal});
        if(!current())return false;
        if(cloud.fails){cloud.fails=0;applyRoleUI()}
        if(r._status===409&&r.save){reconcileProgress(r.save);if(!cloud.pending)return true;continue}
        if(!r.version)return false;
        cloud.version=r.version;
        const later=JSON.stringify(save)!==JSON.stringify(attempt.data);
        const base=progressBase(attempt.data);
        if(Number.isSafeInteger(r.classDan)&&r.classDan>(base.classDan||0)){
          base.dan=(base.dan||0)+r.classDan-(base.classDan||0);
          base.classDan=r.classDan;
        }
        if(Number.isSafeInteger(r.classDan)&&r.classDan>(save.classDan||0)){
          save.dan=(save.dan||0)+r.classDan-(save.classDan||0);
          save.classDan=r.classDan;
        }
        cloud.base=base;
        cloud.attempt=null;
        save.syncReceipts=syncReceipts;
        if(later){keepPendingProgress();cloud.again=true}
        else clearPendingProgress(sent);
        return true;
      }
      cloud.again=true;
      return false;
    }catch(e){
      console.warn("雲端存檔失敗",e);
      if(current()){
        /* 登入過期：題庫留著讓這場打完，回到大廳或地圖再請學生重新登入 */
        if(e.status===401){cloud.user=null;cloud.expired=true;cloud.again=false}
        else{cloud.fails++;cloud.again=true}
        applyRoleUI();
        if(e.status===401&&$("lobby").classList.contains("on")&&!document.querySelector(".ov.on,.dyv.on"))relogin();
      }
      return false;
    }finally{
      if(current()){
        cloud.saving=null;
        if(cloud.again){cloud.again=false;cloudDirty()}
      }
    }
  })();
  cloud.saving=request;
  return request;
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&cloudReady())cloudSave(true)});
addEventListener("online",()=>{if(cloud.pending&&cloudReady())cloudSave()});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&cloud.fails&&cloudReady())cloudSave()});
/* 熟練度（2026-11-27 改）：收服的妖怪帶上場、打贏關卡時牠還站著（主角用了救命毫毛也算），就累積 1 場；每 10 場 +1 星，最高 3 星 */
const BOND_PER=10;
const bondN=cy=>save.bond[cy]||0;
const mstStars=cy=>Math.min(3,1+Math.floor(bondN(cy)/BOND_PER));
const bondLeft=cy=>mstStars(cy)>=3?0:BOND_PER-bondN(cy)%BOND_PER;
/* 妖怪覺醒（2026-12-04 使用者選「收服＋集卡＝妖怪覺醒」）：已收服、又在籤筒抽到這隻魔王的收集卡（卡片編號 b-魔王代號），
   就多一顆「覺醒星」：血量、攻擊再 +10%，反叛率再 −5%（和熟練度星一樣算），反叛率降到 0% 時開戰說一句覺醒台詞（2026-12-05 改），戰場上身上有金光。 */
const awake=id=>!!(save.caught&&save.caught[id]&&save.gacha&&save.gacha.own&&save.gacha.own["b-"+id]);
/* 神佛開光、師徒真身（2026-12-05 使用者選推薦方案，比照妖怪覺醒）：
   開光＝已加入的神佛＋籤筒抽到祂的神佛卡（s-代號）：請祂加持時，打贏一場道行額外 +2（不改戰鬥數值）。
   真身＝籤筒抽到師徒仙品卡（h-代號）：這位徒弟上場時血量、攻擊 +5%；當主角時開戰能量 +1（最多 3）。 */
const ZS_UP=.05,LIT_DAO=2;
const gcHas=id=>!!(save.gacha&&save.gacha.own&&save.gacha.own[id]);
const sfLit=k=>gcHas("s-"+k);
const zhen=id=>!!CH[id]&&gcHas("h-"+id);
const AWAKE_LINE={yin:"雙叉嶺的虎威，借給師父開路！",xiong:"熊山君站穩了，誰也別想過去！",te:"特處士在此，替大家擋下一陣！",liuzei:"眼耳鼻舌身意，六路齊心助陣！",
 bai:"蛻下舊皮，從此只走正道！",heixiong:"袈裟已還，這回換我守護取經人！",hu:"黃風嶺先鋒，衝在最前頭！",huangfeng:"三昧神風，這回只吹向妖魔！",
 baigu:"三變都是假，這一戰是真心！",huangpao:"奎木狼的星光，照亮取經路！",yinjiao:"紫金紅葫蘆，這回只裝妖怪！",qingshi:"文殊座下青獅，前來護法！",
 honghai:"三昧真火，燒盡前路妖氛！",tuolong:"黑水河的浪，聽我號令！",huli:"呼風喚雨，這回為取經人求雨！",linggan:"通天河的金魚，也懂得報恩！",
 dujiao:"金剛琢不套兵器，專套妖怪！",xiezi:"倒馬毒樁，專扎攔路的妖！",liuer:"真假難辨？這回我站真的這邊！",niumo:"九牛二虎之力，全借給你！",
 jiutou:"九個頭九雙眼，替你盯緊四方！",huangmei:"小雷音寺是假，這份心是真！",saitaisui:"紫金鈴一搖，煙火沙齊出！",baiyan:"千隻眼睛，看穿一切詭計！",
 baixiang:"白象鼻子一捲，敵人無處逃！",dapeng:"鵬程萬里，一翅送你到靈山！",bailu:"不再指鹿為馬，只說真話！",laoshu:"無底洞的路，我最熟！",
 baozi:"梅花計擺好了，看我的！",jiuling:"九靈元聖一呼，百獸齊應！",xiniu:"辟寒大王在此，寒冬也擋不住！",yutu:"廣寒宮的玉杵，借你一用！"};
const starStr=(st,aw)=>"★".repeat(st)+"☆".repeat(3-st)+(aw?"✦":"");

/* ---------- 角色資料 ---------- */
const CH={
 wk:{n:"孫悟空",s:"悟空",e:"金",img:"art/px-wukong.webp",fr:"wukong",eye:"art/eye-wukong.webp",atk:52,skill:"如意金箍棒",cy:"火眼金睛",line:"妖怪，吃俺老孫一棒！",role:"攻擊最高，專打弱點；能用救命毫毛救回主角"},
 bj:{n:"豬八戒",s:"八戒",e:"木",img:"art/px-bajie.webp",fr:"bajie",eye:"art/eye-bajie.webp",atk:44,skill:"九齒釘耙",cy:"好吃懶做",line:"釘耙來囉，打完好開飯！",role:"血最厚，會幫隊友擋攻擊"},
 ss:{n:"沙悟淨",s:"沙僧",e:"土",img:"art/px-shaseng.webp",fr:"shaseng",eye:"art/eye-shaseng.webp",atk:40,skill:"降妖寶杖",cy:"任勞任怨",line:"降妖寶杖，鎮！",role:"穩定，會替隊友補血"},
 bl:{n:"白龍馬",s:"龍馬",e:"水",img:"art/px-bailongma.webp",fr:"bailongma",eye:"art/eye-bailongma.webp",atk:46,skill:"踏浪突襲",cy:"龍馬精神",line:"白龍現身，衝啊！",role:"擅長破陣回能；當隊友會替主角加攻擊"}};
/* 魔王：敵人時用 foe，被收服後當隊友用 ally */
const BOSS={
 yin:{n:"寅將軍",s:"寅將軍",e:"金",img:"art/px-yin.webp",fr:"yin",head:[45,4],cy:"虎視眈眈",mean:"像老虎一樣兇狠地盯著，等待機會奪取。",
  foe:{shMax:3,weak:[["木",0],["火",0]],title:"雙叉嶺的虎精",line:"哈！又來一批和尚！雙叉嶺是我寅將軍的地盤！",die:"嗚……老虎也有打盹的時候……",sp:{name:"猛虎撲擊",kind:"one",mult:1.8,line:"虎視眈眈，就等這一撲！"},
   lore:[{q:"唐僧在雙叉嶺掉進坑裡，捉住他的妖怪頭目是誰？",a:["寅將軍","黃風怪","牛魔王","黃袍怪"]},{q:"寅將軍的真身是什麼動物？",a:["老虎","熊","野牛","狼"]}]},
  ally:{atk:50,skill:"猛虎撲擊",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"看我猛虎撲擊！"}},
 xiong:{n:"熊山君",s:"熊山君",e:"土",img:"art/px-xiong.webp",fr:"xiong",head:[62,2],cy:"虎背熊腰",mean:"形容人身材魁梧，體格健壯。",
  foe:{shMax:3,weak:[["木",0],["金",0]],title:"雙叉嶺的熊精",line:"上回只吃到兩個隨從，這回把你們四個一起吞了！",die:"本君……要回山裡冬眠了……",sp:{name:"熊掌震地",kind:"all",dmg:.55,line:"虎背熊腰，可不是叫假的！"},
   lore:[{q:"唐僧在雙叉嶺掉進坑裡後，被妖怪吃掉的是誰？",a:["兩個隨從","白龍馬","孫悟空","劉伯欽"]},{q:"熊山君的真身是什麼動物？",a:["熊","老虎","野牛","狐狸"]}]},
  ally:{atk:42,skill:"熊掌震地",type:"破盾型",ai:"brk",role:"破盾型：每次攻擊都削 1 格盾",line:"熊掌，震！"}},
 te:{n:"特處士",s:"特處士",e:"火",img:"art/px-te.webp",fr:"te",head:[58,4],cy:"九牛一毛",mean:"比喻極大數量中微不足道的一小部分。",
  foe:{shMax:4,weak:[["水",0],["土",0]],title:"雙叉嶺的野牛精",line:"在下特處士，清修多年……今天就拿你們當點心。",die:"我的清修……全毀了……",sp:{name:"火牛衝陣",kind:"all",dmg:.5,line:"你們的力氣，不過九牛一毛！"},
   lore:[{q:"妖怪們離開後，是誰變成老人救出唐僧、替他指路？",a:["太白金星","觀音菩薩","如來佛祖","玉皇大帝"]},{q:"在雙叉嶺打退猛虎、護送唐僧的獵戶是誰？",a:["劉伯欽","寇員外","陳光蕊","法明長老"]},{q:"特處士的真身是什麼動物？",a:["野牛","老虎","熊","狼"]}]},
  ally:{atk:44,skill:"火牛衝陣",type:"輔助型",ai:"sup",role:"輔助型：替主角加攻擊，也照常出手，火屬性",line:"區區小事，九牛一毛。"}},
 liuzei:{n:"六賊",s:"六賊",e:"水",img:"art/px-liuzei.webp",fr:"liuzei",head:[45,10],cy:"六神無主",mean:"形容驚慌失措，拿不定主意。",
  foe:{shMax:4,weak:[["土",0],["金",0]],title:"兩界山的強盜",line:"眼看喜、耳聽怒、鼻嗅愛、舌嘗思、意見欲、身本憂——六賊到！",die:"六個打不過一個……",sp:{name:"六賊亂心",kind:"morale",mult:1.2,line:"讓你們六神無主！"},
   lore:[{q:"悟空被壓在哪座山下五百年？",a:["五行山","花果山","火焰山","平頂山"]},{q:"「眼看喜」「耳聽怒」等六賊的名字，代表人的什麼？",a:["六種感官與慾念","六個國家","六種兵器","六個季節"]},{q:"悟空打死六賊後，觀音給唐僧什麼來約束悟空？",a:["緊箍兒","芭蕉扇","紫金鈴","人參果"]}]},
  ally:{atk:46,skill:"六賊亂心",type:"擾亂型",ai:"dis",daze:"六神無主！",role:"擾亂型：打中後可能讓妖怪停一回合",line:"六賊齊出！"}},
 /* ---------- 第二卷（第 10～18 難） ---------- */
 bai:{n:"白衣秀士",s:"白衣秀士",e:"金",img:"art/px-bai.webp",fr:"bai",head:[45,4],cy:"畫蛇添足",mean:"比喻多此一舉，反而弄巧成拙。",
  foe:{shMax:3,weak:[["火",0],["水",0]],title:"黑風山的白花蛇精",line:"在下白衣秀士，特來赴熊兄的佛衣會……順便嚐嚐唐僧肉。",die:"早知道……就不該多來這一趟……",sp:{name:"白蛇吐霧",kind:"all",dmg:.45,line:"畫蛇添足？我這一口毒霧可不多餘！"},
   lore:[]},
  ally:{atk:46,skill:"白蛇吐霧",type:"擾亂型",ai:"dis",daze:"被纏住了！",role:"擾亂型：打中後可能把妖怪纏住一回合",line:"纏住牠！"}},
 heixiong:{n:"黑熊精",s:"黑熊精",e:"水",img:"art/px-heixiong.webp",fr:"heixiong",head:[45,4],cy:"趁火打劫",mean:"趁別人失火混亂時去搶劫，比喻趁別人危急時從中取利。",
  foe:{shMax:4,weak:[["土",0],["木",0]],title:"黑風山的黑熊精",line:"那袈裟可是寶貝！老熊我趁火打劫，有什麼不對？",die:"袈裟……還給你們就是了……",sp:{name:"黑風烈火",kind:"all",dmg:.55,line:"火越大，越好下手！"},
   lore:[]},
  ally:{atk:46,skill:"黑纓長槍",type:"破盾型",ai:"brk",role:"破盾型：每次攻擊都削 1 格盾",line:"黑纓槍，破！"}},
 hu:{n:"虎先鋒",s:"虎先鋒",e:"火",img:"art/px-hu.webp",fr:"hu",head:[45,4],cy:"金蟬脫殼",mean:"比喻用計脫身，讓對方不能及時發覺。",
  foe:{shMax:3,weak:[["水",0],["土",0]],title:"黃風洞的先鋒",line:"大王要拿唐僧下酒，先鋒我先來開路！",die:"這張虎皮……又要脫下來了……",sp:{name:"脫殼猛撲",kind:"one",mult:1.9,line:"金蟬脫殼，看你往哪躲！"},
   lore:[]},
  ally:{atk:52,skill:"雙刀猛撲",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"先鋒開路！"}},
 huangfeng:{n:"黃風怪",s:"黃風怪",e:"木",img:"art/px-huangfeng.webp",fr:"huangfeng",head:[45,4],cy:"飛沙走石",mean:"沙土飛揚，石頭滾動，形容風勢非常猛烈。",
  foe:{shMax:4,weak:[["金",0],["火",0]],title:"黃風嶺的黃毛貂鼠",line:"吹你一口三昧神風，叫你們飛沙走石、睜不開眼！",die:"飛龍寶杖……我的風停了……",sp:{name:"三昧神風",kind:"morale",mult:1.4,line:"飛沙走石，看你們還站得住！"},
   lore:[]},
  ally:{atk:46,skill:"三昧神風",type:"輔助型",ai:"sup",role:"輔助型：替主角加攻擊，也照常出手",line:"風來！"}},
 /* ---------- 第三卷（第 19～27 難） ---------- */
 baigu:{n:"白骨精",s:"白骨精",e:"金",img:"art/px-baigu.webp",fr:"baigu",head:[45,4],cy:"屍魔三戲",mean:"",
  foe:{shMax:3,weak:[["火",0],["土",0]],title:"白虎嶺的屍魔",line:"變個村姑、變個老婦、再變個老翁……唐僧肉，我吃定了！",die:"三次……都被那猴子看穿了……",sp:{name:"屍魔三變",kind:"one",mult:2,line:"真真假假，你分得出來嗎？"},
   lore:[]},
  ally:{atk:46,skill:"白骨杖",type:"擾亂型",ai:"dis",daze:"被迷惑了！",role:"擾亂型：打中後可能讓妖怪迷惑一回合",line:"看清楚，哪個才是我？"}},
 huangpao:{n:"黃袍怪",s:"黃袍怪",e:"木",img:"art/px-huangpao.webp",fr:"huangpao",head:[45,4],cy:"奎木狼",mean:"",
  foe:{shMax:4,weak:[["金",0],["水",0]],title:"碗子山波月洞的奎木狼",line:"寶象國的駙馬就是我！唐僧，你來得正好。",die:"我本是天上的奎木狼……該回去了……",sp:{name:"奎星落",kind:"all",dmg:.55,line:"天上的星宿，砸下來吧！"},
   lore:[]},
  ally:{atk:52,skill:"鋼刀斬",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"星宿下凡，斬！"}},
 yinjiao:{n:"銀角大王",s:"銀角",e:"火",img:"art/px-yinjiao.webp",fr:"yinjiao",head:[45,4],cy:"叫名收妖",mean:"",
  foe:{shMax:4,weak:[["水",0],["木",0]],title:"平頂山蓮花洞的二大王",line:"我叫你一聲，你敢答應嗎？",die:"我的葫蘆……怎麼把我自己收了……",sp:{name:"移山壓頂",kind:"all",dmg:.5,line:"須彌山、峨眉山、泰山，通通壓下來！"},
   lore:[]},
  ally:{atk:46,skill:"紫金紅葫蘆",type:"輔助型",ai:"sup",role:"輔助型：替主角加攻擊，也照常出手",line:"葫蘆，收！"}},
 qingshi:{n:"青毛獅子怪",s:"青毛獅子",e:"土",img:"art/px-qingshi.webp",fr:"qingshi",head:[45,4],cy:"推井奪位",mean:"",
  foe:{shMax:4,weak:[["木",0],["金",0]],title:"冒充烏雞國王的獅子精",line:"三年前我把國王推下井，現在這王位是我的！",die:"文殊菩薩……來牽我回去了……",sp:{name:"推井奪位",kind:"one",mult:1.9,line:"下井去吧！"},
   lore:[]},
  ally:{atk:46,skill:"獅吼震",type:"破盾型",ai:"brk",role:"破盾型：每次攻擊都削 1 格盾",line:"吼——！"}},
 /* ---------- 第四卷（第 28～38 難） ---------- */
 honghai:{n:"紅孩兒",s:"紅孩兒",e:"火",img:"art/px-honghai.webp",fr:"honghai",head:[45,4],cy:"三昧真火",mean:"",
  foe:{shMax:3,weak:[["水",0],["土",0]],title:"號山火雲洞的聖嬰大王",line:"我爹是牛魔王！唐僧肉，本大王要定了！",die:"菩薩……我、我不敢了……",sp:{name:"三昧真火",kind:"all",dmg:.55,line:"嘗嘗本大王的三昧真火！"},
   lore:[]},
  ally:{atk:54,skill:"火尖槍",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"火尖槍，刺！"}},
 tuolong:{n:"鼉龍",s:"鼉龍",e:"水",img:"art/px-tuolong.webp",fr:"tuolong",head:[45,4],cy:"黑河沉沒",mean:"",
  foe:{shMax:4,weak:[["土",0],["木",0]],title:"黑水河衡陽峪的妖龍",line:"我舅舅是西海龍王！抓個和尚蒸來吃，誰敢管我？",die:"表哥……別、別綁那麼緊……",sp:{name:"竹節鋼鞭",kind:"one",mult:1.9,line:"一鞭抽你下河底！"},
   lore:[]},
  ally:{atk:46,skill:"黑水翻浪",type:"破盾型",ai:"brk",role:"破盾型：每次攻擊都削 1 格盾",line:"浪來！"}},
 huli:{n:"虎力大仙",s:"虎力大仙",e:"金",img:"art/px-huli.webp",fr:"huli",head:[45,4],cy:"車遲鬥法",mean:"",
  foe:{shMax:4,weak:[["火",0],["水",0]],title:"車遲國的國師",line:"比求雨？我的令牌一響，風雲雷雨就來！",die:"頭……我的頭怎麼接不回去了……",sp:{name:"呼風喚雨",kind:"morale",mult:1.4,line:"一聲令牌，風雨齊來！"},
   lore:[]},
  ally:{atk:46,skill:"五雷令牌",type:"擾亂型",ai:"dis",daze:"被雷聲嚇呆了！",role:"擾亂型：打中後可能讓妖怪迷惑一回合",line:"五雷，聽令！"}},
 linggan:{n:"靈感大王",s:"靈感大王",e:"木",img:"art/px-linggan.webp",fr:"linggan",head:[45,4],cy:"魚籃現身",mean:"",
  foe:{shMax:4,weak:[["金",0],["火",0]],title:"通天河的金魚精",line:"今年的童男童女，怎麼一個毛臉、一個長嘴？",die:"菩薩的竹籃……我又被裝回去了……",sp:{name:"冰封通天河",kind:"all",dmg:.5,line:"八百里河面，給我凍起來！"},
   lore:[]},
  ally:{atk:46,skill:"九瓣銅鎚",type:"輔助型",ai:"sup",role:"輔助型：替主角加攻擊，也照常出手",line:"蓮花開，鎚落！"}},
 /* ---------- 第五卷（第 39～49 難） ---------- */
 dujiao:{n:"獨角兕大王",s:"獨角兕",e:"土",img:"art/px-dujiao.webp",fr:"dujiao",head:[45,4],cy:"金剛琢",mean:"",
  foe:{shMax:4,weak:[["木",0],["火",0]],title:"金兜山金兜洞的青牛精",line:"我這金剛琢，什麼兵器都套得走！",die:"老君的扇子……我、我回去拉車了……",sp:{name:"金剛琢",kind:"morale",mult:1.4,line:"套！通通給我套走！"},
   lore:[]},
  ally:{atk:46,skill:"金剛琢",type:"破盾型",ai:"brk",role:"破盾型：每次攻擊都削 1 格盾",line:"套！"}},
 xiezi:{n:"蠍子精",s:"蠍子精",e:"木",img:"art/px-xiezi.webp",fr:"xiezi",head:[45,4],cy:"琵琶洞",mean:"",
  foe:{shMax:3,weak:[["金",0],["火",0]],title:"毒敵山琵琶洞的蠍子精",line:"唐御弟，留在我琵琶洞，不比去西天快活？",die:"雞、雞叫……我最怕的就是……",sp:{name:"倒馬毒樁",kind:"one",mult:2,line:"嘗嘗我的倒馬毒樁！"},
   lore:[]},
  ally:{atk:46,skill:"倒馬毒樁",type:"擾亂型",ai:"dis",daze:"被毒樁麻痺了！",role:"擾亂型：打中後可能讓妖怪迷惑一回合",line:"扎！"}},
 liuer:{n:"六耳獼猴",s:"六耳獼猴",e:"金",img:"art/px-liuer.webp",fr:"liuer",head:[45,4],cy:"真假美猴王",mean:"",
  foe:{shMax:4,weak:[["火",0],["水",0]],title:"冒充大聖的六耳獼猴",line:"我才是齊天大聖孫悟空！",die:"如來……竟然看穿了我……",sp:{name:"真假難辨",kind:"all",dmg:.55,line:"兩根金箍棒，你分得清嗎？"},
   lore:[]},
  ally:{atk:54,skill:"六耳鐵棒",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"誰才是真的？"}},
 niumo:{n:"牛魔王",s:"牛魔王",e:"火",img:"art/px-niumo.webp",fr:"niumo",head:[45,4],cy:"火焰山",mean:"",
  foe:{shMax:4,weak:[["水",0],["土",0]],title:"積雷山摩雲洞的大力王",line:"潑猴！騙我夫人、害我孩兒，今天跟你沒完！",die:"縛妖索穿了鼻……罷了，扇子給你……",sp:{name:"大力牛魔",kind:"all",dmg:.6,line:"看我現出原形——撞死你們！"},
   lore:[]},
  ally:{atk:48,skill:"混鐵棍",type:"輔助型",ai:"sup",role:"輔助型：替主角加攻擊，也照常出手",line:"牛魔王在此！"}},
 /* ---------- 第六卷（第 50～60 難） ---------- */
 jiutou:{n:"九頭蟲",s:"九頭蟲",e:"水",img:"art/px-jiutou.webp",fr:"jiutou",head:[45,4],cy:"九頭駙馬",mean:"",
  foe:{shMax:4,weak:[["土",0],["火",0]],title:"碧波潭的九頭駙馬",line:"佛寶舍利是我偷的，又怎樣？",die:"哮天犬……咬掉了我一顆頭……",sp:{name:"九頭齊咬",kind:"all",dmg:.55,line:"九顆頭，一起咬下去！"},
   lore:[]},
  ally:{atk:54,skill:"月牙鏟",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"九頭齊上！"}},
 huangmei:{n:"黃眉大王",s:"黃眉",e:"金",img:"art/px-huangmei.webp",fr:"huangmei",head:[45,4],cy:"小雷音寺",mean:"",
  foe:{shMax:4,weak:[["火",0],["木",0]],title:"小雷音寺的假佛祖",line:"我就是佛，佛就是我！還不快拜！",die:"彌勒……主人……我錯了……",sp:{name:"人種袋",kind:"morale",mult:1.4,line:"人種袋，通通給我收進來！"},
   lore:[]},
  ally:{atk:46,skill:"狼牙短棒",type:"輔助型",ai:"sup",role:"輔助型：替主角加攻擊，也照常出手",line:"金鐃一響！"}},
 saitaisui:{n:"賽太歲",s:"賽太歲",e:"火",img:"art/px-saitaisui.webp",fr:"saitaisui",head:[45,4],cy:"紫金鈴",mean:"",
  foe:{shMax:4,weak:[["水",0],["土",0]],title:"麒麟山獬豸洞的賽太歲",line:"我這紫金鈴一搖，火、煙、黃沙一起來！",die:"觀音……把我騎回去了……",sp:{name:"紫金鈴",kind:"all",dmg:.6,line:"一鈴火、二鈴煙、三鈴沙！"},
   lore:[]},
  ally:{atk:46,skill:"宣花斧",type:"破盾型",ai:"brk",role:"破盾型：每次攻擊都削 1 格盾",line:"鈴響！"}},
 baiyan:{n:"百眼魔君",s:"百眼魔君",e:"木",img:"art/px-baiyan.webp",fr:"baiyan",head:[45,4],cy:"千眼金光",mean:"",
  foe:{shMax:3,weak:[["金",0],["火",0]],title:"黃花觀的蜈蚣精",line:"喝了我的毒茶，還想走？",die:"毘藍婆……那根繡花針……",sp:{name:"千眼金光",kind:"one",mult:2,line:"千隻眼睛，一起放光！"},
   lore:[]},
  ally:{atk:46,skill:"千眼劍",type:"擾亂型",ai:"dis",daze:"被金光晃了眼！",role:"擾亂型：打中後可能讓妖怪迷惑一回合",line:"睜眼！"}},
 /* ---------- 第七卷（第 61～69 難） ---------- */
 baixiang:{n:"黃牙白象",s:"白象",e:"土",img:"art/px-baixiang.webp",fr:"baixiang",head:[45,4],cy:"象鼻捲人",mean:"",
  foe:{shMax:4,weak:[["木",0],["金",0]],title:"獅駝嶺的二大王",line:"我這鼻子一捲，管你是銅頭鐵臂！",die:"普賢菩薩……主人來了……",sp:{name:"象鼻捲人",kind:"one",mult:2,line:"鼻子一捲，看你往哪跑！"},
   lore:[]},
  ally:{atk:46,skill:"象牙衝",type:"破盾型",ai:"brk",role:"破盾型：每次攻擊都削 1 格盾",line:"象牙，衝！"}},
 dapeng:{n:"大鵬金翅鵰",s:"大鵬",e:"金",img:"art/px-dapeng.webp",fr:"dapeng",head:[45,4],cy:"扶搖萬里",mean:"",
  foe:{shMax:4,weak:[["火",0],["水",0]],title:"獅駝城的三大王",line:"我一翅九萬里，你筋斗雲也追不上！",die:"佛祖的金光……我飛不走了……",sp:{name:"陰陽二氣瓶",kind:"all",dmg:.6,line:"裝進瓶裡，一時三刻化成膿水！"},
   lore:[]},
  ally:{atk:56,skill:"方天戟",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"鵬程萬里！"}},
 bailu:{n:"白鹿國丈",s:"白鹿",e:"木",img:"art/px-bailu.webp",fr:"bailu",head:[45,4],cy:"比丘國丈",mean:"",
  foe:{shMax:4,weak:[["金",0],["火",0]],title:"比丘國的假國丈",line:"國丈說話，滿朝文武誰敢不從？",die:"壽星老兒……怎麼是你……",sp:{name:"蟠龍拐杖",kind:"morale",mult:1.4,line:"一杖打下去，叫你們心慌意亂！"},
   lore:[]},
  ally:{atk:46,skill:"蟠龍拐",type:"輔助型",ai:"sup",role:"輔助型：替主角加攻擊，也照常出手",line:"延年益壽！"}},
 laoshu:{n:"地湧夫人",s:"老鼠精",e:"水",img:"art/px-laoshu.webp",fr:"laoshu",head:[45,4],cy:"無底洞",mean:"",
  foe:{shMax:3,weak:[["土",0],["木",0]],title:"無底洞的金鼻白毛老鼠精",line:"進了我的無底洞，就別想出去！",die:"義父……哪吒哥哥……饒命……",sp:{name:"分身遁地",kind:"all",dmg:.55,line:"往地下一鑽，看你們打得到誰！"},
   lore:[]},
  ally:{atk:46,skill:"雙股劍",type:"擾亂型",ai:"dis",daze:"被鑽地偷襲嚇到了！",role:"擾亂型：打中後可能讓妖怪迷惑一回合",line:"鑽！"}},
 /* ---------- 第八卷（第 70～81 難） ---------- */
 baozi:{n:"南山大王",s:"南山大王",e:"土",img:"art/px-baozi.webp",fr:"baozi",head:[45,4],cy:"分瓣梅花",mean:"",
  foe:{shMax:3,weak:[["木",0],["水",0]],title:"隱霧山的豹子精",line:"我這分瓣梅花計，管叫你們分不清東西南北！",die:"一耙……就這麼……",sp:{name:"分瓣梅花計",kind:"morale",mult:1.4,line:"東、南、西，三路一起上！"},
   lore:[]},
  ally:{atk:46,skill:"梅花鐵杵",type:"擾亂型",ai:"dis",daze:"被霧遮住了眼！",role:"擾亂型：打中後可能讓妖怪迷惑一回合",line:"起霧！"}},
 jiuling:{n:"九靈元聖",s:"九靈元聖",e:"火",img:"art/px-jiuling.webp",fr:"jiuling",head:[45,4],cy:"九頭獅吼",mean:"",
  foe:{shMax:4,weak:[["水",0],["土",0]],title:"竹節山的九頭獅子",line:"敢傷我的孫兒，九張嘴一起討回來！",die:"天尊……我這就回去……",sp:{name:"九頭銜人",kind:"all",dmg:.6,line:"九張嘴，一口一個！"},
   lore:[]},
  ally:{atk:56,skill:"九頭獅吼",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"吼——九聲齊發！"}},
 xiniu:{n:"辟寒大王",s:"辟寒大王",e:"水",img:"art/px-xiniu.webp",fr:"xiniu",head:[45,4],cy:"犀角辟寒",mean:"",
  foe:{shMax:4,weak:[["土",0],["金",0]],title:"玄英洞的犀牛精",line:"元宵的燈油香得很，連和尚一起收下！",die:"四木禽星……逃不掉了……",sp:{name:"三犀齊衝",kind:"one",mult:2,line:"辟寒、辟暑、辟塵，一起衝！"},
   lore:[]},
  ally:{atk:46,skill:"犀角衝",type:"破盾型",ai:"brk",role:"破盾型：每次攻擊都削 1 格盾",line:"犀角，破！"}},
 yutu:{n:"玉兔精",s:"玉兔",e:"金",img:"art/px-yutu.webp",fr:"yutu",head:[45,4],cy:"月宮搗藥",mean:"",
  foe:{shMax:3,weak:[["火",0],["木",0]],title:"天竺國的假公主",line:"繡球都打中了，這門親事你跑不掉！",die:"星君……我只是想下來玩玩……",sp:{name:"搗藥杵",kind:"all",dmg:.55,line:"一杵一杵，搗成藥泥！"},
   lore:[]},
  ally:{atk:46,skill:"搗藥杵",type:"輔助型",ai:"sup",role:"輔助型：替主角加攻擊，也照常出手",line:"搗藥囉！"}}};
const MINI={
 wolf:{n:"狼兵",s:"狼兵",e:"木",img:"art/px-wolf.webp",fr:"wolf",head:[45,4],shMax:1,weak:[["金",1]],role:"突擊兵",ai:"raid",tip:"會打斷你的蓄力"},
 pangolin:{n:"穿山甲盾兵",s:"盾兵",e:"土",img:"art/px-pangolin.webp",fr:"pangolin",head:[70,22],shMax:2,weak:[["木",1]],role:"盾兵",ai:"shield",tip:"會替魔王補妖氣盾"},
 fox:{n:"狐狸醫妖",s:"醫妖",e:"火",img:"art/px-fox.webp",fr:"fox",head:[45,4],shMax:1,weak:[["水",1]],role:"醫妖",ai:"heal",tip:"會替魔王補血"},
 diao:{n:"貂鼠兵",s:"貂鼠兵",e:"土",img:"art/px-diao.webp",fr:"diao",head:[45,4],shMax:1,weak:[["木",1]],role:"突擊兵",ai:"raid",tip:"會打斷你的蓄力"},
 gui:{n:"石龜盾兵",s:"龜盾兵",e:"水",img:"art/px-gui.webp",fr:"gui",head:[45,4],shMax:2,weak:[["土",1]],role:"盾兵",ai:"shield",tip:"會替魔王補妖氣盾"},
 mao:{n:"山貓醫妖",s:"貓醫妖",e:"木",img:"art/px-mao.webp",fr:"mao",head:[45,4],shMax:1,weak:[["金",1]],role:"醫妖",ai:"heal",tip:"會替魔王補血"},
 kulou:{n:"骷髏兵",s:"骷髏兵",e:"金",img:"art/px-kulou.webp",fr:"kulou",head:[45,4],shMax:1,weak:[["火",1]],role:"突擊兵",ai:"raid",tip:"會打斷你的蓄力"},
 chanchu:{n:"石蟾盾兵",s:"蟾盾兵",e:"水",img:"art/px-chanchu.webp",fr:"chanchu",head:[45,4],shMax:2,weak:[["土",1]],role:"盾兵",ai:"shield",tip:"會替魔王補妖氣盾"},
 lujiao:{n:"鹿角醫妖",s:"鹿醫妖",e:"木",img:"art/px-lujiao.webp",fr:"lujiao",head:[45,4],shMax:1,weak:[["金",1]],role:"醫妖",ai:"heal",tip:"會替魔王補血"},
 huoyun:{n:"火雲小妖",s:"火雲妖",e:"火",img:"art/px-huoyun.webp",fr:"huoyun",head:[45,4],shMax:1,weak:[["水",1]],role:"突擊兵",ai:"raid",tip:"會打斷你的蓄力"},
 xiejiang:{n:"鐵甲蟹將",s:"蟹將",e:"水",img:"art/px-xiejiang.webp",fr:"xiejiang",head:[45,4],shMax:2,weak:[["土",1]],role:"盾兵",ai:"shield",tip:"會替魔王補妖氣盾"},
 liyu:{n:"鯉魚醫妖",s:"鯉醫妖",e:"木",img:"art/px-liyu.webp",fr:"liyu",head:[45,4],shMax:1,weak:[["金",1]],role:"醫妖",ai:"heal",tip:"會替魔王補血"},
 niutou:{n:"牛頭鬼卒",s:"牛頭卒",e:"土",img:"art/px-niutou.webp",fr:"niutou",head:[45,4],shMax:1,weak:[["木",1]],role:"突擊兵",ai:"raid",tip:"會打斷你的蓄力"},
 xieji:{n:"蠍甲盾兵",s:"蠍盾兵",e:"金",img:"art/px-xieji.webp",fr:"xieji",head:[45,4],shMax:2,weak:[["火",1]],role:"盾兵",ai:"shield",tip:"會替魔王補妖氣盾"},
 yuhu:{n:"玉面醫狐",s:"醫狐",e:"木",img:"art/px-yuhu.webp",fr:"yuhu",head:[45,4],shMax:1,weak:[["金",1]],role:"醫妖",ai:"heal",tip:"會替魔王補血"},
 jiaobing:{n:"蛟龍兵",s:"蛟兵",e:"水",img:"art/px-jiaobing.webp",fr:"jiaobing",head:[45,4],shMax:1,weak:[["土",1]],role:"突擊兵",ai:"raid",tip:"會打斷你的蓄力"},
 naoseng:{n:"金鐃盾僧",s:"鐃僧",e:"金",img:"art/px-naoseng.webp",fr:"naoseng",head:[45,4],shMax:2,weak:[["火",1]],role:"盾兵",ai:"shield",tip:"會替魔王補妖氣盾"},
 zhuyi:{n:"蜘蛛醫女",s:"蛛醫女",e:"木",img:"art/px-zhuyi.webp",fr:"zhuyi",head:[45,4],shMax:1,weak:[["金",1]],role:"醫妖",ai:"heal",tip:"會替魔王補血"},
 xiaozuan:{n:"小鑽風",s:"小鑽風",e:"木",img:"art/px-xiaozuan.webp",fr:"xiaozuan",head:[45,4],shMax:1,weak:[["金",1]],role:"突擊兵",ai:"raid",tip:"會打斷你的蓄力"},
 xiangdun:{n:"巨象盾兵",s:"象盾兵",e:"土",img:"art/px-xiangdun.webp",fr:"xiangdun",head:[45,4],shMax:2,weak:[["木",1]],role:"盾兵",ai:"shield",tip:"會替魔王補妖氣盾"},
 shuyi:{n:"無底洞鼠醫",s:"鼠醫",e:"水",img:"art/px-shuyi.webp",fr:"shuyi",head:[45,4],shMax:1,weak:[["土",1]],role:"醫妖",ai:"heal",tip:"會替魔王補血"},
 baobing:{n:"豹子小妖",s:"豹兵",e:"木",img:"art/px-baobing.webp",fr:"baobing",head:[45,4],shMax:1,weak:[["金",1]],role:"突擊兵",ai:"raid",tip:"會打斷你的蓄力"},
 xidun:{n:"犀牛盾兵",s:"犀盾兵",e:"水",img:"art/px-xidun.webp",fr:"xidun",head:[45,4],shMax:2,weak:[["土",1]],role:"盾兵",ai:"shield",tip:"會替魔王補妖氣盾"},
 tuyao:{n:"玉兔藥童",s:"兔藥童",e:"金",img:"art/px-tuyao.webp",fr:"tuyao",head:[45,4],shMax:1,weak:[["火",1]],role:"醫妖",ai:"heal",tip:"會替魔王補血"}};

/* ---------- 搭檔魔王（2026-12-03 使用者：金角、鐵扇公主、鹿力羊力大仙、辟暑辟塵加進原本那一關，和魔王一起打；partner 可以是陣列）----------
   不放進 BOSS：不進圖鑑、不能收服、不算收服數。血量＝魔王的 PARTNER_HP、攻擊＝PARTNER_ATK；
   和卷末試煉的第二隻魔王一樣有妖氣盾與大招，和主魔王錯開一回合蓄力。 */
const PARTNER_HP=.35,PARTNER_ATK=.55; /* 自動對戰調過：答對 60% 時平頂山勝率 35%（和改前相同）、火焰山 44%（改前 51%） */
const PARTNER={
 jinjiao:{n:"金角大王",s:"金角",e:"金",img:"art/px-jinjiao.webp",fr:"jinjiao",head:[45,4],
  shMax:3,weak:[["火",0],["水",0]],title:"平頂山蓮花洞的大大王",line:"兄弟，葫蘆收和尚，我用幌金繩捆猴子！",die:"老君爺爺……我們只是偷跑下凡……",
  sp:{name:"幌金繩",kind:"one",mult:1.8,line:"幌金繩一捆，看你往哪裡跑！"},lore:[]},
 tieshan:{n:"鐵扇公主",s:"鐵扇",e:"木",img:"art/px-tieshan.webp",fr:"tieshan",head:[45,4],
  shMax:3,weak:[["金",0],["火",0]],title:"翠雲山芭蕉洞的羅剎女",line:"還我孩兒來！這一扇子搧你到八萬四千里外！",die:"罷了……扇子借你，快把火滅了吧……",
  sp:{name:"芭蕉扇",kind:"all",dmg:.45,line:"一扇子搧你到八萬四千里外！"},lore:[]},
 luli:{n:"鹿力大仙",s:"鹿力",e:"水",img:"art/px-luli.webp",fr:"luli",head:[45,4],
  shMax:3,weak:[["土",0],["金",0]],title:"車遲國的二國師",line:"隔板猜物我最拿手，這回猜你們輸！",die:"原來……我只是一隻白毛角鹿……",
  sp:{name:"拂塵掃雲",kind:"one",mult:1.6,line:"拂塵一掃，雲開霧散，看你站不站得穩！"},lore:[]},
 yangli:{n:"羊力大仙",s:"羊力",e:"火",img:"art/px-yangli.webp",fr:"yangli",head:[45,4],
  shMax:3,weak:[["水",0],["土",0]],title:"車遲國的三國師",line:"油鍋燒滾了，誰敢下來洗個澡？",die:"油鍋怎麼變燙了……我的冷龍被收走了……",
  sp:{name:"滾油鍋",kind:"all",dmg:.35,line:"滾油一潑，燙得你們跳起來！"},lore:[]},
 bishu:{n:"辟暑大王",s:"辟暑",e:"火",img:"art/px-bishu.webp",fr:"bishu",head:[45,4],
  shMax:3,weak:[["水",0],["土",0]],title:"玄英洞的二大王",line:"大熱天也不怕，燈油我們三兄弟包了！",die:"井木犴……別追了……",
  sp:{name:"暑氣蒸騰",kind:"all",dmg:.35,line:"熱浪一起，看你們熱不熱！"},lore:[]},
 bichen:{n:"辟塵大王",s:"辟塵",e:"土",img:"art/px-bichen.webp",fr:"bichen",head:[45,4],
  shMax:3,weak:[["木",0],["金",0]],title:"玄英洞的三大王",line:"塵土飛揚，讓你們連路都看不見！",die:"逃到西洋大海……還是被抓到了……",
  sp:{name:"飛塵迷眼",kind:"one",mult:1.6,line:"一棒捲起漫天沙塵！"},lore:[]}
};
/* ---------- 中頭目（2026-12-05 預覽：第一卷先做；每關撤一隻突擊兵，換一位中頭目和魔王同場）----------
   做法沿用搭檔魔王：不能收服、不進圖鑑；血量＝魔王的 CHIEF_HP、攻擊＝CHIEF_ATK、妖氣盾 2 格（比小妖厚、比魔王薄）。
   from：沿用現有魔王的圖與五行；招式只用兩種：蓄力重擊（sp，2 格盾打破就打斷）或護主（guard：替魔王擋下一次單體攻擊，之後只普攻）。 */
const CHIEF_HP=.3,CHIEF_ATK=.5,CHIEF_SH=2;
/* hp：該關中頭目血量（沒寫＝CHIEF_HP），2026-12-05 依自動對戰逐關調到和改前勝率相近 */
/* 2026-12-09 使用者：豹哨長頭太大 → 兜洞牛頭將、花皮豹哨長不再借小妖 Q 版圖放大，改用新畫的 px／wind／atk／fol-niujiang、-baoshao（五行與弱點照舊） */
const CHIEF={
 /* 第一卷 */
 xiong:{say:"寅將軍，捉到和尚記得分我一條腿！",from:"xiong",title:"雙叉嶺的熊山君",sp:{name:"熊掌拍擊",kind:"one",mult:1.6,line:"一掌拍下去，看你站不站得起來！"}},
 te:{say:"熊兄莫急，在下先替你擋住這幾個徒弟。",from:"te",title:"雙叉嶺的特處士",guard:1},
 yin:{say:"上回輸得窩囊，寅將軍這回來討公道！",from:"yin",title:"雙叉嶺的寅將軍",sp:{name:"猛虎撲擊",kind:"one",mult:1.6,line:"虎視眈眈，就等這一撲！"}},
 banlan:{say:"吼嗚——（一隻斑斕猛虎從草叢裡竄出來，攔住去路）",hp:.25,hs:.72, /* 第四關倍率維持 1（跨過 1 攻擊力會跳一階），改用較低血量調難度；四腳獸身體寬，站姿高度縮小 */n:"斑斕猛虎",s:"猛虎",e:"木",img:"art/px-banlan.webp",fr:"banlan",weak:[["金",0],["火",0]],
  title:"兩界山的斑斕猛虎",line:"吼——！",die:"嗚……（原著裡，牠的皮成了悟空的虎皮裙）",sp:{name:"猛虎下山",kind:"one",mult:1.6,line:"吼——！猛虎下山！"}},
 /* 第二卷 */
 lingxu:{say:"貧道凌虛子，佛衣會也算我一份。",n:"凌虛子",s:"凌虛子",e:"木",fr:"lingxu",weak:[["金",0],["火",0]],title:"黑風山的蒼狼道士",line:"熊兄的佛衣會，貧道也來湊個熱鬧。",die:"貧道……現出原形了……",sp:{name:"蒼狼撲咬",kind:"one",mult:1.6,line:"道袍底下，可是一張狼嘴！"}},
 bai:{say:"熊兄，佛衣會辦不成，小弟也要替你出這口氣！",from:"bai",title:"黑風山的白衣秀士",reshield:"替熊兄補盾！"},
 hukui:{say:"（虎先鋒脫下的虎皮，竟然自己站了起來，擋在牠身前……）",hp:.24,n:"剝皮虎傀",s:"虎傀",e:"土",fr:"hukui",weak:[["木",0],["火",0]],title:"虎先鋒脫下的虎皮",line:"（空蕩蕩的虎皮，竟然自己站了起來……）",die:"（虎皮軟軟地垂了下來）",guard:1},
 hu:{say:"大王放心，這回先鋒我寸步不讓！",hp:.18,from:"hu",title:"黃風洞的虎先鋒",sp:{name:"虎爪撕擊",kind:"one",mult:1.6,line:"這一爪，撕你個皮開肉綻！"}},
 /* 第三卷 */
 shimo:{say:"長老，老身的女兒去送飯，怎麼還沒回來？",n:"屍魔化身",s:"化身",e:"金",fr:"shimo",weak:[["火",0],["木",0]],title:"白骨精變成的白髮老婦",line:"長老，可曾見到我的女兒？",die:"（老婦化成一陣陰風散了）",guard:1},
 boyue:{say:"駙馬爺在此，巡山的小的先來會會你們！",n:"波月洞頭目",s:"頭目",e:"木",fr:"boyue",weak:[["金",0],["土",0]],title:"黃袍怪手下的巡山頭目",line:"大王有令，誰都不准靠近波月洞！",die:"大王……小的守不住了……",guard:1,late:2},
 shiwei:{say:"陛下有旨：把這群妖言惑眾的和尚拿下！",hp:.33,n:"假王侍衛",s:"侍衛",e:"金",fr:"shiwei",weak:[["火",0],["水",0]],title:"假國王身邊的侍衛",line:"陛下有旨：拿下這群和尚！",die:"陛下……您怎麼長出鬃毛了……",guard:1},
 /* 第四卷 */
 jiruhuo:{say:"大王，五輛小車都推好了，就等您噴火！",n:"急如火",s:"急如火",e:"火",fr:"jiruhuo",weak:[["水",0],["土",0]],title:"紅孩兒的六健將之一",line:"小車推出來！火要來了！",die:"車……車翻了……",sp:{name:"推車猛撞",kind:"one",mult:1.6,line:"五輛火車，推——！"}},
 xunjiang:{say:"大王，河面我巡過了，沒人救得了他們！",n:"黑水河巡將",s:"巡將",e:"水",fr:"xunjiang",weak:[["土",0],["木",0]],title:"鼉龍手下的巡河將",line:"黑水河是我家大王的地盤，誰敢過河？",die:"浪……退了……",guard:1},
 guipo:{say:"大王莫慌，老身有一計：今夜凍住河面，等唐僧踏冰過河。",hp:.24,n:"斑衣鱖婆",s:"鱖婆",e:"水",fr:"guipo",weak:[["土",0],["木",0]],title:"靈感大王的軍師",line:"大王，老身有一計：今夜凍住河面……",die:"老身的妙計……算錯一步……",sp:{name:"冰封寒流",kind:"one",mult:1.6,line:"寒流一起，凍你個結結實實！"}},
 /* 第五卷 */
 niujiang:{say:"三件納錦背心是誘餌，你們還真穿上了！",hp:.34,e:"土",fr:"niujiang",weak:[["木",1]],n:"兜洞牛頭將",s:"牛頭將",title:"金兜洞的牛頭將",line:"大王的金剛琢在此，你們的兵器都留下吧！",die:"哞……撐不住了……",sp:{name:"牛角衝撞",kind:"one",mult:1.6,line:"低頭——衝！"}},
 xiewei:{say:"娘娘的好事，誰也別想來打擾！",n:"蠍尾護衛",s:"蠍衛",e:"土",fr:"xiewei",weak:[["木",0],["金",0]],title:"琵琶洞的護衛",line:"誰敢打擾娘娘，先嚐嚐我的毒尾！",die:"毒尾……斷了……",sp:{name:"毒尾刺",kind:"one",mult:1.6,low:1,line:"專挑最弱的下手！"}},
 jiasha:{say:"我才是沙和尚！你們那邊的才是假的！",hp:.24,n:"假沙僧",s:"假沙僧",e:"土",fr:"jiasha",weak:[["木",0],["水",0]],title:"六耳獼猴手下猴精變的",line:"我才是真沙僧，你們是假的！",die:"吱！尾巴露出來了……",guard:1},
 /* 第六卷 */
 benbo:{say:"灞波兒奔被抓了，奔波兒灞可沒那麼好抓！",n:"奔波兒灞",s:"奔波兒灞",e:"水",fr:"benbo",weak:[["土",0],["火",0]],title:"萬聖龍王手下的鯰魚精",line:"舍利子是我們偷的又怎樣？",die:"灞波兒奔，快逃啊……",sp:{name:"奪寶突襲",kind:"one",mult:1.6,line:"看刀！搶了就跑！"}},
 jialuohan:{say:"佛爺講經，閒雜人等通通跪下聽！",hp:.34,n:"假羅漢",s:"假羅漢",e:"金",fr:"jialuohan",weak:[["火",0],["水",0]],title:"小雷音寺的假羅漢",line:"佛祖（假的）在上，還不跪下！",die:"光環……碎了……",guard:1},
 youlai:{say:"我家大王的戰書到——有來有去，送完就走！",hp:.2,n:"有來有去",s:"有來有去",e:"木",fr:"youlai",weak:[["金",0],["火",0]],title:"賽太歲手下下戰書的小妖",line:"我家大王的戰書到——！",die:"有來……沒有去了……",guard:1},
 zhizhu:{say:"師兄，這些和尚扯破了我們的絲，替姊妹們報仇！",hp:.2,n:"蜘蛛精大姊",s:"蛛大姊",e:"木",fr:"zhizhu",weak:[["金",0],["火",0]],title:"盤絲洞七姊妹的大姊",line:"師兄，這幾個和尚交給我們姊妹！",die:"絲……斷了……",sp:{name:"蛛網纏身",kind:"web",mult:1,line:"蛛絲一張，看你往哪裡跑！"}},
 /* 第七卷 */
 qingshi:{say:"二弟，咱們兄弟在獅駝嶺，還怕一隻猴子？",hp:.2,from:"qingshi",title:"獅駝洞的大大王",sp:{name:"獅吼撲擊",kind:"one",mult:1.6,line:"吼——！一口吞了你們！"}},
 baixiang:{say:"三弟，我用鼻子捲住那猴子，你只管吃唐僧！",hp:.45,from:"baixiang",title:"獅駝洞的二大王",sp:{name:"象鼻橫掃",kind:"one",mult:1.6,line:"長鼻一甩，掃你們下山！"}},
 baimian:{say:"陛下的藥引備好了，就差這位和尚的一顆心。",hp:.24,n:"白面狐狸",s:"狐狸",e:"火",fr:"baimian",weak:[["水",0],["土",0]],title:"國丈獻給國王的美后",line:"陛下的藥引，就是一千一百一十一個孩子的心……",die:"父親……救我……",guard:1},
 shujiang:{say:"夫人大喜之日，外人一律不准進洞！",hp:.12,n:"守洞鼠將",s:"鼠將",e:"水",fr:"shujiang",weak:[["土",0],["木",0]],title:"無底洞的守洞將",line:"無底洞三百多里深，你們找得到夫人嗎？",die:"吱……鑽不回洞了……",guard:1},
 /* 第八卷 */
 baoshao:{say:"大王的梅花計已經擺好，看你們往哪裡分！",hp:.15,e:"木",fr:"baoshao",weak:[["金",1]],n:"花皮豹哨長",s:"豹哨長",title:"隱霧山的哨長",line:"霧裡看不見？我可看得一清二楚！",die:"霧……散了……",sp:{name:"霧中撲擊",kind:"one",mult:1.6,line:"從霧裡撲出來——！"}},
 huangshi:{say:"祖翁，孫兒的釘鈀宴被他們砸了，替我出這口氣！",hp:.15,n:"黃獅精",s:"黃獅精",e:"金",fr:"huangshi",weak:[["火",0],["木",0]],title:"豹頭山虎口洞的黃獅精",line:"偷來的三件兵器，正好開個釘鈀宴！",die:"祖翁……孫兒不孝……",sp:{name:"四明鏟",kind:"one",mult:1.6,line:"四明鏟，鏟你個四腳朝天！"}},
 tuying:{say:"（月光凝成的兔影，悄悄擋在假公主身前）",hp:.2,n:"月宮兔影",s:"兔影",e:"水",fr:"tuying",weak:[["土",0],["火",0]],title:"玉兔精分出的月光影子",line:"（月光凝成的兔影，靜靜擋在公主前面）",die:"（兔影化成月光散了）",guard:1}
};
/* 中頭目開場白（2026-12-05）：say 接在該關開場劇情最後（魔王說完之後），配劇情頭像 */
const chiefSay=st=>{const c=st&&st.chief&&CHIEF[st.chief];if(!c||!c.say)return [];return [[c.n||(c.from&&BOSS[c.from].n)||"",c.say]]};
const stPre=st=>(st.pre||[]).concat(chiefSay(st));
const chiefOf=k=>{const c=CHIEF[k],b=c.from?BOSS[c.from]:null,m=c.fromMini?MINI[c.fromMini]:null;
  const base=b?{n:b.n,s:b.s,e:b.e,img:b.img,fr:b.fr,head:b.head,weak:b.foe.weak,line:b.foe.line,die:b.foe.die}:m?{e:m.e,img:m.img,fr:m.fr,head:m.head,weak:m.weak}:{img:`art/px-${c.fr}.webp`,head:[45,4]};
  return {...base,...c,shMax:CHIEF_SH,chief:true,noCharge:!c.sp,sp:c.sp||{name:c.guard?"護主":"補盾",kind:"one",mult:1,line:""},lore:[]}};
/* 開場說明（一行）：依招式自動產生 */
const chiefTip=(c,bn)=>c.guard?`會護主，替${bn}擋一擊${c.late?"，第 "+(c.late+1)+" 回合才出手":""}`:c.reshield?`會在${bn}剩半血時補 1 格盾`:c.sp.kind==="web"?`會蓄力「${c.sp.name}」定住一位隊友，破盾可打斷`:`會蓄力「${c.sp.name}」${c.sp.low?"打最弱的人":""}，破盾可打斷`;

/* ---------- 關卡（沒有妖怪的難併入前後關；vol＝第幾卷，沒寫就是第一卷） ---------- */
const STAGES=[
 {id:1,nan:[1,5],mult:.7,name:"出城逢虎",bg:"art/bg-shuangcha.webp",boss:"yin",chief:"xiong",mini:["pangolin","fox"], /* 2026-12-05 中頭目預覽：撤狼兵 */
  pre:[["","取經功成多年，八十一難裡的妖怪卻一隻隻回到人間作亂。"],["","師徒四人奉命重走取經路，要把八十一難的妖怪一一收服。"],["唐僧","第一難到第四難，說的是為師的身世：前世金蟬子不專心聽佛法，被貶下凡；還沒出生，父親陳光蕊就遭人謀害；剛滿月，就被放在木板上順江漂流；長大後才替父母報了仇。","frown"],["孫悟空","師父命真大！那第五難呢？"],["唐僧","第五難，出城逢虎。為師剛離開長安，就在雙叉嶺遇上虎精……","sweat"],["寅將軍","哈！又來一批和尚！雙叉嶺是我寅將軍的地盤！"]],
  post:[["孫悟空","寅將軍解決了！師父，下一難是什麼？"],["唐僧","第六難，折從落坑。那一夜為師跌進坑裡，兩個隨從……唉。","cry"]]},
 {id:2,nan:[6,6],mult:1.05,ease:.8, /* 2026-12-30 健檢：學生多在這關卡住，全部敵人血量與攻擊再 ×0.8 */ /* 2026-12-05 加中頭目後 1.2→1.05 */name:"折從落坑",bg:"art/bg-shuangcha.webp",boss:"xiong",chief:"te",mini:["pangolin","wolf"], /* 2026-12-05 中頭目預覽：撤狐狸醫妖（考驗已會替魔王補血） */
  pre:[["","原著第六難：唐僧摸黑趕路，連人帶馬跌進坑裡，兩個隨從被妖怪吃了。"],["熊山君","上回只吃到兩個隨從，這回把你們四個一起吞了！"]],
  post:[["沙悟淨","熊山君也解決了。師父，那時是誰救了您？"],["唐僧","是一位白髮老人，後來才知道是太白金星。","happy"]]},
 {id:3,nan:[7,7],mult:.86, /* 2026-12-05 加中頭目後 1→.86 */name:"雙叉嶺上",bg:"art/bg-shuangcha.webp",boss:"te",chief:"yin",mini:["fox","pangolin"], /* 2026-12-05 中頭目預覽：撤狼兵 */
  pre:[["","原著第七難：太白金星化成老人救出唐僧。唐僧在雙叉嶺上又遇猛虎，幸好獵戶劉伯欽趕來打退老虎，一路護送。"],["豬八戒","寅將軍、熊山君都收了，還剩一隻野牛精吧？"],["特處士","在下特處士，清修多年……今天就拿你們當點心。"]],
  post:[["唐僧","劉伯欽送為師到兩界山就回去了。山腳下壓著的，正是……","frown"],["孫悟空","嘿嘿，就是俺老孫！"]]},
 {id:4,nan:[8,9],mult:1, /* 2026-12-03 平衡：1.3→1 */name:"兩界山頭",bg:"art/bg-liangjie.webp",boss:"liuzei",chief:"banlan",mini:["fox","pangolin"], /* 2026-12-05 中頭目預覽：撤狼兵 */
  pre:[["","原著第八難：悟空被壓在兩界山（五行山）下五百年。唐僧揭下山頂的金字封條，悟空才重獲自由。"],["","不久，六個強盜跳出來攔路。"],["孫悟空","又是你們這六個傢伙！"],["六賊","眼看喜、耳聽怒、鼻嗅愛、舌嘗思、意見欲、身本憂——六賊到！"]],
  post:[["","原著第九難，陡澗換馬：鷹愁澗的白龍吃了唐僧的馬，觀音讓牠化成白龍馬，從此一路相隨。"],["白龍馬","這一難嘛……說的就是我自己啦。"],["","第一卷四關都打完了！最後還有「卷末試煉」：隨機兩隻本卷魔王一起上，打贏才能拿到通關之證、開啟第二卷。"]]},
 /* ---------- 第二卷：觀音院到黃風嶺（第 10～18 難） ---------- */
 {id:5,vol:2,nan:[10,10],mult:.9,name:"夜被火燒",bg:"art/bg-chanyuan.webp",boss:"bai",chief:"lingxu",mini:["gui","mao"], /* 2026-12-05 中頭目：撤diao */
  pre:[["","第二卷・觀音院到黃風嶺。"],["","原著第十難：師徒借住觀音禪院。老院主金池長老貪圖唐僧的錦襴袈裟，半夜放火想燒死他們。"],["孫悟空","還好俺老孫借來避火罩，罩住師父的禪房。"],["","大火引來了黑風山的妖怪。和黑熊精稱兄道弟的白衣秀士，也跟著來湊熱鬧。"],["白衣秀士","在下白衣秀士，特來赴熊兄的佛衣會……順便嚐嚐唐僧肉。"]],
  post:[["唐僧","大火燒了一夜，天亮時……袈裟不見了！","sweat"],["孫悟空","八成是被黑風山的那頭黑熊趁亂拿走了！"]]},
 {id:6,vol:2,nan:[11,12],mult:1,name:"失卻袈裟",bg:"art/bg-chanyuan.webp",boss:"heixiong",chief:"bai",mini:["gui","mao"], /* 2026-12-05 中頭目：撤diao */
  pre:[["","原著第十一難：袈裟被黑熊精偷走，悟空打上黑風山，最後請觀音菩薩出手才收服牠。"],["黑熊精","那袈裟可是寶貝！老熊我趁火打劫，有什麼不對？"]],
  post:[["","原著第十二難，收降八戒：師徒來到高老莊，悟空收服了強娶高家小姐的豬剛鬣，他就是後來的豬八戒。"],["豬八戒","咳咳，那段往事就別再提了……"],["沙悟淨","二師兄，前面就是黃風嶺了。"]]},
 {id:7,vol:2,nan:[13,13],name:"黃風怪阻",bg:"art/bg-huangfeng.webp",boss:"hu",chief:"hukui",mini:["mao","gui"], /* 2026-12-05 中頭目：撤diao */
  pre:[["","原著第十三難：黃風嶺上，黃風怪的先鋒是一隻猛虎。牠把虎皮一脫，用「金蟬脫殼」之計捉走唐僧。"],["虎先鋒","大王要拿唐僧下酒，先鋒我先來開路！"]],
  post:[["孫悟空","先鋒打發了，下一個就是黃風怪本人。"],["唐僧","那妖怪的三昧神風，連你的火眼金睛都吹傷了，千萬小心。","frown"]]},
 {id:8,vol:2,nan:[14,18],mult:1, /* 2026-12-03 平衡：1.3→1 */name:"請求靈吉",bg:"art/bg-huangfeng.webp",boss:"huangfeng",chief:"hu",mini:["gui","mao"], /* 2026-12-05 中頭目：撤diao */
  pre:[["","原著第十四難：悟空被三昧神風吹傷了眼睛，只好去小須彌山請靈吉菩薩；菩薩帶著如來所賜的定風丹與飛龍寶杖前來降妖。"],["黃風怪","吹你一口三昧神風，叫你們飛沙走石、睜不開眼！"]],
  post:[["","第十五、十六難：流沙河難渡，師徒收了河裡的妖怪沙悟淨。"],["沙悟淨","嘿嘿，說的是我。"],["","第十七難，四聖顯化：四位菩薩變成母女試探師徒的禪心，只有八戒被吊在樹上一整夜。"],["豬八戒","……這段也別提了。"],["","第十八難，五莊觀中：師徒來到鎮元大仙的五莊觀，觀裡種著三千年才開花的人參果樹。"],["","第二卷的關卡都打完了！最後還有「卷末試煉」，打贏就能拿到第二卷通關之證。打贏試煉就能開啟第三卷「白虎嶺到烏雞國」。"]]},
 /* ---------- 第三卷：白虎嶺到烏雞國（第 19～27 難） ---------- */
 {id:9,vol:3,nan:[19,20],mult:.9,name:"屍魔三戲",bg:"art/bg-baihu.webp",boss:"baigu",chief:"shimo",mini:["chanchu","lujiao"], /* 2026-12-05 中頭目：撤kulou */
  pre:[["","第三卷・白虎嶺到烏雞國。"],["","原著第十九難，難活人參：五莊觀裡，悟空一氣之下推倒了人參果樹，最後請觀音菩薩用淨瓶甘露救活了它。"],["","離開五莊觀，師徒來到白虎嶺。一個提著飯罐的村姑笑盈盈地迎了上來……"],["孫悟空","師父別過去！那是妖怪變的！"],["白骨精","變個村姑、變個老婦、再變個老翁……唐僧肉，我吃定了！"]],
  post:[["","原著第二十難，貶退心猿：原著裡唐僧不信悟空，以為他亂殺好人，寫下貶書把他趕回花果山。"],["唐僧","悟空，這一回為師看清楚了。","frown"],["孫悟空","嘿嘿，師父總算信俺老孫一次。"]]},
 {id:10,vol:3,nan:[21,23],mult:1.1, /* 2026-12-05 加中頭目後 1→1.1 */name:"寶象國捎書",bg:"art/bg-baihu.webp",boss:"huangpao",chief:"boyue",mini:["chanchu","lujiao"], /* 2026-12-05 中頭目：撤kulou */
  pre:[["","原著第二十一、二十二難：唐僧在黑松林和徒弟走散，誤入波月洞，被黃袍怪捉住。"],["","洞裡的百花羞公主是寶象國的公主，被黃袍怪擄來十三年。她偷偷放了唐僧，託他捎一封家書回寶象國。"],["黃袍怪","寶象國的駙馬就是我！唐僧，你來得正好。"]],
  post:[["","原著第二十三難，金鑾殿變虎：黃袍怪施法把唐僧變成一隻老虎，八戒只好到花果山請回悟空。"],["豬八戒","大師兄，那時候俺可是低聲下氣去請你的。"],["孫悟空","知道就好！"],["","原來黃袍怪是天上的奎木狼星，最後被玉帝召回天庭。"]]},
 {id:11,vol:3,nan:[24,25],mult:.9,name:"平頂山逢魔",bg:"art/bg-pingding.webp",boss:"yinjiao",partner:"jinjiao",mini:["chanchu","lujiao"],
  pre:[["","原著第二十四難：平頂山蓮花洞住著金角、銀角兩位大王，手上有五件寶貝，其中一件就是會「叫名收妖」的紫金紅葫蘆。"],["沙悟淨","大師兄，咱們收妖用的葫蘆，該不會……"],["銀角大王","我叫你一聲，你敢答應嗎？"],["金角大王","兄弟，葫蘆收和尚，我用幌金繩捆猴子！"]],
  post:[["","原著第二十五難，蓮花洞高懸：唐僧被吊在洞裡。悟空變來變去，騙走了寶貝，最後用紫金紅葫蘆把兩位大王都收了進去。"],["","原來金角、銀角是太上老君看守爐子的童子，偷了寶貝下凡。"],["孫悟空","這葫蘆叫名就收，好用！俺老孫就借來收妖了。"]]},
 {id:12,vol:3,nan:[26,27],mult:1,name:"烏雞國救主",bg:"art/bg-wuji.webp",boss:"qingshi",chief:"shiwei",mini:["chanchu","lujiao"], /* 2026-12-05 中頭目：撤kulou */
  pre:[["","原著第二十六難：烏雞國的國王三年前被一個道士推下御花園的井裡，道士變成國王的模樣坐上了王位。"],["","國王的鬼魂夜裡託夢給唐僧，請師徒救他。"],["青毛獅子怪","三年前我把國王推下井，現在這王位是我的！"]],
  post:[["","原來那道士是文殊菩薩的坐騎青毛獅子。國王從井裡被救起，悟空討來仙丹讓他還陽。"],["","原著第二十七難，被魔化身：離開烏雞國，路邊一個被綁在樹上的小孩哭著求救……"],["孫悟空","師父，那孩子身上有妖氣！"],["","第三卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第四卷「號山到通天河」。"]]},
 /* ---------- 第四卷：號山到通天河（第 28～38 難） ---------- */
 {id:13,vol:4,nan:[28,31],mult:.9,name:"號山逢怪",bg:"art/bg-haoshan.webp",boss:"honghai",chief:"jiruhuo",mini:["xiejiang","liyu"], /* 2026-12-05 中頭目：撤huoyun */
  pre:[["","第四卷・號山到通天河。"],["","原著第二十八難，號山逢怪：那個被綁在樹上的小孩，正是火雲洞的紅孩兒。他騙悟空背著他走，半路卻把悟空壓得動彈不得。"],["","原著第二十九難，風攝聖僧：一陣旋風颳過，唐僧不見了。"],["孫悟空","論起來，俺老孫跟你爹牛魔王是結拜兄弟，你該叫俺一聲叔叔！"],["紅孩兒","我爹是牛魔王！唐僧肉，本大王要定了！"]],
  post:[["","原著第三十難，心猿遭害：悟空被三昧真火燒得滿身是傷，又跳進冷澗裡，一冷一熱，差點沒了性命。"],["","原著第三十一難，請聖降妖：觀音菩薩用天罡刀變成蓮台，收服了紅孩兒，讓他做了善財童子。"],["豬八戒","大師兄，這回你可是燒成烤猴子啦。"],["孫悟空","呆子，少說兩句！"]]},
 {id:14,vol:4,nan:[32,32],mult:.95, /* 2026-12-05 加中頭目後 1→.95 */name:"黑河沉沒",bg:"art/bg-heishui.webp",boss:"tuolong",chief:"xunjiang",mini:["xiejiang","liyu"], /* 2026-12-05 中頭目：撤huoyun */
  pre:[["","原著第三十二難，黑河沉沒：黑水河上，一個艄公撐著小船來接。唐僧和八戒一上船，船就連人帶貨沉進了河底。"],["沙悟淨","那艄公是妖怪變的！師父和二師兄被拖下水了！"],["鼉龍","我舅舅是西海龍王！抓個和尚蒸來吃，誰敢管我？"]],
  post:[["","原來鼉龍是西海龍王的外甥。悟空拿著請帖去西海告狀，龍王嚇壞了，連忙派太子摩昂把鼉龍綁回去。"],["孫悟空","你這舅舅，可得好好管管外甥。"]]},
 {id:15,vol:4,nan:[33,35],mult:.75, /* 2026-12-03 加鹿力、羊力大仙後 .9→.75（答對 60% 勝率 55%→48%） */name:"車遲鬥法",bg:"art/bg-chechi.webp",boss:"huli",partner:["luli","yangli"],iname:"虎力・鹿力・羊力大仙",mini:["xiejiang"],
  pre:[["","原著第三十三難，搬運車遲：車遲國的國王只信虎力、鹿力、羊力三位大仙，城裡的和尚都被罰去拉車做苦工。"],["","原著第三十四難，大賭輸贏：三位大仙要和悟空比本事——求雨、坐禪、隔板猜物。"],["虎力大仙","比求雨？我的令牌一響，風雲雷雨就來！"],["孫悟空","嘿嘿，風婆、雷公都是俺老孫的老朋友，你叫得動嗎？"],["鹿力大仙","大哥求雨，我和三弟也不閒著！"],["羊力大仙","坐禪、猜物、下油鍋，樣樣奉陪！"]],
  post:[["","原著第三十五難，祛道興僧：比到砍頭、剖腹、下油鍋，三位大仙都現了原形——一隻黃毛虎、一隻白毛角鹿、一隻羚羊。"],["","國王這才醒悟，放了城裡的和尚。"],["唐僧","往後敬僧也敬道，好好照顧百姓吧。","happy"]]},
 {id:16,vol:4,nan:[36,38],mult:.9,name:"通天河",bg:"art/bg-tongtian.webp",boss:"linggan",chief:"guipo",mini:["liyu","xiejiang"], /* 2026-12-05 中頭目：撤huoyun */
  pre:[["","原著第三十六難，路逢大水：通天河寬八百里。河邊的陳家莊，每年都要把一對童男童女獻給靈感大王。"],["","悟空變成男孩，八戒變成女孩，坐在供桌上等妖怪來。"],["豬八戒","大師兄，俺這女娃娃扮得像不像？"],["靈感大王","今年的童男童女，怎麼一個毛臉、一個長嘴？"]],
  post:[["","原著第三十七難，身落天河：靈感大王作法讓河面結冰，唐僧走在冰上，冰一裂，掉進了河底。"],["","原著第三十八難，魚籃現身：觀音菩薩連妝都來不及梳，提著竹籃趕來，把妖怪收了——原來牠是蓮花池裡的金魚。"],["","老黿馱著師徒四人渡過了通天河。"],["","第四卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第五卷「金兜山到火焰山」。"]]},
 /* ---------- 第五卷：金兜山到火焰山（第 39～49 難） ---------- */
 {id:17,vol:5,nan:[39,41],mult:.9,name:"金兜山遇怪",bg:"art/bg-jindou.webp",boss:"dujiao",chief:"niujiang",mini:["xieji","yuhu"], /* 2026-12-05 中頭目：撤niutou */
  pre:[["","第五卷・金兜山到火焰山。"],["","原著第三十九難，金兜山遇怪：悟空用金箍棒畫了一個圈，要師父待在裡面別出來。八戒卻勸唐僧走出圈外，進了一間空屋，拿了三件納錦背心，一穿上就被綁住了。"],["孫悟空","叫你們別出圈子，偏不聽！"],["獨角兕大王","我這金剛琢，什麼兵器都套得走！"]],
  post:[["","原著第四十難，普天神難伏：哪吒的兵器、火德星君的火、水德星君的水，全被金剛琢套走了。"],["","原著第四十一難，問佛根源：悟空到靈山問如來，才知道妖怪的來歷——原來是太上老君的坐騎青牛，偷了金剛琢下凡。老君拿芭蕉扇一搧，就把青牛收回去了。"],["孫悟空","老倌兒，你家的牛可得看緊點！"]]},
 {id:18,vol:5,nan:[42,44],mult:1,name:"琵琶洞受苦",bg:"art/bg-pipa.webp",boss:"xiezi",chief:"xiewei",mini:["xieji","yuhu"], /* 2026-12-05 中頭目：撤niutou */
  pre:[["","原著第四十二難，吃水遭毒：唐僧和八戒喝了子母河的水，竟然懷了胎，悟空到落胎泉取水才解了。"],["","原著第四十三難，西梁國留婚：女兒國國王想招唐僧為夫，師徒好不容易才脫身。"],["","正要出城，一陣旋風把唐僧捲走了。"],["蠍子精","唐御弟，留在我琵琶洞，不比去西天快活？"]],
  post:[["","原著第四十四難，琵琶洞受苦：蠍子精的倒馬毒樁扎得悟空頭痛、八戒嘴腫。"],["","觀音菩薩指點悟空去請昴日星官。星官現出原形——一隻雙冠大公雞，一聲雞啼，蠍子精就現形倒地。"],["豬八戒","原來公雞專門剋蠍子！"]]},
 {id:19,vol:5,nan:[45,46],mult:.9,name:"真假美猴王",bg:"art/bg-huaguo.webp",boss:"liuer",chief:"jiasha",mini:["yuhu","xieji"], /* 2026-12-05 中頭目：撤niutou */
  pre:[["","原著第四十五難，再貶心猿：悟空打死了一群強盜，唐僧又一次把他趕走。"],["","不久，一個「孫悟空」回來打昏唐僧、搶走行李，還在花果山另組了一支取經隊伍。"],["沙悟淨","兩個大師兄？到底哪個才是真的？"],["六耳獼猴","我才是齊天大聖孫悟空！"]],
  post:[["","原著第四十六難，難辨獼猴：觀音、玉帝、地藏王的諦聽都分不出真假，最後到了靈山，如來說出真相——那是六耳獼猴，善聆音、能察理。"],["","真悟空一棒打死了六耳獼猴，回到唐僧身邊。"],["唐僧","悟空，是為師錯怪你了。","cry"]]},
 {id:20,vol:5,nan:[47,49],mult:.8, /* 2026-12-03 加鐵扇公主後 .9→.8 */name:"火焰山",bg:"art/bg-huoyan.webp",boss:"niumo",partner:"tieshan",mini:["xieji","yuhu"],
  pre:[["","原著第四十七難，路阻火焰山：八百里火焰，寸草不生，要過山得用鐵扇公主的芭蕉扇。"],["","原著第四十八難，求取芭蕉扇：鐵扇公主是紅孩兒的母親，恨悟空讓她兒子去當了善財童子，先給了一把假扇子。悟空變成牛魔王騙到真扇，又被牛魔王變成八戒騙了回去。"],["牛魔王","潑猴！騙我夫人、害我孩兒，今天跟你沒完！"],["鐵扇公主","還我孩兒來！夫君，咱們一起收拾這猴頭！"]],
  post:[["","原著第四十九難，收縛魔王：哪吒用縛妖索穿了牛魔王的鼻子，鐵扇公主只好交出芭蕉扇。"],["","悟空連搧四十九扇，熄滅了火焰山的大火。"],["","第五卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第六卷「祭賽國到盤絲洞」。"]]},

 /* ---------- 第六卷：祭賽國到盤絲洞（第 50～60 難） ---------- */
 {id:21,vol:6,nan:[50,51],mult:.73, /* 2026-12-05 加中頭目後 .9→.73 */name:"賽城掃塔",bg:"art/bg-jisai.webp",boss:"jiutou",chief:"benbo",mini:["jiaobing","naoseng"], /* 2026-12-05 中頭目：撤zhuyi */
  pre:[["","第六卷・祭賽國到盤絲洞。"],["","原著第五十難，賽城掃塔：祭賽國金光寺寶塔頂上的佛寶舍利被偷了，寺裡的和尚被冤枉受苦。唐僧夜裡掃塔，悟空在塔頂抓到兩個小妖。"],["","原來是碧波潭萬聖龍王的女婿——九頭駙馬偷的。"],["九頭蟲","佛寶舍利是我偷的，又怎樣？"]],
  post:[["","原著第五十一難，取寶救僧：正巧二郎神帶著梅山兄弟打獵經過，哮天犬一口咬下九頭蟲的一顆頭，牠帶傷逃走了。"],["","悟空取回舍利，金光寺的和尚也洗清了冤屈。"],["孫悟空","二郎真君，咱們當年打過一架，今天算是交個朋友！"]]},
 {id:22,vol:6,nan:[52,54],mult:1,name:"小雷音寺",bg:"art/bg-xiaoleiyin.webp",boss:"huangmei",chief:"jialuohan",mini:["naoseng","zhuyi"], /* 2026-12-05 中頭目：撤jiaobing */
  pre:[["","原著第五十二難，棘林吟詠：荊棘嶺的木仙庵裡，幾個樹精請唐僧吟詩作對，八戒一氣之下把它們都築倒了。"],["","原著第五十三難，小雷音遇難：前面出現一座「雷音寺」，唐僧以為到了靈山，進門就拜。"],["孫悟空","師父別拜！這是假的！"],["黃眉大王","我就是佛，佛就是我！還不快拜！"]],
  post:[["","原著第五十四難，諸天神遭困：悟空被金鐃罩住，二十八宿的亢金龍用角鑽進去才把他救出來；請來的天兵也全被人種袋收走。"],["","最後彌勒佛來了，原來黃眉大王是他敲磬的童子，偷了人種袋下凡。"],["豬八戒","連佛都有人敢假扮，這妖怪膽子真大。"]]},
 {id:23,vol:6,nan:[55,58],mult:1,name:"朱紫國",bg:"art/bg-qilin.webp",boss:"saitaisui",chief:"youlai",mini:["zhuyi","naoseng"], /* 2026-12-05 中頭目：撤jiaobing */
  pre:[["","原著第五十五難，稀柿衕穢阻：八百里爛柿子堵住山路，八戒變成大豬，拱出一條路來。"],["","原著第五十六、五十七難，朱紫國行醫、拯救疲癃：悟空做了藥丸，治好了國王的病。"],["","國王會生病，是因為王后被妖怪擄走，思念成疾。"],["賽太歲","我這紫金鈴一搖，火、煙、黃沙一起來！"]],
  post:[["","原著第五十八難，降妖取后：悟空偷走紫金鈴，觀音菩薩趕來，原來賽太歲是她的坐騎金毛犼。"],["","金聖娘娘回到國王身邊。"],["孫悟空","八戒，那一路的爛柿子是你拱開的，算你一功！"]]},
 {id:24,vol:6,nan:[59,60],mult:1, /* 2026-12-03 平衡：1.2→1 */name:"盤絲洞",bg:"art/bg-panshi.webp",boss:"baiyan",chief:"zhizhu",mini:["naoseng","zhuyi"], /* 2026-12-05 中頭目：撤jiaobing */
  pre:[["","原著第五十九難，七情迷沒：唐僧到盤絲洞化齋，被七個蜘蛛精用絲綑住。"],["","蜘蛛精逃到黃花觀，找她們的師兄幫忙。"],["百眼魔君","喝了我的毒茶，還想走？"]],
  post:[["","原著第六十難，多目遭傷：百眼魔君脅下一千隻眼睛放出金光，悟空怎麼撞都撞不出去。"],["","毘藍婆菩薩拿出一根繡花針破了金光——這根針，是她兒子昴日星官在眼裡煉成的。原來百眼魔君是一條蜈蚣精。"],["","第六卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第七卷「獅駝嶺到無底洞」。"]]},

 /* ---------- 第七卷：獅駝嶺到無底洞（第 61～69 難） ---------- */
 {id:25,vol:7,nan:[61,62],mult:.9,name:"獅駝嶺",bg:"art/bg-shituo.webp",boss:"baixiang",chief:"qingshi",mini:["xiangdun","shuyi"], /* 2026-12-05 中頭目：撤xiaozuan */
  pre:[["","第七卷・獅駝嶺到無底洞。"],["","原著第六十一難，路阻獅駝：太白金星化成老人來報信，說獅駝嶺上有三個魔頭，四萬七八千個小妖。"],["","悟空變成巡山的「小鑽風」混進洞裡，聽到了三個魔王的來歷。"],["","原著第六十二難，怪分三色：大大王是青毛獅子，二大王是黃牙白象，三大王是大鵬金翅鵰。"],["黃牙白象","我這鼻子一捲，管你是銅頭鐵臂！"]],
  post:[["","白象的鼻子一捲，把八戒捲進了洞裡；悟空鑽進大大王的肚子裡，一路折騰。"],["","青毛獅子——又是文殊菩薩的那頭青獅——和白象被打得落荒而逃，逃進了獅駝城。"],["豬八戒","被鼻子捲著走，比被葫蘆收還難受……"]]},
 {id:26,vol:7,nan:[63,64],mult:.99, /* 2026-12-05 加中頭目後 1→.99 */name:"獅駝城",bg:"art/bg-shituocheng.webp",boss:"dapeng",chief:"baixiang",mini:["xiangdun","shuyi"], /* 2026-12-05 中頭目：撤xiaozuan */
  pre:[["","原著第六十三難，城裏遇災：獅駝城的人早就被大鵬吃光了，滿城都是妖怪。"],["","唐僧師徒全被抓住，悟空被裝進陰陽二氣瓶，差點化成膿水。"],["大鵬金翅鵰","我一翅九萬里，你筋斗雲也追不上！"]],
  post:[["","原著第六十四難，請佛收魔：悟空到靈山請來如來佛祖。文殊、普賢兩位菩薩收回了青獅和白象。"],["","大鵬怎麼飛也飛不出佛祖的手掌，只好皈依，當了佛祖的護法。"],["孫悟空","這大鵬，算起來還是佛祖的「舅舅」呢！"]]},
 {id:27,vol:7,nan:[65,66],mult:1.01, /* 2026-12-05 加中頭目後 1.15→1.01 */name:"比丘國",bg:"art/bg-biqiu.webp",boss:"bailu",chief:"baimian",mini:["shuyi","xiangdun"], /* 2026-12-05 中頭目：撤xiaozuan */
  pre:[["","原著第六十五難，比丘救子：比丘國的國王被一個「國丈」迷惑，身體越來越差。"],["","國丈說要用一千多個小孩的心肝做藥引，城裡家家戶戶的孩子都被關進了鵝籠。悟空連夜請土地、城隍把孩子們都藏了起來。"],["白鹿國丈","國丈說話，滿朝文武誰敢不從？"]],
  post:[["","原著第六十六難，辨認真邪：悟空識破國丈是妖怪，一路追打。"],["","南極壽星趕來，原來國丈是他走失的坐騎白鹿；那個迷惑國王的美后，是一隻白面狐狸。"],["唐三藏","孩子們都平安回家了，阿彌陀佛。","happy"]]},
 {id:28,vol:7,nan:[67,69],mult:1.2,name:"無底洞",bg:"art/bg-wudi.webp",boss:"laoshu",chief:"shujiang",mini:["shuyi","xiangdun"], /* 2026-12-05 中頭目：撤xiaozuan */
  pre:[["","原著第六十七難，松林救怪：黑松林裡，一個被綁在樹上的女子哭著求救，唐僧心軟救了她。"],["","原著第六十八難，僧房臥病：一路上唐僧病倒在寺裡，寺中卻接連有和尚失蹤。"],["","原著第六十九難，無底洞遭困：那女子把唐僧擄進陷空山的無底洞，要和他成親。"],["地湧夫人","進了我的無底洞，就別想出去！"]],
  post:[["","悟空在洞裡找到一塊牌位，寫著「尊父李天王之位」，原來老鼠精拜了托塔李天王當義父。"],["","悟空一狀告到天庭，李天王和哪吒帶著天兵來，把老鼠精收走了。"],["","第七卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第八卷「隱霧山到靈山」。"]]},

 /* ---------- 第八卷：隱霧山到靈山（第 70～81 難，最後一卷） ---------- */
 {id:29,vol:8,nan:[70,71],mult:1.05,name:"隱霧山",bg:"art/bg-yinwu.webp",boss:"baozi",chief:"baoshao",mini:["xidun","tuyao"], /* 2026-12-05 中頭目：撤baobing */
  pre:[["","第八卷・隱霧山到靈山。這是取經路的最後一段了！"],["","原著第七十難，滅法國難行：滅法國王發誓要殺一萬個和尚。師徒四人扮成俗人，躲在客店的大櫃子裡才過了關。"],["","悟空一夜之間把國王和大臣的頭髮全剃光，國王這才回心轉意，把國名改成「欽法國」。"],["","原著第七十一難，隱霧山遭魔：隱霧山的南山大王用「分瓣梅花計」，把唐僧擄進了洞裡。"],["南山大王","我這分瓣梅花計，管叫你們分不清東西南北！"]],
  post:[["","南山大王拿一顆假人頭，騙大家說唐僧已經被吃了，八戒哭得好傷心。"],["","悟空識破詭計救出師父。原來南山大王是一隻艾葉花皮豹子精，被八戒一耙打倒了。"],["豬八戒","哼，敢騙俺老豬的眼淚！"]]},
 {id:30,vol:8,nan:[72,75],mult:1,name:"竹節山",bg:"art/bg-zhujie.webp",boss:"jiuling",chief:"huangshi",mini:["xidun","tuyao"], /* 2026-12-05 中頭目：撤baobing */
  pre:[["","原著第七十二難，鳳仙郡求雨：鳳仙郡的郡侯一時生氣，把供品推倒餵狗，觸怒玉帝，三年不下雨。郡侯誠心懺悔，大雨才落下來。"],["","原著第七十三、七十四難，失落兵器、會慶釘鈀：到了玉華州，三個徒弟各收了一位王子當徒弟，兵器卻被黃獅精偷走，還辦了「釘鈀會」慶祝。"],["","原著第七十五難，竹節山遭難：黃獅精被打死，牠的祖翁——竹節山的九靈元聖——替孫兒報仇來了。"],["九靈元聖","敢傷我的孫兒，九張嘴一起討回來！"]],
  post:[["","九靈元聖九張嘴一張，把唐僧、八戒、沙僧連同玉華王父子都叼回洞裡。"],["","悟空到東極妙巖宮請來太乙救苦天尊。原來九靈元聖是天尊的坐騎九頭獅子，趁看守的獅奴偷喝酒，溜下凡來。"],["孫悟空","這一路上的坐騎，怎麼一個個都愛偷跑？"]]},
 {id:31,vol:8,nan:[76,77],mult:1, /* 2026-12-03 加辟暑、辟塵後 1.15→1（答對 60% 勝率 46%→42%） */name:"玄英洞",bg:"art/bg-xuanying.webp",boss:"xiniu",partner:["bishu","bichen"],iname:"辟寒・辟暑・辟塵大王",mini:["xidun"],
  pre:[["","原著第七十六難，玄英洞受苦：金平府元宵節賞燈，三個妖怪假扮佛爺來偷燈油，順手把唐僧也攝走了。"],["","牠們是青龍山玄英洞的辟寒、辟暑、辟塵三位大王。"],["辟寒大王","元宵的燈油香得很，連和尚一起收下！"],["辟暑大王","大熱天也不怕，燈油我們三兄弟包了！"],["辟塵大王","塵土飛揚，讓你們連路都看不見！"]],
  post:[["","原著第七十七難，趕捉犀牛：悟空上天請來二十八宿的四木禽星——角木蛟、斗木獬、奎木狼、井木犴。"],["","三隻犀牛精一見就逃，一路被追進西洋大海，全被收服了。"],["沙悟淨","原來是三隻犀牛精，難怪又怕冷又怕熱。"]]},
 {id:32,vol:8,nan:[78,81],mult:1.2, /* 2026-12-05 加中頭目後 1.6→1.2 */name:"天竺國",bg:"art/bg-tianzhu.webp",boss:"yutu",chief:"tuying",mini:["tuyao","xidun"], /* 2026-12-05 中頭目：撤baobing */
  pre:[["","原著第七十八難，天竺招婚：天竺國的公主拋繡球招親，偏偏打中了唐僧。"],["","原來真公主早就被妖怪攝走，宮裡這一位是假公主。"],["玉兔精","繡球都打中了，這門親事你跑不掉！"]],
  post:[["","太陰星君駕到。原來假公主是月宮搗藥的玉兔，真公主則是月宮的素娥轉世。"],["","原著第七十九難，銅台府監禁：師徒又被誤當成強盜，關進銅台府的大牢。"],["","原著第八十難，凌雲渡脫胎：到了靈山腳下，坐上無底船，唐僧脫去了凡胎。師徒拜見如來佛祖，取得了真經。"],["","可是觀音菩薩一算，八十一難還少一難……"],["","原著第八十一難，通天河遇黿：回程時，老黿把他們翻進通天河，經書泡濕了，曬經時還黏破了幾頁。"],["唐三藏","經書不全，也應了天地不全的道理。","happy"],["","第八卷的關卡都打完了！最後還有「卷末試煉」，打贏就完成八十一難！"]]},
];
const JOURNAL={
  9:{title:"白骨三變",chapter:"第 27 回",scenes:[
    [27,"悟空識破老翁","我認得你是個妖精。","白骨精前兩次扮作送飯的女子和尋女的老婦，第三次再扮成念佛的老翁。八戒把三個人串成一家人，悟空卻認出這是同一隻妖怪，還請山神和土地在半空中作證。"],
    [27,"唐僧寫下貶書","執此為照，再不要你做徒弟了","老翁被打倒後現出白骨。唐僧一度信了，八戒卻說那是悟空變來掩飾的。唐僧在石上磨墨，寫下貶書。悟空臨走前還求師父受他一拜。"],
  ],prompt:"同樣看見悟空揮棒，唐僧和悟空各掌握了什麼線索？"},
  13:{title:"火雲洞借雨",chapter:"第 40～42 回",scenes:[
    [40,"松樹上的求救聲","搖身一變，變作七歲頑童","紅孩兒見三個徒弟把唐僧護得緊，就把自己扮成被綁在松樹上的孩子，一聲聲叫救命。唐僧催悟空救人，紅孩兒便趁機攝走唐僧。"],
    [41,"火雲洞噴出濃煙","口裡噴出火來，鼻子裡濃煙迸出","紅孩兒將五輛小車按五行擺開，噴出的煙火封住洞口。悟空借龍王的雨來滅火，沒能壓下三昧真火，反被濃煙嗆傷。"],
    [42,"觀音要悟空佯敗","許敗不許勝。敗將來我這跟前","觀音把「迷」字寫在悟空掌心，叫他把妖怪引來。紅孩兒追到觀音面前，中了蓮臺的計，最後皈依觀音。"],
  ],prompt:"想想這關的弱點。原著裡，為什麼一般的雨水救不了悟空？"},
  19:{title:"誰是真悟空",chapter:"第 57～58 回",scenes:[
    [57,"唐僧指認搶行李的人","他遂將我打了一棒，青氈包袱都搶去了。","沙僧和八戒回來時，唐僧已倒在路邊，行李也不見了。唐僧一醒就說是悟空打的，可真正的悟空當時正在觀音那裡。"],
    [58,"諦聽知道卻沒說破","不可當面說破","兩個悟空連被念緊箍咒都一起喊疼。諦聽辨出了真假，擔心妖怪在陰府發作，便請他們改到如來面前分辨。"],
    [58,"如來揭穿假猴王","我觀假悟空乃六耳獼猴也。","六耳獼猴一聽身分被說破就急著逃，被如來用缽盂罩住。眾人這才看見他的本相，假冒悟空的疑案終於解開。"],
  ],prompt:"諦聽知道答案卻保持沉默。知道真相和有能力處理真相，有什麼差別？"},
  20:{title:"三借芭蕉扇",chapter:"第 59～61 回",scenes:[
    [59,"一借・舊怨找上門","那羅剎聽見「孫悟空」三字，便似撮鹽入火","鐵扇公主因紅孩兒的事記恨悟空。悟空到了芭蕉洞口報上姓名，她立刻拿兵器迎出來。後來交出的假扇反而把山火搧得更旺。"],
    [60,"二借・兩次變身騙扇","與他的是假扇，但哄他去了。","悟空變成牛魔王回洞，鐵扇公主沒看穿，還親口告訴他假扇的事。悟空拿了真扇，回程卻遇到假扮八戒的牛魔王，把扇子交了回去。"],
    [61,"三借・把火根斷掉","只消連搧四十九扇，永遠再不發了。","牛魔王被眾神降伏後，鐵扇公主才交出真扇。悟空先搧熄山火，接著又依她的話連搧四十九扇，讓火焰山往後不再起火。"],
  ],prompt:"悟空和牛魔王先後用同一種計策。兩次假扮各利用了誰的信任？"},
  22:{title:"假的雷音寺",chapter:"第 65～66 回",scenes:[
    [65,"一座看起來像靈山的寺院","觀此景象，也似雷音，卻又路道差池。","唐僧一心想拜佛，聽到寺內有人喊出他的來歷，就一路下拜。悟空認得去靈山的路，察覺有異，還沒來得及破局就被黃眉的金鐃罩住。"],
    [66,"彌勒的瓜田計","即變做一個大熟瓜，又熟又甜。","正面打不過黃眉的布袋，彌勒便扮作種瓜人，讓悟空變成田裡最熟的瓜。黃眉吃下瓜後，悟空在他肚裡作怪，彌勒趁機取回寶物。"],
  ],prompt:"唐僧看到哪些表象就信了？如果是你，會先查證什麼？"},
  32:{title:"繡球背後的假公主",chapter:"第 93～95 回",scenes:[
    [93,"夜裡有人在寺後哭","被風刮來的","老和尚告訴悟空，寺後的女子自稱是天竺國公主。她曾在月下賞花，一陣風就把她帶到寺院附近。"],
    [93,"繡球打歪了唐僧的帽子","親手拋在唐僧頭上","師徒隔天進城，卻聽說公主正在拋繡球招親。樓上的女子等唐僧走近，才把繡球拋向他，打歪他的帽子，球還滾進袖裡。"],
    [95,"太陰星君叫悟空住手","是我廣寒宮搗玄霜仙藥之玉兔也。","悟空和假公主從御花園打到天上，追到西天門附近時，太陰星君現身說明她的來歷。假公主現出兔形，真正的公主才得以回宮。"],
  ],prompt:"白骨精、六耳獼猴和玉兔都用偽裝。牠們各想從取經隊伍得到什麼？"},
};
const VOLS={1:"長安啟程",2:"觀音院到黃風嶺",3:"白虎嶺到烏雞國",4:"號山到通天河",5:"金兜山到火焰山",6:"祭賽國到盤絲洞",7:"獅駝嶺到無底洞",8:"隱霧山到靈山"};
STAGES.forEach(s=>s.vol=s.vol||1);
/* 卷末試煉（2026-11-27 使用者要求）：一卷的關卡全破後開放，一場隨機出 2 隻本卷魔王（沒有小妖），打贏得到「本卷通關之證」，下一卷才開放。
   試煉裡的魔王不能收服；以本卷最後一難的基礎血攻乘 90%，再套卷別倍率，並非各魔王原關卡的 90%；第二隻大招錯開一回合。 */
const TRIAL={hp:.9,atk:.9};
const volStages=v=>STAGES.filter(s=>s.vol===v);
const sealOf=v=>save.cleared["t"+v]||0;
const trialOpen=v=>volStages(v).every(s=>save.cleared[s.id]);
/* 各卷試煉的額外血量倍率；倍率 >1 時普通攻擊另乘 1.15，大招不乘此倍率。保留既有平衡。 */
const TRIAL_V={7:1.3,8:1.5};
/* 每卷通關（打贏卷末試煉）時師徒說兩三句心得、帶出下一卷（2026-12-06 使用者選）。唐僧那句標表情。 */
const VOL_TALK={
 1:[["唐僧","出了長安才知道，取經路這麼不好走。","sweat"],["孫悟空","師父別怕，有俺老孫在，妖怪來一個打一個！"],["唐僧","前面觀音院有寶物，悟空可別又逞強。","frown"]],
 2:[["唐僧","八戒、悟淨都入了門，咱們師徒總算到齊了。","happy"],["豬八戒","師父，人多了，齋飯也要多化一點啊！"],["沙悟淨","前面白虎嶺陰氣很重，大家跟緊師父。"]],
 3:[["唐僧","白虎嶺錯怪了悟空，為師一直放在心上。","cry"],["孫悟空","師父，過去的事就別提了，俺不記仇！"],["豬八戒","聽說下一卷有個會噴火的小孩，好可怕……"]],
 4:[["唐僧","通天河冰裂那一刻，為師以為上不來了。","sweat"],["沙悟淨","多虧觀音菩薩提著魚籃趕來。"],["孫悟空","前面金兜山，聽說有個專套兵器的圈子！"]],
 5:[["豬八戒","火焰山熱得俺差點變成烤豬……"],["孫悟空","芭蕉扇借了三次，總算把火搧熄了。"],["唐僧","往西是祭賽國，聽說寶塔不再放光了。","frown"]],
 6:[["唐僧","小雷音寺竟是假的，為師差點拜錯了佛。","sweat"],["沙悟淨","盤絲洞的蜘蛛網，好像還黏在身上。"],["孫悟空","前面獅駝嶺有三個大魔頭，得打起精神！"]],
 7:[["孫悟空","連如來佛祖都出手，大鵬才肯低頭。"],["唐僧","無底洞那一回，多虧你們找到為師。","happy"],["豬八戒","快到靈山了吧？俺的腳都走大了一號！"]],
 8:[["唐僧","十四年寒暑、八十一難，總算走完了。","cry"],["豬八戒","以後再也不用挑擔子了吧？嘿嘿。"],["沙悟淨","大師兄、二師兄，這一路謝謝你們。"]]};
const makeTrial=v=>{
  const vs=volStages(v),pool=shuffle(vs.map(s=>s.boss)).slice(0,2),last=vs[vs.length-1];
  const nm=pool.map(k=>BOSS[k].n);
  return {id:"t"+v,trial:true,vol:v,nan:[last.nan[1],last.nan[1]],name:`卷末試煉・${VOLS[v]}`,bg:last.bg,boss:pool[0],boss2:pool[1],mini:[],mult:TRIAL_V[v]||1,
    pre:[["",`第${"一二三四五六七八九"[v-1]}卷的妖怪不服氣，${nm[0]}和${nm[1]}聯手殺回來了！`],["",`這一戰沒有小妖，兩隻都是魔王，而且不能收服。打贏就能拿到「第${"一二三四五六七八九"[v-1]}卷通關之證」。`]],
    post:[["",`取得「第${"一二三四五六七八九"[v-1]}卷通關之證」！`]].concat(VOL_TALK[v]||[],VOLS[v+1]?[["",`第${"一二三四五六七八九"[v]}卷「${VOLS[v+1]}」開放了，到地圖上方切換。`]]:v===8?[["","八十一難，全部圓滿！"],["","恭喜你陪著唐僧師徒，走完了十萬八千里的取經路。"],["孫悟空","師父，咱們終於到家啦！"]]:[["","後面的卷還在製作中，敬請期待。"]])};
};

/* ---------- 鎮妖塔（2026-12-04 使用者：「類似霸者之塔」，20 層、每月 1 日台北時間重置） ----------
   兩組層表（A、B）按月份輪流：同一組裡每隻魔王只出現一次；每 5 層一位守關（雙魔王或魔王＋搭檔），塔裡一律不能收服。
   主角數值固定用第 TOWER_VOL 卷倍率、魔王固定用第 TOWER_NAN 難，難度只靠每層倍率 x 與特殊規則 r，班上排行才公平。
   d＝第一次通過的妖丹（每月可再領一次）；第 10 層、塔頂另給稱號，塔頂再給頭像框。 */
const TOWER_VOL=4,TOWER_NAN=30;
const TOWER_SETS=[[
 {b:"yin",m:["wolf","wolf"],r:["warm"],x:0.51,d:2},
 {b:"heixiong",m:["pangolin","fox"],r:["noItem"],x:0.55,d:2},
 {b:"huangfeng",m:["diao","mao"],r:["t20"],x:0.72,d:2},
 {b:"baigu",m:["kulou","kulou"],r:["regen"],x:0.37,d:2},
 {b:"huangpao",b2:"yinjiao",m:["kulou"],r:[],x:0.33,d:5},
 {b:"honghai",m:["huoyun","huoyun"],r:["el:水土"],x:0.5,d:3},
 {b:"tuolong",m:["xiejiang","liyu"],r:["main:ss"],x:0.91,d:3},
 {b:"huli",p:["luli","yangli"],m:["xiejiang"],r:["hard"],x:0.55,d:3},
 {b:"linggan",m:["jiaobing","liyu"],r:["wrongHeal"],x:.85,d:3},
 {b:"dujiao",b2:"qingshi",m:["pangolin"],r:["noHair"],x:0.47,d:8},
 {b:"xiezi",m:["xieji","xieji"],r:["sh5"],x:0.98,d:4},
 {b:"niumo",p:["tieshan"],m:["xieji"],r:["cap:2"],x:0.67,d:4},
 {b:"jiutou",m:["jiaobing","naoseng"],r:["t15"],x:1.0,d:4},
 {b:"huangmei",m:["naoseng","naoseng"],r:["noSF"],x:1.05,d:4},
 {b:"liuer",b2:"saitaisui",m:["naoseng"],r:["main:wk"],x:0.69,d:10},
 {b:"baiyan",m:["zhuyi","zhuyi"],r:["noMon"],x:1.19,d:5},
 {b:"baixiang",m:["xiangdun","xiaozuan"],r:["atk20"],x:1.13,d:5},
 {b:"dapeng",m:["xiaozuan","shuyi"],r:["hard","t20"],x:0.96,d:5},
 {b:"jiuling",m:["baobing","tuyao"],r:["wrongHurt"],x:1.14,d:5},
 {b:"xiniu",p:["bishu","bichen"],m:[],r:["noItem","hard"],x:1.11,d:15}
],[
 {b:"xiong",m:["wolf","pangolin"],r:["warm"],x:.55,d:2},
 {b:"te",m:["fox","wolf"],r:["t20"],x:.6,d:2},
 {b:"liuzei",m:["gui","mao"],r:["noItem"],x:0.83,d:2},
 {b:"bai",m:["pangolin","fox"],r:["wrongHeal"],x:0.67,d:2},
 {b:"hu",b2:"huangfeng",m:["diao"],r:[],x:0.43,d:5},
 {b:"baigu",m:["kulou","kulou"],r:["main:bj"],x:0.6,d:3},
 {b:"qingshi",m:["gui","mao"],r:["el:木金"],x:1.07,d:3},
 {b:"honghai",m:["huoyun","huoyun"],r:["regen"],x:0.63,d:3},
 {b:"tuolong",m:["jiaobing","xiejiang"],r:["t15"],x:0.85,d:3},
 {b:"yinjiao",p:["jinjiao"],m:["chanchu"],r:["noHair"],x:0.81,d:8},
 {b:"dujiao",m:["niutou","gui"],r:["sh5"],x:0.91,d:4},
 {b:"xiezi",m:["xieji","yuhu"],r:["cap:2"],x:0.83,d:4},
 {b:"linggan",m:["liyu","jiaobing"],r:["hard"],x:0.8,d:4},
 {b:"bailu",m:["lujiao","liyu"],r:["atk20"],x:1.03,d:4},
 {b:"niumo",p:["tieshan"],m:["yuhu"],r:["main:bl"],x:1.08,d:10},
 {b:"laoshu",m:["shuyi","shuyi"],r:["noSF"],x:1.19,d:5},
 {b:"baozi",m:["baobing","baobing"],r:["wrongHurt"],x:1.09,d:5},
 {b:"saitaisui",m:["huoyun","fox"],r:["hard","t20"],x:1.0,d:5},
 {b:"dapeng",m:["xiaozuan","xiangdun"],r:["noMon"],x:1.37,d:5},
 {b:"huli",p:["luli","yangli"],m:[],r:["noItem","hard"],x:1.03,d:15}
]];
const TW_RULE={warm:["暖身層","沒有特殊規則，先熟悉塔裡的戰鬥。"],noItem:["不能用道具","「道具・戰術」裡的道具不能用（戰術照常可以換）。"],
 t20:["每題限時 20 秒","時間到就算答錯。"],t15:["每題限時 15 秒","時間到就算答錯。"],regen:["魔王每回合回血","每回合結束，魔王回 5% 血。"],
 hard:["只出難題","有難題時只抽難題。本層可用範圍沒有難題時，會從同一範圍借用其他難度。"],wrongHeal:["答錯魔王回血","每答錯一題，魔王回 10% 血。"],noHair:["毫毛封印","救命毫毛不能用，主角倒下就失敗。"],
 sh5:["妖氣盾 5 格","魔王的妖氣盾從 3 格變成 5 格。"],noSF:["不能帶守護神","神佛加持關閉。"],noMon:["只能帶四師徒","不能帶收服的妖怪當隊友。"],
 atk20:["魔王攻擊 +20%","魔王的攻擊和大招都提高 20%。"],wrongHurt:["答錯全隊扣血","每答錯一題，全隊扣 10% 最大血量（不會扣到倒下）。"]};
const twRuleInfo=r=>{const [k,v]=r.split(":");
  if(k==="el")return [`屬性限定：${[...v].join("、")}`,`隊友只能帶${[...v].join("、")}屬性（主角不限）。`];
  if(k==="main")return [`主角限定：${CH[v].s}`,`這一層只能用${CH[v].n}當主角。`];
  if(k==="cap")return [`只能帶 ${v} 位隊友`,`隊伍最多主角＋${v} 位隊友。`];
  return TW_RULE[k]||[r,""]};
/* 台北時間的月份 "2026-12"；hasTW：這一關是塔，k 規則是否生效；twV：帶參數的規則值 */
const towerMonth=(t=Date.now())=>{const d=new Date(t+8*36e5);return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0")};
const towerSet=(m=towerMonth())=>{const [y,mo]=m.split("-").map(Number);return TOWER_SETS[(y*12+mo)%TOWER_SETS.length]}; /* 2026-12 是 A 組，之後每月輪流 */
const twR=k=>!!(stage&&stage.tower&&stage.rules.some(r=>r===k||r.startsWith(k+":")));
const twV=k=>{const r=stage&&stage.tower&&stage.rules.find(x=>x.startsWith(k+":"));return r?r.slice(k.length+1):""};
const twGuard=f=>f%5===0;
const towerStage=(f,m=towerMonth())=>{const v=towerSet(m)[f-1],home=STAGES.find(s=>s.boss===v.b)||STAGES[0];
  const names=[v.b,...(v.b2?[v.b2]:[])].map(k=>BOSS[k].n).concat((v.p||[]).map(k=>PARTNER[k].n));
  const short=n=>n.replace(/大王|大仙|魔君|元聖|金翅鵰|國丈|夫人|公主|精$|怪$/,"");
  return {id:"tw"+f,tower:true,floor:f,month:m,vol:TOWER_VOL,nan:[TOWER_NAN,TOWER_NAN],name:`鎮妖塔・第 ${f} 層`,bg:home.bg,boss:v.b,boss2:v.b2,partner:v.p,mini:v.m.slice(),mult:v.x,rules:v.r.slice(),dan:v.d,
    iname:names.join("・").length>9?names.map(short).join("・"):undefined,pre:[],post:[]}};

/* ---------- 2026-12-04 關卡考驗：依原著情節，每關一條戰鬥考驗（只在 32 關一般關卡，卷末試煉、鎮妖塔不套用）。使用者選「讓關卡變難」，所以沒有調低魔王倍率。
   start 開戰全隊損血；wheal 答錯魔王回血；whurt 答錯全隊損血；wmor 答錯士氣多扣；t 每題限時秒數；noItem 前幾回合不能用道具；noSF 不能帶守護神；
   dot 每回合全隊損血；poison 每回合隨機一位損血；regen 魔王每回合回血；burst [每幾回合,全隊損血]；smash [每幾回合,一位重擊]；rage [每幾回合,魔王攻擊+]；
   rise [剩多少血,回多少血,喊話] 一次；lone 前幾回合隊友不能出手；suck [機率,回合] 答錯時一位隊友被收走；grab [每幾回合,回合] 一位隊友被捲走；elAtk [屬性(空字串＝全隊、!水＝水以外),攻擊倍率]；call 小妖全滅後每幾回合叫回 ---------- */
const KAO={
 1:{n:"雙叉嶺陷坑",d:"唐僧一行跌進陷坑：開戰時全隊損 10% 血。",start:.1},
 2:{n:"山君饞肉",d:"隨從被妖怪吃掉：每答錯一題，魔王回 5% 血。",wheal:.05},
 3:{n:"夜路難行",d:"摸黑趕路：每題限時 30 秒，時間到算答錯。",t:30},
 4:{n:"六賊纏身",d:"眼耳鼻舌身意亂心：答錯時士氣多扣 1。",wmor:1},
 5:{n:"觀音院大火",d:"禪院起火：每回合結束，全隊損 3% 血。",dot:.03},
 6:{n:"袈裟被盜",d:"寶物被偷：前 2 回合不能用道具。",noItem:2},
 7:{n:"金蟬脫殼",d:"虎先鋒剝皮脫身：魔王第一次剩 30% 血以下時，回 15% 血。",rise:[.3,.15,"金蟬脫殼！"]},
 8:{n:"三昧神風",d:"神風吹傷眼睛：每題限時 30 秒，時間到算答錯。",t:30},
 9:{n:"屍魔三變",d:"白骨精一再變化：魔王第一次剩 20% 血以下時，化身再起回 30% 血。",rise:[.2,.3,"化身再起！"]},
 10:{n:"孤立無援",d:"唐僧被變成老虎、師徒分散：前 2 回合隊友不能出手。",lone:2},
 11:{n:"叫名收人",d:"紫金紅葫蘆：答錯時有一半機率，一位隊友被收進葫蘆 2 回合。",suck:[.5,2]},
 12:{n:"井底陰寒",d:"下井撈國王：每回合結束，全隊損 2% 血。",dot:.02},
 13:{n:"三昧真火",d:"凡水澆不熄：每回合結束，全隊損 3% 血。",dot:.03},
 14:{n:"黑河湧浪",d:"水裡難施展：水屬性以外的隊員攻擊 −20%。",elAtk:["!水",.8]},
 15:{n:"鬥法比快",d:"車遲國鬥法：每題限時 20 秒，時間到算答錯。",t:20},
 16:{n:"冰封河面",d:"通天河結冰：每回合結束，全隊損 2% 血。",dot:.02},
 17:{n:"金剛琢",d:"兵器法寶全被套走：整場不能用道具。",noItem:99},
 18:{n:"倒馬毒樁",d:"蠍尾毒針：每回合結束，隨機一位隊員中毒損 8% 血。",poison:.08},
 19:{n:"真假難辨",d:"分不清真假：每答錯一題，誤傷自己人，全隊損 5% 血。",whurt:.05},
 20:{n:"火焰山",d:"八百里火焰：每回合結束，全隊損 3% 血。",dot:.03},
 21:{n:"佛寶之光",d:"偷來的舍利放光：魔王每回合回 2% 血。",regen:.02},
 22:{n:"假雷音",d:"假佛祖坐鎮：不能帶守護神。",noSF:1},
 23:{n:"紫金鈴",d:"搖鈴放火、放煙、放沙：每 3 回合全隊損 8% 血。",burst:[3,.08]},
 24:{n:"千眼金光",d:"金光罩頂：每題限時 25 秒，時間到算答錯。",t:25},
 25:{n:"象鼻捲人",d:"長鼻一捲：每 3 回合捲住一位隊友，下一回合不能出手。",grab:[3,1]},
 26:{n:"城中皆妖",d:"小妖全滅後，魔王每回合結束時叫回 1 隻。",call:1},
 27:{n:"妖術延壽",d:"國丈的延壽妖術：魔王每回合回 3% 血。",regen:.03},
 28:{n:"無底深洞",d:"老鼠精鑽洞：魔王第一次剩 30% 血以下時，遁入深洞回 20% 血。",rise:[.3,.2,"遁入深洞！"]},
 29:{n:"隱霧濃霧",d:"霧裡看不清：我方攻擊 −15%。",elAtk:["",.85]},
 30:{n:"九頭齊吼",d:"九個頭輪流發威：每 3 回合魔王攻擊 +10%。",rage:[3,.1]},
 31:{n:"犀角三辟",d:"辟寒、辟暑的犀角：水、火屬性隊員攻擊減半。",elAtk:["水火",.5]},
 32:{n:"搗藥杵",d:"玉兔的搗藥杵：每 3 回合重擊一位隊員，損 15% 血。",smash:[3,.15]}};
const kaoOf=st=>st&&!st.tower&&!st.trial?KAO[st.id]||null:null;
const kao=k=>{const o=kaoOf(stage);return o?o[k]:undefined};
const kaoHurt=(list,r)=>{list.filter(p=>p.hp>1).forEach(p=>{const d=Math.max(1,Math.round(p.max*r));p.hp=Math.max(1,p.hp-d);floatNum(p,d)})}; /* 考驗造成的傷害不會直接讓人倒下 */
const kaoRise=async()=>{const r=kao("rise");if(!r||stats.kaoRose)return;const b=foes.find(f=>f.boss&&!f.partner&&f.hp>0&&f.hp<=f.max*r[0]);if(!b)return;
  stats.kaoRose=1;const h=Math.round(b.max*r[1]);b.hp=Math.min(b.max,b.hp+h);floatNum(b,"+"+h,"heal");sparks(elOf(b),"#b070ff",10,60);bubble(b,r[2]);update();banner("考驗・"+kao("n"),true,1200);await sleep(900)};
/* 小牌位置：電腦版魔王血條浮在戰場左上，小牌就貼在血條正下方（右上角是隊伍框）；手機版血條不在戰場上，小牌留在 CSS 的右上角 */
const kaoPlace=()=>{const tg=$("kaotag"),bb=$("bossbar");if(!tg||tg.hidden||typeof getComputedStyle!=="function")return;tg.style.top=tg.style.left=tg.style.right="";
  if(getComputedStyle(bb).position!=="absolute")return;const st=$("stage").getBoundingClientRect(),r=bb.getBoundingClientRect();if(!r.height)return;
  tg.style.top=(r.bottom-st.top+6)+"px";tg.style.left=(r.left-st.left)+"px";tg.style.right="auto"};
addEventListener("resize",()=>kaoPlace());
const kaoSeal=(c,n,msg)=>{c.kaoTo=round+n-1;bubble(c,msg);update()};
const kaoEnd=async()=>{const o=kaoOf(stage);if(!o)return;const live=party.filter(p=>p.hp>0);let hit=false;
  if(o.dot){kaoHurt(live,o.dot);hit=true}
  if(o.poison){const t=live.filter(p=>p.hp>1);if(t.length){kaoHurt([t[Math.floor(Math.random()*t.length)]],o.poison);hit=true}}
  if(o.regen)liveBosses().forEach(b=>{if(b.hp<b.max){const h=Math.round(b.max*o.regen);b.hp=Math.min(b.max,b.hp+h);floatNum(b,"+"+h,"heal")}});
  if(o.burst&&round%o.burst[0]===0){kaoHurt(live,o.burst[1]);banner(o.n+"！",true,1200);hit=true}
  if(o.smash&&round%o.smash[0]===0){const t=live.filter(p=>p.hp>1);if(t.length){const x=t[Math.floor(Math.random()*t.length)];kaoHurt([x],o.smash[1]);bubble(x,o.n+"！");hit=true}}
  if(o.rage&&round%o.rage[0]===0)liveBosses().forEach(b=>{b.atk=Math.round(b.atk*(1+o.rage[1]));if(b.sp&&b.sp.dmg)b.sp={...b.sp,dmg:Math.round(b.sp.dmg*(1+o.rage[1]))};bubble(b,"攻擊 +"+Math.round(o.rage[1]*100)+"%")});
  if(o.grab&&round%o.grab[0]===0){const t=allies.filter(c=>c.hp>0);if(t.length){const x=t[Math.floor(Math.random()*t.length)];x.kaoTo=round+o.grab[1];bubble(x,"被捲住了！")}}
  update();if(hit)await sleep(500)};

/* ---------- 數值公式：血量、攻擊都由這裡算出，不再手填 ----------
   目標：一場約 6～8 回合（設計目標，非目前實測結果）。目前魔王基礎血量 740、攻擊 68，再依難數與關卡倍率計算。 */
const BAL={
  bossHP:740, bossAtk:68, hpGrow:.05, atkGrow:.03,          // 魔王：第 n 難 ×(1＋成長率×(n−1))；2026-11-26 為了讓學生有壓力，血 800→880、攻 46→72；加入被動、絕技、丹藥後又變簡單，同日再調成血 800、攻 80；攻擊改成要答易題後（答錯照三懲罰），再調成血 740、攻 68
  mainEase:.9,                                              // 2026-12-28 一般主線的魔王、中頭目、搭檔、小妖血量與攻擊 ×0.9：全隊集火上線後變難，調回集火前的勝率；試煉、鎮妖塔、大雷音寺不變
  mini:{shield:{hp:.3,atk:.45},raid:{hp:.22,atk:.62},heal:{hp:.22,atk:.45}}, // 小妖＝魔王的比例（同日一起加強）
  baseHP:320, role:{坦克:1.2,平衡:1.05,攻擊:1,速度:.9},     // 我方血量＝320×定位倍率
  lvUp:.2, mstUp:.1,                                        // 每往後一卷，血量與攻擊乘 1.2；熟練度每多一顆星加基礎值的 10%
  betray:.15,                                               // 窩裡反：隊上每多 1 隻收服的妖怪，每次行動的反叛機率 +15%
  gourdHP:.2, gourdHi:.8, gourdLo:.6, gourdOne:.85, gourdFail:.05, // 紫金葫蘆：魔王血量 20% 以下才能用；答對後的收服率依血量 60%（剛到 20%）～80%（快沒血），剩 1 滴血 85%（2026-11-29 使用者指定）；收服失敗魔王回 5% 血
  loyal:.05                                                 // 熟練度每多 1 顆星，該妖怪的反叛機率 −5%（越熟越忠心）
};
const ROLE={wk:"攻擊",bj:"坦克",ss:"平衡",bl:"速度",atk:"攻擊",brk:"坦克",sup:"平衡",dis:"速度"};
/* stars 包含覺醒星；4 星只會出現在熟練度 3 星且已覺醒的妖怪身上。 */
const betrayRate=(n,stars=1)=>{
  if(stars===4)return 0;
  return Math.max(0,Math.min(1,BAL.betray*n-BAL.loyal*(stars-1)));
};
const partyLv=()=>Math.max(0,((stage&&stage.vol)||1)-1); /* 依出戰卷數計算；第二卷 ×1.2、第三卷 ×1.44；重玩前卷依前卷倍率 */
const lvMul=()=>Math.pow(1+BAL.lvUp,partyLv());
const bossHP=n=>BAL.bossHP*(1+BAL.hpGrow*(n-1));
const bossAtk=n=>BAL.bossAtk*(1+BAL.atkGrow*(n-1));

/* ---------- 題庫 ---------- */
/* ---------- 題庫：內建題庫（老師的 Excel「內建題庫.xlsx」，建置時嵌入）＋老師在這台電腦匯入的題庫 ----------
   2026-11-27 使用者改方針：拿掉成語元素，所有題目都來自老師自己的題庫（不再有成語自動出題、內建成語題、內建典故題）。
   難度對應（2026-12-09 拿掉攻擊、收服改易題）：易＝防禦蓄氣、紫金葫蘆收服；中＝揭露弱點（優先用老師匯入的典故題）、招式（蓄力 0～2 格）、神佛法術；難＝招式蓄滿 3 格、絕技、全隊合擊。錯題練習使用原錯題，不限難度；缺題時依 draw 的順序借用其他難度。 */
let DEFAULT_BANK={};
const BUILTIN_XLSX="__BUILTIN_XLSX__"; /* 空字串＝還沒放老師的題庫 */
const XLSX_TEMPLATE="__XLSX__";
const LV={"基本":"e","進階":"m","挑戰":"h"};
const BANK_KEY="xiyou-bank-v1";
let classBank=null;
let EASY=[],MED=[],HARD=[],LORE={},bankInfo={};
/* 圖片題（2026-12-03）：題庫的「圖片」可以是雲端圖片 /api/img/…、https 網址，或本機匯入時的 data: 圖片。
   data: 圖片很長，題目裡只記短代號 #…（存檔、錯題本也只存代號），實際圖片放在 IMG_LOCAL。 */
const IMG_LOCAL={};
const imgRef=v=>{const s=String(v||"").trim();if(!s)return "";
  if(s.startsWith("data:image/")){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);const k="#"+(h>>>0).toString(36)+s.length.toString(36);IMG_LOCAL[k]=s;return k}
  return /^(https?:\/\/|\/api\/img\/)\S+$/i.test(s)?s:""};
const imgSrc=r=>r&&r[0]==="#"?IMG_LOCAL[r]||"":r||"";
/*__VEIL__*/
/*__QUESTION_ORDER__*/
/* 圖片題沿用既有順序規則。文字題的 ord 記錄原選項順序，供重排後的解析比對。 */
const LETTER_RE=/（[ＡＢＣＤA-D]）|\([A-D]\)/;
const CH_AV={wk:"art/av-wukong.webp",bj:"art/av-bajie.webp",ss:"art/av-shaseng.webp",bl:"art/av-bailongma.webp"};
const toQ=x=>{const a=String(x.答案).trim(),w=x.錯誤選項.map(o=>String(o).trim()),ex=String(x.解析||"").trim(),p=x.答案位置;
  const q={q:String(x.題目).trim(),a:[a,...w],t:String(x.成語||"").trim(),x:ex,img:imgRef(x.圖片)};if(x.單元)q.u=String(x.單元).trim();
  if(!q.img||LETTER_RE.test(ex)){const ordered=originalOptionOrder(q.a,p);if(ordered)q.ord=ordered}
  return q};
/* 檢查匯入的題庫，回傳錯誤訊息清單（中文） */
const checkBank=d=>{
  const err=[],str=v=>typeof v==="string"&&v.trim()!=="";
  if(!d||typeof d!=="object"||Array.isArray(d))return ["整個檔案要是一個 { } 物件。"];
  if(!d.成語&&!d.題目&&!d.典故)return ["找不到「成語」「題目」「典故」任何一項。"];
  if(d.成語!==undefined&&!Array.isArray(d.成語))err.push("「成語」要是一個 [ ] 清單。");
  (Array.isArray(d.成語)?d.成語:[]).forEach((x,i)=>{if(!x||!str(x.成語)||!str(x.意思))err.push(`成語第 ${i+1} 筆：要有「成語」和「意思」。`)});
  if(d.題目!==undefined&&!Array.isArray(d.題目))err.push("「題目」要是一個 [ ] 清單。");
  (Array.isArray(d.題目)?d.題目:[]).forEach((x,i)=>{const n=`題目第 ${i+1} 題`;
    if(!x){err.push(n+"：內容是空的。");return}
    if(!LV[x.難度])err.push(`${n}：「難度」只能填 基本、進階、挑戰。`);
    if(!str(x.題目))err.push(`${n}：缺少「題目」。`);
    if(!str(x.答案))err.push(`${n}：缺少「答案」。`);
    if(!Array.isArray(x.錯誤選項)||x.錯誤選項.length<1||x.錯誤選項.length>5||!x.錯誤選項.every(str))err.push(`${n}：「錯誤選項」要是 1～5 個文字的清單（建議 3 個）。`);
    else if(x.錯誤選項.map(o=>o.trim()).includes(String(x.答案).trim()))err.push(`${n}：錯誤選項裡出現了正確答案。`);
    if(x.圖片!==undefined&&typeof x.圖片!=="string")err.push(`${n}：「圖片」格式不對。`);
    if(x.答案位置!==undefined&&!(Number.isInteger(x.答案位置)&&x.答案位置>=0&&x.答案位置<=5))err.push(`${n}：「答案位置」格式不對。`)});
  if(d.典故!==undefined){if(typeof d.典故!=="object"||Array.isArray(d.典故))err.push("「典故」要是 { 魔王名稱: [ ... ] } 的格式。");
    else Object.entries(d.典故).forEach(([n,arr])=>{if(!Array.isArray(arr)){err.push(`典故「${n}」要是一個 [ ] 清單。`);return}
      arr.forEach((x,i)=>{if(!x||!str(x.題目)||!str(x.答案)||!Array.isArray(x.錯誤選項)||!x.錯誤選項.length||!x.錯誤選項.every(str))err.push(`典故「${n}」第 ${i+1} 題：要有「題目」「答案」「錯誤選項」。`)})})}
  return err;
};
/* ===== Excel 題庫（和「題庫轉換器」範本同格式：題號 題目 選項A～D 答案 解析 單元 題型 難易度 出處 狀態） ===== */
const XNORM=v=>String(v??"").normalize("NFKC").replace(/[\s()（）\[\]【】：:._\-]/g,"").toUpperCase();
const XALIAS={stem:["題目","題幹","問題","STEM","QUESTION"],A:["選項A","A","選項1","選項一","OPTIONA"],B:["選項B","B","選項2","選項二","OPTIONB"],C:["選項C","C","選項3","選項三","OPTIONC"],D:["選項D","D","選項4","選項四","OPTIOND"],
  answer:["答案","正確答案","正解","ANSWER"],expl:["解析","說明","詳解","解答說明","EXPLANATION"],unit:["單元","課次","課別","範圍","UNIT"],cat:["題型","類型","題目類型","CATEGORY"],
  diff:["難易度","難度","DIFFICULTY"],img:["圖片","附圖","圖","圖片網址","IMAGE","PICTURE"],status:["狀態","STATUS"],idiom:["成語","IDIOM"],mean:["意思","解釋","意義","MEANING"]};
const XLOOK={};Object.entries(XALIAS).forEach(([k,a])=>a.forEach(n=>XLOOK[XNORM(n)]=k));
const XDIFF={"易":"基本","簡單":"基本","容易":"基本","低":"基本","EASY":"基本","E":"基本","1":"基本","中":"進階","普通":"進階","中等":"進階","適中":"進階","MEDIUM":"進階","M":"進階","2":"進階","難":"挑戰","困難":"挑戰","高":"挑戰","HARD":"挑戰","H":"挑戰","3":"挑戰","基本":"基本","進階":"進階","挑戰":"挑戰"};
const xAns=v=>{const s=XNORM(v);if("ABCD".includes(s)&&s.length===1)return "ABCD".indexOf(s);if(/^[1-4]$/.test(s))return +s-1;const i="甲乙丙丁".indexOf(s);return s.length===1?i:-1};
/* 把多個工作表（每個是二維陣列）轉成遊戲內部題庫；回傳 {data, warn, cnt} */
const rowsToBank=sheets=>{
  const data={成語:[],題目:[],典故:{}},warn=[],issues=[],imageLinks=[];let found=false,skipped=0;
  const rejectRow=message=>{issues.push(message);warn.push(message)};
  sheets.forEach(({name,rows,imgs})=>{
    let hr=-1,cols={},partial=false;
    rows.slice(0,15).forEach((row,r)=>{if(hr>=0)return;const m={};row.forEach((v,c)=>{const k=XLOOK[XNORM(v)];if(k&&!(k in m))m[k]=c});
      if("stem" in m&&["A","B","C","D"].some(k=>k in m))partial=true;
      if(("stem" in m&&"answer" in m)||("idiom" in m&&"mean" in m)){hr=r;cols=m}});
    if(hr<0){if(partial)rejectRow(`「${name}」找不到「答案」欄。`);return}found=true;
    const get=(row,k)=>k in cols?String(row[cols[k]]??"").trim():"";
    const questionNo=rows[hr].findIndex(value=>["題號","題次","NO"].includes(XNORM(value)));
    for(const index of Object.keys(imgs||{}))if(+index>=rows.length)rejectRow(`「${name}」第 ${+index+1} 列有附圖，但沒有題目。`);
    rows.slice(hr+1).forEach((row,i)=>{const where=`「${name}」第 ${hr+2+i} 列${row[questionNo]?`（題號 ${row[questionNo]}）`:""}`;
      if(!("stem" in cols)){const cy=get(row,"idiom"),mn=get(row,"mean");if(!cy&&!mn)return;
        if(!cy||!mn){rejectRow(`${where}：成語和意思都要填。`);return}data.成語.push({成語:cy,意思:mn});return}
      const stem=get(row,"stem"),op=["A","B","C","D"].map(k=>get(row,k));
      const pic=imgs&&imgs[hr+1+i],url=get(row,"img");
      if(["待審","REVIEW","停用","暫停","範例"].includes(XNORM(get(row,"status")))){skipped++;return}
      if(!stem&&!op.some(Boolean)){
        if(pic||url||get(row,"answer"))rejectRow(`${where}：沒有題目。附圖要貼在題目的同一列。`);
        return;
      }
      const p=[],ai=xAns(get(row,"answer"));
      if(!stem)p.push("沒有題目");
      if(op.some(o=>!o))p.push("選項有空白");else if(new Set(op).size!==4)p.push("選項內容重複");
      if(ai<0)p.push(`答案「${get(row,"answer")}」看不懂（請填 A～D 或 1～4）`);
      if(pic?.n>1)p.push(`有 ${pic.n} 張圖片，請合成一張再貼入`);
      else if(pic&&!pic.src)p.push("圖片讀不到，請換成可開啟的 PNG 或 JPG");
      if(url&&!/^https?:\/\/\S+$/i.test(url))p.push("圖片欄請貼入圖片或填寫完整網址");
      if(pic&&url)p.push("同時填了圖片網址和附圖，請保留其中一種");
      if(!pic&&!url&&op.some(o=>/^[（(][A-DＡ-Ｄ][）)]$/.test(o)))p.push("選項只有代號，請附上選項圖");
      if(p.length){rejectRow(`${where}：${p.join("、")}。`);return}
      const dv=get(row,"diff");let lv=XDIFF[XNORM(dv)];if(!lv){if(dv)warn.push(`${where}：難易度「${dv}」看不懂，先當成「中」。`);lv="進階"}
      const q={難度:lv,題目:stem,答案:op[ai],錯誤選項:op.filter((_,j)=>j!==ai)},ex=get(row,"expl");
      if(pic)q.圖片=pic.src;
      else if(url){q.圖片=url;imageLinks.push({where,url})}
      q.解析=ex||`正確答案是 ${"ABCD"[ai]}：${op[ai]}。`;q.答案位置=ai;{const u=get(row,"unit");if(u)q.單元=u}
      if(XNORM(get(row,"cat"))==="典故"){const b=get(row,"unit");
        if(!Object.values(BOSS).some(x=>x.n===b)){warn.push(`${where}：典故題的「單元」要填魔王名字（${Object.values(BOSS).map(x=>x.n).join("、")}），已當成一般題目。`);data.題目.push(q)}
        else (data.典故[b]=data.典故[b]||[]).push(q);return}
      data.題目.push(q)})});
  if(!data.成語.length)delete data.成語;if(!Object.keys(data.典故).length)delete data.典故;
  return {data,warn,issues,imageLinks,skipped,found,cnt:{q:data.題目?.length||0,idi:data.成語?.length||0,lore:Object.values(data.典故||{}).flat().length}};
};
/* 圖片縮小成最長邊 1280 px 的 webp（瀏覽器不支援 webp 時用 jpg），透明底補白 */
const IMG_MIME={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",webp:"image/webp",bmp:"image/bmp"};
const shrinkImg=async blob=>{try{const bm=await createImageBitmap(blob),k=Math.min(1,1280/Math.max(bm.width,bm.height)),c=document.createElement("canvas");
  c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(bm,0,0,c.width,c.height);if(bm.close)bm.close();
  let d=c.toDataURL("image/webp",.85);if(!d.startsWith("data:image/webp"))d=c.toDataURL("image/jpeg",.88);return d}catch(e){return ""}};
/* 讀 .xlsx（zip 檔）：只用瀏覽器內建的解壓縮，不需外部程式 */
const readXlsx=async buf=>{
  const u=new Uint8Array(buf),dv=new DataView(buf),td=new TextDecoder();
  let e=u.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw new Error("這不是 Excel（.xlsx）檔");
  const files={};let p=dv.getUint32(e+16,true);const cnt=dv.getUint16(e+10,true);
  for(let i=0;i<cnt;i++){const m=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
    files[td.decode(u.subarray(p+46,p+46+nl))]={m,cs,lo};p+=46+nl+xl+cl}
  const bin=async n=>{const f=files[n];if(!f)return null;const s=f.lo+30+dv.getUint16(f.lo+26,true)+dv.getUint16(f.lo+28,true),raw=u.slice(s,s+f.cs);
    if(f.m===0)return raw;
    return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer())};
  const get=async n=>{const b=await bin(n);return b&&td.decode(b)};
  const X=s=>new DOMParser().parseFromString(s,"application/xml");
  /* 圖片題（2026-12-03）：讀出貼在工作表上的圖片（浮動圖片，以左上角所在的列為準）和 Excel 365「放在儲存格內」的圖片 */
  const RNS="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const xPath=(from,tg)=>{if(tg.startsWith("/"))return tg.slice(1);const ps=from.split("/");ps.pop();for(const s of tg.split("/")){if(s==="..")ps.pop();else if(s&&s!==".")ps.push(s)}return ps.join("/")};
  const relsOf=async path=>{const i=path.lastIndexOf("/"),x=await get(path.slice(0,i)+"/_rels/"+path.slice(i+1)+".rels"),m={};
    if(x)[...X(x).getElementsByTagName("Relationship")].forEach(r=>m[r.getAttribute("Id")]={t:xPath(path,r.getAttribute("Target")||""),type:r.getAttribute("Type")||"",ext:r.getAttribute("TargetMode")==="External"});return m};
  const mediaCache={};
  const media=async path=>{if(!path)return "";if(path in mediaCache)return mediaCache[path];const mime=IMG_MIME[(path.split(".").pop()||"").toLowerCase()];let out="";
    if(mime){const b=await bin(path);if(b)out=await shrinkImg(new Blob([b],{type:mime}))}return mediaCache[path]=out};
  let rich=null;
  const rvx=await get("xl/richData/rdrichvalue.xml");
  if(rvx){const rvp="xl/richData/richValueRel.xml",rr=await relsOf(rvp),relx=await get(rvp);
    const relIds=relx?[...X(relx).getElementsByTagNameNS("*","rel")].map(e=>e.getAttributeNS(RNS,"id")||e.getAttribute("r:id")):[];
    const stx=await get("xl/richData/rdrichvaluestructure.xml"),structs=stx?[...X(stx).getElementsByTagNameNS("*","s")].map(s=>[...s.getElementsByTagNameNS("*","k")].map(k=>k.getAttribute("n"))):[];
    const rvs=[...X(rvx).getElementsByTagNameNS("*","rv")].map(rv=>{const ks=structs[+rv.getAttribute("s")]||[];let ki=ks.indexOf("_rvRel:LocalImageIdentifier");if(ki<0)ki=0;
      const v=rv.getElementsByTagNameNS("*","v")[ki],id=relIds[+(v&&v.textContent)];return id&&rr[id]&&!rr[id].ext?rr[id].t:""});
    let vmMap=null;const mdx=await get("xl/metadata.xml");
    if(mdx){const md=X(mdx),rvb=[...md.getElementsByTagNameNS("*","rvb")].map(e=>+e.getAttribute("i")),vm=md.getElementsByTagNameNS("*","valueMetadata")[0];
      if(vm)vmMap=[...vm.getElementsByTagNameNS("*","bk")].map(bk=>{const rc=bk.getElementsByTagNameNS("*","rc")[0],v=rc?+rc.getAttribute("v"):-1;return rvb.length?rvb[v]:v})}
    rich=k=>rvs[vmMap?vmMap[k-1]:k-1]||""}
  const ssx=await get("xl/sharedStrings.xml"),ss=ssx?[...X(ssx).getElementsByTagName("si")].map(si=>[...si.getElementsByTagName("t")].map(t=>t.textContent).join("")):[];
  const rels={};[...X(await get("xl/_rels/workbook.xml.rels")||"<r/>").getElementsByTagName("Relationship")].forEach(r=>rels[r.getAttribute("Id")]=r.getAttribute("Target"));
  const out=[];
  for(const sh of X(await get("xl/workbook.xml")).getElementsByTagName("sheet")){
    const name=sh.getAttribute("name");let t=rels[sh.getAttribute("r:id")]||"";t=t.startsWith("/")?t.slice(1):"xl/"+t;
    const xml=await get(t);if(!xml)continue;const rows=[],pics={};
    const addPic=(ri,path)=>{(pics[ri]=pics[ri]||[]).push(path)};
    for(const r of Object.values(await relsOf(t)))if(/\/drawing$/.test(r.type)){const dx=await get(r.t);if(!dx)continue;const dr=await relsOf(r.t),D=X(dx);
      for(const a of [...D.getElementsByTagNameNS("*","twoCellAnchor"),...D.getElementsByTagNameNS("*","oneCellAnchor")]){
        const fr=a.getElementsByTagNameNS("*","from")[0],row=fr&&fr.getElementsByTagNameNS("*","row")[0],bl=a.getElementsByTagNameNS("*","blip")[0];if(!row||!bl)continue;
        const m=dr[bl.getAttributeNS(RNS,"embed")||bl.getAttribute("r:embed")];addPic(+row.textContent,m&&!m.ext?m.t:"")}}
    for(const r of X(xml).getElementsByTagName("row")){const ri=+r.getAttribute("r")-1,row=[];
      for(const c of r.getElementsByTagName("c")){const ref=c.getAttribute("r")||"",col=[...ref.replace(/\d/g,"")].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1,ty=c.getAttribute("t"),v=c.getElementsByTagName("v")[0];
        let val=ty==="s"?ss[+(v&&v.textContent)]:ty==="inlineStr"?[...c.getElementsByTagName("t")].map(x=>x.textContent).join(""):v?v.textContent:"";
        if(rich&&c.getAttribute("vm")){const pth=rich(+c.getAttribute("vm"));if(pth){addPic(ri,pth);val=""}}
        if(col>=0)row[col]=val??""}
      rows[ri]=row}
    const imgs={};for(const [ri,ps] of Object.entries(pics))imgs[ri]={src:ps.length===1?await media(ps[0]):"",n:ps.length};
    out.push({name,rows:Array.from(rows,r=>r?Array.from(r,v=>v??""):[]),imgs})}
  return out.filter(s=>s.name!=="填寫說明");
};
const loadBank=()=>{
  let imp=classBank;
  if(!imp)try{
    const deviceBank=JSON.parse(localStorage.getItem(BANK_KEY));
    if(deviceBank?.cloud)localStorage.removeItem(BANK_KEY); /* 舊版把班級題庫混存在本機匯入欄位 */
    else imp=deviceBank;
  }catch(e){}
  if(imp&&checkBank(imp.data).length)imp=null;
  const parts=[];if(!imp||imp.mode!=="replace")parts.push(DEFAULT_BANK);if(imp)parts.push(imp.data);
  EASY=[];MED=[];HARD=[];LORE={};
  parts.forEach(p=>{(p.題目||[]).forEach(x=>{const k=LV[x.難度];(k==="e"?EASY:k==="m"?MED:HARD).push(toQ(x))});
    Object.entries(p.典故||{}).forEach(([n,arr])=>{LORE[n]=(LORE[n]||[]).concat(arr.map(toQ))})});
  const hasB=!!(DEFAULT_BANK.題目||DEFAULT_BANK.典故);
  bankInfo={src:imp&&imp===classBank?"班級題庫":!imp?(hasB?"內建題庫":"（還沒有題庫）"):imp.mode==="replace"||!hasB?"只用這台電腦匯入的題庫":"內建＋這台電腦匯入的題庫",at:imp&&imp.at,e:EASY.length,m:MED.length,h:HARD.length,lore:Object.values(LORE).reduce((n,a)=>n+a.length,0)};
  pools=null;
};
let pools=null;
loadBank();
const bankEmpty=()=>!EASY.length&&!MED.length&&!HARD.length;
/* 開頁時解析嵌入的老師 Excel，成為內建題庫 */
const bankReady=(async()=>{
  if(!BUILTIN_XLSX)return;
  try{const bin=Uint8Array.from(atob(BUILTIN_XLSX),c=>c.charCodeAt(0));const r=rowsToBank(await readXlsx(bin.buffer));DEFAULT_BANK=r.data;loadBank()}
  catch(e){console.error("內建題庫讀取失敗",e)}
})();
const QUESTION_LEVELS={e:"易題",m:"中題",h:"難題"};
const QUESTION_ORDER={e:["e","m","h"],m:["m","e","h"],h:["h","m","e"]};
const questionId=q=>wrongStamp(JSON.stringify([q.q,q.a[0],q.img||""]));
const questionRounds=value=>value&&typeof value==="object"&&!Array.isArray(value)?value:{};
const validQuestionRound=r=>r&&Number.isSafeInteger(r.round)&&r.round>=0&&Array.isArray(r.seen);
function mergeQuestionRounds(remote,local){
  const merged={...questionRounds(local)};
  for(const [key,other] of Object.entries(questionRounds(remote))){
    if(!validQuestionRound(other))continue;
    const here=merged[key];
    if(!validQuestionRound(here)||other.round>here.round)merged[key]=other;
    else if(other.round===here.round){
      // 同一輪合併雙方已出的題；下一輪不能再混回前一輪。
      const seen=Array.from({length:Math.max(here.seen.length,other.seen.length)},(_,i)=>
        ((here.seen[i]||0)|(other.seen[i]||0))>>>0);
      merged[key]={...here,seen};
    }
  }
  return merged;
}
function questionPool(source){
  // 依題目內容排序，同一批題換列序或難度仍使用相同輪次。
  const byLevel=Object.fromEntries(Object.keys(QUESTION_LEVELS).map(level=>[
    level,new Map((source[level]||[]).map(q=>[questionId(q),q]))
  ]));
  const ids=[...new Set(Object.values(byLevel).flatMap(questions=>[...questions.keys()]))].sort();
  const index=new Map(ids.map((id,i)=>[id,i]));
  const levels=Object.fromEntries(Object.entries(byLevel).map(([level,questions])=>[
    level,[...questions].map(([id,q])=>({q,index:index.get(id)}))
  ]));
  return {key:wrongStamp(ids.join("|")),levels};
}
function drawFromPool(pool,requested){
  const order=QUESTION_ORDER[requested]||QUESTION_ORDER.m;
  if(!order.some(level=>pool.levels[level].length))return null;
  const rounds=save.questionRounds=questionRounds(save.questionRounds);
  const stored=rounds[pool.key],previous=validQuestionRound(stored)?stored:{round:0,seen:[]};
  let cycle=previous,level,available;
  for(const k of order){
    available=pool.levels[k].filter(({index})=>!((cycle.seen[index>>>5]||0)&(1<<(index&31))));
    if(available.length){level=k;break}
  }
  if(!level){
    cycle={round:previous.round+1,seen:[]};
    level=order.find(k=>pool.levels[k].length);
    available=pool.levels[level];
    if(available.length>1)available=available.filter(entry=>entry.index!==previous.last);
  }
  const {q,index}=available[Math.floor(Math.random()*available.length)];
  const word=index>>>5;
  cycle.seen[word]=((cycle.seen[word]||0)|(1<<(index&31)))>>>0;
  cycle.last=index;
  rounds[pool.key]=cycle;
  delete save.qh;
  // 題目一抽出就保存，重開畫面也不會重新抽到本輪做過的題。
  persist();
  return {...q,drawLevel:level};
}
let twDraw=null; /* 鎮妖塔：老師指定範圍時由 tower 程式接管抽題 */
const emptyQuestion=()=>({q:"（還沒有可用題目，請老師檢查題庫設定）",a:["知道了","—","—","—"],noBook:true});
const draw=k=>{
  const hard=inBattle&&twR("hard");
  if(hard)k="h";
  if(stage?.tower&&!stage.temple&&inBattle){
    const q=twDraw?.(k,hard);
    if(q!==undefined)return q||emptyQuestion();
  }
  // 同一批題在換關時沿用，題庫載入後才建立新的索引。
  if(pools?.easy!==EASY||pools.medium!==MED||pools.hard!==HARD){
    pools={easy:EASY,medium:MED,hard:HARD,all:questionPool({e:EASY,m:MED,h:HARD}),onlyHard:questionPool({h:HARD})};
  }
  return drawFromPool(hard&&HARD.length?pools.onlyHard:pools.all,k)||emptyQuestion();
};
function drawLore(f){
  if(!f.boss||(inBattle&&stage?.tower&&!stage.temple&&(twR("hard")||twDraw?.hasScope?.())))return null;
  const questions=LORE[f.n];
  const drawn=f.loreCount||0;
  if(!questions?.length||drawn>=questions.length)return null;
  f.loreCount=drawn+1;
  return drawFromPool(questionPool({m:questions}),"m");
}

/* ---------- 錯題本 ---------- */
const wkey=q=>q.q+"｜"+q.a[0]+(q.img?"｜"+q.img:"");
/* 存檔只保留短代碼與時間，避免重複保存已訂正題目的整段題幹。 */
function wrongStamp(key){
  let a=2166136261,b=5381;
  for(let i=0;i<key.length;i++){const c=key.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c}
  return (a>>>0).toString(36)+"-"+(b>>>0).toString(36);
}
function pruneWrong(state){
  for(const [key,w] of Object.entries(state.wrong)){
    const fixed=Math.max(state.wrongDone[wrongStamp(key)]||0,...(w.prior||[]).map(id=>state.wrongDone[id]||0));
    if(fixed&&fixed>=(w.at||0))delete state.wrong[key];
  }
}
function resolveWrong(key,w){
  const receipt=correctionId(key,w);if(!save.bookPaid?.[receipt])relic?.correct();recordBookAward(receipt);
  for(const id of [wrongStamp(key),...(w.prior||[])])save.wrongDone[id]=Math.max(Date.now(),w.at||0,save.wrongDone[id]||0);
  delete save.wrong[key];jrAdvance(receipt);return receipt;
}
const nextWrongTime=(key,w)=>Math.max(Date.now(),(w.at||0)+1,...[wrongStamp(key),...(w.prior||[])].map(id=>(save.wrongDone[id]||0)+1));
const addWrong=q=>{if(q.noBook)return;{const k=wkey(q),L=save.wlog,o=L[k]||{q:q.q,a:q.a[0],n:0,...(q.img&&q.img[0]!=="#"?{img:q.img}:{})};o.n++;delete L[k];L[k]=o;const ks=Object.keys(L);if(ks.length>300)delete L[ks[0]]}
  const k=wkey(q),w=save.wrong[k]||{q:q.q,a:q.a.slice(),t:q.t||"",x:q.x||"",...(q.img?{img:q.img}:{}),miss:0};if(q.ord){w.o=q.ord.slice();w.x=q.x||""}w.miss++;w.at=nextWrongTime(k,w);save.wrong[k]=w;persist()};
const explain=q=>q.x||"";

/* ---------- 師徒絕技（每位主角一招，答對難題才發動，消耗全部 3 格能量；沒有獨立冷卻） ---------- */
/* 絕技：能量全滿（3 格）才能用，會用掉全部能量；要答對難題才發動 */
const SPC={
 wk:{n:"七十二變",d:"變出分身同時攻擊所有敵人（每隻 2 倍傷害），每隻削 1 格妖氣盾",line:"俺老孫變！變！變！一起上！"},
 bj:{n:"鐵壁招架",d:"接下來 2 回合敵人只能打八戒、傷害剩 4 成，八戒還會用全力反打每個攻擊他的敵人",line:"都衝著俺老豬來！看誰先撐不住！"},
 ss:{n:"捲簾護體",d:"全隊回復 40% 最大血量，並在 2 回合內受到的傷害減少 15%（含施放當回合）",line:"降妖寶杖，護住大家！"},
 bl:{n:"龍馬精神",d:"化龍衝撞所有敵人（每隻 1.4 倍傷害），每隻削 1 格妖氣盾、打斷魔王的大招，全隊士氣 +2",line:"白龍現身，衝散他們！"}};
const SPC_COST=3;
const DUO={
  monkey:{pair:["wk","bj"],n:"義激猴王",d:"八戒開路、悟空追打，對選中的魔王各削 1 格盾。"},
  guard:{pair:["bj","ss"],n:"架耙護駕",d:"沙僧替血量比例最低的存活隊員回復最多 30% 最大血量，八戒代擋下一次妖怪攻擊，傷害剩 4 成。"},
  wave:{pair:["wk","bl"],n:"踏浪破陣",d:"白龍以巨浪攻擊全場並打斷蓄力，悟空追打選中的魔王。"}
};
const DUO_EXCHANGES={
  monkey:[["八戒","哥啊，我就知道一提金箍棒，你準會出手。"],["悟空","呆子，你這回倒真替俺開了條路。"]],
  guard:[["沙僧","二師兄肯守在前頭，我才有空照看傷員。"],["八戒","救人要緊。你管包紮，俺管擋路！"]],
  wave:[["悟空","小白龍，你那陣浪來得正好！"],["龍馬","大師兄踩得準，我才敢把浪往前送。"]]
};
const rememberExchange=(priority,lines)=>{
  if((stats.exchange?.priority||0)<=priority)stats.exchange={priority,lines};
};
const WRONG_SKILL_MULT=.3;
/* 主角被動：只有擔任主角（玩家操作）時才發動 */
const PASSIVE={
 wk:{n:"火眼金睛",d:"開戰時隨機看穿魔王 1 個弱點；打中弱點時傷害再 +10%；最大血量 +20%"},
 bj:{n:"皮糙肉厚",d:"受到的傷害減少 15%；每打倒一隻妖怪回復 8% 血量"},
 ss:{n:"任勞任怨",d:"全隊士氣不會低於 3；答錯反擊傷害減少 30%；使用原本要求中題或難題的指令並答對時，替血量比例最低的存活隊員回復 5% 最大血量（每回合最多 1 次）"},
 bl:{n:"乘風破陣",d:"開戰時能量多 1 格、最大血量 +10%；自己答對後以招式或絕技讓魔王破防或打斷大招，回復 1 格能量（每回合最多 1 次，上限 3 格）。踏浪突襲攻擊蓄力中的魔王時，整招額外削 1 格盾"}};
const isMain=id=>main&&main.id===id;
/* 師徒當隊友時的被動（2026-11-28 使用者要求；當主角時不發動，改用上面的主角被動） */
const ALLYPV={
 wk:{n:"護師心切",d:"主角被妖怪攻擊時，20% 機率由悟空架開（主角不受傷），每場最多 3 次"},
 bj:{n:"天蓬元帥",d:"開戰時全隊血量 +8%"},
 ss:{n:"捲簾護駕",d:"一般補血回復目標 20% 最大血量；主角血量低於 40% 時優先救援，回復主角 30% 最大血量"},
 bl:{n:"腳力千里",d:"開戰時主角能量 +1"}};
const allyOn=id=>allies.some(p=>p.id===id&&p.hp>0);
/* 收服妖怪的被動：帶上場（當隊友）就發動 */
/* 異色魔王：重打已通關的一般關卡時抽選，換專屬配色並多一招原著法寶招；
   打倒多 3 顆妖丹；之前收服過一般版也能再收服異色版，收服後當隊友用異色的樣子（數值不變）。存檔 save.shiny。 */
/* 2026-12-09 使用者：異色魔王出現率 15% → 20% */
const SHINY_P=.20;
const shinyPercent=Math.round(SHINY_P*100)+"%";
const SHINY={niumo:{v:"大白牛",t:"大白牛魔王",m:"半血會現出白牛原形",k:"現出白牛原形",d:"血量剩一半時現出白牛原形：回復 20% 血量、攻擊 +10%",line:"老孫，今日叫你見識俺的真身！"},
 honghai:{v:"青焰",t:"青焰紅孩兒",m:"水攻只剩 3 成傷害",k:"三昧真火",d:"青色真火護身：水屬性的攻擊被蒸掉大半、只剩 3 成傷害，弱點只剩「土」",line:"三昧真火燒成青色，龍王的雨也澆不滅！"},
 yin:{v:"雪紋",t:"雪紋寅將軍",m:"開戰先撲全隊",k:"虎踞先撲",d:"開戰時搶先撲擊全隊一次",line:"剛出長安的和尚，正好當點心！"},
 xiong:{v:"赤銅",t:"赤銅熊山君",m:"破盾前受傷 −30%",k:"山君鐵皮",d:"妖氣盾沒被打破時，受到的傷害 −30%",line:"這身鐵皮，你打得穿嗎？"},
 te:{v:"墨角",t:"墨角特處士",m:"第一次破盾會暴衝",k:"野牛蠻衝",d:"妖氣盾第一次被打破時，暴怒衝撞全隊一次",line:"敢破我的盾？我撞翻你們！"},
 liuzei:{v:"六慾",t:"六慾六賊",m:"每 3 回合亂一名隊友",k:"六根作亂",d:"每 3 回合「亂心」一名隊友，讓他 1 回合不能行動",line:"眼耳鼻舌身意，一個個都亂起來！"},
 bai:{v:"碧鱗",t:"碧鱗秀士",m:"前 3 回合我方會打偏",k:"吐霧迷蹤",d:"前 3 回合吐出毒霧，我方攻擊有 25% 機率打偏",line:"霧裡看花，你們打得到我嗎？"},
 heixiong:{v:"守山",t:"守山黑熊精",m:"偷走一個道具",k:"夜盜袈裟",d:"開戰偷走你一個道具，打贏才拿回來",line:"好東西，老熊都要拿來瞧瞧！"},
 hu:{v:"墨紋",t:"墨紋虎先鋒",m:"第一下只打中虎皮",k:"金蟬脫殼",d:"第一下打中的是牠留下的虎皮，不扣血",line:"打得到我的皮，打不到我的人！"},
 huangfeng:{v:"紫風",t:"紫風黃風怪",m:"看不穿弱點、士氣 −2",k:"三昧神風吹眼",d:"神風吹傷眼睛：開戰看不穿弱點（悟空的火眼金睛也一樣），全隊士氣 −2",line:"三昧神風，吹得你睜不開眼！"},
 huangpao:{v:"星宿",t:"星宿奎木狼",m:"每 4 回合把隊友變虎",k:"變虎術",d:"每 4 回合把一名隊友變成老虎，2 回合不能行動",line:"二十八宿的星光，照不到你們！"},
 yinjiao:{v:"紫金",t:"紫金銀角",m:"答錯會被收進葫蘆",k:"叫名入葫蘆",d:"你答錯一題，就有一名隊友被吸進紫金紅葫蘆，下回合不能行動",line:"我叫你一聲，你敢答應嗎？"},
 qingshi:{v:"金鬃",t:"金鬃獅子",m:"推隊友下井，答對才救",k:"推落御井",d:"把一名隊友推下御井，每回合扣 5% 血，你答對一題才救得上來",line:"御花園的井，正好再推一個！"},
 tuolong:{v:"赤鱗",t:"赤鱗鼉龍",m:"每回合回血，土攻可停",k:"黑水翻浪",d:"每回合結束回復 3% 血；那一回合被土屬性打中就回不了",line:"黑水河是我的地盤！"},
 huli:{v:"雷紋",t:"雷紋虎力",m:"前 3 回合火攻減半",k:"祈雨鬥法",d:"前 3 回合降大雨，我方火屬性攻擊傷害減半",line:"風雨雷電，聽我號令！"},
 linggan:{v:"冰鱗",t:"冰鱗靈感大王",m:"前 3 回合搶先出手",k:"冰封河面",d:"前 3 回合河面結冰，牠搶在你前面出手",line:"通天河結冰了，快踏上來吧！"},
 dujiao:{v:"青玉",t:"青玉兕大王",m:"套走隊友兵器，破盾還",k:"金剛琢",d:"開戰時金剛琢套走一名隊友的兵器，攻擊減半；打破牠的妖氣盾才還回來",line:"金剛琢一套，看你們拿什麼打！"},
 xiezi:{v:"紫毒",t:"紫毒蠍子精",m:"扎人中毒，答對解毒",k:"倒馬毒樁",d:"每 3 回合扎一名隊友中毒，每回合扣 4% 血（不會毒死），你答對一題就解毒",line:"倒馬毒樁，連如來都怕三分！"},
 liuer:{v:"墨毛",t:"墨毛六耳",m:"真假難辨，打弱點識破",k:"真假難辨",d:"還沒識破真身前，我方攻擊有 35% 打中假身；用牠的弱點屬性打中、或打破妖氣盾就識破",line:"哪個是真，哪個是假？"},
 jiutou:{v:"血羽",t:"血羽九頭蟲",m:"普攻後再咬一口",k:"九頭齊咬",d:"每次普通攻擊後，另一顆頭再咬一名隊友（0.5 倍）",line:"九顆頭，九張嘴，一起咬！"},
 huangmei:{v:"磬童",t:"磬童黃眉",m:"金鐃罩人，答對兩題救",k:"金鐃罩頂",d:"每 4 回合用金鐃罩住一名隊友不能行動，你連答對兩題才敲得開，答錯就重來",line:"金鐃一合，插翅難飛！"},
 saitaisui:{v:"紫鈴",t:"紫鈴賽太歲",m:"三響輪放火、煙、沙",k:"紫金鈴三響",d:"每 3 回合搖一次鈴，依序放火燒全隊、放煙吹散看穿的弱點、放沙讓我方下回合 30% 打偏",line:"紫金鈴三響，煙火沙齊來！"},
 baiyan:{v:"碧眼",t:"碧眼蜈蚣",m:"金光護身，破盾才好打",k:"千眼金光",d:"千眼金光護身，妖氣盾被打破之前受到的傷害 −40%",line:"千隻眼睛的金光，罩住你們！"},
 baixiang:{v:"金牙",t:"金牙玉象",m:"每 3 回合捲走隊友",k:"象鼻捲人",d:"每 3 回合用象鼻捲住一名隊友擠壓（0.6 倍），下回合不能行動",line:"這根鼻子，誰也掙不開！"},
 dapeng:{v:"赤羽",t:"赤羽大鵬",m:"裝進瓶裡，答對才放",k:"陰陽二氣瓶",d:"每 4 回合把一名隊友裝進陰陽二氣瓶 2 回合，每回合扣 8% 血（不會倒下），你答對一題就提早放出",line:"進了我的瓶，化成膿血吧！"},
 bailu:{v:"金鹿",t:"金鹿國丈",m:"每回合吸全隊血",k:"心肝藥引",d:"每回合結束吸走全隊各 2% 血（不會吸到倒下），替自己延壽",line:"借你們的心肝，替我延壽！"},
 laoshu:{v:"黑金",t:"黑金地湧夫人",m:"每 3 回合遁地躲一回合",k:"繡鞋替身遁地",d:"每 3 回合留下繡花鞋遁入地底，下一回合我方的攻擊都打到鞋子",line:"留下繡花鞋，人早就走了！"},
 baozi:{v:"雪豹",t:"雪豹大王",m:"每 3 回合假身擋傷害",k:"分瓣梅花計",d:"每 3 回合派出假身分攤，下一回合受到的傷害減半",line:"分瓣梅花，哪個才是我？"},
 jiuling:{v:"玄青",t:"玄青九靈",m:"每 3 回合叼走隊友",k:"九頭銜人",d:"每 3 回合一口叼走一名隊友，2 回合後才放回來",line:"九張嘴，一口一個！"},
 xiniu:{v:"寒冰",t:"寒冰犀",m:"每 2 回合偷能量",k:"偷酥合香油",d:"每 2 回合偷走我方 1 點能量（像偷金燈裡的酥合香油）",line:"金燈裡的香油，歸我了！"},
 yutu:{v:"金桂",t:"金桂玉兔",m:"每 4 回合搗藥回血",k:"搗藥回春",d:"每 4 回合用搗藥杵搗藥，回復 10% 血",line:"月宮仙藥，搗一搗就好！"},
 baigu:{v:"月白",t:"月白白骨精",m:"會假死脫逃 2 次",k:"屍魔三變",d:"被打倒時假死脫逃 2 次，每次回到 25% 血量重新出現（悟空在隊上能識破 1 次）",line:"真真假假，這回你分得清嗎？"}};
const shinyImg=id=>`art/shiny-${id}.webp`;
let shinyNow="";
const MPASSIVE={
 yin:{n:"猛虎下山",d:"每場第一次攻擊傷害加倍"},
 xiong:{n:"山君厚皮",d:"自己受到的傷害減少 25%"},
 te:{n:"九牛之力",d:"開戰時全隊士氣 +1"},
 liuzei:{n:"六根擾亂",d:"敵人攻擊時有 12% 機率被擾亂而打偏"},
 bai:{n:"蛻皮回春",d:"每回合結束，全隊回復 2% 血量"},
 heixiong:{n:"趁火打劫",d:"每打倒一隻妖怪，多得 1 顆妖丹"},
 hu:{n:"金蟬脫殼",d:"每場一次，自己受到致命傷時留下 1 點血"},
 huangfeng:{n:"三昧神風",d:"開戰時吹散所有敵人的 1 格妖氣盾"},
 baigu:{n:"屍魔化身",d:"開戰前 2 回合，敵人攻擊有 30% 機率被分身騙過而打偏"},
 huangpao:{n:"星宿下凡",d:"開戰時全隊攻擊 +10%"},
 yinjiao:{n:"叫名收妖",d:"小妖血量掉到 30% 以下時，銀角喚牠一聲就收進葫蘆（直接打倒），每場最多 2 次"},
 qingshi:{n:"坐騎威風",d:"每打倒一隻妖怪，全隊士氣 +1"},
 honghai:{n:"三昧真火",d:"每回合結束，所有敵人被燒掉 2% 最大血量"},
 tuolong:{n:"黑水護身",d:"魔王大招打到我方的傷害 −30%"},
 huli:{n:"求雨鬥法",d:"開戰時主角多 1 格能量"},
 linggan:{n:"魚籃甘露",d:"每打倒一隻妖怪，全隊回復 5% 血量"},
 dujiao:{n:"金剛琢",d:"每場一次，套住魔王的大招讓它落空"},
 xiezi:{n:"倒馬毒樁",d:"每回合結束，魔王被毒掉 3% 最大血量（不會毒死）"},
 liuer:{n:"善聆音",d:"開戰時看穿每隻敵人一個弱點"},
 niumo:{n:"大力王",d:"全隊受到的傷害 −10%"},
 jiutou:{n:"九頭齊咬",d:"開戰時咬傷所有小妖，各扣 15% 最大血量"},
 huangmei:{n:"假雷音",d:"開戰時全隊士氣 +2"},
 saitaisui:{n:"煙沙迷眼",d:"魔王血量低於一半後，所有敵人的攻擊 −15%"},
 baiyan:{n:"千眼",d:"開戰時看穿魔王的全部弱點"},
 baixiang:{n:"象鼻捲盾",d:"開戰時魔王的妖氣盾 −1"},
 dapeng:{n:"扶搖萬里",d:"隊友（不含主角）的傷害 +10%"},
 bailu:{n:"延壽",d:"主角最大血量 +10%"},
 laoshu:{n:"遁地",d:"答錯時，30% 機率躲開妖怪的反擊"},
 baozi:{n:"霧隱",d:"開戰時起霧，讓一隻魔王的第一次攻擊打偏"},
 jiuling:{n:"九頭銜人",d:"每回合結束，20% 機率叼走一隻小妖"},
 xiniu:{n:"辟寒",d:"揭露弱點答對時，士氣多 +1"},
 yutu:{n:"搗藥",d:"每回合結束，主角回 4% 血"}};
const hasMon=k=>party.some(p=>p.mid===k&&p.hp>0);
const healPct=(r,onHeal)=>party.filter(p=>p.hp>0).forEach(p=>{const h=Math.min(p.max-p.hp,Math.round(p.max*r));if(h>0){p.hp+=h;floatNum(p,"+"+h,"heal");onHeal?.(p)}});

/* ---------- 煉丹爐：用妖丹購買道具（2026-12-02 起不用答題）。2026-12-30 使用者：持有上限 5→10；取消每場次數，改成每回合 1 件 ---------- */
const PILLS={
 xian:{n:"九轉仙丹",cost:5, /* 2026-12-03 平衡：3→5 */icon:0,d:"血量比例最低的存活隊員回復 50% 血量"},
 qi:{n:"聚氣丹",cost:3,icon:1,d:"主角能量立刻補滿，士氣 +1"},
 ding:{n:"定身符",cost:5,icon:2,d:"讓一隻魔王停一回合，也能打斷正在蓄力的大招"},
 peach:{n:"蟠桃",cost:6,icon:3,d:"全體存活隊員回復 15% 最大血量，不會復活",lore:"第 5 回：悟空掌管蟠桃園，偷吃園中仙桃。"},
 sleep:{n:"瞌睡蟲",cost:5,icon:4,d:"所有存活小妖停止行動 1 回合，魔王不受影響",lore:"第 86 回：悟空以毫毛變出瞌睡蟲，使洞中眾妖入睡。"},
 needle:{n:"繡花針",cost:6, /* 2026-12-03 平衡：8→6 */icon:5,d:"選取魔王削減 2 格妖氣盾，削至 0 照常破防；選小妖時改對首位存活魔王",lore:"第 73 回：毗藍婆菩薩用寶針破解百眼魔君的金光。"},
 wind:{n:"定風丹",cost:5,icon:6,d:"本回合與下回合士氣不會下降；答錯仍受傷，效果不累積",lore:"第 59 回：靈吉菩薩贈丹，讓悟空不被芭蕉扇搧走。"},
 ginseng:{n:"人參果",cost:12,icon:0,art:"items-rare.webp",cols:2,zoom:1.35,once:true,d:"全體存活隊員回復 30% 最大血量，不會復活；每場限用 1 次",lore:"第 24 回：五莊觀的人參果又名草還丹，是鎮元大仙的仙果。"},
 fan:{n:"芭蕉扇",cost:15,icon:1,art:"items-rare.webp",cols:2,once:true,d:"借用一次，吹離所有小妖，不影響魔王、不掉妖丹。魔王仍能再召喚。每場限用 1 次",lore:"第 59 回：鐵扇公主的寶扇能將人搧走，悟空為過火焰山前來借扇。"}};
const PILL_MAX=10,PILL_PER_ROUND=1;
const pillIcon=v=>{const cols=v.cols||7,z=v.zoom||1,x=((v.icon+.5)*z-.5)/(cols*z-1)*100;return `<i class="item-icon" style="--item-x:${x}%;${v.art?`--item-sheet:url(art/${v.art});--item-size:${cols*z*100}%;`:''}" aria-hidden="true"></i>`};
/* 無效道具不能消耗庫存、回合或共用額度；選單與執行入口共用檢查。 */
const pillReason=k=>{
 if(!PILLS[k])return "沒有這項道具";
 if(!stats||!main||main.hp<=0)return "目前無法使用";
 if(twR("noItem"))return "這一層不能用道具";
 if(kao("noItem")&&round<=kao("noItem"))return kao("noItem")>50?"這一關不能用道具（"+kao("n")+"）":`前 ${kao("noItem")} 回合不能用道具（${kao("n")}）`;
 if(!(save.items[k]>0))return "尚未持有";
 if(PILLS[k].once&&stats.pillUses?.[k])return "本場已使用 1 次";
 if(pillLeft()<=0)return "本回合已用過，下回合再用";
 if((k==="xian"||k==="peach"||k==="ginseng")&&!party.some(p=>p.hp>0&&p.hp<p.max))return "存活隊員皆滿血";
 if(k==="qi"&&energy>=3)return "能量已滿";
 if(k==="ding"&&!bossOf())return "沒有存活魔王";
 if(k==="sleep"&&!foes.some(f=>f.mini&&f.hp>0&&!f.dazed&&f.broken===0))return "沒有可催眠的小妖";
 if(k==="fan"&&!foes.some(f=>f.mini&&f.hp>0))return "沒有可吹離的小妖";
 if(k==="needle"){const b=bossOf();if(!b||b.broken>0||b.sh<=0)return "目標魔王沒有妖氣盾"}
 if(k==="wind"&&round<=(stats.windTo||0))return "定風丹仍生效中";
 return "";
};

/* ---------- 神佛加持（2026-11-27 使用者要求：參考 FF 幻兵系統改成神佛） ----------
   主角請一位神佛加持：數值加成＋法術指令（中題，用完等 3 回合）＋全隊合擊（士氣 10、能量 3、難題）。
   道行（2026-11-27 使用者要求變難）：加持中答對中題 +1、難題 +2（易題不加），打贏這場才算數；到 10／30／60 學會能力；學會的能力放進「靈台方寸」，換神佛也能帶（慧根容量＝通關之證 ×2；三階能力分別占 1／2／3 點）。
   神佛要打贏該卷的卷末試煉才加入；不進妖怪圖鑑。 */
const SF_NODES=[10,30,60],SF_MAX=60;
const TAIBAI_ATK_UP=.10;
const SFR={atk:["攻擊者","#a3301f"],brk:["破壞者","#9a5a12"],def:["防禦者","#3d5f8a"],heal:["回復者","#2f7a45"],dis:["阻礙者","#6a3f8a"],sup:["支援者","#8a7420"]};
const SF={
 taibai:{n:"太白金星",r:"sup",vol:1,from:"第一卷通關（雙叉嶺救了唐僧）",bonus:`全隊攻擊 +${Math.round(TAIBAI_ATK_UP*100)}%；開戰全隊士氣 +2`,
  sp:["金星護駕","全隊回 15% 血、士氣 +3、主角能量 +1；不花回合，施完還能再下指令"],ult:"合擊後士氣留在 8（平常回到 5）",
  ab:[["長庚","士氣 8 以上時，全隊攻擊 +10%"],["傳旨","答對題目時 15% 機率多得 1 格能量"],["招安","隊上所有收服妖怪的窩裡反機率減半"]]},
 guanyin:{n:"觀音菩薩",r:"heal",vol:2,start:1,from:"一開始就加入（原著第二卷黑風山收黑熊精）",bonus:"全隊血量 +10%",
  sp:["楊柳甘露","全隊回 30% 血；倒下的隊友以 30% 血站起來（每場復活 1 次，沒人倒下不消耗）"],ult:"合擊後全隊回 25% 血",
  ab:[["甘露","每回合結束全隊回 2% 血"],["救苦","隊友倒下時 30% 機率回 1/4 血站起來（每人每場 1 次）"],["慈航","九轉仙丹的效果從 50% 變成 75%"]]},
 lingji:{n:"靈吉菩薩",r:"dis",vol:2,from:"第二卷通關（飛龍寶杖擒黃風怪）",bonus:"全隊士氣不會低於 3；魔王的攻擊 −10%",
  sp:["飛龍寶杖","打斷選中魔王的大招，讓牠停一回合，妖氣盾 −2"],ult:"合擊後一隻魔王停 2 回合",
  ab:[["定風","魔王的大招要多蓄 1 回合才放得出來"],["八爪金龍","飛龍寶杖、定身符打中魔王時，再削 1 格妖氣盾"],["風不能侵","魔王的大招不會降低全隊士氣"]]},
 /* 2026-12-09 使用者：韋陀護法從第六卷移到第二卷通關加入 */
 weituo:{n:"韋陀護法",r:"def",vol:2,from:"第二卷通關（佛門護法，一路護持取經人）",bonus:"全隊血量 +15%；全隊受到的傷害 −8%",
  sp:["金剛護法","接下來 2 回合，主角不會被一擊打倒（留 1 滴血），全隊受傷 −25%"],ult:"合擊後全隊護身 1 回合（傷害 −50%）",
  ab:[["降魔","對破防中的妖怪傷害 +15%"],["護持","每回合結束主角回 3% 血"],["韋陀天尊","隊上沒有悟空也能用救命毫毛"]]},
 laojun:{n:"太上老君",r:"sup",vol:3,from:"第三卷通關（平頂山收回金角銀角）",bonus:"全隊攻擊 +12%；開戰全隊士氣 +1",
  sp:["九轉金丹","全隊回 25% 血、主角能量 +2、全隊士氣 +2；不花回合，施完還能再下指令"],ult:"合擊後主角能量全滿",
  ab:[["煉丹","煉丹爐每件道具少花 1 顆妖丹"],["金丹","開戰主角能量 +1"],["八卦爐","每回合可以多用 1 件道具"]]},
 wenshu:{n:"文殊菩薩",r:"dis",vol:3,from:"第三卷通關（烏雞國收青毛獅子）",bonus:"所有敵人攻擊 −10%",
  sp:["智慧劍光","所有小妖停一回合，魔王妖氣盾 −2"],ult:"合擊後所有敵人停一回合",
  ab:[["獅吼","開戰時所有小妖妖氣盾 −1"],["智慧","答錯時，隊友有四分之一機率不會亂了陣腳"],["降伏","停住（暈眩）的敵人受到的傷害 +20%"]]},
 lijing:{n:"托塔李天王",r:"brk",vol:4,from:"第四卷通關（借天罡刀收紅孩兒）",bonus:"主角攻擊 +5%；主角打中時 30% 機率多削 1 格妖氣盾",
  sp:["照妖寶塔","目標妖氣盾 −2（盾破就破防），再用寶塔砸一下"],ult:"合擊後削光全場妖氣盾",
  ab:[["照妖","開戰時看穿魔王一個弱點"],["鎮妖","盾兵補盾有一半機率失敗"],["天兵壓陣","破防的暈眩多 1 回合"]]},
 nezha:{n:"哪吒三太子",r:"atk",vol:4,from:"第四卷通關（隨李天王借出天罡刀）",bonus:"主角攻擊 +12%、全隊血量 +10%",
  sp:["乾坤圈","對目標連打 2 下，每下 1.4 倍傷害"],ult:"合擊傷害 ×1.4（威力最高）",
  ab:[["火尖槍","對小妖的傷害 +20%"],["混天綾","每場第一次被魔王大招打中，傷害 −50%"],["三頭六臂","主角招式答對後 20% 機率再追擊一下"]]},
 /* 2026-11-27 使用者要求加入：玉帝（管黃袍怪＝奎木狼）、西海龍王（管鼉龍＝外甥） */
 yudi:{n:"玉皇大帝",r:"def",vol:3,from:"第三卷通關（召回下凡的奎木狼星）",bonus:"全隊受到的傷害 −10%",
  sp:["天兵護駕","全隊回 10% 血；接下來 2 回合，全隊受到的傷害 −40%"],ult:"合擊後全隊護身 1 回合（傷害 −50%）",
  ab:[["御旨","主角受到的傷害 −10%"],["天條","答錯時妖怪反擊的傷害 −30%"],["凌霄寶殿","每場一次，主角受到致命傷時留下 1 點血"]]},
 longwang:{n:"西海龍王",r:"heal",vol:4,from:"第四卷通關（派太子綁回鼉龍）",bonus:"每回合結束全隊回 3% 血",
  sp:["四海龍雨","全隊回 20% 血；所有敵人下一次攻擊 −30%"],ult:"合擊後全隊回 15% 血、主角能量 +1",
  ab:[["潮汐","每回合結束全隊再回 2% 血"],["定海","魔王大招的傷害 −20%"],["龍宮寶庫","打倒妖怪時多得 1 顆妖丹"]]},
 maori:{n:"昴日星官",r:"atk",vol:5,from:"第五卷通關（一聲雞啼收服蠍子精）",bonus:"對魔王的傷害 +10%",
  sp:["金雞報曉","雞啼一聲，所有敵人各受主角 1.2 倍傷害並削 1 格盾"],ult:"合擊傷害 ×1.4（威力最高）",
  ab:[["啼曉","開戰時看穿魔王一個弱點"],["星火","主角打中弱點時，再削 1 格妖氣盾"],["二十八宿","全隊合擊的傷害 +20%"]]},
 /* 2026-11-28 使用者要求新增：鎮六耳獼猴（諦聽聽出真身）與白骨精 */
 dizang:{n:"地藏王菩薩",r:"dis",vol:5,from:"第五卷通關（諦聽聽出了真假美猴王）",bonus:"所有敵人攻擊 −10%；魔王大招的傷害再 −15%",
  sp:["諦聽辨真","看穿所有敵人的全部弱點，一隻魔王的下一次攻擊打偏，全隊回 20% 血"],ult:"合擊後一隻魔王停一回合",
  ab:[["善聆","揭露弱點答對時，主角能量 +1"],["超度","打倒妖怪時，主角回復 10% 血"],["諦聽示警","魔王放大招時，30% 機率全隊提前躲開"]]},
 /* 第六卷：祭賽國二郎神（哮天犬咬九頭蟲） */
 erlang:{n:"二郎神",r:"atk",vol:6,from:"第六卷通關（哮天犬咬下九頭蟲一顆頭）",bonus:"主角攻擊 +15%、全隊血量 +10%",
  sp:["天眼神光","對目標造成 2.5 倍傷害（打中弱點再 ×1.5）"],ult:"合擊傷害 ×1.4（威力最高）",
  ab:[["天眼","打中弱點時傷害再 +15%"],["哮天犬","主角招式答對後，25% 機率哮天犬追咬一口"],["八九玄功","救命毫毛每根多救回 15% 血"]]},
 /* 2026-11-29 使用者要求：黃眉大王是彌勒佛敲磬的童子，改由彌勒收服 */
 mile:{n:"彌勒佛",r:"dis",vol:6,from:"第六卷通關（用人種袋收回黃眉童子）",bonus:"魔王的攻擊 −10%",
  sp:["人種袋","把血最少的一隻小妖裝進袋裡收走；場上沒有小妖時，罩住魔王停一回合"],ult:"合擊後把場上所有小妖都裝進人種袋",
  ab:[["笑口常開","每回合結束全隊士氣 +1"],["金鐃","答錯時妖怪不會補妖氣盾"],["大肚能容","人種袋一次可以多裝 1 隻小妖"]]},
 /* 第七卷：普賢（收回獅駝嶺白象）、南極仙翁（收回比丘國白鹿） */
 puxian:{n:"普賢菩薩",r:"brk",vol:7,from:"第七卷通關（收回獅駝嶺的白象）",bonus:"開戰時所有敵人的妖氣盾 −1",
  sp:["六牙白象","白象衝撞目標：妖氣盾 −2；其他小妖各 −1 格"],ult:"合擊後主角下一次攻擊 ×2",
  ab:[["願力","每讓一隻妖怪破防，主角回 5% 血"],["普賢行","法術施展成功後，全隊士氣 +1"],["大行","全隊合擊打中破防中的魔王，傷害 +15%"]]},
 nanji:{n:"南極仙翁",r:"heal",vol:7,from:"第七卷通關（收回比丘國的白鹿）",bonus:"全隊最大血量 +10%",
  sp:["蟠桃延壽","全隊回 20% 血；接下來 2 回合，主角每回合再回 6%"],ult:"合擊後全隊回 25% 血",
  ab:[["壽桃","開戰時全隊最大血量再 +5%"],["仙鶴","打倒妖怪時，全隊回 3% 血"],["壽星","主角血量低於 30% 時，受到的傷害 −30%"]]},
 /* 第八卷：太乙救苦天尊（收回九頭獅子）、太陰星君（收回玉兔）、巨靈神與四大天王（天庭眾神來賀） */
 taiyi:{n:"太乙救苦天尊",r:"sup",vol:8,from:"第八卷通關（收回竹節山的九頭獅子）",bonus:"開戰時士氣 +2、主角能量 +1、全隊攻擊 +5%",
  sp:["救苦天音","全隊回 15% 血、士氣 +3、主角能量 +1；不花回合，施完還能再下指令"],ult:"合擊後全隊回 20% 血，士氣回到 8",
  ab:[["青華","開戰時士氣再 +2"],["獅吼","開戰時所有小妖停一回合"],["慈航","每場一次，隊友倒下時以 30% 血站起來"]]},
 taiyin:{n:"太陰星君",r:"dis",vol:8,from:"第八卷通關（收回月宮的玉兔）",bonus:"所有敵人的攻擊 −12%",
  sp:["廣寒清輝","所有敵人的下一次攻擊打偏"],ult:"合擊後所有敵人本場攻擊 −15%",
  ab:[["玉兔搗藥","每回合結束全隊回 2% 血"],["清輝","揭露弱點答對時，再多看穿 1 個弱點"],["月華","魔王血量低於 30% 時，主角傷害 +15%"]]},
 juling:{n:"巨靈神",r:"brk",vol:8,from:"第八卷通關（天庭眾神來賀取經功成）",bonus:"主角攻擊 +8%；對破防中的妖怪傷害 +20%",
  sp:["宣花板斧","對目標 2.2 倍傷害，再削 2 格妖氣盾"],ult:"合擊後一隻魔王破防",
  ab:[["開山","開戰時魔王的妖氣盾 −1"],["力士","主角攻擊 +8%"],["先鋒","每讓一隻妖怪破防，士氣再 +1"]]},
 sitian:{n:"四大天王",r:"def",vol:8,from:"第八卷通關（天庭眾神來賀取經功成）",bonus:"全隊受到的傷害 −12%",
  sp:["四天護法","接下來 2 回合，全隊受到的傷害 −50%"],ult:"合擊後全隊護身 1 回合（傷害 −50%）",
  ab:[["持國","開戰時全隊最大血量 +8%"],["增長","答錯時妖怪反擊的傷害 −25%"],["廣目","每場第一次被魔王大招打中，傷害 −40%"]]}};
/* 神佛鎮妖（2026-11-27 使用者構想）：原著裡是這位神佛的部下、坐騎或收服過的妖怪，加持時一起上場，反叛率最高 5% */
const SF_KIN={yin:["taibai","雙叉嶺上，太白金星救出被牠擄走的唐僧"],xiong:["taibai","雙叉嶺上，太白金星救出被牠擄走的唐僧"],te:["taibai","雙叉嶺上，太白金星救出被牠擄走的唐僧"],
 heixiong:["guanyin","被收去當守山大神"],honghai:["guanyin","被收去當善財童子"],linggan:["guanyin","原是蓮花池的金魚"],
 huangfeng:["lingji","被靈吉的飛龍寶杖擒住"],yinjiao:["laojun","原是看爐的童子"],qingshi:["wenshu","原是文殊的坐騎"],
 huangpao:["yudi","原是天上的奎木狼星"],tuolong:["longwang","是西海龍王的外甥"],
 dujiao:["laojun","原是老君的坐騎青牛"],xiezi:["maori","被雞啼收服"],niumo:["nezha","被縛妖索穿了鼻子"],
 hu:["lingji","是黃風怪的先鋒"],huli:["longwang","求雨鬥法時四海龍王只聽悟空號令"],bai:["guanyin","是黑熊精的好友，同在黑風山"],liuzei:["guanyin","六賊即六根，觀音隨後送來緊箍兒"],
 liuer:["dizang","諦聽聽出了牠的真身"],baigu:["dizang","屍魔歸地藏王的幽冥管轄"],
 jiutou:["erlang","哮天犬咬下了牠一顆頭"],huangmei:["mile","原是彌勒佛敲磬的黃眉童子"],saitaisui:["guanyin","原是觀音的坐騎金毛犼"],baiyan:["maori","毘藍婆用昴日星官煉的繡花針破了牠"],
 baixiang:["puxian","原是普賢菩薩的坐騎"],bailu:["nanji","原是南極壽星的坐騎"],laoshu:["lijing","拜托塔李天王為義父"],
 jiuling:["taiyi","原是太乙救苦天尊的坐騎九頭獅子"],yutu:["taiyin","原是月宮搗藥的玉兔"],xiniu:["maori","被二十八宿的四木禽星收服"]};
const KIN_RATE=.05;
const kinOf=(id,eq)=>!!eq&&!!SF_KIN[id]&&SF_KIN[id][0]===eq;
const riskPercent=r=>Math.round(r*1000)/10;
const rateOf=(id,n,st,eq)=>{if(fuMap.has(id))st=fuRiskStars(id);const r=betrayRate(n,st)*(abOn("taibai-2")?.5:1); /* 太白「招安」：反叛率減半（2026-11-28） */return kinOf(id,eq)?Math.min(r,KIN_RATE):r};
const SF_LATER=[];
save.sf=save.sf||{eq:"",dao:{},on:[]};
const sfOpen=k=>!!SF[k]&&(!!SF[k].start||!!sealOf(SF[k].vol)); /* 2026-12-09 使用者：觀音一開始就能設為加持神佛 */
const sfDao=k=>save.sf.dao[k]||0;
const sfCap=()=>2*Object.keys(VOLS).filter(v=>sealOf(+v)).length;
const abKnown=key=>{const [k,i]=key.split("-");return !!SF[k]&&sfDao(k)>=SF_NODES[+i]};
const abOn=key=>save.sf.on.includes(key)&&abKnown(key);
const sfUsed=()=>save.sf.on.filter(abKnown).reduce((n,k)=>n+(+k.split("-")[1]+1),0);
/* 2026-12-09 使用者：慧根沒用完要醒目提示。只在「還有學會、沒勾、放得下」的能力時才算，免得提示了卻沒東西可勾 */
const sfSpare=()=>{const left=sfCap()-sfUsed();return left>0&&Object.keys(SF).some(k=>SF[k].ab.some((a,i)=>{const key=k+"-"+i;return i+1<=left&&abKnown(key)&&!save.sf.on.includes(key)}))?left:0};
const sfTag=r=>`<span class="sfrole" style="background:${SFR[r][1]}">${SFR[r][0]}</span>`;
const pillMax=()=>PILL_PER_ROUND+(abOn("laojun-2")?1:0); /* 每回合可用件數 */
const pillLeft=()=>Math.max(0,pillMax()-(stats.pillRound===round?stats.pillNow:0));
const pillCost=v=>Math.max(1,v.cost-(abOn("laojun-0")?1:0));

/* ---------- 戰鬥狀態 ---------- */
let party=[],foes=[],main=null,allies=[],energy=1,boost=0,morale=5,tactic="foc",round=1,target=0,stats,resolveTurn=null,cmdOn=false,cur="",menuMode="main",skipAllies=false,reviveUsed=false;
let stage=null,pickMain=save.lastMain||"wk",pickAllies=(save.lastAllies||["bj","ss","bl"]).slice();
let shHero=null; /* 影子挑戰進行中出手的角色（shadow.js） */
let dyFight=null; /* 今日一難進行中（daily.js）：妖怪、出戰角色、是否可以重選一次 */
let sfNow="",sfReady=1,inBattle=false,sfGuardTo=0,sfGuardM=1,sfSoak=false; /* 這場加持的神佛、法術可用的回合、是否在戰鬥中 */
const TAC={atk:"全力進攻",brk:"專心破盾",pro:"保護我",foc:"集火"};
const tacInfo=k=>({atk:"隊友攻擊 ×1.3／我方受傷 ×1.2",brk:"隊友先打妖氣盾",pro:"我方受傷 ×0.8",foc:`隊友跟隨${main?main.s:"主角"}目前目標`})[k];
/* 戰術記在存檔，換關、換裝置都沿用上次的選擇；沒選過就是集火 */
const savedTactic=()=>Object.hasOwn(TAC,save.tactic||"")?save.tactic:"foc";
/* 救命毫毛（2026-12-07 使用者選「方案一：越救越少」）：和原著第 15 回一樣三根，每場 3 次，救回血量逐根遞減；二郎「八九玄功」改成每根多救回 15% */
const HAIR_PCT=[.5,.25,.1];
const hairMax=()=>HAIR_PCT.length;
const hairPct=()=>HAIR_PCT[Math.min((stats&&stats.hairUsed)||0,HAIR_PCT.length-1)]+(abOn("erlang-2")?.15:0);
const hairSource=()=>abOn("weituo-2")||party.some(p=>p.id==="wk"&&(p.hp>0||p===main));
const hairLeft=()=>twR("noHair")?0:hairSource()?Math.max(0,hairMax()-((stats&&stats.hairUsed)||0)):0;
/* 站位：敵方在左（約 3～50%），我方在右（約 55～97%），中間留空給衝刺。w＝寬度上限（戰場寬度 %），太寬的圖會等比縮小 */
const PHONE=()=>matchMedia("(max-width:1100px) and (orientation:portrait)").matches;
/* 2026-12-06 使用者：收服的六耳獼猴當隊友特別小 → 寬度放到同排間距 19%，寬圖妖怪不再被擠矮；高度上限不變，師徒大小不變 */
/* 2026-12-06 使用者：開戰時雙方最前面的角色距離太近 → 我方整排往右 1～2%，敵方前排小妖、搭檔往左 3～5%，中間至少留約 5% 空地 */
const SLOT_D=[{l:64,b:8,h:25,w:19},{l:73,b:23,h:22,w:19},{l:82,b:7,h:25,w:19},{l:91,b:22,h:22,w:17}];
const SLOT_M=[{l:63,b:6,h:25,w:19},{l:72.5,b:25,h:22,w:19},{l:82,b:5,h:25,w:19},{l:91.5,b:24,h:22,w:17}];
/* 所有地面角色腳底都要踩在地面（離底部 30% 以內）；之後若要有飛行小妖，要設計成鳥形 */
const FPOS_D=[{l:18,b:24,h:40,w:26},{l:41,b:27,h:15,w:11},{l:32,b:13,h:16,w:11},{l:41,b:5,h:17,w:12}];
const FPOS2_D={l:38,b:8,h:32,w:16},FPOS2_M={l:38,b:10,h:30,w:19}; /* 卷末試煉的第二隻魔王（舊站位，已改用 FDUO） */
/* 2026-12-06 使用者：卷末試煉（及沒有小妖的雙魔王）兩隻魔王地位相等 → 同樣大小並排 */
/* 同日使用者：兩隻完全對齊太呆板 → 一前一後、上下錯開（第一隻前排偏低、第二隻後排偏高），大小仍一樣 */
const FDUO_D=[{l:15,b:8,h:36,w:22},{l:39,b:20,h:36,w:22}],FDUO_M=[{l:14,b:10,h:34,w:24},{l:38,b:22,h:34,w:24}];
const duo=()=>!!(stage&&stage.boss2&&!pnum());const dpos=()=>PHONE()?FDUO_M:FDUO_D;
/* 有搭檔魔王的關卡：[搭檔, 小妖1, 小妖2] */
const PPOS_D=[{l:35,b:4,h:30,w:21},{l:43,b:28,h:15,w:11},{l:45,b:8,h:16,w:11}],PPOS_M=[{l:40,b:30,h:24,w:21},{l:27,b:16,h:13,w:13},{l:43,b:3,h:13,w:13}]; /* 手機戰場窄、血量牌寬：搭檔站後排，兩隻小妖高低錯開，血量牌才不會疊在一起 */
/* 兩位搭檔（車遲國三大仙）：[搭檔1, 搭檔2, 小妖] */
const PPOS2_D=[{l:35,b:4,h:30,w:21},{l:42,b:27,h:26,w:18},{l:46,b:8,h:16,w:11}],PPOS2_M=[{l:26,b:3,h:24,w:20},{l:39,b:30,h:24,w:21},{l:43,b:4,h:13,w:13}];
/* 中頭目關：[中頭目站後排中間, 小妖前排左, 小妖前排右]；小妖不站魔王血量牌底下 */
const CPOS_D=[{l:39,b:25,h:28,w:21},{l:34,b:4,h:16,w:11},{l:46,b:6,h:16,w:11},{l:24,b:2,h:15,w:10}],CPOS_M=[{l:37,b:30,h:24,w:25},{l:30,b:2,h:13,w:13},{l:44,b:8,h:13,w:13},{l:10,b:2,h:12,w:12}]; /* 第 4 格：第 26 關考驗多出的小妖 */
const pkeys=()=>stage?[].concat(stage.partner||[],stage.chief||[]):[]; /* partner 可以是一個 key 或陣列；中頭目站搭檔的位置 */
const pnum=()=>pkeys().length||(stage&&stage.boss2&&stage.mini.length?1:0); /* 鎮妖塔守關：雙魔王又有小妖時，第二隻魔王站搭檔的位置 */
const ppos=()=>stage&&stage.chief&&!stage.partner?(PHONE()?CPOS_M:CPOS_D):pkeys().length>1?(PHONE()?PPOS2_M:PPOS2_D):(PHONE()?PPOS_M:PPOS_D);
const FPOS_M=[{l:17,b:27,h:39,w:30},{l:41,b:30,h:13,w:13},{l:32,b:16,h:13,w:13},{l:41,b:8,h:14,w:14}];/* 手機 4:3 戰場 */
const slots=()=>PHONE()?SLOT_M:SLOT_D;
const fpos=()=>PHONE()?FPOS_M:FPOS_D;
/* 角色身上的血量：數字＋細血條 */
const hpx=u=>{const r=Math.max(0,u.hp/u.max);return `<span class="hpx ${r<.25?"crit":r<.5?"low":""}" aria-label="${u.n} 血量 ${u.hp} / ${u.max}"><b>${u.hp}</b><small>/${u.max}</small><i style="width:${r*100}%"></i></span>`};
/* 紫金葫蘆演出：葫蘆出現在主角手上（主角面向左，葫蘆口朝左） */
const MOUTH=[.24,.18]; /* 葫蘆口在圖上的位置（左起、上起比例） */
const eatHeal=()=>{if(abOn("nanji-1"))healPct(.03);if(!isMain("bj")||main.hp<=0)return;const h=Math.round(main.max*.08);main.hp=Math.min(main.max,main.hp+h);battleLater(()=>{floatNum(main,"+"+h,"heal");bubble(main,"吃飽了！")},400);update()};
const dropDan=(f,extra=0)=>{
  const bear=party.find(p=>p.mid==="heixiong"&&p.hp>0);
  const n=(f.boss?3:1)+(f.shinyK?3:0)+extra+(bear?1:0)+(abOn("longwang-2")?1:0);
  stats.dan+=n;
  const showDrop=()=>floatNum(f,"妖丹 +"+n,"dan");
  if(bear){
    const scene=playMonsterFeatSequence(bear,f,()=>{showDrop();monsterFeatArt(bear,bear)},"・妖丹 +1");
    if(scene)return scene;
    monsterFeatCue(bear,"・妖丹 +1");monsterFeatArt(bear,bear);
  }
  showDrop();
};
const showGourd=()=>{loadViewImages("gourdfx");const g=$("gourdfx"),st=$("stage").getBoundingClientRect(),m=elOf(main).getBoundingClientRect();
  g.style.left=(m.left-st.left+m.width*.22)+"px";g.style.top=(m.top-st.top+m.height*.42)+"px";
  g.classList.remove("suck","gulp","shake");void g.offsetWidth;g.classList.add("on")};
const hideGourd=()=>$("gourdfx").classList.remove("on","suck","gulp","shake");
/* 紫金葫蘆：這場的魔王還沒收服、血量在 20% 以下 */
const canCatch=f=>f&&f.boss&&!f.partner&&f.hp>0&&!(stage&&(stage.trial||stage.tower))&&!(save.caught[stage.boss]&&!(f.shinyK&&!save.shiny[f.shinyK]))&&!f.caughtNow; /* 異色版還沒收服過也能收 */
const gourdReady=f=>canCatch(f)&&f.hp<=f.max*BAL.gourdHP;
const gourdRate=f=>f.hp<=1?BAL.gourdOne:BAL.gourdHi-(BAL.gourdHi-BAL.gourdLo)*Math.min(1,f.hp/(f.max*BAL.gourdHP));
const chips=f=>f.weak.map(([e,s])=>s?`<span class="chip" style="background:var(--${e})">${e}</span>`:'<span class="chip">？</span>').join("");
/* 三分支各三層，層級同時是本層花費；整條成本 1+2+3=6。 */
const TALENT_COMMON={
 war:{n:'戰技',d:'強化攻擊選擇',nodes:[['精準','主角攻擊力 +3%。'],['識破','主角打中弱點時，傷害再 +5%。'],['蓄勢','答對後發動蓄力攻擊或蓄力招式，整招傷害 +8%。']]},
 guard:{n:'護持',d:'增加自身生存能力',nodes:[['強身','主角最大血量 +5%。'],['沉著','每場第一次實際命中的傷害減少 15%；閃避、替身不消耗次數。'],['堅毅','受擊前主角血量低於 40% 時，受到傷害再減少 8%。']]}
};
const TALENT_SELF={
 wk:{n:'本命',d:'悟空・弱點與連勢',nodes:[['破綻追擊','主角對破防中的敵人造成傷害 +5%。'],['棍勢相連','答對後以招式或絕技打中弱點，讓下次答對的招式傷害 +8%；不累積。'],['如意棍法','棍勢相連的加成提高至 15%，取代原本的 8%。']]},
 bj:{n:'本命',d:'八戒・招架與反擊',nodes:[['穩如山','主角處於鐵壁招架期間，受到傷害再減少 5%。'],['護隊回氣','主角替其他隊員擋下攻擊並實際受傷後，回復自身 3% 最大血量；每場最多 2 次。'],['倒打一耙','每回合主角第一次成功反擊傷害 +10%。']]},
 ss:{n:'本命',d:'沙僧・危急時救援',nodes:[['定心承擔','答錯受到的反擊傷害再減少 5%。'],['雪中送炭','任勞任怨救援血量低於 40% 的隊員時，補量由 5% 提高為 6%；仍每回合一次。'],['護心照應','每次捲簾護體期間，第一次實際發動任勞任怨時額外補目標 2% 最大血量；不增加補血次數。']]},
 bl:{n:'本命',d:'龍馬・破陣後護身',nodes:[['踏浪破陣','踏浪突襲攻擊出招時正在蓄力的魔王，整招傷害 +5%。'],['乘風護身','自己答對後破防打斷或用龍馬精神打斷大招，下一次實際受擊傷害減少 10%；每場最多觸發 2 次，每回合最多 1 次，不累積。'],['游龍護身','乘風護身減傷提高至 20%，取代原本的 10%；次數不增加。']]}
};
const talentBranches=id=>({...TALENT_COMMON,self:TALENT_SELF[id]});
const talentBuild=id=>cleanTalents(save)[id]||{war:0,guard:0,self:0};
// 效果只讀出戰主角的快照；隊友即使有自己的配點，也不套用。
const talentOn=(branch,level=1,c=main)=>!!(c&&c===main&&c.talents?.[branch]>=level);
const talentPrime=(c,f,credit)=>{if(credit&&c===main&&isMain('wk')&&talentOn('self',2)&&f.weak.some(w=>w[0]===c.e))stats.tlWkReady=true};
const talentBlInterrupt=c=>{
  if(c!==main||!isMain('bl')||!talentOn('self',2)||stats.tlBlGuardRound===round||(stats.tlBlGuardCount||0)>=2)return;
  stats.tlBlGuardRound=round;stats.tlBlGuardCount=(stats.tlBlGuardCount||0)+1;stats.tlBlGuard=true;bubble(main,'乘風護身！');update();
};
/* 2026-12-30 使用者：收服過異色的妖怪，選角時可切換原色／異色（只換外觀）。
   save.look[id]＝切換時間，負數是用原色、正數是用異色；沒切換過就照舊用異色。 */
const lookShiny=id=>fuSh(id)&&!(save.look[id]<0);
const lookToggle=id=>{if(!fuHave(id)||!fuSh(id))return;save.look[id]=(lookShiny(id)?-1:1)*Math.max(Date.now(),Math.abs(save.look[id]||0)+1);persist()};
const lookBtn=id=>fuHave(id)&&fuSh(id)?`<button type="button" class="lookbtn" data-look="${id}" aria-label="${fuName(id)}改用${lookShiny(id)?"原色":"異色"}">改用${lookShiny(id)?"原色":"異色"}</button>`:"";
/* 切換鈕共用：換完重畫，游標留在同一顆鈕上 */
const lookClick=(ev,draw)=>{const b=ev.target.closest(".lookbtn");if(!b)return false;const id=b.dataset.look,box=ev.currentTarget;lookToggle(id);draw();box.querySelector(`[data-look="${id}"]`)?.focus({preventScroll:true});return true};
const unitOf=id=>{ // 隊伍成員：師徒或已收服的魔王
  if(CH[id]){const z=zhen(id),zm=z?1+ZS_UP:1;return {...CH[id],...jrSkin(id),id,kind:"pc",max:Math.round(BAL.baseHP*BAL.role[ROLE[id]]*lvMul()*zm),atk:Math.round(CH[id].atk*lvMul()*zm),zs:z}}
  if(fuMap.has(id))return fuUnit(fuMap.get(id));
  const b=BOSS[id];const aw=awake(id),m=mstStars(b.cy)+(aw?1:0),mm=(1+BAL.mstUp*(m-1))*lvMul(); /* m＝熟練度星＋覺醒星 */
  const sh=lookShiny(id);
  return {n:b.n,s:b.s,e:b.e,img:sh?shinyImg(id):b.img,fr:sh?"s-"+id:b.fr,shiny:sh,cy:b.cy,...b.ally,max:Math.round(BAL.baseHP*BAL.role[ROLE[b.ally.ai]]*mm),atk:Math.round(b.ally.atk*mm),id:"m-"+id,mid:id,kind:"mon",flip:true,mst:m,awk:aw};
};
const talentUnitOf=id=>{const u=unitOf(id),t=talentBuild(id);return {...u,talents:{...t},max:Math.round(u.max*(t.guard>=1?1.05:1)),atk:Math.round(u.atk*(t.war>=1?1.03:1))}};

/* ---------- 畫面 ---------- */
const elOf=u=>u?$("u-"+u.id):null;
/* 響應式尺寸只以站姿圖為準，不能拿當下的攻擊圖重算角色基準。 */
const idleSpriteBases=new Map();
const idleSpriteRatio=(u,im)=>{
  const key=u.img;
  if(im&&im.naturalWidth&&im.naturalHeight&&(!im.getAttribute||im.getAttribute("src")===key)){
    const ratio=im.naturalWidth/im.naturalHeight;if(key)idleSpriteBases.set(key,{ratio});return ratio;
  }
  if(!key)return 1;
  let base=idleSpriteBases.get(key);
  if(!base){
    const image=new Image();base={ratio:0,image};idleSpriteBases.set(key,base);
    image.onload=()=>{base.ratio=image.naturalWidth/image.naturalHeight;base.image=null;if(inBattle)layoutBattle()}; /* 2026-12-06 iPad 記憶體：量完比例就放掉圖，不要一直佔著 */
    image.onerror=()=>{base.image=null};
    image.src=key;
  }
  return base.ratio||1;
};
const fitBattleUnit=(u,im)=>{
  const p=u.pos,el=elOf(u),tag=$("t-"+u.id),st=$("stage");if(!el||!tag||!st.clientWidth||!st.clientHeight)return;
  const asp=st.clientHeight/st.clientWidth,hOf=(q,r)=>Math.min(q.h,q.w/(r*asp));
  let h=hOf(p,idleSpriteRatio(u,im));
  if(u.boss&&duo())foes.forEach(o=>{if(o!==u&&o.boss&&o.pos)h=Math.min(h,hOf(o.pos,idleSpriteRatio(o)))}); /* 雙魔王一樣高：取較矮的那隻 */
  if(u.partner){const mb=foes.find(o=>o.boss&&!o.partner&&o.pos);if(mb)h=Math.min(h,hOf(mb.pos,idleSpriteRatio(mb))*.9)} /* 2026-12-06 中頭目／搭檔不比主魔王高（最多 90%） */
  const acting=["windup","posing","swing"].some(k=>el.classList.contains(k));
  Object.assign(el.style,{left:p.l+"%",bottom:p.b+"%",height:h+"%",zIndex:acting?90:60-Math.round(p.b)});
  const tw=tag.offsetWidth||0,th=tag.offsetHeight||0;
  tag.style.left=clamp(p.l/100*st.clientWidth,tw/2+2,st.clientWidth-tw/2-2)+"px";
  if(u.shMax){tag.style.top=Math.min((100-p.b+1)/100*st.clientHeight,st.clientHeight-th-2)+"px";tag.style.bottom=""}
  else{tag.style.top="";tag.style.bottom=Math.min((p.b+h)/100*st.clientHeight,st.clientHeight-th-2)+"px"}
};
const layoutBattle=()=>{
  const st=$("stage");if(!st)return;$("game").style.setProperty("--battle-stage-bottom",st.clientHeight+"px");
  party.forEach((p,i)=>{p.pos=slots()[i];fitBattleUnit(p,elOf(p)?.querySelector(".spr img"))});
  let bossN=0,miniN=0;
  const np=pnum();
  const du=duo();
  foes.forEach(f=>{f.pos=f.boss&&du?dpos()[Math.min(bossN++,1)]:f.boss?(bossN++===0?fpos()[0]:np?(q=>f.hs?{...q,h:Math.round(q.h*f.hs)}:q)(ppos()[bossN-2]):(PHONE()?FPOS2_M:FPOS2_D)):(np?ppos()[np+miniN++]:fpos()[++miniN]);fitBattleUnit(f,elOf(f)?.querySelector(".spr img"))});
  /* 2026-12-09 健檢：手機上魔王與搭檔魔王／中頭目的血量牌會疊到幾像素，疊到就把後面那張往右推開 */
  const bt=foes.filter(f=>f.boss).map(f=>$("t-"+f.id)).filter(t=>t&&t.offsetWidth);
  for(let i=1;i<bt.length;i++)for(let j=0;j<i;j++){const a=bt[j].getBoundingClientRect(),c=bt[i].getBoundingClientRect(),dx=Math.min(a.right,c.right)-Math.max(a.left,c.left),dy=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);
    if(dx>0&&dy>0){const mv=c.left>=a.left?dx+3:-(dx+3),cur=parseFloat(bt[i].style.left)||0;bt[i].style.left=clamp(cur+mv,c.width/2+2,st.clientWidth-c.width/2-2)+"px"}}
  if($("sub").classList.contains("one"))fitSub();
};
if(typeof ResizeObserver!=="undefined")new ResizeObserver(()=>{layoutBattle();kaoPlace()}).observe($("stage"));/* 劇情結束後右欄出現、戰場變窄時，考驗標籤也跟著重新定位 */
window.addEventListener("resize",layoutBattle);
const build=()=>{
  const all=[...foes,...party];
  $("units").innerHTML=all.map(u=>{const p=u.pos,isF=!!u.shMax;return `<div class="u ${isF?"foe":"pc"} ${u.flip?"flip":""} ${u.mini?"mini":""} ${u.awk?"awk":""} ${u.zs?"zs":""} ${u.shinyK?"shy":""}" id="u-${u.id}" style="left:${p.l}%;bottom:${p.b}%;height:${p.h}%;z-index:${60-Math.round(p.b)}" ${isF?`role="button" tabindex="0" aria-label="選擇目標：${u.n}"`:""}><div class="bub"></div><div class="arrow">▼</div><div class="spr"><img src="${u.img}" alt="${u.n}"></div>${isF?`<div class="dizzy" style="left:${u.head[0]}%;top:${u.head[1]}%" aria-hidden="true"><i>★</i><i>✦</i><i>★</i></div>`:""}</div>`}).join("");
  /* 徽章與血量放在最上層，誰站在前面都擋不到 */
  $("tags").innerHTML=all.map(u=>{const p=u.pos,isF=!!u.shMax;return isF?`<div class="badge foe ${u.mini?"mini":u.partner?"partner":""}" id="t-${u.id}" style="left:${p.l}%;top:${100-p.b+1}%"></div>`:`<div class="hpt" id="t-${u.id}" style="left:${p.l}%;bottom:${p.b+p.h}%"></div>`}).join("");
  all.forEach(u=>{const im=elOf(u).querySelector("img");if(im.complete)fitBattleUnit(u,im);else im.addEventListener("load",()=>fitBattleUnit(u,im),{once:true});});
  all.forEach(u=>{const im=elOf(u).querySelector("img");im.addEventListener("error",()=>{const d=document.createElement("div");d.className="sealf";d.textContent=u.s[0];d.style.background=`var(--${u.e})`;im.replaceWith(d)},{once:true})});
  foes.forEach((f,i)=>{const el=elOf(f);const sel=()=>{if(cmdOn&&f.hp>0){target=i;update()}};el.addEventListener("click",sel);el.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();sel()}})});
};
/* 唐僧表情：依倒下的隊員數換表情，換表情時從 3 句台詞隨機挑 1 句（2026-12-02） */
const TS_FACE=["happy","frown","sweat","cry"];
const TS_LINES=[["妖怪|算什麼！","有徒兒在，|不怕！","好徒兒，|靠你們了"],["徒兒|小心啊…","這妖怪|不好惹…","阿彌陀佛…"],["徒兒|快想辦法！","貧僧|腿都軟了…","撐住、|撐住啊！"],["徒弟救我！","嗚嗚…|快救為師！","為師|要被吃了！"]]; /* 「|」是語意斷點：只在這裡換行 */
let tsMood=-1,tsLine="";
const tsFace=()=>{const d=Math.min(3,party.filter(p=>p.hp<=0).length);
  if(d!==tsMood){tsMood=d;tsLine=TS_LINES[d][Math.floor(Math.random()*TS_LINES[d].length)]}
  return `<div class="tsface d${d}"><img src="art/ts-${TS_FACE[d]}.webp" alt="唐僧"><q>${tsLine.split("|").map(t=>`<span>${t}</span>`).join("")}</q></div>`};
const vitalsFeedback=new WeakMap();
const showVitalsChange=u=>{
  const old=vitalsFeedback.get(u);
  const current={shield:u.sh,guard:u.guard||0,control:[!!u.dazed,!!u.miss,!!u.soaked,!!u.bottle,!!u.well,!!u.poison],buff:u.buff||1};
  vitalsFeedback.set(u,current);
  if(!old||!inBattle)return;
  if(current.shield!==old.shield||current.guard>old.guard)battleFeedback(u,"shield",{heavy:current.shield===0});
  if(current.control.some((active,i)=>active&&!old.control[i]))battleFeedback(u,"control");
  if(current.buff>old.buff)battleFeedback(u,"boost");
};
const tacRow=()=>{const g=relic?.gain()||"";return `<div class="morale${g?" has-gain":""}" id="tac-row" style="border:0;padding:0">戰術${g?"":"<span></span>"}<b style="color:var(--gold2)">${TAC[tactic]}</b>${g}</div>`}; /* 2026-12-30 使用者：造化加成顯示在戰鬥介面 */
const update=()=>{
  /* 2026-12-03 使用者：戰鬥配樂維持一首，魔王半血不再換成 boss 配樂（music/boss.mp3 暫不使用） */
  focusFoe();
  foes.forEach((f,i)=>{
    const el=elOf(f);if(!el)return;
    showVitalsChange(f);
    el.classList.toggle("broken",f.broken>0);el.classList.toggle("tg",i===target&&f.hp>0&&cmdOn);el.classList.toggle("now-ring",cur===f.id);
    const tg=$("t-"+f.id);tg.innerHTML=`<span class="sh">${f.broken>0?"破":f.sh}</span>`+chips(f)+hpx(f)+(f.charging?'<span class="warnchip" title="下回合放大招">⚠</span>':"");tg.classList.toggle("broken",f.broken>0);tg.classList.toggle("gone",!!f.dead);
  });
  party.forEach(p=>{const el=elOf(p);if(!el)return;showVitalsChange(p);const tg=$("t-"+p.id),guard=p.hp>0&&p.guard>0?p.guard:0,veil=p.hp>0?Math.max(0,(stats?.ssGuardTo||0)-round+1):0,cover=p.hp>0&&stats?.duoCover===p.id;
    tg.innerHTML=`<span class="chip" style="background:var(--${p.e})">${p.e}</span>`+hpx(p)+
      (guard||cover?`<span class="spc-status spc-status-guard">${guard?"招架 "+guard:"護駕 1 次"}</span>`:veil?`<span class="spc-status spc-status-veil">護體 ${veil}</span>`:"");
    tg.classList.toggle("ko",p.hp<=0);el.classList.toggle("spc-guarding",!!(guard||cover));
    el.classList.toggle("ko",p.hp<=0);el.classList.toggle("now-ring",cur===p.id)});
  const tf=foes[target]||foes[0];
  if(tf)$("bossbar").innerHTML=`<div class="nm"><b>${tf.n}</b><small>${tf.boss?"BOSS":tf.role}</small></div><div class="bar"><i style="width:${tf.hp/tf.max*100}%"></i></div><div class="weakrow">妖氣盾 ${tf.broken>0?"<b style='color:#ff8f82'>破防中</b>":tf.sh+" / "+tf.shMax}　弱點 ${chips(tf)}${tf.charging?`<span class="warn">⚠ 下回合：${tf.sp.name}</span>`:""}${tf.tip?`<span class="tipx">${tf.tip}</span>`:""}</div>`;
  $("plist").style.setProperty("--n",party.length);$("plist").style.setProperty("--n2",Math.ceil(party.length/2));
  $("plist").innerHTML=tsFace()+party.map(p=>{const r=p.hp/p.max;return `<div class="pr ${cur===p.id?"now":""} ${r<=0?"ko":r<.25?"crit":r<.5?"low":""}"><span class="n">${p===main?'<span style="color:var(--gold2)">★</span>':""}${p.s}${p.zs?'<b class="zs-mk" title="真身">真</b>':""}<small>${p===main?"你":p.kind==="mon"?p.type:"電腦"}</small></span><span class="hpn">${p.hp}<small> / ${p.max}</small></span><div class="bar"><i style="width:${r*100}%"></i></div></div>`}).join("")+
    `<div class="morale" title="士氣影響隊友的攻擊：士氣 5 是原本的 100%，每多或少 1 點，±8%">士氣<div class="bar"><i style="width:${morale*10}%"></i></div><b>${morale}<small class="mor-pct ${moralePct()>0?"up":moralePct()<0?"dn":""}">隊友攻 ${moralePct()>0?"+":moralePct()<0?"−":"±"}${Math.abs(moralePct())}%</small></b></div>${tacRow()}<button class="buffbtn" type="button">查看加成狀態</button>`;
  const ord=[main,...allies,...foes];
  $("order").innerHTML='<span class="lab">行動順序</span>'+ord.map(u=>`<span class="pt ${u.shMax?"foe":""} ${u===main?"me":""} ${cur===u.id?"now":""} ${u.hp<=0?"out":""}" title="${u.n}"><img src="${u.img}" alt="${u.n}"></span>`).join("");
  $("order").querySelectorAll("img").forEach(im=>im.addEventListener("error",()=>im.remove(),{once:true}));
  drawMenu();
  layoutBattle();
};
const duoOptions=()=>Object.entries(DUO).flatMap(([key,d])=>{
  if(!main||!d.pair.includes(main.id))return [];
  const partner=allies.find(p=>p.id===d.pair.find(id=>id!==main.id));
  return partner?[{key,d,partner}]:[];
});
const duoReason=({key,partner})=>{
  if(stats.duoUsed)return "本場已用過";
  if(partner.hp<=0||allyBlocked(partner))return "搭檔無法行動";
  if(energy<SPC_COST)return "能量不足";
  const f=foes[target];
  return key!=="guard"&&(!f?.boss||f.hp<=0)?"請選魔王":"";
};
const drawMenu=()=>{
  const m=$("menu");m.classList.toggle("on",cmdOn);
  const tf=foes[target];
  const canRev=tf&&!tf.mini&&tf.weak.some(w=>!w[1]);
  const sp=main&&SPC[main.id],spReady=main&&energy>=SPC_COST;
  const pairs=duoOptions();
  const defendLevel=twR("hard")?"難題":"易題";
  if(menuMode==="special"){
    m.innerHTML=`<div class="ttl">選擇絕技</div><div class="duo-choice">
      <button class="mi spc" data-cmd="solo" ${cmdOn&&spReady?"":"disabled"} title="${sp.d}"><span>單人・${sp.n}</span><em>難題</em></button>
      ${pairs.map(option=>{const reason=duoReason(option);return `<button class="mi spc" data-duo="${option.key}" ${cmdOn&&!reason?"":"disabled"} title="${option.d}"><span>雙人・${option.d.n}</span><em>${reason||"難題・每場一次"}</em></button>`}).join("")}
      <button class="mi" data-cmd="back"><span>返回指令</span></button></div>`;
    return;
  }
  if(menuMode==="more"){
    const left=pillLeft();
    m.innerHTML=`<div class="ttl">道具（本回合還能用 ${left} 件）</div>`+Object.entries(PILLS).map(([k,v])=>{const n=save.items[k]||0,reason=pillReason(k),b=k==="needle"?bossOf():null;return `<button class="mi item-use" data-pill="${k}" ${cmdOn&&!reason?"":"disabled"} title="${v.d}${reason?'；'+reason:''}"><span>${pillIcon(v)}${v.n}<small>${reason||(b?b.n+'・盾 −2':v.d)}</small></span><em>×${n}</em></button>`}).join("")+
      `<button class="mi" data-cmd="tac"><span>戰術</span><em>▸</em></button><button class="mi" data-cmd="back"><span>返回</span></button>`;
    return;
  }
  if(menuMode==="tac"){
    m.innerHTML=`<div class="ttl">戰術（不花回合）</div>`+Object.entries(TAC).map(([k,v])=>`<button class="mi" data-tac="${k}" aria-pressed="${k===tactic}"><span>${v}<small>${tacInfo(k)}</small></span></button>`).join("")+`<button class="mi" data-cmd="back"><span>返回</span></button>`;
  }else{
    m.innerHTML=`<div class="ttl battle-menu-title"><span>${main?main.s:""}　目標：${tf?tf.s:""}</span>
    <button type="button" data-battle-speed aria-label="動畫加速" aria-pressed="${battleSpeed===2}" ${cmdOn?"":"disabled"}>動畫 ×${battleSpeed}</button></div>
    <button class="mi" data-cmd="rev" ${cmdOn&&canRev?"":"disabled"}><span>揭露弱點</span><em>${tf&&tf.mini?"小妖不用":tf&&!tf.weak.some(w=>!w[1])?"已全揭露":(boost?"追擊×"+boost+"・":"")+"中題"}</em></button>
    <button class="mi" data-cmd="skill" ${cmdOn?"":"disabled"}><span>${main?main.skill:"招式"}</span><em>${boost?"×"+(boost+1)+"・":""}${boost>=3?"難題":"中題"}</em></button>
    ${sp?`<button class="mi spc" data-cmd="spc" ${cmdOn&&spReady?"":"disabled"} title="${pairs.length?"選擇單人絕技或雙人合體技":sp.d}"><span>${pairs.length?"絕技":sp.n}</span><em>${spReady?(pairs.length?"選擇招式":"難題"):"能量 "+energy+"/3"}</em></button>`:""}
    ${sfNow?`<button class="mi sfm${sfLit(sfNow)?" lit":""}" data-cmd="sf" ${cmdOn&&round>=sfReady?"":"disabled"} title="${SF[sfNow].sp[1]}"><span>${SF[sfNow].sp[0]}</span><em>${round>=sfReady?"中題":"等 "+(sfReady-round)+" 回合"}</em></button>`:""}
    ${sfNow&&morale>=10&&energy>=3?`<button class="mi ult" data-cmd="ult" ${cmdOn?"":"disabled"} title="用掉全部能量，${ultMoraleHint()}"><span>全隊合擊</span><em>難題</em></button>`:""}
    ${canCatch(foes.find(x=>x.boss))?`<button class="mi gourd" data-cmd="gourd" ${cmdOn&&gourdReady(tf)?"":"disabled"}><span>收服</span><em>${gourdReady(tf)?"易題・"+Math.round(gourdRate(tf)*100)+"%":"魔王血≤20%"}</em></button>`:""}
    <button class="mi" data-cmd="more" ${cmdOn?"":"disabled"}><span>道具・戰術</span><em>▸</em></button>
    <button type="button" class="mi" data-cmd="leave" ${cmdOn?"":"disabled"}><span>返回大廳</span></button>
    <div class="boostrow"><span>蓄力</span>${[1,2,3].map(i=>`<button class="dot ${i<=boost?"use":i<=energy?"have":""}" data-b="${i}" aria-label="蓄力 ${i} 格" ${i>energy||!cmdOn?"disabled":""}></button>`).join("")}
    <button type="button" class="defend-btn" data-cmd="defend" aria-label="防禦蓄氣，${defendLevel}" title="答對${defendLevel}：本回合主角受到的攻擊傷害減半，能量 +1" ${cmdOn?"":"disabled"}>防禦蓄氣</button></div>
    <div class="hint">點妖怪換目標</div>`;
    if(pulseSel&&cmdOn){const el=m.querySelector(pulseSel);if(el)el.classList.add("pulse")}
    m.dataset.n=m.querySelectorAll(".mi").length; /* 2026-12-09 指令數，給 CSS：雙欄版超過 6 個改三欄，不讓選單超出畫面 */
  }
};
let subT;
/* 訊息停留時間倍率（2026-11-26 使用者覺得訊息跳太快，放慢）*/
const MSG=1.6;
/* 魔王倒下的台詞：停在畫面上，點一下（或按 Enter／空白鍵）才繼續 */
const sayWait=(line,who="")=>new Promise(res=>{
  clearTimeout(subT);$("sub").classList.remove("one");$("sub-line").style.fontSize="";
  if(inBattle){line=who?`${who}：${line}`:line;who=""}
  $("sub-who").textContent=who;$("sub-line").textContent=line;
  const s=$("sub");s.classList.add("on","wait");if(inBattle)fitSub();let done=false;
  const fin=e=>{if(done)return;if(e.type==="keydown"&&!["Enter"," "].includes(e.key))return;if(e.type==="click"&&e.target.closest&&e.target.closest("[data-bgm]"))return; /* 點音樂鈕只切音樂，不跳過台詞 */
    e.preventDefault();e.stopPropagation();done=true;s.classList.remove("on","wait");
    document.removeEventListener("click",fin,true);document.removeEventListener("keydown",fin,true);res()};
  battleLater(()=>{document.addEventListener("click",fin,true);document.addEventListener("keydown",fin,true)},300);
});
/* 2026-11-29 使用者：戰鬥中的對白不要變兩行 → 戰鬥中一律走 sayOne（名字併進同一行，太長自動縮字） */
const say=(line,who="",ms=2200)=>{if(inBattle)return sayOne(who?`${who}：${line}`:line,ms);sayRaw(line,who,ms)};
/* 小妖未設定 die 台詞；只讓有專屬台詞的魔王說話，其餘顯示死亡提示。 */
const sayDefeat=async f=>{
  const line=typeof f.die==="string"?f.die.trim():"";
  if(f.boss&&line){if(!FAST)await sayWait(line,f.n);else say(line,f.n,1600)}
  else sayOne(`${f.n||f.s||"小妖"}倒下了！`,1600);
};
const sayRaw=(line,who="",ms=2200)=>{ms=Math.max(2600,ms*MSG);$("sub").classList.remove("one");$("sub-line").style.fontSize="";$("sub-who").textContent=who;$("sub-line").textContent=line;$("sub").classList.add("on");clearTimeout(subT);subT=battleLater(()=>$("sub").classList.remove("on"),ms)};
/* 對白泡泡畫在獨立的上層 #bubs（2026-11-28 使用者：主角對白被血量擋住），位置跟著角色頭頂，再往上避開血量標籤 */
const bubble=(u,t,ms=1200)=>{ms=Math.max(1700,ms*MSG);const el=elOf(u);if(!el)return;
  const layer=$("bubs"),st=$("stage").getBoundingClientRect(),r=el.getBoundingClientRect();
  let b=document.getElementById("bub-"+u.id);if(!b){b=document.createElement("div");b.className="bub2";b.id="bub-"+u.id;layer.appendChild(b)}
  b.textContent=t;const w=b.offsetWidth||80,cx=r.left+r.width/2-st.left;
  const tg=document.getElementById("t-"+u.id),tr=tg&&tg.getBoundingClientRect(),hd=tr&&tr.width&&tr.top<r.top+r.height*.5?Math.min(r.top,tr.top):r.top; /* 頭上有血量標籤就停在它上面 */
  b.style.left=Math.min(st.width-w/2-4,Math.max(w/2+4,cx))+"px";b.style.top=Math.max((b.offsetHeight||22)+2,hd-st.top-4)+"px";
  b.classList.add("on");clearTimeout(b._t);b._t=battleLater(()=>b.classList.remove("on"),ms)};
const hitStyles=new WeakMap();
const feedbackColors={hit:"#ffb077",heal:"#88efb0",shield:"#8cddff",control:"#d3a4ff",boost:"#ffda79",loot:"#ffd86a"};
let lastFeedbackSound=-Infinity;
const battleFeedback=(u,kind,{color,heavy=false,dir,delay=0}={})=>{
  const body=elOf(u);if(!inBattle||!body)return;
  if(RM)delay=0;
  const marker=document.createElement("span");
  marker.className="battle-feedback";marker.dataset.kind=kind;
  marker.classList.toggle("strong",heavy);marker.setAttribute("aria-hidden","true");
  marker.style.setProperty("--feedback-color",color||feedbackColors[kind]);
  marker.style.setProperty("--feedback-delay",battleMs(delay)+"ms");
  body.querySelector(`.battle-feedback[data-kind="${kind}"]`)?.remove();
  body.appendChild(marker);
  battleLater(()=>marker.remove(),delay+520);
  if(kind==="hit"&&!RM){
    const sprite=body.querySelector(".spr");
    if(sprite?.animate){
      const shift=(dir||((u.boss||u.mini)?-1:1))*(heavy?14:7);
      sprite._battleRecoil?.cancel();
      sprite._battleRecoil=sprite.animate([
        {translate:"0 0",rotate:"0deg"},
        {translate:`${shift}px 1px`,rotate:`${shift/2}deg`,offset:.19},
        {translate:`${-shift*.22}px 0`,rotate:"0deg",offset:.68},
        {translate:"0 0",rotate:"0deg"}
      ],{duration:battleMs(heavy?300:230),delay:battleMs(delay),easing:"cubic-bezier(.2,.74,.24,1)"});
    }
    const now=performance.now();
    if(now-lastFeedbackSound>=battleMs(130)){lastFeedbackSound=now;specialSound(heavy?"contact-heavy":"contact")}
  }
};
const floatNum=(u,t,cls="",effect)=>{
  const el=elOf(u);if(!el)return;
  const pending=hitStyles.get(u);hitStyles.delete(u);
  const damage=typeof t==="number"&&t>0||cls==="mon-feat-damage";
  const kind=damage?"hit":cls==="heal"&&/^\+\d+$/.test(String(t))&&Number(t)>0?"heal":
    cls==="mon-feat-chip"||cls==="spc-shield-loss"?"shield":cls==="dan"?"loot":"";
  const style={...pending,...effect,heavy:effect?.heavy??pending?.heavy??cls==="weak"};
  if(kind)battleFeedback(u,kind,style);
  const s=document.createElement("span");s.className="num "+cls;s.textContent=t;
  if(kind)s.classList.add("num-feedback");
  if(style.delay&&!RM)s.style.setProperty("--feedback-delay",battleMs(style.delay)+"ms");
  el.appendChild(s);battleLater(()=>s.remove(),950+(style.delay||0));
};

/* 攻擊逐格：素材均沿用站姿基準高度，姿勢寬度依圖片原比例自然變化。 */
const FRAME_POSES={"banlan":["wind","atk","fol"],"niujiang":["wind","atk","fol"],"baoshao":["wind","atk","fol"],"lingxu":["wind","atk","fol"],"hukui":["wind","atk","fol"],"shimo":["wind","atk","fol"],"boyue":["wind","atk","fol"],"shiwei":["wind","atk","fol"],"jiruhuo":["wind","atk","fol"],"xunjiang":["wind","atk","fol"],"guipo":["wind","atk","fol"],"xiewei":["wind","atk","fol"],"jiasha":["wind","atk","fol"],"benbo":["wind","atk","fol"],"jialuohan":["wind","atk","fol"],"youlai":["wind","atk","fol"],"zhizhu":["wind","atk","fol"],"baimian":["wind","atk","fol"],"shujiang":["wind","atk","fol"],"huangshi":["wind","atk","fol"],"tuying":["wind","atk","fol"],"bishu":["wind","atk","fol"],"bichen":["wind","atk","fol"],"luli":["wind","atk","fol"],"yangli":["wind","atk","fol"],"jinjiao":["wind","atk","fol"],"tieshan":["wind","atk","fol"],"wukong":["wind","atk","fol"],"bajie":["wind","atk","fol"],"shaseng":["wind","atk","fol"],"bailongma":["wind","atk","fol"],"yin":["wind","atk","fol"],"xiong":["wind","atk","fol"],"te":["wind","atk","fol"],"liuzei":["wind","atk","fol"],"wolf":["atk"],"pangolin":["atk"],"fox":["atk"],"bai":["wind","atk","fol"],"heixiong":["wind","atk","fol"],"hu":["wind","atk","fol"],"huangfeng":["wind","atk","fol"],"baigu":["wind","atk","fol"],"huangpao":["wind","atk","fol"],"yinjiao":["wind","atk","fol"],"qingshi":["wind","atk","fol"],"kulou":["atk"],"chanchu":["atk"],"lujiao":["atk"],"honghai":["wind","atk","fol"],"tuolong":["wind","atk","fol"],"huli":["wind","atk","fol"],"linggan":["wind","atk","fol"],"huoyun":["atk"],"xiejiang":["atk"],"liyu":["atk"],"dujiao":["wind","atk","fol"],"xiezi":["wind","atk","fol"],"liuer":["wind","atk","fol"],"niumo":["wind","atk","fol"],"niutou":["atk"],"xieji":["atk"],"yuhu":["atk"],"jiutou":["wind","atk","fol"],"huangmei":["wind","atk","fol"],"saitaisui":["wind","atk","fol"],"baiyan":["wind","atk","fol"],"jiaobing":["atk"],"naoseng":["atk"],"zhuyi":["atk"],"baixiang":["wind","atk","fol"],"dapeng":["wind","atk","fol"],"bailu":["wind","atk","fol"],"laoshu":["wind","atk","fol"],"xiaozuan":["atk"],"xiangdun":["atk"],"shuyi":["atk"],"baozi":["wind","atk","fol"],"jiuling":["wind","atk","fol"],"xiniu":["wind","atk","fol"],"yutu":["wind","atk","fol"],"baobing":["atk"],"xidun":["atk"],"tuyao":["atk"],"diao":["atk"],"gui":["atk"],"mao":["atk"]};
/* 2026-12-07 使用者「讓異色魔王也會換姿勢」：異色版的蓄力／出招／收招圖 art/<格>-s-<魔王>.webp，動作名 "s-<魔王>" */
Object.keys(SHINY).forEach(b=>{FRAME_POSES["s-"+b]=["wind","atk","fol"]});
const frBad=new Set();
/* 2026-12-06 iPad 又出現「此網站反覆發生問題」：以前一開網頁就下載全部角色的動作圖（約 200 張、解碼後約 250 MB），
   iPad Safari 記憶體不夠會被重開。改成開戰時只預載這一場上場角色的動作圖。 */
Object.entries(FRAME_POSES).forEach(([fr,poses])=>["wind","atk","fol"].forEach(k=>{if(!poses.includes(k))frBad.add(k+fr)}));
const preFrames=units=>units.forEach(u=>{const fr=u&&u.fr;if(!fr||!FRAME_POSES[fr])return;["wind","atk","fol"].forEach(k=>{const key=k+fr;if(frBad.has(key))return;const i=new Image();i.onerror=()=>frBad.add(key);i.src=`art/${k}-${fr}.webp`})});
const setFrame=(a,k)=>{
  const el=elOf(a);if(!el)return false;const im=el.querySelector(".spr img");if(!im)return false;
  idleSpriteRatio(a,im);im.style.height="";
  if(k==="idle"||!a.fr||frBad.has(k+a.fr)){im.src=a.img;return k==="idle"}
  im.src=`art/${k}-${a.fr}.webp`;return true;
};
/* 妖怪被動在效果實際發生時亮出來源；特效跟著角色，血量標籤留在原位。 */
const featImage=(id,kind)=>`art/feat-${id}-${kind}.webp`;
const findMonster=id=>party.find(p=>p.mid===id&&p.hp>0);
const monsterFeatScenes=new Set(["honghai","liuzei","heixiong"]);
const monsterFeatPortrait=(id,shiny)=>shiny?`art/atk-s-${id}.webp`:featImage(id,"pose");
const monsterFeatFrames=(id,shiny)=>{
  const key=shiny?"s-"+id:id;
  const wind=`art/wind-${key}.webp`,follow=`art/fol-${key}.webp`;
  const cast=monsterFeatPortrait(id,shiny);
  return id==="heixiong"?[wind,follow,cast]:[wind,cast,follow];
};
const featPreloads=new Map();
const preloadMonsterFeats=ids=>{
  const files=new Set(ids.filter(id=>MPASSIVE[id]&&!fuMap.has(id)).flatMap(id=>{
    const shiny=lookShiny(id);
    const fx=featImage(id,"fx");
    if(RM)return [fx];
    return monsterFeatScenes.has(id)?[fx,...monsterFeatFrames(id,shiny)]:[fx,monsterFeatPortrait(id,shiny)];
  }));
  for(const src of featPreloads.keys())if(!files.has(src))featPreloads.delete(src);
  for(const src of files){
    if(featPreloads.has(src))continue;
    const image=new Image();
    featPreloads.set(src,image);
    image.onerror=()=>{if(featPreloads.get(src)===image)featPreloads.delete(src)};
    image.src=src;
  }
};
const MON_FEAT_DURATION=1360,MON_FEAT_IMPACT=870;
const playMonsterFeatSequence=(c,target,onImpact,detail="")=>{
  if(RM||!inBattle||!c||!target)return;
  const id=c.mid;
  const played=stats.featActions??=new Set();
  if(played.has(id))return;
  const frames=monsterFeatFrames(id,c.shiny),fx=featImage(id,"fx");
  if(![...frames,fx].every(src=>{
    const image=featPreloads.get(src);
    return image?.complete&&image.naturalWidth;
  }))return;
  const body=elOf(c),dest=elOf(target),stageEl=$("stage");
  if(!body||!dest)return;
  const field=stageEl.getBoundingClientRect(),box=body.getBoundingClientRect();
  if(!field.width||!field.height||!box.height)return;
  const source=specialPoint(c,.55),other=specialPoint(target,.55),collect=id==="heixiong";
  const from=collect?other:source,to=collect?source:other;
  const scene=document.createElement("div"),actor=document.createElement("div"),flight=document.createElement("img");
  scene.className="mon-feat-scene";scene.dataset.caster=id;scene.style.setProperty("--feat-duration",`${MON_FEAT_DURATION}ms`);
  scene.setAttribute("aria-hidden","true");
  actor.className="mon-feat-actor";
  const width=Math.min(field.width*.43,Math.max(96,box.width*1.32));
  actor.style.width=width+"px";
  actor.style.height=Math.min(field.height*.72,box.height*1.14)+"px";
  actor.style.left=clamp(source.x,width/2+5,field.width-width/2-5)+"px";
  actor.style.top=clamp(box.bottom-field.top,0,field.height-3)+"px";
  actor.style.setProperty("--feat-step",`${-clamp(field.width*.075,24,116)}px`);
  for(const src of frames){
    const image=document.createElement("img");
    image.alt="";image.src=src;
    if(src!==featImage(id,"pose")&&c.flip)image.className="feat-facing-left";
    actor.appendChild(image);
  }
  flight.className="mon-feat-flight";flight.alt="";flight.src=fx;
  const flightWidth=clamp(field.width*(id==="honghai"?.28:.18),82,id==="honghai"?390:230);
  const edge=flightWidth*.55+4,fromX=clamp(from.x,edge,field.width-edge),toX=clamp(to.x,edge,field.width-edge);
  flight.style.left=fromX+"px";flight.style.top=from.y+"px";
  flight.style.width=flightWidth+"px";
  flight.style.setProperty("--feat-dx",toX-fromX+"px");
  flight.style.setProperty("--feat-dy",to.y-from.y+"px");
  scene.append(actor,flight);stageEl.appendChild(scene);
  if(id==="honghai"){
    const charge=document.createElement("span");charge.className="mon-feat-fire-charge";
    charge.style.left=(source.x-width*.40)+"px";charge.style.top=source.y+"px";
    scene.appendChild(charge);
    battleLater(()=>{if(scene.isConnected)specialSound("fire-sweep")},430);
  }
  played.add(id);(stats.featPoses??=new Set()).add(id);
  body.classList.add("mon-feat-performing");
  bubble(c,MPASSIVE[id].n+detail,1150);
  const battle=stats;
  return new Promise(resolve=>{
    battleLater(()=>{if(inBattle&&stats===battle)onImpact()},MON_FEAT_IMPACT);
    battleLater(()=>{scene.remove();body.classList.remove("mon-feat-performing");resolve()},MON_FEAT_DURATION);
  });
};
/* 首次被動的放大演出排在目前動作結算後，讓多隻妖怪接連發動時也能看清楚。 */
const MON_FEAT_SPOTLIGHT=1180;
const queueMonsterFeatSpotlight=(c,detail)=>{
  const id=c.mid;
  if(RM||!inBattle||!c.hp||monsterFeatScenes.has(id)||stats.featActions?.has(id))return;
  const queue=stats.featSpotlights??=new Map();
  if(!queue.has(id))queue.set(id,{id,name:c.n,shiny:c.shiny,detail});
};
const monsterFeatSpotlightReady=async images=>{
  const loaded=()=>images.every(image=>image?.complete&&image.naturalWidth);
  if(images.some(image=>!image?.decode))return loaded();
  let timer;
  const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1000)});
  try{return await Promise.race([Promise.all(images.map(image=>image.decode())).then(loaded,()=>false),timeout])}
  finally{clearTimeout(timer)}
};
const showQueuedMonsterFeatSpotlights=async()=>{
  const battle=stats,queue=battle.featSpotlights;
  if(!queue?.size)return;
  const entries=[...queue.values()];queue.clear();
  const loaded=await Promise.all(entries.map(({id,shiny})=>monsterFeatSpotlightReady([
    featPreloads.get(monsterFeatPortrait(id,shiny)),featPreloads.get(featImage(id,"fx"))
  ])));
  for(const [i,feat] of entries.entries()){
    if(!inBattle||stats!==battle)return;
    if(!loaded[i]||battle.featActions?.has(feat.id))continue;
    const {id,name,shiny,detail}=feat;
    const overlay=document.createElement("div"),panel=document.createElement("div"),title=document.createElement("div");
    const pose=featPreloads.get(monsterFeatPortrait(id,shiny)),fx=featPreloads.get(featImage(id,"fx"));
    if(!pose||!fx)continue;
    overlay.className="mon-feat-spotlight";overlay.dataset.caster=id;overlay.setAttribute("aria-hidden","true");
    overlay.style.setProperty("--feat-spotlight-time",`${MON_FEAT_SPOTLIGHT}ms`);
    panel.className="mon-feat-panel";
    title.className="mon-feat-spotlight-name";title.textContent=`${name}・${MPASSIVE[id].n}${detail}`;
    pose.className="mon-feat-spotlight-pose";pose.alt="";
    pose.classList.toggle("feat-facing-left",!!shiny);
    fx.className="mon-feat-spotlight-fx";fx.alt="";
    panel.append(title,pose,fx);overlay.appendChild(panel);$("stage").appendChild(overlay);
    (battle.featActions??=new Set()).add(id);
    await new Promise(resolve=>battleLater(resolve,MON_FEAT_SPOTLIGHT));
    overlay.remove();
  }
};
/* 結算、招式名和跳字照常進行，只有圖層等圖片載好才開始計時。 */
const playMonsterFeatImage=(parent,image,src,duration,onShow)=>{
  const battle=stats;
  image.hidden=true;
  const deadline=setTimeout(()=>image.remove(),2000);
  image.addEventListener("load",()=>{
    clearTimeout(deadline);
    if(!image.isConnected||!inBattle||stats!==battle){image.remove();return}
    image.hidden=false;
    onShow?.();
    battleLater(()=>image.remove(),duration);
  },{once:true});
  image.addEventListener("error",()=>{clearTimeout(deadline);image.remove()},{once:true});
  parent.appendChild(image);
  image.src=src;
};
const monsterFeatCue=(c,detail="")=>{
  bubble(c,MPASSIVE[c.mid].n+detail,800);
  queueMonsterFeatSpotlight(c,detail);
  if(RM||!c.hp||c.shiny)return;
  const body=elOf(c);
  if(!body)return;
  const shown=stats.featPoses??=new Set();
  if(shown.has(c.mid)||body.querySelector(".mon-feat-pose"))return;
  const image=document.createElement("img");
  image.className="mon-feat-pose";image.alt="";
  playMonsterFeatImage(body,image,featImage(c.mid,"pose"),850,()=>{
    image.classList.add("ready");shown.add(c.mid);
  });
};
const monsterFeatArt=(c,target)=>{
  const body=elOf(target);if(!body)return;
  const kind=monsterFeedbackKinds[c.mid];
  if(kind)battleFeedback(target,kind);
  body.querySelector(`.mon-feat-art[data-source="${c.mid}"]`)?.remove();
  const image=document.createElement("img");
  image.className="mon-feat-art";image.alt="";image.setAttribute("data-source",c.mid);
  playMonsterFeatImage(body,image,featImage(c.mid,"fx"),720);
};
const monsterFeedbackKinds={xiong:"shield",te:"boost",liuzei:"control",hu:"shield",baigu:"control",huangpao:"boost",
  yinjiao:"control",qingshi:"boost",tuolong:"shield",huli:"boost",dujiao:"control",liuer:"control",niumo:"shield",
  huangmei:"boost",saitaisui:"control",baixiang:"shield",bailu:"boost",laoshu:"control",baozi:"control",jiuling:"control",xiniu:"boost"};
const showMonsterFeat=(id,targets,detail="")=>{
  const c=findMonster(id);
  if(!c||!targets.length)return;
  monsterFeatCue(c,detail);
  targets.forEach(target=>monsterFeatArt(c,target));
};
const monsterFeatSweep=(c,targets)=>{
  if(RM){targets.forEach(target=>monsterFeatArt(c,target));return}
  const stageEl=$("stage"),from=specialPoint(c,.53),left=specialPoint(targets[0],.53);
  const end=Math.min(...targets.map(target=>specialPoint(target,.53).x));
  if(!from.h||!left.h)return;
  const art=document.createElement("img");
  art.className="mon-feat-sweep";art.alt="";
  art.style.left=from.x+"px";art.style.top=(left.y+from.y)/2+"px";
  art.style.width=clamp((from.x-end)*.90,120,stageEl.clientWidth*.64)+"px";
  art.style.setProperty("--travel",end-from.x+"px");
  playMonsterFeatImage(stageEl,art,featImage(c.mid,"fx"),850);
};
const monsterFeatRay=(c,target,delay)=>{
  if(RM){monsterFeatArt(c,target);return}
  const from=specialPoint(c,.47),to=specialPoint(target,.43);
  if(!from.h||!to.h)return;
  const art=document.createElement("img"),dx=from.x-to.x,dy=from.y-to.y;
  art.className="mon-feat-ray";art.alt="";
  art.style.left=to.x+"px";art.style.top=to.y+"px";
  art.style.width=Math.max(40,Math.hypot(dx,dy))+"px";
  art.style.setProperty("--aim",Math.atan2(dy,dx)+"rad");
  art.style.setProperty("--delay",battleMs(delay)+"ms");
  playMonsterFeatImage($("stage"),art,featImage(c.mid,"fx"),delay+660);
};
const monsterFeatMark=(target,weaknesses,delay=0)=>{
  const body=elOf(target);if(!body)return;
  const mark=document.createElement("span");mark.className="mon-feat mon-feat-reveal";
  for(const [index,element] of weaknesses.entries()){
    const chip=document.createElement("span");
    chip.textContent=element;chip.style.setProperty("--delay",battleMs(delay+index*85)+"ms");
    mark.appendChild(chip);
  }
  body.appendChild(mark);battleLater(()=>mark.remove(),delay+1050);
};
const revealWithBaiyan=baiyan=>{
  let shown=0;
  for(const f of liveBosses()){
    const newlyRevealed=f.weak.filter(w=>!w[1]);
    newlyRevealed.forEach(w=>w[1]=1);
    // 紫風黃風怪稍後會遮住自己的弱點，其餘魔王照常看穿。
    if(!newlyRevealed.length||(f===foes[0]&&shinyNow==="huangfeng"))continue;
    if(!shown)monsterFeatCue(baiyan);
    const delay=shown++*240;
    monsterFeatRay(baiyan,f,delay);monsterFeatMark(f,newlyRevealed.map(w=>w[0]),delay+110);
  }
  return shown>0;
};
const burnWithHonghai=()=>{
  const honghai=party.find(p=>p.mid==="honghai"&&p.hp>0);
  const targets=foes.filter(f=>f.hp>1);
  if(!honghai||!targets.length)return;
  const burn=(full=false)=>{
    const distance=[...targets].sort((a,b)=>(b.pos?.l||0)-(a.pos?.l||0));
    for(const [i,f] of distance.entries()){
      const d=Math.min(f.hp-1,Math.max(1,Math.round(f.max*.02)));
      f.hp-=d;
      monsterFeatArt(honghai,f);
      floatNum(f,`−${d}`,"mon-feat-damage",{color:"#ff8a46",heavy:full,delay:full?i*35:0});
    }
    update();
  };
  const front=targets.reduce((left,f)=>f.pos?.l<left.pos?.l?f:left);
  const scene=playMonsterFeatSequence(honghai,front,()=>burn(true));
  if(scene)return scene;
  monsterFeatCue(honghai);burn();
};
/* 五行標籤（2026-11-28 使用者：五行改成對應顏色，看破盾屬性較清楚），顏色和弱點標籤同一套 */
const etag=e=>`<span class="etag" style="background:var(--${e})">${e}</span>`;
const ECOL={金:"#ffe066",木:"#7af0a0",水:"#8cd0ff",火:"#ff8a5c",土:"#f0c070"};
const swingIn=async(a,t)=>{
  const el=elOf(a),te=elOf(t);if(!el||!te)return;
  const ar=el.getBoundingClientRect(),tr=te.getBoundingClientRect(),W=$("stage").clientWidth;
  const dx=(tr.left+tr.width/2)-(ar.left+ar.width/2),dir=Math.sign(dx)||(a.shMax?1:-1);
  el.style.setProperty("--sc",ECOL[a.e]||"#fff");el.style.zIndex=90;
  el.style.transition="transform .2s ease-out";el.style.transform=`translateX(-50%) translateX(${-dir*W*.015}px)`;
  el.classList.add(setFrame(a,"wind")?"posing":"windup");await sleep(230);
  const dist=dir*Math.min(Math.abs(dx)*.45,W*.17);
  el.style.transition="transform .13s cubic-bezier(.3,0,.2,1)";el.style.transform=`translateX(-50%) translateX(${dist}px)`;
  el.classList.remove("windup","posing");el.classList.add("swing");
  setFrame(a,"atk");
  await sleep(130);
};
const reswing=async a=>{setFrame(a,"wind");await sleep(90);setFrame(a,"atk");await sleep(40)};
const sparks=(el,col,n,far)=>{for(let i=0;i<n;i++){const k=document.createElement("span");k.className="spark";k.style.setProperty("--sc",col);const g=Math.random()*Math.PI*2,r=rnd(30,far);k.style.setProperty("--dx",Math.cos(g)*r+"px");k.style.setProperty("--dy",Math.sin(g)*r+"px");el.appendChild(k);battleLater(()=>k.remove(),480)}};
const impact=(a,t,big=false)=>{
  const te=elOf(t);if(!te)return;const col=ECOL[a.e]||"#fff";
  hitStyles.set(t,{color:col,heavy:big,dir:Math.sign((t.pos?.l||0)-(a.pos?.l||0))});
  const s=document.createElement("span");s.className="slash";s.style.setProperty("--sc",col);s.style.setProperty("--r",Math.round(rnd(-60,40))+"deg");te.appendChild(s);battleLater(()=>s.remove(),330);
  sparks(te,col,big?10:6,big?110:70);
  te.classList.add("flash");battleLater(()=>te.classList.remove("flash"),90);
  if(big){const st=$("stage");st.classList.remove("quake");void st.offsetWidth;st.classList.add("quake")}
};
/* 像素特效（2026-12-24，PixelFX，MIT 授權）：art/pixelfx/ 每張 12 格橫排，由 tools/bake_pixelfx.mjs 產生。
   欄位：寬高比、地面線（圖高的比例）、播放毫秒。掛在被打的角色裡，傷害數字永遠在上面。 */
const PIXEL_ART={"impacts_ground-slam":[244/181,.768,1100],"impacts_crit-hit":[178/116,0,400],"melee_claw-swipe_jade":[62/56,0,450],"explosions_dirt-explosion":[238/216,.861,1100],"nature_earth-spike":[234/142,.887,1200],"water_wave-crash":[215/78,.808,1200],"fire_flame-pillar":[171/243,.905,1200],"shadow_grasping-hands":[114/86,.826,1200],"explosions_big-explosion":[327/257,.891,1200],"nature_tornado_gold":[157/160,.931,1200],"holy_smite":[182/177,.836,1200],"holy_heal-aoe":[226/104,.712,1200],"holy_divine-shield":[71/73,0,1200],"melee_double-slash_gold":[116/84,0,450],"nature_leaf-storm":[99/92,0.924,1000],"water_splash":[123/100,0.79,1000],"explosions_small-explosion":[188/207,0.787,1000],"holy_sunburst":[106/104,0,1100],"shadow_hex-sigil":[152/124,0,1200]};
/* 每招：[特效, 高度是角色的幾倍, 對齊 foot 腳底／mid 身體]。師徒用 id，妖怪隊友用 mid */
const PIXEL_HIT={wk:[["impacts_ground-slam",1.8,"foot"],["impacts_crit-hit",1.4,"mid"]],bj:[["melee_claw-swipe_jade",1.2,"mid"],["explosions_dirt-explosion",1.9,"foot"]],ss:[["nature_earth-spike",1.9,"foot"]],bl:[["water_wave-crash",1.07,"foot"]],
  honghai:[["fire_flame-pillar",2.2,"foot"]],baigu:[["shadow_grasping-hands",1.4,"foot"]],niumo:[["explosions_big-explosion",2.3,"foot"]],huangfeng:[["nature_tornado_gold",1.9,"foot"]]};
/* 其他敵我角色依五行共用：n 普通攻擊、s 魔王大招 */
const PIXEL_ELEM={金:{n:[["melee_double-slash_gold",1.2,"mid"]],s:[["melee_double-slash_gold",1.9,"mid"],["impacts_crit-hit",1.5,"mid"]]},
  木:{n:[["nature_leaf-storm",1.2,"foot"]],s:[["nature_leaf-storm",2,"foot"]]},
  水:{n:[["water_splash",1.2,"foot"]],s:[["water_splash",1.6,"foot"],["water_wave-crash",1.3,"foot"]]},
  火:{n:[["explosions_small-explosion",1.5,"foot"]],s:[["fire_flame-pillar",2.2,"foot"]]},
  土:{n:[["explosions_dirt-explosion",1.4,"foot"]],s:[["nature_earth-spike",1.9,"foot"],["explosions_dirt-explosion",1.7,"foot"]]}};
const PIXEL_GOD={atk:["holy_smite",2,"foot"],heal:["holy_heal-aoe",.76,"foot"],def:["holy_divine-shield",1.24,"mid"],sup:["holy_sunburst",1.4,"mid"],dis:["shadow_hex-sigil",1.4,"mid"],brk:["impacts_ground-slam",1.9,"foot"]};
/* 敵方 id 是 f-<魔王>、f-c-<中頭目>、f-<小妖><序號>；有專屬特效的魔王當敵人時也用自己的 */
const pixelRows=(u,big=false)=>PIXEL_HIT[u.mid||String(u.id).replace(/^f-(?:c-)?/,"")]||PIXEL_ELEM[u.e]?.[big?"s":"n"]||[];
let pixelImgs=new Map();
/* 只留這一場用得到的圖，iPad 記憶體才不會一直累積 */
const pixelLoad=(units=[...party,...foes],god=sfNow)=>{const old=pixelImgs;pixelImgs=new Map();if(RM)return;
  const rows=units.flatMap(u=>[...pixelRows(u),...(u.boss?pixelRows(u,true):[])]);if(god&&PIXEL_GOD[SF[god].r])rows.push(PIXEL_GOD[SF[god].r]);
  rows.forEach(([k])=>{if(pixelImgs.has(k))return;let i=old.get(k);if(!i||(i.complete&&!i.naturalWidth)){i=new Image();i.src=`art/pixelfx/${k}.webp`}pixelImgs.set(k,i)})};
/* 觸控裝置（iPad、手機）省記憶體：同時最多播 4 個；戰鬥結束就放掉特效圖（2026-12-24 iPad 又跳出「重複發生問題」） */
const TOUCH=matchMedia("(hover:none) and (pointer:coarse)").matches;let pixelLive=0;
const pixelReady=k=>{const i=pixelImgs.get(k);return !!(i&&i.complete&&i.naturalWidth)};
const pixelPlay=async([k,size,at],el,scale=1,right=false)=>{
  if(RM||!el||!pixelReady(k)||((TOUCH||relic?.pace.level===2)&&pixelLive>=4)||el.querySelector(`.pixfx[data-k="${k}"]`))return;
  const [ratio,ground,ms]=PIXEL_ART[k],h=size*scale,d=document.createElement("i");d.className="pixfx"+(right?" rt":""); /* rt：由左往右打（敵方出手） */d.dataset.k=k;d.setAttribute("aria-hidden","true");
  d.style.cssText=`height:${h*100}%;aspect-ratio:${ratio};bottom:${(at==="foot"?.03-h*(1-ground):.5-h/2)*100}%;background-image:url(art/pixelfx/${k}.webp)`;
  el.appendChild(d);pixelLive++;
  try{for(let i=0;i<12;i++){d.style.backgroundPosition=`${i/11*100}% 0`;await sleep(ms/12)}}finally{d.remove();pixelLive--}
};
const pixelHit=(c,t,scale=1,big=false)=>{if(c&&t)pixelRows(c,big).forEach(row=>void pixelPlay(row,elOf(t),scale,(c.pos?.l||0)<(t.pos?.l||0)))};
const swingOut=async a=>{
  const el=elOf(a);if(!el)return;await sleep(60);
  setFrame(a,"fol");await sleep(200);
  el.style.transition="transform .26s ease-in-out";el.style.transform="";
  await sleep(110);setFrame(a,"idle");el.classList.remove("swing");
  await sleep(160);el.style.transition="";el.style.zIndex="";
};
const shake=u=>{const el=elOf(u);if(!el)return;el.classList.remove("hit");if(RM||el.querySelector('.battle-feedback[data-kind="hit"]'))return;void el.offsetWidth;el.classList.add("hit")};
let bT;
const banner=(t,hint=false,ms=900)=>{ms=Math.max(1400,ms*MSG);const b=$("banner");b.textContent=t;b.classList.toggle("hint",hint);b.classList.add("on");clearTimeout(bT);bT=battleLater(()=>b.classList.remove("on"),ms)};
const cutIn=async c=>{
  const im=$("cut-img"),noeye=!c.eye;
  $("cut").classList.toggle("noeye",noeye);$("cut").classList.toggle("flipc",!!c.flip);
  im.onerror=()=>{im.onerror=null;im.src=c.img};im.src=c.eye||c.img;
  try{await im.decode()}catch(e){} /* 圖解碼好才開始播，避免卡頓 */
  $("skn-who").textContent=c.n;$("skn-name").textContent=c.skill;$("skn-cy").textContent="";
  requestAnimationFrame(()=>{$("cut").classList.add("on");$("skn").classList.add("on")});say(c.line,c.n,1800);
  await sleep(1500);$("cut").classList.remove("on");await sleep(600);$("skn").classList.remove("on");
};

/* ---------- 規則 ---------- */
const moraleMult=()=>0.6+morale*0.08;
const moralePct=()=>Math.round((moraleMult()-1)*100); /* 2026-12-09 使用者：士氣條旁顯示隊友攻擊加成（士氣 5＝±0%，每點 8%） */
const takeMult=()=>tactic==="atk"?1.2:tactic==="pro"?0.8:1;
const ultMorale=()=>sfNow==="taibai"||sfNow==="taiyi"?8:5;
const ultMoraleHint=()=>round<=(stats.windTo||0)?"定風丹保留士氣":`士氣回到 ${ultMorale()}`;
const setMorale=d=>{if(d<0&&stats&&round<=(stats.windTo||0)){bubble(main,"定風丹：士氣穩固！");return}morale=clamp(morale+d,isMain("ss")||sfNow==="lingji"?3:0,10);update()};
const liveBosses=()=>foes.filter(f=>f.boss&&f.hp>0);
const bossOf=()=>{const f=foes[target];return f&&f.boss&&f.hp>0?f:liveBosses()[0]};
/* 未限定出招種類的傷害被動共用於逐招攻擊；合擊只帶全隊通用被動，保留原百分比公式。 */
const damageBonus=(c,f,combined=false)=>{
  if(!party.includes(c))return 1;
  const weak=f.weak.some(w=>w[0]===c.e),stopped=f.dazed||f.broken>0;
  let m=(abOn("taibai-0")&&morale>=8?1.1:1)*(abOn("nezha-0")&&f.mini?1.2:1)*(abOn("wenshu-2")&&stopped?1.2:1)*(sfNow==="maori"&&f.boss?1.1:1)*(abOn("weituo-0")&&f.broken>0?1.15:1);
  if(combined)return m;
  return m*(abOn("erlang-0")&&weak?1.15:1)*(c!==main&&hasMon("dapeng")?1.1:1)*(c===main&&sfNow==="juling"&&f.broken>0?1.2:1)*(c===main&&abOn("taiyin-2")&&f.boss&&f.hp<f.max*.3?1.15:1)*(c===main&&isMain("wk")&&weak?1.1:1)*(talentOn('war',2,c)&&weak?1.05:1)*(talentOn('self',1,c)&&isMain('wk')&&f.broken>0?1.05:1);
};
const openingShield=async(f,n=1,afterChip=null)=>{
  if(f.hp<=0||f.broken>0||f.sh<=0)return;
  f.sh=Math.max(0,f.sh-n);afterChip?.(f);if(f.sh===0)await breakFoe(f);
};
const monsterOpeningShield=async(c,targets)=>{
  targets=targets.filter(f=>f.hp>0&&f.broken===0&&f.sh>0);
  if(!targets.length)return;
  monsterFeatCue(c);
  const sweep=c.mid==="huangfeng";
  if(sweep){monsterFeatSweep(c,targets);await sleep(360)}
  for(const f of targets)await openingShield(f,1,target=>{
    if(!sweep)monsterFeatArt(c,target);
    floatNum(target,"盾 −1","mon-feat-chip");update();
  });
  if(sweep)await sleep(430);
};
/* 只接受本人成功指令明確傳入的來源；法術、合擊及隊友不會回能。 */
const blRecover=c=>{
  if(c!==main||!isMain("bl")||stats.blEnergyRound===round)return;
  stats.blEnergyRound=round;energy=Math.min(3,energy+1);bubble(main,"乘風破陣：能量 +1");update();
};
const breakFoe=async(f,source=null)=>{
  relic?.broken();
  if(f.boss)blRecover(source);
  if(abOn("juling-2"))setMorale(1);
  if(abOn("puxian-0")&&main&&main.hp>0&&main.hp<main.max){const h=Math.round(main.max*.05);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
  f.broken=abOn("lijing-2")?3:2;update();
  const el=elOf(f);
  for(let i=0;i<14;i++){const s=document.createElement("span");s.className="shard";const a=Math.random()*Math.PI*2,r=rnd(50,120);s.style.setProperty("--dx",Math.cos(a)*r+"px");s.style.setProperty("--dy",Math.sin(a)*r+"px");el.appendChild(s);battleLater(()=>s.remove(),760)}
  banner("BREAK　破防！");setMorale(1);await sleep(700);await coach("brk");
  if(f.charging){talentBlInterrupt(source);f.charging=false;f.waited=false;update();banner("大招被打斷！");sayOne(`${f.n}的${f.sp.name}被打斷了！`,1800);await sleep(700)}
  if(f.shinyK==="dujiao"){party.filter(p=>p.ringAtk).forEach(p=>{p.atk=p.ringAtk;p.ringAtk=0;bubble(p,"兵器拿回來了！")});update()}
  if(f.shinyK==="liuer"&&!f.revealed){f.revealed=1;bubble(f,"真身被識破了！")}
  if(f.shinyK==="te"&&!f.rage&&main.hp>0){f.rage=1;banner("野牛蠻衝！",true,1400);sayOne("特處士被破盾，暴怒衝撞全隊！",1600,"特處士暴怒衝撞！");await sleep(500);await enemyAttack(f,party.filter(p=>p.hp>0),f.atk*.5,{all:true})}
};
const monsterDefeatSupport=()=>{
  relic?.defeat();
  if(hasMon("qingshi")){
    const before=morale;setMorale(1);
    if(morale>before)showMonsterFeat("qingshi",[main],"・士氣 +1");
  }
  if(hasMon("linggan")){
    const healed=[];healPct(.05,p=>healed.push(p));
    showMonsterFeat("linggan",healed);
  }
};
/* 彌勒佛「人種袋」：小妖直接收走 */
const bagFoe=async(x,msg="被裝進人種袋了！")=>{
  if(!x||x.hp<=0||x.dead)return;bubble(x,msg);await sleep(300);
  x.hp=0;x.dead=true;floatNum(x,"收！");await dropDan(x);eatHeal();monsterDefeatSupport();if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
  await sleep(300);elOf(x).classList.add("down");update()};
/* 銀角「叫名收妖」（2026-11-28 改，原本收服必成功太雞肋）：小妖血量 ≤30% 就收進葫蘆，每場 2 次 */
const yjCall=async f=>{
  if(!f||!f.mini||f.hp<=0||f.hp>f.max*.3||!hasMon("yinjiao")||(stats.yj||0)>=2)return;
  stats.yj=(stats.yj||0)+1;
  showMonsterFeat("yinjiao",[f],`・${f.s}！`);await sleep(350);bubble(f,"……欸？");await sleep(300);
  f.hp=0;f.dead=true;floatNum(f,"收！");await dropDan(f);eatHeal();monsterDefeatSupport();if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
  sayOne(`銀角叫了一聲「${f.s}」，牠一答應就被收進葫蘆了！（這場還能用 ${2-stats.yj} 次）`,1800,`銀角收走了${f.s}！（還能用 ${2-stats.yj} 次）`);
  await sleep(400);elOf(f).classList.add("down");update();
};
/* 異色招：青焰紅孩兒擋水、大白牛半血變身、月白白骨精假死（假死時先把血量補回，後面的「打倒」判定自然跳過） */
/* 2026-12-07 自動對戰：原本「水攻無效＋回血」讓白龍馬當主角 8 戰全敗，改成水攻只剩 3 成傷害 */
const shinyWater=(c,f)=>{if(f&&f.shinyK==="xiong"&&f.broken===0&&f.hp>0){if(!f.ironTold){f.ironTold=1;bubble(f,"山君鐵皮！")}return .7}
  if(f&&f.shinyK==="tuolong"&&c.e==="土")f.earthRound=round;
  if(f&&f.shinyK==="baiyan"&&f.broken===0&&f.hp>0){if(!f.eyeTold){f.eyeTold=1;bubble(f,"千眼金光護身！")}return .6}
  if(f&&f.shinyK==="baozi"&&f.halfRound===round&&f.hp>0){bubble(f,"打中的是假身！");return .5}
  if(f&&f.shinyK==="huli"&&c.e==="火"&&round<=3){bubble(f,"大雨澆熄了火！");return .5}
  if(!f||f.shinyK!=="honghai"||c.e!=="水"||f.hp<=0)return 1;if(!f.waterTold){f.waterTold=1;sayOne(`青焰三昧真火：${c.s}的水攻被蒸掉大半，只剩 3 成傷害！`,1800,"水攻被青焰蒸散！")}bubble(f,"水攻被蒸散！");return .3};
/* 碧鱗秀士前 3 回合 25% 打偏；墨紋虎先鋒第一下打中虎皮。回傳 true＝這一下不扣血 */
const shinyDodge=(c,f)=>{if(!f||!f.shinyK||f.hp<=0||!party.includes(c))return false;
  if(f.shinyK==="hu"&&!f.skinUsed){f.skinUsed=1;bubble(f,"只打中虎皮！");floatNum(f,"虎皮");sayOne(`${c.s}打中的是虎先鋒留下的虎皮，牠本人毫髮無傷！`,1800,"只打中虎皮！");return true}
  if(f.shinyK==="liuer"&&!f.revealed){if(f.weak.some(w=>w[0]===c.e)){f.revealed=1;bubble(f,"真身被識破了！");sayOne(`${c.s}用「${c.e}」打中弱點，識破了六耳獼猴的真身！`,1800,"識破真身！")}else if(Math.random()<.35){bubble(f,"打中的是假身！");floatNum(f,"假身");return true}}
  if(f.shinyK==="saitaisui"&&f.sandRound===round&&Math.random()<.3){bubble(c,"黃沙迷眼，打偏了！");floatNum(f,"MISS");return true}
  if(f.shinyK==="laoshu"&&f.burrowRound===round){bubble(f,"只打到繡花鞋！");floatNum(f,"繡鞋");return true}
  if(f.shinyK==="bai"&&round<=3&&Math.random()<.25){bubble(c,"霧太濃，打偏了！");floatNum(f,"MISS");return true}
  return false};
/* 金鬃獅子：答對一題就把井裡的隊友救上來 */
const shinyRight=()=>{if(!inBattle||!party)return;
  party.filter(p=>p.poison).forEach(p=>{p.poison=0;bubble(p,"毒解了！")});
  party.filter(p=>p.bottle).forEach(p=>{p.bottle=0;p.kaoTo=0;bubble(p,"從瓶裡出來了！");sayOne(`答對了！${p.s}從陰陽二氣瓶裡逃出來！`,1600,`${p.s}逃出寶瓶！`)});
  party.filter(p=>p.nao).forEach(p=>{p.nao--;if(p.nao>0){bubble(p,"金鐃裂了一道縫！");return}p.kaoTo=0;bubble(p,"金鐃敲開了！");sayOne(`答對了！${p.s}從金鐃裡被救出來！`,1600,`${p.s}被救出金鐃！`)});party.filter(p=>p.well).forEach(p=>{p.well=0;p.kaoTo=0;bubble(p,"救上來了！");sayOne(`答對了！${p.s}從御井裡被救上來！`,1600,`${p.s}被救上來了！`)});update()};
const shinyAfter=async f=>{
  if(!f||!f.shinyK)return;
  if(f.shinyK==="niumo"&&!f.bull&&f.hp>0&&f.hp<=f.max*.5){f.bull=true;await sleep(250);
    const el=elOf(f);f.img=shinyImg("niumo");f.fr="s-niumo";setFrame(f,"idle");if(el)el.animate([{filter:"brightness(3)"},{filter:"brightness(1)"}],{duration:battleMs(700)});
    const h=Math.round(f.max*.2);f.hp=Math.min(f.max,f.hp+h);f.atk=Math.round(f.atk*1.1);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*1.1)};
    banner("現出白牛原形！",true,1600);floatNum(f,"+"+h,"heal");sayOne("牛魔王現出白牛原形：回復 20% 血量、攻擊 +10%！",2000,"牛魔王現出白牛原形！");update();await sleep(1300)}
  if(f.shinyK==="baigu"&&f.hp<=0&&!f.dead&&f.fakeLeft>0){f.fakeLeft--;const el=elOf(f);
    if(el)el.animate([{opacity:1},{opacity:0,offset:.3},{opacity:0,offset:.7},{opacity:1}],{duration:battleMs(1500)});
    banner("假死脫逃！",true,1500);sayOne(`白骨精留下假身逃走了，又換個樣子回來！（還剩 ${f.fakeLeft} 次假身）`,2000,`白骨精假死脫逃！（剩 ${f.fakeLeft} 次）`);
    await sleep(800);f.hp=Math.round(f.max*.25);f.sh=f.shMax;f.broken=0;f.charging=false;floatNum(f,"+"+f.hp,"heal");update();await sleep(700)}
};
const strike=async(c,f,{hits=1,mult=1,chip=false,ally=false,credit=false,extraShield=false,boosted=false,allyBossChip=false}={})=>{
  /* 中頭目「護主」：打魔王的第一下由牠擋下（整場一次） */
  if(f&&f.boss&&!f.partner){const g=foes.find(x=>x.chief&&x.guard>0&&x.hp>0&&x.broken===0);if(g){g.guard--;bubble(g,"護主！");sayOne(`${g.n}跳出來護主，替${f.n}擋下這一擊！`,1600,`${g.s}護主！`);await sleep(500);f=g}}
  if(credit&&boosted&&talentOn('war',3,c))mult*=1.08;
  let tigerFeat=c.mid==="yin"&&!c.firstDone;
  if(tigerFeat){c.firstDone=true;mult*=2}
  await swingIn(c,f);
  for(let h=0;h<hits;h++){
    if(f.hp<=0)break;
    if(h>0)await reswing(c);
    if(shinyDodge(c,f)){await sleep(260);continue}
    const w=f.weak.find(x=>x[0]===c.e);
    if(w&&!w[1]){w[1]=1;bubble(f,`弱點是「${c.e}」！`)}
    let d=c.atk*mult*(w?1.5:1)*(f.broken>0?2:1)*(c.buff||1)*rnd(.9,1.1)*damageBonus(c,f)*shinyWater(c,f);
    if(tigerFeat){tigerFeat=false;monsterFeatCue(c);monsterFeatArt(c,f)}
    if(c!==main&&party.includes(c)&&Math.round(d)>Math.max(1,Math.round(d/1.1)))showMonsterFeat("dapeng",[f],"・隊友傷害 +10%");
    d=Math.max(1,Math.round(d));
    const wasReady=gourdReady(f);
    f.hp=Math.max(0,f.hp-d);
    if(ally&&canCatch({...f,hp:1})&&f.hp<1)f.hp=1; /* 隊友把收服的機會留給你 */
    if(!wasReady&&gourdReady(f))battleLater(()=>{banner("快按「收服」！",true,1600);say("牠快撐不住了！用紫金葫蘆把牠收進來！","孫悟空",2200)},350);
    if(h===0)pixelHit(c,f,mult<1?.7:1); /* 連擊只放一次；答錯的半力一擊縮小 */
    impact(c,f,hits>1||!!w||f.broken>0);floatNum(f,d,w?"weak":"",chip||boosted?{heavy:true}:undefined);shake(f);
    talentPrime(c,f,credit);
    const followUpChip=allyBossChip&&f.boss&&!f.chief;
    if(f.broken===0&&(w||chip||followUpChip)){
      const floor=ally&&main.hp>0&&f.boss&&!stage.trial&&!followUpChip?1:0;
      if(f.sh>floor){f.sh--;if(f.sh===0)await breakFoe(f,credit?c:null)}
      if(ally&&f.boss&&!stage.trial&&!followUpChip&&f.sh===1&&f.broken===0)banner("最後一擊交給你！",true,1300);
    }
    if(h===0&&extraShield&&c===main&&isMain("bl")&&f.boss&&f.broken===0&&f.sh>0){f.sh--;bubble(f,"踏浪突襲：盾 −1");if(f.sh===0)await breakFoe(f,credit?c:null)}
    if(c===main&&w&&abOn("maori-1")&&f.hp>0&&f.broken===0&&f.sh>0){f.sh--;bubble(f,"星火：盾 −1");if(f.sh===0)await breakFoe(f,credit?c:null)}
    if(c===main&&sfNow==="lijing"&&f.hp>0&&f.broken===0&&f.sh>0&&Math.random()<.3){f.sh--;bubble(f,"寶塔鎮妖：盾 −1");if(f.sh===0)await breakFoe(f,credit?c:null)}
    update();await sleep(hits>1?280:220);
  }
  await swingOut(c);
  c.buff=1;
  await yjCall(f);
  await shinyAfter(f);
  if(f.hp<=0&&!f.dead){f.dead=true;await dropDan(f);eatHeal();monsterDefeatSupport();if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}await sayDefeat(f);await sleep(600);elOf(f).classList.add("down");update()}
};

/* ---------- 答題 ---------- */
let aiQuestionToken=0,aiController=null;
const resetAiTutor=()=>{
  aiQuestionToken++;aiController?.abort();aiController=null;
  $("q-ai").hidden=true;$("q-ai-answer").hidden=true;$("q-ai-text").textContent="";$("q-ai-status").textContent="";
  $("q-ai-ask").hidden=false;$("q-ai-ask").disabled=false;$("q-ai-ask").textContent="還是不懂？問 AI 小老師";$("q-ai-ask").onclick=null;
};
const showAiTutor=q=>{
  if(!cloudReady()||!classBank||q.noBook)return;
  $("q-ai").hidden=false;const token=aiQuestionToken;
  $("q-ai-ask").onclick=async()=>{
    if($("q-ai-ask").disabled)return;
    $("q-ai-ask").disabled=true;
    await coach("ai");
    if(token!==aiQuestionToken)return;
    $("q-ai-status").textContent="小老師思考中…你也可以按「已理解」繼續。";
    const controller=new AbortController();aiController=controller;
    const timer=setTimeout(()=>controller.abort(),55000);
    try{
      const r=await api("/ai/explain",{method:"POST",body:{question:q.q,answer:q.a[0],options:q.a.slice()},signal:controller.signal});
      if(token!==aiQuestionToken)return;
      if(r._status>=400)throw Error(r.error||"這題目前無法請 AI 說明。");
      if(typeof r.text!=="string"||!r.text.trim())throw Error("AI 這次沒有整理好說明，請再試一次。");
      $("q-ai-text").textContent=r.text;$("q-ai-answer").hidden=false;$("q-ai-ask").hidden=true;$("q-ai-status").textContent="";
    }catch(e){if(token===aiQuestionToken){$("q-ai-status").textContent=e.name==="AbortError"?"等待較久，請稍後再試；也可以先閱讀原解析。":e.message||"AI 暫時無法連線，請稍後再試。";$("q-ai-ask").disabled=false}}
    finally{clearTimeout(timer);if(aiController===controller)aiController=null}
  };
};
const ask=async(q,label)=>{
  if(q.img&&imgSrc(q.img))await coach("image");
  const ok=await showQuestion(q,label);
  if(inBattle&&!fuBusy)await relic?.answer(ok,q);
  return ok;
};
/* 答題捲軸、選項卡的底圖先抓好；網路慢沒抓到時，question.css 有米色底，字一樣看得到 */
const quizArt=()=>["scroll","card","seal","incense"].forEach(k=>{new Image().src=`art/quiz-${k}.webp`});
const showQuestion=(q,label)=>new Promise(res=>{
  resetAiTutor();
  const keep=q.img&&Array.isArray(q.ord)&&q.ord.length===q.a.length&&q.ord.includes(q.a[0]);
  const opts=keep?q.ord.slice():shuffle(q.a.slice()),right=q.a[0],tagged=i=>labeledOption(opts[i],i);
  const feedbackExplanation=q.img?explain(q):reorderedExplanation(explain(q),q.ord||originalOptionOrder(q.a),opts);
  const shownAnswer=tagged(opts.indexOf(right));
  /* 2026-12-03 答題畫面「金邊卷軸」：左邊出招角色與唐僧（戰鬥中才有），A～D 一律用金印標示 */
  const hero=inBattle&&main?main:dyFight?dyFight.hero:shHero,qov=$("qov"),tsSet=(f,t)=>{$("q-tsimg").src=`art/ts-${f}.webp`;$("q-tssay").textContent=t};
  qov.classList.toggle("no-side",!hero||!!q.img);qov.classList.toggle("has-hero",!!hero);
  if(hero){$("q-hero").src=hero.img;$("q-name").textContent=hero.n;$("q-av").src=CH_AV[hero.id]||hero.img;tsSet("happy",`${hero.s}，靠你了！`)}
  const actualLevel=QUESTION_LEVELS[q.drawLevel];
  $("q-tag").textContent=actualLevel&&!label.includes(actualLevel)?`${label}（實際題目：${actualLevel}）`:label;
  $("q-t").textContent=q.q;$("q-fb").textContent="";
  const src=imgSrc(q.img),fg=$("q-fig"),im=$("q-img"),cap=$("q-figcap"),badImg=()=>{fg.classList.add("bad");cap.textContent="（這題的圖片讀不到，可以先作答，之後再跟老師說）"};
  fg.hidden=!q.img;fg.classList.remove("bad");cap.textContent="圖片載入中……";$("q-main").classList.toggle("has-fig",!!q.img);$("q-zoom").hidden=true;im.onerror=null;
  if(q.img&&src){im.onload=()=>{cap.textContent="點圖可放大"};im.onerror=()=>{im.onerror=badImg;setTimeout(()=>{if(im.getAttribute("src")===src)im.src=src+(src[0]==="/"?"?r=1":"")},600)};im.src=src}else{im.removeAttribute("src");if(q.img)badImg()}$("q-x").hidden=true;$("q-actions").hidden=true;
  $("q-o").innerHTML=opts.map((o,i)=>`<button class="opt" data-i="${i}"><span class="seal" aria-hidden="true">${OPTION_LABELS[i]}</span><span class="txt"></span><span class="ink"></span><span class="stamp" aria-hidden="true">對</span></button>`).join("");
  [...$("q-o").children].forEach((b,i)=>{b.querySelector(".txt").textContent=optionText(opts[i]);b.setAttribute("aria-label",tagged(i))});
  const clock=$("q-clock"),bar=$("q-time"),tm=bar.parentNode,seconds=$("q-seconds"),zoomTime=$("q-zoom-time");
  clock.hidden=false;bar.style.width="100%";tm.classList.remove("low");let lowSet=false;
  $("qov").classList.add("on");$("q-scroll").scrollTop=0;$("q-t").focus({preventScroll:true});
  const T=inBattle&&twR("t15")?15000:inBattle&&twR("t20")?20000:inBattle&&kao("t")?kao("t")*1000:60000;let t0=performance.now(),done=false,started=false; /* 2026-12-03 使用者：每題 1 分鐘（原本 15 秒、圖片題 25 秒）；計時等圖片載入（最多等 4 秒） */
  let shownSeconds=Math.ceil(T/1000),shownWidth="";seconds.textContent=zoomTime.textContent=`剩餘 ${shownSeconds} 秒`;zoomTime.hidden=false;
  const go=()=>{if(started||done)return;started=true;t0=performance.now();requestAnimationFrame(tick)};
  const tick=()=>{if(done)return;const remaining=Math.max(0,T-(performance.now()-t0)),left=remaining/T,whole=Math.ceil(remaining/1000),width=(left*100).toFixed(1)+"%";if(width!==shownWidth)bar.style.width=shownWidth=width;
    if(shownSeconds!==whole){shownSeconds=whole;seconds.textContent=zoomTime.textContent=`剩餘 ${whole} 秒`}
    if(left<.3&&!lowSet){lowSet=true;tm.classList.add("low");if(hero)tsSet("sweat","快、快選一個！")}
    if(left<=0)finish(-1);else requestAnimationFrame(tick)};
  const finish=i=>{
    if(done)return;done=true;clock.hidden=true;zoomTime.hidden=true;$("q-zoom").hidden=true;
    const ok=i>=0&&opts[i]===right;if(inBattle)fuAnswer(ok);if(inBattle&&ok&&!stage.tower&&!stage.trial)jrAdvance();
    [...$("q-o").children].forEach((b,k)=>{b.disabled=true;if(opts[k]===right)b.classList.add("ok");else if(k===i)b.classList.add("no");else b.classList.add("dim")});
    tm.classList.remove("low");if(hero)tsSet(ok?"happy":"frown",ok?"好徒兒！答得好！":"唉，再想想……");
    $("q-fb").textContent=ok?(hero?`答對了！${hero.s}出招！`:"答對了！"):i<0?"時間到！蓋印的是正確答案。":"答錯了，蓋印的是正確答案。";
    if(stats&&!fuBusy){stats.asked++;if(ok){stats.right++;shinyRight()}if(q.t)stats.learned.add(q.t);if(!ok)stats.wrongs.push({...q,x:feedbackExplanation,shownAnswer})}
    if(inBattle&&cloudReady()&&cloud.user.role==='student'&&!q.noBook){
      if(typeof classBank?.at==='number')
        api('/class/answer',{method:'POST',body:{version:classBank.at,question:q.q,options:opts,choice:i<0?null:opts[i]}}).catch(()=>{});
    }
    if(ok&&inBattle)sfGain(label,q.drawLevel);
    const close=()=>{resetAiTutor();$("q-zoom").hidden=true;$("qov").classList.remove("on");$("q-x").hidden=true;$("q-actions").hidden=true;res(ok)};
    if(ok){battleLater(close,700);return}
    /* 答錯（含超時）：顯示正確答案與解析，按【已理解】才關（2026-11-27 使用者要求） */
    addWrong(q);
    $("q-xa").textContent=shownAnswer;$("q-xt").textContent=feedbackExplanation||"（這題沒有解析）";
    $("q-x").hidden=false;$("q-actions").hidden=false;
    showAiTutor(q);
    if(FAST){setTimeout(close,50);return}
    const okb=$("q-ok");okb.onclick=()=>{okb.onclick=null;close()};
    setTimeout(()=>okb.focus({preventScroll:true}),50);$("q-x").scrollIntoView({block:"start"});
  };
  let spare=!inBattle&&!!dyFight?.retry; /* 今日一難・六耳獼猴「真假難辨」：每題第一次選錯不算 */
  $("q-o").onclick=ev=>{const b=ev.target.closest(".opt");if(!b||b.disabled)return;
    if(spare&&!done&&opts[+b.dataset.i]!==right){spare=false;b.disabled=true;b.classList.add("no");$("q-fb").textContent="這個是假的！這次不算，再選一次。";return}
    finish(+b.dataset.i)};
  if(q.img&&src&&!im.complete){im.addEventListener("load",go,{once:true});im.addEventListener("error",go,{once:true});setTimeout(go,4000)}else go();
});
/* 點圖放大，點任意處或按 Esc 關閉 */
$("q-img").onclick=()=>{const z=$("q-zoom");z.querySelector("img").src=$("q-img").src;z.hidden=false};
$("q-zoom").onclick=()=>{$("q-zoom").hidden=true};
addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("q-zoom").hidden){$("q-zoom").hidden=true;e.stopImmediatePropagation();e.preventDefault()}},true);

/* ---------- 玩家回合 ---------- */
const setCmd=on=>{cmdOn=on;if(!on)menuMode="main";update()};
/* 戰鬥程式出錯時不讓畫面卡死（2026-12-24）：單一指令出錯就結束這回合；整場接不下去才回大廳，不記勝敗 */
const turnFail=e=>{
  console.error("指令執行失敗",e);
  $("qov").classList.remove("on");hideGourd();
  if(cmdOn||!resolveTurn)return;
  say("這一招出了點狀況，先換隊友行動。","",1800);resolveTurn();
};
const battleFail=async e=>{
  console.error("戰鬥中斷",e);
  if(inBattle&&stats?.jie){save.dan+=stats.jie.fee;persist()} /* 程式出錯，退還再劫入場費 */
  resolveTurn=null;cur="";cmdOn=false;inBattle=false;
  $("qov").classList.remove("on");$("intro").classList.remove("on");$("game").classList.remove("introing");hideGourd();
  await story([["","這場戰鬥中途出了狀況，先回大廳。已經存好的進度不受影響，請再挑戰一次。"]]);
  openLobby();
};
const playerTurn=()=>new Promise(r=>{party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});resolveTurn=r;boost=0;menuMode="main";setCmd(true);const b=$("menu").querySelector(".mi:not(:disabled)");if(b)b.focus({preventScroll:true})});
/* 答錯懲罰：目標妖怪立刻反擊主角＋妖氣盾回 1 格；本回合隊友不能行動 */
const wrongPenalty=async f=>{
  skipAllies=!(abOn("wenshu-1")&&Math.random()<.25); /* 2026-12-03 平衡：.5→.25 */if(!skipAllies)bubble(main,"智慧：隊友沒亂");await coach("wrong");
  if(twR("wrongHeal"))liveBosses().forEach(b=>{const h=Math.round(b.max*.1);b.hp=Math.min(b.max,b.hp+h);floatNum(b,"+"+h,"heal")});
  if(twR("wrongHurt"))party.filter(p=>p.hp>1).forEach(p=>{const d=Math.round(p.max*.1);p.hp=Math.max(1,p.hp-d);floatNum(p,d)});
  if(twR("wrongHeal")||twR("wrongHurt"))update();
  party.filter(p=>p.nao&&p.nao<2).forEach(p=>{p.nao=2;bubble(p,"金鐃又合緊了！")});
  if(shinyNow==="yinjiao"&&foes[0]&&foes[0].hp>0){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];kaoSeal(x,2,"被收進葫蘆了！");sayOne(`銀角大王叫了一聲「${x.s}」，${x.s}一答應就被收進葫蘆，下回合不能行動！`,2000,`${x.s}被收進葫蘆！`);await sleep(700)}}
  {const o=kaoOf(stage);if(o){
    if(o.wheal)liveBosses().forEach(b=>{const h=Math.round(b.max*o.wheal);b.hp=Math.min(b.max,b.hp+h);floatNum(b,"+"+h,"heal")});
    if(o.whurt)kaoHurt(party,o.whurt);
    if(o.wmor)setMorale(-o.wmor);
    if(o.suck&&Math.random()<o.suck[0]){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round));if(t.length)kaoSeal(t[Math.floor(Math.random()*t.length)],o.suck[1],"被收進葫蘆了！")}
    update()}}
  if(!f||f.hp<=0)f=foes.find(x=>x.hp>0);if(!f||main.hp<=0)return;
  if(f.broken>0){bubble(f,"暈眩中，無法反擊");await sleep(700);return}
  if(f.sh<f.shMax&&!abOn("mile-1")){f.sh++;bubble(f,"妖氣盾 +1");update();await sleep(500)}
  banner("反擊！");cur=f.id;update();
  await foeHit(f,main,1,{wrong:true});cur=main.id;update();await sleep(300);
};
/* 絕技的範圍攻擊：打中一隻、削 1 格盾，處理破防與打倒 */
const aoeImpact=(c,x,mult,credit)=>{
  if(x.hp<=0)return;
  if(shinyDodge(c,x))return;
  const w=x.weak.find(y=>y[0]===c.e);if(w&&!w[1]){w[1]=1;bubble(x,`弱點是「${c.e}」！`)}
  let d=Math.max(1,Math.round(c.atk*mult*(w?1.5:1)*(x.broken>0?2:1)*(c.buff||1)*rnd(.9,1.1)*damageBonus(c,x)*shinyWater(c,x)));
  if(x.boss&&canCatch(x))d=Math.max(0,Math.min(d,x.hp-1)); /* 絕技不會直接把還沒收服的魔王打死，留給葫蘆 */
  x.hp=Math.max(0,x.hp-d);impact(c,x,!credit);floatNum(x,d,w?"weak":"");shake(x);
  talentPrime(c,x,credit);
  const chipped=x.broken===0&&x.sh>0;
  if(chipped){x.sh--;if(credit)floatNum(x,"盾 −1","spc-shield-loss")}
  return {x,broke:chipped&&x.sh===0};
};
const finishAoe=async(c,{x,broke},credit)=>{
  if(broke)await breakFoe(x,credit?c:null);
  update();await yjCall(x);
  await shinyAfter(x);
  if(x.hp<=0&&!x.dead){x.dead=true;await dropDan(x);eatHeal();monsterDefeatSupport();if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}await sleep(300);elOf(x).classList.add("down");update()}
};
const aoeHit=async(c,x,mult,credit=false)=>{
  const hit=aoeImpact(c,x,mult,credit);
  if(hit)await finishAoe(c,hit,credit);
};

/* 絕技在戰場內播放。先結算同一拍的命中，再依序處理破防、異色反應與退場。 */
let specialSound=()=>()=>{};
const specialTiming={
  name:340,wind:360,hold:650,
  cloneDrop:580,cloneLand:1150,
  curtainRise:520,curtainHold:940,curtainFade:320,
  dragonFlight:1750,waveDelay:380,waveSweep:1220,waveLand:450,
  stillHold:650
};
const sandCurtainArt="art/spc-shaseng-curtain.webp";
const specialPoint=(u,base=.66)=>{
  const s=$("stage").getBoundingClientRect(),r=elOf(u).getBoundingClientRect();
  return {x:r.left+r.width/2-s.left,y:r.top+r.height*base-s.top,h:r.height};
};
const specialMark=(kind,{x,y,h},src="")=>{
  const node=document.createElement(src?"img":"span");
  node.className="spc-mark "+kind;
  node.style.setProperty("--x",x+"px");node.style.setProperty("--y",y+"px");
  node.style.setProperty("--size",clamp(h*.73,32,128)+"px");
  if(src){node.src=src;node.alt=""}
  $("special-fx").appendChild(node);return node;
};
const playDragonWave=async(c,alive,mult)=>{
  const body=elOf(c),results=[];
  let stopCharge=()=>{};
  try{
    const point=specialPoint(c,.25);
    const {dragonFlight,waveDelay,waveSweep,waveLand}=specialTiming;
    const dragon=specialMark("spc-dragon",point,"art/spc-bailong.webp");
    dragon.style.setProperty("--dragon-flight",dragonFlight+"ms");body.classList.add("spc-in-flight");
    const charge=new Map(alive.filter(f=>f.boss&&f.charging).map(f=>[f,specialMark("spc-charge",specialPoint(f,.61))]));
    if(charge.size)stopCharge=specialSound("charge",(waveDelay+waveSweep+100)*(RM?.4:1)/1000);
    await sleep(waveDelay);
    const foesByX=alive.map(f=>({f,...specialPoint(f)})).sort((a,b)=>b.x-a.x);
    const end=foesByX.at(-1)?.x??point.x,start=point.x,span=Math.max(1,start-end);
    const wave=specialMark("spc-wave",specialPoint(c,.96));
    wave.style.setProperty("--wave-sweep",waveSweep+"ms");
    wave.style.setProperty("--travel",-(span+32)+"px");
    let elapsed=0;
    for(const {f,x} of foesByX){
      const at=Math.round(waveSweep*clamp((start-x)/span,0,1));
      await sleep(at-elapsed);elapsed=at;
      const hit=aoeImpact(c,f,mult,true);if(hit)results.push(hit);
      if(charge.has(f)){stopCharge();charge.get(f).classList.add("spc-dispersed")}
      if(f.boss&&f.hp>0&&f.charging){talentBlInterrupt(c);f.charging=false;f.waited=false;blRecover(c);bubble(f,"大招被打斷！")}
      update();
    }
    await sleep(waveSweep-elapsed+waveLand+(RM?specialTiming.stillHold:0));
  }finally{
    stopCharge();body.classList.remove("spc-in-flight");
  }
  return results;
};
const playSpecial=async(c,sp)=>{
  const fx=$("special-fx"),name=document.createElement("strong"),body=elOf(c),alive=foes.filter(f=>f.hp>0),results=[];
  fx.innerHTML="";fx.className=`spc-active spc-${c.id}`;name.className="spc-title";name.textContent=sp.n;fx.appendChild(name);
  try{
    setFrame(c,"wind");body.classList.add("posing");
    if(c.id==="wk"){specialMark("spc-hair",specialPoint(c,.35));bubble(c,"毫毛，變！")}
    if(c.id==="bj")body.classList.add("spc-step");
    await sleep(specialTiming.name);
    if(c.id==="wk"){
      const {cloneDrop,cloneLand}=specialTiming;
      const copies=alive.map(f=>specialMark("spc-clone",specialPoint(f,.67),"art/wind-wukong.webp"));
      copies.forEach(node=>{
        node.style.setProperty("--clone-drop",cloneDrop+"ms");
        node.style.setProperty("--clone-land",cloneLand+"ms");
      });
      await sleep(cloneDrop);
      copies.forEach(node=>{node.src="art/atk-wukong.webp";node.classList.add("spc-landed")});
      specialSound("strike");setFrame(c,"fol");
      alive.forEach(f=>{const hit=aoeImpact(c,f,2,true);if(hit)results.push(hit)});update();
      await sleep(cloneLand+(RM?specialTiming.stillHold:0));
    }
    if(c.id==="bj"){
      c.guard=2;c.counter=true;bubble(c,"招架 2 回合");update();
      await sleep(specialTiming.wind+specialTiming.hold);
    }
    if(c.id==="ss"){
      setFrame(c,"atk");
      const protectedParty=party.filter(p=>p.hp>0).map(p=>specialPoint(p,1));
      const left=Math.min(...protectedParty.map(p=>p.x-p.h*.38));
      const right=Math.max(...protectedParty.map(p=>p.x+p.h*.38));
      const ground=Math.max(...protectedParty.map(p=>p.y));
      const curtain=specialMark("spc-curtain",{x:(left+right)/2,y:ground,h:0},sandCurtainArt);
      curtain.style.setProperty("--curtain-width",right-left+"px");
      const {curtainRise,curtainHold,curtainFade}=specialTiming;
      curtain.style.setProperty("--curtain-rise",curtainRise+"ms");
      curtain.style.setProperty("--curtain-fade",curtainFade+"ms");
      curtain.style.setProperty("--curtain-fade-delay",battleMs(curtainRise+curtainHold)+"ms");
      await sleep(curtainRise);
      healPct(.4);stats.ssGuardTo=round+1;stats.tlSsRescue=talentOn('self',3);
      party.filter(p=>p.hp>0).forEach(p=>battleFeedback(p,"shield"));update();
      await sleep(curtainHold+curtainFade+(RM?specialTiming.stillHold:0));
    }
    if(c.id==="bl"){
      results.push(...await playDragonWave(c,alive,1.4));setMorale(2);
    }
  }finally{
    fx.className="";fx.innerHTML="";
    body.classList.remove("posing","spc-step","spc-in-flight");setFrame(c,"idle");update();
  }
  for(const hit of results)await finishAoe(c,hit,true);
};
const duoStrike=async(c,f,mult)=>{
  if(f.hp<=0)return;
  cur=c.id;update();
  if(RM){setFrame(c,"atk");await sleep(180)}else await swingIn(c,f);
  const hit=aoeImpact(c,f,mult,true);update();
  if(RM){await sleep(480);setFrame(c,"idle")}else await swingOut(c);
  if(hit)await finishAoe(c,hit,c===main);
};
const playDuo=async(key,d,f)=>{
  const fx=$("special-fx"),name=document.createElement("strong");
  const [first,second]=d.pair.map(id=>party.find(p=>p.id===id));
  const style=key==="guard"?" spc-ss":key==="wave"?" spc-bl":"";
  fx.innerHTML="";fx.className="spc-active"+style;name.className="spc-title";name.textContent=d.n;fx.appendChild(name);
  try{
    if(key==="monkey"){
      sayOne("八戒：哥啊，那妖怪說你的金箍棒不中用！",2000,"八戒：牠說你的金箍棒不中用！");
      await sleep(750);await duoStrike(second,f,.75);
      if(f.hp>0){
        sayOne("悟空：牠當真這麼說？讓俺老孫來會會牠！",2000,"悟空：當真？讓俺老孫來會會牠！");
        await sleep(450);specialSound("strike");await duoStrike(first,f,1.8);
      }
    }
    if(key==="guard"){
      const patient=party.filter(p=>p.hp>0).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
      cur=first.id;setFrame(first,"wind");elOf(first).classList.add("posing","spc-step");update();
      sayOne("八戒：沙師弟，先救人！這一下俺老豬來擋。");
      await sleep(800);
      cur=second.id;setFrame(second,"atk");update();
      sayOne("沙僧：師兄撐住，我這就替他療傷！");
      const point=specialPoint(patient,1);
      const curtain=specialMark("spc-curtain",point,sandCurtainArt);
      curtain.style.setProperty("--curtain-width",Math.round(point.h*1.55)+"px");
      curtain.style.setProperty("--curtain-rise","320ms");
      curtain.style.setProperty("--curtain-fade","300ms");
      curtain.style.setProperty("--curtain-fade-delay",battleMs(1000)+"ms");
      await sleep(320);
      const healed=Math.min(patient.max-patient.hp,Math.round(patient.max*.30));
      patient.hp+=healed;if(healed)floatNum(patient,"+"+healed,"heal");
      stats.duoCover=first.id;battleFeedback(first,"shield");update();await sleep(980);
    }
    if(key==="wave"){
      cur=second.id;update();sayOne("龍馬：大師兄，跟著浪頭上！");
      const hits=await playDragonWave(second,foes.filter(foe=>foe.hp>0),.75);
      for(const hit of hits)await finishAoe(second,hit,second===main);
      if(f.hp>0){sayOne("悟空：好浪頭！看俺老孫這一棒！");specialSound("strike");await duoStrike(first,f,1.5)}
    }
  }finally{
    fx.className="";fx.innerHTML="";cur=main.id;
    elOf(first).classList.remove("posing","spc-step");setFrame(first,"idle");setFrame(second,"idle");update();
  }
};
const useDuo=async key=>{
  const option=duoOptions().find(pair=>pair.key===key);
  if(!cmdOn||!option||duoReason(option))return;
  const f=foes[target];
  setCmd(false);energy=0;boost=0;update();
  const ok=await ask(draw("h"),`雙人合體技「${option.d.n}」・難題（用掉全部能量）`);
  if(ok){
    stats.duoUsed=true;stats.duoAlly=option.partner.id;
    await playDuo(key,option.d,f);
    rememberExchange(2,DUO_EXCHANGES[key]);
  }else{
    setMorale(-1);say("答錯了！合體技沒有發動，能量也用掉了。");await wrongPenalty(f);
  }
  resolveTurn();
};
/* 使用道具（不用答題；2026-12-09 使用者：也不花回合，用完回到指令選單） */
const usePill=async k=>{
  if(!cmdOn||pillReason(k))return;setCmd(false);
  save.items[k]=(save.items[k]||0)-1;stats.pills++;stats.pillNow=stats.pillRound===round?stats.pillNow+1:1;stats.pillRound=round;stats.pillUses=stats.pillUses||{};stats.pillUses[k]=(stats.pillUses[k]||0)+1;persist();
  const v=PILLS[k];banner(v.n+"！",true);
  if(k==="xian"){const t=party.filter(p=>p.hp>0).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];const h=Math.round(t.max*(abOn("guanyin-2")?.75:.5));t.hp=Math.min(t.max,t.hp+h);floatNum(t,"+"+h,"heal");bubble(t,"仙丹入口！")}
  if(k==="qi"){energy=3;setMorale(1);battleFeedback(main,"boost");bubble(main,"能量全滿")} /* 2026-12-03 平衡：加士氣 +1 */
  if(k==="peach"){healPct(.15);bubble(main,"蟠桃：全隊回復！")}
  if(k==="ginseng"){healPct(.30);bubble(main,"人參果：全隊回復！")}
  if(k==="fan"){
    const minis=foes.filter(f=>f.mini&&f.hp>0);
    for(const f of minis){battleFeedback(f,"control");bubble(f,"被風吹走了！");floatNum(f,"吹離");f.hp=0;f.dead=true;f.charging=false;f.dazed=false;elOf(f).classList.add("down")}
    sayOne(`芭蕉扇吹離了 ${minis.length} 隻小妖！不掉妖丹。`,2200,"小妖被吹走！不掉妖丹");
  }
  if(k==="sleep")foes.filter(f=>f.mini&&f.hp>0&&!f.dazed&&f.broken===0).forEach(f=>{f.dazed=true;f.dazeMsg="瞌睡蟲：睡著了…";battleFeedback(f,"control");bubble(f,"睡著了…")});
  if(k==="needle"){const b=bossOf(),n=Math.min(2,b.sh);b.sh-=n;if(n)battleFeedback(b,"shield");bubble(b,"繡花針：盾 −"+n);if(b.sh===0)await breakFoe(b)}
  if(k==="wind"){stats.windTo=round+1;battleFeedback(main,"shield");bubble(main,"定風丹：士氣穩固 2 回合")}
  if(k==="ding"){const b=bossOf();if(b&&b.hp>0){b.dazed=true;battleFeedback(b,"control");bubble(b,"被定住了！");if(b.charging){b.charging=false;b.waited=false;banner("大招被打斷！")}if(abOn("lingji-1")&&b.broken===0&&b.sh>0){b.sh--;battleFeedback(b,"shield");if(b.sh===0)await breakFoe(b)}}}
  update();await sleep(800);menuMode="main";setCmd(true);
};
const act=async kind=>{
  if(!cmdOn)return;setCmd(false);
  const f=foes[target];
  if(kind==="defend"){
    await coach("defend");
    boost=0;update();
    const ok=await ask(draw("e"),`防禦蓄氣・${twR("hard")?"難題":"易題"}`);
    if(ok){
      stats.defendRound=round;
      battleFeedback(main,"shield");
      const gained=energy<3;
      energy=Math.min(3,energy+1);
      bubble(main,gained?"防禦・能量 +1":"防禦・能量已滿");
      say(gained?"防禦成功！本回合自身受到的攻擊傷害減半，能量 +1。":"防禦成功！本回合自身受到的攻擊傷害減半，能量已滿。");
      update();await sleep(700);
    }else{
      setMorale(-1);say("答錯了！防禦蓄氣失敗，妖怪反擊！");
      await wrongPenalty(f);
    }
  }
  /* 2026-12-09 使用者：戰鬥選單拿掉「攻擊」，悟空「棍勢相連」與哪吒「三頭六臂」改掛在招式上 */
  if(kind==="skill"){
    const b=boost,hard=b>=3; /* 蓄滿 3 格（×4 連擊）出難題，其餘中題 */
    const ok=await ask(draw(hard?"h":"m"),`${main.skill}・${b?"蓄力 "+b+"・":""}${hard?"難題":"中題"}`);
    energy-=b;boost=0;
    if(ok){const extraShield=isMain("bl")&&f.boss&&f.charging,chain=isMain('wk')&&talentOn('self',2)&&stats.tlWkReady?(talentOn('self',3)?1.15:1.08):1;stats.tlWkReady=false;setMorale(2);await cutIn(main);await strike(main,f,{hits:b+1,mult:1.2*chain*(extraShield&&talentOn('self',1)?1.05:1),chip:true,credit:true,extraShield,boosted:b>0});await xtq(f);if(abOn("nezha-2")&&f.hp>0&&Math.random()<.2){bubble(main,"三頭六臂！");await strike(main,f,{mult:.6*chain,credit:true,boosted:b>0})}}
    else{setMorale(-2);bubble(main,"招式減弱…");say(`答錯了！招式只打 1 下（攻擊倍率 ×${WRONG_SKILL_MULT}）。`);await strike(main,f,{mult:WRONG_SKILL_MULT});await wrongPenalty(f)}
  }
  if(kind==="gourd"){
    const b=BOSS[stage.boss];
    showGourd();say("我叫你一聲，你敢答應嗎？",main.n,1800);await sleep(1000);
    const ok=await ask(draw("e"),`收服${b.n}・易題`); /* 2026-12-09 使用者：收服改答易題 */
    if(!ok){hideGourd();setMorale(-1);say("答錯了，葫蘆沒反應！");await wrongPenalty(f)}
    else{
      const win=Math.random()<gourdRate(f),g=$("gourdfx"),el=elOf(f);
      g.classList.add("suck");say(`${b.n}答應了！`,"",1200);await sleep(450);
      /* 魔王被拉向葫蘆口 */
      const st=$("stage").getBoundingClientRect(),r=el.getBoundingClientRect(),gr=g.querySelector("img").getBoundingClientRect();
      const mx=gr.left+gr.width*MOUTH[0]-st.left,my=gr.top+gr.height*MOUTH[1]-st.top;
      const dx=mx-(r.left+r.width/2-st.left),dy=my-(r.top+r.height/2-st.top);
      el.style.zIndex=95;el.style.transition="transform .95s cubic-bezier(.55,0,.85,.35),opacity .95s ease-in";
      if(win){
        el.style.transform=`translateX(-50%) translate(${dx}px,${dy}px) scale(.04) rotate(260deg)`;el.style.opacity="0";
        await sleep(950);g.classList.remove("suck");g.classList.add("gulp");
        f.caughtNow=true;f.hp=0;f.dead=true;await dropDan(f,2);eatHeal();el.classList.add("down");setMorale(2);update();
        banner("收！");say(`${b.n}被收進紫金葫蘆了！`,"",2000);await sleep(1100);hideGourd();
      }else{
        el.style.transform=`translateX(-50%) translate(${dx*.4}px,${dy*.4}px) scale(.6) rotate(-20deg)`;
        await sleep(700);g.classList.remove("suck");g.classList.add("shake");
        el.style.transition="transform .4s cubic-bezier(.2,1.7,.4,1)";el.style.transform="";
        const h=Math.min(f.max-f.hp,Math.round(f.max*BAL.gourdFail));f.hp+=h;floatNum(f,"+"+h,"heal");update(); /* 2026-11-29 使用者：收服失敗魔王回一點血 */
        bubble(f,"掙脫了！");banner("差一點！",true,1200);sayOne(gourdReady(f)?`${b.n}從葫蘆口掙脫了，還回了一點血！下回合再試一次！`:`${b.n}從葫蘆口掙脫，回了一點血！先把牠打到兩成血以下再收。`,2200,gourdReady(f)?`${b.n}掙脫了！下回合再試一次`:`${b.n}掙脫了！先打到兩成血以下`);
        await sleep(900);hideGourd();el.style.transition="";el.style.zIndex="";
      }
    }
  }
  if(kind==="spc"){
    const sp=SPC[main.id];
    await coach("spc-"+main.id);
    energy=0;boost=0;update();
    const ok=await ask(draw("h"),`絕技「${sp.n}」・難題（用掉全部能量）`);
    if(!ok){setMorale(-1);say(`答錯了！${sp.n}沒有發動，能量也用掉了。妖怪反擊！`);await wrongPenalty(f)}
    else{
      if(main.id!=="bl")setMorale(1);
      await playSpecial(main,sp);
    }
  }
  if(kind==="sf"){
    const s=SF[sfNow];sfReady=round+3;update();
    const ok=await ask(draw("m"),`法術「${s.sp[0]}」・中題`);
    if(!ok){setMorale(-1);say(`答錯了！${s.n}的法術沒有降下。妖怪反擊！`);await wrongPenalty(f)}
    else{await faxiang(`${s.n}・${s.sp[0]}`,s.sp[1].replace(/；不花回合，施完還能再下指令/,"（不花回合）"));{const [fk,fe,fs,ff]=sfFxOf(sfNow,f);const fp=playFx(fk,fe,fs,ff);await sleep(RM?0:380);await sfSpell(f);await fp}if(abOn("puxian-1")){setMorale(1);bubble(main,"普賢行：士氣 +1")}
      if(sfNow==="taibai"||sfNow==="laojun"||sfNow==="taiyi"){menuMode="main";setCmd(true);say("不花回合，可以再下一個指令！","",1600);return}} /* 支援型法術不花回合（2026-11-27 自動對戰後加強） */
  }
  if(kind==="ult"){
    energy=0;boost=0;update();
    const ok=await ask(draw("h"),`全隊合擊・難題（用掉能量，${ultMoraleHint()}）`);
    setMorale(ultMorale()-morale);update(); /* 定風丹有效時也保護合擊後的士氣下降。 */
    await faxiang(ok?"全隊合擊！":"全隊合擊（半威力）",SF[sfNow].r==="atk"?"全隊一起重擊魔王，傷害 ×1.4":"全隊一起重擊魔王；"+SF[sfNow].ult);{const fp=playFx("ult",[elOf(bossOf())],ok?2.4:1.6);await sleep(RM?0:420);await ultHit(ok?1:.5);await fp}
    if(ok)await ultEffect();else say("答錯了，合擊只發揮一半威力……","",1800);
    update();await sleep(700);
  }
  if(kind==="rev"){
    stats.rev=1;
    const lq=drawLore(f);const ok=await ask(lq||draw("m"),`揭露${f.s}的弱點・${lq?"典故・":""}中題`);
    const b=boost;energy-=b;boost=0;update();
    if(ok){const w=f.weak.find(x=>!x[1]);w[1]=1;setMorale(1);if(hasMon("xiniu")){const before=morale;setMorale(1);if(morale>before)showMonsterFeat("xiniu",[main],"・士氣 +1")}if(abOn("taiyin-1")){const w2=f.weak.find(x=>!x[1]);if(w2)w2[1]=1}bubble(f,`弱點是「${w[0]}」！`);if(abOn("dizang-0")&&energy<3){energy++;bubble(main,"善聆：能量 +1")}
      if(b>0){f.weak.forEach(x=>x[1]=1);sayOne(`${main.n}：蓄力揭露！${f.s}的弱點「${f.weak.map(x=>x[0]).join("、")}」全被看穿，順勢追擊 ${b} 下！`,2200,`弱點全被看穿，追擊 ${b} 下！`);update();await sleep(500);await strike(main,f,{hits:b})}
      else sayOne(`${main.n}：${f.s}的弱點「${w[0]}」被揭露了，隊友會專打它。`,2200,`揭露弱點「${w[0]}」！隊友會專打它`)}
    else{setMorale(-1);say("答錯了！弱點沒有揭露。");await wrongPenalty(f)}
    update();await sleep(700);
  }
  resolveTurn();
};
$("menu").addEventListener("click",ev=>{
  const speed=ev.target.closest("[data-battle-speed]");
  if(speed&&cmdOn&&inBattle){
    battleSpeed=battleSpeed===1?2:1;
    try{localStorage.setItem(BATTLE_SPEED_KEY,String(battleSpeed))}catch{}
    speed.textContent="動畫 ×"+battleSpeed;
    speed.setAttribute("aria-pressed",String(battleSpeed===2));
    return;
  }
  const d=ev.target.closest(".dot");if(d&&cmdOn){const i=+d.dataset.b;boost=boost===i?i-1:i;drawMenu();return}
  const t=ev.target.closest("[data-tac]");if(t){tactic=save.tactic=t.dataset.tac;persist();menuMode="main";update();say(`戰術改為「${TAC[tactic]}」。`,main.n,1500);return}
  const pl=ev.target.closest("[data-pill]");if(pl&&!pl.disabled&&cmdOn){usePill(pl.dataset.pill).catch(e=>{console.error("道具執行失敗",e);setCmd(true)});return}
  const duo=ev.target.closest("[data-duo]");if(duo){if(!duo.disabled)useDuo(duo.dataset.duo).catch(turnFail);return}
  const c=ev.target.closest("[data-cmd]");if(!c||c.disabled)return;
  const k=c.dataset.cmd;
  if(k==="leave"){
    if(inBattle&&cmdOn&&confirm(stage?.temple?"要放棄這次試煉並返回大廳嗎？這樣算挑戰結束，造化會清空，下次從第 1 層重來。":"要結束這場戰鬥並返回大廳嗎？這場不計入勝敗，也不會領取戰鬥結算獎勵。"+(stats.jie?"再劫的入場費不會退還。":"")))resolveTurn("leave");
    return;
  }
  if(k==="spc"&&duoOptions().length){menuMode="special";drawMenu();$("menu").querySelector(".duo-choice button:not(:disabled)")?.focus({preventScroll:true});coach("duo");return}
  if(k==="tac"){menuMode="tac";drawMenu();coach("tactics");return}
  if(k==="back"){menuMode="main";drawMenu();return}
  if(k==="more"){menuMode="more";drawMenu();return}
  pulseSel="";act(k==="solo"?"spc":k).catch(turnFail);
});

/* 有限長度的戰鬥動畫與轉場跟著演出等待加速。呼吸、提示閃爍等循環維持原速。 */
function speedUpBattleAnimation(event){
  if(!inBattle||battleSpeed===1)return;
  const animations=event.target.getAnimations?.()||[];
  for(const animation of animations){
    if(animation.animationName!==event.animationName||animation.transitionProperty!==event.propertyName)continue;
    if(Number.isFinite(animation.effect?.getComputedTiming().endTime))animation.playbackRate=battleSpeed;
  }
}
$("game").addEventListener("animationstart",speedUpBattleAnimation);
$("game").addEventListener("transitionrun",speedUpBattleAnimation);

/* ---------- 電腦隊友 ---------- */
// 下指令時可換目標，隊友和選取框共用遞補順序。
const focusFoe=()=>{
  if(!foes[target]||foes[target].hp<=0){
    const next=foes.findIndex(f=>f.hp>0);
    if(next<0)return null;
    target=next;
  }
  return foes[target];
};
/* 窩裡反：收服的妖怪不會死心塌地賣命，帶越多隻越容易反叛 */
/* 窩裡反台詞：每位魔王一句專屬台詞（2026-11-28 使用者：白骨精說「本大王」不搭），沒有的才用通用台詞 */
const LINES_BETRAY=["哼，誰要替你們賣命！","看招——打錯人了？才沒有！","妖怪就是妖怪，嘿嘿。"];
const BETRAY_LINE={yin:"老虎就是老虎，誰要聽和尚的！",xiong:"熊爺餓了，先咬一口自己人！",te:"牛脾氣一上來，誰都擋不住！",liuzei:"六根一亂，管你是誰！",
 bai:"蛇本來就會反咬一口。",heixiong:"趁火打劫，打到誰算誰！",hu:"金蟬脫殼——這回脫的是你們這支隊伍！",huangfeng:"一陣黃風，敵我不分！",
 baigu:"真真假假，我站哪一邊，你們也猜不透吧？",huangpao:"星宿下凡，誰也管不了我！",yinjiao:"我叫你一聲，你敢答應嗎？",qingshi:"王位我都敢搶，還怕翻臉？",
 honghai:"我爹是牛魔王，憑什麼聽你們的！",tuolong:"舅舅不在，我愛打誰就打誰！",huli:"鬥法還沒比完呢，看招！",linggan:"童男童女沒吃到，拿你們來抵！",
 dujiao:"金剛琢一套，連自己人也套！",xiezi:"倒馬毒樁，可不認得誰是自己人。",liuer:"我才是真的，你們都是假的！",niumo:"潑猴的同夥，都不是好東西！",
 jiutou:"九顆頭，總有一顆不聽話！",huangmei:"我就是佛，哪有佛聽你們的？",saitaisui:"紫金鈴一搖，敵我都一樣嗆！",baiyan:"我的千隻眼睛，看你們個個不順眼！",
 baixiang:"鼻子一甩，管你是不是自己人！",dapeng:"我大鵬連佛祖都敢頂撞，還怕你們？",bailu:"國丈要走，誰也攔不住！",laoshu:"老鼠只顧自己，偷吃誰的都一樣！",
 baozi:"梅花計再分一瓣，分到你們頭上！",jiuling:"九顆頭九個主意，今天咬自己人！",xiniu:"犀牛脾氣一上來，誰都撞！",yutu:"月宮太悶了，我想怎樣就怎樣！"};
/* 隊友打誰（2026-12-22 使用者決定）：只有「集火」跟著主角的目標，其他戰術自己挑，不會動到主角選的目標。
   全力進攻、保護我：破盾中 → 剋中已揭露的弱點 → 血最少。
   專心破盾：自己削得動的盾 → 其他還有盾的敵人 → 同上。同順位魔王優先，魔王最後一格盾留給主角。 */
const breaksShield=c=>c.ai==="brk"||["破甲","焚海"].includes(fuMap.get(c.mid)?.pass);
const knowsWeak=(c,x)=>x.weak.some(w=>w[1]&&w[0]===c.e);
const allyFoe=c=>{
  const f=focusFoe();
  if(tactic==="foc"||!f)return f;
  let alive=foes.filter(x=>x.hp>0);
  if(alive.some(x=>!x.boss)&&alive.some(x=>!gourdReady(x)))alive=alive.filter(x=>!gourdReady(x)); /* 能收服的魔王先留著 */
  if(tactic==="brk"){
    const shield=alive.filter(x=>x.broken===0&&x.sh>(x.boss&&main.hp>0&&!stage.trial?1:0)).sort((a,b)=>!!b.boss-!!a.boss);
    const pick=shield.find(x=>breaksShield(c)||knowsWeak(c,x))||shield[0];
    if(pick)return pick;
  }
  return alive.find(x=>x.broken>0)||[...alive].sort((a,b)=>knowsWeak(c,b)-knowsWeak(c,a)||a.hp-b.hp)[0];
};
const betray=async c=>{
  const pool=party.filter(p=>p.hp>0&&p!==c);if(!pool.length)return false;
  const t=pool[Math.floor(Math.random()*pool.length)];
  banner("窩裡反！");say(BETRAY_LINE[c.mid]||LINES_BETRAY[Math.floor(Math.random()*LINES_BETRAY.length)],c.n,1800);
  await swingIn(c,t);pixelHit(c,t,.8);impact(c,t,true);
  hurt(t,Math.round(c.atk*.8*rnd(.9,1.1)));bubble(t,"被自己人打了！");
  await swingOut(c);setMorale(-1);await sleep(400);return true;
};
const allyBlocked=c=>round<=(kao("lone")||0)||c.kaoTo>=round;
const allyTurn=async c=>{
  if(c===main||c.hp<=0)return;
  c.taunt=false;
  if(c.kind==="mon"&&Math.random()<rateOf(c.mid,party.filter(p=>p.kind==="mon").length,c.mst,sfNow)){if(await betray(c))return}
  /* 隊伍每次開戰會重建；未觸發 → pending → used 只存在於這一場。 */
  const followUp=c.reaction==="pending";
  if(followUp)c.reaction="used";
  const f=allyFoe(c);
  const allyBossChip=c.id==="wk"&&followUp&&f?.boss&&!f.chief;
  if(c.id==="wk"){
    if(allyBossChip){
      bubble(c,"跟上了！");sayOne("悟空：俺老孫來破盾！",1800);
    }else if(!c.reaction&&main.hp>0&&main.hp<main.max*.3&&liveBosses().some(x=>!x.chief)&&foes.some(x=>x.mini&&x.hp>0)&&Math.random()<.25){
      c.reaction="pending";
      bubble(c,"俺來助陣！");sayOne("悟空：撐住，俺跟你一起打！",1900);
    }
  }
  if(c.id==="bj"){
    if(followUp){
      bubble(c,"老豬這就來！");
      sayOne("八戒：老豬這就來！",1800);
      await sleep(650);
    }else if(Math.random()<Math.max(.05,.4-morale*.04)){
      if(!c.reaction)c.reaction="pending";
      bubble(c,"偷懶中…");
      sayOne("八戒趁亂偷懶了一回合。士氣越高，他越認真。",1800,"八戒趁亂偷懶了一回合。");
      await sleep(900);
      return;
    }
    if(tactic==="pro"||party.some(p=>p.hp>0&&p.hp<p.max*.35)){c.taunt=true;bubble(c,"我來擋！");say("大家躲我後面！","豬八戒",1600);update();await sleep(900);return}
  }
  if(c.id==="ss"){
    const thr=tactic==="pro"?.8:.55;
    const guardMain=main!==c&&main.hp>0&&main.hp/main.max<.4; /* 捲簾護駕 */
    const low=guardMain?main:party.filter(p=>p.hp>0&&p.hp/p.max<thr).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
    if(followUp){
      setMorale(2);
      bubble(c,"同心救師！");
      sayOne("沙悟淨：先穩住，咱們合力救師父！",1900,"沙悟淨：咱們合力救師父！");
      await sleep(650);
    }else if(!low&&!c.reaction&&foes.some(x=>x.boss&&!x.chief&&x.hp>0&&x.charging)&&Math.random()<.25){
      c.reaction="pending";
      bubble(c,"引敵落空！");
      sayOne("沙悟淨：我引牠過來……咦，怎麼沒跟上？",1900,"沙悟淨：咦，怎麼沒跟上？");
      await sleep(900);
      return;
    }
    if(low){const amt=Math.min(low.max-low.hp,Math.round(low.max*(guardMain?.3:.2)));if(guardMain)bubble(main,"捲簾護駕");low.hp+=amt;bubble(c,"補血！");floatNum(low,"+"+amt,"heal");
      if(amt>0&&low!==c&&CH[low.id])rememberExchange(1,[[low.s,"剛才那口血，多虧你補得及時。"],["沙僧","先把傷養好，咱們還得一起走。"]]);
      update();await sleep(900);return}
  }
  if(c.id==="bl"&&followUp){
    bubble(c,"帶傷退避！");
    sayOne("白龍馬：師父可還好？我這條腿……得緩一緩。",1900,"白龍馬：我這條腿得緩一緩。");
    await sleep(900);
    return;
  }
  if(c.id==="bl"&&main.hp>0&&main!==c&&(main.buff||1)===1&&round%2===1){
    main.buff=1.3;bubble(c,"加速！");bubble(main,"攻擊提升");await sleep(900);return;
  }
  if(c.ai==="sup"&&main.hp>0&&main!==c&&(main.buff||1)===1&&round%2===0){
    main.buff=1.3;bubble(c,c.skill+"！");bubble(main,"攻擊提升");await sleep(900); /* 2026-12-03 平衡：加完攻擊同回合照常出手（原本直接 return） */
  }
  if(!f)return;
  if(!allyBossChip&&!(c.id==="wk"&&c.reaction==="pending"))bubble(c,c.skill,900);
  const m=moraleMult()*(tactic==="atk"?1.3:1);
  const fusion=fuMap.get(c.mid)
  await strike(c,f,{mult:m*(c.ai==="atk"?1.1:1)*fuAttack(c),ally:true,chip:breaksShield(c),allyBossChip});
  if(fusion?.pass==="定身"&&c.turnFu%2===0&&f.hp>0){f.dazed=true;f.dazeMsg="定身！";bubble(f,"定身！")}
  if(c.ai==="dis"&&f.hp>0&&!f.dazed&&Math.random()<.35){f.dazed=true;bubble(f,c.daze||"停一回合！");f.dazeMsg=(c.daze||"").replace("！","…");await sleep(600)}
};

/* ---------- 妖怪 ---------- */
/* 評星統一記錄全隊實際從倒下到站起來；一般補血、閃避及留 1 血不算。 */
const reviveUnit=(p,rate,source='復活')=>{
  if(!p||!party.includes(p)||!(p.hp<=0)||!Number.isFinite(p.max)||p.max<=0||!Number.isFinite(rate)||rate<=0)return false;
  p.hp=Math.max(1,Math.min(p.max,Math.round(p.max*rate)));reviveUsed=true;
  stats.revives=(stats.revives||0)+1;stats.reviveSources=stats.reviveSources||{};stats.reviveSources[source]=(stats.reviveSources[source]||0)+1;
  battleFeedback(p,"heal",{heavy:true});
  return true;
};
const hurt=(p,d)=>{
  if(p===main&&isMain("bj"))d=Math.round(d*.85);
  const beforeBear=d;
  if(p.mid==="xiong")d=Math.round(d*.75);
  const bearProtected=d<beforeBear;
  if(sfNow==="yudi")d=Math.round(d*.9);
  if(sfNow==="weituo")d=Math.round(d*.92);
  if(sfNow==="sitian")d=Math.round(d*.88);
  if(p===main&&abOn("nanji-2")&&p.hp<p.max*.3)d=Math.round(d*.7);
  const beforeBull=d;
  if(hasMon("niumo"))d=Math.round(d*.9);
  const bullProtected=d<beforeBull;
  if(p===main&&abOn("yudi-0"))d=Math.round(d*.9);
  if(round<=sfGuardTo)d=Math.round(d*sfGuardM);
  if(round<=(stats.ssGuardTo||0))d=Math.round(d*.85);
  if(p.decoy&&d>0){p.decoy=false;bubble(p,"是替身！");floatNum(p,"閃過");sparks(elOf(p),"#ffe066",10,70);update();return}
  if(bearProtected)showMonsterFeat("xiong",[p],"・受傷 −25%");
  if(bullProtected)showMonsterFeat("niumo",[p],"・受傷 −10%");
  if(p===main&&p.hp>0&&d>0){
    if(talentOn('guard',2)&&!stats.tlFirstHit){stats.tlFirstHit=true;d=Math.round(d*.85)}
    if(talentOn('guard',3)&&p.hp<p.max*.4)d=Math.round(d*.92);
    if(isMain('bj')&&talentOn('self',1)&&p.guard>0)d=Math.round(d*.95);
    if(isMain('bl')&&stats.tlBlGuard&&talentOn('self',2)){stats.tlBlGuard=false;d=Math.round(d*(talentOn('self',3)?.8:.9))}
  }
  if(p.hp>0&&d>=p.hp){
    if(p.mid==="hu"&&!p.shed){p.shed=true;d=p.hp-1;showMonsterFeat("hu",[p],"・保留 1 HP")}
    else if(p===main&&round<=(stats.wtTo||0)){d=p.hp-1;battleLater(()=>bubble(p,"金剛護法！"),200)}
    else if(p===main&&abOn("yudi-2")&&!stats.ySave){stats.ySave=1;d=p.hp-1;battleLater(()=>bubble(p,"凌霄寶殿護住了！"),200)}
  }
  d=relic?.protect(p,d)??d;d=fuHurt(p,d);p.hp=Math.max(0,p.hp-d);floatNum(p,d);shake(p);
  if(p.hp<=0&&p!==main&&abOn("taiyi-2")&&!stats.tyRev&&reviveUnit(p,.3,'太乙慈航')){stats.tyRev=1;battleLater(()=>{bubble(p,"慈航！站起來了");floatNum(p,"+"+p.hp,"heal")},250)}
  if(p.hp<=0&&p!==main&&!p.saved&&abOn("guanyin-1")&&Math.random()<.3&&reviveUnit(p,.25,'觀音救苦')){p.saved=true;battleLater(()=>{bubble(p,"救苦！站起來了");floatNum(p,"+"+p.hp,"heal")},250);update();return}
  if(p.hp<=0&&p===main&&hairLeft()>0){lifeHair();return}
  if(p.hp<=0)bubble(p,"倒下了…");update();
};
/* 所有實際復活皆影響評星；毫毛每場 3 根，救回血量逐根遞減（hairPct）。 */
/* 二郎神「哮天犬」：主角攻擊、招式後 25% 追咬 */
const xtq=async f=>{if(abOn("erlang-1")&&f&&f.hp>0&&Math.random()<.25){bubble(main,"哮天犬！");await strike(main,f,{mult:.6})}};
const lifeHair=()=>{
  const n=((stats&&stats.hairUsed)||0)+1;
  if(!reviveUnit(main,hairPct(),'救命毫毛'))return;
  stats.hairUsed=n;
  const wk=party.find(x=>x.id==="wk");
  banner(`救命毫毛！（第 ${"一二三"[n-1]||n} 根）`);say(main.id==="wk"?"拔根毫毛，吹口仙氣——俺老孫又站起來了！":`拔根毫毛，吹口仙氣——${main.s}，起來！`,"孫悟空",2000);
  if(wk&&wk!==main)bubble(wk,"毫毛，變！");
  battleLater(()=>{floatNum(main,"+"+main.hp,"heal");const el=elOf(main);if(el)sparks(el,"#ffe066",12,90)},250);
  update();
};
const counterHit=async(g,f)=>{
  if(!g.counter||g.hp<=0||f.hp<=0)return;
  const bonus=g===main&&isMain('bj')&&talentOn('self',3)&&stats.tlBjCounterRound!==round;
  let d=Math.max(1,Math.round(g.atk*(bonus?1.1:1)*rnd(.9,1.1)*shinyWater(g,f)));if(f.boss&&canCatch(f))d=Math.min(d,Math.max(1,f.hp-1));
  if(f.boss&&canCatch(f)&&f.hp<=1)return;
  if(bonus)stats.tlBjCounterRound=round;
  bubble(g,"倒打一耙！");
  if(RM){setFrame(g,"atk");await sleep(160)}else await swingIn(g,f);
  const landed=!shinyDodge(g,f);
  if(landed){f.hp=Math.max(0,f.hp-d);pixelHit(g,f,.7);impact(g,f,false);floatNum(f,d);shake(f);update()}
  if(RM){await sleep(230);setFrame(g,"idle")}else await swingOut(g);
  if(!landed)return;
  await shinyAfter(f);
  if(f.hp<=0&&!f.dead){f.dead=true;await dropDan(f);eatHeal();monsterDefeatSupport();if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}await sleep(300);elOf(f).classList.add("down");update()}
};
/* 每次敵方出招只消耗一次龍雨、一次性大招防護；全體攻擊的每個目標共用倍率。 */
const enemyScale=(f,special=false)=>{
  let m=(f.soaked?(f.soaked=false,.7):1)*(hasMon("saitaisui")&&liveBosses().some(x=>x.hp<x.max*.5)?.85:1)*(f.boss&&sfNow==="mile"?.9:1);
  if(special)m*=(abOn("nezha-1")&&!stats.hunt?(stats.hunt=1,.5):1)*(abOn("longwang-1")?.8:1)*(sfNow==="dizang"?.85:1)*(abOn("sitian-2")&&!stats.gm?(stats.gm=1,.6):1)*(hasMon("tuolong")?.7:1);
  return m;
};
const evadeHit=(f,p,wrong=false)=>{
  if(wrong&&hasMon("laoshu")&&Math.random()<.3){showMonsterFeat("laoshu",[p],"・反擊落空");return true}
  if(p===main&&allyOn("wk")&&(stats.wkG||0)<3&&Math.random()<.2){stats.wkG=(stats.wkG||0)+1;const wk=party.find(x=>x.id==="wk");
    bubble(wk,"護師心切！");floatNum(main,"架開");sparks(elOf(main),"#ffe066",8,60);return true}
  if(hasMon("baigu")&&round<=2&&Math.random()<.3){showMonsterFeat("baigu",[p]);bubble(f,"打到分身了！");floatNum(p,"打偏");say("白骨精的分身騙過了妖怪，攻擊打偏了！","",1600);return true}
  const liuzei=findMonster("liuzei");
  if(liuzei&&Math.random()<.12){
    const miss=()=>{bubble(f,"打偏了！");floatNum(p,"打偏");say("六賊在旁邊擾亂，妖怪的攻擊打偏了！","",1600)};
    const scene=playMonsterFeatSequence(liuzei,f,()=>{monsterFeatArt(liuzei,f);miss()});
    if(scene)stats.featEvade=scene;
    else{showMonsterFeat("liuzei",[f]);miss()}
    return true;
  }
  return false;
};
/* 冰裂沿隊伍站位推進，沿用原有受擊順序、保護和閃避判定。 */
const iceFissure=(from,to,ms)=>{
  const dx=to.x-from.x,dy=to.y-from.y;
  const crack=document.createElement("i");
  crack.className="ice-fissure";crack.setAttribute("aria-hidden","true");
  crack.style.left=from.x+"px";crack.style.top=from.y+"px";
  crack.style.width=Math.hypot(dx,dy)+2+"px";
  crack.style.rotate=Math.atan2(dy,dx)+"rad";
  crack.style.setProperty("--ice-travel",ms+"ms");
  crack.style.setProperty("--ice-settle",battleMs(ms)+"ms");
  $("special-fx").appendChild(crack);
  battleLater(()=>crack.remove(),ms+540);
};
const iceBurst=point=>{
  const burst=specialMark("ice-burst",point);
  burst.setAttribute("aria-hidden","true");
  burst.appendChild(document.createElement("i"));burst.appendChild(document.createElement("b"));
  battleLater(()=>burst.remove(),620);
};
const enemyAttack=async(f,targets,base,{special=false,wrong=false,all=false,foeAction=false}={})=>{
  const mainHpBefore=main.hp,revivesBefore=stats.revives||0;
  const alive=party.filter(x=>x.hp>0),cover=alive.find(x=>x.id===stats.duoCover&&(x===main||!allyBlocked(x)));
  let list=targets.filter(x=>x&&x.hp>0),interceptor=null;
  const guard=alive.find(x=>x.guard>0)||(list.length?cover:null);
  if(guard&&guard===cover){stats.duoCover="";update()}
  if(guard)interceptor=guard;
  else if(!all&&!wrong&&!f.mini)interceptor=alive.find(x=>x.taunt);
  const protectedMate=interceptor?.id==="bj"?list.find(p=>p!==interceptor&&party.includes(p)&&CH[p.id]):null;
  if(interceptor)list=[interceptor];
  if(!list.length)return;
  const brace=guard&&elOf(guard);
  if(brace){setFrame(guard,"wind");brace.classList.add("posing","spc-bracing")}
  const ice=special&&all&&f.sp?.name==="冰封通天河",caster=ice&&elOf(f);
  if(caster){setFrame(f,"wind");caster.classList.add("posing");await sleep(RM?160:320)}
  else await swingIn(f,list[0]);
  const hits=list.filter(p=>p.hp>0&&!evadeHit(f,p,wrong));
  if(stats.featEvade){const scene=stats.featEvade;stats.featEvade=null;await scene}
  const scale=enemyScale(f,special&&hits.length>0)*takeMult()*(guard?.4:1);
  if(base>0&&hits.length){
    if(liveBosses().some(x=>x.hp<x.max*.5))showMonsterFeat("saitaisui",[f],"・敵方攻擊 −15%");
    if(special)showMonsterFeat("tuolong",hits,"・魔王大招減傷");
  }
  let iceFrom;
  if(caster){
    setFrame(f,"atk");caster.classList.remove("posing");caster.classList.add("swing");
    iceFrom=specialPoint(f,.98);iceBurst(iceFrom);specialSound("contact-heavy");
  }
  for(const p of caster?list:hits){
    if(caster){
      const point=specialPoint(p,.99);
      const travel=RM?0:clamp(Math.round(Math.hypot(point.x-iceFrom.x,point.y-iceFrom.y)/$("stage").clientWidth*860),90,440);
      if(travel){iceFissure(iceFrom,point,travel);await sleep(travel)}
      iceFrom=point;
      if(!hits.includes(p))continue;
      iceBurst(point);
      hitStyles.set(p,{color:"#92e9ff",heavy:p!==guard,dir:1});
    }
    const penalty=wrong?(isMain("ss")?.7:1)*(isMain('ss')&&talentOn('self',1,p)?.95:1)*(abOn("yudi-1")?.7:1)*(abOn("sitian-1")?.75:1):1;
    const defend=p===main&&stats.defendRound===round?.5:1;
    const before=p.hp;
    if(!caster){pixelHit(f,p,special?1:f.mini?1:1.25,special);impact(f,p,p!==guard)} /* 師徒身形小，魔王普攻放大一些才看得清楚；冰封通天河有專屬演出 */
    hurt(p,Math.round(base*scale*penalty*defend*(p.taunt?.7:1)*rnd(.85,1.15)));
    if(protectedMate&&p===interceptor&&p.hp<before){
      rememberExchange(3,[[protectedMate.s,protectedMate.id==="wk"?"這回倒是你救了俺。":"剛才那一下，多虧二師兄替我擋著。"],["八戒","記得請俺吃齋飯！"]]);
    }
    if(p===main&&guard===main&&isMain('bj')&&talentOn('self',2)&&targets.some(x=>x&&x!==main&&x.hp>0)&&p.hp>0&&p.hp<before&&(stats.tlBjHeal||0)<2){
      const h=Math.min(p.max-p.hp,Math.round(p.max*.03));if(h>0){p.hp+=h;stats.tlBjHeal=(stats.tlBjHeal||0)+1;floatNum(p,'+'+h,'heal');bubble(p,'護隊回氣！');update()}
    }
  }
  await swingOut(f);
  if(brace){brace.classList.remove("posing","spc-bracing");setFrame(guard,"idle")}
  if(guard&&hits.includes(guard)&&guard.hp>0&&guard.counter)await counterHit(guard,f);
  if(!foeAction||wrong||!f.boss||f.chief||f.hp<=0||f.broken>0||f.sh<=0)return;
  if(!hits.includes(main)||mainHpBefore<main.max*.25||main.hp<=0||main.hp>=main.max*.25||(stats.revives||0)!==revivesBefore)return;
  const dragon=allies.find(c=>c.id==="bl"&&c.hp>0&&!c.reaction&&!allyBlocked(c));
  if(!dragon)return;
  dragon.reaction="pending";
  bubble(dragon,"掙韁救主！");
  sayOne("白龍馬：再等下去，師父就危險了！看我的！",1900,"白龍馬：師父有危險！看我的！");
  await swingIn(dragon,f);
  impact(dragon,f,true);
  bubble(f,"妖氣盾 −1");
  await swingOut(dragon);
  await openingShield(f);
  if(CH[main.id])rememberExchange(2,[[main.s,"剛才那一下，你趕得真及時。"],["龍馬","我還跑得動，哪能丟下你們。"]]);
  update();
  await sleep(600);
};
const foeHit=async(f,p,mult=1,opts={})=>enemyAttack(f,[p],f.atk*mult,{foeAction:!opts.wrong,...opts});
const foeTurn=async f=>{
  if(f.hp<=0)return;
  if(f.broken>0){f.broken--;bubble(f,"暈眩中…");if(f.broken===0){f.sh=f.shMax;await sleep(500);bubble(f,"妖氣盾恢復！")}update();await sleep(800);return}
  if(f.miss){f.miss=0;if(f.charging){f.charging=false;f.waited=false}update();
    if(f.missMsg==="被霧遮住，打偏了！"){
      const leopard=party.find(p=>p.mid==="baozi");
      if(leopard){monsterFeatCue(leopard,"・攻擊打偏");monsterFeatArt(leopard,f)}
    }
    bubble(f,f.missMsg||"被諦聽識破，打偏了！");f.missMsg="";await sleep(800);return}
  if(f.dazed){f.dazed=f.dazed>1?f.dazed-1:false;bubble(f,f.dazeMsg||"六神無主…");f.dazeMsg="";await sleep(800);return}
  f.turns=(f.turns||0)+1;
  const alive=party.filter(p=>p.hp>0);if(!alive.length)return;
  if(f.shinyK==="huangpao"&&f.turns%4===0){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];banner("變虎術！",true,1300);kaoSeal(x,3,"被變成老虎了！");sayOne(`黃袍怪把${x.s}變成一隻老虎，2 回合不能行動！`,1800,`${x.s}被變成老虎！`);await sleep(900)}}
  if(f.shinyK==="qingshi"&&f.turns%4===2&&!party.some(p=>p.well)){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];x.well=1;banner("推落御井！",true,1300);x.kaoTo=round+999;bubble(x,"掉進井裡了！");sayOne(`獅子精把${x.s}推下御井！答對一題才能救上來。`,2000,`${x.s}掉進井裡！答對才救得上來`);update();await sleep(900)}}
  if(f.shinyK==="xiezi"&&f.turns%3===0){const t=alive.filter(p=>!p.poison),x=t.length?t[Math.floor(Math.random()*t.length)]:null;if(x){banner("倒馬毒樁！",true,1300);await foeHit(f,x,.8);if(x.hp>0){x.poison=1;bubble(x,"中毒了！");sayOne(`蠍子精扎了${x.s}一下，中毒了！答對一題才能解毒。`,1800,`${x.s}中毒！答對才解毒`)}update();await sleep(700);return}}
  if(f.shinyK==="huangmei"&&f.turns%4===2&&!party.some(p=>p.nao)){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];x.nao=2;x.kaoTo=round+999;banner("金鐃罩頂！",true,1300);bubble(x,"被金鐃罩住了！");sayOne(`黃眉用金鐃罩住了${x.s}！連答對兩題才敲得開。`,2000,`${x.s}被金鐃罩住！連對兩題救`);update();await sleep(900)}}
  if(f.shinyK==="saitaisui"&&f.turns%3===0){const k=(f.turns/3)%3;if(k===1){banner("紫金鈴・火！",true,1300);await enemyAttack(f,alive,f.atk*.6,{all:true,foeAction:true});await sleep(600);return}
    if(k===2){banner("紫金鈴・煙！",true,1300);foes.forEach(x=>x.weak.forEach(w=>w[1]=0));sayOne("紫金鈴放出濃煙，看穿的弱點全被遮住了！",1800,"濃煙遮住了弱點！");await sleep(900)}
    else{banner("紫金鈴・沙！",true,1300);f.sandRound=round+1;sayOne("紫金鈴揚起黃沙，下回合我方攻擊容易打偏！",1800,"黃沙迷眼！下回合易打偏");await sleep(900)}}
  if(f.shinyK==="yutu"&&f.turns%4===0&&f.hp<f.max){const h=Math.round(f.max*.1);f.hp=Math.min(f.max,f.hp+h);banner("搗藥回春！",true,1300);floatNum(f,"+"+h,"heal");sayOne(`玉兔搗了一臼仙藥，回復 ${h} 點血！`,1600,"玉兔搗藥回血！");update();await sleep(900);return}
  if(f.shinyK==="xiniu"&&f.turns%2===0&&energy>0){energy--;bubble(f,"偷走 1 點能量！");update();await sleep(600)}
  if(f.shinyK==="laoshu"&&f.turns%3===0){f.burrowRound=round+1;banner("繡鞋替身遁地！",true,1300);sayOne("地湧夫人留下繡花鞋遁入地底，下回合打不到她！",1800,"遁地了！下回合打不到");await sleep(900)}
  if(f.shinyK==="baozi"&&f.turns%3===0){f.halfRound=round+1;banner("分瓣梅花計！",true,1300);sayOne("南山大王派出假身，下回合受到的傷害減半！",1800,"假身分攤！下回合傷害減半");await sleep(900)}
  if(f.shinyK==="baixiang"&&f.turns%3===0){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];banner("象鼻捲人！",true,1300);await foeHit(f,x,.6);if(x.hp>0){kaoSeal(x,2,"被象鼻捲住了！");sayOne(`白象用鼻子捲住${x.s}，下回合不能行動！`,1800,`${x.s}被象鼻捲住！`)}await sleep(700);return}}
  if(f.shinyK==="jiuling"&&f.turns%3===0){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];banner("九頭銜人！",true,1300);kaoSeal(x,3,"被叼走了！");sayOne(`九靈元聖一口叼走${x.s}，2 回合後才放回來！`,1800,`${x.s}被叼走！`);await sleep(900)}}
  if(f.shinyK==="dapeng"&&f.turns%4===2&&!party.some(p=>p.bottle)){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];x.bottle=1;kaoSeal(x,3,"被裝進瓶裡了！");banner("陰陽二氣瓶！",true,1300);sayOne(`大鵬把${x.s}裝進陰陽二氣瓶！答對一題就能逃出來。`,2000,`${x.s}被裝進瓶裡！答對才出得來`);await sleep(900)}}
  if(f.shinyK==="liuzei"&&f.turns%3===0){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];banner("六根作亂！",true,1300);kaoSeal(x,2,"心亂了，動不了！");sayOne(`六賊亂了${x.s}的心，下回合不能行動！`,1800,`${x.s}被亂心！`);await sleep(900)}}
  const boss=bossOf();
  if(f.chief){ /* 中頭目：晚出手、補盾（各一次性規則） */
    f.acted=(f.acted||0)+1;
    if(f.late&&f.acted<=f.late){bubble(f,"在一旁觀望…");await sleep(700);return}
    const mb=foes.find(x=>x.boss&&!x.partner&&x.hp>0);
    if(f.reshield&&mb&&!f.reshieldDone&&mb.hp<=mb.max*.5&&mb.broken===0&&mb.sh<mb.shMax){f.reshieldDone=1;mb.sh++;bubble(f,f.reshield);bubble(mb,"妖氣盾 +1");sayOne(`${f.n}替${mb.n}補了 1 格妖氣盾！`,1600,`${f.s}補盾！`);update();await sleep(900);return}
  }
  if(f.ai==="shield"&&boss&&boss.hp>0&&boss.broken===0&&boss.sh<boss.shMax){
    if(abOn("lijing-1")&&Math.random()<.5){bubble(f,"補盾失敗！");await sleep(800);return}
    boss.sh++;bubble(f,"補盾！");bubble(boss,"妖氣盾 +1");update();await sleep(900);return;
  }
  if(f.ai==="heal"&&boss&&boss.hp>0&&boss.hp<boss.max*.7&&(f.heals||0)<3){
    f.heals=(f.heals||0)+1;const h=Math.round(boss.max*.08);boss.hp=Math.min(boss.max,boss.hp+h);bubble(f,"補血！");floatNum(boss,"+"+h,"heal");update();await sleep(900);return;
  }
  if(f.ai==="raid"&&main.hp>0&&Math.random()<.6){ /* 狼兵 6 成機會突擊主角、打斷蓄力，其餘時間亂打 */
    await foeHit(f,main);
    if(energy>0&&main.hp>0){energy--;bubble(main,"蓄力被打斷！");update()}
    await sleep(300);return;
  }
  if(f.boss&&f.charging&&abOn("lingji-0")&&!f.waited){f.waited=true;bubble(f,"大招延後一回合");sayOne(`靈吉菩薩的「定風」：${f.n}的${f.sp.name}慢了一回合才放得出來。`,1800,`定風：${f.sp.name}延後一回合`); /* 2026-11-28 改：原本像魔王自己在說話 */await foeHit(f,alive[Math.floor(Math.random()*alive.length)]);await sleep(350);return}
  if(f.boss&&f.charging&&abOn("dizang-2")&&Math.random()<.3){f.charging=false;f.waited=false;update();banner("諦聽示警！");sayOne(`諦聽提前示警，全隊躲開了${f.n}的${f.sp.name}！`,1800,`諦聽示警，躲開了${f.sp.name}！`);await sleep(700);return}
  if(f.boss&&f.charging&&hasMon("dujiao")&&!stats.zhuo){stats.zhuo=1;f.charging=false;f.waited=false;showMonsterFeat("dujiao",[f],"・大招落空");update();banner("金剛琢！");sayOne(`金剛琢套住了${f.n}的${f.sp.name}，大招落空了！`,1800,`金剛琢套住了${f.sp.name}！`);await sleep(800);return}
  if(f.boss&&f.charging){
    f.charging=false;f.waited=false;update();
    const sp=f.sp;banner(sp.name+"！");sayOne(`${f.n}：${sp.line}`,1800,sp.line);
    if(sp.kind==="all"){
      await enemyAttack(f,alive,sp.dmg,{special:true,all:true,foeAction:true});await sleep(700);return;
    }
    if(sp.kind==="web"){const t=allies.filter(c=>c.hp>0&&!(c.kaoTo>=round+1));if(t.length){const x=t[Math.floor(Math.random()*t.length)];await foeHit(f,x,1,{special:true});x.kaoTo=round+1;bubble(x,"被蛛網纏住了！");update();await sleep(400);return}}
    if(sp.low){const x=alive.reduce((a,b)=>b.hp/b.max<a.hp/a.max?b:a);await foeHit(f,x,sp.mult||1.5,{special:true});await sleep(400);return}
    if(sp.kind==="morale"){if(abOn("lingji-2"))bubble(main,"風不能侵！");else{const before=morale;setMorale(-2);if(morale<before)bubble(f,"士氣 −"+(before-morale))}}
    await foeHit(f,alive[Math.floor(Math.random()*alive.length)],sp.mult||1.5,{special:true});await sleep(400);return;
  }
  await foeHit(f,alive[Math.floor(Math.random()*alive.length)]);await sleep(350);
  if(f.shinyK==="jiutou"&&f.hp>0&&f.broken===0){const a2=party.filter(p=>p.hp>0);if(a2.length){bubble(f,"另一顆頭咬過來！");await foeHit(f,a2[Math.floor(Math.random()*a2.length)],.5);await sleep(300)}}
  /* 每 3 回合前先預告：下回合放大招；這段時間打破妖氣盾或用定身符就能打斷 */
  if(f.boss&&f.hp>0&&f.broken===0&&!f.noCharge&&f.turns%3===2){f.charging=true;update();banner(`下回合：${f.sp.name}！`);sayOne(`${f.n}正在蓄力！打破牠的妖氣盾，或用定身符，就能打斷大招。`,2400,`${f.n}蓄力中！破盾或定身符能打斷`);await sleep(900);await coach("charge")}
};

/* ---------- 新手教學：依情境出現，每則只提醒一次 ---------- */
save.tut=save.tut||{};
const TUT={
 journeyHeart:{g:"feat",t:"心魔降臨",d:"每訂正 5 道不同的錯題，就能解鎖一套暗黑造型，最多 4 套。以前訂正過的也算。點已解鎖的角色就能穿戴或換回原貌。"},
 journeyTrip:{g:"feat",t:"妖怪遠征隊",d:"挑一個地點，派 3 隻沒上陣的主線妖怪出發。主線一般戰、訂正和遠征練習答對都能前進。答對 3～6 題後回來領寶物和妖丹，隊員才會歸隊。同一種寶物集滿 3 份，可以在「寶物兌換」換 1 件戰鬥道具。"},
 jie:{g:"feat",t:"再劫難度",d:"通過第八卷試煉後，每一關都能選一重、二重、三重。敵人的血量和攻擊更高，要花妖丹入場，輸了不退。打贏不同關卡，可以拿到大廳名字旁的稱號。"},
 feats:{g:"feat",t:"成就與羈絆",d:"隱藏成就達成後才會揭曉，每個送 1 支取經籤。妖怪羈絆要讓特定的角色同隊出戰，開場會有專屬對話和小加成；照線索找找看。"},
 festFoe:{g:"feat",t:"節慶活動",d:"最多答 5 題。穩紮穩打答易題，全力一擊答難題。每隻節慶妖怪規則不同，出戰前先看畫面上的說明。活動只有 7 天，每天第一次打贏送 1 支取經籤。"},
 festLamp:{g:"feat",t:"元宵活動・猜燈謎",d:"每天 3 道燈謎，點燈籠作答，猜錯可以再猜。3 道都猜中送 1 支取經籤，隔天換新燈謎。"},
 journeyShadow:{g:"feat",t:"影子挑戰",d:"和同班同學的隊伍 4 對 4 切磋，對手由電腦操作，不用同時在線。主角答題出手，隊友接著自動出手；點對方的人可以換目標。雙方都會帶上目前的神佛加持、神兵、天賦和星等加成，名單上會寫戰力比你強還是弱，按「戰力怎麼算」可以看算式。每天前 3 場有妖丹。"},
 journeyPeer:{g:"feat",t:"同班偶遇",d:"主線一般戰獲勝後，有 20% 機會遇到同班同學的隊伍。點一位隊員，下一場普通主線開場會助陣一次，也能揮手道別。助陣需要連線，不用同時在線。"},
 lobby:{g:"feat",t:"從大廳出發",d:"「出發」會帶你去下一關，「取經路」可以回頭挑戰，「編隊」換主角和隊友。答對就能存玄鐵，第一卷試煉通過後去「兜率宮」鍛造，主線通關後挑戰「大雷音寺」。「怎麼玩？」的「新手教學」分頁可以隨時重看。"},
 start:{t:"歡迎來到戰鬥！",d:"右邊是你的隊伍，你操作的是有★的主角；左邊是魔王、中頭目和小妖。中頭目會幫魔王出招，但不能收服；小妖各有本事：盾兵會替魔王補盾、醫妖會補血。輪到你時，畫面中間會出現指令選單。"},
 /* 2026-12-06 補：第一關考驗小牌 */
 kao:{t:"這一關的考驗",d:"每一關都有一條照原著設計的「考驗」，寫在戰場上的「考驗」小牌（滑鼠移上去或長按看說明）。這關是跌進雙叉嶺陷坑：開戰時全隊先損 10% 血。"},
 turn1:{t:"第一步：出招",d:"先按閃光的主角招式（悟空是「如意金箍棒」）試試看：答對一題中題，就打頭上有 ▼ 的那隻妖怪。想換目標，就點那隻妖怪。",sel:'[data-cmd="skill"]'},
 turn2:{t:"第二步：揭露弱點",d:"點魔王或中頭目當目標，再按「揭露弱點」答一題中題，就能看穿牠怕的屬性；之後打中弱點，傷害更高。小妖沒有弱點可揭露。",sel:'[data-cmd="rev"]'}, /* 2026-12-09 拿掉攻擊後第一步已教招式，第二步改教揭露弱點 */
 boost:{later:true,t:"蓄力",d:"先點選單下方的蓄力圓點，再選指令。招式每蓄一格多打一擊，蓄滿 3 格會提高題目難度。揭露弱點蓄力可看穿全部弱點並追擊。蓄力會用掉能量。",sel:'.boostrow'},
 wrong:{later:true,t:"答錯了也沒關係",d:"答錯通常會遭妖怪反擊，隊友可能無法行動。角色招式答錯仍打一擊，攻擊倍率為 0.3。答錯的題目可以到「錯題本」重練。"},
 brk:{later:true,t:"破防！",d:"妖氣盾歸零後，妖怪通常會暈眩 2 回合，受到雙倍傷害。裝備托塔李天王的「天兵壓陣」可延長至 3 回合。"},
 charge:{later:true,t:"魔王在蓄力大招",d:"下回合魔王會放大招！這回合打破牠的妖氣盾、答對白龍馬的絕技題，或使用定身符，都能打斷蓄力。"},
 full:{later:true,t:"能量滿了：絕技",d:"能量累積到 3 格就能選主角的絕技。發動要答對難題，答錯也會耗掉全部能量。四位主角的絕技各有不同用途。",sel:'[data-cmd="spc"]'},
 gourd:{later:true,t:"收服魔王",d:"可收服的魔王剩 20% 血量或更低時，點牠當目標再按「收服」。答對易題就有機會收服，之後可在「編隊」讓牠上場。",sel:'[data-cmd="gourd"]'},
 map:{t:"打完第一關了！",d:"回到大廳後，可以看「妖怪圖鑑」、練習「錯題本」，也可以用打怪得到的妖丹去「煉丹爐」購買道具。"},
 defend:{later:true,t:"防禦蓄氣",d:"答對易題，本回合主角受到的攻擊傷害減半並回 1 格能量，隊友照常行動。答錯或超時會遭反擊。鎮妖塔只出難題的樓層優先出難題，範圍內沒有難題時會借題。"},
 tactics:{later:true,t:"切換戰術",d:"在「道具・戰術」可調整隊伍打法，每個按鈕都寫了效果。「集火」是一開始的打法，隊友都跟著主角打；換成其他戰術，隊友會自己挑目標。切換不用答題，也不花回合，選好後下一場也會沿用。"},
 duo:{later:true,t:"師徒合體技",d:"主角與搭檔一起上陣、搭檔能行動時，集滿 3 格能量就可從「絕技」選雙人合體技。答對難題才發動，每場成功施放一次，搭檔會用掉自己這回合的行動。"},
 "spc-wk":{later:true,t:"悟空・七十二變",d:"分身同時打擊所有存活敵人，並削掉有盾敵人的一格妖氣盾。適合敵人還很多的時候用。"},
 "spc-bj":{later:true,t:"八戒・鐵壁招架",d:"接下來 2 回合由八戒擋下妖怪攻擊，傷害剩 4 成，挨打後會揮耙反擊。適合保護血量低的隊友。"},
 "spc-ss":{later:true,t:"沙僧・捲簾護體",d:"讓存活隊員各回復最多 40% 最大血量，並在護體期間減輕隊伍受到的傷害。"},
 "spc-bl":{later:true,t:"龍馬・龍馬精神",d:"白龍和巨浪掃過敵陣，攻擊所有存活敵人，還能打斷正在蓄力的魔王。看到蓄力警告時可以用。"},
 stars:{g:"feat",t:"三星與首次獎勵",d:"結算會列出本場評星明細。打贏得一星，答對率達 80%、全隊沒有人復活，各再加一星。主線或卷末試煉首次三星送 10 顆妖丹，指定關卡還會解鎖取經手記。之後在地圖點關卡，就能看到還差哪一項。"},
 journal:{g:"feat",t:"取經手記",d:"指定關卡拿到三星後，可從結算或「取經路 → 取經手記」讀《西遊記》原文和白話導讀。未解鎖的篇目會標「三星後解鎖」。"},
 image:{g:"feat",t:"圖片題怎麼看",d:"點題目圖片可放大，再點一下就回到選項。放大時仍會倒數，畫面上也看得到剩餘秒數。"},
 ai:{g:"feat",t:"AI 小老師",d:"有提供 AI 小老師的題目，答錯後可以請它換個方式解釋。等待時可先看原解析，也可按「已理解」繼續。AI 說明僅供參考，以教材與老師的說明為準。"},
 mates:{g:"feat",t:"師徒隊友的接續反應",d:"師徒擔任隊友時，遇到特定情況會有自己的反應。悟空可能先失手，八戒可能偷懶，沙僧可能引敵落空，龍馬可能掙韁相救。後續反應與條件可看「怎麼玩？」的角色篇。"},
 teacher:{g:"feat",staff:true,t:"老師專區",d:"先選班級，再用「全班進度」查看遊玩情形，或切到「答題統計」「班級題庫」「學生帳號」。共同討伐要回大廳開啟。"},
 teachStats:{g:"feat",staff:true,t:"答題統計",d:"選擇班級後，查看作答數、答對率與常錯題。換班前先確認上方班級，避免把不同班的結果混在一起。"},
 teachBank:{g:"feat",staff:true,t:"發布班級題庫",d:"選擇上傳給目前班級或全部班級，再選 Excel。系統會先檢查檔案，請核對發布對象、題數及圖片，確認後再發布。"},
 teachAccounts:{g:"feat",staff:true,t:"學生帳號",d:"可建立、重設或刪除學生帳號。建立後先保存臨時密碼，學生第一次登入時須改密碼。取經與題靈冒險共用帳號。"},
 /* 神佛加持教學（2026-11-27）：any＝不限第一關 */
 sfteam:{any:1,t:"神佛來助陣了！",d:"觀音菩薩一開始就會幫忙，打贏卷末試煉還有更多神佛加入。在下面的「神佛加持」點一位神佛，祂就會加持主角：有數值加成，戰鬥中多一個「法術」指令。不想加持就選「不加持」。"},
 sfspell:{any:1,t:"神佛的法術",d:"選單多了一個法術（就是加持神佛的招式）。要答一題中題，答對就發動；用完要等 3 回合才能再用。",sel:'[data-cmd="sf"]'},
 sfult:{any:1,t:"全隊合擊",d:"士氣滿 10、能量滿 3 格時可合擊，答錯仍有一半威力。合擊用掉全部能量，士氣通常回到 5；太白或太乙加持時回到 8，定風丹生效時保留士氣。",sel:'[data-cmd="ult"]'},
 sfpu:{any:1,t:"神佛譜怎麼看",d:"道行按實際題目難度計算，答對中題 +1、難題 +2（打贏才算數）。道行到 10、30、60 會學會能力；在「靈台方寸」勾起來才有效，換神佛也能帶。每拿到一張通關之證，慧根 +2。"},
 /* 畫面與功能說明（2026-12-06 使用者要補齊）：g:"feat"＝第一次打開那個畫面時出現，不限第一關，有自己的「跳過」 */
 relicForge:{g:"feat",t:"兜率宮・鍛造第一把神兵",d:"通過第一卷試煉後，在大廳點「兜率宮」。選好主角，花 2 玄鐵點「鍛至靈品」，攻擊就會增加 4 點。主線答對得 1 玄鐵，難題得 2。訂正錯題得靈火，主線獲勝再得靈火和五彩神石各 1。"},
 relicPaths:{g:"feat",t:"編隊・選擇神兵流派",d:"每位主角會自動裝備自己的神兵。鍛至仙品後，選一條流派再按「預覽」看招式。換流派免費，也能從「編隊」點主角格的「神兵」來換。"},
 relicPower:{g:"feat",t:"神兵・符文與覺醒",d:"連對 5 題得符文。鍛至神品後按「鑲嵌符文」，所有神品以上的神兵共用你的選擇。鍛至混沌後，連對 10 題或累積答對 12 題就會自動覺醒。"},
 relicChoice:{g:"feat",t:"神兵造化・三選一",d:"連對 3 題！點一張卡，加成只給主角，效果會保留到這場戰鬥結束。答錯只會中斷連對，已選的卡仍然有效。"},
 relicGold:{g:"feat",t:"金色造化・合技",d:"連對 7 題！選一張獲得雙倍效果或額外護盾。看到「合技」時，選它就能和手上的卡一起發動特殊效果。"},
 relicTemple:{g:"feat",t:"大雷音寺・無盡試煉",d:"通過第 32 關「天竺國」後，從大廳進入大雷音寺。每層過關會暫存，保留造化和連對，主角回復 10% 生命。第 5 層可拿限定外觀，每 10 層迎戰雙魔王。戰敗、中途返回大廳或週一換週，就從第 1 層重來。"},
 relicRank:{g:"feat",t:"班級風雲榜・共修寶箱",d:"登入學校帳號，點「班級風雲榜」查看同班成績。本週試煉答滿 10 題可比正確率。全班本週合計答對 1,000 題，每位同學都能到榜單領取 3 顆五彩神石。"},
 party:{g:"feat",t:"編隊怎麼用",d:"上面一排是出戰位置：先點一格（主角、隊友或神佛加持），再從下方名單挑人放進去。主角是你操作的人；收服的妖怪也能當隊友。點角色可以看詳細資料。選主角格，再按「神兵」就能鍛造或換流派。"},
 talent:{g:"feat",t:"主角天賦",d:"第一關首次通關得 1 點，每卷試煉首次通關再得 1 點，最多 9 點。戰技、護持、本命各 3 層，依序花 1／2／3 點；每位主角各自記住，可以免費重置，只有當場主角生效。"},
 fusion:{g:"feat",t:"乾坤煉妖爐",d:"先按「查配方」，照提示選兩隻已收服的魔王。按「開始煉妖」，答對指定題數就能加入隊伍，原本的魔王都會保留。每隊限帶 1 隻融合妖怪。反叛率看較低的星級，含覺醒星。素材升星後自動更新，不必重煉。"},
 gacha:{g:"feat",t:"籤筒抽收集卡",d:"每天免費抽一支（台北時間 0:00 更新），錯題本一輪全對、鎮妖塔守關層、今日一難集章也會送籤。抽到已收服妖怪的魔王卡會讓牠覺醒；重複的卡換成香火，可以換沒收集到的卡。詳細機率看「機率與規則」。"},
 tower:{g:"feat",t:"鎮妖塔",d:"共 20 層，由下往上一層一層闖，每層有自己的規則（看「本層規則」）。第一次通過有妖丹，第 5、10、15、20 層還送籤。每月 1 日（台北時間）重置，敵人和規則會換一組；在「本月排行」可以和同學比。"},
 daily:{g:"feat",t:"今日一難",d:`每天一隻妖怪、一條規則，最多 5 題。穩紮穩打答易題，全力一擊答難題、傷害較高。打完蓋「到」章得 ${DY_GAIN.done} 妖丹，打倒妖怪蓋「勝」章再加 ${DY_GAIN.win} 妖丹。沒打倒當天可以再挑戰，漏一天也不會歸零。`},
 lab:{g:"feat",t:"煉丹爐",d:"打倒小妖（含召回）得 1 顆妖丹、魔王 3 顆，錯題本答對也有。用妖丹買道具，每種最多帶 10 件。從「道具・戰術」使用，每回合 1 件，裝備八卦爐可用 2 件。"},
 book:{g:"feat",t:"錯題本",d:"答錯的題目會收進這裡。按「開始練習」一次最多練 10 題，答對就畫掉並得 2 顆妖丹；一輪全部答對再加 3 顆，每天第一次還送一支籤。"},
 dex:{g:"feat",t:"妖怪圖鑑",d:"這裡列出 32 位關卡魔王。收服後會顯示牠當隊友時的被動本事，也可以按「重看收服對話」再看一次。還是「？？？」的，就是還沒收服的魔王。"},
 items:{g:"feat",t:"使用道具",d:"輪到你時按「道具・戰術」即可使用。每回合 1 件，裝備八卦爐可用 2 件，整場不限件數。使用道具不用答題，也不花回合，用完還能接著出招。",sel:'[data-cmd="more"]'},
 shiny:{g:"feat",t:"異色魔王",d:`重打已通關的一般關卡，有 ${shinyPercent} 機率遇到：配色不同，多一招原著法寶招。打倒多 3 顆妖丹；收服過一般版也能再收服異色版，選角時可切換原色與異色。`},
 monmate:{g:"feat",t:"妖怪隊友：窩裡反",d:"隊上有 1、2、3 隻妖怪時，每隻的基礎反叛率分別是 15%、30%、45%。熟練度升星、覺醒和神佛加持都能降低反叛率。熟練度 3 星且已覺醒的妖怪，反叛率固定為 0%。融合妖怪按兩位素材較低星計算，含覺醒星。"}};
let pulseSel="";
const coach=k=>new Promise(res=>{
  if(!TUT[k]||save.tut[k])return res();
  const g=TUT[k].g||(TUT[k].any?"sf":""),sk=g?g+"skip":"skip"; /* 三類各自跳過：戰鬥教學 skip、神佛 sfskip、畫面說明 featskip */
  if(save.tut[sk]||!g&&!TUT[k].later&&(!stage||stage.id!==1))return res();
  const previous=document.activeElement;
  save.tut[k]=1;persist();
  $("co-t").textContent=TUT[k].t;$("co-d").textContent=TUT[k].d;$("co-skip").textContent=g==="feat"?"跳過畫面說明":g?"跳過神佛教學":"跳過戰鬥教學";
  $("coach").classList.add("on");$("co-ok").focus();
  const done=()=>{$("coach").classList.remove("on");if(inBattle&&TUT[k].sel){pulseSel=TUT[k].sel;drawMenu()}previous?.focus({preventScroll:true});res()};
  $("co-ok").onclick=done;$("co-skip").onclick=()=>{save.tut[sk]=1;persist();done()};
});
/* 輪到玩家前，依情況出教學 */
const tutorTurn=async()=>{
  if(sfNow&&round===1)await coach("sfspell");
  if(sfNow&&morale>=10&&energy>=3)await coach("sfult");
  if(party.some(p=>p.kind==="mon"))await coach("monmate");
  if(round>1&&pillLeft()>0&&Object.values(save.items).some(n=>n>0)&&!twR("noItem")&&!(kao("noItem")&&round<=kao("noItem"))&&!(stage&&stage.id===1&&!save.tut.skip&&!save.tut.map))await coach("items"); /* 第一關戰鬥教學還沒走完時先不提，免得和「招式」教學搶高亮 */
  if(stage?.id===1&&round===1){await coach("start");if(kaoOf(stage))await coach("kao");await coach("turn1");return}
  if(stage?.id===1&&round===2){await coach("turn2");return}
  if(allies.some(p=>p.hp>0&&CH[p.id]))await coach("mates");
  if(foes.some(gourdReady)&&!save.tut.gourd){await coach("gourd");return}
  if(energy>=3&&!save.tut.full){await coach("full");return}
  if(energy>=2)await coach("boost");
};

/* 一行字幕（2026-11-29 使用者：開戰的被動說明不要變兩行）：不換行，太長就縮小字 */
/* short：手機太窄時改用的精簡句（字縮到 13px 還放不下就換） */
const sayOne=(line,ms=2200,short="")=>{sayRaw(line,"",ms);fitSub(short)};
const fitSub=(short="")=>{const s=$("sub"),l=$("sub-line");s.classList.add("one");
  const st=$("stage"),room=(st?st.clientWidth:innerWidth)*.94; /* 一行最多占戰場寬的 94% */
  const fit=min=>{l.style.fontSize="";let fs=parseFloat(getComputedStyle(l).fontSize);while(l.getBoundingClientRect().width>room&&fs>min){fs-=.5;l.style.fontSize=fs+"px"}return l.getBoundingClientRect().width<=room};
  if(!fit(13)&&short){l.textContent=short;fit(10)}else fit(10)};
/* ---------- 戰鬥流程 ---------- */
const callMini=async()=>{
  if(!stage||stage.trial)return;
  const b=foes.find(f=>f.boss&&!f.partner&&!f.chief&&f.hp>0);
  if(!b||foes.some(f=>f.mini&&f.hp>0)){stats.noMini=0;return}
  stats.noMini=(stats.noMini||0)+1;if(stats.noMini<(kao("call")||2))return;
  const dead=foes.filter(f=>f.mini);if(!dead.length)return;
  stats.noMini=0;const x=dead[Math.floor(Math.random()*dead.length)];
  cur=b.id;update();bubble(b,"小的們，給我上！");await sleep(700);
  Object.assign(x,{hp:x.max,sh:x.shMax,broken:0,dazed:false,dazeMsg:"",dead:false,charging:false,miss:0,heals:0,turns:0,called:true});
  const el=elOf(x);el.classList.remove("down");sparks(el,"#b070ff",10,60);update();
  banner(`${b.n}叫來了${x.n}！`,true,1300);say(`場上沒有小妖了，${b.n}又叫來一隻${x.n}！`,"",1800);await sleep(1300)};
const over=()=>{if(foes.every(f=>f.hp<=0))return "win";if(main.hp<=0||party.every(p=>p.hp<=0))return "lose";return ""};
const loop=async()=>{
  for(;;){
    if(round>1)energy=Math.min(3,energy+1);
    {const fz=foes[0];if(fz&&fz.shinyK==="linggan"&&round<=3&&fz.hp>0){banner("冰封河面！魔王搶先出手",true,1300);fz.iceRound=round;cur=fz.id;update();await sleep(550);await foeTurn(fz);await showQueuedMonsterFeatSpotlights();const r0=over();if(r0)return endBattle(r0)}}
    cur=main.id;update();await tutorTurn();
    if(await playerTurn()==="leave"){
      relic?.quit();
      resolveTurn=null;
      cur="";cmdOn=false;inBattle=false;
      update();
      openLobby();
      return;
    }
    await kaoRise();await showQueuedMonsterFeatSpotlights();let r=over();if(r)return endBattle(r);
    const skip=skipAllies,duoAlly=stats.duoAlly;skipAllies=false;stats.duoAlly="";
    if(skip&&allies.some(c=>c.hp>0)){banner("隊友亂了陣腳！",true,1200);say("剛才答錯，隊友這回合無法行動。","",1600);await sleep(1300)}
    else for(const c of allies){if(c.hp<=0||c.id===duoAlly)continue;if(allyBlocked(c)){bubble(c,round<=(kao("lone")||0)?"師徒分散，趕不過來！":"動彈不得！");await sleep(450);continue}cur=c.id;update();await sleep(550);await allyTurn(c);await kaoRise();await showQueuedMonsterFeatSpotlights();r=over();if(r)return endBattle(r)}
    for(const f of foes){if(f.hp<=0||f.iceRound===round||f.relicIce>=round)continue;cur=f.id;update();await sleep(550);await foeTurn(f);relic?.reflect(f);await showQueuedMonsterFeatSpotlights();r=over();if(r)return endBattle(r)}
    if(hasMon("jiuling")&&Math.random()<.2){const x=foes.find(f=>f.mini&&f.hp>0);if(x){showMonsterFeat("jiuling",[x]);await bagFoe(x,"被九頭獅子叼走了！")}}
    if(hasMon("yutu")&&main.hp>0&&main.hp<main.max){const h=Math.min(main.max-main.hp,Math.round(main.max*.04));main.hp+=h;if(h>0){showMonsterFeat("yutu",[main]);floatNum(main,"+"+h,"heal")}}
    if(abOn("taiyin-0"))healPct(.02);
    party.filter(p=>p.bottle).forEach(p=>{if(p.hp>1){const d=Math.max(1,Math.round(p.max*.08));p.hp=Math.max(1,p.hp-d);floatNum(p,d)}if(!(p.kaoTo>round))p.bottle=0}); /* 赤羽大鵬：瓶中每回合扣血，時間到放出 */
    {const fz=foes[0];if(fz&&fz.shinyK==="bailu"&&fz.hp>0){let tot=0;party.filter(p=>p.hp>1).forEach(p=>{const d=Math.min(p.hp-1,Math.max(1,Math.round(p.max*.02)));p.hp-=d;tot+=d;floatNum(p,d)});if(tot&&fz.hp<fz.max){fz.hp=Math.min(fz.max,fz.hp+tot);floatNum(fz,"+"+tot,"heal")}}} /* 金鹿國丈：吸全隊血延壽 */
    party.filter(p=>p.poison&&p.hp>1).forEach(p=>{const d=Math.max(1,Math.round(p.max*.04));p.hp=Math.max(1,p.hp-d);floatNum(p,d)}); /* 紫毒蠍子精：中毒每回合扣血（不會毒死） */
    party.filter(p=>p.well&&p.hp>1).forEach(p=>{const d=Math.max(1,Math.round(p.max*.05));p.hp=Math.max(1,p.hp-d);floatNum(p,d)}); /* 金鬃獅子：井裡的隊友每回合扣血（不會因此倒下） */
    {const fz=foes[0];if(fz&&fz.shinyK==="tuolong"&&fz.hp>0&&fz.hp<fz.max){if(fz.earthRound===round)bubble(fz,"土石鎮住黑水，回不了血！");else{const h=Math.round(fz.max*.03);fz.hp=Math.min(fz.max,fz.hp+h);floatNum(fz,"+"+h,"heal")}}}
    if(hasMon("bai")){const healed=[];healPct(.02,p=>healed.push(p));showMonsterFeat("bai",healed)}
    if(hasMon("xiezi")){const b=foes.find(f=>f.boss&&f.hp>1);if(b){const d=Math.min(b.hp-1,Math.max(1,Math.round(b.max*.03)));b.hp-=d;showMonsterFeat("xiezi",[b]);floatNum(b,`−${d}`,"mon-feat-damage");update()}}
    await burnWithHonghai();
    if(abOn("guanyin-0"))healPct(.02);
    if(abOn("mile-0"))setMorale(1);
    if(round<=(stats.njTo||0)&&main.hp>0&&main.hp<main.max){const h=Math.round(main.max*.06);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
    if(abOn("weituo-1")&&main.hp>0&&main.hp<main.max){const h=Math.round(main.max*.03);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
    if(sfNow==="longwang")healPct(.03);
    if(abOn("longwang-0"))healPct(.02);
    relic?.endRound();await kaoEnd();await showQueuedMonsterFeatSpotlights();r=over();if(r)return endBattle(r);
    if(twR("regen"))liveBosses().forEach(b=>{if(b.hp<b.max){const h=Math.round(b.max*.05);b.hp=Math.min(b.max,b.hp+h);floatNum(b,"+"+h,"heal")}});
    await callMini();
    round++;
  }
};
const startBattle=async()=>{
  bgm(stage&&stage.trial?"trial":stage&&stage.tower&&twGuard(stage.floor)?"boss":"battle");
  party=[pickMain,...pickAllies].map((id,i)=>({...(i===0?talentUnitOf(id):unitOf(id)),hp:0,buff:1,taunt:false,pos:slots()[i]}));
  party.forEach(p=>p.hp=p.max);
  main=party[0];allies=party.slice(1);
  const b=BOSS[stage.boss];
  const nn=stage.nan[1],sm=stage.mult||1,ease=stage.trial||stage.tower?1:BAL.mainEase*(stage.ease||1),jie=jieNow(),H=bossHP(nn)*ease*(jie?jie.hp:1),A=bossAtk(nn)*ease*(jie?jie.atk:1);
  /* 攻擊倍率：一般關卡倍率 >1 乘 1.15、<1 乘 0.8；鎮妖塔改成隨倍率平滑變化（0.8～1.3），調難度時才不會跨過 1 就突然變難 */
  const aF=(lo=.8)=>stage.tower?clamp(.8+(sm-.6)*.75,.8,1.3):sm>1?1.15:sm<1?lo:1;
  const bf={id:"f-"+stage.boss,n:b.n,s:b.s,e:b.e,img:b.img,fr:b.fr,head:b.head,boss:true,...b.foe,max:Math.round(H*sm),atk:Math.round(A*aF()),sp:{...b.foe.sp,dmg:Math.round((b.foe.sp.dmg||0)*A)},pos:duo()?dpos()[0]:fpos()[0]};
  const mk=stage.mini;
  const dup=k=>mk.filter(x=>x===k).length>1,seen={};
  if(stage.trial){bf.max=Math.round(bf.max*TRIAL.hp);bf.atk=Math.round(bf.atk*TRIAL.atk)}
  const b2=stage.boss2&&BOSS[stage.boss2];
  /* 搭檔魔王（可以一位或兩位）；和主魔王錯開回合蓄力 */
  const pfs=b2?[]:pkeys().map((k,j)=>{const ch=!PARTNER[k],pb=ch?chiefOf(k):PARTNER[k],HP=ch?(pb.hp||CHIEF_HP):PARTNER_HP,AT=ch?CHIEF_ATK:PARTNER_ATK;return {id:"f-"+(ch?"c-":"")+k,...pb,boss:true,partner:true,max:Math.round(H*sm*HP),atk:Math.round(A*AT*aF()),sp:{...pb.sp,dmg:Math.round((pb.sp.dmg||0)*A*AT)},pos:(q=>pb.hs?{...q,h:Math.round(q.h*pb.hs)}:q)(ppos()[j])}});
  const bf2=b2?{id:"f-"+stage.boss2,n:b2.n,s:b2.s,e:b2.e,img:b2.img,fr:b2.fr,head:b2.head,boss:true,...b2.foe,max:Math.round(H*TRIAL.hp*sm),atk:Math.round(A*TRIAL.atk*aF(1)),sp:{...b2.foe.sp,dmg:Math.round((b2.foe.sp.dmg||0)*A*TRIAL.atk)},pos:pnum()?ppos()[0]:dpos()[1]}:null;
  if(stage.trial)bf.sp={...bf.sp,dmg:Math.round((bf.sp.dmg||0)*TRIAL.atk)};
  const ms=mk.map((k,i)=>{const n=seen[k]=(seen[k]||0)+1,suf=dup(k)?"甲乙丙"[n-1]:"";const r=BAL.mini[MINI[k].ai];return {...MINI[k],max:Math.round(H*r.hp),atk:Math.round(A*r.atk),n:MINI[k].n+suf,s:MINI[k].s+suf,id:"f-"+k+i,mini:true,pos:pnum()?ppos()[pnum()+i]:fpos()[i+1]}});
  foes=[bf,...(bf2?[bf2]:[]),...pfs,...ms].map((f,i)=>({...f,hp:f.max,sh:f.shMax,broken:0,dazed:false,turns:f.boss&&i>0?i:0,heals:0,weak:f.weak.map(w=>w.slice()),loreCount:0}));
  if(twR("sh5"))foes.filter(f=>f.boss).forEach(f=>{f.shMax=5;f.sh=5});
  if(twR("atk20"))foes.filter(f=>f.boss).forEach(f=>{f.atk=Math.round(f.atk*1.2);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*1.2)}});
  shinyNow=!stage.trial&&!stage.tower&&SHINY[stage.boss]&&save.cleared[stage.id]&&(window.__shinyForce||Math.random()<SHINY_P)?stage.boss:"";
  if(shinyNow){const f0=foes[0];f0.shinyK=shinyNow;
    if(shinyNow!=="niumo"){f0.img=shinyImg(shinyNow);f0.fr="s-"+shinyNow}else{const i=new Image();i.src=shinyImg("niumo");preFrames([{fr:"s-niumo"}])}
    if(shinyNow==="honghai")f0.weak=[["土",0]];
    if(shinyNow==="baigu")f0.fakeLeft=party.some(p=>p.id==="wk")?1:2}
  $("stage").classList.toggle("shiny-on",!!shinyNow);
  inBattle=true;sfNow=save.sf.eq&&sfOpen(save.sf.eq)&&!twR("noSF")&&!kao("noSF")?save.sf.eq:"";sfReady=1;sfGuardTo=0;sfGuardM=1;sfSoak=false;
  energy=1;boost=0;morale=5;tactic=savedTactic();skipAllies=false;reviveUsed=false;round=1;target=0;cur="";stats={asked:0,right:0,learned:new Set(),wrongs:[],dan:0,pills:0,pillUses:{},revives:0,reviveSources:{},jie};menuMode="main";cmdOn=false;
  if(jie){save.dan-=jie.fee;persist()} /* 再劫入場費：開戰才收，輸了或中途離開不退 */
  build();update();
  if(isMain("bl"))energy=2;
  if(main&&main.zs)energy=Math.min(3,energy+1); /* 師徒真身：當主角開戰能量 +1 */
  /* 2026-12-03 平衡：悟空當主角最大血量 +20%、白龍馬 +10%（答對率低時兩位最容易先倒） */
  if(isMain("wk")||isMain("bl")){main.max=Math.round(main.max*(isMain("wk")?1.2:1.1));main.hp=main.max}

  party.forEach(p=>{if(p.eye){const i=new Image();i.src=p.eye;i.decode&&i.decode().catch(()=>{})}});
  preFrames([...party,...foes]);pixelLoad();quizArt();
  preloadMonsterFeats(party.map(p=>p.mid));
  const combos=duoOptions();
  if(isMain("bl")||combos.some(option=>option.key==="wave")){const dragon=new Image();dragon.src="art/spc-bailong.webp"}
  if(isMain("ss")||combos.some(option=>option.key==="guard")){const curtain=new Image();curtain.src=sandCurtainArt}
  const pn=pfs.map(f=>f.n).join("、");
  $("intro").querySelector("small").textContent=jie?jie.n:"BOSS";
  $("intro-n").textContent=bf2?`${bf.n}・${bf2.n}`:(stage.iname||[bf,...pfs].map(f=>f.n).join("・")); /* iname：名字太長時開場標題改用短名，避免擠成兩行 */$("intro-d").textContent=pfs.length?`${[bf,...pfs].map(f=>f.title).join("・")}　｜　招式：${[bf,...pfs].map(f=>f.sp.name).join("、")}`:bf2?`${stage.temple?"大雷音寺守關":stage.tower?"鎮妖塔守關":"卷末試煉"}　｜　招式：${bf.sp.name}、${bf2.sp.name}`:`${bf.title}　｜　招式：${bf.sp.name}`;
  /* 開場介紹放在戰場上方的空白處，台詞與小妖說明一起放進去，不用字幕（字幕會壓到角色） */
  $("intro-q").textContent=shinyNow?SHINY[shinyNow].line:grudgeLine(stage)||bf.line; /* 2026-12-30 魔王會記仇 */
  if(shinyNow)$("intro-n").textContent="✦ "+$("intro-n").textContent.replace(BOSS[shinyNow].n,SHINY[shinyNow].t); /* 手機一行放得下：「✦ 大白牛魔王・鐵扇公主」 */
  const chf=pfs.find(f=>f.chief);
  $("intro-m").textContent=chf?`中頭目${chf.n}${chiefTip(chf,bf.n)}。小妖：`+[...new Set(mk)].map(k=>`${MINI[k].s}${MINI[k].tip}`).join("；"):pfs.length?`${pn}是搭檔，不能收服；${"兩三四"[pfs.length-1]}位輪流蓄力大招。小妖：`+[...new Set(mk)].map(k=>`${MINI[k].s}${MINI[k].tip}`).join("；"):bf2?"兩隻魔王輪流蓄力大招；這一戰不能收服，隊友也會全力攻擊。"+(stage.mini.length?"小妖："+[...new Set(stage.mini)].map(k=>`${MINI[k].s}${MINI[k].tip}`).join("；"):""):"小妖："+[...new Set(stage.mini)].map(k=>`${MINI[k].s}${MINI[k].tip}`).join("；");
  $("game").classList.add("introing");$("intro").classList.add("on");await sleep(4200);$("intro").classList.remove("on");$("game").classList.remove("introing");await sleep(200);
  if(shinyNow){const sv=SHINY[shinyNow],f0=foes[0];banner("此劫非比尋常！",true,1600);sayOne(`異色${BOSS[shinyNow].n}・${sv.k}：${sv.d}。`,3000,`異色${sv.t}：${sv.m}！`);await sleep(2200);if(TUT.shiny)TUT.shiny.d=TUT.shiny.d.split("這一隻的")[0]+`這一隻的異色招「${sv.k}」：${sv.d}。`;await coach("shiny");
    if(shinyNow==="heixiong"){const ks=Object.keys(PILLS).filter(k=>save.items[k]>0);if(ks.length){const k=ks[Math.floor(Math.random()*ks.length)];save.items[k]--;stats.stolen=k;persist();bubble(f0,`偷走了${PILLS[k].n}！`);sayOne(`黑熊精偷走了你的「${PILLS[k].n}」！打贏才拿得回來。`,2200,`被偷走「${PILLS[k].n}」！`);update();await sleep(1500)}else{bubble(f0,"什麼都沒得偷……");await sleep(900)}}
    if(shinyNow==="dujiao"){const t=party.filter(p=>p.hp>0&&p!==main),x=t.length?t[Math.floor(Math.random()*t.length)]:main;x.ringAtk=x.atk;x.atk=Math.max(1,Math.round(x.atk*.5));bubble(x,"兵器被套走了！");sayOne(`金剛琢套走了${x.s}的兵器，攻擊減半！打破妖氣盾才拿得回來。`,2200,`${x.s}的兵器被套走！`);update();await sleep(1400)}
    if(shinyNow==="huangfeng"){setMorale(-2);bubble(f0,"三昧神風！");await sleep(900)}
    if(shinyNow==="yin"&&main.hp>0){banner("虎踞先撲！",true,1300);await sleep(400);await enemyAttack(f0,party.filter(p=>p.hp>0),f0.atk*.6,{all:true});update()}}
  /* 收服妖怪的被動提示 */
  party.forEach(fuInitBattle);
  const mons=party.filter(p=>p.mid&&MPASSIVE[p.mid]);
  if(mons.some(p=>p.mid==="te")){const before=morale;morale=Math.min(10,morale+1);if(morale>before)showMonsterFeat("te",[main],"・士氣 +1")}
  if(allyOn("bj"))party.forEach(p=>{p.max=Math.round(p.max*1.08);p.hp=p.max});
  if(allyOn("bl"))energy=Math.min(3,energy+1);
  if(abOn("taiyi-0"))morale=Math.min(10,morale+2);
  if(abOn("taiyi-1"))foes.filter(f=>f.mini).forEach(f=>{f.dazed=true;f.dazeMsg="被獅吼震住了…"});
  if(abOn("juling-0"))for(const f0 of liveBosses())await openingShield(f0);
  if(abOn("juling-1"))main.atk=Math.round(main.atk*1.08);
  if(abOn("sitian-0"))party.forEach(p=>{p.max=Math.round(p.max*1.08);p.hp=p.max});
  if(abOn("nanji-0"))party.forEach(p=>{p.max=Math.round(p.max*1.05);p.hp=p.max});
  if(mons.some(p=>p.mid==="huli")){const before=energy;energy=Math.min(3,energy+1);if(energy>before)showMonsterFeat("huli",[main],"・能量 +1")}
  if(mons.some(p=>p.mid==="baozi")){const f0=bossOf();if(f0){f0.miss=1;f0.missMsg="被霧遮住，打偏了！"}}
  const baixiang=mons.find(p=>p.mid==="baixiang");
  if(baixiang)await monsterOpeningShield(baixiang,liveBosses());
  if(mons.some(p=>p.mid==="bailu")){
    const before=main.max;main.max=Math.round(main.max*1.1);main.hp=main.max;
    if(main.max>before)showMonsterFeat("bailu",[main],`・血量上限 +${main.max-before}`);
  }
  if(mons.some(p=>p.mid==="jiutou")){
    const caught=[];
    foes.filter(f=>f.mini).forEach(f=>{const before=f.hp;f.hp=Math.max(1,f.hp-Math.round(f.max*.15));
      if(f.hp<before){caught.push(f);floatNum(f,`−${before-f.hp}`,"mon-feat-damage")}});
    showMonsterFeat("jiutou",caught);
  }
  if(mons.some(p=>p.mid==="huangmei")){
    const before=morale;morale=Math.min(10,morale+2);
    if(morale>before)showMonsterFeat("huangmei",[main],`・士氣 +${morale-before}`);
  }
  const baiyan=mons.find(p=>p.mid==="baiyan");
  if(baiyan&&revealWithBaiyan(baiyan)){update();await sleep(780)}
  if(mons.some(p=>p.mid==="liuer")){
    const read=[];
    foes.forEach(f=>{const w=f.weak.find(x=>!x[1]);if(w){w[1]=1;if(f!==foes[0]||shinyNow!=="huangfeng"){monsterFeatMark(f,[w[0]]);read.push(f)}}});
    showMonsterFeat("liuer",read);
  }
  if(mons.some(p=>p.mid==="huangpao")){
    party.forEach(p=>{p.atk=Math.round(p.atk*1.1)});
    showMonsterFeat("huangpao",party.filter(p=>p.hp>0),"・全隊攻擊 +10%");
  }
  const huangfeng=mons.find(p=>p.mid==="huangfeng");
  if(huangfeng)await monsterOpeningShield(huangfeng,foes);
  await showQueuedMonsterFeatSpotlights();
  relic?.start();
  /* 2026-12-04 關卡考驗：開戰宣告＋戰場角落常駐小牌 */
  {const o=kaoOf(stage),tg=$("kaotag");tg.hidden=!o;if(o){tg.innerHTML=`<b>考驗</b>${o.n}`;tg.title=o.d;kaoPlace();
    if(o.elAtk)party.forEach(p=>{const k=o.elAtk[0],neg=k[0]==="!";if(!k||(neg?!k.includes(p.e):k.includes(p.e)))p.atk=Math.round(p.atk*o.elAtk[1])});
    banner("關卡考驗・"+o.n,true,1600);sayOne(`關卡考驗「${o.n}」：${o.d}`,2800,`考驗「${o.n}」：${o.d.split("：").pop()}`);
    if(o.start)kaoHurt(party,o.start);update();await sleep(1700)}}
  /* 主角被動發動提示 */
  const pv=PASSIVE[main.id];
  if(pv){banner("被動・"+pv.n,true,1500);
    if(main.id==="wk"&&shinyNow==="huangfeng"){bubble(main,"眼睛被神風吹傷了！");sayOne("悟空的眼睛被三昧神風吹傷，冷淚直流，看不穿弱點！",2200,"悟空眼睛被吹傷，看不穿弱點！")}
    else if(main.id==="wk")for(const f0 of liveBosses()){const hid=f0.weak.filter(x=>!x[1]),w=hid[Math.floor(Math.random()*hid.length)]; /* 2026-12-09 使用者：只看穿 1 個（隨機） */const ws=w?[w]:[];ws.forEach(x=>x[1]=1);if(ws.length){bubble(f0,"弱點被看穿了！");sayOne(`${main.s}・火眼金睛：看穿${f0.n}怕「${ws.map(x=>x[0]).join("」「")}」！`,2200)}}
    else sayOne(`${main.s}的被動「${pv.n}」：${pv.d}`,2400,`${main.s}被動「${pv.n}」發動！`);
    update();await sleep(1300)}
  if(shinyNow==="huangfeng")foes[0].weak.forEach(w=>w[1]=0); /* 紫風黃風怪：開戰看穿的弱點全部吹散，要自己打中才知道 */
  const apv=allies.filter(p=>ALLYPV[p.id]);
  if(mons.length||apv.length){sayOne([apv.length?"隊友被動："+apv.map(p=>`${p.s}「${ALLYPV[p.id].n}」`).join("、"):"",mons.length?"妖怪被動："+mons.map(p=>`${p.s}「${MPASSIVE[p.mid].n}」`).join("、"):""].filter(Boolean).join("　"),2400,"隊伍被動："+[...apv.map(p=>ALLYPV[p.id].n),...mons.map(p=>MPASSIVE[p.mid].n)].join("、"));update();await sleep(1200)}
  {const nMon=party.filter(p=>p.kind==="mon").length,aw=mons.filter(p=>p.awk&&AWAKE_LINE[p.mid]&&rateOf(p.mid,nMon,p.mst,sfNow)<=0); /* 2026-12-05 使用者：反叛率降到 0% 才說覺醒台詞（有台詞還偷打隊友不合理） */if(aw.length){const p=aw[Math.floor(Math.random()*aw.length)];bubble(p,"覺醒！");sayOne(`覺醒・${p.n}：${AWAKE_LINE[p.mid]}`,2000,`${p.s}覺醒！`);await sleep(1100)}}
  /* 神佛加持 */
  if(sfNow){const s=SF[sfNow];
    if(sfNow==="taibai"){morale=Math.min(10,morale+2);party.forEach(p=>p.atk=Math.round(p.atk*(1+TAIBAI_ATK_UP)))}
    if(sfNow==="laojun"){morale=Math.min(10,morale+1);party.forEach(p=>p.atk=Math.round(p.atk*1.12))} /* 2026-11-27 自動對戰後加強支援型 */
    if(sfNow==="guanyin")party.forEach(p=>{p.max=Math.round(p.max*1.1);p.hp=p.max});
    if(sfNow==="lijing")main.atk=Math.round(main.atk*1.05);
    if(sfNow==="erlang"){main.atk=Math.round(main.atk*1.15);party.forEach(p=>{p.max=Math.round(p.max*1.1);p.hp=p.max})} /* 2026-12-03 平衡：加全隊血量 +10% */
    if(sfNow==="puxian")for(const f of foes)await openingShield(f);
    if(sfNow==="taiyi"){morale=Math.min(10,morale+2);energy=Math.min(3,energy+1);party.forEach(p=>p.atk=Math.round(p.atk*1.05))}
    if(sfNow==="juling")main.atk=Math.round(main.atk*1.08);
    if(sfNow==="taiyin")foes.forEach(f=>{f.atk=Math.round(f.atk*.88);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*.88)}});
    if(sfNow==="nanji")party.forEach(p=>{p.max=Math.round(p.max*1.1);p.hp=p.max});
    if(sfNow==="weituo")party.forEach(p=>{p.max=Math.round(p.max*1.15);p.hp=p.max});
    if(sfNow==="nezha"){main.atk=Math.round(main.atk*1.12);party.forEach(p=>{p.max=Math.round(p.max*1.1);p.hp=p.max})} /* 2026-12-03 平衡：加全隊血量 +10% */
    if(sfNow==="wenshu")foes.forEach(f=>{f.atk=Math.round(f.atk*.9);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*.9)}});
    /* 靈吉魔王攻擊 −10%、地藏所有敵人攻擊 −10% */
    if(sfNow==="lingji")foes.filter(f=>f.boss).forEach(f=>{f.atk=Math.round(f.atk*.9);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*.9)}});
    if(sfNow==="dizang")foes.forEach(f=>{f.atk=Math.round(f.atk*.9);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*.9)}});
    update();await faxiang("神佛加持・"+s.n,s.bonus);
    const kin=party.filter(p=>p.kind==="mon"&&kinOf(p.mid,sfNow));
    if(kin.length){await sleep(1400);kin.forEach(p=>bubble(p,"不敢造次…"));sayOne(`${s.n}在場，${kin.map(p=>p.n).join("、")}乖乖聽話（反叛率最高 5%）。`,2400,`${s.n}鎮妖：反叛率最高 5%`)}}
  if(abOn("laojun-1"))energy=Math.min(3,energy+1);
  if(abOn("wenshu-0"))for(const f of foes.filter(f=>f.mini))await openingShield(f);
  if(abOn("maori-0"))for(const f0 of liveBosses()){const w=f0.weak.find(x=>!x[1]);if(w){w[1]=1;bubble(f0,`啼曉：弱點是「${w[0]}」！`)}}
  if(abOn("lijing-0"))for(const f0 of liveBosses()){const w=f0.weak.find(x=>!x[1]);if(w){w[1]=1;bubble(f0,`照妖：弱點是「${w[0]}」！`)}}
  update();
  await tieStart();
  if(journeyUI)await journeyUI.assist();
  loop()?.catch(battleFail);
};
let lastResult=null;
// 只根據已結算的同關連敗提供提示，不參與戰鬥計算。
function lossAdvice(won){
  const key=stage.temple?stage.id:stage.tower?"tower-"+towerMonth()+"-"+stage.floor:String(stage.id);
  const count=won?0:1+(save.lossRun?.key===key?save.lossRun.count:0);
  save.lossRun={key,count,at:Math.max(Date.now(),(save.lossRun?.at||0)+1)};
  if(count<2)return "";
  const minis=(stage.mini||[]).map(k=>MINI[k]).filter(Boolean);
  const healer=minis.find(f=>f.ai==="heal"),shield=minis.find(f=>f.ai==="shield");
  const choices=[];
  if(healer)choices.push("先點"+healer.n+"，讓全隊一起打牠，魔王就少了幫手補血。");
  if(shield)choices.push("先集火"+shield.n+"，免得牠一直替魔王補盾。");
  if(stage.trial||stage.boss2||stage.partner)choices.push("先集中打倒一位對手，減少每回合挨打的次數。看見另一位蓄力時，再轉去破盾。");
  if(choices.length===0)choices.push("先揭露魔王的弱點，再用對應屬性破盾。破防後用蓄力招式追擊。");
  if(!sfNow&&!twR("noSF")&&!kao("noSF")){
    const name=sfOpen("taibai")?"太白金星":"觀音菩薩";
    choices.push("再戰前先到編隊，請"+name+"加持主角。");
  }
  choices.push("魔王預告大招時，先打破牠的盾來中斷蓄力。來不及時，可用防禦蓄氣保護主角。");
  const i=(count-2)%choices.length;
  return '<section class="end-exchange loss-tip" aria-label="唐僧的戰術提示"><h3>唐僧提醒・連續 '+count+' 次未通關</h3><p>'+esc(choices[i])+'</p></section>';
}
const endBattle=r=>{
  pixelImgs=new Map();
  cur="";cmdOn=false;inBattle=false;update();
  const pct=stats.asked?Math.floor(stats.right*1000/stats.asked)/10:0;
  const won=r==="win",accurate=stats.asked>0&&stats.right*5>=stats.asked*4,noRevival=!reviveUsed;
  let stars=0;const oldTalentCap=talentCapacity();
  const previousStars=save.cleared[stage.id]||0;
  const captured=won&&!stage.tower&&!stage.trial?foes.find(f=>f.boss&&f.caughtNow):null;
  const capture=captured?{boss:stage.boss,shiny:captured.shinyK,had:!!save.caught[stage.boss]}:null;
  if(capture){
    save.caught[capture.boss]=true;
    if(capture.shiny)save.shiny[capture.shiny]=1;
  }
  if(r==="win"&&stats.stolen){save.items[stats.stolen]=(save.items[stats.stolen]||0)+1;stats.stolen=""} /* 守山黑熊精偷走的道具，打贏才還 */
  if(won){stars=1+Number(accurate)+Number(noRevival);if(!stage.tower){save.cleared[stage.id]=Math.max(previousStars,stars);if(stars>=previousStars)save.crit[stage.id]=[Number(accurate),Number(noRevival),pct,Date.now()]}}
  let starDan=0;
  if(!stage.tower&&stars===3){
    const claims=threeStarClaims(save),key=String(stage.id);
    if(!claims.includes(key)){save.threeStarClaims=[...claims,key];starDan=FIRST_THREE_STAR_DAN;save.dan+=starDan}
  }
  const journal=!stage.tower&&stars===3?JOURNAL[stage.id]:null;
  relic?.leave();const relicResult=relic?.settle(won)||'';
  const tw=stage.temple?{temple:true}:stage.tower?twRecord(r):null; /* 鎮妖塔：本月進度、第一次通過的妖丹、稱號 */
  stats.talentNew=talentCapacity()-oldTalentCap;
  const bondUp=[];
  if(r==="win")party.filter(p=>p.kind==="mon"&&p.hp>0).forEach(p=>{const before=mstStars(p.cy);save.bond[p.cy]=bondN(p.cy)+1;bondUp.push({n:p.n,cy:p.cy,up:mstStars(p.cy)>before})});
  const bondLost=r==="win"?party.filter(p=>p.kind==="mon"&&p.hp<=0).map(p=>p.n):[];
  sfSettle(r==="win");
  save.stat.asked+=stats.asked;save.stat.right+=stats.right;
  if(!stage.tower){const j=stats.jie,l=j?save.jl:save.sl,k=String(stage.id)+(j?"-"+j.lv:""),a=Array.isArray(l[k])?l[k]:[0,0,0,0];l[k]=[a[0]+1,a[1]+(r==="win"?1:0),a[2]+stats.asked,a[3]+stats.right]} /* 每關勝敗記錄；中途離開不算，再劫另記在 save.jl["關卡-幾重"]，不混進一般難度 */
  setTimeout(()=>cloudSave(),300);
  const advice=lossAdvice(won),xtRows=xtSettle(won)+jieSettle(won);
  save.dan+=stats.dan;persist();
  lastResult={r,stars,capture};bgm(r==="win"?"win":"lose");
  $("end-h").textContent=r==="win"?"戰鬥勝利":"戰鬥失敗";
  $("end-en").textContent=r==="win"?"VICTORY":"DEFEAT";
  const criteria=[
    {label:"打贏戰鬥",met:won,value:won?"勝利":"未通關"},
    {label:"答對率達 80%",met:accurate,value:stats.asked?`${pct}%／80%`:"尚未作答"},
    {label:"全隊未使用復活",met:noRevival,value:`${stats.revives||0} 人次`}
  ];
  const rating=`<section class="end-rating" aria-label="本場評星">
    <div class="end-rating-head"><b>本場評星</b><b class="gold stars" aria-label="${stars} 星">${"★".repeat(stars)}${"☆".repeat(3-stars)}</b></div>
    <ul>${criteria.map(({label,met,value})=>`<li data-met="${met}"><span class="end-criterion-mark" role="img" aria-label="${met?"達成":"未達成"}">${met?"✓":"○"}</span><span>${label}</span><b>${value}</b></li>`).join("")}</ul>
    ${won?"":"<p>打贏後，其他達成的條件才會計入星等。</p>"}
  </section>`;
  const exchange=stats.exchange?`<section class="end-exchange" aria-label="戰後接話"><h3>戰後接話</h3>${stats.exchange.lines.map(([speaker,line])=>`<p><b>${esc(speaker)}</b><span>${esc(line)}</span></p>`).join("")}</section>`:"";
  $("end-r").innerHTML=advice+relicResult+(stage.temple?`<div><span>大雷音寺</span><b>第 ${stage.floor} 層・${won?'通過，已暫存':'挑戰結束'}</b></div>`:tw?`<div><span>鎮妖塔</span><b class="gold">${r==="win"?`第 ${stage.floor} 層通過！`:`第 ${stage.floor} 層沒有過`}　本月最高第 ${save.tower.best} 層</b></div>`+(tw.dan?`<div><span>第一次通過</span><b class="gold">妖丹 +${tw.dan}${tw.tix?"・取經籤 +1":""}</b></div>`:"")+(tw.title?`<div><span>獲得稱號</span><b class="gold">「${tw.title}」${tw.frame?"＋塔頂頭像框（大廳頭像會換上）":""}</b></div>`:""):rating)+exchange+
   `<div><span>回合數</span><b>${round}</b></div><div><span>答對題數</span><b>${stats.right} / ${stats.asked}</b></div>`+
   (tw?`<div><span>全隊復活</span><b>${stats.revives||0} 人次</b></div><div><span>正確率</span><b class="gold">${pct}%</b></div>`:"")+
   (r==="lose"&&!advice?`<div><span>提示</span><b style="font-size:15px">揭露弱點，打破妖氣盾再追擊</b></div>`:"")+
   `<div><span>妖丹</span><b class="gold">+${stats.dan+starDan}（共 ${save.dan} 顆）</b></div>`+
   (starDan?`<div><span>三星獎勵</span><b class="gold">其中 ${starDan} 顆來自首次三星</b></div>`:"")+
   xtRows+(journal&&previousStars<3?`<div><span>取經手記</span><b>解鎖〈${esc(journal.title)}〉</b></div>`:"")+
   (stats.talentNew?`<div><span>天賦點數</span><b>+${stats.talentNew}（已取得 ${talentCapacity()} / 9）<br><small>到編隊選主角，再按「天賦」配點</small></b></div>`:'')+
   (sfNow&&stats.daoLost?`<div><span>神佛道行</span><b style="font-size:15px">這場沒打贏，道行沒有增加（答對累積的 ${stats.daoLost} 點不算）</b></div>`:"")+
   (sfNow&&stats.dao?`<div><span>神佛道行</span><b style="font-size:15px">${SF[sfNow].n} +${stats.dao}${stats.daoLit&&stats.dao?`（含開光 +${Math.min(stats.dao,stats.daoLit)}）`:""}（${sfDao(sfNow)} / ${SF_MAX}）${stats.sfNew?`　<span class="gold">學會：${stats.sfNew.join("、")}！到神佛譜放進靈台方寸</span>`:""}</b></div>`:"")+
   (bondUp.length||bondLost.length?`<div style="display:grid;gap:4px"><span>妖怪同行</span>${bondUp.map(x=>`<b style="font-size:15px">${x.n}　同行 ${bondN(x.cy)} 場　${"★".repeat(mstStars(x.cy))}${"☆".repeat(3-mstStars(x.cy))}${x.up?'　<span class="gold">熟練度升星！</span>':bondLeft(x.cy)?`　再 ${bondLeft(x.cy)} 場升星`:""}</b>`).join("")}${bondLost.map(n=>`<b style="font-size:15px;color:#ff8f82">${n}　這場倒下了，不算同行</b>`).join("")}</div>`:"")+
   (stats.wrongs.length?`<div class="review"><span>答錯的題目（已收進錯題本）</span>${stats.wrongs.slice(0,5).map(q=>`<p><b>${q.img?"（圖片題）":""}${esc(q.q)}</b><br>正解：<em>${esc(q.shownAnswer||q.a[0])}</em>${explain(q)&&!explain(q).includes(q.a[0])?`<br><small>${esc(explain(q))}</small>`:""}</p>`).join("")}</div>`:"");
  $("end-btns").innerHTML=stage.temple?`<button class="go" id="e-tnext">${won?'繼續試煉':'重新挑戰'}</button><button class="go2" id="e-tower">返回大廳</button>`:tw?(r==="win"&&stage.floor<20?`<button class="go" id="e-tnext">挑戰第 ${stage.floor+1} 層</button>`:r==="win"?"":`<button class="go" id="e-retry">再戰一次</button>`)+`<button class="go2" id="e-tower">返回鎮妖塔</button>`
    :r==="win"?`<button class="go" id="e-next">繼　續</button>${journal?'<button class="go2" id="e-journal">閱讀取經手記</button>':""}`:`<button class="go" id="e-retry">再戰一次</button><button class="go2" id="e-map">返回地圖</button>`;
  $("end").classList.add("on");
  $("end").firstElementChild?.scrollTo(0,0);
  const b1=$("e-next")||$("e-tnext")||$("e-retry")||$("e-tower");
  if(advice){$("end-h").tabIndex=-1;$("end-h").focus();$("end").firstElementChild?.scrollTo(0,0)}else b1.focus();
  if($("e-tower"))$("e-tower").onclick=()=>{$("end").classList.remove("on");if(stage.temple)openLobby();else openTower()};
  if($("e-tnext"))$("e-tnext").onclick=()=>{$("end").classList.remove("on");if(stage.temple){openLobby();void relic.go()}else towerGo(stage.floor+1)};
  if($("e-next"))$("e-next").onclick=afterWin;
  if(journal)$("e-journal").onclick=()=>openJournal("end",stage.id);
  if($("e-retry"))$("e-retry").onclick=()=>{$("end").classList.remove("on");openTeam()};
  if($("e-map"))$("e-map").onclick=()=>{$("end").classList.remove("on");openMap()};
  if(r==="win"&&!stage.tower)coach("stars");
};
/* 勝利後：戰鬥中用葫蘆收服的 → 收服畫面 → 劇情 → 回地圖 */
const afterWin=async()=>{
  $("end").classList.remove("on");
  const b=BOSS[stage.boss];
  const bf=foes.find(x=>x.boss);
  const capture=lastResult?.capture;
  if(stage.trial){await showSeal(stage.vol);if(stage.vol===8)storyMood="ending"; /* 八十一難圓滿 */const nw=Object.keys(SF).filter(k=>SF[k].vol===stage.vol&&!SF[k].start).map(k=>SF[k].n); /* 觀音一開始就在，不算第二卷新加入 */
    await story(stage.post.concat(nw.length?[["",`${nw.join("、")}來助陣了！到大廳的「神佛譜」看看，出戰前可以在編隊畫面請祂加持主角。`]]:[]));openMap();return}
  if(capture?.shiny){const sv=SHINY[capture.shiny];storyMood="catch";
    await story(capture.had?[["",`收服了異色${b.n}！往後帶牠上場，會用「${sv.v}」的樣子作戰（數值和一般版一樣）。`]]:catchTalk(capture.boss));await showCatch(b,shinyImg(capture.shiny),`異色・${sv.t}`)}
  else if(capture){storyMood="catch";await story(catchTalk(capture.boss));await showCatch(b)}
  else if(bf&&bf.shinyK&&!save.shiny[bf.shinyK]){await story([["",`異色${b.n}被直接打倒了，沒有收服。重打已通關的關卡，還有機會再遇到牠。`]])}
  else if(!save.caught[stage.boss]){await story([["","這次直接把魔王打倒了，沒有收服。下次在牠血量 20% 以下時，按「收服」答對易題，才有機會收服。"]])}
  await story(stage.post);
  await coach("map");
  if(!stage.tower&&journeyUI&&await journeyUI.meet())return;
  openMap();
};
/* 通關之證：朱印＋卷名 */
const showSeal=v=>new Promise(res=>{
  $("catch-img").removeAttribute("src");$("catch").classList.add("sealmode");
  $("catch-v").textContent="取得";$("catch-en").textContent="VOLUME CLEARED";$("catch-n").textContent=`第${"一二三四五六七八九"[v-1]}卷通關之證`;
  $("catch-d").innerHTML=`<span class="sealbig" aria-hidden="true">${"一二三四五六七八九"[v-1]}卷<br>通關</span>「${VOLS[v]}」的妖怪都被你們打服了。<br>地圖上這一卷的名字旁會蓋上朱印。`;
  $("catch").classList.add("on");$("catch-ok").focus();
  $("catch-ok").onclick=()=>{$("catch").classList.remove("on","sealmode");res()};
});
/* 收服小對話（2026-12-05 使用者選）：收服時先播 [師徒一句, 魔王一句]；若這時已有魔王卡（＝第一次覺醒），再加覺醒台詞。
   籤筒抽到已收服魔王的第一張卡（也＝第一次覺醒）時，抽完播覺醒台詞（gacha.js gcAwakeTalk）。不用新存檔欄位。 */
const CATCH_TALK={"yin":["孫悟空","雙叉嶺的虎精，跟俺老孫走一趟西天吧！","虎落平陽……罷了，往後替你們開路！"],"xiong":["豬八戒","熊兄，跟著我們有齋飯吃，比吃人強多了！","齋飯……也行，熊山君認栽了。"],"te":["沙悟淨","清修多年卻想吃人，不如跟我們重新修行。","慚愧……在下願隨諸位西行。"],"liuzei":["孫悟空","眼耳鼻舌身意，一個個都給俺老孫收好！","六根收攝……我們六個聽候差遣。"],"bai":["唐僧","出家人慈悲為懷，你若肯改過，就隨我們去吧。","長老寬宏，在下心服口服。","happy"],"heixiong":["孫悟空","黑熊精，袈裟還來，從此替師父看門吧！","老熊知錯了，往後不敢再貪。"],"hu":["沙悟淨","金蟬脫殼這招，騙不了我們第二次！","這張虎皮……就留給你們當見面禮吧。"],"huangfeng":["孫悟空","三昧神風再厲害，也得在定風丹前低頭！","風停了……我服了你們。"],"baigu":["孫悟空","三打白骨精，這回總算讓師父看清楚了！","再也變不了了……就跟著你們吧。"],"huangpao":["豬八戒","駙馬爺，公主早就想回家了，你也該醒醒啦！","十三年……是我強留了她。"],"yinjiao":["孫悟空","葫蘆收人？這回換俺老孫收你！","我叫你，你不答應……原來是我輸了。"],"qingshi":["唐僧","國王已經還陽，你也該放下王位了。","三年的王位，終究不是我的。","happy"],"honghai":["孫悟空","叫聲叔叔，往後俺老孫罩著你！","哼……叔叔就叔叔！"],"tuolong":["沙悟淨","黑水河的水，可沒有流沙河深。","舅舅要是知道了……唉，我跟你們走。"],"huli":["孫悟空","求雨、坐禪、猜物，你們樣樣輸給俺老孫！","技不如人，貧道願賭服輸。"],"linggan":["豬八戒","吃童男童女？現在換你被我們撈上岸啦！","蓮花池的日子……原來比較好。"],"dujiao":["孫悟空","金剛琢套得走兵器，套不走取經的心！","哞……老牛認了。"],"xiezi":["唐僧","貧僧一心向佛，請女施主放下執念。","唐御弟……好吧，我不留你了。","frown"],"liuer":["孫悟空","假的就是假的，二心終究成不了一心！","真假難辨……今日總算分清了。"],"niumo":["孫悟空","大哥，芭蕉扇借來一用，咱們兄弟還是兄弟！","罷了罷了，老牛跟你們走一遭。"],"jiutou":["豬八戒","舍利子還回來，金光寺的和尚就不用受苦啦！","九個頭……都知錯了。"],"huangmei":["唐僧","假的雷音寺，拜不出真的佛。","我不是佛……從今起，好好修行。","frown"],"saitaisui":["孫悟空","紫金鈴被俺老孫偷換啦，還搖得響嗎？","鈴鐺啞了……我也服了。"],"baiyan":["沙悟淨","千隻眼睛，看不清自己做的錯事嗎？","金光收了……我願意跟你們走。"],"baixiang":["豬八戒","鼻子再長，也捲不走俺老豬的釘耙！","認輸認輸，二大王改當小跟班。"],"dapeng":["孫悟空","一翅九萬里又怎樣？還是飛不出這場收妖！","好……這回我願意落地。"],"bailu":["唐僧","一千多個孩子都平安了，你也回頭吧。","延壽不成，反倒折了自己……我認錯。","happy"],"laoshu":["豬八戒","無底洞再深，也有被挖到底的一天！","不成親就不成親……我跟你們走便是。"],"baozi":["沙悟淨","分瓣梅花計，分不開我們師兄弟！","梅花謝了……我也該收手了。"],"jiuling":["唐僧","冤冤相報何時了，請放下仇恨吧。","九張嘴，今天一起說聲服了。","frown"],"xiniu":["孫悟空","偷燈油的三兄弟，就剩你一個啦！","燈油……不偷了，不偷了。"],"yutu":["唐僧","月宮清冷，玉兔也想人間熱鬧吧？","……繡球的事，就當沒發生吧。","happy"]};
const awakeTalk=id=>{const b=BOSS[id];return [["",`${b.n}覺醒了！身上亮起金光，血量、攻擊 +10%，反叛率 −5%。`],[b.n,AWAKE_LINE[id]||"願為師父效力！"]]};
/* 神佛開光、師徒真身第一次（籤筒抽到新的神佛卡 s-／師徒卡 h-）時播一句（2026-12-05 使用者選） */
const LIT_LINE={"taibai":"老夫奉旨下界，從今多添一分福氣！","guanyin":"楊柳枝上甘露滿，此後一路護你們周全。","lingji":"定風丹在此，黃風再大也吹不動你們。","laojun":"八卦爐裡新煉的金丹，分你們幾顆。","wenshu":"智慧之光，照見一切妖邪。","lijing":"照妖寶塔已開，妖怪無處可藏！","nezha":"風火輪轉起來，我陪你們打到底！","yudi":"朕准了，天兵天將隨時候命。","longwang":"西海龍宮的水，任你們調用。","maori":"雞鳴一聲，毒蠍也要現形！","dizang":"地府眾生皆可度，諦聽也來相助。","erlang":"哮天犬，隨我護送取經人！","weituo":"降魔杵在此，護法不離左右。","mile":"哈哈哈，笑口常開，好運常來！","puxian":"白象為座，願力伴你們西行。","nanji":"南極壽星高照，保你們福壽綿長。","taiyi":"九頭獅子聽令，隨我救苦救難！","taiyin":"月光清冷，也照著你們西行的路。","juling":"巨靈神開路，擋者皆退！","sitian":"四大天王鎮守四方，邪魔休想近身！"};
const ZS_LINE={"wk":"俺老孫的火眼金睛，這回看得更清楚了！","bj":"嘿嘿，老豬當年可是天蓬元帥！","ss":"捲簾大將的真本事，今日讓大家瞧瞧。","bl":"西海三太子，願馱師父到西天！"};
const litTalk=k=>{const n=SF[k].n;return [["",`${n}開光了！請祂加持並打贏一場，道行多 +${LIT_DAO}${sfOpen(k)?"":"（等祂加入後生效）"}。`],[n,LIT_LINE[k]||"此後與你們同行。"]]};
const zsTalk=k=>{const n=CH[k].n;return [["",`${n}現出真身！上場時血量、攻擊 +${Math.round(ZS_UP*100)}%，當主角開戰能量 +1。`],[n,ZS_LINE[k]||"讓大家見識我的真本事！"]]};
/* 劇情框疊在籤筒、圖鑑等面板上面播，播完還原、回到 back 配樂 */
const storyTop=async(lines,back="menu")=>{if(!lines.length)return;const ov=$("story");ov.style.zIndex="45";storyMood="catch";try{await story(lines)}finally{ov.style.zIndex=""}bgm(back)};
const catchTalk=id=>{const t=CATCH_TALK[id],b=BOSS[id];if(!t)return awake(id)?awakeTalk(id):[];return [[t[0],t[1],t[3]],[b.n,t[2]],...(awake(id)?awakeTalk(id):[])]};
const showCatch=(b,img,nm)=>new Promise(res=>{
  bgm("catch");
  $("catch-v").textContent="收服";$("catch-en").textContent="CAPTURED";$("catch-img").src=img||b.img;$("catch-n").textContent=nm||b.n;
  $("catch-d").innerHTML=`收進圖鑑，也可以在「編隊」帶上場當隊友。<br>${b.ally.role}<br>被動「${MPASSIVE[Object.keys(BOSS).find(k=>BOSS[k]===b)].n}」：${MPASSIVE[Object.keys(BOSS).find(k=>BOSS[k]===b)].d}`;
  $("catch").classList.add("on");$("catch-ok").focus();
  $("catch-ok").onclick=()=>{$("catch").classList.remove("on");res()};
});

/* ---------- 劇情 ---------- */
/* 劇情頭像（2026-12-05；同日補 21 位中頭目）：從站姿圖裁出頭部，[圖寬÷圖高, 頭中心 x%, 上緣 y%, 正方形邊長佔圖高%]；
   師徒、唐僧用現成頭像；師徒與神佛在右、妖怪在左（和戰場站位一致）；沒有圖的說話者只顯示名字 */
const ST_PF={"寅將軍":[1.557,43.0,0.0,61.7],"熊山君":[1.085,68,0,45],"特處士":[1.074,55,2,55],"六賊":[1.374,55,12,52],"白衣秀士":[1.096,65.9,0.0,61.7],"黑熊精":[1.335,37.9,0.0,61.7],"虎先鋒":[1.417,47.2,0.0,61.7],"黃風怪":[1.461,41.1,0.0,61.7],"白骨精":[1.052,49.6,0.0,61.7],"黃袍怪":[1.487,52,4,58],"銀角大王":[1.291,39.4,0.0,61.7],"青毛獅子怪":[1.272,47.9,0.0,61.7],"紅孩兒":[1.52,31.3,0.0,61.7],"鼉龍":[2.024,68,3,55],"虎力大仙":[1.43,36.8,0.0,61.7],"靈感大王":[1.585,39.6,0.0,61.7],"獨角兕大王":[1.393,55,6,58],"蠍子精":[1.087,31.7,0.0,61.7],"六耳獼猴":[1.95,40.5,0.0,61.7],"牛魔王":[1.5,43.7,0.0,61.7],"九頭蟲":[1.452,46.5,0.0,61.7],"黃眉大王":[1.028,50,10,55],"賽太歲":[1.478,43.7,0.0,61.7],"百眼魔君":[1.296,34.0,0.0,61.7],"黃牙白象":[1.507,52,4,58],"大鵬金翅鵰":[1.509,44.6,0.0,61.7],"白鹿國丈":[0.92,47.8,0.0,61.7],"地湧夫人":[1.207,50.9,0.0,61.7],"南山大王":[1.515,42.9,0.0,61.7],"九靈元聖":[1.072,51.3,0.0,61.7],"辟寒大王":[1.387,58,9,55],"玉兔精":[0.976,49.4,0.0,61.7],"金角大王":[1.102,46.1,0.0,61.7],"鐵扇公主":[1.446,46,12,48],"鹿力大仙":[1.013,53.6,0.0,61.7],"羊力大仙":[0.95,40.6,0.0,61.7],"辟暑大王":[1.454,58,9,55],"辟塵大王":[1.415,58,9,55],"太白金星":[0.504,50,1,34],"斑斕猛虎":[2.028,81,4,56],"凌虛子":[1.183,41.8,0.0,61.9],"剝皮虎傀":[0.826,62.1,0.0,61.9],"屍魔化身":[0.78,60.1,0.0,61.9],"波月洞頭目":[1.198,34.2,0.0,61.9],"假王侍衛":[0.883,41.5,0.0,61.9],"急如火":[1.539,25.6,0.0,61.9],"黑水河巡將":[2.035,56,2,50],"斑衣鱖婆":[1.102,46.3,0.0,61.9],"兜洞牛頭將":[1.409,68,0.0,52],"蠍尾護衛":[1.098,50,18,50],"假沙僧":[1.078,51.9,0.0,61.9],"奔波兒灞":[1.448,72,5,48],"假羅漢":[0.972,52,3,48],"有來有去":[1.074,49.4,0.0,61.9],"蜘蛛精大姊":[0.852,46.1,0.0,61.9],"白面狐狸":[0.935,57.8,0.0,61.9],"守洞鼠將":[1.454,43.6,0.0,61.9],"花皮豹哨長":[1.333,70,0.0,46],"黃獅精":[1.539,38.7,0.0,61.9],"月宮兔影":[0.626,49.7,0.0,61.9],"觀音菩薩":[0.407,55,2,26],"靈吉菩薩":[0.633,52,1,26],"太上老君":[0.561,57,2,28],"文殊菩薩":[0.515,55,2,26],"托塔李天王":[0.559,47,2,28],"哪吒三太子":[0.737,47,2,26],"玉皇大帝":[0.622,50,3,28],"西海龍王":[0.646,52,2,28],"昴日星官":[0.476,55,3,26],"地藏王菩薩":[0.587,42,3,24],"二郎神":[0.678,38,4,26],"韋陀護法":[0.626,46,3,26],"彌勒佛":[0.822,54,3,30],"普賢菩薩":[0.924,30,3,26],"南極仙翁":[0.815,40,4,28],"太乙救苦天尊":[0.676,38,3,26],"太陰星君":[0.598,46,6,26],"巨靈神":[1.107,50,4,28],"四大天王":[0.624,39,4,26]};
const ST_PF_IMG={"寅將軍":"art/px-yin.webp","熊山君":"art/px-xiong.webp","特處士":"art/px-te.webp","六賊":"art/px-liuzei.webp","白衣秀士":"art/px-bai.webp","黑熊精":"art/px-heixiong.webp","虎先鋒":"art/px-hu.webp","黃風怪":"art/px-huangfeng.webp","白骨精":"art/px-baigu.webp","黃袍怪":"art/px-huangpao.webp","銀角大王":"art/px-yinjiao.webp","青毛獅子怪":"art/px-qingshi.webp","紅孩兒":"art/px-honghai.webp","鼉龍":"art/px-tuolong.webp","虎力大仙":"art/px-huli.webp","靈感大王":"art/px-linggan.webp","獨角兕大王":"art/px-dujiao.webp","蠍子精":"art/px-xiezi.webp","六耳獼猴":"art/px-liuer.webp","牛魔王":"art/px-niumo.webp","九頭蟲":"art/px-jiutou.webp","黃眉大王":"art/px-huangmei.webp","賽太歲":"art/px-saitaisui.webp","百眼魔君":"art/px-baiyan.webp","黃牙白象":"art/px-baixiang.webp","大鵬金翅鵰":"art/px-dapeng.webp","白鹿國丈":"art/px-bailu.webp","地湧夫人":"art/px-laoshu.webp","南山大王":"art/px-baozi.webp","九靈元聖":"art/px-jiuling.webp","辟寒大王":"art/px-xiniu.webp","玉兔精":"art/px-yutu.webp","金角大王":"art/px-jinjiao.webp","鐵扇公主":"art/px-tieshan.webp","鹿力大仙":"art/px-luli.webp","羊力大仙":"art/px-yangli.webp","辟暑大王":"art/px-bishu.webp","辟塵大王":"art/px-bichen.webp","太白金星":"art/sf-taibai.webp","斑斕猛虎":"art/px-banlan.webp","凌虛子":"art/px-lingxu.webp","剝皮虎傀":"art/px-hukui.webp","屍魔化身":"art/px-shimo.webp","波月洞頭目":"art/px-boyue.webp","假王侍衛":"art/px-shiwei.webp","急如火":"art/px-jiruhuo.webp","黑水河巡將":"art/px-xunjiang.webp","斑衣鱖婆":"art/px-guipo.webp","兜洞牛頭將":"art/px-niujiang.webp","蠍尾護衛":"art/px-xiewei.webp","假沙僧":"art/px-jiasha.webp","奔波兒灞":"art/px-benbo.webp","假羅漢":"art/px-jialuohan.webp","有來有去":"art/px-youlai.webp","蜘蛛精大姊":"art/px-zhizhu.webp","白面狐狸":"art/px-baimian.webp","守洞鼠將":"art/px-shujiang.webp","花皮豹哨長":"art/px-baoshao.webp","黃獅精":"art/px-huangshi.webp","月宮兔影":"art/px-tuying.webp","觀音菩薩":"art/sf-guanyin.webp","靈吉菩薩":"art/sf-lingji.webp","太上老君":"art/sf-laojun.webp","文殊菩薩":"art/sf-wenshu.webp","托塔李天王":"art/sf-lijing.webp","哪吒三太子":"art/sf-nezha.webp","玉皇大帝":"art/sf-yudi.webp","西海龍王":"art/sf-longwang.webp","昴日星官":"art/sf-maori.webp","地藏王菩薩":"art/sf-dizang.webp","二郎神":"art/sf-erlang.webp","韋陀護法":"art/sf-weituo.webp","彌勒佛":"art/sf-mile.webp","普賢菩薩":"art/sf-puxian.webp","南極仙翁":"art/sf-nanji.webp","太乙救苦天尊":"art/sf-taiyi.webp","太陰星君":"art/sf-taiyin.webp","巨靈神":"art/sf-juling.webp","四大天王":"art/sf-sitian.webp"};
const ST_AV={"孫悟空":CH_AV.wk,"豬八戒":CH_AV.bj,"沙悟淨":CH_AV.ss,"白龍馬":CH_AV.bl};
const stPortrait=(who,face)=>{ /* face：台詞第三格標的唐僧表情（happy／frown／sweat／cry），沒標就用開心 */
  if(!who)return null;
  if(who==="唐僧"||who==="唐三藏")return {ally:1,html:`<img class="full" src="art/ts-${TS_FACE.includes(face)?face:"happy"}.webp" alt="">`};
  if(ST_AV[who])return {ally:1,html:`<img class="full" src="${ST_AV[who]}" alt="">`};
  const d=ST_PF[who];if(!d)return null;
  const [ar,cx,y,sz]=d,h=1e4/sz,w=h*ar,ally=Object.values(SF).some(f=>f.n===who);
  return {ally,html:`<img src="${ST_PF_IMG[who]}" alt="" style="height:${h.toFixed(1)}%;width:${w.toFixed(1)}%;left:${(50-cx/100*w).toFixed(1)}%;top:${(-y*100/sz).toFixed(1)}%">`};
};
const story=lines=>new Promise(res=>{
  if(!lines||!lines.length)return res();
  bgm(storyMood||"story");storyMood="";
  let i=0;const ov=$("story");
  const show=()=>{const [who,t,face]=lines[i];$("st-who").textContent=who||"旁白";$("st-who").classList.toggle("nar",!who);$("st-t").textContent=t;
    const pf=stPortrait(who,face),box=ov.querySelector(".stin"),el=$("st-pf");box.className="stin "+(pf?(pf.ally?"ally":"foe"):"nopf");el.innerHTML=pf?pf.html:"";el.style.animation="none";void el.offsetWidth;el.style.animation="";$("st-next").textContent=i<lines.length-1?"下一句 ▸":"繼續 ▸"};
  const next=()=>{i++;if(i>=lines.length){ov.classList.remove("on");res()}else show()};
  $("st-next").onclick=next;$("st-skip").onclick=()=>{ov.classList.remove("on");res()};
  show();ov.classList.add("on");$("st-next").focus();
});

/* ---------- 地圖 ---------- */
/* 換卷的第一關要有上一卷的通關之證（已經打過下一卷的舊紀錄照樣開著） */
const unlocked=i=>{if(i===0)return true;const s=STAGES[i],pv=STAGES[i-1];if(!save.cleared[pv.id])return false;
  if(s.vol!==pv.vol)return !!sealOf(pv.vol)||volStages(s.vol).some(x=>save.cleared[x.id]);return true};
const volOpen=v=>{const i=STAGES.findIndex(s=>s.vol===v);return i>=0&&unlocked(i)};
let mapVol=1;
const nanDone=()=>STAGES.reduce((n,s)=>n+(save.cleared[s.id]?s.nan[1]-s.nan[0]+1:0),0);
const MAP_POS=[[12,58],[31,60],[50,61],[69,55],[88,49]]; /* 長卷 map-scroll.webp 路上的五個空地（左、上 %） */
const mapSeals=(op,st)=>op?`<span class="mseals" role="img" aria-label="${st} / 3 顆星">${[0,1,2].map(i=>`<i class="${i<st?"on":""}"></i>`).join("")}</span>`:'<span class="mseals" aria-label="未開放"></span>';
const trialRow=(v,pos=[88,49],canCur=false)=>{const op=trialOpen(v),st=sealOf(v),cur=canCur&&op&&!st;
  return `<button class="stg trial${cur?" cur":""}" data-trial="${v}" ${op?"":"disabled"} style="left:${pos[0]}%;top:${pos[1]}%" title="${op?"隨機 2 隻本卷魔王・打贏得通關之證":"本卷關卡全部過關後開放"}"><span class="mnode trial${op?"":" lock"}"><i>試</i></span><span class="nan">卷末</span><b>卷末試煉</b><span class="bn">${op?"隨機兩隻本卷魔王":"全部過關後開放"}</span>${mapSeals(op,st)}</button>`};
/* ---------- 大廳（2026-11-30）：返回按鈕依「從哪裡打開」回大廳或地圖 ---------- */
let retHub="map";
/* 2026-12-09 使用者：返回鈕上下都要有，清單一長才不用捲到最底。底部原本的鈕不動，右上角再放一顆一樣的（按下去等於按底部那顆）。
   底部那顆一打開就看得到時，右上角不顯示（同一功能不在畫面上重複）；要捲動才看得到時才出現。 */
{const TOPBACK=[["map","map-lobby"],["journal","journal-close"],["book","book-close"],["lab","lab-close"],["bankov","bk-close"],["sfov","sf-close"],["dex","dex-close"],["feats","feats-close"],["tch","tc-close"],["team","tm-back"],["buffov","buff-close"]];
 const fitTop=(ov,id)=>{const o=$(ov),b=$(id),t=$(id+"-top");if(!o||!b||!t)return;if(!o.classList.contains("on")){t.hidden=true;return}
   const r=b.getBoundingClientRect();let need=r.bottom>innerHeight+1||r.top<0;
   for(let e=b.parentElement;e&&!need&&e!==document.body;e=e.parentElement){if(e.scrollHeight>e.clientHeight+1&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)){const q=e.getBoundingClientRect();if(r.bottom>q.bottom+1)need=true}}
   if(t.hidden!==!need)t.hidden=!need};
 TOPBACK.forEach(([ov,id])=>{const b=$(id),o=$(ov),p=o&&o.querySelector(".panel");if(!b||!p||$(id+"-top"))return;
  const t=document.createElement("button");t.type="button";t.className="go2 topback";t.id=id+"-top";t.hidden=true;if(b.hasAttribute("data-back"))t.setAttribute("data-back","");
  t.textContent=b.textContent;t.onclick=()=>b.click();p.prepend(t);
  new MutationObserver(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>fitTop(ov,id)))).observe(o,{attributes:true,attributeFilter:["class"]});
  new MutationObserver(ms=>{if(ms.some(m=>m.target!==t))requestAnimationFrame(()=>fitTop(ov,id))}).observe(p,{childList:true,subtree:true,attributes:true,attributeFilter:["hidden"]})});
 addEventListener("resize",()=>TOPBACK.forEach(([ov,id])=>fitTop(ov,id)));}
const setRet=h=>{retHub=h;document.querySelectorAll("[data-back]").forEach(b=>b.textContent=h==="lobby"?"返回大廳":"返回地圖")};
const goBack=()=>retHub==="lobby"?openLobby():openMap();
const nextStage=()=>{
  for(let i=0;i<STAGES.length;i++){const s=STAGES[i];if(save.cleared[s.id])continue;
    if(unlocked(i))return s;const v=STAGES[i-1]&&STAGES[i-1].vol;return v&&trialOpen(v)&&!sealOf(v)?makeTrial(v):null}
  const lv=STAGES[STAGES.length-1].vol;return trialOpen(lv)&&!sealOf(lv)?makeTrial(lv):null};
const LB_AV={wk:"av-wukong",bj:"av-bajie",ss:"av-shaseng",bl:"av-bailongma"};
let lbLines=[],lbLi=0;
const openLobby=()=>{
  jieSel={lv:0,id:""};
  relic?.leave();
  if(cloud.expired)setTimeout(relogin,0);
  loadViewImages("lobby");journeyUI?.status();
  setRet("lobby");stage=null;bgm("lobby");$("lb-who").textContent=cloudReady()?cloud.user.displayName:"取經人";applyRoleUI();
  const n=nanDone(),nx=nextStage(),m=CH[pickMain]||CH.wk,mk=CH[pickMain]?pickMain:"wk",eq=save.sf&&save.sf.eq&&sfOpen(save.sf.eq)?save.sf.eq:"";
  const capN=Object.keys(BOSS).filter(k=>save.caught[k]).length,sfN=Object.keys(SF).filter(sfOpen).length,wn=Object.keys(save.wrong||{}).length;
  $("lb-bg").style.backgroundImage=`url(${nx?nx.bg:"art/bg-huaguo.webp"})`;
  $("lb-av").src=`art/${LB_AV[mk]}.webp`;$("lb-tab-av").src=jrSkin(mk).img||m.img;$("lb-tab-map").src=nx?nx.bg:"art/bg-huaguo.webp";
  $("lb-nan").textContent=`第 ${n}／81 難`;$("lb-bar").style.width=(n/81*100)+"%";
  $("lb-dan").textContent=save.dan||0;$("lb-cap").textContent=`收服 ${capN}／${Object.keys(BOSS).length}`;$("lb-sf").textContent=`神佛 ${sfN}／${Object.keys(SF).length}`;
  $("lb-book-b").textContent=wn?`還有 ${wn} 題`:"目前沒有錯題";
  const bk=$("lb-book");let d=bk.querySelector(".lb-dot");if(wn){if(!d){d=document.createElement("span");d.className="lb-dot";bk.appendChild(d)}d.textContent=wn}else if(d)d.remove();
  {const sb=document.querySelector('.lb-tab[data-go="sf"]'),sp=sfSpare();let sd=sb&&sb.querySelector(".lb-dot");if(sb){if(sp){if(!sd){sd=document.createElement("span");sd.className="lb-dot";sb.prepend(sd)}sd.textContent="慧"+sp;sb.title=`還有 ${sp} 點慧根沒用`}else if(sd){sd.remove();sb.removeAttribute("title")}}} /* 2026-12-09 慧根沒用完：神佛譜入口紅點 */
  $("lb-hero").src=jrSkin(mk).img||m.img;$("lb-hero").alt=m.n;
  $("lb-deity").hidden=!eq;if(eq)$("lb-deity").src=`art/sf-${eq}.webp`;
  $("lb-name").innerHTML=m.n+(eq?`<em>加持：${SF[eq].n}</em>`:"");
  $("lb-go-s").textContent=n?"繼續取經":"開始取經";
  $("lb-go-p").innerHTML=nx?(nx.trial?`下一關：<em>${nx.name}</em>`:`下一關：第 ${nx.nan[0]===nx.nan[1]?nx.nan[0]:nx.nan[0]+"～"+nx.nan[1]} 難・<em>${nx.name}</em>`):"八十一難全部圓滿！到取經路重玩";
  lbLines=[nx?`下一關是${nx.name}，出發吧！`:"八十一難都走完了，了不起！",wn?`錯題本還有 ${wn} 題，有空複習一下！`:"答對越多題，打起來越輕鬆！",eq?`有${SF[eq].n}加持，安心上路！`:"打贏卷末試煉，神佛就會來加持！","點底下的「編隊」可以換主角和隊友。"];
  lbLi=0;$("lb-bub").textContent=lbLines[0];fuLobbyNews();
  document.querySelectorAll(".lb-tab").forEach(t=>t.toggleAttribute("aria-current",t.dataset.go==="lobby"));
  document.querySelectorAll(".lb-tab[aria-current]").forEach(t=>t.setAttribute("aria-current","page"));
  if(typeof dyLobby==="function")dyLobby(); /* 今日一難入口（daily.js） */
  if(typeof twLobby==="function")twLobby(); /* 鎮妖塔入口與稱號（tower.js） */
  $("lobby").classList.add("on");$("lb-go").focus({preventScroll:true});
  coach("lobby");
};
const leaveLobby=()=>$("lobby").classList.remove("on");
document.querySelectorAll("[data-bgm]").forEach(b=>b.onclick=e=>{e.stopPropagation();bgmCycle()});bgmSet(bgmVol());
(()=>{const m=$("lb-motes");for(let i=0;i<22;i++){const s=document.createElement("span");s.style.left=Math.random()*100+"%";s.style.setProperty("--dx",(Math.random()*80-40)+"px");
  s.style.animationDuration=(7+Math.random()*8)+"s";s.style.animationDelay=(-Math.random()*12)+"s";const z=3+Math.random()*5;s.style.width=s.style.height=z+"px";m.appendChild(s)}})();
$("lb-hero").onclick=()=>{const h=$("lb-hero");h.classList.remove("poke");void h.offsetWidth;h.classList.add("poke");lbLi=(lbLi+1)%lbLines.length;const b=$("lb-bub");b.textContent=lbLines[lbLi];b.style.animation="none";void b.offsetWidth;b.style.animation=""};
$("lb-go").onclick=async()=>{const nx=nextStage();leaveLobby();if(!nx){openMap();return}await goStage(nx)};
$("lb-book").onclick=()=>{leaveLobby();openBook()};
/* ===== 遊戲規則：分頁說明（2026-12-02）。點分頁、上一頁／下一頁、左右鍵或手機左右滑切換 ===== */
const HELP_PAGES=[
{t:"怎麼過關",art:`<div class="hp-scene" style="background-image:url(art/bg-shuangcha.webp)"><img class="b" src="art/px-yin.webp" alt=""><img class="m1" src="art/px-xiong.webp" alt=""><img class="m2" src="art/px-pangolin.webp" alt=""><img class="m3" src="art/px-fox.webp" alt=""></div><figcaption>第 1 關：魔王、中頭目、小妖</figcaption>`,
 body:`<ul>
 <li><b>一般關卡</b>：通常是主魔王、中頭目與 2 隻小妖；部分關卡改由搭檔魔王助陣，配 1～2 隻小妖。<b>卷末試煉</b>有 2 隻魔王，沒有小妖，也不能收服。</li>
 <li>打倒或收走<b>全部敵人</b>就勝利；<b>主角倒下</b>就失敗。</li>
 <li><b>關卡考驗</b>：每關一條照原著設計的考驗，看戰場上的「考驗」小牌。</li>
 <li>出招指令、收服與防禦蓄氣要答題；道具和戰術可直接使用，不花回合。招式答錯仍打 1 下（攻擊倍率 ×${WRONG_SKILL_MULT}），合擊答錯仍有一半威力。</li>
 <li><b>答錯（含超時）</b>通常會觸發反擊、敵人補 1 格盾、隊友停手。暈眩的敵人不會反擊或補盾；彌勒「金鐃」能擋補盾，文殊「智慧」有 25% 機率保住隊友行動。</li>
 <li><b>隊伍成長</b>：每往後一卷，隊伍血量與攻擊乘上 <b>1.2 倍</b>；第 3 卷是第 1 卷的 1.44 倍。重玩前卷時依該卷倍率計算。</li>
 </ul>
 <div class="hp-ts"><img src="art/ts-happy.webp" alt=""><img src="art/ts-frown.webp" alt=""><img src="art/ts-sweat.webp" alt=""><img src="art/ts-cry.webp" alt=""><p>右上角的<b>師父</b>會看隊員倒下幾人，換成開心、皺眉、冒冷汗、大哭的表情。</p></div>`},
{t:"指令題目",art:`<img class="hp-big" src="art/atk-wukong.webp" alt=""><figcaption>答對才出招</figcaption>`,
 body:`<table class="hp-tb"><thead><tr><th>指令</th><th>題目</th></tr></thead><tbody>
 <tr><td><b>防禦蓄氣</b>、<b>收服</b></td><td>易題（鎮妖塔「只出難題」層依樓層的難題與借題規則）</td></tr>
 <tr><td><b>揭露弱點</b>、<b>神佛法術</b></td><td>中題</td></tr>
 <tr><td><b>招式</b></td><td>中題（蓄滿 3 格改難題）</td></tr>
 <tr><td><b>絕技</b>、<b>雙人合體技</b>、<b>全隊合擊</b></td><td>難題</td></tr></tbody></table>
 <ul>
 <li>戰鬥題庫整輪抽完才重複。先抽同難度的新題，再借其他難度沒抽過的題；答題畫面會標示借用的難度。</li>
 <li>鎮妖塔的「只出難題」層在可用範圍有難題時，只從難題抽。可用範圍完全沒有難題時，才在同一範圍借用其他難度。</li>
 <li>純文字題每次出題都會重新排列選項，解析的選項代號會配合本次順序。圖上有選項代號時，按鈕會對照原圖。</li>
 <li><b>招式</b>可以打穿任何盾，打中弱點屬性傷害更高。</li>
 <li><b>揭露弱點</b>：答對通常揭露 1 個，裝備太陰星君的「清輝」可多揭露 1 個。蓄力至少 1 格可看穿全部，並按蓄力格數追擊。有這隻魔王的典故題時優先出題；鎮妖塔指定單元或只出難題時依樓層規則。</li>
 <li><b>雙人合體技</b>：主角與指定隊友同時上場，集滿 3 格能量可從「絕技」選用。答對難題後消耗搭檔本回合的行動，每場成功施放一次。答錯耗氣且可能遭反擊，下次集滿能量仍可重試。</li>
 ${Object.values(DUO).map(d=>`<li><b>${d.n}（${d.pair.map(id=>CH[id].s).join("＋")}）</b>：${d.d}</li>`).join("")}
 </ul>`},
{t:"蓄力破防",art:`<img class="hp-big" src="art/fx-brk.webp" alt=""><figcaption>盾歸零就破防</figcaption>`,
 body:`<ul>
 <li><b>蓄力</b>：先點選單下方的圓點，再選指令，會用掉那幾格能量（答錯也照扣）。</li>
 <li><b>防禦蓄氣</b>：按蓄力列右側的按鈕，花掉主角這回合的行動。答對後，本回合主角受到的妖怪攻擊傷害減半，能量 +1（最多 3 格），隊友照常行動。已選的蓄力格數會取消，原有能量保留。答錯或超時會觸發一般答錯懲罰。</li>
 <li><b>招式</b>蓄幾格就多打幾下，蓄滿 3 格連打 4 下、改答難題。<b>揭露弱點</b>看穿弱點後，再追擊蓄力的格數下。</li>
 <li><b>破防</b>：妖氣盾歸零，妖怪會暈眩、受到雙倍傷害。一般關卡的隊友普攻通常會留最後一格盾。悟空準備破盾後的接續攻擊、白龍馬「掙韁救主」與卷末試煉的隊友攻擊可以削掉最後一格。</li>
 <li><b>士氣</b>：0～10。一般招式答對 +2、答錯 −2，揭露弱點答對 +1、答錯 −1。士氣影響隊友的普通攻擊：士氣 5 是原本的 100%，每多 1 點 +8%、每少 1 點 −8%（士氣 10 是 +40%，士氣 0 是 −40%）。士氣條右邊的「隊友攻」就是目前的加成。</li>
 <li><b>大招預告</b>：魔王要放大招前會顯示「下回合：招式名」。這時打破牠的盾，或用定身符，就能打斷大招。</li>
 </ul>`},
{t:"小妖魔王",art:`<div class="hp-trio"><figure><img src="art/px-pangolin.webp" alt=""><b>盾兵</b></figure><figure><img src="art/px-fox.webp" alt=""><b>醫妖</b></figure><figure><img src="art/px-wolf.webp" alt=""><b>狼兵</b></figure></div>`,
 body:`<ul>
 <li><b>盾兵</b>替魔王補妖氣盾，<b>醫妖</b>替魔王補血，<b>狼兵</b>會打斷你的蓄力。先打誰，你決定。</li>
 <li><b>四種戰術</b>　在「道具・戰術」切換，不花回合，選好後每場都沿用。<b>集火</b>（預設）：隊友跟隨主角目前目標。其他三種由隊友自己挑目標。<b>全力進攻</b>：隊友攻擊 ×1.3，我方受傷 ×1.2。<b>保護我</b>：我方受傷 ×0.8。這兩種的隊友先打破盾中的敵人，再打自己剋得到的，最後打血最少的。<b>專心破盾</b>：隊友先打還有妖氣盾的敵人，優先挑自己削得動的，同樣條件先打魔王。</li>
 <li><b>換目標</b>　輪到你時點選敵人就能換目標。選「集火」時，隊友單體攻擊也會跟著打，目標倒下就一起轉攻下一隻。不論哪種戰術，隊友都會替可收服的魔王留下最後 1 點血。</li>
 <li><b>魔王召喚</b>　連續 2 回合結束時都沒有小妖，魔王會叫回 1 隻滿血滿盾的小妖。第 26 關只需 1 回合。每次擊倒都能得到妖丹，吹走不掉妖丹。卷末試煉不召喚。</li>
 <li>卷末試煉沒有小妖。</li>
 </ul>`},
{t:"師徒四人",art:`<div class="hp-four"><img src="art/av-wukong.webp" alt=""><img src="art/av-bajie.webp" alt=""><img src="art/av-shaseng.webp" alt=""><img src="art/av-bailongma.webp" alt=""></div><figcaption>主角、隊友各有被動</figcaption>`,
 body:`<p class="hp-note"><b>主角被動</b>只有當主角時發動；<b>隊友被動</b>當隊友時發動；<b>絕技</b>要能量全滿 3 格、答對難題，會用掉全部能量。</p>
 <div class="hp-cards">
 <section><h4><img src="art/av-wukong.webp" alt="">悟空</h4><p><b>主角「火眼金睛」</b>開戰隨機看穿魔王 1 個弱點，打中弱點傷害再 +10%；最大血量 +20%。</p><p><b>隊友「護師心切」</b>主角被攻擊時 20% 機率幫忙架開（每場 3 次）。</p><p><b>絕技「七十二變」</b>分身攻擊所有敵人（每隻 2 倍傷害）、每隻削 1 格盾。</p></section>
 <section><h4><img src="art/av-bajie.webp" alt="">八戒</h4><p><b>主角「皮糙肉厚」</b>受傷減 15%，每打倒一隻妖怪回 8% 血。</p><p><b>隊友「天蓬元帥」</b>開戰全隊血量 +8%。</p><p><b>絕技「鐵壁招架」</b>2 回合內敵人只能打他、傷害剩 4 成，還會全力反打。</p></section>
 <section><h4><img src="art/av-shaseng.webp" alt="">沙僧</h4><p><b>主角「任勞任怨」</b>士氣不低於 3、答錯被反擊傷害減 30%；使用原本要求中題或難題的指令並答對時，替血量比例最低的隊員補 5% 最大血量（每回合最多 1 次）。</p><p><b>隊友</b>一般補血回 20%；「捲簾護駕」主角血量低於 40% 時優先救援，回 30%。</p><p><b>絕技「捲簾護體」</b>全隊回 40% 最大血量，含當回合 2 回合減傷 15%。</p></section>
 <section><h4><img src="art/av-bailongma.webp" alt="">龍馬</h4><p><b>主角「乘風破陣」</b>開戰能量多 1 格、最大血量 +10%；自己答對後用招式或絕技讓魔王破防或打斷大招，回 1 格能量（每回合最多 1 次）。「踏浪突襲」攻擊蓄力中的魔王，額外削 1 格盾。</p><p><b>隊友「腳力千里」</b>開戰主角能量 +1。</p><p><b>絕技「龍馬精神」</b>衝撞所有敵人（每隻 1.4 倍傷害）、每隻削 1 格盾、打斷大招、士氣 +2。</p></section>
 </div>
 <p><b>隊友接續反應</b>　每位隊友每場各能接續一次，第二段在下次能行動時發動。</p>
 <ul>
 <li><b>悟空</b>　主角低於 30% 血、魔王與小妖都在場時，有 25% 機率準備破盾。下次命中魔王時削 1 格盾，若打的是小妖就用掉這次機會。</li>
 <li><b>八戒</b>　士氣越低越容易偷懶。第一次偷懶後，下次照常行動，符合保護條件時會護隊。</li>
 <li><b>沙悟淨</b>　魔王蓄力且隊伍無需補血時，有 25% 機率引敵落空。下次照常行動，士氣 +2。</li>
 <li><b>白龍馬</b>　帶盾的魔王把主角從至少 25% 血打到低於 25%、主角仍存活時，白龍馬可掙韁削牠 1 格盾，自己下次休息一次。</li>
 </ul>`},
{t:"收服妖怪",art:`<img class="hp-big" src="art/gourd.webp" alt=""><figcaption>紫金葫蘆</figcaption>`,
 body:`<ul>
 <li><b>收服</b>：魔王血量剩 <b>20% 以下</b>，就能按「收服」拿出紫金葫蘆，答對一題易題就有機會收進葫蘆。</li>
 <li>魔王血量越少越容易收：剛到 20% 時 <b>60%</b>、快沒血時接近 <b>80%</b>、只剩 1 滴血時 <b>85%</b>（按鈕上會顯示機率）。<b>失敗</b>時魔王會掙脫並回復 5% 血。</li>
 <li>隊友不會搶著打死還沒收服的魔王，但你自己的攻擊會。</li>
 <li><b>熟練度</b>：收服的妖怪帶上場，打贏時牠還站著，就累積 1 場「同行」；每 <b>10 場</b>升一顆星，最高 3 星。每顆星血量和攻擊 +10%。</li>
 <li><b>妖怪覺醒</b>：已收服的妖怪，如果又在籤筒抽到牠的魔王卡，就會<b>覺醒</b>，多一顆金色的覺醒星 ✦：血量和攻擊再 +10%、反叛率再少 5%。等牠的反叛率降到 <b>0%</b>，開戰時才會說一句覺醒台詞。</li>
 <li><b>異色魔王</b>：重打已通關的一般關卡，每次開戰有 ${shinyPercent} 機率遇到異色魔王（第一～八卷每隻魔王都有）。卷末試煉與鎮妖塔不會出現。異色版有專屬配色與原著法寶招，打倒多 3 顆妖丹；收服過一般版也能再收服異色版，帶上場時用異色的樣子，選角時按「改用原色」可以換回來（只換外觀，數值一樣）。</li>
 <li><b>神佛開光</b>：已加入的神佛，又在籤筒抽到祂的神佛卡，就會<b>開光</b>（神佛譜卡片有金光）：請祂加持時打贏一場，道行額外 +2，比較快學會能力。</li>
 <li><b>師徒真身</b>：在籤筒抽到徒弟的仙品卡，這位徒弟就<b>現出真身</b>（戰場上腳下有金光、名字旁有「真」字）：上場時血量、攻擊 +5%；當主角時開戰能量 +1。</li>
 <li><b>窩裡反</b>：隊上帶 1、2、3 隻妖怪時，每隻妖怪的基礎反叛率分別是 15%、30%、45%。從初始 1 星起，每多 1 顆熟練度星或覺醒星，反叛率少 5 個百分點。<b>熟練度 3 星且已覺醒</b>的妖怪，反叛率固定為 0%。融合妖怪按素材較低星計算，所有原始素材均滿星覺醒才不反叛。</li>
 <li><b>妖怪被動</b>：收服的妖怪當隊友，符合條件時才發動。首次會看到專屬演出；頻繁生效的被動以短圖像與效果提示呈現。</li>
 </ul>`},
{t:"神佛加持",art:`<div class="hp-sf"><img src="art/sf-taibai.webp" alt=""><img src="art/sf-guanyin.webp" alt=""></div><figcaption>觀音先在，試煉再添神佛</figcaption>`,
 body:`<ul>
 <li><b>神佛加持</b>：觀音菩薩一開始就在；打贏一卷的卷末試煉，就有新的神佛加入（大廳「神佛譜」）。出戰前在編隊畫面選一位：有數值加成，多一個<b>法術</b>指令（答中題，用完等 3 回合）。</li>
 <li><b>全隊合擊</b>：士氣滿 10、能量滿 3 格時可發動，答難題（答錯只有一半威力）；用掉全部能量，士氣回到 5（太白金星、太乙救苦天尊加持時回到 8）。傷害＝魔王最大血量 25% × 職能（攻擊者 1.4）× 隊伍加成（每位站著的隊友 +5%、收服妖怪每顆星 +3%）× 弱點已揭露 1.2；不會直接打死還沒收服的魔王。</li>
 <li><b>道行</b>：加持中依實際題目難度計算，答對中題 +1、難題 +2，易題不加。打贏這場才算數；到 10、30、60 學會能力，放進「靈台方寸」後換別的神佛也能帶。</li>
 <li><b>神佛鎮妖</b>：帶著鎮得住牠的神佛，這隻妖怪的反叛率最高只有 <b>5%</b>。</li>
 </ul>
 <details class="hp-kin"><summary>看全部鎮妖關係</summary><dl>
 <dt>太白金星</dt><dd>寅將軍、熊山君、特處士</dd><dt>觀音菩薩</dt><dd>黑熊精、紅孩兒、靈感大王、白衣秀士、六賊、賽太歲</dd><dt>靈吉菩薩</dt><dd>黃風怪、虎先鋒</dd><dt>太上老君</dt><dd>銀角大王、獨角兕大王</dd><dt>文殊菩薩</dt><dd>青毛獅子怪</dd><dt>玉皇大帝</dt><dd>黃袍怪（奎木狼星）</dd><dt>西海龍王</dt><dd>鼉龍（外甥）、虎力大仙</dd><dt>昴日星官</dt><dd>蠍子精、百眼魔君、辟寒大王（四木禽星同屬二十八宿）</dd><dt>哪吒</dt><dd>牛魔王</dd><dt>地藏王菩薩</dt><dd>六耳獼猴、白骨精</dd><dt>二郎神</dt><dd>九頭蟲</dd><dt>彌勒佛</dt><dd>黃眉大王（敲磬童子）</dd><dt>普賢菩薩</dt><dd>黃牙白象</dd><dt>南極仙翁</dt><dd>白鹿國丈</dd><dt>托塔李天王</dt><dd>地湧夫人（義女）</dd><dt>太乙救苦天尊</dt><dd>九靈元聖</dd><dt>太陰星君</dt><dd>玉兔精</dd>
 </dl></details>`},
{t:"道具成長",art:`<div class="hp-items"><i style="--x:0"></i><i style="--x:1"></i><i style="--x:2"></i><i style="--x:3"></i></div><figcaption>妖丹買道具</figcaption>`,
 body:`<ul>
 <li><b>妖丹與煉丹爐</b>：打倒妖怪會掉妖丹，回大廳到「煉丹」直接購買九種道具，每種最多 10 件。</li>
 <li>戰鬥中從「道具・戰術」使用，<b>每回合 1 件</b>（裝備「八卦爐」後 2 件），整場不限件數。使用不用答題、也不花回合，用完還能接著出招。人參果補全隊 30% 血、不復活；芭蕉扇吹離所有小妖、不掉妖丹。這兩種每場各限 1 次。定風丹有效時也會保護合擊後的士氣下降。</li>
 <li><b>救命毫毛</b>：悟空還能施救時，主角倒下會立刻被救起。和原著第 15 回觀音給的一樣有三根，每場 3 次，但越救越少：第一根回一半血、第二根回 25%、第三根回 10%。裝備「八九玄功」後每根多回 15%；裝備「韋陀天尊」後沒帶悟空也能用。</li>
 <li><b>主角天賦</b>：第一關首次通關得 1 點，每卷試煉首次通關再得 1 點，最多 9 點。到「編隊」選主角再按「天賦」，戰技、護持、本命各 3 層，依序花 1／2／3 點；每位主角各自記住，可以免費重置。只有當場主角生效。</li>
 </ul>`},
{t:"今日一難",art:`<img class="hp-big" src="art/map-seal-on.webp" alt=""><figcaption>每天打完蓋一個章</figcaption>`,
 body:()=>`<ul>
 <li><b>每天一難</b>：大廳「出發」上方進入。每天（台北時間 0:00 換）一隻妖怪，大家遇到的都一樣，最多 5 題，把牠的血打光就贏。不用先過關，也不需要編隊。</li>
 <li><b>出手</b>：<b>穩紮穩打</b>答易題，基本傷害 ${DY_BASE.e}；<b>全力一擊</b>答難題，基本傷害 ${DY_BASE.h}。該難度沒有新題時會借其他難度，傷害照選的招式算。答錯（含超時）沒有傷害，題目收進錯題本。隊伍等級、天賦、神佛加持不影響傷害。</li>
 <li><b>蓋章</b>：答完 5 題還沒打倒，蓋「到」章，得 <b>${DY_GAIN.done} 妖丹</b>；5 題內打倒妖怪就蓋「勝」章，再加 <b>${DY_GAIN.win} 妖丹</b>（共 ${DY_GAIN.done+DY_GAIN.win}）。蓋「到」當天可以再挑戰，打倒就補 ${DY_GAIN.win} 妖丹、換成「勝」章。已經是「勝」章再練，不會重複給獎。中途離開不蓋章。</li>
 <li><b>集章獎勵</b>：「到」和「勝」都算一個章，漏一天不歸零，每月 1 日換新日曆。${DY_MILES.map(([n,x])=>`${n} 個章 ${x}`).join("、")}。</li>
 </ul>
 <table class="hp-tb"><thead><tr><th>妖怪</th><th>規則</th></tr></thead><tbody>${DY_IDS.map(k=>`<tr><td><b>${BOSS[k].n}</b>（${DY_FOES[k].hp} 血）</td><td>${DY_FOES[k].t}：${DY_FOES[k].d}</td></tr>`).join("")}</tbody></table>`},
{t:"評星細節",art:`<div class="hp-stars">★★★</div><figcaption>三個條件各得 1 星</figcaption>`,
 body:`<ul>
 <li><b>三星條件</b>：打贏得 1 星，答對率達 80%、全隊未使用復活各再加 1 星。戰後結算會顯示本場達成的條件和數值。</li>
 <li><b>哪一項還沒達成</b>：在地圖點關卡，卷軸會列出最佳一場達成的條件、三星獎勵、這一關的隱藏成就和目前隊伍的羈絆，按「出發」才開始。三項要在同一場達成才有 3 顆星。</li>
 <li><b>三星獎勵</b>：主線關卡與卷末試煉各可領一次 ${FIRST_THREE_STAR_DAN} 顆妖丹。指定關卡達成三星後，還能在地圖的「取經手記」重讀原著情節。</li>
 <li>主角或隊友只要實際復活過，就拿不到復活那顆星（包含救命毫毛、楊柳甘露、觀音「救苦」、太乙「慈航」）。只有補血、沒救起倒下隊員，或保住 1 滴血的效果，不算復活。</li>
 <li><b>錯題本</b>：答錯的題目會自動收進錯題本，戰鬥結束也會列出正解。到錯題本練習，答對就畫掉，每題得 <b>2 顆妖丹</b>；一輪全部答對再加 <b>3 顆</b>。</li>
 <li><b>持續回合</b>：持續效果含施放當回合，標示 2 回合就是當回合加下一回合。</li>
 <li><b>雙魔王試煉</b>：開場看穿弱點及削魔王盾會影響兩隻；單體法術與合擊優先影響選中的魔王。減傷、架開與閃避也適用魔王大招與答錯反擊；八戒鐵壁會把全體攻擊擋成只打中八戒一次。</li>
 </ul>`}];
HELP_PAGES.push({t:"取經奇遇",art:"",body:`<p>從大廳「奇遇」或地圖「取經奇遇」進入。</p>
 <ul><li><b>心魔降臨</b>　每訂正 5 道不同錯題，依序解鎖八戒、沙悟淨、白龍馬、悟空。歷史訂正也算，同一題只計一次造型進度。</li>
 <li><b>妖怪遠征隊</b>　派 3 隻閒置的主線妖怪。普通主線、錯題訂正與遠征練習答對都能前進。火焰山、通天河、廣寒宮、五莊觀各需 3、4、5、6 題。領取寶物 1 份與 6、8、10、12 顆妖丹後歸隊。每 3 份寶物可換 1 件道具：火晶石換芭蕉扇、龍宮寶物換定風丹、月華換蟠桃、人參果葉換人參果。道具每種最多持有 10 件。換裝置前請先確認已同步。</li>
 <li><b>同班偶遇</b>　學生主線勝利後按「繼續」，有 20% 機會遇到同班同學已存的隊伍。可邀一位隊員在下一場普通主線助陣一次，或揮手道別。需要連線，對方不用在線。試煉與鎮妖塔不消耗助陣。</li></ul>`});
HELP_PAGES.push({t:"記仇、羈絆與成就",art:"",body:()=>`<ul>
 <li><b>魔王會記仇</b>：主線魔王記得上次的勝負。你輸過，牠開場會嘲諷；你贏過，牠會緊張。只有台詞不同，強度不變。</li>
 <li><b>妖怪羈絆</b>：特定角色同隊出戰，開場有專屬對話，並得到攻擊 +5%、血量 +5% 或士氣 +1 其中一種。一場最多發動 1 組，融合妖怪不算。編隊畫面會顯示湊成的羈絆。</li>
 <li><b>隱藏成就</b>：在主線或節慶活動達成後才揭曉，每個送 1 支取經籤。卷末試煉、鎮妖塔和大雷音寺不計算。</li>
 <li>已揭曉的成就和羈絆線索，都在「圖鑑」的「成就與羈絆」。在地圖點關卡，也能看到那一關有沒有專屬成就。</li>
 <li><b>節慶活動</b>：全年 15 個，從跨年、春節、元宵到聖誕，各 7 天，從「奇遇」進入。元宵猜燈謎，其他活動打節慶妖怪，每隻規則不同。每天第一次猜中全部燈謎或打贏節慶妖怪，送 1 支取經籤。日期列在「圖鑑」的「成就與羈絆」。</li></ul>`});
HELP_PAGES.push({t:"影子挑戰",art:"",body:()=>`<ul>
 <li><b>進入</b>　從「取經奇遇」進入。學生登入後，會看到 3 支同班同學最後儲存的隊伍：2 支戰力和你最接近，1 支隨機；按「換一批對手」會先換成還沒看過的同學。對手由電腦操作，對方不用在線，也不會收到輸贏通知。沒有登入或班上還沒有人編隊時，可以和練習隊伍過招。</li>
 <li><b>隊伍</b>　雙方各 4 人，不足 4 人由師徒補位。妖怪依類型分工：攻擊型傷害高；破盾型幫隊友擋一擊；輔助型在有人血不到六成時補血；擾亂型讓主角下次傷害 +25%。悟空、八戒、沙僧、龍馬依序同這四種。</li>
<li><b>加成</b>　每個角色的基礎血量和攻擊固定，再加上雙方<b>各自當下</b>的加成：<ul>${SH_SRC().map(([t,d])=>`<li><b>${t}</b>　${d}</li>`).join("")}</ul></li>
 <li><b>戰力</b>　用來比較兩隊的加成高低。${shPowRule()}</li>
 <li><b>強弱標示</b>　${shPowNote()}${shPowSkip}選對手時按「戰力怎麼算」，可以看自己隊伍的算式。</li>
 <li><b>出手</b>　主角答 1 題出手，隊友接著自動出手，再換對方。點對方的人換目標。<b>招式</b>答中題，可用能量蓄力，每格多打 1 下，蓄滿 3 格改答難題。<b>絕技</b>答難題，用掉 3 格能量。<b>防禦蓄氣</b>答易題，答對全隊受傷減 4 成，並多回 1 格能量。能量每回合 +1，最多 3 格。該難度沒有新題時會借其他難度。</li>
 <li><b>答題</b>　答對時全隊這回合傷害 +15%；答錯（含超時）−15%，主角只打出半力一擊，用掉的能量不退回。答錯的題目收進錯題本。</li>
 <li><b>五行相剋</b>　金剋木、木剋土、土剋水、水剋火、火剋金，傷害 +30%。</li>
 <li><b>絕技</b>　${Object.entries(Shadow.ULT).map(([k,[n,d]])=>CH[k].s+"「"+n+"」："+d).join("；")}。</li>
 <li><b>勝負</b>　主角倒下，由下一位隊友接手答題。先打倒對方全部的人就贏；打滿 ${Shadow.ROUNDS} 回合比全隊剩餘血量，相同再比答對題數。</li>
 <li><b>獎勵</b>　每天（台北時間 0:00 換）前 ${SH_DAY} 位同學有妖丹：贏或平手 ${SH_GAIN.win}，輸 ${SH_GAIN.lose}。同一位同學每天只算第一次，之後可以繼續切磋，沒有獎勵。中途離開不計次數。影子的本事分輕鬆、相當、挑戰，獎勵相同。</li></ul>`});
HELP_PAGES.push({t:"乾坤煉妖爐",art:`<img src="art/fusion/0.webp" alt="焚天風魔">`,body:`<ul><li>第一卷試煉後開放。從大廳煉妖爐選兩隻已收服的魔王，依圖鑑提示答題，素材保留。</li><li>靈妖、仙妖、神妖分別要答對 2/3、3/4、4/5 題。最後兩式要用融合妖怪再煉，5 題全對。</li><li>異色只改外觀，選角時可切換原色與異色。機率為 5%、15%、35%（依異色素材數），第 10 次成功保證取得。</li><li>每隊限一隻，與指定魔王同行觸發共鳴。</li><li>反叛率取兩位素材較低的星級，含覺醒星。二次融合也逐層取低，素材升星後自動更新，不必重煉。融合妖怪自己的熟練度只提升血量和攻擊。班級首發依雲端首次存檔順序。</li></ul>`});
HELP_PAGES.push({t:"神兵與大雷音寺",art:"",body:`<ul>
 <li><b>兜率宮</b>　第一卷試煉通過後開放，從大廳進入。之前取得的材料會先保留。</li>
 <li><b>材料</b>　主線和大雷音寺每答對 1 題得 1 玄鐵，難題得 2。訂正錯題得靈火。打贏主線或大雷音寺守關層，得靈火和五彩神石各 1。</li>
 <li><b>鍛造</b>　每位主角各有自己的神兵，自動裝備。靈品（2 玄鐵）：主角攻擊 +4。仙品（4 玄鐵、1 靈火）：從三種流派選一種，更換免費。神品（7 玄鐵、2 靈火、1 神石）：可鑲嵌符文。混沌（12 玄鐵、3 靈火、2 神石）：解鎖覺醒。</li>
 <li><b>連對</b>　連對 3 題選一張造化，5 題得符文，7 題選金色造化。混沌神兵連對 10 題，或累積答對 12 題就會覺醒。答錯會中斷連對，已選的造化保留。造化的加成數值顯示在隊伍欄「戰術」旁邊，完整說明按「查看加成狀態」。神兵追擊會替敵人留最後 1 點血。</li>
 <li><b>造化加成對象</b>　造化<b>只加在主角身上</b>，隊友的攻擊、血量和護盾都不會增加。<ul><li><b>攻擊</b>　追擊、分身、落雷在主角答對時發動，打目前選定的敵人；隊友自己出手沒有這些傷害。</li><li><b>防護</b>　護盾、減傷、反震只在主角受到攻擊時有效。</li><li><b>回血</b>　只回復主角。「吞噬」不論誰擊倒敵人，都由主角回血。</li><li><b>全隊受惠</b>　冰封讓敵人停手一回合，拆光護盾讓敵人破防，隊友也跟著得利。</li><li><b>神兵流派另計</b>　沙悟淨「守護」流讓全隊受傷減半；白龍馬「治療」流每次答對，全隊各回 12 點血。</li></ul></li>
 <li><b>大雷音寺</b>　通過第 32 關「天竺國」後開放，樓層沒有上限，每週一換規則。過關後主角回復 10% 血量，造化和連對保留到下一層。逢 5 的樓層是單一守關魔王，逢 10 是雙魔王；過第 5 層可收藏本週外觀。戰敗、中途返回大廳或換週，都從第 1 層重來。</li>
 <li><b>班級風雲榜</b>　本週在大雷音寺答滿 10 題才列入正確率。全班本週合計答對 1,000 題，每位同學可以領 3 顆五彩神石。</li></ul>`});
HELP_PAGES.push({t:"再劫難度",art:"",body:()=>`<ul>
 <li><b>開放</b>　通過第八卷試煉後，在地圖點任何一關或卷末試煉，都能在卷軸選「再劫」。不選就是原本的難度。</li>
 <li><b>三種難度</b>　敵人變強，入場要花妖丹：</li></ul>
 <table class="hp-tb"><thead><tr><th>難度</th><th>敵人血量</th><th>敵人攻擊</th><th>入場妖丹</th></tr></thead><tbody>${JIE.map(j=>`<tr><td><b>${j.n}</b></td><td>×${j.hp}</td><td>×${j.atk}</td><td>${j.fee} 顆</td></tr>`).join("")}</tbody></table>
 <ul><li><b>入場費</b>　按「出戰」開打時才收。打輸、中途返回大廳都不退；再戰一次要再付一次。妖丹不夠就不能選。</li>
 <li><b>獎勵</b>　妖丹、三星、收服、同行場數和隱藏成就跟原本難度一樣，不會多給戰力。</li>
 <li><b>稱號</b>　在 ${JIE_NEED} 個不同的關卡打贏：${JIE.map(j=>`${j.n}得「${j.title}」`).join("，")}。打贏較高的難度，較低的也算過關。稱號可在「籤筒」的收藏冊更換。</li>
 <li>卷軸會顯示每一關打贏過的最高難度。鎮妖塔、大雷音寺和今日一難沒有再劫。</li></ul>`});
HELP_PAGES.push({t:"新手教學",body:()=>Object.values(TUT)
  .filter(entry=>!entry.staff||cloudReady()&&cloud.user.role==="teacher")
  .map(entry=>`<details><summary>${esc(entry.t)}</summary><p>${esc(entry.d)}</p></details>`).join("")});
let helpCur=0;

const showHelp=i=>{helpCur=Math.max(0,Math.min(HELP_PAGES.length-1,i));const p=HELP_PAGES[helpCur],pg=$("hp-page");
  pg.innerHTML=`${p.art?`<figure>${p.art}</figure>`:""}<div class="hp-text"><h3>${p.t}</h3>${typeof p.body==="function"?p.body():p.body}</div>`;pg.scrollTop=0;pg.setAttribute("aria-labelledby","hp-t"+helpCur);
  $("hp-tabs").querySelectorAll("button").forEach((b,j)=>{b.setAttribute("aria-selected",j===helpCur);b.tabIndex=j===helpCur?0:-1;if(j===helpCur&&$("help").classList.contains("on"))b.scrollIntoView({block:"nearest",inline:"center"})});
  $("hp-cnt").textContent=`${helpCur+1}／${HELP_PAGES.length}`;$("hp-prev").disabled=helpCur===0;$("hp-next").disabled=helpCur===HELP_PAGES.length-1};
const openHelp=()=>{$("help").classList.add("on");showHelp(helpCur)};
$("hp-tabs").innerHTML=HELP_PAGES.map((p,i)=>`<button type="button" role="tab" id="hp-t${i}" aria-controls="hp-page" data-i="${i}"><span>${i+1}</span>${p.t}</button>`).join("");
$("hp-tabs").onclick=e=>{const b=e.target.closest("button");if(b)showHelp(+b.dataset.i)};
$("hp-tutorials").onclick=()=>{showHelp(HELP_PAGES.findIndex(p=>p.t==="新手教學"));$("hp-t"+helpCur).focus({preventScroll:true})};
$("hp-prev").onclick=()=>showHelp(helpCur-1);$("hp-next").onclick=()=>showHelp(helpCur+1);$("hp-close").onclick=()=>$("help").classList.remove("on");
$("help").addEventListener("keydown",e=>{if(e.target.closest("summary"))return;if(e.key==="ArrowRight"){showHelp(helpCur+1);e.preventDefault()}else if(e.key==="ArrowLeft"){showHelp(helpCur-1);e.preventDefault()}});
{let tx=null,ty=0;$("help").addEventListener("touchstart",e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
 $("help").addEventListener("touchend",e=>{if(tx==null)return;const t=e.changedTouches[0],dx=t.clientX-tx,dy=t.clientY-ty;tx=null;if(e.target.closest(".hp-tabs"))return;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)showHelp(helpCur+(dx<0?1:-1))})}
showHelp(0);
$("map-help").onclick=openHelp;
$("lb-help").onclick=openHelp;
let journalFrom=null;
function openJournal(from,id){
  journalFrom=from;
  $(from).classList.remove("on");
  const list=$("journal-list");
  list.innerHTML=STAGES.filter(s=>JOURNAL[s.id]).map(s=>{
    const entry=JOURNAL[s.id];
    if(save.cleared[s.id]!==3)return `<div class="journal-entry journal-locked"><b>${esc(s.name)}</b><span>三星後解鎖</span></div>`;
    const scenes=entry.scenes.map(([chapter,heading,quote,context])=>{
      const source=`https://zh.wikisource.org/zh-hant/西遊記/第${String(chapter).padStart(3,"0")}回`;
      return `<section class="journal-scene"><h4>${esc(heading)}</h4><p>${esc(context)}</p>
        <blockquote cite="${source}">${esc(quote)}</blockquote>
        <a href="${source}" target="_blank" rel="noopener noreferrer">第 ${chapter} 回原文（新分頁）</a></section>`;
    }).join("");
    return `<details class="journal-entry"${s.id===id?" open":""}>
      <summary id="journal-stage-${s.id}">${esc(s.name)}<span>${esc(entry.chapter)}</span></summary>
      <h3>${esc(entry.title)}</h3>${scenes}<p class="journal-prompt">${esc(entry.prompt)}</p></details>`;
  }).join("");
  $("journal").classList.add("on");list.scrollTop=0;
  (id&&$(`journal-stage-${id}`)||$("journal-close")).focus();
  coach("journal");
}
$("map-journal").onclick=()=>openJournal("map");
$("journal-close").onclick=()=>{
  if(!journalFrom)return;
  $("journal").classList.remove("on");$(journalFrom).classList.add("on");
  $(journalFrom==="end"?"e-journal":"map-journal").focus({preventScroll:true});journalFrom=null;
};
$("journal").addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();$("journal-close").click()}
  if(e.key!=="Tab")return;
  const controls=[...$("journal-list").querySelectorAll("summary"),$("journal-close")];
  const edge=e.shiftKey?controls[0]:controls.at(-1);
  if(document.activeElement===edge){e.preventDefault();(e.shiftKey?controls.at(-1):controls[0]).focus()}
});
document.querySelectorAll(".lb-tab").forEach(t=>t.onclick=async()=>{const g=t.dataset.go;if(g==="lobby")return;
  document.querySelectorAll(".lb-tab").forEach(x=>x.removeAttribute("aria-current"));t.setAttribute("aria-current","page");
  leaveLobby();
  if(g==="map")openMap();else if(g==="lab")openLab();else if(g==="sf")openSf();else if(g==="dex")openDex();
  else if(g==="journey")journeyUI.home();else if(g==="team")openParty();else if(g==="fusion")fuEnter();else if(g==="gacha")openGacha()});
$("map-lobby").onclick=()=>{$("map").classList.remove("on");openLobby()};

/* ---------- 獨立編隊畫面（2026-11-30 使用者：大廳的「編隊」不要跟關卡一樣，要單獨的介面） ----------
   上方五格（主角、隊友×3、神佛）→ 點格子選位置 → 下方名單挑人；自動記住，出戰時的編隊會預先帶入 */
let ptSlot="main",ptTab="ch";
const ptFill=()=>{pickAllies=fuCleanTeam(pickAllies);
  for(const id of Object.keys(CH))if(pickAllies.length<3&&id!==pickMain&&!pickAllies.includes(id))pickAllies.push(id)};
const ptSave=saveTeam;
const ptEq=()=>save.sf.eq&&sfOpen(save.sf.eq)?save.sf.eq:"";
const ptSlotHtml=(id,lab,key,crown,risk=0)=>{const u=crown?talentUnitOf(id):unitOf(id),rp=riskPercent(risk);return `<button class="pt-slot${rp?" pt-risk":""}" data-slot="${key}" aria-pressed="${ptSlot===key}"${rp?` aria-label="${lab}：${u.n}，可能窩裡反 ${rp}%"`:""}>${crown?'<span class="pt-crown">由你操作</span>':""}${rp?`<span class="pt-rsk" aria-hidden="true">⚠ 窩裡反 ${rp}%</span>`:""}<span class="lab">${lab}</span><span class="pic"><img src="${u.img}" alt="" class="${u.flip?"flip":""}"></span><span class="nm">${etag(u.e)}${u.n}</span><span class="st">血 ${u.max}・攻 ${u.atk}</span></button>`};
const ptInfo=()=>{let h="";
  if(ptSlot==="sf"){const k=ptEq();
    if(!k)h=`<h3>不加持</h3><div class="sub">選一位神佛，主角會得到加成，還多一個「法術」指令。</div>`;
    else{const s=SF[k],kin=Object.keys(SF_KIN).filter(id=>SF_KIN[id][0]===k).map(id=>save.caught[id]?BOSS[id].n:"？？？");
      h=`<h3>${s.n} ${sfTag(s.r)}</h3><div class="sub">道行 ${sfDao(k)} / ${SF_MAX}</div><dl><dt>開光</dt><dd>${sfLit(k)?`<b class="awk-on">光 已開光</b>：加持時打贏一場，道行額外 +2`:`在籤筒抽到「${s.n}」卡就會開光（加持時打贏一場，道行額外 +2）`}${sfLit(k)?`<br><button type="button" class="dxtalk" data-lit="${k}">▶ 重聽開光台詞</button>`:""}</dd><dt>加成</dt><dd>${s.bonus}</dd><dt>法術「${s.sp[0]}」</dt><dd>${s.sp[1]}</dd><dt>全隊合擊</dt><dd>${s.ult}</dd>${kin.length?`<dt>鎮妖</dt><dd>${kin.join("、")}：一起上場時反叛率最高 5%</dd>`:""}</dl>`}}
  else{const id=ptSlot==="main"?pickMain:pickAllies[+ptSlot],u=ptSlot==="main"?talentUnitOf(id):unitOf(id);
    if(u.kind==="pc"){const asMain=ptSlot==="main";
      h=`<h3>${etag(u.e)}${u.n}</h3><div class="sub">${u.role}</div><dl><dt>血量／攻擊</dt><dd>${u.max}／${u.atk}</dd><dt>真身</dt><dd>${u.zs?`<b class="awk-on">真 已現真身</b>：血量、攻擊 +5%，當主角開戰能量 +1`:`在籤筒抽到「${u.n}」仙品卡就會現出真身（血量、攻擊 +5%，當主角開戰能量 +1）`}${u.zs?`<br><button type="button" class="dxtalk" data-zs="${id}">▶ 重聽真身台詞</button>`:""}</dd>${asMain?`<dt>主角被動「${PASSIVE[id].n}」</dt><dd>${PASSIVE[id].d}</dd><dt>絕技「${SPC[id].n}」</dt><dd>${SPC[id].d}</dd>`:`<dt>隊友被動「${ALLYPV[id].n}」</dt><dd>${ALLYPV[id].d}</dd><dt>當主角時</dt><dd>被動「${PASSIVE[id].n}」、絕技「${SPC[id].n}」</dd>`}</dl>`}
    else if(fuMap.has(id))h=fuInfo(fuMap.get(id));
    else{const b=BOSS[id],st=u.mst,nm=pickAllies.filter(x=>!CH[x]).length,eq=ptEq();
      h=`<h3>${etag(u.e)}${u.n}</h3><div class="sub">${u.role}</div><dl><dt>血量／攻擊</dt><dd>${u.max}／${u.atk}</dd><dt>熟練度</dt><dd>${starStr(mstStars(b.cy))}${mstStars(b.cy)<3?`（再同行 ${bondLeft(b.cy)} 場升星）`:"（已滿）"}</dd><dt>覺醒</dt><dd>${u.awk?`<b class="awk-on">✦ 已覺醒</b>：血量、攻擊 +10%，反叛率 −5%`:`在籤筒抽到「${b.n}」卡就會覺醒（血量、攻擊 +10%，反叛率 −5%）`}</dd><dt>妖怪被動「${MPASSIVE[id].n}」</dt><dd>${MPASSIVE[id].d}</dd><dt>窩裡反</dt><dd>${pickAllies.includes(id)?`這隊帶了 ${nm} 隻妖怪，牠的反叛率 <b>${riskPercent(rateOf(id,nm,st,eq))}%</b>${kinOf(id,eq)?`（${SF[eq].n}鎮著）`:""}`:"放進隊伍後才會計算"}</dd></dl>`}}
  if(ptSlot==='main'){const tUsed=talentCost(talentBuild(pickMain)),tCap=talentCapacity(),tLeft=Math.max(0,tCap-tUsed);h+=relic?.entry(pickMain)||'';h+=`<button class="pt-back tl-entry${tLeft?" tl-left":""}" data-talents="${pickMain}">✦ 主角天賦 <b>${tUsed} / ${tCap}</b> 點 ▸${tLeft?`<span class="tl-seal">可配 ${tLeft} 點！</span>`:""}</button><p class="tl-entry-note">僅當主角生效；免費重配，各角色分別記住。</p>`;} /* 2026-12-09 使用者選 B：朱漆牌；還有點數沒配時金光呼吸＋「可配 N 點！」 */
  $("pt-info").innerHTML=h};
const ptDraw=()=>{
  const eq=ptEq();
  $("pt-slots").innerHTML=ptSlotHtml(pickMain,"主角","main",true)+pickAllies.map((id,i,a)=>ptSlotHtml(id,"隊友 "+(i+1),String(i),false,CH[id]?0:rateOf(id,a.filter(x=>!CH[x]).length,unitOf(id).mst,eq))).join("") /* 2026-12-09 使用者：會窩裡反的妖怪隊友，格子要醒目提示 */+
    `<button class="pt-slot" data-slot="sf" aria-pressed="${ptSlot==="sf"}"><span class="lab">神佛加持</span><span class="pic">${eq?`<img src="art/sf-${eq}.webp" alt="">`:'<span class="empty">＋</span>'}</span><span class="nm">${eq?SF[eq].n:"不加持"}</span><span class="st">${eq?SFR[SF[eq].r][0]:(Object.keys(SF).some(sfOpen)?"點這格選神佛":"尚未有神佛")}</span></button>`;
  const tabs=ptSlot==="main"?[["ch","師兄弟"]]:ptSlot==="sf"?[["sf","神佛"]]:[["ch","師兄弟"],["mon","妖怪"]];
  if(!tabs.some(t=>t[0]===ptTab))ptTab=tabs[0][0];
  $("pt-rt").innerHTML=tabs.map(([k,n])=>`<button class="pt-rtab" data-t="${k}" aria-pressed="${ptTab===k}">${n}</button>`).join("");
  let cards="";
  if(ptTab==="sf"){const sk=Object.keys(SF).filter(sfOpen);
    cards=sk.length?`<button class="pt-card" data-sf="" aria-pressed="${!eq}"><span style="height:64px;display:grid;place-items:center;font:900 30px 'Noto Serif TC',serif;color:rgba(243,213,138,.6)">無</span><b>不加持</b><small>&nbsp;</small></button>`+sk.map(k=>`<button class="pt-card sf" data-sf="${k}" aria-pressed="${eq===k}"><img src="art/sf-${k}.webp" alt=""><b>${SF[k].n}</b><small>${SFR[SF[k].r][0]}・道行 ${sfDao(k)}${sfLit(k)?"・光":""}</small></button>`).join(""):"<p>打贏第一卷的「卷末試煉」，太白金星就會來加持。</p>"}
  else{const ids=ptTab==="ch"?Object.keys(CH):fuParty(),cur=ptSlot==="main"?pickMain:pickAllies[+ptSlot];
    cards=ids.map(id=>{const u=unitOf(id),inT=id===pickMain?"主角":pickAllies.includes(id)?"隊伍":"",dis=ptSlot!=="main"&&(id===pickMain||fuMap.has(id)&&pickAllies.some((k,i)=>fuMap.has(k)&&i!==+ptSlot&&k!==id));
      return `<div class="lookcell"><button class="pt-card" data-id="${id}" aria-pressed="${id===cur}" ${dis?"disabled":""}>${inT&&id!==cur?`<span class="pt-in">${inT}</span>`:""}<img src="${u.img}" alt="" class="${u.flip?"flip":""}"><b>${u.n}</b><small>${u.kind==="mon"?u.type+" "+"★".repeat(u.mst-(u.awk?1:0))+(u.awk?"✦":""):etag(u.e).replace(/<[^>]+>/g,"")+"屬性"+(u.zs?"・真身":"")}</small></button>${CH[id]?"":lookBtn(id)}</div>`}).join("")||"<p>還沒有收服的妖怪。在關卡裡把魔王打到兩成血以下，按「收服」答對易題，就有機會收服。</p>"}
  $("pt-grid").innerHTML=cards;
  $("pt-grid").querySelectorAll("img").forEach(im=>im.addEventListener("error",()=>im.style.visibility="hidden",{once:true}));
  ptInfo();
  const hasWk=pickMain==="wk"||pickAllies.includes("wk")||abOn("weituo-2");
  const mons=pickAllies.filter(id=>!CH[id]);
  preloadMonsterFeats(mons);
  const atRisk=mons.filter(id=>rateOf(id,mons.length,unitOf(id).mst,eq)>0).length;
  const betrayNote=atRisk?`<span class='warn'>隊上有 ${atRisk} 隻妖怪可能窩裡反</span>`:
    mons.length?"本隊妖怪不會反叛":"全是師徒，不會窩裡反";
  $("pt-note").innerHTML=[hasWk?`救命毫毛 ${hairMax()} 根（越救越少）`:"<span class='warn'>沒帶悟空，沒有救命毫毛</span>",betrayNote].map(x=>`<span class="pt-chip">${x}</span>`).join("")}; /* 2026-12-09 移到上排標題列，「用在下一次出戰」併進標題旁的說明 */
const openParty=()=>{bgm("menu");ptFill();ptSave();ptSlot="main";ptTab="ch";const nx=nextStage();$("pt-bg").style.backgroundImage=`url(${nx?nx.bg:"art/bg-huaguo.webp"})`;ptDraw();$("party").classList.add("on");$("pt-back").focus({preventScroll:true});coach("party").then(()=>$("pt-back").focus({preventScroll:true}))};
$("pt-back").onclick=()=>{$("party").classList.remove("on");const back=partyBack;partyBack=null;if(back)back();else openLobby()};
$("pt-slots").onclick=ev=>{const b=ev.target.closest(".pt-slot");if(!b)return;ptSlot=b.dataset.slot;
  ptTab=ptSlot==="sf"?"sf":(ptSlot!=="main"&&!CH[pickAllies[+ptSlot]]?"mon":"ch");ptDraw()};
$("pt-rt").onclick=ev=>{const b=ev.target.closest(".pt-rtab");if(!b)return;ptTab=b.dataset.t;ptDraw()};
$("pt-grid").onclick=ev=>{if(lookClick(ev,ptDraw))return;const b=ev.target.closest(".pt-card");if(!b||b.disabled)return;
  if(b.dataset.sf!==undefined){save.sf.eq=b.dataset.sf;persist();ptDraw();return}
  const id=b.dataset.id;
  if(ptSlot==="main"){if(id!==pickMain){const j=pickAllies.indexOf(id);if(j>=0)pickAllies[j]=pickMain;pickMain=id;ptFill()}} /* 換主角：原主角補到他的位置 */
  else{const i=+ptSlot,j=pickAllies.indexOf(id);if(j>=0&&j!==i)[pickAllies[i],pickAllies[j]]=[pickAllies[j],pickAllies[i]];else if(j<0)pickAllies[i]=id}
  ptSave();ptDraw()};
/* 天賦只從編隊主角資訊進入；即時儲存，戰鬥中鎖定。 */
let talentHero='wk';
const talentIcon=(id,branch)=>branch==='self'?`art/av-${CH[id].fr}.webp`:`art/talent-${branch}.webp`;
let talentFitFrame=0;
const fitTalentCards=()=>{
  if(!$('talentov').classList.contains('on'))return;
  const grid=$('tl-branches'),nodes=[...grid.querySelectorAll('.tl-node')];if(!nodes.length)return;
  // 先量自然內容，再統一九格的最小高度；不裁字、不限制說明行數。
  grid.style.removeProperty('--tl-card-height');
  const height=Math.ceil(Math.max(...nodes.map(n=>n.getBoundingClientRect().height)));
  grid.style.setProperty('--tl-card-height',height+'px');
};
const queueTalentFit=()=>{if(talentFitFrame)return;talentFitFrame=requestAnimationFrame(()=>{talentFitFrame=0;fitTalentCards()})};
const drawTalents=()=>{
  const id=talentHero,b=talentBuild(id),cap=talentCapacity(),used=talentCost(b),u=talentUnitOf(id),base=unitOf(id);
  $('tl-h').textContent=CH[id].n+'的天賦';$('tl-face').src=CH[id].img;
  $('tl-count').textContent=`已取得 ${cap} / 9 點　｜　已用 ${used}　｜　可用 ${cap-used}`;
  $('tl-preview').textContent=`主角血量 ${base.max} → ${u.max}　攻擊 ${base.atk} → ${u.atk}。隊友不套用；下次出戰生效。`;
  $('tl-branches').innerHTML=Object.entries(talentBranches(id)).map(([key,branch])=>`<section class="tl-branch" aria-label="${branch.n}"><h3>${branch.n}<small>${b[key]} / 3 層</small></h3><p>${branch.d}</p><ol>${branch.nodes.map(([name,desc],i)=>{const tier=i+1,learned=b[key]>=tier,next=b[key]===i,can=next&&cap-used>=tier&&!inBattle;return `<li class="tl-node ${learned?'learned':''}"><div class="tl-node-head"><img class="tl-icon" src="${talentIcon(id,key)}" alt="" aria-hidden="true"><div class="tl-label"><span>第 ${tier} 層・${tier} 點</span><b>${name}</b></div></div><p>${desc}</p><button class="go2 tl-learn" data-branch="${key}" data-tier="${tier}" ${can?'':'disabled'}>${learned?'已學會':!next?'先學上一層':cap-used<tier?'還差 '+(tier-cap+used)+' 點':'學習・'+tier+' 點'}</button></li>`}).join('')}</ol><button class="go2 tl-refund" data-refund="${key}" ${b[key]>0&&!inBattle?'':'disabled'}>退還最高層${b[key]?'（'+b[key]+' 點）':''}</button></section>`).join('');
  $('tl-reset').disabled=used===0||inBattle;queueTalentFit();
};
const editTalent=(branch,delta)=>{
  if(inBattle||!CH[talentHero]||!['war','guard','self'].includes(branch)||![-1,1].includes(delta))return false;
  const b=talentBuild(talentHero),next=b[branch]+delta;
  if(next<0||next>3)return false;
  const updated={...b,[branch]:next};if(talentCost(updated)>talentCapacity())return false;
  save.talents[talentHero]=updated;save.talentEdited[talentHero]=Math.max(Date.now(),(save.talentEdited[talentHero]||0)+1);persist();return true;
};
const openTalents=id=>{
  if(inBattle||!CH[id])return false;
  talentHero=id;drawTalents();$('tl-msg').textContent='';$('tl-body').scrollTop=0;$('talentov').classList.add('on');queueTalentFit();$('tl-close').focus({preventScroll:true});coach('talent').then(()=>$('tl-close').focus({preventScroll:true}));return true;
};
$('pt-info').addEventListener('click',ev=>{const b=ev.target.closest('[data-talents]');if(b)openTalents(b.dataset.talents)});
/* 重聽開光／真身台詞（2026-12-06 使用者選）：神佛譜詳情與編隊詳情都有，播完游標回到按鈕 */
const replayTalk=ev=>{const b=ev.target.closest(".dxtalk[data-lit],.dxtalk[data-zs]");if(!b)return;
  const L=b.dataset.lit?litTalk(b.dataset.lit):zsTalk(b.dataset.zs);storyTop(L).then(()=>b.focus({preventScroll:true}))};
$('pt-info').addEventListener('click',replayTalk);$('sf-rows').addEventListener('click',replayTalk);
$('tl-branches').onclick=ev=>{
  const buy=ev.target.closest('[data-branch]'),refund=ev.target.closest('[data-refund]');if((!buy&&!refund)||(buy||refund).disabled)return;
  const branch=buy?buy.dataset.branch:refund.dataset.refund;
  if(buy&&+buy.dataset.tier!==talentBuild(talentHero)[branch]+1)return;
  if(editTalent(branch,buy?1:-1)){drawTalents();$('tl-msg').textContent=buy?'已學會，配點已儲存。':'已免費退還點數。'}
};
$('tl-reset').onclick=()=>{
  if(inBattle)return;
  save.talents[talentHero]={war:0,guard:0,self:0};save.talentEdited[talentHero]=Math.max(Date.now(),(save.talentEdited[talentHero]||0)+1);persist();drawTalents();$('tl-msg').textContent='已免費重置這位主角的天賦，其他角色配點保留。';
};
$('tl-close').onclick=()=>{$('talentov').classList.remove('on');ptDraw();$('pt-info').querySelector('[data-talents]')?.focus({preventScroll:true})};
addEventListener('resize',queueTalentFit);
if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(queueTalentFit);observer.observe($('tl-body'));observer.observe($('tl-branches'))}
document.fonts?.ready.then(queueTalentFit);
document.fonts?.addEventListener('loadingdone',queueTalentFit);
const openMap=()=>{setRet("map");jieSel={lv:0,id:""};bgm("map");if(cloud.expired)setTimeout(relogin,0);
  $("units").innerHTML="";$("tags").innerHTML="";$("bubs").innerHTML="";["plist","bossbar","order","menu"].forEach(id=>$(id).innerHTML="");$("menu").classList.remove("on");$("stage").style.backgroundImage=`url(${(stage||STAGES.find(s=>s.vol===mapVol)).bg})`;
  $("map-prog").innerHTML=`<span class="hw">八十一難進度：${nanDone()} / 81　｜　</span><span class="hw">妖丹 ${save.dan} 顆</span>`;
  $("map-book").textContent=`錯題本（${Object.keys(save.wrong).length}）`;
  if(stage)mapVol=stage.vol;
  $("map-h").innerHTML=`<span class="hw">第${"一二三四五六七八九"[mapVol-1]}卷　</span><span class="hw">${VOLS[mapVol]}${sealOf(mapVol)?'<span class="seal" title="已取得通關之證">通關</span>':""}</span>`;
  $("map-vols").innerHTML=Object.keys(VOLS).map(Number).map(v=>`<button class="vt" data-v="${v}" aria-pressed="${v===mapVol}" ${volOpen(v)?"":"disabled"}>第${"一二三四五六七八九"[v-1]}卷${volOpen(v)?(sealOf(v)?" ✓":""):" 🔒"}</button>`).join("");
  /* 2026-12-03 山水長卷：關卡依序放在長卷路上的五個位置（%），三顆星改成三個紅印；目前要打的那關有金色箭頭 */
  let k=0,curSet=false;
  $("map-list").innerHTML=STAGES.map((s,i)=>{if(s.vol!==mapVol)return "";const b=BOSS[s.boss],st=save.cleared[s.id]||0,op=unlocked(i),[x,y]=MAP_POS[Math.min(k++,MAP_POS.length-1)],cur=op&&!st&&!curSet;if(cur)curSet=true;
    return `<button class="stg${cur?" cur":""}" data-i="${i}" ${op?"":"disabled"} style="left:${x}%;top:${y}%"><span class="mnode${op?"":" lock"}">${op?`<img src="${b.img}" alt="">`:""}</span><span class="nan">第 ${s.nan[0]===s.nan[1]?s.nan[0]:s.nan[0]+"～"+s.nan[1]} 難</span><b>${s.name}</b><span class="bn">${op?b.n:"？？？"}</span>${mapSeals(op,st)}</button>`}).join("")+trialRow(mapVol,MAP_POS[Math.min(k,MAP_POS.length-1)],!curSet);
  journeyUI?.status();
  $("map").classList.add("on");
  const f=$("map-list").querySelector(".stg:not(:disabled)");if(f)f.focus({preventScroll:true});
  const w=$("map-wrap"),c=$("map-list").querySelector(".cur");w.scrollLeft=c&&w.scrollWidth>w.clientWidth?Math.max(0,c.offsetLeft-w.clientWidth/2):0; /* 手機上長卷可左右捲：捲到目前那關 */
};
$("map-vols").addEventListener("click",ev=>{const b=ev.target.closest(".vt");if(!b||b.disabled)return;mapVol=+b.dataset.v;stage=null;openMap()});
$("map-list").addEventListener("click",async ev=>{
  const b=ev.target.closest(".stg");if(!b||b.disabled)return;
  openStageInfo(b); /* 2026-12-30 使用者選 A 卷軸：先看三星條件與成就，按「出發」才進關卡（extras.js） */
});
const mapGo=async b=>{
  await bankReady;
  if(bankEmpty()){$("map").classList.remove("on");await noBank();return}
  $("map").classList.remove("on");await goStage(b.dataset.trial?makeTrial(+b.dataset.trial):STAGES[+b.dataset.i])};
const goStage=async(st,skipPre=false)=>{
  await bankReady;
  if(bankEmpty()){await noBank();return}
  stage=st;$("stage").style.backgroundImage=`url(${stage.bg})`;
  if(skipPre)stage._needPre=true;else{storyMood="story-tense";await story(stPre(stage))}
  openTeam()};

/* ---------- 編隊 ---------- */
const card=(id,sel,dis="")=>{const u=unitOf(id);return `<div class="lookcell"><button class="pick ${u.flip?"flip":""}" data-id="${id}" aria-pressed="${sel}" ${dis}><img src="${u.img}" alt=""><b>${u.n}</b><span>${etag(u.e)}・${u.kind==="mon"?u.type+"・"+"★".repeat(u.mst)+"<br>被動："+MPASSIVE[u.mid].n:u.role.split("；")[0]}</span></button>${CH[id]?"":lookBtn(id)}</div>`};
/* 鎮妖塔的隊伍限制：主角限定、隊友屬性、只能帶四師徒、隊友人數上限 */
const allyCap=()=>stage&&stage.tower&&twV("cap")?+twV("cap"):3;
const twMainOk=id=>!(stage&&stage.tower&&twV("main"))||twV("main")===id;
const twAllyOk=id=>{if(!(stage&&stage.tower))return true;if(twR("noMon")&&!CH[id])return false;const el=twV("el");return !el||el.includes(unitOf(id).e)};
const drawTeam=()=>{
  $("tm-main").innerHTML=Object.keys(CH).map(id=>card(id,id===pickMain,twMainOk(id)?"":"disabled")).join("");
  const pool=[...Object.keys(CH).filter(id=>id!==pickMain),...fuParty()];
  $("tm-ally").innerHTML=pool.map(id=>card(id,pickAllies.includes(id),twAllyOk(id)?"":"disabled")).join("");
  const hasWk=pickMain==="wk"||pickAllies.includes("wk")||abOn("weituo-2");
  const mons=pickAllies.filter(id=>!CH[id]),nm=mons.length;
  preloadMonsterFeats(mons);
  const mpv=mons.map(id=>`${fuName(id)}「${MPASSIVE[id].n}」：${MPASSIVE[id].d}`).join("；");
  const eqk=save.sf.eq&&sfOpen(save.sf.eq)?save.sf.eq:"";
  const each=mons.map(id=>{const aw=awake(id),st=unitOf(id).mst;return `${fuName(id)}（${fuMap.has(id)?"反叛按 "+fuRiskStars(id)+" 星":"★".repeat(st-(aw?1:0))+(aw?"✦":"")}）<b>${riskPercent(rateOf(id,nm,st,eqk))}%</b>${kinOf(id,eqk)?`（${SF[eqk].n}鎮著）`:""}`}).join("、");
  const pv=PASSIVE[pickMain];
  const apvs=pickAllies.filter(id=>ALLYPV[id]).map(id=>`${CH[id].s}「<b>${ALLYPV[id].n}</b>」：${ALLYPV[id].d}`).join("；");
  const tws=stage?.temple?`<span class="pvline twline">大雷音寺・第 ${stage.floor} 層</span><br>`:stage&&stage.tower?`<span class="pvline twline">鎮妖塔規則：${stage.rules.map(r=>`<b>${twRuleInfo(r)[0]}</b>`).join("、")||"雙魔王"}${allyCap()<3?`（隊友最多 ${allyCap()} 位）`:""}${twV("el")||twR("noMon")?"；不符合的隊友不能選":""}</span><br>`:"";
  const ko=kaoOf(stage),kos=ko?`<span class="pvline twline">關卡考驗「<b>${ko.n}</b>」：${ko.d}</span><br>`:"";
  $("tm-note").innerHTML=tws+jieNote()+kos+(pv?`<span class="pvline">主角被動「<b>${pv.n}</b>」：${pv.d}（只有當主角時發動）</span><br>`:"")+(apvs?`<span class="pvline">隊友被動　${apvs}</span><br>`:"")+`隊友已選 <b>${pickAllies.length} / ${allyCap()}</b>　${hasWk?`救命毫毛 ${hairMax()} 根　`:"<span class='warn'>沒帶悟空，就沒有救命毫毛</span>　"}${nm?`<br><span class="betray">帶了 ${nm} 隻收服的妖怪，每次輪到牠們行動時窩裡反的機率：${each}。每多 1 星降低 5 個百分點，4 星不反叛。融合妖怪按素材較低星計算。</span><br><span class="pvline">妖怪被動　${mpv}</span>`:Object.keys(save.caught).length?"":"收服的魔王會出現在這裡"}`;
  const se=save.sf.eq&&sfOpen(save.sf.eq)?SF[save.sf.eq]:null;
  $("tm-note").innerHTML+=se?`<br><span class="pvline">神佛加持「<b>${se.n}</b>」：${se.bonus}；法術「${se.sp[0]}」</span>`:"";
  const sk=Object.keys(SF).filter(sfOpen);
  $("tm-sf").innerHTML=twR("noSF")?'<p class="sfnone">這一層不能帶守護神（神佛加持關閉）。</p>':kao("noSF")?`<p class="sfnone">這一關不能帶守護神（考驗「${kao("n")}」）。</p>`:sk.length?[`<button class="sfchip" data-sf="" aria-pressed="${!se}">不加持</button>`,...sk.map(k=>`<button class="sfchip" data-sf="${k}" aria-pressed="${save.sf.eq===k}"><img src="art/sf-${k}.webp" alt="">${SF[k].n}</button>`)].join(""):'<p class="sfnone">打贏第一卷的「卷末試煉」，太白金星就會來加持。</p>';
  $("tm-note").innerHTML+=tieNote();
  if(journeyUI)$("tm-note").innerHTML+=journeyUI.teamNote();
  {const j=jieNow();$("tm-go").disabled=stage&&stage.tower?pickAllies.length<1||!twMainOk(pickMain):pickAllies.length!==3||!!j&&save.dan<j.fee}
  [$("tm-main"),$("tm-ally")].forEach(g=>g.querySelectorAll("img").forEach(im=>im.addEventListener("error",()=>im.style.visibility="hidden",{once:true})));
};
const openTeam=()=>{
  const ok=id=>(CH[id]||fuHave(id))&&twAllyOk(id);
  if(!twMainOk(pickMain))pickMain=twV("main");
  pickAllies=fuCleanTeam(pickAllies).filter(ok).slice(0,allyCap());
  for(const id of Object.keys(CH))if(pickAllies.length<allyCap()&&id!==pickMain&&!pickAllies.includes(id)&&ok(id))pickAllies.push(id);
  $("tm-back").textContent=stage.temple?"返回大廳":stage.tower?"返回鎮妖塔":retHub==="lobby"?"返回大廳":"返回地圖";
  $("tm-h").innerHTML=stage.trial||stage.tower?esc(stage.name):`<span class="hw">第 ${stage.nan[0]===stage.nan[1]?stage.nan[0]:stage.nan[0]+"～"+stage.nan[1]} 難・</span><span class="hw">${esc(stage.name)}</span>`;
  $("tm-foe").textContent=stage.tower?`對手：${[stage.boss,...(stage.boss2?[stage.boss2]:[])].map(k=>BOSS[k].n).concat([].concat(stage.partner||[]).map(k=>PARTNER[k].n)).join("、")}${stage.mini.length?"＋"+stage.mini.map(k=>MINI[k].n).join("、"):""}（${stage.temple?"試煉":"塔裡"}不能收服）`:stage.trial?`對手：${BOSS[stage.boss].n}、${BOSS[stage.boss2].n}（兩隻魔王，不能收服）`:`對手：${BOSS[stage.boss].n}${stage.partner?"、"+[].concat(stage.partner).map(k=>PARTNER[k].n).join("、")+"（搭檔，不能收服）":""}${stage.chief?"、中頭目"+chiefOf(stage.chief).n+"（不能收服）":""}＋${stage.mini.map(k=>MINI[k].n).join("、")}`;
  drawTeam();$("team").classList.add("on");$("tm-go").focus({preventScroll:true});
  if(Object.keys(SF).some(sfOpen))coach("sfteam");
};
$("tm-main").addEventListener("click",ev=>{const b=ev.target.closest(".pick");if(!b||b.disabled)return;pickMain=b.dataset.id;pickAllies=pickAllies.filter(x=>x!==pickMain);
  for(const id of Object.keys(CH))if(pickAllies.length<allyCap()&&id!==pickMain&&!pickAllies.includes(id)&&twAllyOk(id))pickAllies.push(id);drawTeam()});
$("tm-ally").addEventListener("click",ev=>{if(lookClick(ev,drawTeam))return;const b=ev.target.closest(".pick");if(!b)return;const id=b.dataset.id;
  if(b.disabled)return;if(fuMap.has(id)&&!pickAllies.includes(id)&&pickAllies.some(k=>fuMap.has(k))){pickAllies[pickAllies.findIndex(k=>fuMap.has(k))]=id;drawTeam();return}if(pickAllies.includes(id))pickAllies=pickAllies.filter(x=>x!==id);else if(pickAllies.length<allyCap())pickAllies.push(id);else{pickAllies.shift();pickAllies.push(id)}drawTeam()});
$("tm-sf").addEventListener("click",ev=>{const b=ev.target.closest(".sfchip");if(!b)return;save.sf.eq=b.dataset.sf;persist();drawTeam()});
$("tm-go").onclick=async()=>{if($("tm-go").disabled)return;if(pickAllies.some(jrAway)){openTeam();return}$("team").classList.remove("on");
  if(!stage.tower){saveTeam()} /* 塔裡有隊伍限制，不改大廳記住的隊伍 */ /* 大廳顯示上次的主角 */
  if(stage&&stage._needPre){stage._needPre=false;storyMood="story-tense";await story(stPre(stage))} /* 從大廳「編隊」直接進來的，出戰前補看開場劇情 */
  startBattle().catch(battleFail)};
$("tm-back").onclick=()=>{$("team").classList.remove("on");if(stage)stage._needPre=false;if(stage?.temple)openLobby();else if(stage&&stage.tower)openTower();else goBack()};

/* ---------- 神佛加持：道行、法相演出、法術、合擊 ---------- */
/* 答對時：中題 +1、難題 +2 先記在這場，打贏才寫進道行（sfSettle） */
/* 沙僧主角：每回合首個有實際補血的中／難題答對，回復最低血量比例的存活隊員。 */
const ssAnswerHeal=(label="")=>{
  if(!inBattle||!stats||!isMain("ss")||main.hp<=0||!/中題|難題/.test(label)||stats.ssHealRound===round)return;
  const low=party.filter(p=>p.hp>0&&p.hp<p.max).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];if(!low)return;
  const rescue=talentOn('self',3)&&stats.tlSsRescue&&round<=(stats.ssGuardTo||0);
  const rate=(talentOn('self',2)&&low.hp<low.max*.4?.06:.05)+(rescue?.02:0);
  const h=Math.min(low.max-low.hp,Math.round(low.max*rate));if(h<=0)return;
  if(rescue)stats.tlSsRescue=false;
  low.hp+=h;stats.ssHealRound=round;floatNum(low,"+"+h,"heal");bubble(low,"任勞任怨：回復！");update();
};
const sfGain=(label="",drawLevel)=>{
  ssAnswerHeal(label);
  if(abOn("taibai-1")&&energy<3&&Math.random()<.15){energy++;battleLater(()=>bubble(main,"傳旨：能量 +1"),300)}
  if(!sfNow)return;
  const level=QUESTION_LEVELS[drawLevel]||label; /* 魔王典故沿用揭露弱點的中題標示 */
  const g=/難題/.test(level)?2:/中題/.test(level)?1:0;
  if(g)stats.dao=(stats.dao||0)+g;
};
const sfSettle=win=>{
  if(!sfNow)return;if(!win){if(stats.dao){stats.daoLost=stats.dao;stats.dao=0}return}
  if(sfLit(sfNow)){stats.dao=(stats.dao||0)+LIT_DAO;stats.daoLit=LIT_DAO} /* 神佛開光：打贏一場道行額外 +2 */
  if(!stats.dao)return;
  const k=sfNow,b=sfDao(k),a=Math.min(SF_MAX,b+stats.dao);stats.dao=a-b;save.sf.dao[k]=a;
  SF_NODES.forEach((n,i)=>{if(b<n&&a>=n)(stats.sfNew=stats.sfNew||[]).push(SF[k].ab[i][0])});
};
/* 法相＋畫面中央的效果字卡（2026-11-28 使用者：效果說明會被角色擋住，改放中央最上層） */
const faxiang=async(t,desc="")=>{const fx=$("sfx"),cap=$("sfcap");fx.querySelector("img").src=`art/sf-${sfNow}.webp`;fx.classList.add("on");
  $("sfcap-t").textContent=t;$("sfcap-d").textContent=desc;$("sfcap-d").hidden=!desc;cap.classList.add("on");
  await sleep(desc?2300:1400);fx.classList.remove("on");cap.classList.remove("on");await sleep(250)};
/* 法術特效（2026-11-29 使用者：讓法術更好看）：art/fx-<種類>.webp 是 3x3 九格黑底連續圖，用 screen 疊加，黑色自動透明 */
const playFx=async(kind,els,scale=1.5,foot=false)=>{ /* foot：特效底部對齊角色腳底（回血、輔助、防禦） */
  if(RM)return;const px=PIXEL_GOD[kind];if(px&&pixelReady(px[0])){await Promise.all(els.map(el=>pixelPlay(px,el)));return} /* 圖還沒載好就用原本的九格圖 */
  const st=$("stage");if(!st)return;const sr=st.getBoundingClientRect();const ds=[];
  for(const el of els){if(!el)continue;const r=el.getBoundingClientRect();if(!r.width)continue;
    const s=Math.max(r.width,r.height)*scale,d=document.createElement("div");d.className="vfx";
    d.style.cssText=`width:${s}px;height:${s}px;left:${r.left-sr.left+r.width/2-s/2}px;top:${foot?r.bottom-sr.top-s*.93:r.top-sr.top+r.height/2-s/2}px;background-image:url(art/fx-${kind}.webp)`;
    st.appendChild(d);ds.push(d)}
  for(let i=0;i<9;i++){ds.forEach(d=>d.style.backgroundPosition=`${i%3*50}% ${Math.floor(i/3)*50}%`);await sleep(95)}
  ds.forEach(d=>d.remove())};
const sfFxOf=(k,f)=>{const live=foes.filter(x=>x.hp>0),b=bossOf(),pc=party.filter(p=>p.hp>0).map(elOf),r=SF[k].r;
  if(r==="heal"||r==="sup"||r==="def")return [r,pc,1.25,true];
  if(k==="maori"||k==="taiyin"||k==="wenshu")return [r,live.map(elOf),1.4];
  if(k==="puxian")return [r,[f,...live.filter(x=>x.mini&&x!==f)].filter(x=>x&&x.hp>0).map(elOf),1.4];
  if(k==="mile"){const ms=live.filter(x=>x.mini);return [r,(ms.length?ms:[b]).map(elOf),1.4]}
  if(r==="dis")return [r,[elOf(b)],1.5];
  return [r,[elOf(f&&f.hp>0?f:b)],1.6]};
const sfSpell=async f=>{
  const k=sfNow,b=bossOf();
  const guard=()=>party.filter(p=>p.hp>0).forEach(p=>battleFeedback(p,"shield"));
  if(k==="taibai"){healPct(.15);setMorale(3);energy=Math.min(3,energy+1);battleFeedback(main,"boost");bubble(main,"士氣 +3、能量 +1")}
  if(k==="laojun"){healPct(.25);energy=Math.min(3,energy+2);setMorale(2);battleFeedback(main,"boost");bubble(main,"能量 +2、士氣 +2")}
  if(k==="guanyin"){const rev=!stats.sfRev&&party.some(p=>p!==main&&p.hp<=0);let revived=false;
    party.forEach(p=>{if(p.hp<=0){if(rev&&reviveUnit(p,.3,'楊柳甘露')){revived=true;floatNum(p,"+"+p.hp,"heal");bubble(p,"站起來了！")}}else{const h=Math.round(p.max*.3);p.hp=Math.min(p.max,p.hp+h);floatNum(p,"+"+h,"heal")}});if(revived)stats.sfRev=1}
  if(k==="lingji"&&b&&b.hp>0){if(b.charging){b.charging=false;b.waited=false;banner("大招被打斷！")}b.dazed=true;b.dazeMsg="被金龍按住了…";bubble(b,"飛龍寶杖！");
    if(b.broken===0&&b.sh>0){b.sh=Math.max(0,b.sh-(abOn("lingji-1")?3:2));update();if(b.sh===0)await breakFoe(b)}}
  if(k==="wenshu"){foes.filter(x=>x.hp>0&&x.mini).forEach(x=>{x.dazed=true;x.dazeMsg="被劍光震住了…";bubble(x,"停一回合！")});
    if(b&&b.hp>0&&b.broken===0&&b.sh>0){const n=Math.min(2,b.sh);b.sh-=n;bubble(b,"妖氣盾 −"+n);update();if(b.sh===0)await breakFoe(b)}}
  if(k==="lijing"&&f.hp>0){if(f.broken===0){const n=Math.min(2,f.sh);f.sh-=n;bubble(f,`照妖寶塔：盾 −${n}`);update();if(f.sh===0)await breakFoe(f)}if(f.hp>0)await strike(main,f)}
  if(k==="nezha"&&f.hp>0)await strike(main,f,{hits:2,mult:1.4,chip:true});
  if(k==="dizang"){foes.filter(x=>x.hp>0).forEach(x=>x.weak.forEach(y=>y[1]=1));if(b&&b.hp>0){b.miss=1;bubble(b,"被諦聽聽穿了！")}healPct(.2);update()}
  if(k==="erlang"&&f.hp>0)await strike(main,f,{mult:2.5});
  if(k==="puxian"){if(f.hp>0&&f.broken===0&&f.sh>0){const n=Math.min(2,f.sh);f.sh-=n;bubble(f,`六牙白象：盾 −${n}`);update();if(f.sh===0)await breakFoe(f)}
    for(const x of foes.filter(x=>x!==f&&x.hp>0&&x.mini&&x.broken===0&&x.sh>0)){x.sh--;bubble(x,"妖氣盾 −1");if(x.sh===0)await breakFoe(x)}}
  if(k==="nanji"){healPct(.2);stats.njTo=round+1;bubble(main,"蟠桃延壽")}
  if(k==="taiyi"){healPct(.15);setMorale(3);energy=Math.min(3,energy+1);battleFeedback(main,"boost");bubble(main,"士氣 +3、能量 +1")}
  if(k==="taiyin")foes.filter(x=>x.hp>0).forEach(x=>{x.miss=1;x.missMsg="被月光晃了眼，打偏了！";bubble(x,"月光好刺眼…")});
  if(k==="juling"&&f.hp>0){await strike(main,f,{mult:2.2});if(f.hp>0&&f.broken===0&&f.sh>0){const n=Math.min(2,f.sh);f.sh-=n;bubble(f,`妖氣盾 −${n}`);update();if(f.sh===0)await breakFoe(f)}}
  if(k==="sitian"){sfGuardTo=round+1;sfGuardM=.5;guard();party.filter(p=>p.hp>0).forEach(p=>bubble(p,"四天護法"));banner("2 回合傷害 −50%",true)}
  if(k==="mile"){const ms=foes.filter(x=>x.hp>0&&x.mini).sort((a,c)=>a.hp-c.hp).slice(0,abOn("mile-2")?2:1);
    if(ms.length)for(const x of ms)await bagFoe(x);
    else if(b&&b.hp>0){if(b.charging){b.charging=false;b.waited=false;banner("大招被打斷！")}b.dazed=true;b.dazeMsg="被人種袋罩住了…";bubble(b,"停一回合！")}}
  if(k==="weituo"){sfGuardTo=round+1;sfGuardM=.75;stats.wtTo=round+1;guard();bubble(main,"金剛護法");banner("2 回合不會被一擊打倒",true)}
  if(k==="maori"){const al=foes.filter(x=>x.hp>0);await swingIn(main,f.hp>0?f:al[0]);for(const x of al){await aoeHit(main,x,1.2);await sleep(140)}await swingOut(main)}
  if(k==="yudi"){healPct(.1);sfGuardTo=round+1;sfGuardM=.6;guard();party.filter(p=>p.hp>0).forEach(p=>bubble(p,"天兵護駕"));banner("2 回合傷害 −40%",true)}
  if(k==="longwang"){healPct(.2);foes.filter(x=>x.hp>0).forEach(x=>{x.soaked=true;bubble(x,"被龍雨淋濕…")})}
  update();await sleep(600);
};
/* 全隊合擊：魔王最大血量 × 25% × 職能 × 隊伍加成 × 弱點（2026-11-27 使用者選的折衷算法） */
const ultDmg=t=>{const s=SF[sfNow],al=allies.filter(p=>p.hp>0).length,st=party.filter(p=>p.kind==="mon").reduce((n,p)=>n+(p.mst||1),0);
  return t.max*.25*(s.r==="atk"?1.4:1)*(1+.05*al+.03*st)*(t.weak.some(w=>w[1])?1.2:1)*(abOn("maori-2")?1.2:1)*(t.broken>0&&abOn("puxian-2")?1.15:1)*damageBonus(main,t,true)*rnd(.9,1.1)};
const ultHit=async sc=>{
  let t=foes[target];if(!t||t.hp<=0||!t.boss)t=foes.find(x=>x.boss&&x.hp>0)||foes.find(x=>x.hp>0);if(!t)return;
  let d=Math.max(1,Math.round(ultDmg(t)*sc));if(canCatch(t))d=Math.max(0,Math.min(d,t.hp-1));
  const al=party.filter(p=>p.hp>0);
  await Promise.all(al.map(p=>swingIn(p,t)));
  t.hp=Math.max(0,t.hp-d);impact(main,t,true);floatNum(t,d,"weak");shake(t);sparks(elOf(t),"#ffe066",18,120);update();
  await Promise.all(al.map(p=>swingOut(p)));
  await shinyAfter(t);
  if(t.hp<=0&&!t.dead){t.dead=true;await dropDan(t);eatHeal();await sayDefeat(t);await sleep(600);elOf(t).classList.add("down");update()}
};
const ultEffect=async()=>{
  const k=sfNow,live=foes.filter(x=>x.hp>0),b=bossOf();
  if(k==="guanyin")healPct(.25);
  if(k==="laojun"){energy=3;bubble(main,"能量全滿")}
  if(k==="lingji"&&b&&b.hp>0){b.dazed=2;b.charging=false;b.waited=false;b.dazeMsg="被定住了…";bubble(b,"停 2 回合！")}
  if(k==="wenshu")live.forEach(x=>{x.dazed=true;x.dazeMsg="被震住了…";bubble(x,"停一回合！")});
  if(k==="lijing")for(const x of live)if(x.broken===0&&x.sh>0){x.sh=0;await breakFoe(x)}
  if(k==="yudi"||k==="weituo"||k==="sitian"){sfGuardTo=round;sfGuardM=.5;party.filter(p=>p.hp>0).forEach(p=>battleFeedback(p,"shield"));banner("全隊護身 1 回合",true)}
  if(k==="dizang"&&b&&b.hp>0){b.dazed=true;b.dazeMsg="被地藏王鎮住了…";bubble(b,"停一回合！")}
  if(k==="longwang"){healPct(.15);energy=Math.min(3,energy+1)}
  if(k==="mile")for(const x of live.filter(x=>x.mini))await bagFoe(x);
  if(k==="puxian"){main.buff=2;bubble(main,"下一擊 ×2")}
  if(k==="nanji")healPct(.25);
  if(k==="taiyi")healPct(.2);
  if(k==="taiyin")live.forEach(x=>{x.atk=Math.round(x.atk*.85);if(x.sp&&x.sp.dmg)x.sp={...x.sp,dmg:Math.round(x.sp.dmg*.85)}});
  if(k==="juling"&&b&&b.hp>0&&b.broken===0){b.sh=0;await breakFoe(b)}
  update();
};

/* ---------- 神佛譜 ---------- */
let sfSel="";
const SF_ALL=()=>[...Object.keys(SF).map(k=>({k,n:SF[k].n,r:SF[k].r})),...SF_LATER.map(([k,n,r,from,art])=>({k,n,r,from,art,later:true}))];
const sfTab=t=>["pu","det","wx"].forEach(x=>{const on=x===t;$("sft-"+x).setAttribute("aria-selected",on);$("sft-"+x).tabIndex=on?0:-1;$("sfp-"+x).hidden=!on});
const drawSf=()=>{
  if(!sfSel)sfSel=save.sf.eq||Object.keys(SF).find(sfOpen)||"taibai";
  $("sf-grid").innerHTML=SF_ALL().map(x=>{const op=!x.later&&sfOpen(x.k),img=x.later?(x.art?`art/sf-${x.k}.webp`:""):`art/sf-${x.k}.webp`;
    return `<button class="sfcard ${op?"":"lock"} ${op&&sfLit(x.k)?"lit":""}" data-k="${x.k}" ${x.later?"disabled":""} aria-pressed="${sfSel===x.k}">${save.sf.eq===x.k&&op?'<span class="sfeq">加持中</span>':""}<span class="pic">${img?`<img src="${img}" alt="">`:"？"}</span><b${x.n.length>=5?' class="ln"':""}>${x.n}</b>${sfTag(x.r)}<small>${op?"道行 "+sfDao(x.k)+" / "+SF_MAX:x.later?x.from:"第"+"一二三四五六七八九"[SF[x.k].vol-1]+"卷通關後加入"}</small></button>`}).join("");
  const k=sfSel,s=SF[k],v=sfDao(k),op=sfOpen(k);
  $("sf-img").src=`art/sf-${k}.webp`;$("sf-img").classList.toggle("lock",!op);$("sf-img").alt=s.n;
  $("sf-n").innerHTML=`${s.n}　${sfTag(s.r)}`;$("sf-from").textContent=op?(save.sf.eq===k?"加持中":"已加入，可以請來加持"):"取得："+s.from;
  $("sf-rows").innerHTML=`<div><span>加成</span>${s.bonus}</div><div><span>法術</span><b>${s.sp[0]}</b>（中題，用完等 3 回合）：${s.sp[1]}</div><div><span>合擊</span>${s.ult}</div><div><span>開光</span>${op&&sfLit(k)?'<b class="awk-on">已開光</b>：加持時打贏一場，道行額外 +2':sfLit(k)?"已有神佛卡，祂加入後就會開光：加持時打贏一場，道行額外 +2":`在籤筒抽到「${s.n}」卡就會開光：加持時打贏一場，道行額外 +2`}${sfLit(k)?`<br><button type="button" class="dxtalk" data-lit="${k}">▶ 重聽開光台詞</button>`:""}</div>`+(()=>{const ks=Object.keys(SF_KIN).filter(id=>SF_KIN[id][0]===k);return ks.length?`<div><span>鎮妖</span>${ks.map(id=>save.caught[id]?BOSS[id].n:"？？？").join("、")}：一起上場時反叛率最高 5%</div>`:""})();
  $("sf-dao").textContent=`${v} / ${SF_MAX}`;
  $("sf-bar").innerHTML=`<i style="width:${v/SF_MAX*100}%"></i>`+SF_NODES.map(n=>`<span class="node ${v>=n?"on":""}" style="left:${n/SF_MAX*100}%"><em>${n}</em></span>`).join("");
  $("sf-abil").innerHTML=s.ab.map((a,i)=>`<div class="sfab ${v>=SF_NODES[i]?"":"no"}"><span class="cost">慧根 ${i+1}</span><div><b>${a[0]}</b>：${a[1]}${v>=SF_NODES[i]?"":`<br><small>道行 ${SF_NODES[i]} 學會</small>`}</div></div>`).join("");
  $("sf-eq").disabled=!op;$("sf-eq").textContent=!op?"還沒加入":save.sf.eq===k?"解除加持":"請這位神佛加持";
  const cap=sfCap(),u=sfUsed();
  $("sf-pips").innerHTML=cap?Array.from({length:cap},(_,i)=>`<i class="${i<u?"on":""}"></i>`).join(""):"";$("sf-wxn").textContent=`${u} / ${cap}`;
  {const sp=sfSpare(),t=$("sft-wx");t.classList.toggle("sf-spare",!!sp);t.innerHTML=sp?`靈台方寸<span class="sfsp-seal">可用 ${sp}</span>`:"靈台方寸";t.setAttribute("aria-label",sp?`靈台方寸，還有 ${sp} 點慧根沒用`:"靈台方寸");
   $("sf-spare").hidden=!sp;$("sf-spare").innerHTML=sp?`⚠ 還有 <b>${sp}</b> 點慧根沒用：勾選下面學會的能力就會生效。`:""} /* 2026-12-09 慧根沒用完的提示 */
  const all=Object.keys(SF).flatMap(kk=>SF[kk].ab.map((a,i)=>({kk,a,i,key:kk+"-"+i}))).filter(x=>abKnown(x.key));
  $("sf-slots").innerHTML=all.length?all.map(x=>`<button class="sfsl" data-key="${x.key}" aria-pressed="${save.sf.on.includes(x.key)}"><span class="box">${save.sf.on.includes(x.key)?"✓":""}</span><span class="cost">${x.i+1}</span><span><b>${x.a[0]}</b>：${x.a[1]}</span><span class="who">${SF[x.kk].n}</span></button>`).join(""):'<p class="note">還沒學會任何能力。請神佛加持後，在戰鬥中答對中題、難題累積道行（打贏才算；10、30、60 各學會一項）。</p>';
};
const openSf=()=>{loadViewImages("sfov");bgm("menu");$("sf-msg").textContent="";drawSf();sfTab("pu");$("sfov").classList.add("on");$("sft-pu").focus();coach("sfpu")};
$("map-sf").onclick=()=>{$("map").classList.remove("on");openSf()};
$("sf-close").onclick=()=>{$("sfov").classList.remove("on");goBack()};
["pu","det","wx"].forEach((t,i,a)=>{$("sft-"+t).onclick=()=>sfTab(t);$("sft-"+t).onkeydown=e=>{const d=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;if(!d)return;e.preventDefault();const n=a[(i+d+3)%3];sfTab(n);$("sft-"+n).focus()}});
$("sf-grid").addEventListener("click",ev=>{const c=ev.target.closest(".sfcard");if(!c||c.disabled)return;sfSel=c.dataset.k;drawSf();sfTab("det")});
$("sf-eq").onclick=()=>{const k=sfSel;if(!sfOpen(k))return;save.sf.eq=save.sf.eq===k?"":k;persist();drawSf();$("sf-msg").textContent=save.sf.eq?`現在由${SF[k].n}加持主角。`:"已解除加持。"};
$("sf-slots").addEventListener("click",ev=>{const b=ev.target.closest(".sfsl");if(!b)return;const key=b.dataset.key,c=+key.split("-")[1]+1;
  if(save.sf.on.includes(key)){save.sf.on=save.sf.on.filter(x=>x!==key);$("sf-msg").textContent=""}
  else{if(sfUsed()+c>sfCap()){$("sf-msg").textContent=`慧根不夠：還剩 ${sfCap()-sfUsed()} 點，這個能力要 ${c} 點。每拿到一張通關之證，慧根上限 +2。`;return}save.sf.on.push(key);$("sf-msg").textContent=""}
  persist();drawSf()});

/* ---------- 戰鬥中查看加成狀態（2026-11-28 使用者要求） ---------- */
const buffRow=(n,d,cls="")=>`<li class="${cls}"><b>${n}</b>${d}</li>`;
const openBuff=()=>{
  if(!main)return;const sec=[];
  /* 神佛加持 */
  if(sfNow){const s=SF[sfNow];const rows=[buffRow("加成",s.bonus),
      buffRow("法術・"+s.sp[0],s.sp[1]+"　<em>"+(round>=sfReady?"現在可以用":"還要等 "+(sfReady-round)+" 回合")+"</em>"),
      buffRow("全隊合擊",(s.r==="atk"?"傷害 ×1.4":s.ult)+"　<em>"+(morale>=10&&energy>=3?"現在可以發動":"需要士氣 10、能量 3（目前 "+morale+"、"+energy+"）")+"</em>")];
    sec.push(`<h3>神佛加持・${s.n}　${sfTag(s.r)}</h3><ul>${rows.join("")}</ul>`)}
  else sec.push(`<h3>神佛加持</h3><ul>${buffRow("沒有加持","出戰前可以在編隊畫面請神佛加持主角。","dim")}</ul>`);
  const rl=relic?.buffs();if(rl)sec.push(`<h3>${rl.title}</h3><ul>${rl.rows.map(r=>buffRow(...r)).join("")}</ul>`); /* 2026-12-30 使用者：造化加成也要看得到 */
  /* 靈台方寸的能力 */
  const ab=Object.keys(SF).flatMap(k=>SF[k].ab.map((a,i)=>({k,a,key:k+"-"+i}))).filter(x=>abOn(x.key));
  sec.push(`<h3>靈台方寸的能力（${ab.length} 項）</h3><ul>${ab.length?ab.map(x=>buffRow(x.a[0],x.a[1]+`<small>（${SF[x.k].n}）</small>`)).join(""):buffRow("沒有","到神佛譜的「靈台方寸」勾選學會的能力。","dim")}</ul>`);
  /* 主角被動、妖怪被動 */
  const pv=PASSIVE[main.id];
  const mons=party.filter(p=>p.kind==="mon"),nm=mons.length;
  sec.push(`<h3>被動</h3><ul>${pv?buffRow(main.s+"「"+pv.n+"」",pv.d):""}${allies.filter(p=>ALLYPV[p.id]).map(p=>buffRow(p.s+"「"+ALLYPV[p.id].n+"」",ALLYPV[p.id].d+(p.hp<=0?"　<em>（已倒下，沒有效果）</em>":""),p.hp<=0?"dim":"")).join("")}${mons.map(p=>buffRow(p.n+"「"+MPASSIVE[p.mid].n+"」",MPASSIVE[p.mid].d+(p.hp<=0?"　<em>（已倒下，沒有效果）</em>":""),p.hp<=0?"dim":"")).join("")}</ul>`);
  if(nm)sec.push(`<h3>窩裡反機率</h3><ul>${mons.map(p=>buffRow(p.n,riskPercent(rateOf(p.mid,nm,p.mst,sfNow))+"%"+(kinOf(p.mid,sfNow)?`　<em>（${SF[sfNow].n}鎮著）</em>`:""))).join("")}</ul>`);
  const tb=main.talents||{war:0,guard:0,self:0};
  sec.push(`<h3>主角天賦（${talentCost(tb)} 點）</h3><ul>${Object.entries(talentBranches(main.id)).map(([key,b])=>b.nodes.slice(0,tb[key]).map(([n,d])=>buffRow(n,d)).join('')).join('')||buffRow('尚未配點','回到編隊選主角，再按「天賦」免費配點')}</ul>`);
  /* 目前的狀態 */
  const st=[buffRow("士氣 "+morale,"隊友攻擊 "+(moralePct()>0?"+":moralePct()<0?"−":"±")+Math.abs(moralePct())+"%（×"+moraleMult().toFixed(2)+"）"+(sfNow==="lingji"||isMain("ss")?"（士氣不會低於 3）":"")),
    buffRow("戰術・"+TAC[tactic],tacInfo(tactic)),
    buffRow("能量 "+energy+" / 3","可以蓄力，3 格全滿能用絕技")];
  if((main.buff||1)>1)st.push(buffRow("攻擊提升","主角下一次攻擊 ×"+main.buff));
  if(stats.tlWkReady&&isMain('wk'))st.push(buffRow('棍勢待發','下次答對的招式傷害 +'+(talentOn('self',3)?15:8)+'%（不累積）'));
  if(stats.tlBlGuard&&isMain('bl'))st.push(buffRow('乘風護身','下次實際受擊傷害 −'+(talentOn('self',3)?20:10)+'%'));
  if(round<=sfGuardTo)st.push(buffRow("神佛護身","我方受到的傷害 ×"+sfGuardM+"（到第 "+sfGuardTo+" 回合）"));
  if(round<=(stats.ssGuardTo||0))st.push(buffRow("捲簾護體","全隊受到的傷害 −15%（到第 "+stats.ssGuardTo+" 回合，可與神佛護身相乘）"));
  if(party.some(p=>p.guard>0))st.push(buffRow("鐵壁招架","八戒擋下攻擊、受傷 ×0.4"));
  if(stats.defendRound===round)st.push(buffRow("防禦蓄氣","本回合主角受到的妖怪攻擊傷害減半"));
  if(hairSource())st.push(buffRow("救命毫毛",`主角倒下時救回 ${Math.round(hairPct()*100)}% 血（已用 ${(stats&&stats.hairUsed)||0} 根，還有 ${hairLeft()} 根，越救越少）`,hairLeft()?"":"dim"));
  if(round<=(stats.windTo||0))st.push(buffRow("定風丹","士氣不會下降（到第 "+stats.windTo+" 回合結束）；答錯仍會受傷"));
  st.push(buffRow("道具","本回合還能用 "+pillLeft()+" 件（整場不限件數）"));
  sec.push(`<h3>目前狀態（第 ${round} 回合）</h3><ul>${st.join("")}</ul>`);
  $("buff-list").innerHTML=sec.join("");$("buffov").classList.add("on");$("buff-close").focus();
};
$("plist").addEventListener("click",ev=>{if(ev.target.closest(".buffbtn"))openBuff()});
$("buff-close").onclick=()=>$("buffov").classList.remove("on");

/* ---------- 圖鑑 ---------- */
/* 圖鑑附註神佛鎮妖（2026-11-28 使用者要求） */
const dexKin=k=>{const kin=SF_KIN[k];if(!kin)return '<p class="dxkin dim">神佛鎮妖：目前沒有神佛鎮得住牠</p>';
  const s=SF[kin[0]],op=sfOpen(kin[0]);
  return `<p class="dxkin">神佛鎮妖：<b>${s.n}</b>（${kin[1]}）——請祂加持時帶牠上場，反叛率最高 5%${op?"":`<br><small>${s.n}要打贏第${"一二三四五六七八九"[s.vol-1]}卷的卷末試煉才會加入</small>`}</p>`};
const openDex=()=>{bgm("menu");
  $("dex-list").innerHTML=Object.entries(BOSS).map(([k,b])=>{const c=save.caught[k],s=STAGES.find(x=>x.boss===k);
    return `<div class="dx ${c?"":"no"}"><img src="${b.img}" alt=""><div><b>${c?b.n:"？？？"}</b><span class="dxs">第 ${s.nan[0]===s.nan[1]?s.nan[0]:s.nan[0]+"～"+s.nan[1]} 難・${c?etag(b.e)+"・"+b.ally.type:"尚未收服"}</span>${c?`<p>被動「<b>${MPASSIVE[k].n}</b>」：${MPASSIVE[k].d}</p>${dexKin(k)}<p class="dxm">熟練度 <span>${starStr(mstStars(b.cy),awake(k))}</span>　同行 ${bondN(b.cy)} 場${bondLeft(b.cy)?`（再 ${bondLeft(b.cy)} 場升星）`:"（已滿星）"}${awake(k)?"　<b class=\"awk-on\">已覺醒</b>":""}</p>${SHINY[k]?`<p>異色「${SHINY[k].t}」：${save.shiny[k]?'<b class="awk-on">✦ 已收服</b>，當隊友時用異色的樣子':"重打已通關的這一關，有機會遇到"}</p>`:""}${CATCH_TALK[k]?`<button type="button" class="dxtalk" data-k="${k}">▶ 重看收服對話</button>`:""}`:"<p>在這一關把牠打到血量 20% 以下，按「收服」答對易題，就有機會收服。</p>"}</div></div>`}).join("");
  $("dex").classList.add("on");$("dex-close").focus();coach("dex").then(()=>$("dex-close").focus());
};
/* 圖鑑重看收服對話（2026-12-05）：已覺醒的會連覺醒台詞一起播 */
$("dex-list").addEventListener("click",ev=>{const b=ev.target.closest(".dxtalk");if(!b)return;storyTop(catchTalk(b.dataset.k)).then(()=>b.focus())});
$("map-dex").onclick=()=>{$("map").classList.remove("on");openDex()};
/* 錯題本 */
function refreshWrongPictures(){
  const pictures=[...EASY,...MED,...HARD,...Object.values(LORE).flat()].filter(q=>q.img&&imgSrc(q.img));
  let changed=false;
  for(const [key,w] of Object.entries(save.wrong)){
    if(!w.img||!Array.isArray(w.a))continue;
    const matches=pictures.filter(q=>q.q===w.q&&q.x===(w.x||"")&&q.a.length===w.a.length&&q.a.every((choice,i)=>choice===w.a[i]));
    const refs=new Set(matches.map(q=>q.img));
    if(refs.size!==1||refs.has(w.img))continue;
    const source=matches[0],newKey=wkey(source),oldStamp=wrongStamp(key),newStamp=wrongStamp(newKey);
    if(save.wrongDone[oldStamp]> (save.wrongDone[newStamp]||0))save.wrongDone[newStamp]=save.wrongDone[oldStamp];
    const current=save.wrong[newKey],latest=current&&(current.at||0)>=(w.at||0)?current:w;
    const prior=[...new Set([oldStamp,...(w.prior||[]),...(current?.prior||[])])];
    save.wrong[newKey]={...latest,img:source.img,prior};
    delete save.wrong[key];changed=true;
  }
  pruneWrong(save);
  if(changed)persist();
}
const openBook=()=>{bgm("menu");
  refreshWrongPictures();
  const list=Object.values(save.wrong).sort((a,b)=>b.miss-a.miss);
  $("book-list").innerHTML=list.length?list.map(w=>{
    const index=w.o?.indexOf(w.a[0])??-1,answer=index>=0?labeledOption(w.a[0],index):w.a[0];
    return `<div class="bk"><b>${esc(w.q)}</b><p>正解：<em>${esc(answer)}</em>　<small>錯過 ${w.miss} 次</small></p>${explain(w)&&!explain(w).includes(w.a[0])?`<p class="bkx">${esc(explain(w))}</p>`:""}</div>`;
  }).join(""):"<p class='note'>目前沒有錯題，太厲害了！</p>";
  $("book-go").disabled=!list.length;$("book-n").textContent=list.length;
  $("book").classList.add("on");$("book-close").focus();coach("book").then(()=>$("book-close").focus());
};
$("map-book").onclick=()=>{$("map").classList.remove("on");openBook()};
$("book-close").onclick=()=>{$("book").classList.remove("on");goBack()};
/* 錯題本獎勵（2026-12-02 使用者決定）：每畫掉一題 2 顆妖丹，一輪全部答對再加 3 顆 */
const BOOK_DAN=2,BOOK_PERFECT=3;
$("book-go").onclick=async()=>{
  $("book").classList.remove("on");stats=null;
  await bankReady;refreshWrongPictures();
  const list=shuffle(Object.entries(save.wrong).filter(([,w])=>!w.img||imgSrc(w.img))).slice(0,10);const paid=[];let fixed=0; /* 圖片已不在目前題庫裡的題目先不練 */
  const bankQuestions=[...EASY,...MED,...HARD,...Object.values(LORE).flat()];
  for(const [k,w] of list){
    const source=!w.o&&!w.img&&bankQuestions.find(q=>q.ord&&wkey(q)===k&&q.a.length===w.a.length&&q.a.every((choice,i)=>choice===w.a[i]));
    const ok=await ask({q:w.q,a:w.a,t:w.t,x:source?.x??w.x,img:w.img||"",ord:w.o||source?.ord,noBook:true},"錯題練習・答對就從錯題本畫掉");
    const latest=save.wrong[k];
    if(!latest)continue; /* 等待作答時可能已合併另一台裝置的訂正。 */
    if(ok){paid.push(resolveWrong(k,latest));fixed++;save.dan+=BOOK_DAN}else{latest.miss++;latest.at=nextWrongTime(k,latest)}persist()}
  const perfect=list.length>0&&fixed===list.length;let tk=false;if(perfect){recordBookAward("p"+wrongStamp(paid.sort().join("|")));save.dan+=BOOK_PERFECT;tk=gcTicket("book-"+gcDay());persist()} /* 2026-12-02：一輪全部答對再加獎勵 */
  await story([["",`練習結束：畫掉 ${fixed} 題錯題，得到靈火 ${fixed} 份、妖丹 ${fixed*BOOK_DAN} 顆${perfect?`；全部答對，再加 ${BOOK_PERFECT} 顆！${tk?"還送取經籤筒的籤 1 支！":""}`:"。"}${Object.keys(save.wrong).length?"還剩 "+Object.keys(save.wrong).length+" 題，下次再來！":"錯題本清空了！"}`]]);
  openBook();
};
/* 題庫設定（老師用） */
const showBankInfo=()=>{const b=bankInfo;
  $("bk-info").innerHTML=`目前使用：<b>${b.src}</b>${b.at?`（匯入於 ${new Date(b.at).toLocaleString("zh-TW")}）`:""}<br>易 <b>${b.e}</b> 題・中 <b>${b.m}</b> 題・難 <b>${b.h}</b> 題・典故 <b>${b.lore}</b> 題`};
/* 只有老師能匯入題庫；沒有連線後端的離線版沒有身分可分，保留匯入（2026-12-17） */
const canImportBank=()=>!cloud.on||cloudReady()&&cloud.user.role==="teacher";
const noBank=async()=>{
  if(canImportBank()){await story([["","還沒有題庫，沒辦法出題。請老師到「題庫設定」下載範本、填好題目後匯入（或把 Excel 交給製作者放進遊戲）。"]]);openBankOv();return}
  await story([["","還沒有題庫，沒辦法出題。請告訴老師，等老師發布題庫後，重新登入就能出發。"]]);goBack();
};
const openBankOv=()=>{if(!canImportBank()){goBack();return}bgm("menu");showBankInfo();$("bk-msg").innerHTML="";$("bk-text").value="";$("bankov").classList.add("on");$("bk-close").focus()};
$("map-bank").onclick=()=>{$("map").classList.remove("on");openBankOv()};
$("bk-close").onclick=()=>{$("bankov").classList.remove("on");goBack()};
const importBank=(txt,sheets)=>{
  if(!canImportBank()){$("bk-msg").innerHTML='<span class="bad">只有老師可以匯入題庫。請用老師帳號重新登入。</span>';return}
  let d,warn=[];
  if(sheets){const r=rowsToBank(sheets);
    if(!r.found){$("bk-msg").innerHTML='<span class="bad">找不到表頭。第一列要有「題目」「選項A～D」「答案」。可以先下載題庫範本照著填。</span>';return}
    if(!r.cnt.q&&!r.cnt.idi&&!r.cnt.lore){$("bk-msg").innerHTML=`<span class="bad">沒有讀到可以用的題目。</span>${r.warn.length?`<ul class="bad">${r.warn.slice(0,12).map(e=>`<li>${esc(e)}</li>`).join("")}</ul>`:""}`;return}
    d=r.data;warn=r.warn}
  else{const t=txt.trim();
    if(!t.startsWith("{"))return importBank(null,[{name:"貼上的內容",rows:t.split(/\r?\n/).map(l=>l.split("\t"))}]);
    try{d=JSON.parse(t)}catch(e){$("bk-msg").innerHTML=`<span class="bad">內容讀不懂：${esc(e.message)}</span>`;return}}
  const err=checkBank(d);
  if(err.length){$("bk-msg").innerHTML=`<span class="bad">有 ${err.length} 個地方要修正：</span><ul class="bad">${err.slice(0,12).map(e=>`<li>${esc(e)}</li>`).join("")}${err.length>12?"<li>……</li>":""}</ul>`;return}
  const mode=document.querySelector('input[name="bk-mode"]:checked').value;
  delete d.說明;
  try{localStorage.setItem(BANK_KEY,JSON.stringify({mode,data:d,at:Date.now()}))}catch(e){$("bk-msg").innerHTML='<span class="bad">這個瀏覽器無法儲存題庫。</span>';return}
  classBank=null;loadBank();showBankInfo();
  const c=x=>Array.isArray(x)?x.length:0;
  $("bk-msg").innerHTML=`<span class="good">匯入成功！讀到題目 ${c(d.題目)} 題、典故 ${Object.values(d.典故||{}).flat().length} 題，已改用${bankInfo.src}。</span>`+
    (warn.length?`<div class="bad">有 ${warn.length} 個地方要注意：</div><ul class="bad">${warn.slice(0,12).map(e=>`<li>${esc(e)}</li>`).join("")}${warn.length>12?"<li>……</li>":""}</ul>`:"");
};
$("bk-file").addEventListener("change",async ev=>{const f=ev.target.files[0];ev.target.value="";if(!f)return;
  if(/\.xls$/i.test(f.name)){$("bk-msg").innerHTML='<span class="bad">這是舊版 Excel（.xls）。請在 Excel 用「另存新檔」存成 .xlsx 再匯入。</span>';return}
  if(/\.json$/i.test(f.name)){importBank(String(await f.text()).replace(/^\uFEFF/,""));return}
  $("bk-msg").textContent="讀取中……";
  try{importBank(null,await readXlsx(await f.arrayBuffer()))}catch(e){$("bk-msg").innerHTML=`<span class="bad">Excel 檔讀不懂：${esc(e.message)}。請確認是 .xlsx 檔，而且沒有加密碼。</span>`}});
$("bk-paste").onclick=()=>{const t=$("bk-text").value.trim();if(!t){$("bk-msg").innerHTML='<span class="bad">請先把題目貼到上面的框框。</span>';return}importBank(t)};
$("bk-reset").onclick=()=>{if(!confirm("要還原成內建題庫嗎？匯入的題目會從這台電腦移除。"))return;try{localStorage.removeItem(BANK_KEY)}catch(e){}classBank=null;loadBank();showBankInfo();$("bk-msg").innerHTML='<span class="good">已還原成內建題庫。</span>'};
/* 下載題庫範本：在 claude.ai 用平台的下載功能；自己電腦開啟時直接存檔 */
let dlApi=null;
if(window.claude&&typeof window.claude.use==="function")window.claude.use("downloads").then(d=>{dlApi=d}).catch(()=>{});
$("bk-dl").onclick=async()=>{
  const bin=Uint8Array.from(atob(XLSX_TEMPLATE),ch=>ch.charCodeAt(0)),name="取經題庫範本.xlsx";
  if(dlApi){try{await dlApi.save({filename:name,data:bin});$("bk-msg").innerHTML='<span class="good">已送出下載。</span>'}catch(e){$("bk-msg").innerHTML='<span class="bad">下載沒有完成（可能被取消了），可以再按一次。</span>'}return}
  const blob=new Blob([bin],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
};

/* 煉丹爐 */
const openLab=()=>{bgm("menu");
  $("lab-dan").textContent=save.dan;$("lab-msg").textContent="";
  $("lab-list").innerHTML='<div class="item-grid">'+Object.entries(PILLS).map(([k,v])=>{const n=save.items[k]||0;return `<div class="lb item-card"><div class="item-head">${pillIcon(v)}<div><b>${v.n}</b><small>持有 ${n} / ${PILL_MAX}</small></div></div><p>${v.d}</p>${v.lore?`<p class="item-lore">${v.lore}<small>戰鬥效果為遊戲改編</small></p>`:'<p class="item-lore">取經路上的常備補給</p>'}<button class="go2 lbgo" data-k="${k}" ${save.dan>=pillCost(v)&&n<PILL_MAX?"":"disabled"}>${n>=PILL_MAX?'已達上限':`購買・妖丹 ${pillCost(v)}`}</button></div>`}).join("")+'</div>';
  $("lab").classList.add("on");$("lab-close").focus();coach("lab").then(()=>$("lab-close").focus());
};
$("map-lab").onclick=()=>{$("map").classList.remove("on");openLab()};
$("lab-close").onclick=()=>{$("lab").classList.remove("on");goBack()};
$("lab-list").addEventListener("click",ev=>{ /* 2026-12-02 使用者決定：取消答題，直接用妖丹購買 */
  const b=ev.target.closest(".lbgo");if(!b||b.disabled)return;const k=b.dataset.k,v=PILLS[k];if(!v)return;const cost=pillCost(v);
  if(save.dan<cost||(save.items[k]||0)>=PILL_MAX)return;
  save.dan-=cost;save.items[k]=(save.items[k]||0)+1;persist();
  openLab();$("lab-msg").textContent=`買到一件${v.n}（花 ${cost} 顆妖丹）！戰鬥時從「道具・戰術」使用。`;
  const nb=$("lab-list").querySelector(`.lbgo[data-k="${k}"]`);(nb&&!nb.disabled?nb:$("lab-close")).focus();
});
$("dex-close").onclick=()=>{$("dex").classList.remove("on");goBack()};
$("map-reset").onclick=()=>{if(cloud.owner==null&&confirm("要清除這台電腦上的所有遊戲紀錄（關卡、收服、道具、神兵、收集卡、錯題等）嗎？清除後無法復原。")){for(const k of Object.keys(save))delete save[k]; /* 2026-12-30 健檢：整份清空再補預設值，新增存檔欄位時不會漏清 */
  pickMain="wk";pickAllies=["bj","ss","bl"];save.lastMain=pickMain;save.lastAllies=pickAllies.slice();stage=null;mapVol=1;saveDefaults();persist();openMap()}};

/* ---------- 帳號畫面與老師專區（2026-11-30） ---------- */
const twTime=ms=>ms?new Date(ms).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}):"—";
const applyRoleUI=()=>{
  const u=cloudReady()?cloud.user:null;
  $("lb-tch").hidden=!(u&&u.role==="teacher");
  $("map-bank").hidden=!canImportBank();   /* 學生、登入過期都不顯示題庫設定 */
  $("map-reset").hidden=!!u||cloud.owner!=null;                          /* 雲端存檔時不提供「清除這台電腦的紀錄」 */
  $("lb-me").classList.toggle("lb-click",!!u);$("lb-me").title=u?"帳號：修改密碼、登出":"";
  /* 2026-12-02 使用者找不到登出：登入時在名字旁顯示「帳號・登出」小標，名牌可用鍵盤操作 */
  $("lb-acct").hidden=!u;$("lb-acct").textContent=cloud.fails?"進度未同步":"帳號・登出";$("lb-acct").classList.toggle("off",!!cloud.fails);if(u){$("lb-me").setAttribute("role","button");$("lb-me").tabIndex=0;$("lb-me").setAttribute("aria-label",u.displayName+"，開啟帳號：修改密碼、登出")}else{$("lb-me").removeAttribute("role");$("lb-me").removeAttribute("tabindex");$("lb-me").removeAttribute("aria-label")}
};
const applyCloud=me=>{
  clearTimeout(cloud.timer);
  shadowUI?.stop();partyBack=null;
  cloud.generation++;cloud.saving=null;cloud.again=false;
  cloud.user=me.user;
  cloud.owner=me.user.id;
  cloud.version=me.save?.version||0;
  cloud.base=progressBase(me.save?.data);
  cloud.attempt=null;
  cloud.fails=0;cloud.expired=false;
  cloud.big=utf8Max(JSON.stringify(me.save?.data||{}))>KEEPALIVE_MAX;
  cloud.pending=readPendingProgress(cloud.owner);
  let pending;
  try{pending=JSON.parse(cloud.pending)}catch(e){}
  if(pending?.data){
    replaceProgress(pending.data);
    cloud.attempt=pending.attempt||null;
    if(me.save&&pending.version!==cloud.version){cloud.base=pending.base||null;reconcileProgress(me.save)}
    if(cloud.pending){keepPendingProgress();cloudDirty()}
  }else{
    cloud.pending=null;
    replaceProgress(me.save?.data);
  }
  pickMain=save.lastMain||"wk";pickAllies=(save.lastAllies||["bj","ss","bl"]).slice();
  if(me.bank?.pack)me.bank.data=JSON.parse(veil(me.bank.pack)); /* 題庫遮字傳送，見 veil.mjs */
  classBank=me.bank?.data&&!checkBank(me.bank.data).length?{mode:"replace",data:me.bank.data,at:me.bank.updatedAt}:null;
  loadBank();
  applyRoleUI();
};
const ACCOUNT_WAIT=8000;
async function accountApi(path,opt={}){
  const controller=new AbortController(),wait=setTimeout(()=>controller.abort(),ACCOUNT_WAIT);
  try{return await api(path,{...opt,signal:controller.signal})}
  catch(e){if(e.name==="AbortError")throw Error("連線逾時，請檢查網路後再試。");throw e}
  finally{clearTimeout(wait)}
}
let cloudInit=null;
const checkCloud=()=>cloudInit??=(async()=>{
  if(FAST||location.protocol==="file:")return true;
  try{
    const me=await accountApi("/me");
    if(!me.user)return true; /* 靜態預覽站可能回傳自己的首頁，不需要登入。 */
    cloud.on=true;if(me.user.mustChange)cloud.user=me.user;else applyCloud(me);
    return true;
  }catch(e){
    if(e.status===401){cloud.on=true;return true}
    if(e.status===404)return true;
    return false;
  }
})().then(ok=>{if(!ok)cloudInit=null;return ok});
/* 登入／改密碼：mode = login | pwforce（第一次登入必改）| pw（自己想改，可取消） */
let acctDone=null,acctBackground=[],acctPrevious=null;
const openAcct=mode=>new Promise(res=>{acctDone=res;acctMode(mode)});
const acctMode=mode=>{const lg=mode==="login";
  const dialog=$("acct");
  if(!dialog.classList.contains("on")){
    acctPrevious=document.activeElement;
    acctBackground=[...document.body.children].filter(el=>el!==dialog&&!el.inert&&el.tagName!=="SCRIPT");
    acctBackground.forEach(el=>{el.inert=true});
  }
  $("ac-h").textContent=lg?"登入取經":"修改密碼";$("ac-login").hidden=!lg;$("ac-pw").hidden=lg;$("ac-cancel").hidden=mode!=="pw";
  const min=cloud.user&&cloud.user.role==="teacher"?12:8;
  $("ac-sub").textContent=lg?"帳號密碼和「題靈冒險」相同":mode==="pwforce"?`第一次登入，請設定自己的新密碼（至少 ${min} 個字）`:`新密碼至少 ${min} 個字；兩個遊戲的密碼會一起改`;
  $("ac-cur-l").hidden=mode==="pwforce";$("ac-msg").textContent="";
  ["ac-pass","ac-new","ac-new2"].forEach(i=>$(i).value="");if(mode==="pw")$("ac-cur").value="";
  dialog.classList.add("on");$(lg?"ac-user":mode==="pw"?"ac-cur":"ac-new").focus({preventScroll:true});
};
const acctClose=ok=>{$("acct").classList.remove("on");acctBackground.forEach(el=>{el.inert=false});acctBackground=[];acctPrevious?.focus({preventScroll:true});acctPrevious=null;const f=acctDone;acctDone=null;f&&f(ok)};
$("acct").addEventListener("keydown",e=>{
  if(e.key!=="Tab")return;
  const available=[...$("acct").querySelectorAll("button,input")].filter(el=>!el.disabled&&!el.closest("[hidden]"));
  const index=available.indexOf(document.activeElement);
  if(e.shiftKey?(index<=0):(index<0||index===available.length-1)){
    e.preventDefault();available[e.shiftKey?available.length-1:0]?.focus({preventScroll:true});
  }
});
$("ac-login").onsubmit=async e=>{e.preventDefault();const m=$("ac-msg"),button=$("ac-go");
  if(button.disabled)return;button.disabled=true;m.textContent="登入中……";
  try{await accountApi("/login",{method:"POST",body:{username:$("ac-user").value,password:$("ac-pass").value}});
    const me=await accountApi("/me");
    if(!me.user)throw Error("暫時無法讀取帳號資料，請再試一次。");
    if(me.user.mustChange){cloud.user=me.user;const typed=$("ac-pass").value;acctMode("pwforce");$("ac-cur").value=typed;return}  /* 同一個視窗切換成改密碼，等改好才算登入完成 */
    applyCloud(me);acctClose(true)}
  catch(err){m.textContent=err.message}
  finally{button.disabled=false}};
$("ac-pw").onsubmit=async e=>{e.preventDefault();const m=$("ac-msg"),n1=$("ac-new").value,min=cloud.user&&cloud.user.role==="teacher"?12:8;
  if(n1!==$("ac-new2").value){m.textContent="兩次輸入的新密碼不一樣。";return}
  if(n1.length<min){m.textContent=`新密碼至少要 ${min} 個字。`;return}
  m.textContent="儲存中……";
  try{await api("/password",{method:"POST",body:{currentPassword:$("ac-cur").value,password:n1}});
    const me=await api("/me");const first=!cloudReady();if(first)applyCloud(me);else cloud.user=me.user;m.textContent="";acctClose(true);
    if(!first)story([["","密碼改好了！下次登入題靈和取經都用新密碼。"]])}
  catch(err){m.textContent=err.message}};
$("ac-cancel").onclick=()=>acctClose(false);
/* 登入過期後重新登入。進度已留在這台裝置，登入後接著補存；換成別的帳號就整頁重開。 */
let reloginOpen=false;
async function relogin(){
  if(!cloud.expired||reloginOpen)return;
  reloginOpen=true;
  const owner=cloud.owner,opened=openAcct("login");
  $("ac-sub").textContent="登入時間到了，請重新登入。剛才的進度還在，登入後會接著存。";
  await opened;reloginOpen=false;
  if(cloud.owner!==owner){location.replace(location.pathname);return}
  $("map").classList.contains("on")?openMap():openLobby();
}
/* 大廳左上角：帳號資訊 */
$("lb-me").addEventListener("click",()=>{if(!cloudReady())return;const u=cloud.user;
  $("ap-rows").innerHTML=[["姓名",u.displayName],["班級",u.className||"（未分班）"],["帳號",u.username],["身分",u.role==="teacher"?"老師":"學生"],["進度",cloud.fails?"還沒存上雲端，先留在這台裝置，連線後會自動補存":"存在雲端，換電腦登入也接得上"]].map(([a,b])=>`<div><span>${a}</span><b>${esc(b)}</b></div>`).join("");
  $("acctp").classList.add("on")});
$("lb-me").addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&$("lb-me").classList.contains("lb-click")){e.preventDefault();$("lb-me").click()}});
$("ap-close").onclick=()=>$("acctp").classList.remove("on");
$("ap-pw").onclick=async()=>{$("acctp").classList.remove("on");await openAcct("pw")};
$("ap-out").onclick=async()=>{if(!confirm("要登出嗎？"))return;
  await cloudSave();
  try{await api("/logout",{method:"POST"})}catch(e){if(e.status!==401){alert("目前無法登出，請檢查連線後再試。");return}}
  try{localStorage.removeItem(SAVE_KEY);if((JSON.parse(localStorage.getItem(BANK_KEY))||{}).cloud)localStorage.removeItem(BANK_KEY)}catch(e){}  /* 共用電腦：不留下這位學生的紀錄 */
  location.reload()};

/* 老師專區 */
let tcTab=1,tcData=null,tcClasses=null,tcCred=[],tcPick=new Set(),tcRows="";
const checkImageLink=url=>new Promise(resolve=>{
  const img=new Image(),finish=ok=>{clearTimeout(wait);img.onload=img.onerror=null;if(!ok)img.removeAttribute("src");resolve(ok)};
  const wait=setTimeout(()=>finish(false),5000);
  img.onload=()=>finish(img.naturalWidth>0);img.onerror=()=>finish(false);img.src=url;
});
const tcLoad=async()=>{const cls=$("tc-cls").value;$("tc-msg").textContent="讀取中……";
  try{tcData=await api("/admin/overview?class="+encodeURIComponent(cls));$("tc-msg").textContent="";tcDraw()}catch(e){$("tc-msg").textContent=e.message}};
const tcDraw=()=>{
  ["tc-t1","tc-t2","tc-t3","tc-t4"].forEach((id,i)=>$(id).setAttribute("aria-pressed",String(tcTab===i+1)));
  const S=(tcData&&tcData.students)||[],cls=$("tc-cls").value;
  $("tc-info").textContent=tcData?`共 ${S.length} 人，${S.filter(s=>s.updatedAt).length} 人玩過`:"";
  let h="";
  if(tcTab===1){
    h=S.length?`<div class="tc-scroll"><table class="tc-tbl"><thead><tr><th>帳號</th><th>姓名</th><th>進度</th><th>收服</th><th>神佛</th><th>最近遊玩</th></tr></thead><tbody>${S.map(s=>`<tr><td>${esc(s.username)}</td><td>${esc(s.name)}${s.mustChange?'<small class="tc-tag">還沒改密碼</small>':""}</td><td class="tc-nw"><span class="tc-bar2"><i style="width:${s.nan/81*100}%"></i></span>${s.nan}／81 難</td><td>${s.caught}</td><td>${s.sf}</td><td class="tc-nw">${twTime(s.updatedAt)}</td></tr>`).join("")}</tbody></table></div>`:"<p>這個班級沒有學生帳號。可以到「學生帳號」分頁建立。</p>";
  }else if(tcTab===2){
    const rows=S.filter(s=>s.asked).sort((a,b)=>a.right/a.asked-b.right/b.asked);
    h=`<h3>每位學生（答對率低的排前面）</h3>`+(rows.length?`<div class="tc-scroll"><table class="tc-tbl"><thead><tr><th>姓名</th><th>答題數</th><th>答對</th><th>答對率</th></tr></thead><tbody>${rows.map(s=>{const p=Math.round(s.right/s.asked*100);return `<tr><td>${esc(s.name)}</td><td>${s.asked}</td><td>${s.right}</td><td class="${p<60?"tc-low":""}">${p}%</td></tr>`}).join("")}</tbody></table></div>`:"<p>還沒有學生在戰鬥中答過題。</p>")+
      `<h3>全班最常答錯的題目</h3>`+((tcData&&tcData.topWrong||[]).length?`<div class="tc-scroll"><table class="tc-tbl"><thead><tr><th>題目</th><th>正解</th><th>答錯人數</th><th>答錯次數</th></tr></thead><tbody>${tcData.topWrong.map(w=>`<tr><td class="tc-q">${w.img?`<img class="tc-qimg" src="${esc(w.img)}" alt="題目附圖">`:""}${esc(w.q)}</td><td>${esc(w.a)}</td><td>${w.people}</td><td>${w.n}</td></tr>`).join("")}</tbody></table></div>`:"<p>還沒有答錯紀錄。</p>");
  }else if(tcTab===4){
    /* 學生帳號（2026-12-04）：和題靈冒險的老師專區相同功能；帳號兩邊共用，建立、刪除由題靈後端一起處理 */
    tcPick=new Set([...tcPick].filter(id=>S.some(s=>s.id===id)));
    h=`<div class="tc-acc"><section><h3>批次建立學生帳號</h3><p>每行一位：<b>帳號,姓名,班級</b>（帳號用英文小寫、數字，3～32 個字；班級不填就用上面選的「${esc(cls||"未分班")}」）。每次最多 50 位。建好的帳號在題靈冒險也能登入。</p>
      <textarea id="tc-rows" rows="4" placeholder="s31301,小安,313&#10;s31302,小晴,313" aria-label="學生名單">${esc(tcRows)}</textarea>
      <div class="ac-btns"><button class="go" id="tc-mk">建立帳號並產生密碼</button></div></section>
      ${tcCred.length?`<section class="tc-cred"><h3>這次發放的臨時密碼</h3><p>離開老師專區後就看不到了，請抄下來或下載。學生第一次登入要改成自己的密碼。</p><div class="tc-scroll"><table class="tc-tbl"><thead><tr><th>帳號</th><th>姓名</th><th>班級</th><th>臨時密碼</th></tr></thead><tbody>${tcCred.map(c=>`<tr><td>${esc(c.username)}</td><td>${esc(c.displayName)}</td><td>${esc(c.className)}</td><td class="tc-pw">${esc(c.password)}</td></tr>`).join("")}</tbody></table></div><div class="ac-btns"><button class="go2" id="tc-csv">下載帳密表（CSV）</button></div></section>`:""}
      <section><h3>「${esc(cls||"未分班")}」的學生帳號・${S.length} 位</h3>${S.length?`<div class="tc-bulk"><label><input type="checkbox" id="tc-all"${tcPick.size&&tcPick.size===S.length?" checked":""}> 全選</label><button class="go2" id="tc-dels"${tcPick.size?"":" disabled"}>刪除勾選的帳號（${tcPick.size}）</button></div>
      <div class="tc-scroll"><table class="tc-tbl"><thead><tr><th></th><th>帳號</th><th>姓名</th><th>密碼</th><th></th></tr></thead><tbody>${S.map(s=>`<tr><td><input type="checkbox" class="tc-pk" data-id="${esc(s.id)}" aria-label="勾選 ${esc(s.name)}"${tcPick.has(s.id)?" checked":""}></td><td>${esc(s.username)}</td><td>${esc(s.name)}</td><td>${s.mustChange?'<small class="tc-tag">還沒改密碼</small>':"已設定"}</td><td class="tc-nw"><button class="go2 tc-rs" data-id="${esc(s.id)}" data-u="${esc(s.username)}" data-n="${esc(s.name)}">重設密碼</button> <button class="go2 tc-dl" data-id="${esc(s.id)}" data-n="${esc(s.name)}">刪除</button></td></tr>`).join("")}</tbody></table></div>`:"<p>這個班級還沒有學生帳號。</p>"}</section></div>`;
  }else{
    const bk=(tcClasses&&tcClasses.banks)||[],own=bk.find(b=>b.class_name===cls&&cls!==""),all=bk.find(b=>b.class_name==="");
    h=`<div class="tc-bank"><p>這個班級現在用的題庫：<b>${own?`班級專屬「${esc(own.title)}」（${twTime(own.updated_at)} 上傳）`:all?`全部班級共用「${esc(all.title)}」（${twTime(all.updated_at)} 上傳）`:"還沒有上傳題庫，學生點關卡會看到提示"}</b></p>
      <p>Excel 格式和遊戲的「題庫範本」相同（地圖的「題庫（老師）」可以下載範本）。學生下次登入就會換成新題庫。</p>
      <div class="ac-btns">${cls?`<label class="go2 bkfile">上傳給「${esc(cls)}」<input type="file" id="tc-f1" accept=".xlsx"></label>`:""}
      <label class="go2 bkfile">上傳給全部班級<input type="file" id="tc-f2" accept=".xlsx"></label>
      ${own?'<button class="go2" id="tc-del">刪除這班的專屬題庫</button>':""}</div><div id="tc-bank-review" hidden></div></div>`;
  }
  $("tc-body").innerHTML=h;
  $("tc-body").querySelectorAll(".tc-rs").forEach(b=>b.onclick=async()=>{if(!confirm(`要重設「${b.dataset.n}」的密碼嗎？題靈和取經會一起改，這位學生所有裝置會被登出，遊戲進度保留。`))return;
    try{const r=await api("/admin/reset",{method:"POST",body:{userId:b.dataset.id}});tcCred=[{username:b.dataset.u,displayName:b.dataset.n,className:cls,password:r.password},...tcCred.filter(c=>c.username!==b.dataset.u)];await tcReload();$("tc-msg").textContent=`已產生「${b.dataset.n}」的臨時密碼，在上方「這次發放的臨時密碼」。`}catch(e){$("tc-msg").textContent=e.message}});
  if(tcTab===4)tcAccBind(S,cls);
  let reviewTicket=0;
  const up=async(inp,className)=>{
    const f=inp.files[0];inp.value="";if(!f)return;
    const panel=$("tc-bank-review"),status=$("tc-msg"),ticket=++reviewTicket;
    const current=()=>panel.isConnected&&ticket===reviewTicket;
    panel.hidden=true;status.textContent="檢查題庫中……";
    const list=messages=>`<ul>${messages.map(message=>`<li>${esc(message)}</li>`).join("")}</ul>`;
    try{
      const r=rowsToBank(await readXlsx(await f.arrayBuffer()));
      if(!current())return;
      const problems=r.issues.slice();
      if(!r.cnt.q&&!problems.length)problems.push("沒有讀到可發布的一般題目，請核對題庫範本的格式。");
      if(!problems.length)problems.push(...checkBank(r.data));
      if(!problems.length){
        for(let i=0;i<r.imageLinks.length&&current();i+=8){
          const group=r.imageLinks.slice(i,i+8);
          const results=await Promise.all(group.map(link=>checkImageLink(link.url)));
          group.forEach((link,index)=>{if(!results[index])problems.push(`${link.where}：圖片網址目前無法載入。`)});
        }
      }
      if(!current())return;
      panel.hidden=false;
      if(problems.length){status.textContent="題庫有缺漏，請修正後再上傳。";panel.innerHTML=list(problems);return}
      const title=f.name.replace(/\.xlsx$/i,""),destination=className?`「${className}」班`:"全部班級";
      const all=[...r.data.題目,...Object.values(r.data.典故||{}).flat()];
      const pictureCount=all.filter(q=>q.圖片).length,existing=tcClasses?.banks?.find(b=>b.class_name===className);
      status.textContent="檢查完成，請核對發布範圍及題數。";
      panel.innerHTML=`<p><b>${esc(title)}</b>　發布給${esc(destination)}</p>
        <p>一般題 ${r.cnt.q} 題、典故題 ${r.cnt.lore} 題，其中 ${pictureCount} 題有圖${r.skipped?`，略過 ${r.skipped} 列待審、停用或範例`:""}。</p>
        ${existing?`<p>將取代題庫「${esc(existing.title)}」。</p>`:""}
        ${r.warn.length?list(r.warn):""}<button type="button" class="go2" id="tc-bank-confirm">確認發布題庫</button>`;
      $("tc-bank-confirm").onclick=async()=>{
        if(!current())return;
        const controls=[...$("tch").querySelectorAll("button,input,select")].filter(el=>!el.disabled);
        controls.forEach(el=>{el.disabled=true});
        try{
          status.textContent="發布題庫中……";
          const pics=[...new Set(all.map(q=>q.圖片).filter(src=>src?.startsWith("data:")))],urls=new Map();
          for(let i=0;i<pics.length;i++){status.textContent=`上傳圖片 ${i+1} / ${pics.length}……`;urls.set(pics[i],(await api("/admin/img",{method:"POST",body:{data:pics[i]}})).url)}
          all.forEach(q=>{if(urls.has(q.圖片))q.圖片=urls.get(q.圖片)});
          const res=await api("/admin/bank",{method:"POST",body:{className,title,data:r.data,expectedUpdatedAt:existing?.updated_at??null}});
          if(res._status===409){panel.hidden=true;panel.innerHTML="";try{tcClasses=await api("/admin/classes");tcDraw()}catch(e){}status.textContent="這份題庫在檢查後已更新。請重新開啟老師專區，再選檔核對。";return}
          panel.hidden=true;panel.innerHTML="";
          status.textContent=`發布完成：${res.count} 題，給${destination}。`;
          try{tcClasses=await api("/admin/classes");tcDraw()}catch(e){status.textContent+=" 題庫清單暫時無法更新，重新開啟老師專區即可查看。"}
        }catch(e){status.textContent="發布失敗："+e.message}
        finally{controls.forEach(el=>{el.disabled=false})}
      };
    }catch(e){if(current())status.textContent="無法檢查題庫："+e.message}
  };
  if($("tc-f1"))$("tc-f1").onchange=e=>up(e.target,cls);
  if($("tc-f2"))$("tc-f2").onchange=e=>up(e.target,"");
  if($("tc-del"))$("tc-del").onclick=async()=>{if(!confirm("刪除後這班會改用全部班級共用的題庫，確定嗎？"))return;
    $("tc-msg").textContent="刪除中……";
    try{await api("/admin/bank-delete",{method:"POST",body:{className:cls}});tcClasses=await api("/admin/classes");tcDraw();$("tc-msg").textContent="已刪除這班的專屬題庫。"}
    catch(e){$("tc-msg").textContent="刪除沒有完成或無法確認："+e.message+" 請重新開啟老師專區核對。"}};
};
/* 學生帳號分頁的按鈕 */
const tcReload=async(keepCls)=>{const cls=keepCls??$("tc-cls").value;tcClasses=await api("/admin/classes");tcFillCls(cls);tcData=await api("/admin/overview?class="+encodeURIComponent($("tc-cls").value));tcDraw()};
const tcFillCls=cls=>{const L=tcClasses.classes;if(cls!=null&&!L.some(c=>c.class_name===cls))L.push({class_name:cls,n:0});
  $("tc-cls").innerHTML=L.map(c=>`<option value="${esc(c.class_name)}">${esc(c.class_name||"（未分班）")}（${c.n} 人）</option>`).join("");if(cls!=null)$("tc-cls").value=cls};
const tcBusy=on=>$("tc-body").querySelectorAll("button,input,textarea").forEach(e=>e.disabled=on);
const tcAccBind=(S,cls)=>{
  $("tc-rows").oninput=e=>{tcRows=e.target.value}; /* 勾選學生、重設密碼會重畫這一頁，打到一半的名單要留著 */
  $("tc-mk").onclick=async()=>{const lines=$("tc-rows").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(!lines.length){$("tc-msg").textContent="請先輸入學生名單。";return}
    if(lines.length>50){$("tc-msg").textContent="每次最多 50 位，請分批建立。";return}
    const students=lines.map(l=>{const [username,displayName,className]=l.split(/[,，\t]/).map(x=>(x||"").trim());return {username:(username||"").toLowerCase(),displayName:displayName||username,className:className||cls}});
    const bad=students.filter(x=>!/^[a-z0-9][a-z0-9_-]{2,31}$/.test(x.username));if(bad.length){$("tc-msg").textContent=`帳號格式不對：${bad.slice(0,3).map(x=>x.username||"（空白）").join("、")}。帳號要 3～32 個英文小寫、數字、底線或連字號。`;return}
    tcBusy(true);$("tc-msg").textContent="建立中……";
    try{const r=await api("/admin/users",{method:"POST",body:{students}});if(r._status===409||!Array.isArray(r.credentials))throw Error(r.error||"建立失敗，請稍後再試。");tcCred=[...r.credentials,...tcCred];tcRows="";const first=students[0].className;await tcReload(students.every(x=>x.className===first)?first:cls);$("tc-msg").textContent=`已建立 ${r.credentials.length} 個帳號，臨時密碼在上方。`}
    catch(e){tcBusy(false);$("tc-msg").textContent=e.message}};
  if($("tc-csv"))$("tc-csv").onclick=()=>{const q=x=>'"'+String(x).replaceAll('"','""')+'"';
    const csv="\ufeff帳號,姓名,班級,臨時密碼\r\n"+tcCred.map(c=>[c.username,c.displayName,c.className,c.password].map(q).join(",")).join("\r\n");
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="學生臨時帳密.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
  const del=async list=>{if(!list.length)return;const names=list.length<=5?list.map(s=>s.name).join("、"):`${list.slice(0,5).map(s=>s.name).join("、")} 等 ${list.length} 位`;
    if(!confirm(`確定要永久刪除 ${names} 的帳號嗎？\n\n取經和題靈冒險兩邊的帳號、遊戲進度、收服紀錄會一起刪除，不能復原。`))return;
    tcBusy(true);$("tc-msg").textContent="刪除中……";
    try{const r=await api("/admin/delete",{method:"POST",body:{userIds:list.map(s=>s.id)}});if(!Array.isArray(r.deleted))throw Error(r.error||"刪除失敗，請稍後再試。");tcPick=new Set();await tcReload();
      $("tc-msg").textContent=`已刪除 ${r.deleted.length} 個帳號。`+(r.skipped.length?`沒有刪除 ${r.skipped.length} 個：`+r.skipped.map(x=>`${x.name||x.id}（${x.reason}）`).join("、"):"")}
    catch(e){tcBusy(false);$("tc-msg").textContent=e.message}};
  $("tc-body").querySelectorAll(".tc-dl").forEach(b=>b.onclick=()=>del(S.filter(s=>s.id===b.dataset.id)));
  $("tc-body").querySelectorAll(".tc-pk").forEach(c=>c.onchange=()=>{c.checked?tcPick.add(c.dataset.id):tcPick.delete(c.dataset.id);tcDraw()});
  if($("tc-all"))$("tc-all").onchange=e=>{tcPick=e.target.checked?new Set(S.map(s=>s.id)):new Set();tcDraw()};
  if($("tc-dels"))$("tc-dels").onclick=()=>del(S.filter(s=>tcPick.has(s.id)))};
const openTch=async()=>{leaveLobby();bgm("menu");$("tch").classList.add("on");$("tc-msg").textContent="讀取中……";$("tc-body").innerHTML="";
  coach("teacher");
  try{tcClasses=await api("/admin/classes");
    tcFillCls(null);await tcLoad()}catch(e){$("tc-msg").textContent=e.message}};
$("lb-tch").onclick=openTch;
$("tc-cls").onchange=tcLoad;
["teacher","teachStats","teachBank","teachAccounts"].forEach((key,i)=>$("tc-t"+(i+1)).onclick=()=>{tcTab=i+1;tcDraw();coach(key)});
$("tc-close").onclick=()=>{tcCred=[];tcRows="";tcPick=new Set();$("tch").classList.remove("on");openLobby()};  /* 臨時密碼只留在這次打開的老師專區 */

/* ---------- 登入（標題）畫面 ---------- */
/* 序章沿用教學進度同步，僅記錄是否完成，不保存姓名或選項。 */
function enterJourney(){
  if(save.tut.prologue || (cloudReady() && cloud.user.role!=="student"))return openLobby();
  const name=cloudReady() && cloud.user.displayName?.trim() || "取經人";
  const dialog=$("prologue"), buttons=$("pr-actions"), portrait=$("pr-figure");
  const replies=[
 ['⚔️ 弟子願意，縱有萬難，在所不辭！','孫悟空','好膽量！來，把手伸過來。咱倆拉個鉤，往後誰也不許丟下誰！'],
 ['📖 弟子想知道，真經究竟是什麼？','唐三藏','好一個「究竟」！貧僧也正想弄個明白。到了靈山，咱們一起翻開第一卷，如何？'],
 ['😏 有什麼好處嗎？','沙悟淨','有啊！你瞧，這一路的行李都歸我挑。咦，你怎麼還帶了個箱子？'],
 ['🐷 請問……沿途供飯嗎？','豬八戒','哈哈哈！這位小兄弟，俺老豬喜歡！來，這半個饅頭分你，趁猴哥還沒瞧見！']
];
  function finish(){
    if(!dialog.open)return;
    dialog.close();
    portrait.replaceChildren();
    buttons.replaceChildren();
    save.tut.prologue=1;
    persist();
    cloudSave();
    openLobby();
  }
  function scene(who,line,options){
    portrait.innerHTML=stPortrait(who)?.html||"";
    $("pr-who").textContent=who;
    $("pr-text").textContent=line;
    buttons.replaceChildren(...options.map(([label,action])=>{
      const b=document.createElement("button");
      b.textContent=label;
      b.onclick=action;
      return b;
    }));
    buttons.firstChild.focus({preventScroll:true});
  }
  function accept(){
    scene("觀音菩薩",name+"，今日起，你便是護經使者。去吧，長安城外，他們正等著你呢。",[["踏上西行路",finish]]);
  }
  function askVow(){
    scene("觀音菩薩",name+"，你可願隨唐\u2060三\u2060藏西行，護送真經？",
      replies.map(([choice,who,line])=>[choice,()=>scene(who,line,[["接下護經之任",accept]])]));
  }
  $("pr-skip").onclick=finish;
  dialog.oncancel=e=>{e.preventDefault();finish()};
  bgm("story");
  dialog.showModal();
  scene("觀音菩薩","取經之路，九九八十一難，尚缺一位護經之人。",[["下一句 ▸",askVow]]);
}

const openTitle=(initialFailure=false)=>{
  bgm("title");
  const ts=$("titlescr"),button=$("ts-go"),note=$("ts-note");
  const status=ok=>{
    if(!ok){button.textContent="重新連線";note.textContent="目前無法確認登入狀態，請檢查網路後重試。";return}
    const n=nanDone(),u=cloudReady()?cloud.user:null;
    button.textContent=n&&(u||!cloud.on)?"繼續取經":"開始取經";
    note.textContent=cloud.on?(u?`${u.displayName}，已走過 ${n} / 81 難　｜　進度存在雲端`:"請用「題靈冒險」的帳號登入"):
      (n?`已走過 ${n} / 81 難　｜　紀錄存在這台電腦`:"紀錄會存在這台電腦，下次打開接著玩");
  };
  note.textContent="正在確認登入狀態……";ts.classList.add("on");button.focus({preventScroll:true});
  if(initialFailure)status(false);else checkCloud().then(status);
  let gone=false;const go=async()=>{if(gone)return;gone=true;
    note.textContent="正在確認登入狀態……";button.disabled=true;
    const ok=await checkCloud();
    button.disabled=false;status(ok);
    if(!ok){gone=false;button.focus({preventScroll:true});return}
    if(cloud.on&&!cloudReady()){await openAcct(cloud.user&&cloud.user.mustChange?"pwforce":"login");if(!cloudReady()){gone=false;return}}
    document.removeEventListener("keydown",key);ts.classList.add("out");setTimeout(()=>{ts.classList.remove("on","out")},FAST?0:450);enterJourney()};
  const key=e=>{if($("acct").classList.contains("on"))return;if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}};
  $("ts-go").onclick=go;document.addEventListener("keydown",key);
};
/* 從班級活動頁「返回大廳」（?go=lobby）：已登入或離線模式直接回大廳，不再停在登入畫面；未登入才照常顯示標題（2026-12-02） */
const GO_LOBBY=/[?&]go=lobby(&|$)/.test(location.search);
/* ---------- 2026-12-03 水墨轉場：大廳、編隊、地圖等畫面打開時，用墨跡形狀暈開（答題畫面不套，避免拖慢作答） ---------- */
if(typeof MutationObserver!=="undefined"){const els=[...document.querySelectorAll(".ov"),$("lobby"),$("party")].filter(e=>e&&e.id!=="qov");
  const was=new Map(els.map(e=>[e,e.classList.contains("on")]));
  const mo=new MutationObserver(ms=>ms.forEach(m=>{const e=m.target,on=e.classList.contains("on");
    if(on&&!was.get(e)&&!FAST){e.classList.remove("ink-in");void e.offsetWidth;e.classList.add("ink-in");clearTimeout(e._ink);e._ink=setTimeout(()=>e.classList.remove("ink-in"),800)}
    was.set(e,on)}));
  els.forEach(e=>mo.observe(e,{attributes:true,attributeFilter:["class"]}))}
/* ---------- 2026-12-03 音效（程式合成，不另載檔）：按按鈕「叩」、答對蓋印「咚」；音量跟著配樂設定，配樂關掉就不出聲 ---------- */
{let ac=null;
  const ctx=()=>{if(!ac){try{ac=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return null}}if(ac.state==="suspended")ac.resume();return ac};
  specialSound=(kind,chargeSeconds=1.2)=>{
    const v=bgmVol(),a=!FAST&&v&&ctx();if(!a)return ()=>{};
    const t=a.currentTime,g=a.createGain(),tone=a.createOscillator(),charge=kind==="charge",sweep=kind==="fire-sweep";
    const heavy=kind==="contact-heavy",contact=heavy||kind==="contact",length=battleMs(charge?chargeSeconds:sweep?.32:contact?(heavy?.22:.13):.24);
    tone.type=charge||contact?"sine":"triangle";tone.frequency.setValueAtTime(charge?115:sweep?240:155,t);
    tone.frequency.exponentialRampToValueAtTime(charge?285:sweep?500:52,t+length);
    const volume=charge?.22:sweep?.075:heavy?.16:contact?.09:.5;
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(volume*v,t+battleMs(.025));
    g.gain.exponentialRampToValueAtTime(.001,t+length);
    tone.connect(g);g.connect(a.destination);tone.start(t);tone.stop(t+length);
    let stopped=false;
    tone.onended=()=>{stopped=true;tone.disconnect();g.disconnect()};
    return ()=>{if(stopped||!charge)return;stopped=true;const now=a.currentTime;g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(.001,now,.006);tone.stop(now+.025)};
  };
  const knock=()=>{const v=bgmVol();if(!v||FAST)return;const a=ctx();if(!a)return;const t=a.currentTime,g=a.createGain();g.connect(a.destination);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5*v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.12);
    const o=a.createOscillator();o.type="triangle";o.frequency.setValueAtTime(720,t);o.frequency.exponentialRampToValueAtTime(380,t+.1);o.connect(g);o.start(t);o.stop(t+.13);
    const o2=a.createOscillator(),g2=a.createGain();o2.frequency.value=1500;g2.gain.setValueAtTime(.18*v,t);g2.gain.exponentialRampToValueAtTime(.0001,t+.04);o2.connect(g2);g2.connect(a.destination);o2.start(t);o2.stop(t+.05)};
  const stamp=()=>{const v=bgmVol();if(!v||FAST)return;const a=ctx();if(!a)return;const t=a.currentTime,g=a.createGain();g.connect(a.destination);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.9*v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+.28);
    const o=a.createOscillator();o.frequency.setValueAtTime(170,t);o.frequency.exponentialRampToValueAtTime(60,t+.25);o.connect(g);o.start(t);o.stop(t+.3);
    const n=a.createBufferSource(),buf=a.createBuffer(1,Math.round(a.sampleRate*.08),a.sampleRate),d=buf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);
    const f=a.createBiquadFilter();f.type="lowpass";f.frequency.value=900;const g2=a.createGain();g2.gain.value=.5*v;n.buffer=buf;n.connect(f);f.connect(g2);g2.connect(a.destination);n.start(t)};
  document.addEventListener("pointerdown",ev=>{const b=ev.target.closest("button");if(b&&!b.disabled&&!b.closest("#qov .opts"))knock()},true);
  document.addEventListener("animationstart",ev=>{if(ev.animationName==="qstamp")stamp()},true)}
/*__TOWER_JS__*/
/*__RELIC_JS__*/
/*__GACHA_JS__*/
/*__DAILY_JS__*/
/*__FUSION_JS__*/
/*__JOURNEY_JS__*/
if(GO_LOBBY)history.replaceState(null,"",location.pathname);
if(FAST){$("titlescr").classList.remove("on");openMap()}
else if(GO_LOBBY){
  $("ts-note").textContent="正在確認登入狀態……";$("ts-go").disabled=true;
  checkCloud().then(ok=>{$("ts-go").disabled=false;if(ok&&(!cloud.on||cloudReady())){$("titlescr").classList.remove("on");openLobby()}else openTitle(!ok)});
}
else openTitle();
}
