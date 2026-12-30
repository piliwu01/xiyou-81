/* ---------- 魔王會記仇、妖怪羈絆、隱藏成就（2026-12-30；build.py 把這個檔放進 game.js 同一個範圍）----------
   存檔：save.grudge[魔王]=[上次贏1／輸0, 連敗幾場, 時間]；save.feat[代號]=第一次達成的時間。合併寫在 game.js 的 xtMerge。 */
/* [上次學生輸：嘲諷, 上次學生贏：緊張]，只改開場台詞，不影響數值 */
const GRUDGE={
 yin:["上回沒把你們嚼爛，這次自己送上門？","又、又是你們……雙叉嶺借你們過就是了！"],
 xiong:["手下敗將，我的熊掌還沒打過癮呢！","別過來！上次的傷我還沒養好……"],
 te:["在下早說過，諸位不是對手。請回吧。","怎麼又是你們……在下只想好好清修啊！"],
 liuzei:["六個打你們，上回輕鬆，這回也輕鬆！","快、快分頭跑！上次那幾個又來了！"],
 bai:["上回輸得不夠？非要再來一趟，畫蛇添足。","我、我只是路過，這就蛻皮走人！"],
 heixiong:["上回打得你們丟盔棄甲，這回留下什麼寶貝？","袈裟真的不在我這兒！別、別再打了！"],
 hu:["先鋒我一個就夠了，連大王都不用出來！","又得脫一次虎皮……這回能不能打輕點？"],
 huangfeng:["上次的沙子，從眼睛裡洗乾淨了沒？","這、這回你們沒帶定風丹吧？"],
 baigu:["上回被我騙得團團轉，還敢再來？","這次該變成誰，你們才認不出來……"],
 huangpao:["上回放你們走，是給我那渾家面子！","又來了……莫非天庭派人來點卯？"],
 yinjiao:["上回沒答應算你命大，這次我再叫一聲！","我、我不叫了，你也千萬別叫我的名字！"],
 qingshi:["本王的寶座，豈是你們搶得走的？","文殊菩薩沒跟你們一起來吧？"],
 honghai:["哈哈，上回被本大王的火燒怕了吧！","你、你別過來，我叫我爹來喔！"],
 tuolong:["上回沒蒸熟，這次多添幾把柴！","別跟我表哥說！我、我讓你們過河！"],
 huli:["鬥法輸過一次還不服？貧道奉陪到底！","這次……能不能別比砍頭？"],
 linggan:["上回嚇得掉進冰河了吧？水裡再見！","別拿竹籃！看到竹籃我就發抖……"],
 dujiao:["兵器都收好了嗎？我這圈子又癢了！","你們沒去找老君吧？真的沒有吧？"],
 xiezi:["上回那一針還疼嗎？我再幫你扎一下！","附近……沒有公雞吧？"],
 liuer:["輸給我的那個，還好意思叫大聖？","你怎麼每次都認得出來！"],
 niumo:["賢弟，上回那一棍打得你還疼吧？","潑猴，怎麼又是你！老牛今天不想打架……"],
 jiutou:["九個頭都還記得你們輸的樣子！","那條狗……今天沒跟來吧？"],
 huangmei:["上回拜得不夠誠心，再跪一次！","彌勒他……該不會就在你們後面吧？"],
 saitaisui:["上回的煙沙吃飽了沒？再來一口！","鈴鐺我抱緊了，這回誰也別想掉包！"],
 baiyan:["上回的毒茶不錯吧？我再泡一杯。","我這一千隻眼睛，都不想看到你們……"],
 baixiang:["上次捲得你喘不過氣，這次捲得更緊！","別再抓我的鼻子！那裡最怕痛了！"],
 dapeng:["上回連我的影子都追不上，還來？","哼，我只是……還沒吃飽才輸的！"],
 bailu:["國丈我奏明國王，再治你們一次罪！","你們可別告訴壽星，我又偷跑出來了……"],
 laoshu:["上回在洞裡迷路了吧？這次更深喔！","牌位我收起來了，別去告訴我義父！"],
 baozi:["上回的假人頭騙得你們好苦吧？哈哈！","起霧！快起霧！別讓他們看見我！"],
 jiuling:["九張嘴叼你們幾個，綽綽有餘！","別、別帶天尊來，有話好說……"],
 xiniu:["上回的燈油還沒燒完，你們又來添了？","四木禽星……今天沒跟著來吧？"],
 yutu:["上次的繡球沒接穩，這次可別跑！","我把藥搗完就回月宮，真的！"]};
