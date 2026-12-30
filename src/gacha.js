/* ---------- 取經籤筒：抽籤收集卡（2026-12-04；build.py 把這個檔放進 game.js 同一個範圍）----------
   用遊戲裡賺的妖丹抽成語典故收集卡。凡品＝32 位魔王、靈品＝20 位神佛、仙品＝師徒四人（解鎖頭像框）。
   存檔 save.gacha（gcFix／gcMerge 在 game.js 開頭）：own 各卡張數、xiang 香火、pity 距上次仙品抽數、n 總抽數、free 今天免費抽的日期、tix 籤、tl 已領過的送籤紀錄、wear 戴的稱號與頭像框。 */
const GC={one:10,ten:90,rate:[0,.80,.17,.03],xiang:[0,2,8,30],exc:[0,10,40,150],pity:GC_PITY}; /* 價格與香火依集卡試算：集一半約 37 抽、集滿約 180 抽 */
const GC_RN=["","凡品","靈品","仙品"];
/* 第 9 關以後的魔王，遊戲資料只有典故名稱，這裡補成語（[成語, 意思, 和原著的關係]）。2026-12-04 Claude 擬，待老師確認 */
const GC_CY={
 baigu:["千變萬化","形容變化極多。","白骨精三次變化成村姑、老婦、老翁，想騙過唐僧。"],
 huangpao:["引狼入室","比喻把壞人引進自己家裡，自招禍害。","寶象國王把奎木狼變的黃袍怪招進朝中當駙馬。"],
 yinjiao:["依樣畫葫蘆","比喻照著樣子模仿，沒有創新。","悟空變出一個假葫蘆，騙走銀角大王的紫金紅葫蘆。"],
 qingshi:["鳩佔鵲巢","比喻強佔別人的位置或住所。","獅子精把烏雞國王推下井，自己變成國王坐上王位。"],
 honghai:["火上加油","比喻使情況更加嚴重。","龍王降雨想滅三昧真火，火反而燒得更旺。"],
 tuolong:["渾水摸魚","比喻趁混亂的時候謀取利益。","鼉龍躲在黑水河的渾水裡，趁機捲走唐僧。"],
 huli:["呼風喚雨","原指神仙法力，後比喻能掌控局勢。","車遲國三位大仙和唐僧師徒比賽求雨。"],
 linggan:["漏網之魚","比喻僥倖逃脫的人。","靈感大王本是觀音蓮花池裡的金魚，趁海潮溜了出來。"],
 dujiao:["束手無策","比喻毫無辦法。","金剛琢套走所有兵器法寶，天兵天將都拿青牛精沒辦法。"],
 xiezi:["蛇蠍心腸","比喻心腸狠毒。","蠍子精用倒馬毒樁刺人，連如來都被她扎過。"],
 liuer:["魚目混珠","比喻拿假的冒充真的。","六耳獼猴變成悟空的樣子，連觀音都分不出真假。"],
 niumo:["九牛二虎之力","比喻花了極大的力氣。","悟空三借芭蕉扇，費盡力氣才降服牛魔王。"],
 jiutou:["黯然失色","比喻相比之下失去光彩。","九頭蟲偷走祭賽國寶塔的舍利，寶塔從此失去光芒。"],
 huangmei:["冒名頂替","假冒別人的名義去做事。","黃眉大王假造小雷音寺，冒充如來佛祖。"],
 saitaisui:["掩耳盜鈴","比喻自己欺騙自己。","賽太歲的寶貝是紫金鈴，悟空設法把鈴偷到手。"],
 baiyan:["眼花撩亂","形容東西繁多複雜，看得眼睛發花。","百眼魔君脅下千隻眼睛放出金光，把人罩住。"],
 baixiang:["盲人摸象","比喻只看到一部分就亂下結論。","黃牙白象用長鼻捲人，是獅駝嶺的二大王。"],
 dapeng:["鵬程萬里","比喻前程遠大。","大鵬金翅鵰一扇翅膀就能飛九萬里，連悟空都追不上。"],
 bailu:["指鹿為馬","比喻故意顛倒是非。","白鹿精變成國丈，騙比丘國王拿小孩的心肝做藥引。"],
 laoshu:["抱頭鼠竄","形容狼狽逃跑的樣子。","老鼠精一打不過就鑽進無底洞，到處躲藏。"],
 baozi:["管中窺豹","比喻只看到一小部分。","隱霧山的豹子精用分瓣梅花計，騙走唐僧。"],
 jiuling:["一呼百應","形容響應的人很多。","九靈元聖一聲令下，獅子孫子們全都出來助陣。"],
 xiniu:["心有靈犀","比喻彼此心意相通。","辟寒、辟暑、辟塵三位大王都是犀牛精，犀角各有神通。"],
 yutu:["守株待兔","比喻不知變通，妄想不勞而獲。","玉兔精變成天竺國公主，拋繡球想招唐僧當駙馬。"]};