/* 舊存檔沒有「上次」的紀錄，改看這一關有沒有贏過 */
const grudgeLast=k=>{const g=save.grudge[k];if(g)return g[0];const s=STAGES.find(x=>x.boss===k),a=s&&save.sl[s.id];
  return s&&save.cleared[s.id]||a?.[1]?1:a?.[0]?0:-1};
const grudgeLine=st=>{if(st.tower||st.trial||!GRUDGE[st.boss])return "";const w=grudgeLast(st.boss);return w<0?"":GRUDGE[st.boss][w]};

/* 羈絆：隊伍湊齊 who 就發動，一場最多一組（由上往下找）。who 可以是師徒或收服的主線妖怪，融合妖怪不算 */
const TIES=[
 {id:"family",n:"一家團圓",hint:"積雷山與火雲洞，父子重逢",who:["niumo","honghai"],up:"atk",say:[["honghai","爹！孩兒來了！"],["niumo","好孩子，跟爹一起上！"]],tail:"鐵扇公主遠遠搧來一陣順風",foe:["f-tieshan","鐵扇公主看見一家人，手也軟了"]},
 {id:"monkey",n:"真假美猴王",hint:"兩個一模一樣的大聖",who:["wk","liuer"],up:"atk",say:[["liuer","我才是齊天大聖！"],["wk","少囉嗦，比誰打得多！"]]},
 {id:"cousin",n:"龍族表兄弟",hint:"西海龍宮的親戚",who:["bl","tuolong"],up:"hp",say:[["tuolong","表哥……這次不綁我了吧？"],["bl","好好走正路，就不綁你。"]]},
 {id:"moon",n:"廣寒舊事",hint:"月宮裡的老相識",who:["bj","yutu"],up:"mor",say:[["bj","玉兔妹妹，嫦娥可好？"],["yutu","天蓬元帥，你還敢問！"]]},
 {id:"ridge",n:"雙叉嶺三友",hint:"唐僧離開長安後最先遇上的三個",who:["yin","xiong","te"],up:"atk",say:[["yin","熊兄、特兄，好久不見！"],["xiong","這回不吃人，吃齋飯！"],["te","在下帶了點心。"]]},
 {id:"robe",n:"佛衣會",hint:"黑風山上的一場聚會",who:["heixiong","bai"],up:"mor",say:[["bai","熊兄，佛衣會何時再辦？"],["heixiong","先打完這場再說！"]]},
 {id:"wind",n:"黃風嶺主從",hint:"大王與他的開路先鋒",who:["huangfeng","hu"],up:"atk",say:[["hu","大王，先鋒來開路！"],["huangfeng","去吧，我替你送一陣風！"]]},
 {id:"laojun",n:"兜率宮舊識",hint:"都是從太上老君身邊跑出來的",who:["yinjiao","dujiao"],up:"hp",say:[["yinjiao","青牛兄，你也偷跑過？"],["dujiao","噓，別讓老君聽見！"]]},
 {id:"guanyin",n:"落伽山同門",hint:"後來都到觀音菩薩座下",who:["heixiong","honghai"],up:"hp",say:[["heixiong","善財童子，守山大神在此！"],["honghai","熊叔，今天別想偷懶！"]]},
 {id:"shituo",n:"獅駝結義",hint:"獅駝嶺的二大王與三大王",who:["baixiang","dapeng"],up:"atk",say:[["dapeng","二哥，誰先抓到算誰的！"],["baixiang","三弟，你飛慢一點！"]]}];
const TIE_UP={atk:"全隊攻擊 +5%",hp:"全隊血量 +5%",mor:"全隊士氣 +1"};
const tieOf=ids=>TIES.find(t=>t.who.every(k=>ids.includes(k)));
const tieName=k=>CH[k]?.n||BOSS[k].n;
const tieNote=()=>{const t=tieOf([pickMain,...pickAllies]);return t?`<br><span class="pvline">羈絆「<b>${t.n}</b>」：${TIE_UP[t.up]}</span>`:""};
const tieStart=async()=>{
  const at=k=>party.find(p=>p.hp>0&&(p.id===k||p.mid===k)),t=tieOf(party.filter(p=>p.hp>0).map(p=>p.mid||p.id));if(!t)return;
  if(t.up==="atk")party.forEach(p=>{p.atk=Math.round(p.atk*1.05)});
  else if(t.up==="hp")party.forEach(p=>{const n=Math.round(p.max*1.05);p.hp=Math.min(n,p.hp+n-p.max);p.max=n});
  else setMorale(1);
  if(!save.feat["t-"+t.id]){save.feat["t-"+t.id]=Date.now();persist()}
  banner("羈絆・"+t.n,true,1500);
  for(const [k,line] of t.say){bubble(at(k),line);await sleep(1100)}
  const tail=t.foe&&foes.some(f=>f.id===t.foe[0])?t.foe[1]:t.tail;
  sayOne(`羈絆「${t.n}」：${tail?tail+"，":""}${TIE_UP[t.up]}！`,2200,`羈絆「${t.n}」：${TIE_UP[t.up]}！`);update();await sleep(1200)};

/* at＝只在這一關（關卡編號或魔王）能達成，給地圖的關卡卷軸用 */
/* 隱藏成就：達成才揭曉，每個送 1 支取經籤（gcTicket 的代號讓兩台裝置不會重複給）。w＝打贏主線一般關卡時檢查；其餘由其他地方直接給 */
const FEATS=[
 {id:"blind",n:"不必看穿",d:"沒有用過「揭露弱點」就過關",w:c=>!stats.rev},
 {id:"gao",n:"高老莊的女婿",d:"用豬八戒當主角，打贏「失卻袈裟」（收降八戒那一段）",at:6,w:c=>stage.id===6&&isMain("bj")},
 {id:"sand",n:"流沙河的故人",d:"用沙悟淨當主角，打贏「請求靈吉」（收降沙僧那一段）",at:8,w:c=>stage.id===8&&isMain("ss")},
 {id:"real",n:"我才是真的",d:"用孫悟空當主角，打贏六耳獼猴",at:"liuer",w:c=>stage.boss==="liuer"&&isMain("wk")},
 {id:"kin",n:"家法伺候",d:"用白龍馬當主角，打贏表弟鼉龍",at:"tuolong",w:c=>stage.boss==="tuolong"&&isMain("bl")},
 {id:"calm",n:"定風",d:"請靈吉菩薩加持，打贏黃風怪",at:"huangfeng",w:c=>stage.boss==="huangfeng"&&sfNow==="lingji"},
 {id:"child",n:"善財童子",d:"請觀音菩薩加持，打贏紅孩兒",at:"honghai",w:c=>stage.boss==="honghai"&&sfNow==="guanyin"},
 {id:"home",n:"清官難斷家務事",d:"帶著紅孩兒，打贏牛魔王和鐵扇公主",at:"niumo",w:c=>stage.boss==="niumo"&&party.some(p=>p.mid==="honghai")},
 {id:"all",n:"一字不差",d:"答 8 題以上全部答對，打贏一關",w:c=>stats.asked>=8&&stats.right===stats.asked},
 {id:"edge",n:"命懸一線",d:"主角血量剩 10% 以下時打贏",w:c=>main.hp>0&&main.hp<=main.max*.1},
 {id:"again",n:"百折不撓",d:"同一隻魔王連輸 3 場以上，終於打贏",w:c=>c.streak>=3},
 {id:"bare",n:"師徒同心",d:"只靠師徒四人，不請神佛也不用道具，打贏一關",w:c=>party.every(p=>CH[p.id])&&!sfNow&&!stats.pills},
 {id:"nian",n:"爆竹一聲除舊歲",d:"春節活動打跑年獸"},
 {id:"gift",n:"物歸原主",d:"聖誕活動打跑雪鹿大王，追回禮物"},
 {id:"bell",n:"辭舊迎新",d:"跨年活動打跑倒數鐘王，敲響新年鐘聲"},
 {id:"year",n:"四時有節",d:"完成過 8 種不同的節慶活動"},
 {id:"lamp",n:"燈謎狀元",d:"元宵活動當天的燈謎，全部一次猜中"}];