const GC_HERO={wk:"形容眼光銳利，能看穿真假。悟空在老君的八卦爐裡被煙燻出一雙火眼金睛。",bj:"形容貪吃又懶惰。八戒一路上最愛吃、最想偷懶，卻也常常逗得大家發笑。",
 ss:"做事不怕辛苦，也不怕被埋怨。沙僧一路挑著行李，從不抱怨。",bl:"比喻精神旺盛、身體健壯。白龍馬本是西海龍王的三太子，化成白馬馱唐僧取經。"};
const GC_FRAME={wk:"gc-av-wukong",bj:"gc-av-bajie",ss:"gc-av-shaseng",bl:"gc-av-bailongma"};
const GC_VOLN="一二三四五六七八";
let GC_CARDS=null; /* 卡片插畫 art/gc-<id>.webp：2026-12-04 改成工筆淡彩重繪（腳本 xiyou-art/cardgb.sh） */
const gcCards=()=>GC_CARDS||(GC_CARDS=[
 ...STAGES.filter(s=>BOSS[s.boss]).map(s=>{const b=BOSS[s.boss],x=GC_CY[s.boss];return {id:"b-"+s.boss,r:1,n:b.n,img:"art/gc-b-"+s.boss+".webp",cy:x?x[0]:b.cy,mean:x?x[1]:b.mean||"",note:x?x[2]:"",story:x?b.cy:"",sub:`${b.foe.title}｜第 ${s.id} 關「${s.name}」`,vol:Math.ceil(s.id/4)}}),
 ...Object.keys(SF).map(k=>({id:"s-"+k,r:2,n:SF[k].n,img:`art/gc-s-${k}.webp`,cy:"",mean:"",note:"",story:"",sub:SF[k].from,vol:SF[k].vol})),
 ...["wk","bj","ss","bl"].map(k=>({id:"h-"+k,r:3,n:CH[k].n,img:`art/gc-h-${k}.webp`,cy:CH[k].cy,mean:GC_HERO[k],note:"",story:"",sub:"師徒四人珍藏卡｜收集後可以戴上專屬頭像框",hero:k}))]);
const gcByR=r=>gcCards().filter(c=>c.r===r);
const gcDay=(t=Date.now())=>new Date(t+8*36e5).toISOString().slice(0,10); /* 台北時間的日期 */
const gcG=()=>gcFix(save.gacha);
const gcOpen=()=>true; /* 一開始就能抽（新玩家也有每日免費一抽） */
const gcFreeOk=()=>gcG().free!==gcDay();
/* 送籤：同一個紀錄只送一次（錯題本全對每天一次、鎮妖塔守關每月每層一次） */
/* 紀錄滿 200 筆先刪日期最早的；沒有日期的成就代號另有 save.feat 把關 */
const gcWhen=k=>/\d{4}-\d{2}(-\d{2})?/.exec(k)?.[0]||"";
const gcTicket=key=>{const g=gcG();if(g.tl[key])return false;g.tl[key]=1;g.tix++;const ks=Object.keys(g.tl);if(ks.length>200)ks.sort((a,b)=>gcWhen(a)<gcWhen(b)?-1:1).slice(0,ks.length-200).forEach(k=>delete g.tl[k]);return true};
/* 抽 n 支：先決定稀有度（50 抽保底仙品、十連保底靈品），再抽卡；重複換香火 */
const gcRoll=n=>{const g=gcG(),rs=[];
  for(let i=0;i<n;i++){g.pity++;const x=Math.random();let r=g.pity>=GC.pity?3:x<GC.rate[3]?3:x<GC.rate[3]+GC.rate[2]?2:1;if(r===3)g.pity=0;rs.push(r)}
  if(n>=10&&!rs.some(r=>r>=2))rs[n-1]=2;
  return rs.map(r=>{const l=gcByR(r),c=l[Math.floor(Math.random()*l.length)],isNew=!g.own[c.id];g.own[c.id]=(g.own[c.id]||0)+1;g.n++;if(!isNew)g.xiang+=GC.xiang[r];return {c,isNew}})};
/* 稱號與頭像框：鎮妖塔的稱號／塔頂框＋集滿一卷魔王卡的「第○卷成語通」＋仙品師徒卡的頭像框；再劫稱號在 extras.js */
const gcTitles=()=>{const t=save.tower.title,g=gcG(),low=JIE[0].title,jt=jieTitles(),out=jt.filter(x=>x!==low);if(t.top)out.push("鎮妖塔・塔頂");if(t.ten)out.push("鎮妖塔・十層");if(jt.includes(low))out.push(low);
  for(let v=1;v<=8;v++){const l=gcByR(1).filter(c=>c.vol===v);if(l.length&&l.every(c=>g.own[c.id]))out.push(`第${GC_VOLN[v-1]}卷成語通`)}return out};
const gcFrames=()=>{const g=gcG(),out=[];if(save.tower.title.top)out.push(["tower","鎮妖塔・塔頂","art/tower-frame.webp"]);
  for(const k of ["wk","bj","ss","bl"])if(g.own["h-"+k])out.push([k,CH[k].n,`art/${GC_FRAME[k]}.webp`]);return out};
/* 大廳名字旁的稱號與頭像框：有選就用選的（還擁有才算），沒選就用最好的那個 */
const gcWear=()=>{const g=gcG(),ts=gcTitles(),fs=gcFrames();
  const ti=g.wear.title==="-"?"":ts.includes(g.wear.title)?g.wear.title:ts[0]||"";
  const fr=g.wear.frame==="-"?null:fs.find(f=>f[0]===g.wear.frame)||fs[0]||null;
  $("lb-title").hidden=!ti;$("lb-title").textContent=ti;
  const av=document.querySelector(".lb-av");av.classList.toggle("framed",!!fr);av.style.setProperty("--avf",fr?`url(${fr[2]})`:"none")};
const gcLobby=()=>{const t=document.querySelector('.lb-tab[data-go="gacha"]');if(t)t.classList.toggle("dot",gcFreeOk());gcWear()};
/* ---------- 畫面 ---------- */
let gcTab="res",gcBusy=false,gcLast=[];
const gcCard=(c,o={})=>`<button class="gc-card r${c.r}${o.none?" none":""}${o.back?" back":""}${o.glow&&c.r>1?" glow"+c.r:""}" data-gc="${c.id}" aria-label="${o.none?"還沒收集的卡":c.n+"（"+GC_RN[c.r]+"）"}"><span class="in"><span class="f"><span class="pic"><img src="${c.img}" alt="" loading="lazy"></span><span class="fr"></span><span class="nm${!o.none&&c.n.length>5?" sm":""}">${o.none?"？？？":c.n}</span><span class="rk">${GC_RN[c.r]}</span>${o.isNew?'<span class="new">NEW</span>':""}${o.dup?`<span class="dup">香火+${GC.xiang[c.r]}</span>`:""}</span><span class="b"></span></span></button>`;
const gcTop=()=>{const g=gcG();$("gc-dan").textContent=save.dan;$("gc-tix").textContent=g.tix;$("gc-xiang").textContent=g.xiang;
  const free=gcFreeOk();$("gc-free").disabled=!free||gcBusy;$("gc-free").textContent=free?"每日免費抽一支":"今天的免費籤抽過了";
  $("gc-one").disabled=gcBusy||(g.tix<1&&save.dan<GC.one);$("gc-one").textContent=g.tix>0?`抽一支・用 1 支籤（剩 ${g.tix}）`:`抽一支・${GC.one} 妖丹`;
  $("gc-ten").disabled=gcBusy||save.dan<GC.ten;$("gc-ten").textContent=`十連抽・${GC.ten} 妖丹`;
  $("gc-pity").textContent=`再抽 ${GC.pity-g.pity} 次內一定出仙品・十連必有靈品以上`};