/* 給成就；回傳這次新達成的那一個 */
const featGive=id=>{if(save.feat[id])return null;save.feat[id]=Date.now();gcTicket("feat-"+id);return FEATS.find(f=>f.id===id)};
/* 結算時呼叫（在存檔之前）：更新記仇、檢查成就，回傳結算畫面要加的列 */
const xtSettle=won=>{
  if(stage.tower||stage.trial||!GRUDGE[stage.boss])return "";
  const streak=save.grudge[stage.boss]?.[1]||0,got=won?FEATS.filter(f=>f.w&&!save.feat[f.id]&&f.w({streak})).map(f=>featGive(f.id)):[];
  save.grudge[stage.boss]=[won?1:0,won?0:streak+1,Date.now()];
  return got.map(f=>`<div><span>隱藏成就揭曉</span><b class="gold">「${f.n}」　取經籤 +1<br><small>${f.d}</small></b></div>`).join("")};

/* 成就冊：從圖鑑打開 */
const openFeats=()=>{
  const nt=TIES.filter(t=>save.feat["t-"+t.id]).length,nf=FEATS.filter(f=>save.feat[f.id]).length;
  const F=Object.keys(FEST),nv=F.filter(k=>save.feat["f-"+k]).length;
  $("feats-list").innerHTML=`<h3>隱藏成就　${nf} / ${FEATS.length}</h3><div class="ftl">${FEATS.map(f=>{const on=save.feat[f.id];
    return `<div class="ft ${on?"on":""}"><b>${on?f.n:"？？？"}</b><p>${on?f.d:"達成才揭曉"}</p></div>`}).join("")}</div>
   <h3>妖怪羈絆　${nt} / ${TIES.length}</h3><div class="ftl">${TIES.map(t=>{const on=save.feat["t-"+t.id];
    return `<div class="ft ${on?"on":""}"><b>${on?t.n:"？？？"}</b><p>${on?t.who.map(tieName).join("、")+"<br>"+TIE_UP[t.up]:"線索："+t.hint+`（${t.who.length} 位）`}</p></div>`}).join("")}</div>
   <h3>節慶活動　${nv} / ${F.length}</h3><div class="ftl">${F.map(k=>{const f=FEST[k],on=save.feat["f-"+k];
    return `<div class="ft ${on?"on":""}"><b>${f.when}・${f.who||"猜燈謎"}</b><p>${festNext(k)}${on?"<br>已完成過":""}</p></div>`}).join("")}</div>`;
  $("feats").classList.add("on");$("feats").firstElementChild.scrollTop=0;coach("feats").then(()=>$("feats-close").focus({preventScroll:true}))};