const gcGroup=(t,list,sub)=>{const g=gcG(),n=list.filter(c=>g.own[c.id]).length;return `<div class="gc-group"><h4>${t}<small>${n} / ${list.length}${sub||""}</small></h4><div class="gc-bar"><i style="width:${n/list.length*100}%"></i></div><div class="gc-cards">${list.map(c=>gcCard(c,{none:!g.own[c.id]})).join("")}</div></div>`};
const gcDrawBook=()=>{const g=gcG(),all=gcCards(),own=all.filter(c=>g.own[c.id]).length,ts=gcTitles(),fs=gcFrames();
  const tSel=g.wear.title==="-"?"-":ts.includes(g.wear.title)?g.wear.title:ts[0]||"-",fSel=g.wear.frame==="-"?"-":(fs.find(f=>f[0]===g.wear.frame)||fs[0]||["-"])[0];
  $("gc-t-book").innerHTML=`<h3>收藏冊　${own} / ${all.length}</h3>
   <div class="gc-wear"><div><b>大廳稱號</b>${ts.length?[["-","不顯示"],...ts.map(t=>[t,t])].map(([k,n])=>`<button class="go2" data-gct="${k}" aria-pressed="${tSel===k}">${n}</button>`).join(""):"<span class='gc-hint'>集滿一卷魔王卡，或在鎮妖塔登上第 10 層，就能得到稱號。</span>"}</div>
   <div><b>頭像框</b>${fs.length?[["-","不戴","" ],...fs].map(([k,n,src])=>`<button class="go2" data-gcf="${k}" aria-pressed="${fSel===k}">${src?`<img src="${src}" alt="">`:""}${n}</button>`).join(""):"<span class='gc-hint'>抽到仙品（師徒四人）珍藏卡，或登上鎮妖塔塔頂，就能戴頭像框。</span>"}</div></div>`+
   gcGroup("仙品・師徒四人",gcByR(3),"　每張解鎖一種頭像框")+gcGroup("靈品・神佛",gcByR(2))+
   [...Array(8)].map((_,i)=>{const l=gcByR(1).filter(c=>c.vol===i+1);const full=l.every(c=>g.own[c.id]);return gcGroup(`凡品・第${GC_VOLN[i]}卷魔王`,l,full?`　已得稱號「第${GC_VOLN[i]}卷成語通」`:"　集滿得稱號")}).join("")};
let gcExR=0;
const gcDrawEx=()=>{const g=gcG(),miss=gcCards().filter(c=>!g.own[c.id]&&(!gcExR||c.r===gcExR));
  $("gc-t-ex").innerHTML=`<h3>香火兌換</h3><p class="gc-hint">重複的卡會換成香火（凡品 ${GC.xiang[1]}、靈品 ${GC.xiang[2]}、仙品 ${GC.xiang[3]}）。香火可以直接換一張還沒收集到的卡：凡品 ${GC.exc[1]}、靈品 ${GC.exc[2]}、仙品 ${GC.exc[3]}。目前有 <b>${g.xiang}</b> 香火。</p>
   <div class="gc-filter">${[[0,"全部"],[1,"凡品"],[2,"靈品"],[3,"仙品"]].map(([r,n])=>`<button class="go2" data-gcr="${r}" aria-pressed="${gcExR===r}">${n}</button>`).join("")}</div>`+
   (miss.length?`<div class="gc-cards">${miss.map(c=>`<div>${gcCard(c,{none:true})}<button class="go2 gc-exb" data-gcx="${c.id}" aria-label="用 ${GC.exc[c.r]} 香火換這張" ${g.xiang<GC.exc[c.r]?"disabled":""}>換 ${GC.exc[c.r]}</button></div>`).join("")}</div>`:`<p>${gcExR?"這個稀有度已經全部收集完成！":"全部收集完成！"}</p>`)};
const gcDrawRule=()=>{$("gc-t-rule").innerHTML=`<h3>機率與規則</h3>
  <table class="gc-tbl"><thead><tr><th>稀有度</th><th>卡片</th><th>機率</th><th>重複換香火</th></tr></thead><tbody>
  <tr><td><b>凡品</b>（木框）</td><td>32 位魔王（成語、典故卡）</td><td>${GC.rate[1]*100}%</td><td>${GC.xiang[1]}</td></tr>
  <tr><td><b>靈品</b>（玉框）</td><td>20 位神佛</td><td>${GC.rate[2]*100}%</td><td>${GC.xiang[2]}</td></tr>
  <tr><td><b>仙品</b>（金框）</td><td>師徒四人珍藏卡（附頭像框）</td><td>${GC.rate[3]*100}%</td><td>${GC.xiang[3]}</td></tr></tbody></table>
  <ul class="gc-ul"><li><b>保底</b>：十連抽一定有一張靈品以上；連續 ${GC.pity} 抽沒出仙品，第 ${GC.pity} 抽一定是仙品。</li>
  <li><b>只用遊戲裡賺的妖丹</b>，沒有真錢。</li>
  <li><b>妖怪覺醒</b>：同時收服妖怪並擁有牠的魔王卡，帶牠上場時血量、攻擊 +10%，反叛率降低 5 個百分點。熟練度 3 星且已覺醒時，反叛率固定為 0%，開戰有機會說覺醒台詞。</li>
  <li><b>神佛開光</b>：擁有神佛卡且神佛已加入，請祂加持並打贏一場，道行額外 +2。</li>
  <li><b>師徒真身</b>：抽到師徒仙品卡，該角色出戰時血量、攻擊 +5%，擔任主角時開戰能量 +1。</li>
  <li><b>每天免費抽一支</b>（台北時間每天 0:00 更新）；錯題本一輪全部答對（每天一次）、鎮妖塔每月第一次通過守關層（第 5、10、15、20 層），各送 1 支籤；今日一難集章到指定數量也送籤。</li>
  <li><b>重複的卡換成香火</b>，香火可以直接換還沒收集到的卡。</li>
  <li>集滿一卷的魔王卡得到稱號「第○卷成語通」；仙品師徒卡可以在收藏冊戴上專屬頭像框。</li></ul>`};