$("dex-feats").onclick=openFeats;$("feats-close").onclick=()=>{$("feats").classList.remove("on");$("dex-feats").focus({preventScroll:true})};
/* ---------- 地圖的關卡卷軸（2026-12-30 使用者選 A）：點關卡先看三星條件、獎勵、專屬成就，再按「出發」 ---------- */
const stageInfo=(id,s)=>{
  const st=save.cleared[id]||0,c=save.crit[id],known=critStars(c)===st,li=(on,t,v)=>`<li class="${on?"on":""}"><i></i><span>${t}</span><b>${v}</b></li>`;
  /* 舊存檔只有星數：3 顆＝全部達成、1 顆＝只有打贏；只有 2 顆分不出是哪一項 */
  const old=st===2&&!known,acc=st===3||known&&!!c?.[0],rev=st===3||known&&!!c?.[1],no=st?"還沒達成":"—";
  const cond=li(st>0,"打贏這一關",st?"達成":"還沒打贏")+(old?li(false,"答對率達 80%","待記錄")+li(false,"全隊沒有人復活","待記錄")
    :li(acc,"答對率達 80%",acc?"達成":known&&c?`最佳一場 ${c[2]}%`:no)+li(rev,"全隊沒有人復活",rev?"達成":no));
  const note=old?"你有 2 顆星，但舊紀錄沒存是哪一項。再拿一次 2 顆星以上就會補上。":st===3?"":"三項在同一場達成，才有 3 顆星。";
  const paid=threeStarClaims(save).includes(String(id)),gift=`三星獎勵：妖丹 ${FIRST_THREE_STAR_DAN} 顆${paid?"（已領取）":""}${JOURNAL[id]?"、取經手記"+(st===3?"（已解鎖）":""):""}`;
  const own=s?FEATS.filter(f=>f.at===s.id||f.at===s.boss):[],hid=own.filter(f=>!save.feat[f.id]).length,any=FEATS.filter(f=>f.w&&!f.at).length;
  const feats=s?own.filter(f=>save.feat[f.id]).map(f=>`<p>「<b>${f.n}</b>」<br>${f.d}</p>`).join("")+(hid?`<p>還藏著 <b>${hid} 個</b>專屬成就，達成才揭曉。</p>`:own.length?"":"<p>這一關沒有專屬成就。</p>")+`<p class="soft">另有 ${any} 個成就，在任何主線關卡都能達成。</p>`:"<p>卷末試煉沒有隱藏成就。</p>";
  return `<h4>三星條件　${st} / 3</h4><ul>${cond}</ul>${note?`<p class="soft">${note}</p>`:""}<p class="soft">${gift}</p><h4>隱藏成就</h4>${feats}`};
let siBtn=null;
/* ---------- 再劫難度（2026-12-30 使用者選甲）：通過第八卷試煉後，關卡可選三種更難的版本，用妖丹入場 ----------
   倍率依 docs/後期難度試算.md。save.jie[關卡]=打贏過的最高一重（1～3），兩台裝置取較高。獎勵只有稱號，不加戰力。 */
const JIE=[{lv:1,n:"再劫一重",s:"一重",hp:2,atk:1.4,fee:10,title:"再入紅塵"},{lv:2,n:"再劫二重",s:"二重",hp:3,atk:1.8,fee:20,title:"百劫不磨"},{lv:3,n:"再劫三重",s:"三重",hp:4,atk:2.8,fee:30,title:"鬥戰勝佛"}];
const JIE_NEED=5;
let jieSel={lv:0,id:""}; /* 這次選的難度；回地圖或大廳就清掉，「再戰一次」沿用 */
const jieOpen=()=>!!save.cleared.t8;
const jieNow=()=>stage&&!stage.tower&&jieSel.lv&&jieSel.id===String(stage.id)&&jieOpen()?JIE[jieSel.lv-1]:null;
const jieCount=lv=>Object.values(save.jie).filter(x=>x>=lv).length;
const jieTitles=()=>JIE.filter(j=>jieCount(j.lv)>=JIE_NEED).map(j=>j.title).reverse();
const jieNote=()=>{const j=jieNow();return j?`<span class="pvline twline"><b>${j.n}</b>：敵人血量 ×${j.hp}、攻擊 ×${j.atk}，出戰花 ${j.fee} 顆妖丹（你有 ${save.dan} 顆）${save.dan<j.fee?"，<span class='warn'>妖丹不夠，請回地圖改選難度</span>":""}</span><br>`:""};
const jieSettle=won=>{const j=stats.jie;if(!j)return "";
  const had=jieTitles(),k=String(stage.id);if(won)save.jie[k]=Math.max(save.jie[k]||0,j.lv);
  const got=jieTitles().filter(t=>!had.includes(t)),n=jieCount(j.lv);
  return `<div><span>${j.n}</span><b class="gold">${won?"打贏了":"沒打贏"}　入場花 ${j.fee} 顆妖丹${n<JIE_NEED?`<br><small>「${j.title}」進度 ${n} / ${JIE_NEED} 關</small>`:""}</b></div>`
   +got.map(t=>`<div><span>獲得稱號</span><b class="gold">「${t}」<br><small>可在籤筒的收藏冊更換</small></b></div>`).join("")};
const jieDraw=()=>{
  const box=$("si-jie"),on=jieOpen(),id=siBtn?.dataset.trial?"t"+siBtn.dataset.trial:String(STAGES[+siBtn?.dataset.i]?.id),best=save.jie[id]||0;
  box.hidden=!on;if(!on)return;
  const j=JIE[jieSel.lv-1];
  box.innerHTML=`<h4>難度${best?`<small>最高打贏：${JIE[best-1].n}</small>`:""}</h4><div class="si-lv">${[{s:"原本",fee:0},...JIE].map((x,i)=>`<button type="button" data-lv="${i}" aria-pressed="${jieSel.lv===i}" ${save.dan<x.fee?"disabled":""}>${x.s}</button>`).join("")}</div>
   <p class="soft">${j?`敵人血量 ×${j.hp}、攻擊 ×${j.atk}。入場 ${j.fee} 顆妖丹，輸了不退。`:`再劫敵人更強，入場花 ${JIE.map(x=>x.fee).join("／")} 顆妖丹。`}你有 ${save.dan} 顆。</p>`};
$("si-jie").onclick=e=>{const b=e.target.closest("[data-lv]");if(!b||b.disabled)return;const v=siBtn.dataset.trial;
  jieSel={lv:+b.dataset.lv,id:v?"t"+v:String(STAGES[+siBtn.dataset.i].id)};jieDraw();$("si-jie").querySelector(`[data-lv="${jieSel.lv}"]`).focus({preventScroll:true})};
const siClose=back=>{$("stinfo").classList.remove("on");if(back)siBtn?.focus({preventScroll:true})};
/* 目前隊伍的羈絆，換人後以編隊畫面為準；沒湊成時不洩漏組合 */
const tieLine=()=>{const t=tieOf([pickMain,...fuCleanTeam(pickAllies)]);return `<p class="tie">${t?`目前隊伍的羈絆：<b>${t.n}</b>，${TIE_UP[t.up]}`:"目前隊伍沒有羈絆，線索在「圖鑑」。"}</p>`};
const openStageInfo=b=>{
  siBtn=b;const v=b.dataset.trial,s=v?null:STAGES[+b.dataset.i];
  $("si-h").innerHTML=v?`卷末試煉<small>隨機兩隻本卷魔王</small>`:`${s.name}<small>${b.querySelector(".nan").textContent}・${BOSS[s.boss].n}</small>`;
  $("si-body").innerHTML=stageInfo(v?"t"+v:s.id,s)+tieLine();jieSel={lv:0,id:""};jieDraw();$("stinfo").classList.add("on");$("si-body").scrollTop=0;$("si-go").focus({preventScroll:true});if(jieOpen())coach("jie")};
$("si-go").onclick=()=>{const b=siBtn;siClose();mapGo(b)};$("si-back").onclick=()=>siClose(true);
$("stinfo").addEventListener("click",e=>{if(e.target===$("stinfo"))siClose(true)});
$("stinfo").addEventListener("keydown",e=>{
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();siClose(true)}
  if(e.key==="Tab"){e.preventDefault();const l=[...$("stinfo").querySelectorAll("button:not(:disabled)")].filter(b=>b.offsetParent),i=l.indexOf(document.activeElement);l[(i+(e.shiftKey?-1:1)+l.length)%l.length].focus()}});