const gcShow=k=>{gcTab=k;document.querySelectorAll("[data-gctab]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.gctab===k));
  for(const x of ["res","book","ex","rule"])$("gc-t-"+x).hidden=x!==k;
  if(k==="book")gcDrawBook();if(k==="ex")gcDrawEx();if(k==="rule")gcDrawRule()};
const gcDraw=async(n,pay)=>{if(gcBusy)return;gcBusy=true;pay();const res=gcRoll(n);persist();gcShow("res");gcTop();
  $("gc-tong").classList.add("shake");await sleep(850);$("gc-tong").classList.remove("shake");
  const s=$("gc-stick");s.classList.remove("fly");void s.offsetWidth;s.classList.add("fly");await sleep(500);
  const best=Math.max(...res.map(x=>x.c.r));
  $("gc-res-h").textContent=n===1?`抽到：${res[0].c.n}（${GC_RN[res[0].c.r]}）`:`十連抽結果${best===3?"：出現仙品！":best===2?"：有靈品！":""}`;
  $("gc-res").classList.toggle("one",n===1);
  $("gc-res").innerHTML=res.map(x=>gcCard(x.c,{back:true,isNew:x.isNew,dup:!x.isNew,glow:true})).join("");
  for(const e of $("gc-res").children){await sleep(n===1?250:170);e.classList.remove("back")}
  $("gc-res-hint").textContent="點卡片可以看成語、典故的說明。重複的卡會自動換成香火。";
  await gcAwakeTalk(res);
  gcBusy=false;gcTop()};
/* 第一次覺醒／開光／真身：翻完卡後依序播旁白＋台詞（魔王卡要已收服；重複卡不播） */
const gcAwakeTalk=async res=>{const L=res.filter(x=>x.isNew).flatMap(x=>{const id=x.c.id.slice(2);
    if(x.c.r===1)return save.caught[id]?awakeTalk(id):[];if(x.c.r===2)return SF[id]?litTalk(id):[];if(x.c.r===3)return CH[id]?zsTalk(id):[];return []});
  if(!L.length)return;await sleep(600);await storyTop(L)};
const gcOpenCard=c=>{const g=gcG();$("gc-m-card").innerHTML=gcCard(c,{});
  $("gc-m-txt").innerHTML=`<h3>${c.n}<span class="gc-chip">${GC_RN[c.r]}</span></h3>${c.cy?`<div class="gc-cy">${c.cy}</div>`:""}${c.mean?`<p>${c.mean}</p>`:""}${c.note?`<p>${c.note}</p>`:""}${c.story?`<p class="gc-hint">原著典故：${c.story}</p>`:""}<p>${c.sub}</p>${c.r===1&&g.own[c.id]&&typeof awake==="function"?`<p class="gc-hint">${awake(c.id.slice(2))?"<b>✦ 已覺醒</b>：帶牠上場時血量、攻擊 +10%，反叛率 −5%。":"收服這隻妖怪後就會覺醒（血量、攻擊 +10%，反叛率 −5%）。"}</p>`:""}${c.r===2&&g.own[c.id]&&typeof sfLit==="function"?`<p class="gc-hint">${sfOpen(c.id.slice(2))?"<b>光 已開光</b>：請祂加持時打贏一場，道行額外 +2。":"這位神佛加入後就會開光（加持時打贏一場，道行額外 +2）。"}</p>`:""}${c.r===3&&g.own[c.id]?`<p class="gc-hint"><b>真 已現真身</b>：${c.n}上場時血量、攻擊 +5%，當主角開戰能量 +1。</p>`:""}<p class="gc-hint">已擁有 ${g.own[c.id]||0} 張</p><button class="go2" id="gc-m-close">關閉</button>`;
  $("gc-modal").classList.add("on");$("gc-m-close").focus()};
const openGacha=()=>{leaveLobby();stage=null;loadViewImages("gacha");bgm("menu");gcTop();$("gc-res").innerHTML=gcLast;gcShow(gcTab);$("gacha").classList.add("on");$("gc-back").focus({preventScroll:true});coach("gacha").then(()=>$("gc-back").focus({preventScroll:true}))};
$("gc-free").onclick=()=>gcDraw(1,()=>{gcG().free=gcDay()});
$("gc-one").onclick=()=>gcDraw(1,()=>{const g=gcG();if(g.tix>0)g.tix--;else save.dan-=GC.one});
$("gc-ten").onclick=()=>gcDraw(10,()=>{save.dan-=GC.ten});
$("gc-back").onclick=()=>{$("gacha").classList.remove("on");gcLast=$("gc-res").innerHTML;openLobby()};
$("gacha").addEventListener("click",ev=>{const e=ev.target,g=gcG();
  const t=e.closest("[data-gctab]");if(t){gcShow(t.dataset.gctab);return}
  const ti=e.closest("[data-gct]");if(ti){g.wear.title=ti.dataset.gct;persist();gcDrawBook();return}
  const fr=e.closest("[data-gcf]");if(fr){g.wear.frame=fr.dataset.gcf;persist();gcDrawBook();return}
  const fl=e.closest("[data-gcr]");if(fl){gcExR=+fl.dataset.gcr;gcDrawEx();return}
  const x=e.closest("[data-gcx]");if(x){const c=gcCards().find(c=>c.id===x.dataset.gcx);if(c&&!g.own[c.id]&&g.xiang>=GC.exc[c.r]){g.xiang-=GC.exc[c.r];g.own[c.id]=1;persist();gcTop();gcDrawEx();gcOpenCard(c)}return}
  const c=e.closest(".gc-card");if(c&&!c.closest("#gc-m-card")&&!c.classList.contains("none")&&!c.classList.contains("back")){gcOpenCard(gcCards().find(x=>x.id===c.dataset.gc));return}
  if(e.id==="gc-modal"||e.closest("#gc-m-close"))$("gc-modal").classList.remove("on")});
addEventListener("keydown",e=>{if(e.key==="Escape"&&$("gc-modal").classList.contains("on")){$("gc-modal").classList.remove("on");e.stopImmediatePropagation()}},true);
