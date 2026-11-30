{
const RM=matchMedia("(prefers-reduced-motion: reduce)").matches;
const FAST=/[?&]fast/.test(location.search);/* 只供自動測試 */
const sleep=ms=>new Promise(r=>setTimeout(r,FAST?ms*.1:RM?ms*.4:ms));
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---------- 存檔（只存在這台電腦的瀏覽器） ---------- */
const SAVE_KEY="xiyou-ch1-v1";
const save=(()=>{try{return JSON.parse(localStorage.getItem(SAVE_KEY))||{}}catch(e){return {}}})();
const saveDefaults=()=>{save.cleared=save.cleared||{};save.caught=save.caught||{};save.mastery=save.mastery||{};save.bond=save.bond||{};
  save.wrong=save.wrong||{};save.dan=save.dan||0;save.items=save.items||{};/* 錯題本、妖丹、丹藥 */
  save.sf=save.sf||{eq:"",dao:{},on:[]};save.tut=save.tut||{};save.stat=save.stat||{asked:0,right:0};save.wlog=save.wlog||{}}; /* stat、wlog：給老師看的答題統計 */
saveDefaults();
/* ---------- 配樂（2026-11-30 使用者用 Suno 生成 13 首，music/<場景>.mp3）：換畫面淡出淡入；開／小聲／關三段，記在這台電腦 ---------- */
const BGM_KEY="xiyou-bgm",BGM_LV=[0.7,0.3,0],BGM_TXT=["開","小聲","關"];
let bgmKey="",bgmEl=null,storyMood="";
const bgmVol=()=>{const v=parseFloat(localStorage.getItem(BGM_KEY));return isNaN(v)?BGM_LV[0]:v};
const bgmFade=(a,to,ms,done)=>{if(!a)return;clearInterval(a._fade);const from=a.volume,t0=performance.now();
  a._fade=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/ms);a.volume=Math.max(0,Math.min(1,from+(to-from)*k));if(k>=1){clearInterval(a._fade);done&&done()}},40)};
const bgm=key=>{
  if(FAST||key===bgmKey)return;bgmKey=key;
  const old=bgmEl;bgmEl=null;if(old)bgmFade(old,0,600,()=>old.pause());
  if(!key)return;const a=new Audio(`music/${key}.mp3`);a.loop=true;a.volume=0;a.preload="auto";bgmEl=a;
  if(bgmVol()>0)a.play().then(()=>bgmFade(a,bgmVol(),900)).catch(()=>{}); /* 瀏覽器規定要先點一下才能出聲，被擋就等第一次點擊 */
};
const bgmSet=v=>{localStorage.setItem(BGM_KEY,v);document.querySelectorAll("[data-bgm]").forEach(b=>b.textContent="♪ 音樂："+BGM_TXT[BGM_LV.indexOf(v)]);
  if(!bgmEl)return;if(v>0){bgmEl.play().then(()=>bgmFade(bgmEl,v,400)).catch(()=>{})}else bgmFade(bgmEl,0,300,()=>bgmEl&&bgmEl.pause())};
const bgmCycle=()=>{const i=BGM_LV.indexOf(bgmVol());bgmSet(BGM_LV[(i<0?0:i+1)%3])};
const bgmUnlock=()=>{if(bgmEl&&bgmEl.paused&&bgmVol()>0)bgmEl.play().then(()=>bgmFade(bgmEl,bgmVol(),900)).catch(()=>{})};
document.addEventListener("pointerdown",bgmUnlock,true);document.addEventListener("keydown",bgmUnlock,true);
document.addEventListener("keydown",e=>{if((e.key==="m"||e.key==="M")&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){bgmCycle()}}); /* 鍵盤 M：切換音樂 */
const persist=()=>{try{localStorage.setItem(SAVE_KEY,JSON.stringify(save))}catch(e){}cloudDirty()};
/* ---------- 帳號與雲端存檔（2026-11-30 使用者：像題靈一樣用學生帳號；共用題靈帳號） ----------
   cloud.on：這個網址有後端（正式站）；Claude Artifact、本機檔案開啟時沒有後端 → 照舊存在這台電腦。
   進度：persist 後 20 秒內合併成一次上傳；打完一場、離開頁面時立刻上傳（省資料庫寫入次數）。 */
const cloud={on:false,user:null,version:0,timer:0,busy:false,again:false};
async function api(path,opt={}){
  const r=await fetch("/api"+path,{method:opt.method||"GET",credentials:"same-origin",headers:opt.body?{"Content-Type":"application/json"}:{},body:opt.body?JSON.stringify(opt.body):undefined,keepalive:!!opt.keepalive});
  let d={};try{d=await r.json()}catch(e){}
  if(!r.ok&&r.status!==409)throw Object.assign(Error(d.error||"連線失敗，請稍後再試。"),{status:r.status});
  return Object.assign(d,{_status:r.status})}
function cloudReady(){return cloud.on&&cloud.user&&!cloud.user.mustChange}
function cloudDirty(){if(!cloudReady())return;clearTimeout(cloud.timer);cloud.timer=setTimeout(()=>cloudSave(),20000)}
function saveSummary(){return {nan:nanDone(),caught:Object.keys(save.caught).filter(k=>save.caught[k]).length,sf:Object.keys(SF).filter(sfOpen).length,asked:save.stat.asked,right:save.stat.right}}
/* 兩台裝置都玩過：星等取高、收服取聯集、妖丹取多，其餘以這台為準 */
function mergeSave(remote,local){
  const m=JSON.parse(JSON.stringify(local)),R=remote||{},mx=(a,b)=>{for(const k in b)a[k]=Math.max(a[k]||0,b[k]||0)};
  mx(m.cleared,R.cleared||{});for(const k in R.caught||{})if(R.caught[k])m.caught[k]=true;mx(m.bond,R.bond||{});
  m.dan=Math.max(m.dan||0,R.dan||0);if(R.sf)mx(m.sf.dao,R.sf.dao||{});
  m.wrong=Object.assign({},R.wrong||{},m.wrong);m.tut=Object.assign({},R.tut||{},m.tut);
  for(const k in R.wlog||{})if(!m.wlog[k]||m.wlog[k].n<R.wlog[k].n)m.wlog[k]=R.wlog[k];
  m.stat={asked:Math.max(m.stat.asked,(R.stat||{}).asked||0),right:Math.max(m.stat.right,(R.stat||{}).right||0)};
  return m}
async function cloudSave(keepalive=false){
  if(!cloudReady())return;clearTimeout(cloud.timer);
  if(cloud.busy){cloud.again=true;return}cloud.busy=true;
  try{
    let r=await api("/save",{method:"PUT",body:{data:save,version:cloud.version,summary:saveSummary()},keepalive});
    if(r._status===409&&r.save){const m=mergeSave(r.save.data,save);Object.keys(save).forEach(k=>delete save[k]);Object.assign(save,m);saveDefaults();cloud.version=r.save.version;
      r=await api("/save",{method:"PUT",body:{data:save,version:cloud.version,summary:saveSummary()},keepalive})}
    if(r.version)cloud.version=r.version;
  }catch(e){if(e.status===401){cloud.user=null}console.warn("雲端存檔失敗",e)}
  finally{cloud.busy=false;if(cloud.again){cloud.again=false;cloudDirty()}}}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&cloudReady())cloudSave(true)});
/* 熟練度（2026-11-27 改）：收服的妖怪帶上場、打贏關卡時牠還站著（主角用了救命毫毛也算），就累積 1 場；每 10 場 +1 星，最高 3 星 */
const BOND_PER=10;
const bondN=cy=>save.bond[cy]||0;
const mstStars=cy=>Math.min(3,1+Math.floor(bondN(cy)/BOND_PER));
const bondLeft=cy=>mstStars(cy)>=3?0:BOND_PER-bondN(cy)%BOND_PER;

/* ---------- 角色資料 ---------- */
const CH={
 wk:{n:"孫悟空",s:"悟空",e:"金",img:"art/px-wukong.webp",fr:"wukong",eye:"art/eye-wukong.webp",atk:52,skill:"如意金箍棒",cy:"火眼金睛",line:"妖怪，吃俺老孫一棒！",role:"攻擊最高，專打弱點；帶著他才有救命毫毛"},
 bj:{n:"豬八戒",s:"八戒",e:"木",img:"art/px-bajie.webp",fr:"bajie",eye:"art/eye-bajie.webp",atk:44,skill:"九齒釘耙",cy:"好吃懶做",line:"釘耙來囉，打完好開飯！",role:"血最厚，會幫隊友擋攻擊"},
 ss:{n:"沙悟淨",s:"沙僧",e:"土",img:"art/px-shaseng.webp",fr:"shaseng",eye:"art/eye-shaseng.webp",atk:40,skill:"降妖寶杖",cy:"任勞任怨",line:"降妖寶杖，鎮！",role:"穩定，會替隊友補血"},
 bl:{n:"白龍馬",s:"龍馬",e:"水",img:"art/px-bailongma.webp",fr:"bailongma",eye:"art/eye-bailongma.webp",atk:46,skill:"化身白龍",cy:"龍馬精神",line:"白龍現身，衝啊！",role:"速度快，會替主角加攻擊"}};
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
  ally:{atk:44,skill:"火牛衝陣",type:"輔助型",ai:"sup",role:"輔助型：替主角提升攻擊，火屬性",line:"區區小事，九牛一毛。"}},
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
  foe:{shMax:4,weak:[["金",0],["火",0]],title:"黃風嶺的黃毛貂鼠",line:"吹你一口三昧神風，叫你們飛沙走石、睜不開眼！",die:"定風珠……我的風停了……",sp:{name:"三昧神風",kind:"morale",mult:1.4,line:"飛沙走石，看你們還站得住！"},
   lore:[]},
  ally:{atk:46,skill:"三昧神風",type:"輔助型",ai:"sup",role:"輔助型：替主角提升攻擊",line:"風來！"}},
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
  ally:{atk:46,skill:"紫金紅葫蘆",type:"輔助型",ai:"sup",role:"輔助型：替主角提升攻擊",line:"葫蘆，收！"}},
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
  ally:{atk:46,skill:"九瓣銅鎚",type:"輔助型",ai:"sup",role:"輔助型：替主角提升攻擊",line:"蓮花開，鎚落！"}},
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
  ally:{atk:48,skill:"混鐵棍",type:"輔助型",ai:"sup",role:"輔助型：替主角提升攻擊",line:"牛魔王在此！"}},
 /* ---------- 第六卷（第 50～60 難） ---------- */
 jiutou:{n:"九頭蟲",s:"九頭蟲",e:"水",img:"art/px-jiutou.webp",fr:"jiutou",head:[45,4],cy:"九頭駙馬",mean:"",
  foe:{shMax:4,weak:[["土",0],["火",0]],title:"碧波潭的九頭駙馬",line:"佛寶舍利是我偷的，又怎樣？",die:"哮天犬……咬掉了我一顆頭……",sp:{name:"九頭齊咬",kind:"all",dmg:.55,line:"九顆頭，一起咬下去！"},
   lore:[]},
  ally:{atk:54,skill:"月牙鏟",type:"攻擊型",ai:"atk",role:"攻擊型：專打弱點，傷害高",line:"九頭齊上！"}},
 huangmei:{n:"黃眉大王",s:"黃眉",e:"金",img:"art/px-huangmei.webp",fr:"huangmei",head:[45,4],cy:"小雷音寺",mean:"",
  foe:{shMax:4,weak:[["火",0],["木",0]],title:"小雷音寺的假佛祖",line:"我就是佛，佛就是我！還不快拜！",die:"彌勒……主人……我錯了……",sp:{name:"人種袋",kind:"morale",mult:1.4,line:"人種袋，通通給我收進來！"},
   lore:[]},
  ally:{atk:46,skill:"狼牙短棒",type:"輔助型",ai:"sup",role:"輔助型：替主角提升攻擊",line:"金鐃一響！"}},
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
  ally:{atk:46,skill:"蟠龍拐",type:"輔助型",ai:"sup",role:"輔助型：替主角提升攻擊",line:"延年益壽！"}},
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
  ally:{atk:46,skill:"搗藥杵",type:"輔助型",ai:"sup",role:"輔助型：替主角提升攻擊",line:"搗藥囉！"}}};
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

/* ---------- 關卡（沒有妖怪的難併入前後關；vol＝第幾卷，沒寫就是第一卷） ---------- */
const STAGES=[
 {id:1,nan:[1,5],mult:.7,name:"出城逢虎",bg:"art/bg-shuangcha.webp",boss:"yin",mini:["wolf","pangolin","fox"],
  pre:[["","取經功成多年，八十一難裡的妖怪卻一隻隻回到人間作亂。"],["","師徒四人奉命重走取經路，要把八十一難的妖怪一一收服。"],["唐僧","第一難到第四難，說的是為師的身世：前世金蟬子不專心聽佛法，被貶下凡；還沒出生，父親陳光蕊就遭人謀害；剛滿月，就被放在木板上順江漂流；長大後才替父母報了仇。"],["孫悟空","師父命真大！那第五難呢？"],["唐僧","第五難，出城逢虎。為師剛離開長安，就在雙叉嶺遇上虎精……"],["寅將軍","哈！又來一批和尚！雙叉嶺是我寅將軍的地盤！"]],
  post:[["孫悟空","寅將軍解決了！師父，下一難是什麼？"],["唐僧","第六難，折從落坑。那一夜為師跌進坑裡，兩個隨從……唉。"]]},
 {id:2,nan:[6,6],mult:1.2,name:"折從落坑",bg:"art/bg-shuangcha.webp",boss:"xiong",mini:["pangolin","wolf","fox"],
  pre:[["","原著第六難：唐僧摸黑趕路，連人帶馬跌進坑裡，兩個隨從被妖怪吃了。"],["熊山君","上回只吃到兩個隨從，這回把你們四個一起吞了！"]],
  post:[["沙悟淨","熊山君也解決了。師父，那時是誰救了您？"],["唐僧","是一位白髮老人，後來才知道是太白金星。"]]},
 {id:3,nan:[7,7],name:"雙叉嶺上",bg:"art/bg-shuangcha.webp",boss:"te",mini:["fox","pangolin","wolf"],
  pre:[["","原著第七難：太白金星化成老人救出唐僧。唐僧在雙叉嶺上又遇猛虎，幸好獵戶劉伯欽趕來打退老虎，一路護送。"],["豬八戒","寅將軍、熊山君都收了，還剩一隻野牛精吧？"],["特處士","在下特處士，清修多年……今天就拿你們當點心。"]],
  post:[["唐僧","劉伯欽送為師到兩界山就回去了。山腳下壓著的，正是……"],["孫悟空","嘿嘿，就是俺老孫！"]]},
 {id:4,nan:[8,9],mult:1.3,name:"兩界山頭",bg:"art/bg-liangjie.webp",boss:"liuzei",mini:["wolf","fox","pangolin"],
  pre:[["","原著第八難：悟空被壓在兩界山（五行山）下五百年。唐僧揭下山頂的金字封條，悟空才重獲自由。"],["","不久，六個強盜跳出來攔路。"],["孫悟空","又是你們這六個傢伙！"],["六賊","眼看喜、耳聽怒、鼻嗅愛、舌嘗思、意見欲、身本憂——六賊到！"]],
  post:[["","原著第九難，陡澗換馬：鷹愁澗的白龍吃了唐僧的馬，觀音讓牠化成白龍馬，從此一路相隨。"],["白龍馬","這一難嘛……說的就是我自己啦。"],["","第一卷四關都打完了！最後還有「卷末試煉」：隨機兩隻本卷魔王一起上，打贏才能拿到通關之證、開啟第二卷。"]]},
 /* ---------- 第二卷：觀音院到黃風嶺（第 10～18 難） ---------- */
 {id:5,vol:2,nan:[10,10],mult:.9,name:"夜被火燒",bg:"art/bg-chanyuan.webp",boss:"bai",mini:["diao","gui","mao"],
  pre:[["","第二卷・觀音院到黃風嶺。"],["","原著第十難：師徒借住觀音禪院。老院主金池長老貪圖唐僧的錦襴袈裟，半夜放火想燒死他們。"],["孫悟空","還好俺老孫借來避火罩，罩住師父的禪房。"],["","大火引來了黑風山的妖怪。和黑熊精稱兄道弟的白衣秀士，也跟著來湊熱鬧。"],["白衣秀士","在下白衣秀士，特來赴熊兄的佛衣會……順便嚐嚐唐僧肉。"]],
  post:[["唐僧","大火燒了一夜，天亮時……袈裟不見了！"],["孫悟空","八成是被黑風山的那頭黑熊趁亂拿走了！"]]},
 {id:6,vol:2,nan:[11,12],mult:1,name:"失卻袈裟",bg:"art/bg-chanyuan.webp",boss:"heixiong",mini:["gui","diao","mao"],
  pre:[["","原著第十一難：袈裟被黑熊精偷走，悟空打上黑風山，最後請觀音菩薩出手才收服牠。"],["黑熊精","那袈裟可是寶貝！老熊我趁火打劫，有什麼不對？"]],
  post:[["","原著第十二難，收降八戒：師徒來到高老莊，悟空收服了強娶高家小姐的豬剛鬣，他就是後來的豬八戒。"],["豬八戒","咳咳，那段往事就別再提了……"],["沙悟淨","二師兄，前面就是黃風嶺了。"]]},
 {id:7,vol:2,nan:[13,13],name:"黃風怪阻",bg:"art/bg-huangfeng.webp",boss:"hu",mini:["diao","mao","gui"],
  pre:[["","原著第十三難：黃風嶺上，黃風怪的先鋒是一隻猛虎。牠把虎皮一脫，用「金蟬脫殼」之計捉走唐僧。"],["虎先鋒","大王要拿唐僧下酒，先鋒我先來開路！"]],
  post:[["孫悟空","先鋒打發了，下一個就是黃風怪本人。"],["唐僧","那妖怪的三昧神風，連你的火眼金睛都吹傷了，千萬小心。"]]},
 {id:8,vol:2,nan:[14,18],mult:1.3,name:"請求靈吉",bg:"art/bg-huangfeng.webp",boss:"huangfeng",mini:["gui","diao","mao"],
  pre:[["","原著第十四難：悟空被三昧神風吹傷了眼睛，只好去請靈吉菩薩，借來定風珠和飛龍寶杖。"],["黃風怪","吹你一口三昧神風，叫你們飛沙走石、睜不開眼！"]],
  post:[["","第十五、十六難：流沙河難渡，師徒收了河裡的妖怪沙悟淨。"],["沙悟淨","嘿嘿，說的是我。"],["","第十七難，四聖顯化：四位菩薩變成母女試探師徒的禪心，只有八戒被吊在樹上一整夜。"],["豬八戒","……這段也別提了。"],["","第十八難，五莊觀中：師徒來到鎮元大仙的五莊觀，觀裡種著三千年才開花的人參果樹。"],["","第二卷的關卡都打完了！最後還有「卷末試煉」，打贏就能拿到第二卷通關之證。打贏試煉就能開啟第三卷「白虎嶺到烏雞國」。"]]},
 /* ---------- 第三卷：白虎嶺到烏雞國（第 19～27 難） ---------- */
 {id:9,vol:3,nan:[19,20],mult:.9,name:"屍魔三戲",bg:"art/bg-baihu.webp",boss:"baigu",mini:["kulou","chanchu","lujiao"],
  pre:[["","第三卷・白虎嶺到烏雞國。"],["","原著第十九難，難活人參：五莊觀裡，悟空一氣之下推倒了人參果樹，最後請觀音菩薩用淨瓶甘露救活了它。"],["","離開五莊觀，師徒來到白虎嶺。一個提著飯罐的村姑笑盈盈地迎了上來……"],["孫悟空","師父別過去！那是妖怪變的！"],["白骨精","變個村姑、變個老婦、再變個老翁……唐僧肉，我吃定了！"]],
  post:[["","原著第二十難，貶退心猿：原著裡唐僧不信悟空，以為他亂殺好人，寫下貶書把他趕回花果山。"],["唐僧","悟空，這一回為師看清楚了。"],["孫悟空","嘿嘿，師父總算信俺老孫一次。"]]},
 {id:10,vol:3,nan:[21,23],mult:1,name:"寶象國捎書",bg:"art/bg-baihu.webp",boss:"huangpao",mini:["chanchu","kulou","lujiao"],
  pre:[["","原著第二十一、二十二難：唐僧在黑松林和徒弟走散，誤入波月洞，被黃袍怪捉住。"],["","洞裡的百花羞公主是寶象國的公主，被黃袍怪擄來十三年。她偷偷放了唐僧，託他捎一封家書回寶象國。"],["黃袍怪","寶象國的駙馬就是我！唐僧，你來得正好。"]],
  post:[["","原著第二十三難，金鑾殿變虎：黃袍怪施法把唐僧變成一隻老虎，八戒只好到花果山請回悟空。"],["豬八戒","大師兄，那時候俺可是低聲下氣去請你的。"],["孫悟空","知道就好！"],["","原來黃袍怪是天上的奎木狼星，最後被玉帝召回天庭。"]]},
 {id:11,vol:3,nan:[24,25],mult:.9,name:"平頂山逢魔",bg:"art/bg-pingding.webp",boss:"yinjiao",mini:["kulou","lujiao","chanchu"],
  pre:[["","原著第二十四難：平頂山蓮花洞住著金角、銀角兩位大王，手上有五件寶貝，其中一件就是會「叫名收妖」的紫金紅葫蘆。"],["沙悟淨","大師兄，咱們收妖用的葫蘆，該不會……"],["銀角大王","我叫你一聲，你敢答應嗎？"]],
  post:[["","原著第二十五難，蓮花洞高懸：唐僧被吊在洞裡。悟空變來變去，騙走了寶貝，最後用紫金紅葫蘆把兩位大王都收了進去。"],["","原來金角、銀角是太上老君看守爐子的童子，偷了寶貝下凡。"],["孫悟空","這葫蘆叫名就收，好用！俺老孫就借來收妖了。"]]},
 {id:12,vol:3,nan:[26,27],mult:1,name:"烏雞國救主",bg:"art/bg-wuji.webp",boss:"qingshi",mini:["chanchu","kulou","lujiao"],
  pre:[["","原著第二十六難：烏雞國的國王三年前被一個道士推下御花園的井裡，道士變成國王的模樣坐上了王位。"],["","國王的鬼魂夜裡託夢給唐僧，請師徒救他。"],["青毛獅子怪","三年前我把國王推下井，現在這王位是我的！"]],
  post:[["","原來那道士是文殊菩薩的坐騎青毛獅子。國王從井裡被救起，悟空討來仙丹讓他還陽。"],["","原著第二十七難，被魔化身：離開烏雞國，路邊一個被綁在樹上的小孩哭著求救……"],["孫悟空","師父，那孩子身上有妖氣！"],["","第三卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第四卷「號山到通天河」。"]]},
 /* ---------- 第四卷：號山到通天河（第 28～38 難） ---------- */
 {id:13,vol:4,nan:[28,31],mult:.9,name:"號山逢怪",bg:"art/bg-haoshan.webp",boss:"honghai",mini:["huoyun","xiejiang","liyu"],
  pre:[["","第四卷・號山到通天河。"],["","原著第二十八難，號山逢怪：那個被綁在樹上的小孩，正是火雲洞的紅孩兒。他騙悟空背著他走，半路卻把悟空壓得動彈不得。"],["","原著第二十九難，風攝聖僧：一陣旋風颳過，唐僧不見了。"],["孫悟空","論起來，俺老孫跟你爹牛魔王是結拜兄弟，你該叫俺一聲叔叔！"],["紅孩兒","我爹是牛魔王！唐僧肉，本大王要定了！"]],
  post:[["","原著第三十難，心猿遭害：悟空被三昧真火燒得滿身是傷，又跳進冷澗裡，一冷一熱，差點沒了性命。"],["","原著第三十一難，請聖降妖：觀音菩薩用天罡刀變成蓮台，收服了紅孩兒，讓他做了善財童子。"],["豬八戒","大師兄，這回你可是燒成烤猴子啦。"],["孫悟空","呆子，少說兩句！"]]},
 {id:14,vol:4,nan:[32,32],mult:1,name:"黑河沉沒",bg:"art/bg-heishui.webp",boss:"tuolong",mini:["xiejiang","huoyun","liyu"],
  pre:[["","原著第三十二難，黑河沉沒：黑水河上，一個艄公撐著小船來接。唐僧和八戒一上船，船就連人帶貨沉進了河底。"],["沙悟淨","那艄公是妖怪變的！師父和二師兄被拖下水了！"],["鼉龍","我舅舅是西海龍王！抓個和尚蒸來吃，誰敢管我？"]],
  post:[["","原來鼉龍是西海龍王的外甥。悟空拿著請帖去西海告狀，龍王嚇壞了，連忙派太子摩昂把鼉龍綁回去。"],["孫悟空","你這舅舅，可得好好管管外甥。"]]},
 {id:15,vol:4,nan:[33,35],mult:.9,name:"車遲鬥法",bg:"art/bg-chechi.webp",boss:"huli",mini:["huoyun","liyu","xiejiang"],
  pre:[["","原著第三十三難，搬運車遲：車遲國的國王只信虎力、鹿力、羊力三位大仙，城裡的和尚都被罰去拉車做苦工。"],["","原著第三十四難，大賭輸贏：三位大仙要和悟空比本事——求雨、坐禪、隔板猜物。"],["虎力大仙","比求雨？我的令牌一響，風雲雷雨就來！"],["孫悟空","嘿嘿，風婆、雷公都是俺老孫的老朋友，你叫得動嗎？"]],
  post:[["","原著第三十五難，祛道興僧：比到砍頭、剖腹、下油鍋，三位大仙都現了原形——一隻黃毛虎、一隻白毛角鹿、一隻羚羊。"],["","國王這才醒悟，放了城裡的和尚。"],["唐僧","往後敬僧也敬道，好好照顧百姓吧。"]]},
 {id:16,vol:4,nan:[36,38],mult:.9,name:"通天河",bg:"art/bg-tongtian.webp",boss:"linggan",mini:["liyu","xiejiang","huoyun"],
  pre:[["","原著第三十六難，路逢大水：通天河寬八百里。河邊的陳家莊，每年都要把一對童男童女獻給靈感大王。"],["","悟空變成男孩，八戒變成女孩，坐在供桌上等妖怪來。"],["豬八戒","大師兄，俺這女娃娃扮得像不像？"],["靈感大王","今年的童男童女，怎麼一個毛臉、一個長嘴？"]],
  post:[["","原著第三十七難，身落天河：靈感大王作法讓河面結冰，唐僧走在冰上，冰一裂，掉進了河底。"],["","原著第三十八難，魚籃現身：觀音菩薩連妝都來不及梳，提著竹籃趕來，把妖怪收了——原來牠是蓮花池裡的金魚。"],["","老黿馱著師徒四人渡過了通天河。"],["","第四卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第五卷「金兜山到火焰山」。"]]},
 /* ---------- 第五卷：金兜山到火焰山（第 39～49 難） ---------- */
 {id:17,vol:5,nan:[39,41],mult:.9,name:"金兜山遇怪",bg:"art/bg-jindou.webp",boss:"dujiao",mini:["niutou","xieji","yuhu"],
  pre:[["","第五卷・金兜山到火焰山。"],["","原著第三十九難，金兜山遇怪：悟空用金箍棒畫了一個圈，要師父待在裡面別出來。八戒卻勸唐僧走出圈外，進了一間空屋，拿了三件納錦背心，一穿上就被綁住了。"],["孫悟空","叫你們別出圈子，偏不聽！"],["獨角兕大王","我這金剛琢，什麼兵器都套得走！"]],
  post:[["","原著第四十難，普天神難伏：哪吒的兵器、火德星君的火、水德星君的水，全被金剛琢套走了。"],["","原著第四十一難，問佛根源：悟空到靈山問如來，才知道妖怪的來歷——原來是太上老君的坐騎青牛，偷了金剛琢下凡。老君拿芭蕉扇一搧，就把青牛收回去了。"],["孫悟空","老倌兒，你家的牛可得看緊點！"]]},
 {id:18,vol:5,nan:[42,44],mult:1,name:"琵琶洞受苦",bg:"art/bg-pipa.webp",boss:"xiezi",mini:["xieji","niutou","yuhu"],
  pre:[["","原著第四十二難，吃水遭毒：唐僧和八戒喝了子母河的水，竟然懷了胎，悟空到落胎泉取水才解了。"],["","原著第四十三難，西梁國留婚：女兒國國王想招唐僧為夫，師徒好不容易才脫身。"],["","正要出城，一陣旋風把唐僧捲走了。"],["蠍子精","唐御弟，留在我琵琶洞，不比去西天快活？"]],
  post:[["","原著第四十四難，琵琶洞受苦：蠍子精的倒馬毒樁扎得悟空頭痛、八戒嘴腫。"],["","觀音菩薩指點悟空去請昴日星官。星官現出原形——一隻雙冠大公雞，一聲雞啼，蠍子精就現形倒地。"],["豬八戒","原來公雞專門剋蠍子！"]]},
 {id:19,vol:5,nan:[45,46],mult:.9,name:"真假美猴王",bg:"art/bg-huaguo.webp",boss:"liuer",mini:["niutou","yuhu","xieji"],
  pre:[["","原著第四十五難，再貶心猿：悟空打死了一群強盜，唐僧又一次把他趕走。"],["","不久，一個「孫悟空」回來打昏唐僧、搶走行李，還在花果山另組了一支取經隊伍。"],["沙悟淨","兩個大師兄？到底哪個才是真的？"],["六耳獼猴","我才是齊天大聖孫悟空！"]],
  post:[["","原著第四十六難，難辨獼猴：觀音、玉帝、地藏王的諦聽都分不出真假，最後到了靈山，如來說出真相——那是六耳獼猴，善聆音、能察理。"],["","真悟空一棒打死了六耳獼猴，回到唐僧身邊。"],["唐僧","悟空，是為師錯怪你了。"]]},
 {id:20,vol:5,nan:[47,49],mult:.9,name:"火焰山",bg:"art/bg-huoyan.webp",boss:"niumo",mini:["xieji","niutou","yuhu"],
  pre:[["","原著第四十七難，路阻火焰山：八百里火焰，寸草不生，要過山得用鐵扇公主的芭蕉扇。"],["","原著第四十八難，求取芭蕉扇：鐵扇公主是紅孩兒的母親，恨悟空讓她兒子去當了善財童子，先給了一把假扇子。悟空變成牛魔王騙到真扇，又被牛魔王變成八戒騙了回去。"],["牛魔王","潑猴！騙我夫人、害我孩兒，今天跟你沒完！"]],
  post:[["","原著第四十九難，收縛魔王：哪吒用縛妖索穿了牛魔王的鼻子，鐵扇公主只好交出芭蕉扇。"],["","悟空連搧四十九扇，熄滅了火焰山的大火。"],["","第五卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第六卷「祭賽國到盤絲洞」。"]]},

 /* ---------- 第六卷：祭賽國到盤絲洞（第 50～60 難） ---------- */
 {id:21,vol:6,nan:[50,51],mult:.9,name:"賽城掃塔",bg:"art/bg-jisai.webp",boss:"jiutou",mini:["jiaobing","naoseng","zhuyi"],
  pre:[["","第六卷・祭賽國到盤絲洞。"],["","原著第五十難，賽城掃塔：祭賽國金光寺寶塔頂上的佛寶舍利被偷了，寺裡的和尚被冤枉受苦。唐僧夜裡掃塔，悟空在塔頂抓到兩個小妖。"],["","原來是碧波潭萬聖龍王的女婿——九頭駙馬偷的。"],["九頭蟲","佛寶舍利是我偷的，又怎樣？"]],
  post:[["","原著第五十一難，取寶救僧：正巧二郎神帶著梅山兄弟打獵經過，哮天犬一口咬下九頭蟲的一顆頭，牠帶傷逃走了。"],["","悟空取回舍利，金光寺的和尚也洗清了冤屈。"],["孫悟空","二郎真君，咱們當年打過一架，今天算是交個朋友！"]]},
 {id:22,vol:6,nan:[52,54],mult:1,name:"小雷音寺",bg:"art/bg-xiaoleiyin.webp",boss:"huangmei",mini:["naoseng","jiaobing","zhuyi"],
  pre:[["","原著第五十二難，棘林吟詠：荊棘嶺的木仙庵裡，幾個樹精請唐僧吟詩作對，八戒一氣之下把它們都築倒了。"],["","原著第五十三難，小雷音遇難：前面出現一座「雷音寺」，唐僧以為到了靈山，進門就拜。"],["孫悟空","師父別拜！這是假的！"],["黃眉大王","我就是佛，佛就是我！還不快拜！"]],
  post:[["","原著第五十四難，諸天神遭困：悟空被金鐃罩住，二十八宿的亢金龍用角鑽進去才把他救出來；請來的天兵也全被人種袋收走。"],["","最後彌勒佛來了，原來黃眉大王是他敲磬的童子，偷了人種袋下凡。"],["豬八戒","連佛都有人敢假扮，這妖怪膽子真大。"]]},
 {id:23,vol:6,nan:[55,58],mult:1,name:"朱紫國",bg:"art/bg-qilin.webp",boss:"saitaisui",mini:["zhuyi","naoseng","jiaobing"],
  pre:[["","原著第五十五難，稀柿衕穢阻：八百里爛柿子堵住山路，八戒變成大豬，拱出一條路來。"],["","原著第五十六、五十七難，朱紫國行醫、拯救疲癃：悟空做了藥丸，治好了國王的病。"],["","國王會生病，是因為王后被妖怪擄走，思念成疾。"],["賽太歲","我這紫金鈴一搖，火、煙、黃沙一起來！"]],
  post:[["","原著第五十八難，降妖取后：悟空偷走紫金鈴，觀音菩薩趕來，原來賽太歲是她的坐騎金毛犼。"],["","金聖娘娘回到國王身邊。"],["孫悟空","八戒，那一路的爛柿子是你拱開的，算你一功！"]]},
 {id:24,vol:6,nan:[59,60],mult:1.2,name:"盤絲洞",bg:"art/bg-panshi.webp",boss:"baiyan",mini:["naoseng","zhuyi","jiaobing"],
  pre:[["","原著第五十九難，七情迷沒：唐僧到盤絲洞化齋，被七個蜘蛛精用絲綑住。"],["","蜘蛛精逃到黃花觀，找她們的師兄幫忙。"],["百眼魔君","喝了我的毒茶，還想走？"]],
  post:[["","原著第六十難，多目遭傷：百眼魔君脅下一千隻眼睛放出金光，悟空怎麼撞都撞不出去。"],["","毘藍婆菩薩拿出一根繡花針破了金光——這根針，是她兒子昴日星官在眼裡煉成的。原來百眼魔君是一條蜈蚣精。"],["","第六卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第七卷「獅駝嶺到無底洞」。"]]},

 /* ---------- 第七卷：獅駝嶺到無底洞（第 61～69 難） ---------- */
 {id:25,vol:7,nan:[61,62],mult:.9,name:"獅駝嶺",bg:"art/bg-shituo.webp",boss:"baixiang",mini:["xiaozuan","xiangdun","shuyi"],
  pre:[["","第七卷・獅駝嶺到無底洞。"],["","原著第六十一難，路阻獅駝：太白金星化成老人來報信，說獅駝嶺上有三個魔頭，四萬七八千個小妖。"],["","悟空變成巡山的「小鑽風」混進洞裡，聽到了三個魔王的來歷。"],["","原著第六十二難，怪分三色：大大王是青毛獅子，二大王是黃牙白象，三大王是大鵬金翅鵰。"],["黃牙白象","我這鼻子一捲，管你是銅頭鐵臂！"]],
  post:[["","白象的鼻子一捲，把八戒捲進了洞裡；悟空鑽進大大王的肚子裡，一路折騰。"],["","青毛獅子——又是文殊菩薩的那頭青獅——和白象被打得落荒而逃，逃進了獅駝城。"],["豬八戒","被鼻子捲著走，比被葫蘆收還難受……"]]},
 {id:26,vol:7,nan:[63,64],mult:1,name:"獅駝城",bg:"art/bg-shituocheng.webp",boss:"dapeng",mini:["xiangdun","xiaozuan","shuyi"],
  pre:[["","原著第六十三難，城裏遇災：獅駝城的人早就被大鵬吃光了，滿城都是妖怪。"],["","唐僧師徒全被抓住，悟空被裝進陰陽二氣瓶，差點化成膿水。"],["大鵬金翅鵰","我一翅九萬里，你筋斗雲也追不上！"]],
  post:[["","原著第六十四難，請佛收魔：悟空到靈山請來如來佛祖。文殊、普賢兩位菩薩收回了青獅和白象。"],["","大鵬怎麼飛也飛不出佛祖的手掌，只好皈依，當了佛祖的護法。"],["孫悟空","這大鵬，算起來還是佛祖的「舅舅」呢！"]]},
 {id:27,vol:7,nan:[65,66],mult:1.15,name:"比丘國",bg:"art/bg-biqiu.webp",boss:"bailu",mini:["shuyi","xiangdun","xiaozuan"],
  pre:[["","原著第六十五難，比丘救子：比丘國的國王被一個「國丈」迷惑，身體越來越差。"],["","國丈說要用一千多個小孩的心肝做藥引，城裡家家戶戶的孩子都被關進了鵝籠。悟空連夜請土地、城隍把孩子們都藏了起來。"],["白鹿國丈","國丈說話，滿朝文武誰敢不從？"]],
  post:[["","原著第六十六難，辨認真邪：悟空識破國丈是妖怪，一路追打。"],["","南極壽星趕來，原來國丈是他走失的坐騎白鹿；那個迷惑國王的美后，是一隻白面狐狸。"],["唐三藏","孩子們都平安回家了，阿彌陀佛。"]]},
 {id:28,vol:7,nan:[67,69],mult:1.2,name:"無底洞",bg:"art/bg-wudi.webp",boss:"laoshu",mini:["shuyi","xiaozuan","xiangdun"],
  pre:[["","原著第六十七難，松林救怪：黑松林裡，一個被綁在樹上的女子哭著求救，唐僧心軟救了她。"],["","原著第六十八難，僧房臥病：一路上唐僧病倒在寺裡，寺中卻接連有和尚失蹤。"],["","原著第六十九難，無底洞遭困：那女子把唐僧擄進陷空山的無底洞，要和他成親。"],["地湧夫人","進了我的無底洞，就別想出去！"]],
  post:[["","悟空在洞裡找到一塊牌位，寫著「尊父李天王之位」，原來老鼠精拜了托塔李天王當義父。"],["","悟空一狀告到天庭，李天王和哪吒帶著天兵來，把老鼠精收走了。"],["","第七卷的關卡都打完了！最後還有「卷末試煉」，打贏就能開啟第八卷「隱霧山到靈山」。"]]},

 /* ---------- 第八卷：隱霧山到靈山（第 70～81 難，最後一卷） ---------- */
 {id:29,vol:8,nan:[70,71],mult:1.05,name:"隱霧山",bg:"art/bg-yinwu.webp",boss:"baozi",mini:["baobing","xidun","tuyao"],
  pre:[["","第八卷・隱霧山到靈山。這是取經路的最後一段了！"],["","原著第七十難，滅法國難行：滅法國王發誓要殺一萬個和尚。師徒四人扮成俗人，躲在客店的大櫃子裡才過了關。"],["","悟空一夜之間把國王和大臣的頭髮全剃光，國王這才回心轉意，把國名改成「欽法國」。"],["","原著第七十一難，隱霧山遭魔：隱霧山的南山大王用「分瓣梅花計」，把唐僧擄進了洞裡。"],["南山大王","我這分瓣梅花計，管叫你們分不清東西南北！"]],
  post:[["","南山大王拿一顆假人頭，騙大家說唐僧已經被吃了，八戒哭得好傷心。"],["","悟空識破詭計救出師父。原來南山大王是一隻艾葉花皮豹子精，被八戒一耙打倒了。"],["豬八戒","哼，敢騙俺老豬的眼淚！"]]},
 {id:30,vol:8,nan:[72,75],mult:1,name:"竹節山",bg:"art/bg-zhujie.webp",boss:"jiuling",mini:["xidun","baobing","tuyao"],
  pre:[["","原著第七十二難，鳳仙郡求雨：鳳仙郡的郡侯一時生氣，把供品推倒餵狗，觸怒玉帝，三年不下雨。郡侯誠心懺悔，大雨才落下來。"],["","原著第七十三、七十四難，失落兵器、會慶釘鈀：到了玉華州，三個徒弟各收了一位王子當徒弟，兵器卻被黃獅精偷走，還辦了「釘鈀會」慶祝。"],["","原著第七十五難，竹節山遭難：黃獅精被打死，牠的祖翁——竹節山的九靈元聖——替孫兒報仇來了。"],["九靈元聖","敢傷我的孫兒，九張嘴一起討回來！"]],
  post:[["","九靈元聖九張嘴一張，把唐僧、八戒、沙僧連同玉華王父子都叼回洞裡。"],["","悟空到東極妙巖宮請來太乙救苦天尊。原來九靈元聖是天尊的坐騎九頭獅子，趁看守的獅奴偷喝酒，溜下凡來。"],["孫悟空","這一路上的坐騎，怎麼一個個都愛偷跑？"]]},
 {id:31,vol:8,nan:[76,77],mult:1.15,name:"玄英洞",bg:"art/bg-xuanying.webp",boss:"xiniu",mini:["tuyao","xidun","baobing"],
  pre:[["","原著第七十六難，玄英洞受苦：金平府元宵節賞燈，三個妖怪假扮佛爺來偷燈油，順手把唐僧也攝走了。"],["","牠們是青龍山玄英洞的辟寒、辟暑、辟塵三位大王。"],["辟寒大王","元宵的燈油香得很，連和尚一起收下！"]],
  post:[["","原著第七十七難，趕捉犀牛：悟空上天請來二十八宿的四木禽星——角木蛟、斗木獬、奎木狼、井木犴。"],["","三隻犀牛精一見就逃，一路被追進西洋大海，全被收服了。"],["沙悟淨","原來是三隻犀牛精，難怪又怕冷又怕熱。"]]},
 {id:32,vol:8,nan:[78,81],mult:1.6,name:"天竺國",bg:"art/bg-tianzhu.webp",boss:"yutu",mini:["tuyao","baobing","xidun"],
  pre:[["","原著第七十八難，天竺招婚：天竺國的公主拋繡球招親，偏偏打中了唐僧。"],["","原來真公主早就被妖怪攝走，宮裡這一位是假公主。"],["玉兔精","繡球都打中了，這門親事你跑不掉！"]],
  post:[["","太陰星君駕到。原來假公主是月宮搗藥的玉兔，真公主則是月宮的素娥轉世。"],["","原著第七十九難，銅台府監禁：師徒又被誤當成強盜，關進銅台府的大牢。"],["","原著第八十難，凌雲渡脫胎：到了靈山腳下，坐上無底船，唐僧脫去了凡胎。師徒拜見如來佛祖，取得了真經。"],["","可是觀音菩薩一算，八十一難還少一難……"],["","原著第八十一難，通天河遇黿：回程時，老黿把他們翻進通天河，經書泡濕了，曬經時還黏破了幾頁。"],["唐三藏","經書不全，也應了天地不全的道理。"],["","第八卷的關卡都打完了！最後還有「卷末試煉」，打贏就完成八十一難！"]]},
];
const VOLS={1:"長安啟程",2:"觀音院到黃風嶺",3:"白虎嶺到烏雞國",4:"號山到通天河",5:"金兜山到火焰山",6:"祭賽國到盤絲洞",7:"獅駝嶺到無底洞",8:"隱霧山到靈山"};
STAGES.forEach(s=>s.vol=s.vol||1);
/* 卷末試煉（2026-11-27 使用者要求）：一卷的關卡全破後開放，一場隨機出 2 隻本卷魔王（沒有小妖），打贏得到「本卷通關之證」，下一卷才開放。
   試煉裡的魔王不能收服；每隻血量 90%、攻擊 90%（2026-11-27 自動對戰後由 80% 調高）；第二隻的大招和第一隻錯開。 */
const TRIAL={hp:.9,atk:.9};
const volStages=v=>STAGES.filter(s=>s.vol===v);
const sealOf=v=>save.cleared["t"+v]||0;
const trialOpen=v=>volStages(v).every(s=>save.cleared[s.id]);
/* 各卷試煉的額外倍率（2026-11-29：第七卷魔王組合偏弱，自動對戰後調高） */
const TRIAL_V={7:1.3,8:1.5};
const makeTrial=v=>{
  const vs=volStages(v),pool=shuffle(vs.map(s=>s.boss)).slice(0,2),last=vs[vs.length-1];
  const nm=pool.map(k=>BOSS[k].n);
  return {id:"t"+v,trial:true,vol:v,nan:[last.nan[1],last.nan[1]],name:`卷末試煉・${VOLS[v]}`,bg:last.bg,boss:pool[0],boss2:pool[1],mini:[],mult:TRIAL_V[v]||1,
    pre:[["",`第${"一二三四五六七八九"[v-1]}卷的妖怪不服氣，${nm[0]}和${nm[1]}聯手殺回來了！`],["",`這一戰沒有小妖，兩隻都是魔王，而且不能收服。打贏就能拿到「第${"一二三四五六七八九"[v-1]}卷通關之證」。`]],
    post:[["",`取得「第${"一二三四五六七八九"[v-1]}卷通關之證」！`]].concat(VOLS[v+1]?[["",`第${"一二三四五六七八九"[v]}卷「${VOLS[v+1]}」開放了，到地圖上方切換。`]]:v===8?[["","八十一難，全部圓滿！"],["","恭喜你陪著唐僧師徒，走完了十萬八千里的取經路。"],["孫悟空","師父，咱們終於到家啦！"]]:[["","後面的卷還在製作中，敬請期待。"]])};
};

/* ---------- 數值公式：血量、攻擊都由這裡算出，不再手填 ----------
   目標：一場約 6～8 回合。全隊每回合約 190 傷害，扣掉打小妖、補血等，約 110 打在魔王身上 → 估 650；實測答對與蓄力連擊的傷害更高，調為 800（2026-11-26 自動對戰平均約 5 回合 → 調高）。 */
const BAL={
  bossHP:740, bossAtk:68, hpGrow:.05, atkGrow:.03,          // 魔王：第 n 難 ×(1＋成長率×(n−1))；2026-11-26 為了讓學生有壓力，血 800→880、攻 46→72；加入被動、絕技、丹藥後又變簡單，同日再調成血 800、攻 80；攻擊改成要答易題後（答錯照三懲罰），再調成血 740、攻 68
  mini:{shield:{hp:.3,atk:.45},raid:{hp:.22,atk:.62},heal:{hp:.22,atk:.45}}, // 小妖＝魔王的比例（同日一起加強）
  baseHP:320, role:{坦克:1.2,平衡:1.05,攻擊:1,速度:.9},     // 我方血量＝320×定位倍率
  lvUp:.2, mstUp:.1,                                        // 每升一級 +15%；熟練度每顆星 +10%
  betray:.15,                                               // 窩裡反：隊上每多 1 隻收服的妖怪，每次行動的反叛機率 +15%
  gourdHP:.2, gourdHi:.8, gourdLo:.6, gourdOne:.85, gourdFail:.05, // 紫金葫蘆：魔王血量 20% 以下才能用；答對後的收服率依血量 60%（剛到 20%）～80%（快沒血），剩 1 滴血 85%（2026-11-29 使用者指定）；收服失敗魔王回 5% 血
  loyal:.05                                                 // 熟練度每多 1 顆星，該妖怪的反叛機率 −5%（越熟越忠心）
};
const ROLE={wk:"攻擊",bj:"坦克",ss:"平衡",bl:"速度",atk:"攻擊",brk:"坦克",sup:"平衡",dis:"速度"};
const betrayRate=(n,stars=1)=>Math.max(0,Math.min(1,BAL.betray*n-BAL.loyal*(stars-1))); /* n＝隊上收服妖怪數；stars＝這隻的熟練度 */
const partyLv=()=>Math.max(0,((stage&&stage.vol)||1)-1); /* 每通過一卷 +1，第二卷起生效（打第二卷的關卡時 +15%） */
const lvMul=()=>Math.pow(1+BAL.lvUp,partyLv());
const bossHP=n=>BAL.bossHP*(1+BAL.hpGrow*(n-1));
const bossAtk=n=>BAL.bossAtk*(1+BAL.atkGrow*(n-1));

/* ---------- 題庫 ---------- */
/* ---------- 題庫：內建題庫（老師的 Excel「內建題庫.xlsx」，建置時嵌入）＋老師在這台電腦匯入的題庫 ----------
   2026-11-27 使用者改方針：拿掉成語元素，所有題目都來自老師自己的題庫（不再有成語自動出題、內建成語題、內建典故題）。
   難度對應（2026-11-26 使用者指定）：易＝攻擊、煉丹、錯題練習；中＝揭露弱點（先出該魔王典故題）、招式（蓄力 0～2 格）；難＝招式蓄滿 3 格、絕技、紫金葫蘆收服 */
let DEFAULT_BANK={};
const BUILTIN_XLSX="__BUILTIN_XLSX__"; /* 空字串＝還沒放老師的題庫 */
const XLSX_TEMPLATE="__XLSX__";
const LV={"基本":"e","進階":"m","挑戰":"h"};
const BANK_KEY="xiyou-bank-v1";
let EASY=[],MED=[],HARD=[],LORE={},bankInfo={};
const toQ=x=>({q:String(x.題目).trim(),a:[String(x.答案).trim(),...x.錯誤選項.map(o=>String(o).trim())],t:String(x.成語||"").trim(),x:String(x.解析||"").trim()});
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
    else if(x.錯誤選項.map(o=>o.trim()).includes(String(x.答案).trim()))err.push(`${n}：錯誤選項裡出現了正確答案。`)});
  if(d.典故!==undefined){if(typeof d.典故!=="object"||Array.isArray(d.典故))err.push("「典故」要是 { 魔王名稱: [ ... ] } 的格式。");
    else Object.entries(d.典故).forEach(([n,arr])=>{if(!Array.isArray(arr)){err.push(`典故「${n}」要是一個 [ ] 清單。`);return}
      arr.forEach((x,i)=>{if(!x||!str(x.題目)||!str(x.答案)||!Array.isArray(x.錯誤選項)||!x.錯誤選項.length||!x.錯誤選項.every(str))err.push(`典故「${n}」第 ${i+1} 題：要有「題目」「答案」「錯誤選項」。`)})})}
  return err;
};
/* ===== Excel 題庫（和「題庫轉換器」範本同格式：題號 題目 選項A～D 答案 解析 單元 題型 難易度 出處 狀態） ===== */
const XNORM=v=>String(v??"").normalize("NFKC").replace(/[\s()（）\[\]【】：:._\-]/g,"").toUpperCase();
const XALIAS={stem:["題目","題幹","問題","STEM","QUESTION"],A:["選項A","A","選項1","選項一","OPTIONA"],B:["選項B","B","選項2","選項二","OPTIONB"],C:["選項C","C","選項3","選項三","OPTIONC"],D:["選項D","D","選項4","選項四","OPTIOND"],
  answer:["答案","正確答案","正解","ANSWER"],expl:["解析","說明","詳解","解答說明","EXPLANATION"],unit:["單元","課次","課別","範圍","UNIT"],cat:["題型","類型","題目類型","CATEGORY"],
  diff:["難易度","難度","DIFFICULTY"],status:["狀態","STATUS"],idiom:["成語","IDIOM"],mean:["意思","解釋","意義","MEANING"]};
const XLOOK={};Object.entries(XALIAS).forEach(([k,a])=>a.forEach(n=>XLOOK[XNORM(n)]=k));
const XDIFF={"易":"基本","簡單":"基本","容易":"基本","低":"基本","EASY":"基本","E":"基本","1":"基本","中":"進階","普通":"進階","中等":"進階","適中":"進階","MEDIUM":"進階","M":"進階","2":"進階","難":"挑戰","困難":"挑戰","高":"挑戰","HARD":"挑戰","H":"挑戰","3":"挑戰","基本":"基本","進階":"進階","挑戰":"挑戰"};
const xAns=v=>{const s=XNORM(v);if("ABCD".includes(s)&&s.length===1)return "ABCD".indexOf(s);if(/^[1-4]$/.test(s))return +s-1;const i="甲乙丙丁".indexOf(s);return s.length===1?i:-1};
/* 把多個工作表（每個是二維陣列）轉成遊戲內部題庫；回傳 {data, warn, cnt} */
const rowsToBank=sheets=>{
  const data={成語:[],題目:[],典故:{}},warn=[];let found=false;
  sheets.forEach(({name,rows})=>{
    let hr=-1,cols={};
    rows.slice(0,15).forEach((row,r)=>{if(hr>=0)return;const m={};row.forEach((v,c)=>{const k=XLOOK[XNORM(v)];if(k&&!(k in m))m[k]=c});
      if(("stem" in m&&"answer" in m)||("idiom" in m&&"mean" in m)){hr=r;cols=m}});
    if(hr<0)return;found=true;
    const get=(row,k)=>k in cols?String(row[cols[k]]??"").trim():"";
    rows.slice(hr+1).forEach((row,i)=>{const where=`「${name}」第 ${hr+2+i} 列`;
      if(!("stem" in cols)){const cy=get(row,"idiom"),mn=get(row,"mean");if(!cy&&!mn)return;
        if(!cy||!mn){warn.push(`${where}：成語和意思都要填，已略過。`);return}data.成語.push({成語:cy,意思:mn});return}
      const stem=get(row,"stem"),op=["A","B","C","D"].map(k=>get(row,k));
      if(!stem&&!op.some(Boolean))return;
      const p=[],ai=xAns(get(row,"answer"));
      if(!stem)p.push("沒有題目");
      if(op.some(o=>!o))p.push("選項有空白");else if(new Set(op).size!==4)p.push("選項內容重複");
      if(ai<0)p.push(`答案「${get(row,"answer")}」看不懂（請填 A～D 或 1～4）`);
      if(p.length){warn.push(`${where}：${p.join("、")}，已略過。`);return}
      if(["待審","REVIEW","停用","暫停","範例"].includes(XNORM(get(row,"status"))))return;
      const dv=get(row,"diff");let lv=XDIFF[XNORM(dv)];if(!lv){if(dv)warn.push(`${where}：難易度「${dv}」看不懂，先當成「中」。`);lv="進階"}
      const q={難度:lv,題目:stem,答案:op[ai],錯誤選項:op.filter((_,j)=>j!==ai)},ex=get(row,"expl");
      q.解析=ex||`正確答案是 ${"ABCD"[ai]}：${op[ai]}。`;
      if(XNORM(get(row,"cat"))==="典故"){const b=get(row,"unit");
        if(!Object.values(BOSS).some(x=>x.n===b)){warn.push(`${where}：典故題的「單元」要填魔王名字（${Object.values(BOSS).map(x=>x.n).join("、")}），已當成一般題目。`);data.題目.push(q)}
        else (data.典故[b]=data.典故[b]||[]).push(q);return}
      data.題目.push(q)})});
  if(!data.成語.length)delete data.成語;if(!Object.keys(data.典故).length)delete data.典故;
  return {data,warn,found,cnt:{q:data.題目?.length||0,idi:data.成語?.length||0,lore:Object.values(data.典故||{}).flat().length}};
};
/* 讀 .xlsx（zip 檔）：只用瀏覽器內建的解壓縮，不需外部程式 */
const readXlsx=async buf=>{
  const u=new Uint8Array(buf),dv=new DataView(buf),td=new TextDecoder();
  let e=u.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw new Error("這不是 Excel（.xlsx）檔");
  const files={};let p=dv.getUint32(e+16,true);const cnt=dv.getUint16(e+10,true);
  for(let i=0;i<cnt;i++){const m=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
    files[td.decode(u.subarray(p+46,p+46+nl))]={m,cs,lo};p+=46+nl+xl+cl}
  const get=async n=>{const f=files[n];if(!f)return null;const s=f.lo+30+dv.getUint16(f.lo+26,true)+dv.getUint16(f.lo+28,true),raw=u.slice(s,s+f.cs);
    if(f.m===0)return td.decode(raw);
    return await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()};
  const X=s=>new DOMParser().parseFromString(s,"application/xml");
  const ssx=await get("xl/sharedStrings.xml"),ss=ssx?[...X(ssx).getElementsByTagName("si")].map(si=>[...si.getElementsByTagName("t")].map(t=>t.textContent).join("")):[];
  const rels={};[...X(await get("xl/_rels/workbook.xml.rels")||"<r/>").getElementsByTagName("Relationship")].forEach(r=>rels[r.getAttribute("Id")]=r.getAttribute("Target"));
  const out=[];
  for(const sh of X(await get("xl/workbook.xml")).getElementsByTagName("sheet")){
    const name=sh.getAttribute("name");let t=rels[sh.getAttribute("r:id")]||"";t=t.startsWith("/")?t.slice(1):"xl/"+t;
    const xml=await get(t);if(!xml)continue;const rows=[];
    for(const r of X(xml).getElementsByTagName("row")){const ri=+r.getAttribute("r")-1,row=[];
      for(const c of r.getElementsByTagName("c")){const ref=c.getAttribute("r")||"",col=[...ref.replace(/\d/g,"")].reduce((n,ch)=>n*26+ch.charCodeAt(0)-64,0)-1,ty=c.getAttribute("t"),v=c.getElementsByTagName("v")[0];
        let val=ty==="s"?ss[+(v&&v.textContent)]:ty==="inlineStr"?[...c.getElementsByTagName("t")].map(x=>x.textContent).join(""):v?v.textContent:"";
        if(col>=0)row[col]=val??""}
      rows[ri]=row}
    out.push({name,rows:Array.from(rows,r=>r?Array.from(r,v=>v??""):[])})}
  return out.filter(s=>s.name!=="填寫說明");
};
const loadBank=()=>{
  let imp=null;try{imp=JSON.parse(localStorage.getItem(BANK_KEY))}catch(e){}
  if(imp&&checkBank(imp.data).length)imp=null;
  const parts=[];if(!imp||imp.mode!=="replace")parts.push(DEFAULT_BANK);if(imp)parts.push(imp.data);
  EASY=[];MED=[];HARD=[];LORE={};
  parts.forEach(p=>{(p.題目||[]).forEach(x=>{const k=LV[x.難度];(k==="e"?EASY:k==="m"?MED:HARD).push(toQ(x))});
    Object.entries(p.典故||{}).forEach(([n,arr])=>{LORE[n]=(LORE[n]||[]).concat(arr.map(toQ))})});
  const hasB=!!(DEFAULT_BANK.題目||DEFAULT_BANK.典故);
  bankInfo={src:!imp?(hasB?"內建題庫":"（還沒有題庫）"):imp.mode==="replace"||!hasB?"只用這台電腦匯入的題庫":"內建＋這台電腦匯入的題庫",at:imp&&imp.at,e:EASY.length,m:MED.length,h:HARD.length,lore:Object.values(LORE).reduce((n,a)=>n+a.length,0)};
  pools={e:[],m:[],h:[]};
};
let pools={e:[],m:[],h:[]};
loadBank();
const bankEmpty=()=>!EASY.length&&!MED.length&&!HARD.length;
/* 開頁時解析嵌入的老師 Excel，成為內建題庫 */
const bankReady=(async()=>{
  if(!BUILTIN_XLSX)return;
  try{const bin=Uint8Array.from(atob(BUILTIN_XLSX),c=>c.charCodeAt(0));const r=rowsToBank(await readXlsx(bin.buffer));DEFAULT_BANK=r.data;loadBank()}
  catch(e){console.error("內建題庫讀取失敗",e)}
})();
const draw=k=>{
  /* 指定難度沒有題目時，依序向其他難度借題（難→中→易、中→易→難、易→中→難） */
  const order={h:["h","m","e"],m:["m","e","h"],e:["e","m","h"]}[k]||["m","e","h"],P={e:EASY,m:MED,h:HARD};
  const use=order.find(x=>P[x].length);if(!use)return {q:"（還沒有題庫，請老師到「題庫設定」匯入）",a:["知道了","—","—","—"],noBook:true};
  if(!pools[use].length)pools[use]=shuffle(P[use].slice());return pools[use].pop();
};

/* ---------- 錯題本 ---------- */
const wkey=q=>q.q+"｜"+q.a[0];
const addWrong=q=>{if(q.noBook)return;{const k=wkey(q),L=save.wlog,o=L[k]||{q:q.q,a:q.a[0],n:0};o.n++;delete L[k];L[k]=o;const ks=Object.keys(L);if(ks.length>300)delete L[ks[0]]}
  const k=wkey(q),w=save.wrong[k]||{q:q.q,a:q.a.slice(),t:q.t||"",x:q.x||"",miss:0};w.miss++;w.at=Date.now();save.wrong[k]=w;persist()};
const explain=q=>q.x||"";

/* ---------- 師徒絕技（每位主角一招，答對基本題才發動，用完要等 3 回合） ---------- */
/* 絕技：能量全滿（3 格）才能用，會用掉全部能量；要答對難題才發動 */
const SPC={
 wk:{n:"七十二變",d:"變出分身同時攻擊所有敵人（每隻 2 倍傷害），每隻削 1 格妖氣盾",line:"俺老孫變！變！變！一起上！"},
 bj:{n:"鐵壁招架",d:"接下來 2 回合敵人只能打八戒、傷害剩 4 成，八戒還會用全力反打每個攻擊他的敵人",line:"都衝著俺老豬來！看誰先撐不住！"},
 ss:{n:"捲簾護體",d:"全隊回復 30% 血量，並鎮住所有小妖一回合",line:"降妖寶杖，鎮！大家撐住！"},
 bl:{n:"龍馬精神",d:"化龍衝撞所有敵人（每隻 1.4 倍傷害），每隻削 1 格妖氣盾、打斷魔王的大招，全隊士氣 +2",line:"白龍現身，衝散他們！"}};
const SPC_COST=3;
/* 主角被動：只有擔任主角（玩家操作）時才發動 */
const PASSIVE={
 wk:{n:"火眼金睛",d:"開戰時看穿魔王全部弱點；打中弱點時傷害再 +10%"},
 bj:{n:"皮糙肉厚",d:"受到的傷害減少 15%；每打倒一隻妖怪回復 8% 血量"},
 ss:{n:"任勞任怨",d:"全隊士氣不會低於 3；答錯時妖怪反擊的傷害減少 30%"},
 bl:{n:"日行千里",d:"開戰時能量多 1 格（從 2 格開始）"}};
const isMain=id=>main&&main.id===id;
/* 師徒當隊友時的被動（2026-11-28 使用者要求；當主角時不發動，改用上面的主角被動） */
const ALLYPV={
 wk:{n:"護師心切",d:"主角被妖怪攻擊時，20% 機率由悟空架開（主角不受傷），每場最多 3 次"},
 bj:{n:"天蓬元帥",d:"開戰時全隊血量 +8%"},
 ss:{n:"捲簾護駕",d:"主角血量低於 30% 時，沙僧優先幫主角補血，補血量 ×1.5"},
 bl:{n:"腳力千里",d:"開戰時主角能量 +1"}};
const allyOn=id=>allies.some(p=>p.id===id&&p.hp>0);
/* 收服妖怪的被動：帶上場（當隊友）就發動 */
const MPASSIVE={
 yin:{n:"猛虎下山",d:"每場第一次攻擊傷害加倍"},
 xiong:{n:"山君厚皮",d:"自己受到的傷害減少 25%"},
 te:{n:"九牛之力",d:"開戰時全隊士氣 +1"},
 liuzei:{n:"六根擾亂",d:"敵人攻擊時有 12% 機率被擾亂而打偏"},
 bai:{n:"蛻皮回春",d:"每回合結束，全隊回復 3% 血量"},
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
 baozi:{n:"霧隱",d:"開戰時起霧，魔王的第一次攻擊打偏"},
 jiuling:{n:"九頭銜人",d:"每回合結束，20% 機率叼走一隻小妖"},
 xiniu:{n:"辟塵",d:"揭露弱點答對時，士氣多 +1"},
 yutu:{n:"搗藥",d:"每回合結束，主角回 4% 血"}};
const hasMon=k=>party.some(p=>p.mid===k&&p.hp>0);
const healPct=r=>party.filter(p=>p.hp>0).forEach(p=>{const h=Math.round(p.max*r);if(p.hp<p.max){p.hp=Math.min(p.max,p.hp+h);floatNum(p,"+"+h,"heal")}});

/* ---------- 煉丹爐：用妖丹煉丹藥，戰鬥中每場最多用 2 顆 ---------- */
const PILLS={
 xian:{n:"九轉仙丹",cost:3,d:"血量比例最低的隊員回復 50% 血量"},
 qi:{n:"聚氣丹",cost:3,d:"主角能量立刻補滿"},
 ding:{n:"定身符",cost:5,d:"讓魔王停一回合，也能打斷正在蓄力的大招"}};
const PILL_MAX=5,PILL_PER_BATTLE=2;

/* ---------- 神佛加持（2026-11-27 使用者要求：參考 FF 幻兵系統改成神佛） ----------
   主角請一位神佛加持：數值加成＋法術指令（中題，用完等 3 回合）＋全隊合擊（士氣 10、能量 3、難題）。
   道行（2026-11-27 使用者要求變難）：加持中答對中題 +1、難題 +2（易題不加），打贏這場才算數；到 10／30／60 學會能力；學會的能力放進「靈台方寸」，換神佛也能帶（上限＝通關之證 ×2）。
   神佛要打贏該卷的卷末試煉才加入；不進妖怪圖鑑。 */
const SF_NODES=[10,30,60],SF_MAX=60;
const SFR={atk:["攻擊者","#a3301f"],brk:["破壞者","#9a5a12"],def:["防禦者","#3d5f8a"],heal:["回復者","#2f7a45"],dis:["阻礙者","#6a3f8a"],sup:["支援者","#8a7420"]};
const SF={
 taibai:{n:"太白金星",r:"sup",vol:1,from:"第一卷通關（雙叉嶺救了唐僧）",bonus:"全隊攻擊 +15%；開戰全隊士氣 +2",
  sp:["金星護駕","全隊回 15% 血、士氣 +3、主角能量 +1；不花回合，施完還能再下指令"],ult:"合擊後士氣留在 8（平常回到 5）",
  ab:[["長庚","士氣 8 以上時，全隊攻擊 +10%"],["傳旨","答對題目時 15% 機率多得 1 格能量"],["招安","隊上所有收服妖怪的窩裡反機率減半"]]},
 guanyin:{n:"觀音菩薩",r:"heal",vol:2,from:"第二卷通關（黑風山收黑熊精）",bonus:"全隊血量 +10%",
  sp:["楊柳甘露","全隊回 30% 血；倒下的隊友站起來（每場 1 次）"],ult:"合擊後全隊回 25% 血",
  ab:[["甘露","每回合結束全隊回 2% 血"],["救苦","隊友倒下時 30% 機率回 1/4 血站起來（每人每場 1 次）"],["慈航","九轉仙丹的效果從 50% 變成 75%"]]},
 lingji:{n:"靈吉菩薩",r:"dis",vol:2,from:"第二卷通關（定風珠收黃風怪）",bonus:"全隊士氣不會低於 3；魔王的攻擊 −10%",
  sp:["定風珠","打斷魔王的大招，魔王停一回合，妖氣盾 −2"],ult:"合擊後魔王停 2 回合",
  ab:[["定風","魔王的大招要多蓄 1 回合才放得出來"],["飛龍杖","定風珠、定身符打中魔王時，再削 1 格妖氣盾"],["風不能侵","魔王的大招不會降低全隊士氣"]]},
 laojun:{n:"太上老君",r:"sup",vol:3,from:"第三卷通關（平頂山收回金角銀角）",bonus:"全隊攻擊 +12%；開戰全隊士氣 +1",
  sp:["九轉金丹","全隊回 25% 血、主角能量 +2、全隊士氣 +2；不花回合，施完還能再下指令"],ult:"合擊後主角能量全滿",
  ab:[["煉丹","煉丹爐每顆丹藥少花 1 顆妖丹"],["金丹","開戰主角能量 +1"],["八卦爐","每場可以多用 1 顆丹藥"]]},
 wenshu:{n:"文殊菩薩",r:"dis",vol:3,from:"第三卷通關（烏雞國收青毛獅子）",bonus:"所有敵人攻擊 −10%",
  sp:["智慧劍光","所有小妖停一回合，魔王妖氣盾 −2"],ult:"合擊後所有敵人停一回合",
  ab:[["獅吼","開戰時所有小妖妖氣盾 −1"],["智慧","答錯時，隊友有一半機率不會亂了陣腳"],["降伏","停住（暈眩）的敵人受到的傷害 +20%"]]},
 lijing:{n:"托塔李天王",r:"brk",vol:4,from:"第四卷通關（借天罡刀收紅孩兒）",bonus:"主角攻擊 +5%；主角打中時 30% 機率多削 1 格妖氣盾",
  sp:["照妖寶塔","目標妖氣盾 −2（盾破就破防），再用寶塔砸一下"],ult:"合擊後削光全場妖氣盾",
  ab:[["照妖","開戰時看穿魔王一個弱點"],["鎮妖","盾兵補盾有一半機率失敗"],["天兵壓陣","破防的暈眩多 1 回合"]]},
 nezha:{n:"哪吒三太子",r:"atk",vol:4,from:"第四卷通關（隨李天王借出天罡刀）",bonus:"主角攻擊 +12%",
  sp:["乾坤圈","對目標連打 2 下，每下 1.4 倍傷害"],ult:"合擊傷害 ×1.4（威力最高）",
  ab:[["火尖槍","對小妖的傷害 +20%"],["混天綾","每場第一次被魔王大招打中，傷害 −50%"],["三頭六臂","主角攻擊後 20% 機率再追擊一下"]]},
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
  sp:["諦聽辨真","看穿所有敵人的全部弱點，魔王的下一次攻擊打偏，全隊回 20% 血"],ult:"合擊後魔王停一回合",
  ab:[["善聆","揭露弱點答對時，主角能量 +1"],["超度","打倒妖怪時，主角回復 10% 血"],["諦聽示警","魔王放大招時，30% 機率全隊提前躲開"]]},
 /* 第六卷：祭賽國二郎神（哮天犬咬九頭蟲）、小雷音寺韋陀護法 */
 erlang:{n:"二郎神",r:"atk",vol:6,from:"第六卷通關（哮天犬咬下九頭蟲一顆頭）",bonus:"主角攻擊 +15%",
  sp:["天眼神光","對目標造成 2.5 倍傷害（打中弱點再 ×1.5）"],ult:"合擊傷害 ×1.4（威力最高）",
  ab:[["天眼","打中弱點時傷害再 +15%"],["哮天犬","主角攻擊或招式後，25% 機率哮天犬追咬一口"],["八九玄功","救命毫毛每場可以用 2 次"]]},
 weituo:{n:"韋陀護法",r:"def",vol:6,from:"第六卷通關（佛門護法，一路護持取經人）",bonus:"全隊血量 +15%；全隊受到的傷害 −8%",
  sp:["金剛護法","接下來 2 回合，主角不會被一擊打倒（留 1 滴血），全隊受傷 −25%"],ult:"合擊後全隊護身 1 回合（傷害 −50%）",
  ab:[["降魔","對破防中的妖怪傷害 +15%"],["護持","每回合結束主角回 3% 血"],["韋陀天尊","隊上沒有悟空也能用救命毫毛"]]},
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
  sp:["宣花板斧","對目標 2.2 倍傷害，再削 2 格妖氣盾"],ult:"合擊後魔王破防",
  ab:[["開山","開戰時魔王的妖氣盾 −1"],["力士","主角攻擊 +8%"],["先鋒","每讓一隻妖怪破防，士氣再 +1"]]},
 sitian:{n:"四大天王",r:"def",vol:8,from:"第八卷通關（天庭眾神來賀取經功成）",bonus:"全隊受到的傷害 −12%",
  sp:["四天護法","接下來 2 回合，全隊受到的傷害 −50%"],ult:"合擊後全隊護身 1 回合（傷害 −50%）",
  ab:[["持國","開戰時全隊最大血量 +8%"],["增長","答錯時妖怪反擊的傷害 −25%"],["廣目","每場第一次被魔王大招打中，傷害 −40%"]]}};
/* 神佛鎮妖（2026-11-27 使用者構想）：原著裡是這位神佛的部下、坐騎或收服過的妖怪，加持時一起上場，反叛率只剩 5% */
const SF_KIN={yin:["taibai","雙叉嶺被太白金星喝退"],xiong:["taibai","雙叉嶺被太白金星喝退"],te:["taibai","雙叉嶺被太白金星喝退"],
 heixiong:["guanyin","被收去當守山大神"],honghai:["guanyin","被收去當善財童子"],linggan:["guanyin","原是蓮花池的金魚"],
 huangfeng:["lingji","被定風珠收服"],yinjiao:["laojun","原是看爐的童子"],qingshi:["wenshu","原是文殊的坐騎"],
 huangpao:["yudi","原是天上的奎木狼星"],tuolong:["longwang","是西海龍王的外甥"],
 dujiao:["laojun","原是老君的坐騎青牛"],xiezi:["maori","被雞啼收服"],niumo:["nezha","被縛妖索穿了鼻子"],
 hu:["lingji","是黃風怪的先鋒"],huli:["longwang","求雨鬥法時四海龍王只聽悟空號令"],bai:["guanyin","是黑熊精的好友，同在黑風山"],liuzei:["guanyin","六賊即六根，觀音隨後送來緊箍兒"],
 liuer:["dizang","諦聽聽出了牠的真身"],baigu:["dizang","屍魔歸地藏王的幽冥管轄"],
 jiutou:["erlang","哮天犬咬下了牠一顆頭"],huangmei:["mile","原是彌勒佛敲磬的黃眉童子"],saitaisui:["guanyin","原是觀音的坐騎金毛犼"],baiyan:["maori","毘藍婆用昴日星官煉的繡花針破了牠"],
 baixiang:["puxian","原是普賢菩薩的坐騎"],bailu:["nanji","原是南極壽星的坐騎"],laoshu:["lijing","拜托塔李天王為義父"],
 jiuling:["taiyi","原是太乙救苦天尊的坐騎九頭獅子"],yutu:["taiyin","原是月宮搗藥的玉兔"],xiniu:["maori","被二十八宿的四木禽星收服"]};
const KIN_RATE=.05;
const kinOf=(id,eq)=>!!eq&&!!SF_KIN[id]&&SF_KIN[id][0]===eq;
const rateOf=(id,n,st,eq)=>{const r=betrayRate(n,st)*(abOn("taibai-2")?.5:1); /* 太白「招安」：反叛率減半（2026-11-28） */return kinOf(id,eq)?Math.min(r,KIN_RATE):r};
const SF_LATER=[];
save.sf=save.sf||{eq:"",dao:{},on:[]};
const sfOpen=k=>!!SF[k]&&!!sealOf(SF[k].vol);
const sfDao=k=>save.sf.dao[k]||0;
const sfCap=()=>2*Object.keys(VOLS).filter(v=>sealOf(+v)).length;
const abKnown=key=>{const [k,i]=key.split("-");return !!SF[k]&&sfDao(k)>=SF_NODES[+i]};
const abOn=key=>save.sf.on.includes(key)&&abKnown(key);
const sfUsed=()=>save.sf.on.filter(abKnown).reduce((n,k)=>n+(+k.split("-")[1]+1),0);
const sfTag=r=>`<span class="sfrole" style="background:${SFR[r][1]}">${SFR[r][0]}</span>`;
const pillMax=()=>PILL_PER_BATTLE+(abOn("laojun-2")?1:0);
const pillCost=v=>Math.max(1,v.cost-(abOn("laojun-0")?1:0));

/* ---------- 戰鬥狀態 ---------- */
let party=[],foes=[],main=null,allies=[],energy=1,boost=0,morale=5,tactic="brk",round=1,target=0,stats,resolveTurn=null,cmdOn=false,cur="",menuMode="main",skipAllies=false,reviveUsed=false;
let stage=null,pickMain=save.lastMain||"wk",pickAllies=save.lastAllies||["bj","ss","bl"];
let sfNow="",sfReady=1,inBattle=false,sfGuardTo=0,sfGuardM=1,sfSoak=false; /* 這場加持的神佛、法術可用的回合、是否在戰鬥中 */
const TAC={atk:"全力進攻",brk:"專心破盾",pro:"保護我"};
/* 站位：敵方在左（約 3～50%），我方在右（約 55～97%），中間留空給衝刺。w＝寬度上限（戰場寬度 %），太寬的圖會等比縮小 */
const PHONE=()=>matchMedia("(max-width:760px)").matches;
const SLOT_D=[{l:62,b:8,h:25,w:13},{l:71.5,b:23,h:22,w:15},{l:81,b:7,h:25,w:16},{l:90.5,b:22,h:22,w:15}];
const SLOT_M=[{l:61,b:6,h:25,w:15},{l:71,b:25,h:22,w:17},{l:81,b:5,h:25,w:18},{l:91,b:24,h:22,w:16}];
/* 所有地面角色腳底都要踩在地面（離底部 30% 以內）；之後若要有飛行小妖，要設計成鳥形 */
const FPOS_D=[{l:18,b:24,h:40,w:26},{l:44,b:27,h:15,w:11},{l:33,b:13,h:16,w:11},{l:45,b:5,h:17,w:12}];
const FPOS2_D={l:38,b:8,h:32,w:16},FPOS2_M={l:40,b:10,h:30,w:19}; /* 卷末試煉的第二隻魔王 */
const FPOS_M=[{l:17,b:27,h:39,w:30},{l:44,b:30,h:13,w:13},{l:33,b:16,h:13,w:13},{l:44,b:8,h:14,w:14}];/* 手機 4:3 戰場 */
const slots=()=>PHONE()?SLOT_M:SLOT_D;
const fpos=()=>PHONE()?FPOS_M:FPOS_D;
/* 角色身上的血量：數字＋細血條 */
const hpx=u=>{const r=Math.max(0,u.hp/u.max);return `<span class="hpx ${r<.25?"crit":r<.5?"low":""}" aria-label="${u.n} 血量 ${u.hp} / ${u.max}"><b>${u.hp}</b><small>/${u.max}</small><i style="width:${r*100}%"></i></span>`};
/* 紫金葫蘆演出：葫蘆出現在主角手上（主角面向左，葫蘆口朝左） */
const MOUTH=[.24,.18]; /* 葫蘆口在圖上的位置（左起、上起比例） */
const eatHeal=()=>{if(abOn("nanji-1"))healPct(.03);if(!isMain("bj")||main.hp<=0)return;const h=Math.round(main.max*.08);main.hp=Math.min(main.max,main.hp+h);setTimeout(()=>{floatNum(main,"+"+h,"heal");bubble(main,"吃飽了！")},400);update()};
const dropDan=(f,extra=0)=>{if(f.called)return;const n=(f.boss?3:1)+extra+(hasMon("heixiong")?1:0)+(abOn("longwang-2")?1:0);stats.dan+=n;floatNum(f,"妖丹 +"+n,"dan")};
const showGourd=()=>{const g=$("gourdfx"),st=$("stage").getBoundingClientRect(),m=elOf(main).getBoundingClientRect();
  g.style.left=(m.left-st.left+m.width*.22)+"px";g.style.top=(m.top-st.top+m.height*.42)+"px";
  g.classList.remove("suck","gulp","shake");void g.offsetWidth;g.classList.add("on")};
const hideGourd=()=>$("gourdfx").classList.remove("on","suck","gulp","shake");
/* 紫金葫蘆：這場的魔王還沒收服、血量在 20% 以下 */
const canCatch=f=>f&&f.boss&&f.hp>0&&!(stage&&stage.trial)&&!save.caught[stage.boss]&&!f.caughtNow;
const gourdReady=f=>canCatch(f)&&f.hp<=f.max*BAL.gourdHP;
const gourdRate=f=>f.hp<=1?BAL.gourdOne:BAL.gourdHi-(BAL.gourdHi-BAL.gourdLo)*Math.min(1,f.hp/(f.max*BAL.gourdHP));
const chips=f=>f.weak.map(([e,s])=>s?`<span class="chip" style="background:var(--${e})">${e}</span>`:'<span class="chip">？</span>').join("");
const unitOf=id=>{ // 隊伍成員：師徒或已收服的魔王
  if(CH[id])return {...CH[id],id,kind:"pc",max:Math.round(BAL.baseHP*BAL.role[ROLE[id]]*lvMul()),atk:Math.round(CH[id].atk*lvMul())};
  const b=BOSS[id];const m=mstStars(b.cy),mm=(1+BAL.mstUp*(m-1))*lvMul();
  return {n:b.n,s:b.s,e:b.e,img:b.img,fr:b.fr,cy:b.cy,...b.ally,max:Math.round(BAL.baseHP*BAL.role[ROLE[b.ally.ai]]*mm),atk:Math.round(b.ally.atk*mm),id:"m-"+id,mid:id,kind:"mon",flip:true,mst:m};
};

/* ---------- 畫面 ---------- */
const elOf=u=>$("u-"+u.id);
const build=()=>{
  const all=[...foes,...party];
  $("units").innerHTML=all.map(u=>{const p=u.pos,isF=!!u.shMax;return `<div class="u ${isF?"foe":"pc"} ${u.flip?"flip":""} ${u.mini?"mini":""}" id="u-${u.id}" style="left:${p.l}%;bottom:${p.b}%;height:${p.h}%;z-index:${60-Math.round(p.b)}" ${isF?`role="button" tabindex="0" aria-label="選擇目標：${u.n}"`:""}><div class="bub"></div><div class="arrow">▼</div><div class="spr"><img src="${u.img}" alt="${u.n}"></div>${isF?`<div class="dizzy" style="left:${u.head[0]}%;top:${u.head[1]}%" aria-hidden="true"><i>★</i><i>✦</i><i>★</i></div>`:""}</div>`}).join("");
  /* 徽章與血量放在最上層，誰站在前面都擋不到 */
  $("tags").innerHTML=all.map(u=>{const p=u.pos,isF=!!u.shMax;return isF?`<div class="badge foe ${u.mini?"mini":""}" id="t-${u.id}" style="left:${p.l}%;top:${100-p.b+1}%"></div>`:`<div class="hpt" id="t-${u.id}" style="left:${p.l}%;bottom:${p.b+p.h}%"></div>`}).join("");
  const fit=(u,im)=>{const p=u.pos;if(!p.w||!im.naturalWidth)return;const st=$("stage"),r=st.clientHeight/st.clientWidth,a=im.naturalWidth/im.naturalHeight;
    const h=Math.min(p.h,p.w/(a*r));elOf(u).style.height=h+"%";if(!u.shMax)$("t-"+u.id).style.bottom=(p.b+h)+"%"};
  all.forEach(u=>{const im=elOf(u).querySelector("img");if(im.complete)fit(u,im);else im.addEventListener("load",()=>fit(u,im),{once:true});});
  all.forEach(u=>{const im=elOf(u).querySelector("img");im.addEventListener("error",()=>{const d=document.createElement("div");d.className="sealf";d.textContent=u.s[0];d.style.background=`var(--${u.e})`;im.replaceWith(d)},{once:true})});
  foes.forEach((f,i)=>{const el=elOf(f);const sel=()=>{if(f.hp>0){target=i;update()}};el.addEventListener("click",sel);el.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();sel()}})});
};
const update=()=>{
  if(inBattle&&bgmKey==="battle"){const b=foes.find(f=>f.boss);if(b&&b.hp>0&&b.hp<=b.max*.5)bgm("boss")} /* 魔王剩一半血：換魔王戰配樂 */
  if(foes[target]&&foes[target].hp<=0){const k=foes.findIndex(f=>f.hp>0);if(k>=0)target=k}
  foes.forEach((f,i)=>{
    const el=elOf(f);if(!el)return;
    el.classList.toggle("broken",f.broken>0);el.classList.toggle("tg",i===target&&f.hp>0&&cmdOn);el.classList.toggle("now-ring",cur===f.id);
    const tg=$("t-"+f.id);tg.innerHTML=`<span class="sh">${f.broken>0?"破":f.sh}</span>`+chips(f)+hpx(f)+(f.charging?'<span class="warnchip" title="下回合放大招">⚠</span>':"");tg.classList.toggle("broken",f.broken>0);tg.classList.toggle("gone",!!f.dead);
  });
  party.forEach(p=>{const el=elOf(p);if(!el)return;{const tg=$("t-"+p.id);tg.innerHTML=hpx(p);tg.classList.toggle("ko",p.hp<=0)}el.classList.toggle("ko",p.hp<=0);el.classList.toggle("now-ring",cur===p.id)});
  const tf=foes[target]||foes[0];
  if(tf)$("bossbar").innerHTML=`<div class="nm"><b>${tf.n}</b><small>${tf.boss?"BOSS":tf.role}</small></div><div class="bar"><i style="width:${tf.hp/tf.max*100}%"></i></div><div class="weakrow">妖氣盾 ${tf.broken>0?"<b style='color:#ff8f82'>破防中</b>":tf.sh+" / "+tf.shMax}　弱點 ${chips(tf)}${tf.charging?`<span class="warn">⚠ 下回合：${tf.sp.name}</span>`:""}${tf.tip?`<span class="tipx">${tf.tip}</span>`:""}</div>`;
  $("plist").innerHTML=party.map(p=>{const r=p.hp/p.max;return `<div class="pr ${cur===p.id?"now":""} ${r<=0?"ko":r<.25?"crit":r<.5?"low":""}"><span class="n">${p===main?'<span style="color:var(--gold2)">★</span>':""}${p.s}<small>${etag(p.e)}・${p===main?"你":p.kind==="mon"?p.type:"電腦"}${p.id==="wk"&&!reviveUsed?'・<span style="color:var(--gold2)">毫毛×1</span>':""}</small></span><span class="hpn">${p.hp}<small> / ${p.max}</small></span><div class="bar"><i style="width:${r*100}%"></i></div>${p===main?`<div class="pips">能量 ${[1,2,3].map(i=>`<span class="pip ${i<=energy?"on":""}"></span>`).join("")}</div>`:""}</div>`}).join("")+
    `<div class="morale">士氣<div class="bar"><i style="width:${morale*10}%"></i></div><b>${morale}</b></div><div class="morale" style="border:0;padding:0">戰術<span></span><b style="color:var(--gold2)">${TAC[tactic]}</b></div><button class="buffbtn" type="button">查看加成狀態</button>`;
  const ord=[main,...allies,...foes];
  $("order").innerHTML='<span class="lab">行動順序</span>'+ord.map(u=>`<span class="pt ${u.shMax?"foe":""} ${u===main?"me":""} ${cur===u.id?"now":""} ${u.hp<=0?"out":""}" title="${u.n}"><img src="${u.img}" alt="${u.n}"></span>`).join("");
  $("order").querySelectorAll("img").forEach(im=>im.addEventListener("error",()=>im.remove(),{once:true}));
  drawMenu();
};
const drawMenu=()=>{
  const m=$("menu");m.classList.toggle("on",cmdOn);
  const tf=foes[target];
  const canRev=tf&&!tf.mini&&tf.weak.some(w=>!w[1]);
  const sp=main&&SPC[main.id],spReady=main&&energy>=SPC_COST;
  if(menuMode==="more"){
    const left=pillMax()-stats.pills;
    m.innerHTML=`<div class="ttl">道具（本場還能用 ${left} 顆）</div>`+Object.entries(PILLS).map(([k,v])=>{const n=save.items[k]||0;return `<button class="mi" data-pill="${k}" ${cmdOn&&n>0&&left>0?"":"disabled"} title="${v.d}"><span>${v.n}</span><em>×${n}</em></button>`}).join("")+
      `<button class="mi" data-cmd="tac"><span>戰術</span><em>▸</em></button><button class="mi" data-cmd="back"><span>返回</span></button>`;
    return;
  }
  if(menuMode==="tac"){
    m.innerHTML=`<div class="ttl">戰術（不花回合）</div>`+Object.entries(TAC).map(([k,v])=>`<button class="mi" data-tac="${k}" aria-pressed="${k===tactic}"><span>${v}</span></button>`).join("")+`<button class="mi" data-cmd="back"><span>返回</span></button>`;
  }else{
    m.innerHTML=`<div class="ttl">${main?main.s:""}　目標：${tf?tf.s:""}</div>
    <button class="mi" data-cmd="atk" ${cmdOn?"":"disabled"}><span>攻擊</span><em>${boost?"×"+(boost+1)+"・":""}${boost>=3?"中題":"易題"}</em></button>
    <button class="mi" data-cmd="rev" ${cmdOn&&canRev?"":"disabled"}><span>揭露弱點</span><em>${tf&&tf.mini?"小妖不用":tf&&!tf.weak.some(w=>!w[1])?"已全揭露":(boost?"追擊×"+boost+"・":"")+"中題"}</em></button>
    <button class="mi" data-cmd="skill" ${cmdOn?"":"disabled"}><span>${main?main.skill:"招式"}</span><em>${boost?"×"+(boost+1)+"・":""}${boost>=3?"難題":"中題"}</em></button>
    ${sp?`<button class="mi spc" data-cmd="spc" ${cmdOn&&spReady?"":"disabled"} title="${sp.d}"><span>${sp.n}</span><em>${spReady?"難題":"能量 "+energy+"/3"}</em></button>`:""}
    ${sfNow?`<button class="mi sfm" data-cmd="sf" ${cmdOn&&round>=sfReady?"":"disabled"} title="${SF[sfNow].sp[1]}"><span>${SF[sfNow].sp[0]}</span><em>${round>=sfReady?"中題":"等 "+(sfReady-round)+" 回合"}</em></button>`:""}
    ${sfNow&&morale>=10&&energy>=3?`<button class="mi ult" data-cmd="ult" ${cmdOn?"":"disabled"} title="用掉全部能量，士氣回到 5"><span>全隊合擊</span><em>難題</em></button>`:""}
    ${canCatch(foes.find(x=>x.boss))?`<button class="mi gourd" data-cmd="gourd" ${cmdOn&&gourdReady(tf)?"":"disabled"}><span>收服</span><em>${gourdReady(tf)?"難題・"+Math.round(gourdRate(tf)*100)+"%":"魔王血≤20%"}</em></button>`:""}
    <button class="mi" data-cmd="more" ${cmdOn?"":"disabled"}><span>道具・戰術</span><em>▸</em></button>
    <div class="boostrow">蓄力 ${[1,2,3].map(i=>`<button class="dot ${i<=boost?"use":i<=energy?"have":""}" data-b="${i}" aria-label="蓄力 ${i} 格" ${i>energy||!cmdOn?"disabled":""}></button>`).join("")}</div>
    <div class="hint">點妖怪可以換目標</div>`;
    if(pulseSel&&cmdOn){const el=m.querySelector(pulseSel);if(el)el.classList.add("pulse")}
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
  const fin=e=>{if(done)return;if(e.type==="keydown"&&!["Enter"," "].includes(e.key))return;
    e.preventDefault();e.stopPropagation();done=true;s.classList.remove("on","wait");
    document.removeEventListener("click",fin,true);document.removeEventListener("keydown",fin,true);res()};
  setTimeout(()=>{document.addEventListener("click",fin,true);document.addEventListener("keydown",fin,true)},300);
});
/* 2026-11-29 使用者：戰鬥中的對白不要變兩行 → 戰鬥中一律走 sayOne（名字併進同一行，太長自動縮字） */
const say=(line,who="",ms=2200)=>{if(inBattle)return sayOne(who?`${who}：${line}`:line,ms);sayRaw(line,who,ms)};
const sayRaw=(line,who="",ms=2200)=>{ms=Math.max(2600,ms*MSG);$("sub").classList.remove("one");$("sub-line").style.fontSize="";$("sub-who").textContent=who;$("sub-line").textContent=line;$("sub").classList.add("on");clearTimeout(subT);subT=setTimeout(()=>$("sub").classList.remove("on"),ms)};
/* 對白泡泡畫在獨立的上層 #bubs（2026-11-28 使用者：主角對白被血量擋住），位置跟著角色頭頂，再往上避開血量標籤 */
const bubble=(u,t,ms=1200)=>{ms=Math.max(1700,ms*MSG);const el=elOf(u);if(!el)return;
  const layer=$("bubs"),st=$("stage").getBoundingClientRect(),r=el.getBoundingClientRect();
  let b=document.getElementById("bub-"+u.id);if(!b){b=document.createElement("div");b.className="bub2";b.id="bub-"+u.id;layer.appendChild(b)}
  b.textContent=t;const w=b.offsetWidth||80,cx=r.left+r.width/2-st.left;
  const tg=document.getElementById("t-"+u.id),tr=tg&&tg.getBoundingClientRect(),hd=tr&&tr.width&&tr.top<r.top+r.height*.5?Math.min(r.top,tr.top):r.top; /* 頭上有血量標籤就停在它上面 */
  b.style.left=Math.min(st.width-w/2-4,Math.max(w/2+4,cx))+"px";b.style.top=Math.max((b.offsetHeight||22)+2,hd-st.top-4)+"px";
  b.classList.add("on");clearTimeout(b._t);b._t=setTimeout(()=>b.classList.remove("on"),ms)};
const floatNum=(u,t,cls="")=>{const el=elOf(u);if(!el)return;const s=document.createElement("span");s.className="num "+cls;s.textContent=t;el.appendChild(s);setTimeout(()=>s.remove(),950)};

/* 攻擊逐格：蓄力 wind → 出招 atk → 收招 fol；FH＝該格相對站姿圖的高度比例 */
const FH={wukong:{wind:.92,atk:.95,fol:.86},bajie:{wind:.95,atk:.88,fol:.88},shaseng:{wind:.95,atk:.85,fol:.82},bailongma:{wind:.93,atk:.95,fol:.86},
 yin:{wind:.95,atk:.92,fol:.95},xiong:{wind:.95,atk:.92,fol:.9},te:{wind:.95,atk:.92,fol:.9},liuzei:{wind:.95,atk:.92,fol:.9},wolf:{atk:.92},pangolin:{atk:.92},fox:{atk:.97},
 bai:{wind:.8,atk:.78,fol:.75},heixiong:{wind:.95,atk:.9,fol:.9},hu:{wind:.9,atk:.82,fol:.8},huangfeng:{wind:.95,atk:.92,fol:.88},baigu:{wind:.93,atk:.9,fol:.9},huangpao:{wind:.93,atk:.9,fol:.9},yinjiao:{wind:.93,atk:.9,fol:.9},qingshi:{wind:.93,atk:.9,fol:.9},kulou:{atk:.92},chanchu:{atk:.92},lujiao:{atk:.95},honghai:{wind:.93,atk:.9,fol:.9},tuolong:{wind:.93,atk:.9,fol:.9},huli:{wind:.93,atk:.9,fol:.9},linggan:{wind:.93,atk:.9,fol:.9},huoyun:{atk:.92},xiejiang:{atk:.92},liyu:{atk:.95},dujiao:{wind:.93,atk:.9,fol:.9},xiezi:{wind:.93,atk:.9,fol:.9},liuer:{wind:.93,atk:.9,fol:.9},niumo:{wind:.93,atk:.9,fol:.9},niutou:{atk:.92},xieji:{atk:.92},yuhu:{atk:.95},jiutou:{wind:.93,atk:.9,fol:.9},huangmei:{wind:.93,atk:.9,fol:.9},saitaisui:{wind:.93,atk:.9,fol:.9},baiyan:{wind:.93,atk:.9,fol:.9},jiaobing:{atk:.92},naoseng:{atk:.92},zhuyi:{atk:.95},baixiang:{wind:.93,atk:.9,fol:.9},dapeng:{wind:.93,atk:.9,fol:.9},bailu:{wind:.93,atk:.9,fol:.9},laoshu:{wind:.93,atk:.9,fol:.9},xiaozuan:{atk:.92},xiangdun:{atk:.92},shuyi:{atk:.95},baozi:{wind:.93,atk:.9,fol:.9},jiuling:{wind:.93,atk:.9,fol:.9},xiniu:{wind:.93,atk:.9,fol:.9},yutu:{wind:.93,atk:.9,fol:.9},baobing:{atk:.92},xidun:{atk:.92},tuyao:{atk:.95},diao:{atk:.92},gui:{atk:.92},mao:{atk:.95}};
const frBad=new Set();
Object.entries(FH).forEach(([fr,v])=>["wind","atk","fol"].forEach(k=>{if(!v[k]){frBad.add(k+fr);return}const i=new Image();i.onerror=()=>frBad.add(k+fr);i.src=`art/${k}-${fr}.webp`}));
const setFrame=(a,k)=>{
  const el=elOf(a);if(!el)return false;const im=el.querySelector(".spr img");if(!im)return false;
  if(k==="idle"||!a.fr||frBad.has(k+a.fr)){im.style.height="";im.src=a.img;return k==="idle"}
  im.style.height=((FH[a.fr]||{})[k]||1)*100+"%";im.src=`art/${k}-${a.fr}.webp`;return true;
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
const sparks=(el,col,n,far)=>{for(let i=0;i<n;i++){const k=document.createElement("span");k.className="spark";k.style.setProperty("--sc",col);const g=Math.random()*Math.PI*2,r=rnd(30,far);k.style.setProperty("--dx",Math.cos(g)*r+"px");k.style.setProperty("--dy",Math.sin(g)*r+"px");el.appendChild(k);setTimeout(()=>k.remove(),480)}};
const impact=(a,t,big=false)=>{
  const te=elOf(t);if(!te)return;const col=ECOL[a.e]||"#fff";
  const s=document.createElement("span");s.className="slash";s.style.setProperty("--sc",col);s.style.setProperty("--r",Math.round(rnd(-60,40))+"deg");te.appendChild(s);setTimeout(()=>s.remove(),330);
  sparks(te,col,big?10:6,big?110:70);
  te.classList.add("flash");setTimeout(()=>te.classList.remove("flash"),90);
  if(big){const st=$("stage");st.classList.remove("quake");void st.offsetWidth;st.classList.add("quake")}
};
const swingOut=async a=>{
  const el=elOf(a);if(!el)return;await sleep(60);
  setFrame(a,"fol");await sleep(200);
  el.style.transition="transform .26s ease-in-out";el.style.transform="";
  await sleep(110);setFrame(a,"idle");el.classList.remove("swing");
  await sleep(160);el.style.transition="";el.style.zIndex="";
};
const shake=u=>{const el=elOf(u);if(!el)return;el.classList.remove("hit");void el.offsetWidth;el.classList.add("hit")};
let bT;
const banner=(t,hint=false,ms=900)=>{ms=Math.max(1400,ms*MSG);const b=$("banner");b.textContent=t;b.classList.toggle("hint",hint);b.classList.add("on");clearTimeout(bT);bT=setTimeout(()=>b.classList.remove("on"),ms)};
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
const takeMult=()=>tactic==="atk"?1.2:tactic==="pro"?0.8:1;
const setMorale=d=>{morale=clamp(morale+d,isMain("ss")||sfNow==="lingji"?3:0,10);update()};
const bossOf=()=>foes.find(f=>f.boss&&f.hp>0&&f.charging)||foes.find(f=>f.boss&&f.hp>0)||foes.find(f=>f.boss);
const breakFoe=async f=>{
  if(abOn("juling-2"))setMorale(1);
  if(abOn("puxian-0")&&main&&main.hp>0&&main.hp<main.max){const h=Math.round(main.max*.05);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
  f.broken=abOn("lijing-2")?3:2;update();
  const el=elOf(f);
  for(let i=0;i<14;i++){const s=document.createElement("span");s.className="shard";const a=Math.random()*Math.PI*2,r=rnd(50,120);s.style.setProperty("--dx",Math.cos(a)*r+"px");s.style.setProperty("--dy",Math.sin(a)*r+"px");el.appendChild(s);setTimeout(()=>s.remove(),760)}
  banner("BREAK　破防！");setMorale(1);await sleep(700);await coach("brk");
  if(f.charging){f.charging=false;update();banner("大招被打斷！");sayOne(`${f.n}的${f.sp.name}被打斷了！`,1800);await sleep(700)}
};
/* 彌勒佛「人種袋」：小妖直接收走 */
const bagFoe=async(x,msg="被裝進人種袋了！")=>{
  if(!x||x.hp<=0||x.dead)return;bubble(x,msg);await sleep(300);
  x.hp=0;x.dead=true;floatNum(x,"收！");dropDan(x);eatHeal();if(hasMon("qingshi"))setMorale(1);if(hasMon("linggan"))healPct(.05);if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
  await sleep(300);elOf(x).classList.add("down");update()};
/* 銀角「叫名收妖」（2026-11-28 改，原本收服必成功太雞肋）：小妖血量 ≤30% 就收進葫蘆，每場 2 次 */
const yjCall=async f=>{
  if(!f||!f.mini||f.hp<=0||f.hp>f.max*.3||!hasMon("yinjiao")||(stats.yj||0)>=2)return;
  stats.yj=(stats.yj||0)+1;const y=party.find(p=>p.mid==="yinjiao");
  bubble(y,`${f.s}！`);await sleep(350);bubble(f,"……欸？");await sleep(300);
  f.hp=0;f.dead=true;floatNum(f,"收！");dropDan(f);eatHeal();if(hasMon("qingshi"))setMorale(1);if(hasMon("linggan"))healPct(.05);if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
  sayOne(`銀角叫了一聲「${f.s}」，牠一答應就被收進葫蘆了！（這場還能用 ${2-stats.yj} 次）`,1800,`銀角收走了${f.s}！（還能用 ${2-stats.yj} 次）`);
  await sleep(400);elOf(f).classList.add("down");update();
};
const strike=async(c,f,{hits=1,mult=1,chip=false,ally=false}={})=>{
  if(c.mid==="yin"&&!c.firstDone){c.firstDone=true;mult*=2;bubble(c,"猛虎下山！")}
  await swingIn(c,f);
  for(let h=0;h<hits;h++){
    if(f.hp<=0)break;
    if(h>0)await reswing(c);
    const w=f.weak.find(x=>x[0]===c.e);
    if(w&&!w[1]){w[1]=1;bubble(f,`弱點是「${c.e}」！`)}
    const pc=party.includes(c);
    let d=c.atk*mult*(w?1.5:1)*(f.broken>0?2:1)*(c.buff||1)*rnd(.9,1.1)*(pc&&abOn("taibai-0")&&morale>=8?1.1:1)*(pc&&f.mini&&abOn("nezha-0")?1.2:1)*(f.dazed&&abOn("wenshu-2")?1.2:1)*(pc&&f.boss&&sfNow==="maori"?1.1:1)*(pc&&w&&abOn("erlang-0")?1.15:1)*(pc&&f.broken>0&&abOn("weituo-0")?1.15:1)*(pc&&c!==main&&hasMon("dapeng")?1.1:1)*(c===main&&f.broken>0&&sfNow==="juling"?1.2:1)*(c===main&&f.boss&&f.hp<f.max*.3&&abOn("taiyin-2")?1.15:1)*(c===main&&w&&isMain("wk")?1.1:1);
    d=Math.max(1,Math.round(d));
    const wasReady=gourdReady(f);
    f.hp=Math.max(0,f.hp-d);
    if(ally&&canCatch({...f,hp:1})&&f.hp<1)f.hp=1; /* 隊友把收服的機會留給你 */
    if(!wasReady&&gourdReady(f))setTimeout(()=>{banner("快按「收服」！",true,1600);say("牠快撐不住了！用紫金葫蘆把牠收進來！","孫悟空",2200)},350);
    impact(c,f,hits>1||!!w||f.broken>0);floatNum(f,d,w?"weak":"");shake(f);
    if(f.broken===0&&(w||chip)){
      const floor=ally&&main.hp>0&&f.boss&&!stage.trial?1:0;
      if(f.sh>floor){f.sh--;if(f.sh===0)await breakFoe(f)}
      if(ally&&f.boss&&!stage.trial&&f.sh===1&&f.broken===0)banner("最後一擊交給你！",true,1300);
    }
    if(c===main&&w&&abOn("maori-1")&&f.hp>0&&f.broken===0&&f.sh>0){f.sh--;bubble(f,"星火：盾 −1");if(f.sh===0)await breakFoe(f)}
    if(c===main&&sfNow==="lijing"&&f.hp>0&&f.broken===0&&f.sh>0&&Math.random()<.3){f.sh--;bubble(f,"寶塔鎮妖：盾 −1");if(f.sh===0)await breakFoe(f)}
    update();await sleep(hits>1?280:220);
  }
  await swingOut(c);
  c.buff=1;
  await yjCall(f);
  if(f.hp<=0&&!f.dead){f.dead=true;dropDan(f);eatHeal();if(hasMon("qingshi"))setMorale(1);if(hasMon("linggan"))healPct(.05);if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}if(f.boss&&!FAST)await sayWait(f.die,f.n);else say(f.die,f.n,1600);await sleep(600);elOf(f).classList.add("down");update()}
};

/* ---------- 答題 ---------- */
const ask=(q,label)=>new Promise(res=>{
  const opts=shuffle(q.a.slice()),right=q.a[0];
  $("q-tag").textContent=label;$("q-t").textContent=q.q;$("q-fb").textContent="";$("q-x").hidden=true;
  $("q-o").innerHTML=opts.map((o,i)=>`<button class="opt" data-i="${i}"></button>`).join("");
  [...$("q-o").children].forEach((b,i)=>b.textContent=opts[i]);
  $("qov").classList.add("on");$("q-o").firstElementChild.focus();
  const T=15000,t0=performance.now();let done=false;
  const tick=()=>{if(done)return;const left=1-(performance.now()-t0)/T;$("q-time").style.width=Math.max(0,left*100)+"%";if(left<=0)finish(-1);else requestAnimationFrame(tick)};
  const finish=i=>{
    if(done)return;done=true;
    const ok=i>=0&&opts[i]===right;
    [...$("q-o").children].forEach((b,k)=>{b.disabled=true;if(opts[k]===right)b.classList.add("ok");else if(k===i)b.classList.add("no")});
    $("q-fb").textContent=ok?"答對了！":i<0?"時間到！綠色的是正確答案。":"答錯了，綠色的是正確答案。";
    if(stats){stats.asked++;if(ok)stats.right++;if(q.t)stats.learned.add(q.t);if(!ok)stats.wrongs.push(q)}
    if(ok&&inBattle)sfGain(label);
    const close=()=>{$("qov").classList.remove("on");$("q-x").hidden=true;res(ok)};
    if(ok){setTimeout(close,700);return}
    /* 答錯（含超時）：顯示正確答案與解析，按【已理解】才關（2026-11-27 使用者要求） */
    addWrong(q);
    $("q-xa").textContent=right;$("q-xt").textContent=explain(q)||"（這題沒有解析）";
    $("q-x").hidden=false;
    if(FAST){setTimeout(close,50);return}
    const okb=$("q-ok");okb.onclick=()=>{okb.onclick=null;close()};
    setTimeout(()=>okb.focus({preventScroll:true}),50);okb.scrollIntoView({block:"nearest"});
  };
  $("q-o").onclick=ev=>{const b=ev.target.closest(".opt");if(b)finish(+b.dataset.i)};
  requestAnimationFrame(tick);
});

/* ---------- 玩家回合 ---------- */
const setCmd=on=>{cmdOn=on;if(!on)menuMode="main";update()};
const playerTurn=()=>new Promise(r=>{party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});resolveTurn=r;boost=0;menuMode="main";setCmd(true);const b=$("menu").querySelector(".mi:not(:disabled)");if(b)b.focus({preventScroll:true})});
/* 答錯懲罰：目標妖怪立刻反擊主角＋妖氣盾回 1 格；本回合隊友不能行動 */
const wrongPenalty=async f=>{
  skipAllies=!(abOn("wenshu-1")&&Math.random()<.5);if(!skipAllies)bubble(main,"智慧：隊友沒亂");await coach("wrong");
  if(!f||f.hp<=0)f=foes.find(x=>x.hp>0);if(!f||main.hp<=0)return;
  if(f.broken>0){bubble(f,"暈眩中，無法反擊");await sleep(700);return}
  if(hasMon("laoshu")&&Math.random()<.3){bubble(main,"遁地躲開了！");await sleep(700);return}
  if(f.sh<f.shMax&&!abOn("mile-1")){f.sh++;bubble(f,"妖氣盾 +1");update();await sleep(500)}
  banner("反擊！");cur=f.id;update();
  await swingIn(f,main);impact(f,main,true);
  hurt(main,Math.round(f.atk*takeMult()*(isMain("ss")?.7:1)*(abOn("yudi-1")?.7:1)*(abOn("sitian-1")?.75:1)*(f.boss&&sfNow==="mile"?.9:1)*rnd(.85,1.15)));
  await swingOut(f);cur=main.id;update();await sleep(300);
};
/* 絕技的範圍攻擊：打中一隻、削 1 格盾，處理破防與打倒 */
const aoeHit=async(c,x,mult)=>{
  if(x.hp<=0)return;
  const w=x.weak.find(y=>y[0]===c.e);if(w&&!w[1]){w[1]=1;bubble(x,`弱點是「${c.e}」！`)}
  let d=Math.max(1,Math.round(c.atk*mult*(w?1.5:1)*(x.broken>0?2:1)*(c.buff||1)*rnd(.9,1.1)));
  if(x.boss&&canCatch(x))d=Math.max(0,Math.min(d,x.hp-1)); /* 絕技不會直接把還沒收服的魔王打死，留給葫蘆 */
  x.hp=Math.max(0,x.hp-d);impact(c,x,true);floatNum(x,d,w?"weak":"");shake(x);
  if(x.broken===0&&x.sh>0){x.sh--;if(x.sh===0)await breakFoe(x)}
  update();await yjCall(x);
  if(x.hp<=0&&!x.dead){x.dead=true;dropDan(x);eatHeal();if(hasMon("qingshi"))setMorale(1);if(hasMon("linggan"))healPct(.05);if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}await sleep(300);elOf(x).classList.add("down");update()}
};
/* 使用丹藥（花掉這回合，不用答題） */
const usePill=async k=>{
  if(!cmdOn)return;setCmd(false);
  save.items[k]=(save.items[k]||0)-1;stats.pills++;persist();
  const v=PILLS[k];banner(v.n+"！",true);
  if(k==="xian"){const t=party.filter(p=>p.hp>0).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];const h=Math.round(t.max*(abOn("guanyin-2")?.75:.5));t.hp=Math.min(t.max,t.hp+h);floatNum(t,"+"+h,"heal");bubble(t,"仙丹入口！")}
  if(k==="qi"){energy=3;bubble(main,"能量全滿")}
  if(k==="ding"){const b=bossOf();if(b&&b.hp>0){b.dazed=true;bubble(b,"被定住了！");if(b.charging){b.charging=false;b.waited=false;banner("大招被打斷！")}if(abOn("lingji-1")&&b.broken===0&&b.sh>0){b.sh--;if(b.sh===0)await breakFoe(b)}}}
  update();await sleep(1100);resolveTurn();
};
const act=async kind=>{
  if(!cmdOn)return;setCmd(false);
  const f=foes[target];
  if(kind==="atk"){ /* 蓄力（2026-11-28）：蓄幾格就多打幾下；蓄滿 3 格改中題；能量答錯也照扣 */
    const b=boost,mid=b>=3;
    const ok=await ask(draw(mid?"m":"e"),`攻擊・${b?"蓄力 "+b+"・":""}${mid?"中題":"易題"}`);
    energy-=b;boost=0;update();
    if(ok){await strike(main,f,{hits:b+1});await xtq(f);if(abOn("nezha-2")&&f.hp>0&&Math.random()<.2){bubble(main,"三頭六臂！");await strike(main,f,{mult:.6})}}
    else{setMorale(-1);bubble(main,"打偏了…");say("答錯了！攻擊打偏、妖怪反擊，隊友這回合亂了陣腳。");await wrongPenalty(f)}
  }
  if(kind==="skill"){
    const b=boost,hard=b>=3; /* 蓄滿 3 格（×4 連擊）出難題，其餘中題 */
    const ok=await ask(draw(hard?"h":"m"),`${main.skill}・${b?"蓄力 "+b+"・":""}${hard?"難題":"中題"}`);
    energy-=b;boost=0;
    if(ok){setMorale(2);await cutIn(main);await strike(main,f,{hits:b+1,mult:1.2,chip:true});await xtq(f)}
    else{setMorale(-2);bubble(main,"招式失敗…");say("答錯了！招式失敗、妖怪反擊，隊友這回合亂了陣腳。");await strike(main,f,{mult:.5});await wrongPenalty(f)}
  }
  if(kind==="gourd"){
    const b=BOSS[stage.boss];
    showGourd();say("我叫你一聲，你敢答應嗎？",main.n,1800);await sleep(1000);
    const ok=await ask(draw("h"),`收服${b.n}・難題`);
    if(!ok){hideGourd();setMorale(-1);say("答錯了，葫蘆沒反應！妖怪反擊，隊友這回合亂了陣腳。");await wrongPenalty(f)}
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
        f.caughtNow=true;f.hp=0;f.dead=true;dropDan(f,2);eatHeal();el.classList.add("down");setMorale(2);update();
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
    const sp=SPC[main.id];energy=0;boost=0;update();
    const ok=await ask(draw("h"),`絕技「${sp.n}」・難題（用掉全部能量）`);
    if(!ok){setMorale(-1);say(`答錯了！${sp.n}沒有發動，能量也用掉了。妖怪反擊！`);await wrongPenalty(f)}
    else{
      setMorale(1);await cutIn({...main,skill:sp.n,line:sp.line});
      const alive=foes.filter(x=>x.hp>0);
      if(main.id==="wk"){ /* 分身同時攻擊所有敵人 */
        await swingIn(main,f.hp>0?f:alive[0]);
        for(const x of alive){await aoeHit(main,x,2);await sleep(160)}
        await swingOut(main);
      }
      if(main.id==="bj"){main.guard=2;main.counter=true;bubble(main,"鐵壁！");banner("全部衝著八戒來！",true)}
      if(main.id==="ss"){
        party.filter(p=>p.hp>0).forEach(p=>{const h=Math.round(p.max*.3);p.hp=Math.min(p.max,p.hp+h);floatNum(p,"+"+h,"heal")});
        alive.filter(x=>x.mini).forEach(x=>{x.dazed=true;x.dazeMsg="被鎮住了…";bubble(x,"被鎮住了！");sparks(elOf(x),"#f0c070",8,60)});
      }
      if(main.id==="bl"){
        await swingIn(main,f.hp>0?f:alive[0]);
        for(const x of alive){await aoeHit(main,x,1.4);await sleep(160)}
        await swingOut(main);
        const b=bossOf();if(b&&b.charging&&b.hp>0){b.charging=false;banner("大招被打斷！");sayOne(`${b.n}的${b.sp.name}被撞散了！`,1800)}
        setMorale(2);
      }
      update();await sleep(900);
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
    const ok=await ask(draw("h"),"全隊合擊・難題（用掉能量，士氣回到 5）");
    morale=sfNow==="taibai"||sfNow==="taiyi"?8:5;update(); /* 合擊後士氣回到 5（太白 8）；歸零會讓隊友傷害掉到 6 成，太傷（2026-11-27 自動對戰後調整） */
    await faxiang(ok?"全隊合擊！":"全隊合擊（半威力）",SF[sfNow].r==="atk"?"全隊一起重擊魔王，傷害 ×1.4":"全隊一起重擊魔王；"+SF[sfNow].ult);{const fp=playFx("ult",[elOf(bossOf())],ok?2.4:1.6);await sleep(RM?0:420);await ultHit(ok?1:.5);await fp}
    if(ok)await ultEffect();else say("答錯了，合擊只發揮一半威力……","",1800);
    update();await sleep(700);
  }
  if(kind==="rev"){
    const lq=f.lore&&f.lore.shift();const ok=await ask(lq||draw("m"),`揭露${f.s}的弱點・${lq?"典故・":""}中題`);
    const b=boost;energy-=b;boost=0;update();
    if(ok){const w=f.weak.find(x=>!x[1]);w[1]=1;setMorale(1);if(hasMon("xiniu"))setMorale(1);if(abOn("taiyin-1")){const w2=f.weak.find(x=>!x[1]);if(w2)w2[1]=1}bubble(f,`弱點是「${w[0]}」！`);if(abOn("dizang-0")&&energy<3){energy++;bubble(main,"善聆：能量 +1")}
      if(b>0){f.weak.forEach(x=>x[1]=1);sayOne(`${main.n}：蓄力揭露！${f.s}的弱點「${f.weak.map(x=>x[0]).join("、")}」全被看穿，順勢追擊 ${b} 下！`,2200,`弱點全被看穿，追擊 ${b} 下！`);update();await sleep(500);await strike(main,f,{hits:b})}
      else sayOne(`${main.n}：${f.s}的弱點「${w[0]}」被揭露了，隊友會專打它。`,2200,`揭露弱點「${w[0]}」！隊友會專打它`)}
    else{setMorale(-1);say("答錯了！弱點沒有揭露、妖怪反擊，隊友這回合亂了陣腳。");await wrongPenalty(f)}
    update();await sleep(700);
  }
  resolveTurn();
};
$("menu").addEventListener("click",ev=>{
  const d=ev.target.closest(".dot");if(d&&cmdOn){const i=+d.dataset.b;boost=boost===i?i-1:i;drawMenu();return}
  const t=ev.target.closest("[data-tac]");if(t){tactic=t.dataset.tac;menuMode="main";update();say(`戰術改為「${TAC[tactic]}」。`,main.n,1500);return}
  const pl=ev.target.closest("[data-pill]");if(pl&&!pl.disabled&&cmdOn){usePill(pl.dataset.pill);return}
  const c=ev.target.closest("[data-cmd]");if(!c||c.disabled)return;
  const k=c.dataset.cmd;
  if(k==="tac"){menuMode="tac";drawMenu();return}
  if(k==="back"){menuMode="main";drawMenu();return}
  if(k==="more"){menuMode="more";drawMenu();return}
  pulseSel="";act(k);
});

/* ---------- 電腦隊友 ---------- */
const pickFoe=(c,preferWeak)=>{
  let alive=foes.filter(f=>f.hp>0);if(!alive.length)return null;
  if(alive.some(f=>!f.boss)&&alive.some(f=>gourdReady(f)))alive=alive.filter(f=>!gourdReady(f));
  const br=alive.filter(f=>f.broken>0);if(br.length&&tactic!=="brk")return br[0];
  const wk=alive.filter(f=>f.broken===0&&f.weak.some(w=>w[1]&&w[0]===c.e));
  const pool=preferWeak&&wk.length?wk:alive;
  return pool.slice().sort((a,b)=>a.hp-b.hp)[0];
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
const betray=async c=>{
  const pool=party.filter(p=>p.hp>0&&p!==c);if(!pool.length)return false;
  const t=pool[Math.floor(Math.random()*pool.length)];
  banner("窩裡反！");say(BETRAY_LINE[c.mid]||LINES_BETRAY[Math.floor(Math.random()*LINES_BETRAY.length)],c.n,1800);
  await swingIn(c,t);impact(c,t,true);
  hurt(t,Math.round(c.atk*.8*rnd(.9,1.1)));bubble(t,"被自己人打了！");
  await swingOut(c);setMorale(-1);await sleep(400);return true;
};
const allyTurn=async c=>{
  if(c.hp<=0)return;
  c.taunt=false;
  if(c.kind==="mon"&&Math.random()<rateOf(c.mid,party.filter(p=>p.kind==="mon").length,c.mst,sfNow)){if(await betray(c))return}
  const m=moraleMult()*(tactic==="atk"?1.3:1);
  if(c.id==="bj"){
    if(Math.random()<Math.max(.05,.4-morale*.04)){bubble(c,"偷懶中…");say("八戒趁亂偷懶了一回合。士氣越高，他越認真。","",1800);await sleep(900);return}
    if(tactic==="pro"||party.some(p=>p.hp>0&&p.hp<p.max*.35)){c.taunt=true;bubble(c,"我來擋！");say("大家躲我後面！","豬八戒",1600);update();await sleep(900);return}
  }
  if(c.id==="ss"){
    const thr=tactic==="pro"?.8:.55;
    const guardMain=main!==c&&main.hp>0&&main.hp/main.max<.3; /* 捲簾護駕 */
    const low=guardMain?main:party.filter(p=>p.hp>0&&p.hp/p.max<thr).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
    if(low){const amt=Math.round(70*moraleMult()*(guardMain?1.5:1));if(guardMain)bubble(main,"捲簾護駕");low.hp=Math.min(low.max,low.hp+amt);bubble(c,"補血！");floatNum(low,"+"+amt,"heal");update();await sleep(900);return}
  }
  if(c.id==="bl"&&main.hp>0&&main!==c&&(main.buff||1)===1&&round%2===1){
    main.buff=1.3;bubble(c,"加速！");bubble(main,"攻擊提升");await sleep(900);return;
  }
  if(c.ai==="sup"&&main.hp>0&&main!==c&&(main.buff||1)===1&&round%2===0){
    main.buff=1.3;bubble(c,c.skill+"！");bubble(main,"攻擊提升");await sleep(900);return;
  }
  let f;
  if(c.ai==="brk"){f=foes.find(x=>x.hp>0&&x.ai==="shield")||foes.find(x=>x.hp>0&&x.boss&&x.broken===0&&!gourdReady(x))||pickFoe(c,false)}
  else f=pickFoe(c,tactic==="brk"||c.id==="wk"||c.ai==="atk");
  if(!f)return;
  bubble(c,c.skill,900);
  await strike(c,f,{mult:m*(c.ai==="atk"?1.1:1),ally:true,chip:c.ai==="brk"});
  if(c.ai==="dis"&&f.hp>0&&!f.dazed&&Math.random()<.35){f.dazed=true;bubble(f,c.daze||"停一回合！");f.dazeMsg=(c.daze||"").replace("！","…");await sleep(600)}
};

/* ---------- 妖怪 ---------- */
const hurt=(p,d)=>{
  if(p===main&&isMain("bj"))d=Math.round(d*.85);
  if(p.mid==="xiong")d=Math.round(d*.75);
  if(p.mid==="hu"&&!p.shed&&d>=p.hp&&p.hp>1){p.shed=true;d=p.hp-1;setTimeout(()=>{bubble(p,"金蟬脫殼！")},200)}
  if(sfNow==="yudi")d=Math.round(d*.9);
  if(sfNow==="weituo")d=Math.round(d*.92);
  if(sfNow==="sitian")d=Math.round(d*.88);
  if(p===main&&abOn("nanji-2")&&p.hp<p.max*.3)d=Math.round(d*.7);
  if(p===main&&round<=(stats.wtTo||0)&&d>=p.hp&&p.hp>1){d=p.hp-1;setTimeout(()=>bubble(p,"金剛護法！"),200)}
  if(hasMon("niumo"))d=Math.round(d*.9);
  if(p===main&&abOn("yudi-0"))d=Math.round(d*.9);
  if(round<=sfGuardTo)d=Math.round(d*sfGuardM);
  if(p===main&&abOn("yudi-2")&&!stats.ySave&&d>=p.hp&&p.hp>1){stats.ySave=1;d=p.hp-1;setTimeout(()=>bubble(p,"凌霄寶殿護住了！"),200)}
  if(p.decoy&&d>0){p.decoy=false;bubble(p,"是替身！");floatNum(p,"閃過");sparks(elOf(p),"#ffe066",10,70);update();return}
  p.hp=Math.max(0,p.hp-d);floatNum(p,d);shake(p);
  if(p.hp<=0&&p!==main&&abOn("taiyi-2")&&!stats.tyRev){stats.tyRev=1;p.hp=Math.round(p.max*.3);setTimeout(()=>{bubble(p,"慈航！站起來了");floatNum(p,"+"+p.hp,"heal")},250)}
  if(p.hp<=0&&p!==main&&!p.saved&&abOn("guanyin-1")&&Math.random()<.3){p.saved=true;p.hp=Math.round(p.max*.25);setTimeout(()=>{bubble(p,"救苦！站起來了");floatNum(p,"+"+p.hp,"heal")},250);update();return}
  if(p.hp<=0&&p===main&&!reviveUsed&&(abOn("weituo-2")||party.some(x=>x.id==="wk"&&(x.hp>0||x===main)))){lifeHair();return}
  if(p.hp<=0)bubble(p,"倒下了…");update();
};
/* 救命毫毛：悟空拔毛吹氣，主角立刻復活回一半血（每場 1 次） */
/* 二郎神「哮天犬」：主角攻擊、招式後 25% 追咬 */
const xtq=async f=>{if(abOn("erlang-1")&&f&&f.hp>0&&Math.random()<.25){bubble(main,"哮天犬！");await strike(main,f,{mult:.6})}};
const lifeHair=()=>{
  if(abOn("erlang-2")&&!stats.hair2)stats.hair2=1;else reviveUsed=true; /* 八九玄功：毫毛 2 次 */main.hp=Math.round(main.max/2);
  const wk=party.find(x=>x.id==="wk");
  banner("救命毫毛！");say(main.id==="wk"?"拔根毫毛，吹口仙氣——俺老孫又站起來了！":`拔根毫毛，吹口仙氣——${main.s}，起來！`,"孫悟空",2000);
  if(wk&&wk!==main)bubble(wk,"毫毛，變！");
  setTimeout(()=>{floatNum(main,"+"+main.hp,"heal");const el=elOf(main);if(el)sparks(el,"#ffe066",12,90)},250);
  update();
};
const counterHit=async(g,f)=>{
  if(!g.counter||g.hp<=0||f.hp<=0)return;
  let d=Math.max(1,Math.round(g.atk*1*rnd(.9,1.1)));if(f.boss&&canCatch(f))d=Math.min(d,Math.max(1,f.hp-1));
  if(f.boss&&canCatch(f)&&f.hp<=1)return;
  f.hp=Math.max(0,f.hp-d);bubble(g,"倒打一耙！");impact(g,f,false);floatNum(f,d);shake(f);update();
  if(f.hp<=0&&!f.dead){f.dead=true;dropDan(f);eatHeal();if(hasMon("qingshi"))setMorale(1);if(hasMon("linggan"))healPct(.05);if(abOn("dizang-1")&&main.hp>0){const h=Math.round(main.max*.1);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}await sleep(300);elOf(f).classList.add("down");update()}
};
const foeHit=async(f,p,mult=1)=>{
  const alive=party.filter(x=>x.hp>0);const tank=alive.find(x=>x.taunt);
  if(tank&&p!==tank&&!f.mini)p=tank;
  const gd=alive.find(x=>x.guard);if(gd){p=gd;mult*=.4}
  if(p===main&&allyOn("wk")&&(stats.wkG||0)<3&&Math.random()<.2){stats.wkG=(stats.wkG||0)+1;const wk=party.find(x=>x.id==="wk");
    await swingIn(f,p);bubble(wk,"護師心切！");floatNum(main,"架開");sparks(elOf(main),"#ffe066",8,60);await swingOut(f);return}
  if(hasMon("baigu")&&round<=2&&Math.random()<.3){await swingIn(f,p);await swingOut(f);bubble(f,"打到分身了！");floatNum(p,"打偏");say("白骨精的分身騙過了妖怪，攻擊打偏了！","",1600);return}
  if(hasMon("liuzei")&&Math.random()<.12){await swingIn(f,p);await swingOut(f);bubble(f,"打偏了！");floatNum(p,"打偏");say("六賊在旁邊擾亂，妖怪的攻擊打偏了！","",1600);return}
  await swingIn(f,p);impact(f,p,true);
  const soak=(f.soaked?(f.soaked=false,.7):1)*(hasMon("saitaisui")&&foes.some(x=>x.boss&&x.hp>0&&x.hp<x.max*.5)?.85:1);
  hurt(p,Math.round(f.atk*mult*soak*takeMult()*(p.taunt?.7:1)*(f.boss&&sfNow==="mile"?.9:1)*rnd(.85,1.15)));
  await swingOut(f);
  if(p.guard&&p.counter)await counterHit(p,f);
};
const foeTurn=async f=>{
  if(f.hp<=0)return;
  if(f.broken>0){f.broken--;bubble(f,"暈眩中…");if(f.broken===0){f.sh=f.shMax;await sleep(500);bubble(f,"妖氣盾恢復！")}update();await sleep(800);return}
  if(f.miss){f.miss=0;if(f.charging){f.charging=false;f.waited=false}update();bubble(f,f.missMsg||"被諦聽識破，打偏了！");f.missMsg="";await sleep(800);return}
  if(f.dazed){f.dazed=f.dazed>1?f.dazed-1:false;bubble(f,f.dazeMsg||"六神無主…");f.dazeMsg="";await sleep(800);return}
  f.turns=(f.turns||0)+1;
  const alive=party.filter(p=>p.hp>0);if(!alive.length)return;
  const boss=bossOf();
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
  if(f.boss&&f.charging&&hasMon("dujiao")&&!stats.zhuo){stats.zhuo=1;f.charging=false;f.waited=false;update();banner("金剛琢！");sayOne(`金剛琢套住了${f.n}的${f.sp.name}，大招落空了！`,1800,`金剛琢套住了${f.sp.name}！`);await sleep(800);return}
  if(f.boss&&f.charging){
    f.charging=false;f.waited=false;update();const hl=(abOn("nezha-1")&&!stats.hunt?(stats.hunt=1,.5):1)*(abOn("longwang-1")?.8:1)*(sfNow==="dizang"?.85:1)*(sfNow==="mile"?.9:1)*(abOn("sitian-2")&&!stats.gm?(stats.gm=1,.6):1);
    const sp=f.sp;banner(sp.name+"！");sayOne(`${f.n}：${sp.line}`,1800,sp.line);
    if(sp.kind==="all"){
      await swingIn(f,alive[0]);
      const gm=alive.some(x=>x.guard)?.4:1;
      const tl=(hasMon("tuolong")?.7:1)*hl*(f.soaked?(f.soaked=false,.7):1);for(const p of alive){impact(f,p,true);hurt(p,Math.round(sp.dmg*gm*tl*takeMult()*rnd(.85,1.15)))}
      await swingOut(f);await sleep(700);return;
    }
    if(sp.kind==="morale"){if(abOn("lingji-2"))bubble(main,"風不能侵！");else{setMorale(-2);bubble(f,"士氣 −2")}}
    await foeHit(f,alive[Math.floor(Math.random()*alive.length)],(sp.mult||1.5)*(hasMon("tuolong")?.7:1)*hl);await sleep(400);return;
  }
  await foeHit(f,alive[Math.floor(Math.random()*alive.length)]);await sleep(350);
  /* 每 3 回合前先預告：下回合放大招；這段時間打破妖氣盾或用定身符就能打斷 */
  if(f.boss&&f.hp>0&&f.turns%3===2){f.charging=true;update();banner(`下回合：${f.sp.name}！`);sayOne(`${f.n}正在蓄力！打破牠的妖氣盾，或用定身符，就能打斷大招。`,2400,`${f.n}蓄力中！破盾或定身符能打斷`);await sleep(900);await coach("charge")}
};

/* ---------- 新手教學：第一關才出現，每則只出現一次，可整個跳過 ---------- */
save.tut=save.tut||{};
const TUT={
 start:{t:"歡迎來到戰鬥！",d:"右邊是你的隊伍，你操作的是有★的主角；左邊是魔王和三隻小妖。輪到你時，畫面中間會出現指令選單。小妖各有本事：盾兵會替魔王補盾、醫妖會補血、狼兵會打斷你的蓄力。"},
 turn1:{t:"第一步：攻擊",d:"先按「攻擊」試試看：答對一題易題，就打頭上有 ▼ 的那隻妖怪。想換目標，就點那隻妖怪。",sel:'[data-cmd="atk"]'},
 turn2:{t:"第二步：招式",d:"這次試試主角的「招式」（例如如意金箍棒）。要答一題中題，答對傷害更高，還能打穿妖氣盾。",sel:'[data-cmd="skill"]'},
 boost:{t:"蓄力",d:"能量累積到 2 格了！先點選單下方的圓點「蓄力」，再選指令：招式、攻擊蓄幾格就多打幾下（招式蓄滿 3 格改出難題，攻擊蓄滿改出中題）；揭露弱點蓄力會看穿全部弱點並追擊。蓄力會用掉能量。",sel:'.boostrow'},
 wrong:{t:"答錯了也沒關係",d:"答錯會被妖怪反擊，隊友這回合也不能行動。答錯的題目已經收進「錯題本」，回地圖可以練習，答對就畫掉。"},
 brk:{t:"破防！",d:"妖氣盾歸零的妖怪會暈眩 2 回合，而且受到雙倍傷害，趁現在集中攻擊！"},
 charge:{t:"魔王在蓄力大招",d:"下回合魔王會放大招！這回合打破牠的妖氣盾、使用絕技（龍馬）或定身符，就能打斷。"},
 full:{t:"能量滿了：絕技",d:"能量 3 格全滿時，可以使用主角的「絕技」，效果很強，但會用掉全部能量，而且要答對難題。",sel:'[data-cmd="spc"]'},
 gourd:{t:"收服魔王",d:"魔王的血量不到兩成了！按「收服」拿出紫金葫蘆，答對一題難題就有機會把牠收進葫蘆，之後能帶上場當隊友。",sel:'[data-cmd="gourd"]'},
 map:{t:"打完第一關了！",d:"回到大廳後，可以看「妖怪圖鑑」、練習「錯題本」，也可以用打怪得到的妖丹去「煉丹爐」煉丹藥。"},
 /* 神佛加持教學（2026-11-27）：any＝不限第一關 */
 sfteam:{any:1,t:"神佛來助陣了！",d:"打贏卷末試煉，有神佛加入了。在下面的「神佛加持」點一位神佛，祂就會加持主角：有數值加成，戰鬥中多一個「法術」指令。不想加持就選「不加持」。"},
 sfspell:{any:1,t:"神佛的法術",d:"選單多了一個法術（就是加持神佛的招式）。要答一題中題，答對就發動；用完要等 3 回合才能再用。",sel:'[data-cmd="sf"]'},
 sfult:{any:1,t:"全隊合擊",d:"士氣滿 10、能量滿 3 格，可以發動「全隊合擊」！要答一題難題，全隊一起重擊魔王（答錯只有一半威力）。用完能量歸零、士氣回到 5。",sel:'[data-cmd="ult"]'},
 sfpu:{any:1,t:"神佛譜怎麼看",d:"加持中答對中題 +1、難題 +2 道行（打贏才算數）。道行到 10、30、60 會學會能力；學會的能力要到「靈台方寸」勾起來才有效，換神佛也能帶。能帶多少看「慧根」，每拿到一張通關之證，慧根 +2。"}};
let pulseSel="";
const coach=k=>new Promise(res=>{
  if(!TUT[k]||save.tut[k])return res();
  const any=!!TUT[k].any;
  if(any?save.tut.sfskip:(!stage||stage.id!==1||save.tut.skip))return res();
  save.tut[k]=1;persist();
  $("co-t").textContent=TUT[k].t;$("co-d").textContent=TUT[k].d;$("coach").classList.add("on");$("co-ok").focus();
  const done=()=>{$("coach").classList.remove("on");pulseSel=TUT[k].sel||"";drawMenu();res()};
  $("co-ok").onclick=done;$("co-skip").onclick=()=>{if(any)save.tut.sfskip=1;else save.tut.skip=1;persist();done()};
});
/* 輪到玩家前，依情況出教學 */
const tutorTurn=async()=>{
  if(sfNow&&round===1)await coach("sfspell");
  if(sfNow&&morale>=10&&energy>=3)await coach("sfult");
  if(!stage||stage.id!==1)return;
  if(round===1){await coach("start");await coach("turn1");return}
  if(round===2){await coach("turn2");return}
  const b=bossOf();
  if(b&&gourdReady(b)){await coach("gourd");return}
  if(energy>=3){await coach("full");return}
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
/* 2026-11-29 使用者：場上小妖全部消失後，魔王每 2 回合叫回 1 隻小妖（滿血滿盾；叫來的不掉妖丹）。試煉沒有小妖，不適用 */
const callMini=async()=>{
  if(!stage||stage.trial)return;
  const b=foes.find(f=>f.boss&&f.hp>0);
  if(!b||foes.some(f=>f.mini&&f.hp>0)){stats.noMini=0;return}
  stats.noMini=(stats.noMini||0)+1;if(stats.noMini<2)return;
  const dead=foes.filter(f=>f.mini);if(!dead.length)return;
  stats.noMini=0;const x=dead[Math.floor(Math.random()*dead.length)];
  cur=b.id;update();bubble(b,"小的們，給我上！");await sleep(700);
  Object.assign(x,{hp:x.max,sh:x.shMax,broken:0,dazed:false,dead:false,charging:false,miss:0,heals:0,turns:0,called:true});
  const el=elOf(x);el.classList.remove("down");sparks(el,"#b070ff",10,60);update();
  banner(`${b.n}叫來了${x.n}！`,true,1300);say(`場上沒有小妖了，${b.n}又叫來一隻${x.n}！`,"",1800);await sleep(1300)};
const over=()=>{if(foes.every(f=>f.hp<=0))return "win";if(main.hp<=0||party.every(p=>p.hp<=0))return "lose";return ""};
const loop=async()=>{
  for(;;){
    if(round>1)energy=Math.min(3,energy+1);
    cur=main.id;update();await tutorTurn();await playerTurn();
    let r=over();if(r)return endBattle(r);
    const skip=skipAllies;skipAllies=false;
    if(skip&&allies.some(c=>c.hp>0)){banner("隊友亂了陣腳！",true,1200);say("剛才答錯，隊友這回合無法行動。","",1600);await sleep(1300)}
    else for(const c of allies){if(c.hp<=0)continue;cur=c.id;update();await sleep(550);await allyTurn(c);r=over();if(r)return endBattle(r)}
    for(const f of foes){if(f.hp<=0)continue;cur=f.id;update();await sleep(550);await foeTurn(f);r=over();if(r)return endBattle(r)}
    if(hasMon("jiuling")&&Math.random()<.2){const x=foes.find(f=>f.mini&&f.hp>0);if(x){bubble(party.find(p=>p.mid==="jiuling"),"叼走！");await bagFoe(x,"被九頭獅子叼走了！")}}
    if(hasMon("yutu")&&main.hp>0&&main.hp<main.max){const h=Math.round(main.max*.04);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
    if(abOn("taiyin-0"))healPct(.02);
    if(hasMon("bai"))party.filter(p=>p.hp>0).forEach(p=>{const h=Math.round(p.max*.03);if(p.hp<p.max){p.hp=Math.min(p.max,p.hp+h);floatNum(p,"+"+h,"heal")}});
    if(hasMon("xiezi")){const b=foes.find(f=>f.boss&&f.hp>1);if(b){const d=Math.max(1,Math.round(b.max*.03));b.hp=Math.max(1,b.hp-d);floatNum(b,d);update()}}
    if(hasMon("honghai")){foes.filter(f=>f.hp>1).forEach(f=>{const d=Math.max(1,Math.round(f.max*.02));f.hp=Math.max(1,f.hp-d);floatNum(f,d)});update()}
    if(abOn("guanyin-0"))healPct(.02);
    if(abOn("mile-0"))setMorale(1);
    if(round<=(stats.njTo||0)&&main.hp>0&&main.hp<main.max){const h=Math.round(main.max*.06);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
    if(abOn("weituo-1")&&main.hp>0&&main.hp<main.max){const h=Math.round(main.max*.03);main.hp=Math.min(main.max,main.hp+h);floatNum(main,"+"+h,"heal")}
    if(sfNow==="longwang")healPct(.03);
    if(abOn("longwang-0"))healPct(.02);
    await callMini();
    round++;
  }
};
const startBattle=async()=>{
  bgm(stage&&stage.trial?"trial":"battle");
  party=[pickMain,...pickAllies].map((id,i)=>({...unitOf(id),hp:0,buff:1,taunt:false,pos:slots()[i]}));
  party.forEach(p=>p.hp=p.max);
  main=party[0];allies=party.slice(1);
  const b=BOSS[stage.boss];
  const nn=stage.nan[1],sm=stage.mult||1,H=bossHP(nn),A=bossAtk(nn);
  const bf={id:"f-"+stage.boss,n:b.n,s:b.s,e:b.e,img:b.img,fr:b.fr,head:b.head,boss:true,...b.foe,max:Math.round(H*sm),atk:Math.round(A*(sm>1?1.15:sm<1?.8:1)),sp:{...b.foe.sp,dmg:Math.round((b.foe.sp.dmg||0)*A)},pos:fpos()[0]};
  const dup=k=>stage.mini.filter(x=>x===k).length>1,seen={};
  if(stage.trial){bf.max=Math.round(bf.max*TRIAL.hp);bf.atk=Math.round(bf.atk*TRIAL.atk)}
  const b2=stage.boss2&&BOSS[stage.boss2];
  const bf2=b2?{id:"f-"+stage.boss2,n:b2.n,s:b2.s,e:b2.e,img:b2.img,fr:b2.fr,head:b2.head,boss:true,...b2.foe,max:Math.round(H*TRIAL.hp*sm),atk:Math.round(A*TRIAL.atk*(sm>1?1.15:1)),sp:{...b2.foe.sp,dmg:Math.round((b2.foe.sp.dmg||0)*A*TRIAL.atk)},pos:PHONE()?FPOS2_M:FPOS2_D}:null;
  if(stage.trial)bf.sp={...bf.sp,dmg:Math.round((bf.sp.dmg||0)*TRIAL.atk)};
  const ms=stage.mini.map((k,i)=>{const n=seen[k]=(seen[k]||0)+1,suf=dup(k)?"甲乙丙"[n-1]:"";const r=BAL.mini[MINI[k].ai];return {...MINI[k],max:Math.round(H*r.hp),atk:Math.round(A*r.atk),n:MINI[k].n+suf,s:MINI[k].s+suf,id:"f-"+k+i,mini:true,pos:fpos()[i+1]}});
  foes=[bf,...(bf2?[bf2]:[]),...ms].map((f,i)=>({...f,hp:f.max,sh:f.shMax,broken:0,dazed:false,turns:i===1&&bf2?1:0,heals:0,weak:f.weak.map(w=>w.slice()),lore:f.boss?shuffle((LORE[f.n]||[]).slice()):[]}));
  inBattle=true;sfNow=save.sf.eq&&sfOpen(save.sf.eq)?save.sf.eq:"";sfReady=1;sfGuardTo=0;sfGuardM=1;sfSoak=false;
  energy=1;boost=0;morale=5;tactic="brk";skipAllies=false;reviveUsed=false;round=1;target=0;cur="";stats={asked:0,right:0,learned:new Set(),wrongs:[],dan:0,pills:0};menuMode="main";cmdOn=false;
  build();update();
  if(isMain("bl"))energy=2;
  party.forEach(p=>{if(p.eye){const i=new Image();i.src=p.eye;i.decode&&i.decode().catch(()=>{})}});
  $("intro-n").textContent=bf2?`${bf.n}・${bf2.n}`:bf.n;$("intro-d").textContent=bf2?`卷末試煉　｜　招式：${bf.sp.name}、${bf2.sp.name}`:`${bf.title}　｜　招式：${bf.sp.name}`;
  /* 開場介紹放在戰場上方的空白處，台詞與小妖說明一起放進去，不用字幕（字幕會壓到角色） */
  $("intro-q").textContent=bf.line;
  $("intro-m").textContent=bf2?"兩隻魔王輪流蓄力大招；這一戰不能收服，隊友也會全力攻擊。":"小妖："+[...new Set(stage.mini)].map(k=>`${MINI[k].s}${MINI[k].tip}`).join("；");
  $("game").classList.add("introing");$("intro").classList.add("on");await sleep(4200);$("intro").classList.remove("on");$("game").classList.remove("introing");await sleep(200);
  /* 收服妖怪的被動提示 */
  const mons=party.filter(p=>p.mid&&MPASSIVE[p.mid]);
  if(mons.some(p=>p.mid==="te"))morale=Math.min(10,morale+1);
  if(allyOn("bj"))party.forEach(p=>{p.max=Math.round(p.max*1.08);p.hp=p.max});
  if(allyOn("bl"))energy=Math.min(3,energy+1);
  if(abOn("taiyi-0"))morale=Math.min(10,morale+2);
  if(abOn("taiyi-1"))foes.filter(f=>f.mini).forEach(f=>{f.dazed=true;f.dazeMsg="被獅吼震住了…"});
  if(abOn("juling-0")){const f0=foes.find(f=>f.boss);if(f0&&f0.sh>1)f0.sh--}
  if(abOn("juling-1"))main.atk=Math.round(main.atk*1.08);
  if(abOn("sitian-0"))party.forEach(p=>{p.max=Math.round(p.max*1.08);p.hp=p.max});
  if(abOn("nanji-0"))party.forEach(p=>{p.max=Math.round(p.max*1.05);p.hp=p.max});
  if(mons.some(p=>p.mid==="huli"))energy=Math.min(3,energy+1);
  if(mons.some(p=>p.mid==="baozi")){const f0=foes.find(f=>f.boss);if(f0){f0.miss=1;f0.missMsg="被霧遮住，打偏了！"}}
  if(mons.some(p=>p.mid==="baixiang")){const f0=foes.find(f=>f.boss);if(f0&&f0.sh>1)f0.sh--}
  if(mons.some(p=>p.mid==="bailu")){main.max=Math.round(main.max*1.1);main.hp=main.max}
  if(mons.some(p=>p.mid==="jiutou"))foes.filter(f=>f.mini).forEach(f=>{const d=Math.round(f.max*.15);f.hp=Math.max(1,f.hp-d);floatNum(f,d)});
  if(mons.some(p=>p.mid==="huangmei"))morale=Math.min(10,morale+2);
  if(mons.some(p=>p.mid==="baiyan")){const f0=foes.find(f=>f.boss);if(f0)f0.weak.forEach(w=>w[1]=1)}
  if(mons.some(p=>p.mid==="liuer"))foes.forEach(f=>{const w=f.weak.find(x=>!x[1]);if(w)w[1]=1});
  if(mons.some(p=>p.mid==="huangpao"))party.forEach(p=>p.atk=Math.round(p.atk*1.1));
  if(mons.some(p=>p.mid==="huangfeng"))foes.forEach(f=>{if(f.sh>0){f.sh--;bubble(f,"妖氣盾 −1")}});
  /* 主角被動發動提示 */
  const pv=PASSIVE[main.id];
  if(pv){banner("被動・"+pv.n,true,1500);
    if(main.id==="wk"){const ws=foes[0].weak;ws.forEach(x=>x[1]=1);if(ws.length){bubble(foes[0],"弱點全被看穿了！");sayOne(`${main.s}・火眼金睛：看穿${foes[0].n}怕「${ws.map(x=>x[0]).join("」「")}」！`,2200)}}
    else sayOne(`${main.s}的被動「${pv.n}」：${pv.d}`,2400,`${main.s}被動「${pv.n}」發動！`);
    update();await sleep(1300)}
  const apv=allies.filter(p=>ALLYPV[p.id]);
  if(mons.length||apv.length){sayOne([apv.length?"隊友被動："+apv.map(p=>`${p.s}「${ALLYPV[p.id].n}」`).join("、"):"",mons.length?"妖怪被動："+mons.map(p=>`${p.s}「${MPASSIVE[p.mid].n}」`).join("、"):""].filter(Boolean).join("　"),2400,"被動發動："+[...apv.map(p=>ALLYPV[p.id].n),...mons.map(p=>MPASSIVE[p.mid].n)].join("、"));update();await sleep(1200)}
  /* 神佛加持 */
  if(sfNow){const s=SF[sfNow];
    if(sfNow==="taibai"){morale=Math.min(10,morale+2);party.forEach(p=>p.atk=Math.round(p.atk*1.15))} /* 2026-11-29 平衡：1.1→1.15 */
    if(sfNow==="laojun"){morale=Math.min(10,morale+1);party.forEach(p=>p.atk=Math.round(p.atk*1.12))} /* 2026-11-27 自動對戰後加強支援型 */
    if(sfNow==="guanyin")party.forEach(p=>{p.max=Math.round(p.max*1.1);p.hp=p.max});
    if(sfNow==="lijing")main.atk=Math.round(main.atk*1.05);
    if(sfNow==="erlang")main.atk=Math.round(main.atk*1.15);
    if(sfNow==="puxian")foes.forEach(f=>{if(f.sh>1)f.sh--});
    if(sfNow==="taiyi"){morale=Math.min(10,morale+2);energy=Math.min(3,energy+1);party.forEach(p=>p.atk=Math.round(p.atk*1.05))}
    if(sfNow==="juling")main.atk=Math.round(main.atk*1.08);
    if(sfNow==="taiyin")foes.forEach(f=>{f.atk=Math.round(f.atk*.88);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*.88)}});
    if(sfNow==="nanji")party.forEach(p=>{p.max=Math.round(p.max*1.1);p.hp=p.max});
    if(sfNow==="weituo")party.forEach(p=>{p.max=Math.round(p.max*1.15);p.hp=p.max});
    if(sfNow==="nezha")main.atk=Math.round(main.atk*1.12);
    if(sfNow==="wenshu")foes.forEach(f=>{f.atk=Math.round(f.atk*.9);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*.9)}});
    /* 2026-11-29 平衡：靈吉魔王攻擊 −10%、地藏所有敵人攻擊 −8% */
    if(sfNow==="lingji")foes.filter(f=>f.boss).forEach(f=>{f.atk=Math.round(f.atk*.9);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*.9)}});
    if(sfNow==="dizang")foes.forEach(f=>{f.atk=Math.round(f.atk*.9);if(f.sp&&f.sp.dmg)f.sp={...f.sp,dmg:Math.round(f.sp.dmg*.9)}});
    update();await faxiang("神佛加持・"+s.n,s.bonus);
    const kin=party.filter(p=>p.kind==="mon"&&kinOf(p.mid,sfNow));
    if(kin.length){await sleep(1400);kin.forEach(p=>bubble(p,"不敢造次…"));sayOne(`${s.n}在場，${kin.map(p=>p.n).join("、")}乖乖聽話（反叛率只剩 5%）。`,2400,`${s.n}鎮妖：反叛率只剩 5%`)}}
  if(abOn("laojun-1"))energy=Math.min(3,energy+1);
  if(abOn("wenshu-0"))foes.filter(f=>f.mini&&f.sh>0).forEach(f=>{f.sh--;bubble(f,"獅吼：盾 −1")});
  if(abOn("maori-0")){const f0=foes.find(f=>f.boss),w=f0&&f0.weak.find(x=>!x[1]);if(w){w[1]=1;bubble(f0,`啼曉：弱點是「${w[0]}」！`)}}
  if(abOn("lijing-0")){const f0=foes.find(f=>f.boss),w=f0&&f0.weak.find(x=>!x[1]);if(w){w[1]=1;bubble(f0,`照妖：弱點是「${w[0]}」！`)}}
  update();
  loop();
};
let lastResult=null;
const endBattle=r=>{
  cur="";cmdOn=false;inBattle=false;update();
  const pct=stats.asked?Math.round(stats.right/stats.asked*100):0;
  let stars=0;
  if(r==="win"){stars=1+(stats.asked>0&&pct>=80?1:0)+(!reviveUsed?1:0);save.cleared[stage.id]=Math.max(save.cleared[stage.id]||0,stars)}
  const bondUp=[];
  if(r==="win")party.filter(p=>p.kind==="mon"&&p.hp>0).forEach(p=>{const before=mstStars(p.cy);save.bond[p.cy]=bondN(p.cy)+1;bondUp.push({n:p.n,cy:p.cy,up:mstStars(p.cy)>before})});
  const bondLost=r==="win"?party.filter(p=>p.kind==="mon"&&p.hp<=0).map(p=>p.n):[];
  sfSettle(r==="win");
  save.stat.asked+=stats.asked;save.stat.right+=stats.right;setTimeout(()=>cloudSave(),300);
  save.dan+=stats.dan;persist();
  lastResult={r,stars};bgm(r==="win"?"win":"lose");
  $("end-h").textContent=r==="win"?"戰鬥勝利":"戰鬥失敗";
  $("end-en").textContent=r==="win"?"VICTORY":"DEFEAT";
  $("end-r").innerHTML=(r==="win"?`<div><span>評價</span><b class="gold stars">${"★".repeat(stars)}${"☆".repeat(3-stars)}</b></div><div class="starnote"><span>★ 打贏　★ 正確率 80% 以上　★ 沒用到救命毫毛</span></div>`:"")+
   `<div><span>回合數</span><b>${round}</b></div><div><span>答對題數</span><b>${stats.right} / ${stats.asked}</b></div><div><span>正確率</span><b class="gold">${pct}%</b></div>`+
   (r==="lose"?`<div><span>提示</span><b style="font-size:15px">先打倒盾兵或醫妖，再揭露魔王弱點</b></div>`:"")+
   `<div><span>妖丹</span><b class="gold">+${stats.dan}（共 ${save.dan} 顆）</b></div>`+
   (sfNow&&stats.daoLost?`<div><span>神佛道行</span><b style="font-size:15px">這場沒打贏，道行沒有增加（答對累積的 ${stats.daoLost} 點不算）</b></div>`:"")+
   (sfNow&&stats.dao?`<div><span>神佛道行</span><b style="font-size:15px">${SF[sfNow].n} +${stats.dao}（${sfDao(sfNow)} / ${SF_MAX}）${stats.sfNew?`　<span class="gold">學會：${stats.sfNew.join("、")}！到神佛譜放進靈台方寸</span>`:""}</b></div>`:"")+
   (bondUp.length||bondLost.length?`<div style="display:grid;gap:4px"><span>妖怪同行</span>${bondUp.map(x=>`<b style="font-size:15px">${x.n}　同行 ${bondN(x.cy)} 場　${"★".repeat(mstStars(x.cy))}${"☆".repeat(3-mstStars(x.cy))}${x.up?'　<span class="gold">熟練度升星！</span>':bondLeft(x.cy)?`　再 ${bondLeft(x.cy)} 場升星`:""}</b>`).join("")}${bondLost.map(n=>`<b style="font-size:15px;color:#ff8f82">${n}　這場倒下了，不算同行</b>`).join("")}</div>`:"")+
   (stats.wrongs.length?`<div class="review"><span>答錯的題目（已收進錯題本）</span>${stats.wrongs.slice(0,5).map(q=>`<p><b>${esc(q.q)}</b><br>正解：<em>${esc(q.a[0])}</em>${explain(q)&&!explain(q).includes(q.a[0])?`<br><small>${esc(explain(q))}</small>`:""}</p>`).join("")}</div>`:"");
  $("end-btns").innerHTML=r==="win"?`<button class="go" id="e-next">繼　續</button>`:`<button class="go" id="e-retry">再戰一次</button><button class="go2" id="e-map">返回地圖</button>`;
  $("end").classList.add("on");
  const b1=$("e-next")||$("e-retry");b1.focus();
  if($("e-next"))$("e-next").onclick=afterWin;
  if($("e-retry"))$("e-retry").onclick=()=>{$("end").classList.remove("on");openTeam()};
  if($("e-map"))$("e-map").onclick=()=>{$("end").classList.remove("on");openMap()};
};
/* 勝利後：戰鬥中用葫蘆收服的 → 收服畫面 → 劇情 → 回地圖 */
const afterWin=async()=>{
  $("end").classList.remove("on");
  const b=BOSS[stage.boss];
  const bf=foes.find(x=>x.boss);
  if(stage.trial){await showSeal(stage.vol);if(stage.vol===8)storyMood="ending"; /* 八十一難圓滿 */const nw=Object.keys(SF).filter(k=>SF[k].vol===stage.vol).map(k=>SF[k].n);
    await story(stage.post.concat(nw.length?[["",`${nw.join("、")}來助陣了！到大廳的「神佛譜」看看，出戰前可以在編隊畫面請祂加持主角。`]]:[]));openMap();return}
  if(bf&&bf.caughtNow){save.caught[stage.boss]=true;persist();await showCatch(b)}
  else if(!save.caught[stage.boss]){await story([["","這次直接把魔王打倒了，沒有收服。下次在牠血量 20% 以下時，按「收服」答對難題就能收服。"]])}
  await story(stage.post);
  await coach("map");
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
const showCatch=b=>new Promise(res=>{
  bgm("catch");
  $("catch-v").textContent="收服";$("catch-en").textContent="CAPTURED";$("catch-img").src=b.img;$("catch-n").textContent=b.n;
  $("catch-d").innerHTML=`收進圖鑑，也可以在「編隊」帶上場當隊友。<br>${b.ally.role}<br>被動「${MPASSIVE[Object.keys(BOSS).find(k=>BOSS[k]===b)].n}」：${MPASSIVE[Object.keys(BOSS).find(k=>BOSS[k]===b)].d}`;
  $("catch").classList.add("on");$("catch-ok").focus();
  $("catch-ok").onclick=()=>{$("catch").classList.remove("on");res()};
});

/* ---------- 劇情 ---------- */
const story=lines=>new Promise(res=>{
  if(!lines||!lines.length)return res();
  bgm(storyMood||"story");storyMood="";
  let i=0;const ov=$("story");
  const show=()=>{const [who,t]=lines[i];$("st-who").textContent=who||"旁白";$("st-who").classList.toggle("nar",!who);$("st-t").textContent=t;$("st-next").textContent=i<lines.length-1?"下一句 ▸":"繼續 ▸"};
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
const trialRow=v=>{const op=trialOpen(v),st=sealOf(v);
  return `<button class="stg trial" data-trial="${v}" ${op?"":"disabled"}><span class="nan">卷末</span><b>卷末試煉</b><span class="bn">${op?"隨機 2 隻本卷魔王・打贏得通關之證":"本卷關卡全部過關後開放"}</span><span class="st">${op?(st?"★".repeat(st)+"☆".repeat(3-st):"☆☆☆"):"🔒"}</span></button>`};
/* ---------- 大廳（2026-11-30）：返回按鈕依「從哪裡打開」回大廳或地圖 ---------- */
let retHub="map";
const setRet=h=>{retHub=h;document.querySelectorAll("[data-back]").forEach(b=>b.textContent=h==="lobby"?"返回大廳":"返回地圖")};
const goBack=()=>retHub==="lobby"?openLobby():openMap();
const nextStage=()=>{
  for(let i=0;i<STAGES.length;i++){const s=STAGES[i];if(save.cleared[s.id])continue;
    if(unlocked(i))return s;const v=STAGES[i-1]&&STAGES[i-1].vol;return v&&trialOpen(v)&&!sealOf(v)?makeTrial(v):null}
  const lv=STAGES[STAGES.length-1].vol;return trialOpen(lv)&&!sealOf(lv)?makeTrial(lv):null};
const LB_AV={wk:"av-wukong",bj:"av-bajie",ss:"av-shaseng",bl:"av-bailongma"};
let lbLines=[],lbLi=0;
const openLobby=()=>{
  setRet("lobby");stage=null;bgm("lobby");$("lb-who").textContent=cloudReady()?cloud.user.displayName:"取經人";applyRoleUI();
  const n=nanDone(),nx=nextStage(),m=CH[pickMain]||CH.wk,mk=CH[pickMain]?pickMain:"wk",eq=save.sf&&save.sf.eq&&sfOpen(save.sf.eq)?save.sf.eq:"";
  const capN=Object.keys(BOSS).filter(k=>save.caught[k]).length,sfN=Object.keys(SF).filter(sfOpen).length,wn=Object.keys(save.wrong||{}).length;
  $("lb-bg").style.backgroundImage=`url(${nx?nx.bg:"art/bg-huaguo.webp"})`;
  $("lb-av").src=`art/${LB_AV[mk]}.webp`;$("lb-tab-av").src=m.img;$("lb-tab-map").src=nx?nx.bg:"art/bg-huaguo.webp";
  $("lb-nan").textContent=`第 ${n}／81 難`;$("lb-bar").style.width=(n/81*100)+"%";
  $("lb-dan").textContent=save.dan||0;$("lb-cap").textContent=`收服 ${capN}／${Object.keys(BOSS).length}`;$("lb-sf").textContent=`神佛 ${sfN}／${Object.keys(SF).length}`;
  $("lb-book-b").textContent=wn?`還有 ${wn} 題`:"目前沒有錯題";
  const bk=$("lb-book");let d=bk.querySelector(".lb-dot");if(wn){if(!d){d=document.createElement("span");d.className="lb-dot";bk.appendChild(d)}d.textContent=wn}else if(d)d.remove();
  $("lb-hero").src=m.img;$("lb-hero").alt=m.n;
  $("lb-deity").hidden=!eq;if(eq)$("lb-deity").src=`art/sf-${eq}.webp`;
  $("lb-name").innerHTML=m.n+(eq?`<em>加持：${SF[eq].n}</em>`:"");
  $("lb-go-s").textContent=n?"繼續取經":"開始取經";
  $("lb-go-p").innerHTML=nx?(nx.trial?`下一關：<em>${nx.name}</em>`:`下一關：第 ${nx.nan[0]===nx.nan[1]?nx.nan[0]:nx.nan[0]+"～"+nx.nan[1]} 難・<em>${nx.name}</em>`):"八十一難全部圓滿！到取經路重玩";
  lbLines=[nx?`下一關是${nx.name}，出發吧！`:"八十一難都走完了，了不起！",wn?`錯題本還有 ${wn} 題，有空複習一下！`:"答對越多題，打起來越輕鬆！",eq?`有${SF[eq].n}加持，安心上路！`:"打贏卷末試煉，神佛就會來加持！","點底下的「編隊」可以換主角和隊友。"];
  lbLi=0;$("lb-bub").textContent=lbLines[0];
  document.querySelectorAll(".lb-tab").forEach(t=>t.toggleAttribute("aria-current",t.dataset.go==="lobby"));
  document.querySelectorAll(".lb-tab[aria-current]").forEach(t=>t.setAttribute("aria-current","page"));
  $("lobby").classList.add("on");$("lb-go").focus({preventScroll:true});
};
const leaveLobby=()=>$("lobby").classList.remove("on");
document.querySelectorAll("[data-bgm]").forEach(b=>b.onclick=e=>{e.stopPropagation();bgmCycle()});bgmSet(bgmVol());
(()=>{const m=$("lb-motes");for(let i=0;i<22;i++){const s=document.createElement("span");s.style.left=Math.random()*100+"%";s.style.setProperty("--dx",(Math.random()*80-40)+"px");
  s.style.animationDuration=(7+Math.random()*8)+"s";s.style.animationDelay=(-Math.random()*12)+"s";const z=3+Math.random()*5;s.style.width=s.style.height=z+"px";m.appendChild(s)}})();
$("lb-hero").onclick=()=>{const h=$("lb-hero");h.classList.remove("poke");void h.offsetWidth;h.classList.add("poke");lbLi=(lbLi+1)%lbLines.length;const b=$("lb-bub");b.textContent=lbLines[lbLi];b.style.animation="none";void b.offsetWidth;b.style.animation=""};
$("lb-go").onclick=async()=>{const nx=nextStage();leaveLobby();if(!nx){openMap();return}await goStage(nx)};
$("lb-book").onclick=()=>{leaveLobby();openBook()};
$("lb-help").onclick=()=>$("help").classList.add("on");
document.querySelectorAll(".lb-tab").forEach(t=>t.onclick=async()=>{const g=t.dataset.go;if(g==="lobby")return;
  document.querySelectorAll(".lb-tab").forEach(x=>x.removeAttribute("aria-current"));t.setAttribute("aria-current","page");
  leaveLobby();
  if(g==="map")openMap();else if(g==="lab")openLab();else if(g==="sf")openSf();else if(g==="dex")openDex();
  else if(g==="team")openParty()});
$("map-lobby").onclick=()=>{$("map").classList.remove("on");openLobby()};

/* ---------- 獨立編隊畫面（2026-11-30 使用者：大廳的「編隊」不要跟關卡一樣，要單獨的介面） ----------
   上方五格（主角、隊友×3、神佛）→ 點格子選位置 → 下方名單挑人；自動記住，出戰時的編隊會預先帶入 */
let ptSlot="main",ptTab="ch";
const ptFill=()=>{const ok=id=>CH[id]||save.caught[id];pickAllies=pickAllies.filter(id=>id!==pickMain&&ok(id));
  for(const id of Object.keys(CH))if(pickAllies.length<3&&id!==pickMain&&!pickAllies.includes(id))pickAllies.push(id)};
const ptSave=()=>{save.lastMain=pickMain;save.lastAllies=pickAllies.slice();persist()};
const ptEq=()=>save.sf.eq&&sfOpen(save.sf.eq)?save.sf.eq:"";
const ptSlotHtml=(id,lab,key,crown)=>{const u=unitOf(id);return `<button class="pt-slot" data-slot="${key}" aria-pressed="${ptSlot===key}">${crown?'<span class="pt-crown">由你操作</span>':""}<span class="lab">${lab}</span><span class="pic"><img src="${u.img}" alt="" class="${u.flip?"flip":""}"></span><span class="nm">${etag(u.e)}${u.n}</span><span class="st">血 ${u.max}・攻 ${u.atk}</span></button>`};
const ptInfo=()=>{let h="";
  if(ptSlot==="sf"){const k=ptEq();
    if(!k)h=`<h3>不加持</h3><div class="sub">選一位神佛，主角會得到加成，還多一個「法術」指令。</div>`;
    else{const s=SF[k],kin=Object.keys(SF_KIN).filter(id=>SF_KIN[id][0]===k).map(id=>save.caught[id]?BOSS[id].n:"？？？");
      h=`<h3>${s.n} ${sfTag(s.r)}</h3><div class="sub">道行 ${sfDao(k)} / ${SF_MAX}</div><dl><dt>加成</dt><dd>${s.bonus}</dd><dt>法術「${s.sp[0]}」</dt><dd>${s.sp[1]}</dd><dt>全隊合擊</dt><dd>${s.ult}</dd>${kin.length?`<dt>鎮妖</dt><dd>${kin.join("、")}：一起上場時反叛率只剩 5%</dd>`:""}</dl>`}}
  else{const id=ptSlot==="main"?pickMain:pickAllies[+ptSlot],u=unitOf(id);
    if(u.kind==="pc"){const asMain=ptSlot==="main";
      h=`<h3>${etag(u.e)}${u.n}</h3><div class="sub">${u.role}</div><dl><dt>血量／攻擊</dt><dd>${u.max}／${u.atk}</dd>${asMain?`<dt>主角被動「${PASSIVE[id].n}」</dt><dd>${PASSIVE[id].d}</dd><dt>絕技「${SPC[id].n}」</dt><dd>${SPC[id].d}</dd>`:`<dt>隊友被動「${ALLYPV[id].n}」</dt><dd>${ALLYPV[id].d}</dd><dt>當主角時</dt><dd>被動「${PASSIVE[id].n}」、絕技「${SPC[id].n}」</dd>`}</dl>`}
    else{const b=BOSS[id],st=u.mst,nm=pickAllies.filter(x=>!CH[x]).length,eq=ptEq();
      h=`<h3>${etag(u.e)}${u.n}</h3><div class="sub">${u.role}</div><dl><dt>血量／攻擊</dt><dd>${u.max}／${u.atk}</dd><dt>熟練度</dt><dd>${"★".repeat(st)}${"☆".repeat(3-st)}${st<3?`（再同行 ${bondLeft(b.cy)} 場升星）`:"（已滿）"}</dd><dt>妖怪被動「${MPASSIVE[id].n}」</dt><dd>${MPASSIVE[id].d}</dd><dt>窩裡反</dt><dd>${pickAllies.includes(id)?`這隊帶了 ${nm} 隻妖怪，牠的反叛率 <b>${Math.round(rateOf(id,nm,st,eq)*100)}%</b>${kinOf(id,eq)?`（${SF[eq].n}鎮著）`:""}`:"放進隊伍後才會計算"}</dd></dl>`}}
  $("pt-info").innerHTML=h};
const ptDraw=()=>{
  const eq=ptEq();
  $("pt-slots").innerHTML=ptSlotHtml(pickMain,"主角","main",true)+pickAllies.map((id,i)=>ptSlotHtml(id,"隊友 "+(i+1),String(i))).join("")+
    `<button class="pt-slot" data-slot="sf" aria-pressed="${ptSlot==="sf"}"><span class="lab">神佛加持</span><span class="pic">${eq?`<img src="art/sf-${eq}.webp" alt="">`:'<span class="empty">＋</span>'}</span><span class="nm">${eq?SF[eq].n:"不加持"}</span><span class="st">${eq?SFR[SF[eq].r][0]:(Object.keys(SF).some(sfOpen)?"點這格選神佛":"尚未有神佛")}</span></button>`;
  const tabs=ptSlot==="main"?[["ch","師徒"]]:ptSlot==="sf"?[["sf","神佛"]]:[["ch","師徒"],["mon","收服的妖怪"]];
  if(!tabs.some(t=>t[0]===ptTab))ptTab=tabs[0][0];
  $("pt-rt").innerHTML=tabs.map(([k,n])=>`<button class="pt-rtab" data-t="${k}" aria-pressed="${ptTab===k}">${n}</button>`).join("");
  let cards="";
  if(ptTab==="sf"){const sk=Object.keys(SF).filter(sfOpen);
    cards=sk.length?`<button class="pt-card" data-sf="" aria-pressed="${!eq}"><span style="height:64px;display:grid;place-items:center;font:900 30px 'Noto Serif TC',serif;color:rgba(243,213,138,.6)">無</span><b>不加持</b><small>&nbsp;</small></button>`+sk.map(k=>`<button class="pt-card sf" data-sf="${k}" aria-pressed="${eq===k}"><img src="art/sf-${k}.webp" alt=""><b>${SF[k].n}</b><small>${SFR[SF[k].r][0]}・道行 ${sfDao(k)}</small></button>`).join(""):"<p>打贏第一卷的「卷末試煉」，太白金星就會來加持。</p>"}
  else{const ids=ptTab==="ch"?Object.keys(CH):Object.keys(BOSS).filter(k=>save.caught[k]),cur=ptSlot==="main"?pickMain:pickAllies[+ptSlot];
    cards=ids.map(id=>{const u=unitOf(id),inT=id===pickMain?"主角":pickAllies.includes(id)?"隊伍":"",dis=ptSlot!=="main"&&id===pickMain;
      return `<button class="pt-card" data-id="${id}" aria-pressed="${id===cur}" ${dis?"disabled":""}>${inT&&id!==cur?`<span class="pt-in">${inT}</span>`:""}<img src="${u.img}" alt="" class="${u.flip?"flip":""}"><b>${u.n}</b><small>${u.kind==="mon"?u.type+" "+"★".repeat(u.mst):etag(u.e).replace(/<[^>]+>/g,"")+"屬性"}</small></button>`}).join("")||"<p>還沒有收服的妖怪。在關卡裡把魔王打到兩成血以下，按「收服」就能收服。</p>"}
  $("pt-grid").innerHTML=cards;
  $("pt-grid").querySelectorAll("img").forEach(im=>im.addEventListener("error",()=>im.style.visibility="hidden",{once:true}));
  ptInfo();
  const hasWk=pickMain==="wk"||pickAllies.includes("wk"),nm=pickAllies.filter(x=>!CH[x]).length;
  $("pt-note").innerHTML=[hasWk?"帶著悟空，有一次「救命毫毛」":"<span class='warn'>沒帶悟空，就沒有救命毫毛</span>",nm?`<span class='warn'>帶了 ${nm} 隻妖怪，牠們有機會窩裡反</span>`:"全是師徒，不會窩裡反","這組陣容會用在下一次出戰"].join("　｜　")};
const openParty=()=>{bgm("menu");ptFill();ptSave();ptSlot="main";ptTab="ch";const nx=nextStage();$("pt-bg").style.backgroundImage=`url(${nx?nx.bg:"art/bg-huaguo.webp"})`;ptDraw();$("party").classList.add("on");$("pt-back").focus({preventScroll:true})};
$("pt-back").onclick=()=>{$("party").classList.remove("on");openLobby()};
$("pt-slots").onclick=ev=>{const b=ev.target.closest(".pt-slot");if(!b)return;ptSlot=b.dataset.slot;
  ptTab=ptSlot==="sf"?"sf":(ptSlot!=="main"&&!CH[pickAllies[+ptSlot]]?"mon":"ch");ptDraw()};
$("pt-rt").onclick=ev=>{const b=ev.target.closest(".pt-rtab");if(!b)return;ptTab=b.dataset.t;ptDraw()};
$("pt-grid").onclick=ev=>{const b=ev.target.closest(".pt-card");if(!b||b.disabled)return;
  if(b.dataset.sf!==undefined){save.sf.eq=b.dataset.sf;persist();ptDraw();return}
  const id=b.dataset.id;
  if(ptSlot==="main"){if(id!==pickMain){const j=pickAllies.indexOf(id);if(j>=0)pickAllies[j]=pickMain;pickMain=id;ptFill()}} /* 換主角：原主角補到他的位置 */
  else{const i=+ptSlot,j=pickAllies.indexOf(id);if(j>=0&&j!==i)[pickAllies[i],pickAllies[j]]=[pickAllies[j],pickAllies[i]];else if(j<0)pickAllies[i]=id}
  ptSave();ptDraw()};
const openMap=()=>{setRet("map");bgm("map");
  $("units").innerHTML="";$("tags").innerHTML="";$("bubs").innerHTML="";["plist","bossbar","order","menu"].forEach(id=>$(id).innerHTML="");$("menu").classList.remove("on");$("stage").style.backgroundImage=`url(${(stage||STAGES.find(s=>s.vol===mapVol)).bg})`;
  $("map-prog").textContent=`八十一難進度：${nanDone()} / 81　｜　妖丹 ${save.dan} 顆`;
  $("map-book").textContent=`錯題本（${Object.keys(save.wrong).length}）`;
  if(stage)mapVol=stage.vol;
  $("map-h").innerHTML=`第${"一二三四五六七八九"[mapVol-1]}卷　${VOLS[mapVol]}${sealOf(mapVol)?'<span class="seal" title="已取得通關之證">通關</span>':""}`;
  $("map-vols").innerHTML=Object.keys(VOLS).map(Number).map(v=>`<button class="vt" data-v="${v}" aria-pressed="${v===mapVol}" ${volOpen(v)?"":"disabled"}>第${"一二三四五六七八九"[v-1]}卷${volOpen(v)?(sealOf(v)?" ✓":""):" 🔒"}</button>`).join("");
  $("map-list").innerHTML=STAGES.map((s,i)=>{if(s.vol!==mapVol)return "";const b=BOSS[s.boss],st=save.cleared[s.id]||0,op=unlocked(i);
    return `<button class="stg" data-i="${i}" ${op?"":"disabled"}><span class="nan">第 ${s.nan[0]===s.nan[1]?s.nan[0]:s.nan[0]+"～"+s.nan[1]} 難</span><b>${s.name}</b><span class="bn">${op?b.n:"？？？"}${save.caught[s.boss]?"　<em>已收服</em>":""}</span><span class="st">${op?"★".repeat(st)+"☆".repeat(3-st):"🔒"}</span></button>`}).join("")+trialRow(mapVol);
  $("map").classList.add("on");
  const f=$("map-list").querySelector(".stg:not(:disabled)");if(f)f.focus({preventScroll:true});
};
$("map-vols").addEventListener("click",ev=>{const b=ev.target.closest(".vt");if(!b||b.disabled)return;mapVol=+b.dataset.v;stage=null;openMap()});
$("map-list").addEventListener("click",async ev=>{
  const b=ev.target.closest(".stg");if(!b||b.disabled)return;
  await bankReady;
  if(bankEmpty()){$("map").classList.remove("on");await story([["","還沒有題庫，沒辦法出題。請老師到「題庫設定」下載範本、填好題目後匯入（或把 Excel 交給製作者放進遊戲）。"]]);openBankOv();return}
  $("map").classList.remove("on");await goStage(b.dataset.trial?makeTrial(+b.dataset.trial):STAGES[+b.dataset.i]);
});
const goStage=async(st,skipPre=false)=>{
  await bankReady;
  if(bankEmpty()){await story([["","還沒有題庫，沒辦法出題。請老師到「題庫設定」下載範本、填好題目後匯入（或把 Excel 交給製作者放進遊戲）。"]]);openBankOv();return}
  stage=st;$("stage").style.backgroundImage=`url(${stage.bg})`;
  if(skipPre)stage._needPre=true;else{storyMood="story-tense";await story(stage.pre)}
  openTeam()};

/* ---------- 編隊 ---------- */
const card=(id,sel,dis="")=>{const u=unitOf(id);return `<button class="pick ${u.flip?"flip":""}" data-id="${id}" aria-pressed="${sel}" ${dis}><img src="${u.img}" alt=""><b>${u.n}</b><span>${etag(u.e)}・${u.kind==="mon"?u.type+"・"+"★".repeat(u.mst)+"<br>被動："+MPASSIVE[u.mid].n:u.role.split("；")[0]}</span></button>`};
const drawTeam=()=>{
  $("tm-main").innerHTML=Object.keys(CH).map(id=>card(id,id===pickMain)).join("");
  const pool=[...Object.keys(CH).filter(id=>id!==pickMain),...Object.keys(BOSS).filter(k=>save.caught[k])];
  $("tm-ally").innerHTML=pool.map(id=>card(id,pickAllies.includes(id),!pickAllies.includes(id)&&pickAllies.length>=3?"":"")).join("");
  const hasWk=pickMain==="wk"||pickAllies.includes("wk");
  const mons=pickAllies.filter(id=>!CH[id]),nm=mons.length;
  const mpv=mons.map(id=>`${BOSS[id].n}「${MPASSIVE[id].n}」：${MPASSIVE[id].d}`).join("；");
  const eqk=save.sf.eq&&sfOpen(save.sf.eq)?save.sf.eq:"";
  const each=mons.map(id=>{const st=mstStars(BOSS[id].cy);return `${BOSS[id].n}（${"★".repeat(st)}）<b>${Math.round(rateOf(id,nm,st,eqk)*100)}%</b>${kinOf(id,eqk)?`（${SF[eqk].n}鎮著）`:""}`}).join("、");
  const pv=PASSIVE[pickMain];
  const apvs=pickAllies.filter(id=>ALLYPV[id]).map(id=>`${CH[id].s}「<b>${ALLYPV[id].n}</b>」：${ALLYPV[id].d}`).join("；");
  $("tm-note").innerHTML=(pv?`<span class="pvline">主角被動「<b>${pv.n}</b>」：${pv.d}（只有當主角時發動）</span><br>`:"")+(apvs?`<span class="pvline">隊友被動　${apvs}</span><br>`:"")+`隊友已選 <b>${pickAllies.length} / 3</b>　${hasWk?"":"<span class='warn'>沒帶悟空，就沒有救命毫毛</span>　"}${nm?`<br><span class="betray">帶了 ${nm} 隻收服的妖怪，每次輪到牠們行動時窩裡反的機率：${each}。熟練度每多一顆星，反叛率少 5%。</span><br><span class="pvline">妖怪被動　${mpv}</span>`:Object.keys(save.caught).length?"":"收服的魔王會出現在這裡"}`;
  const se=save.sf.eq&&sfOpen(save.sf.eq)?SF[save.sf.eq]:null;
  $("tm-note").innerHTML+=se?`<br><span class="pvline">神佛加持「<b>${se.n}</b>」：${se.bonus}；法術「${se.sp[0]}」</span>`:"";
  const sk=Object.keys(SF).filter(sfOpen);
  $("tm-sf").innerHTML=sk.length?[`<button class="sfchip" data-sf="" aria-pressed="${!se}">不加持</button>`,...sk.map(k=>`<button class="sfchip" data-sf="${k}" aria-pressed="${save.sf.eq===k}"><img src="art/sf-${k}.webp" alt="">${SF[k].n}</button>`)].join(""):'<p class="sfnone">打贏第一卷的「卷末試煉」，太白金星就會來加持。</p>';
  $("tm-go").disabled=pickAllies.length!==3;
  [$("tm-main"),$("tm-ally")].forEach(g=>g.querySelectorAll("img").forEach(im=>im.addEventListener("error",()=>im.style.visibility="hidden",{once:true})));
};
const openTeam=()=>{
  const ok=id=>CH[id]||save.caught[id];
  pickAllies=pickAllies.filter(id=>id!==pickMain&&ok(id));
  for(const id of Object.keys(CH))if(pickAllies.length<3&&id!==pickMain&&!pickAllies.includes(id))pickAllies.push(id);
  $("tm-h").textContent=stage.trial?stage.name:`第 ${stage.nan[0]===stage.nan[1]?stage.nan[0]:stage.nan[0]+"～"+stage.nan[1]} 難・${stage.name}`;
  $("tm-foe").textContent=stage.trial?`對手：${BOSS[stage.boss].n}、${BOSS[stage.boss2].n}（兩隻魔王，不能收服）`:`對手：${BOSS[stage.boss].n}＋${stage.mini.map(k=>MINI[k].n).join("、")}`;
  drawTeam();$("team").classList.add("on");$("tm-go").focus({preventScroll:true});
  if(Object.keys(SF).some(sfOpen))coach("sfteam");
};
$("tm-main").addEventListener("click",ev=>{const b=ev.target.closest(".pick");if(!b)return;pickMain=b.dataset.id;pickAllies=pickAllies.filter(x=>x!==pickMain);
  for(const id of Object.keys(CH))if(pickAllies.length<3&&id!==pickMain&&!pickAllies.includes(id))pickAllies.push(id);drawTeam()});
$("tm-ally").addEventListener("click",ev=>{const b=ev.target.closest(".pick");if(!b)return;const id=b.dataset.id;
  if(pickAllies.includes(id))pickAllies=pickAllies.filter(x=>x!==id);else if(pickAllies.length<3)pickAllies.push(id);else{pickAllies.shift();pickAllies.push(id)}drawTeam()});
$("tm-sf").addEventListener("click",ev=>{const b=ev.target.closest(".sfchip");if(!b)return;save.sf.eq=b.dataset.sf;persist();drawTeam()});
$("tm-go").onclick=async()=>{if(pickAllies.length!==3)return;$("team").classList.remove("on");
  save.lastMain=pickMain;save.lastAllies=pickAllies.slice();persist(); /* 大廳顯示上次的主角 */
  if(stage&&stage._needPre){stage._needPre=false;storyMood="story-tense";await story(stage.pre)} /* 從大廳「編隊」直接進來的，出戰前補看開場劇情 */
  startBattle()};
$("tm-back").onclick=()=>{$("team").classList.remove("on");if(stage)stage._needPre=false;goBack()};

/* ---------- 神佛加持：道行、法相演出、法術、合擊 ---------- */
/* 答對時：中題 +1、難題 +2 先記在這場，打贏才寫進道行（sfSettle） */
const sfGain=(label="")=>{
  if(abOn("taibai-1")&&energy<3&&Math.random()<.15){energy++;setTimeout(()=>bubble(main,"傳旨：能量 +1"),300)}
  if(!sfNow)return;const g=/難題/.test(label)?2:/中題/.test(label)?1:0;if(g)stats.dao=(stats.dao||0)+g;
};
const sfSettle=win=>{
  if(!sfNow||!stats.dao)return;if(!win){stats.daoLost=stats.dao;stats.dao=0;return}
  const k=sfNow,b=sfDao(k),a=Math.min(SF_MAX,b+stats.dao);stats.dao=a-b;save.sf.dao[k]=a;
  SF_NODES.forEach((n,i)=>{if(b<n&&a>=n)(stats.sfNew=stats.sfNew||[]).push(SF[k].ab[i][0])});
};
/* 法相＋畫面中央的效果字卡（2026-11-28 使用者：效果說明會被角色擋住，改放中央最上層） */
const faxiang=async(t,desc="")=>{const fx=$("sfx"),cap=$("sfcap");fx.querySelector("img").src=`art/sf-${sfNow}.webp`;fx.classList.add("on");
  $("sfcap-t").textContent=t;$("sfcap-d").textContent=desc;$("sfcap-d").hidden=!desc;cap.classList.add("on");
  await sleep(desc?2300:1400);fx.classList.remove("on");cap.classList.remove("on");await sleep(250)};
/* 法術特效（2026-11-29 使用者：讓法術更好看）：art/fx-<種類>.webp 是 3x3 九格黑底連續圖，用 screen 疊加，黑色自動透明 */
const playFx=async(kind,els,scale=1.5,foot=false)=>{ /* foot：特效底部對齊角色腳底（回血、輔助、防禦） */
  if(RM)return;const st=$("stage");if(!st)return;const sr=st.getBoundingClientRect();const ds=[];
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
  if(k==="taibai"){healPct(.15);setMorale(3);energy=Math.min(3,energy+1);bubble(main,"士氣 +3、能量 +1")}
  if(k==="laojun"){healPct(.25);energy=Math.min(3,energy+2);setMorale(2);bubble(main,"能量 +2、士氣 +2")}
  if(k==="guanyin"){const rev=!stats.sfRev;stats.sfRev=1;
    party.forEach(p=>{if(p.hp<=0){if(rev){p.hp=Math.round(p.max*.3);floatNum(p,"+"+p.hp,"heal");bubble(p,"站起來了！")}}else{const h=Math.round(p.max*.3);p.hp=Math.min(p.max,p.hp+h);floatNum(p,"+"+h,"heal")}})}
  if(k==="lingji"&&b&&b.hp>0){if(b.charging){b.charging=false;b.waited=false;banner("大招被打斷！")}b.dazed=true;b.dazeMsg="被定風珠定住了…";bubble(b,"定風珠！");
    if(b.broken===0&&b.sh>0){b.sh=Math.max(0,b.sh-(abOn("lingji-1")?3:2));update();if(b.sh===0)await breakFoe(b)}}
  if(k==="wenshu"){foes.filter(x=>x.hp>0&&x.mini).forEach(x=>{x.dazed=true;x.dazeMsg="被劍光震住了…";bubble(x,"停一回合！")});
    if(b&&b.hp>0&&b.broken===0&&b.sh>0){const n=Math.min(2,b.sh);b.sh-=n;bubble(b,"妖氣盾 −"+n);update();if(b.sh===0)await breakFoe(b)}}
  if(k==="lijing"&&f.hp>0){if(f.broken===0){const n=Math.min(2,f.sh);f.sh-=n;bubble(f,`照妖寶塔：盾 −${n}`);update();if(f.sh===0)await breakFoe(f)}if(f.hp>0)await strike(main,f)}
  if(k==="nezha"&&f.hp>0)await strike(main,f,{hits:2,mult:1.4,chip:true});
  if(k==="dizang"){foes.filter(x=>x.hp>0).forEach(x=>x.weak.forEach(y=>y[1]=1));if(b&&b.hp>0){b.miss=1;bubble(b,"被諦聽聽穿了！")}healPct(.2);update()}
  if(k==="erlang"&&f.hp>0)await strike(main,f,{mult:2.5});
  if(k==="puxian"){if(f.hp>0&&f.broken===0&&f.sh>0){const n=Math.min(2,f.sh);f.sh-=n;bubble(f,`六牙白象：盾 −${n}`);update();if(f.sh===0)await breakFoe(f)}
    for(const x of foes.filter(x=>x!==f&&x.hp>0&&x.mini&&x.broken===0&&x.sh>0)){x.sh--;bubble(x,"妖氣盾 −1");if(x.sh===0)await breakFoe(x)}}
  if(k==="nanji"){healPct(.2);stats.njTo=round+2;bubble(main,"蟠桃延壽")}
  if(k==="taiyi"){healPct(.15);setMorale(3);energy=Math.min(3,energy+1);bubble(main,"士氣 +3、能量 +1")}
  if(k==="taiyin")foes.filter(x=>x.hp>0).forEach(x=>{x.miss=1;x.missMsg="被月光晃了眼，打偏了！";bubble(x,"月光好刺眼…")});
  if(k==="juling"&&f.hp>0){await strike(main,f,{mult:2.2});if(f.hp>0&&f.broken===0&&f.sh>0){const n=Math.min(2,f.sh);f.sh-=n;bubble(f,`妖氣盾 −${n}`);update();if(f.sh===0)await breakFoe(f)}}
  if(k==="sitian"){sfGuardTo=round+2;sfGuardM=.5;party.filter(p=>p.hp>0).forEach(p=>bubble(p,"四天護法"));banner("2 回合傷害 −50%",true)}
  if(k==="mile"){const ms=foes.filter(x=>x.hp>0&&x.mini).sort((a,c)=>a.hp-c.hp).slice(0,abOn("mile-2")?2:1);
    if(ms.length)for(const x of ms)await bagFoe(x);
    else if(b&&b.hp>0){if(b.charging){b.charging=false;b.waited=false;banner("大招被打斷！")}b.dazed=true;b.dazeMsg="被人種袋罩住了…";bubble(b,"停一回合！")}}
  if(k==="weituo"){sfGuardTo=round+2;sfGuardM=.75;stats.wtTo=round+2;bubble(main,"金剛護法");banner("2 回合不會被一擊打倒",true)}
  if(k==="maori"){const al=foes.filter(x=>x.hp>0);await swingIn(main,f.hp>0?f:al[0]);for(const x of al){await aoeHit(main,x,1.2);await sleep(140)}await swingOut(main)}
  if(k==="yudi"){healPct(.1);sfGuardTo=round+2;sfGuardM=.6;party.filter(p=>p.hp>0).forEach(p=>bubble(p,"天兵護駕"));banner("2 回合傷害 −40%",true)}
  if(k==="longwang"){healPct(.2);foes.filter(x=>x.hp>0).forEach(x=>{x.soaked=true;bubble(x,"被龍雨淋濕…")})}
  update();await sleep(600);
};
/* 全隊合擊：魔王最大血量 × 25% × 職能 × 隊伍加成 × 弱點（2026-11-27 使用者選的折衷算法） */
const ultDmg=t=>{const s=SF[sfNow],al=allies.filter(p=>p.hp>0).length,st=party.filter(p=>p.kind==="mon").reduce((n,p)=>n+(p.mst||1),0);
  return t.max*.25*(s.r==="atk"?1.4:1)*(1+.05*al+.03*st)*(t.weak.some(w=>w[1])?1.2:1)*(abOn("maori-2")?1.2:1)*(t.broken>0&&abOn("puxian-2")?1.15:1)*rnd(.9,1.1)};
const ultHit=async sc=>{
  let t=foes[target];if(!t||t.hp<=0||!t.boss)t=foes.find(x=>x.boss&&x.hp>0)||foes.find(x=>x.hp>0);if(!t)return;
  let d=Math.max(1,Math.round(ultDmg(t)*sc));if(canCatch(t))d=Math.max(0,Math.min(d,t.hp-1));
  const al=party.filter(p=>p.hp>0);
  await Promise.all(al.map(p=>swingIn(p,t)));
  t.hp=Math.max(0,t.hp-d);impact(main,t,true);floatNum(t,d,"weak");shake(t);sparks(elOf(t),"#ffe066",18,120);update();
  await Promise.all(al.map(p=>swingOut(p)));
  if(t.hp<=0&&!t.dead){t.dead=true;dropDan(t);eatHeal();if(t.boss&&!FAST)await sayWait(t.die,t.n);else say(t.die,t.n,1600);await sleep(600);elOf(t).classList.add("down");update()}
};
const ultEffect=async()=>{
  const k=sfNow,live=foes.filter(x=>x.hp>0),b=bossOf();
  if(k==="guanyin")healPct(.25);
  if(k==="laojun"){energy=3;bubble(main,"能量全滿")}
  if(k==="lingji"&&b&&b.hp>0){b.dazed=2;b.charging=false;b.waited=false;b.dazeMsg="被定住了…";bubble(b,"停 2 回合！")}
  if(k==="wenshu")live.forEach(x=>{x.dazed=true;x.dazeMsg="被震住了…";bubble(x,"停一回合！")});
  if(k==="lijing")for(const x of live)if(x.broken===0&&x.sh>0){x.sh=0;await breakFoe(x)}
  if(k==="yudi"||k==="weituo"||k==="sitian"){sfGuardTo=round+1;sfGuardM=.5;banner("全隊護身 1 回合",true)}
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
    return `<button class="sfcard ${op?"":"lock"}" data-k="${x.k}" ${x.later?"disabled":""} aria-pressed="${sfSel===x.k}">${save.sf.eq===x.k&&op?'<span class="sfeq">加持中</span>':""}<span class="pic">${img?`<img src="${img}" alt="">`:"？"}</span><b${x.n.length>=5?' class="ln"':""}>${x.n}</b>${sfTag(x.r)}<small>${op?"道行 "+sfDao(x.k)+" / "+SF_MAX:x.later?x.from:"第"+"一二三四五六七八九"[SF[x.k].vol-1]+"卷通關後加入"}</small></button>`}).join("");
  const k=sfSel,s=SF[k],v=sfDao(k),op=sfOpen(k);
  $("sf-img").src=`art/sf-${k}.webp`;$("sf-img").classList.toggle("lock",!op);$("sf-img").alt=s.n;
  $("sf-n").innerHTML=`${s.n}　${sfTag(s.r)}`;$("sf-from").textContent=op?(save.sf.eq===k?"加持中":"已加入，可以請來加持"):"取得："+s.from;
  $("sf-rows").innerHTML=`<div><span>加成</span>${s.bonus}</div><div><span>法術</span><b>${s.sp[0]}</b>（中題，用完等 3 回合）：${s.sp[1]}</div><div><span>合擊</span>${s.ult}</div>`+(()=>{const ks=Object.keys(SF_KIN).filter(id=>SF_KIN[id][0]===k);return ks.length?`<div><span>鎮妖</span>${ks.map(id=>save.caught[id]?BOSS[id].n:"？？？").join("、")}：一起上場時反叛率只剩 5%</div>`:""})();
  $("sf-dao").textContent=`${v} / ${SF_MAX}`;
  $("sf-bar").innerHTML=`<i style="width:${v/SF_MAX*100}%"></i>`+SF_NODES.map(n=>`<span class="node ${v>=n?"on":""}" style="left:${n/SF_MAX*100}%"><em>${n}</em></span>`).join("");
  $("sf-abil").innerHTML=s.ab.map((a,i)=>`<div class="sfab ${v>=SF_NODES[i]?"":"no"}"><span class="cost">慧根 ${i+1}</span><div><b>${a[0]}</b>：${a[1]}${v>=SF_NODES[i]?"":`<br><small>道行 ${SF_NODES[i]} 學會</small>`}</div></div>`).join("");
  $("sf-eq").disabled=!op;$("sf-eq").textContent=!op?"還沒加入":save.sf.eq===k?"解除加持":"請這位神佛加持";
  const cap=sfCap(),u=sfUsed();
  $("sf-pips").innerHTML=cap?Array.from({length:cap},(_,i)=>`<i class="${i<u?"on":""}"></i>`).join(""):"";$("sf-wxn").textContent=`${u} / ${cap}`;
  const all=Object.keys(SF).flatMap(kk=>SF[kk].ab.map((a,i)=>({kk,a,i,key:kk+"-"+i}))).filter(x=>abKnown(x.key));
  $("sf-slots").innerHTML=all.length?all.map(x=>`<button class="sfsl" data-key="${x.key}" aria-pressed="${save.sf.on.includes(x.key)}"><span class="box">${save.sf.on.includes(x.key)?"✓":""}</span><span class="cost">${x.i+1}</span><span><b>${x.a[0]}</b>：${x.a[1]}</span><span class="who">${SF[x.kk].n}</span></button>`).join(""):'<p class="note">還沒學會任何能力。請神佛加持後，在戰鬥中答對中題、難題累積道行（打贏才算；10、30、60 各學會一項）。</p>';
};
const openSf=()=>{bgm("menu");$("sf-msg").textContent="";drawSf();sfTab("pu");$("sfov").classList.add("on");$("sft-pu").focus();coach("sfpu")};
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
  /* 靈台方寸的能力 */
  const ab=Object.keys(SF).flatMap(k=>SF[k].ab.map((a,i)=>({k,a,key:k+"-"+i}))).filter(x=>abOn(x.key));
  sec.push(`<h3>靈台方寸的能力（${ab.length} 項）</h3><ul>${ab.length?ab.map(x=>buffRow(x.a[0],x.a[1]+`<small>（${SF[x.k].n}）</small>`)).join(""):buffRow("沒有","到神佛譜的「靈台方寸」勾選學會的能力。","dim")}</ul>`);
  /* 主角被動、妖怪被動 */
  const pv=PASSIVE[main.id];
  const mons=party.filter(p=>p.kind==="mon"),nm=mons.length;
  sec.push(`<h3>被動</h3><ul>${pv?buffRow(main.s+"「"+pv.n+"」",pv.d):""}${allies.filter(p=>ALLYPV[p.id]).map(p=>buffRow(p.s+"「"+ALLYPV[p.id].n+"」",ALLYPV[p.id].d+(p.hp<=0?"　<em>（已倒下，沒有效果）</em>":""),p.hp<=0?"dim":"")).join("")}${mons.map(p=>buffRow(p.n+"「"+MPASSIVE[p.mid].n+"」",MPASSIVE[p.mid].d+(p.hp<=0?"　<em>（已倒下，沒有效果）</em>":""),p.hp<=0?"dim":"")).join("")}</ul>`);
  if(nm)sec.push(`<h3>窩裡反機率</h3><ul>${mons.map(p=>buffRow(p.n,Math.round(rateOf(p.mid,nm,p.mst,sfNow)*100)+"%"+(kinOf(p.mid,sfNow)?`　<em>（${SF[sfNow].n}鎮著）</em>`:""))).join("")}</ul>`);
  /* 目前的狀態 */
  const st=[buffRow("士氣 "+morale,"隊友傷害 ×"+moraleMult().toFixed(2)+(sfNow==="lingji"||isMain("ss")?"（士氣不會低於 3）":"")),
    buffRow("戰術・"+TAC[tactic],tactic==="atk"?"隊友攻擊 ×1.3，但我方受傷 ×1.2":tactic==="pro"?"我方受傷 ×0.8":"隊友專打妖氣盾"),
    buffRow("能量 "+energy+" / 3","可以蓄力，3 格全滿能用絕技")];
  if((main.buff||1)>1)st.push(buffRow("攻擊提升","主角下一次攻擊 ×"+main.buff));
  if(round<=sfGuardTo)st.push(buffRow("神佛護身","我方受到的傷害 ×"+sfGuardM+"（到第 "+sfGuardTo+" 回合）"));
  if(party.some(p=>p.guard>0))st.push(buffRow("鐵壁招架","八戒擋下攻擊、受傷 ×0.4"));
  if(party.some(p=>p.id==="wk"))st.push(buffRow("救命毫毛",reviveUsed?"這場已經用過了":"主角倒下時救回一半血（這場還能用 1 次）",reviveUsed?"dim":""));
  st.push(buffRow("丹藥","這場還能用 "+Math.max(0,pillMax()-stats.pills)+" 顆"));
  sec.push(`<h3>目前狀態（第 ${round} 回合）</h3><ul>${st.join("")}</ul>`);
  $("buff-list").innerHTML=sec.join("");$("buffov").classList.add("on");$("buff-close").focus();
};
$("plist").addEventListener("click",ev=>{if(ev.target.closest(".buffbtn"))openBuff()});
$("buff-close").onclick=()=>$("buffov").classList.remove("on");

/* ---------- 圖鑑 ---------- */
/* 圖鑑附註神佛鎮妖（2026-11-28 使用者要求） */
const dexKin=k=>{const kin=SF_KIN[k];if(!kin)return '<p class="dxkin dim">神佛鎮妖：目前沒有神佛鎮得住牠</p>';
  const s=SF[kin[0]],op=sfOpen(kin[0]);
  return `<p class="dxkin">神佛鎮妖：<b>${s.n}</b>（${kin[1]}）——請祂加持時帶牠上場，反叛率只剩 5%${op?"":`<br><small>${s.n}要打贏第${"一二三四五六七八九"[s.vol-1]}卷的卷末試煉才會加入</small>`}</p>`};
const openDex=()=>{bgm("menu");
  $("dex-list").innerHTML=Object.entries(BOSS).map(([k,b])=>{const c=save.caught[k],s=STAGES.find(x=>x.boss===k);
    return `<div class="dx ${c?"":"no"}"><img src="${b.img}" alt=""><div><b>${c?b.n:"？？？"}</b><span class="dxs">第 ${s.nan[0]===s.nan[1]?s.nan[0]:s.nan[0]+"～"+s.nan[1]} 難・${c?etag(b.e)+"・"+b.ally.type:"尚未收服"}</span>${c?`<p>被動「<b>${MPASSIVE[k].n}</b>」：${MPASSIVE[k].d}</p>${dexKin(k)}<p class="dxm">熟練度 <span>${"★".repeat(mstStars(b.cy))}${"☆".repeat(3-mstStars(b.cy))}</span>　同行 ${bondN(b.cy)} 場${bondLeft(b.cy)?`（再 ${bondLeft(b.cy)} 場升星）`:"（已滿星）"}</p>`:"<p>在這一關把牠打到血量 20% 以下，按「收服」答對難題就能收服。</p>"}</div></div>`}).join("");
  $("dex").classList.add("on");$("dex-close").focus();
};
$("map-dex").onclick=()=>{$("map").classList.remove("on");openDex()};
/* 錯題本 */
const openBook=()=>{bgm("menu");
  const list=Object.values(save.wrong).sort((a,b)=>b.miss-a.miss);
  $("book-list").innerHTML=list.length?list.map(w=>`<div class="bk"><b>${esc(w.q)}</b><p>正解：<em>${esc(w.a[0])}</em>　<small>錯過 ${w.miss} 次</small></p>${explain(w)&&!explain(w).includes(w.a[0])?`<p class="bkx">${esc(explain(w))}</p>`:""}</div>`).join(""):"<p class='note'>目前沒有錯題，太厲害了！</p>";
  $("book-go").disabled=!list.length;$("book-n").textContent=list.length;
  $("book").classList.add("on");$("book-close").focus();
};
$("map-book").onclick=()=>{$("map").classList.remove("on");openBook()};
$("book-close").onclick=()=>{$("book").classList.remove("on");goBack()};
$("book-go").onclick=async()=>{
  $("book").classList.remove("on");stats=null;
  const list=shuffle(Object.entries(save.wrong)).slice(0,10);let fixed=0;
  for(const [k,w] of list){const ok=await ask({q:w.q,a:w.a,t:w.t,x:w.x,noBook:true},"錯題練習・答對就從錯題本畫掉");
    if(ok){delete save.wrong[k];fixed++;save.dan+=1}else{w.miss++}persist()}
  await story([["",`練習結束：畫掉 ${fixed} 題錯題，得到妖丹 ${fixed} 顆。${Object.keys(save.wrong).length?"還剩 "+Object.keys(save.wrong).length+" 題，下次再來！":"錯題本清空了！"}`]]);
  openBook();
};
/* 題庫設定（老師用） */
const showBankInfo=()=>{const b=bankInfo;
  $("bk-info").innerHTML=`目前使用：<b>${b.src}</b>${b.at?`（匯入於 ${new Date(b.at).toLocaleString("zh-TW")}）`:""}<br>易 <b>${b.e}</b> 題・中 <b>${b.m}</b> 題・難 <b>${b.h}</b> 題・典故 <b>${b.lore}</b> 題`};
const openBankOv=()=>{bgm("menu");showBankInfo();$("bk-msg").innerHTML="";$("bk-text").value="";$("bankov").classList.add("on");$("bk-close").focus()};
$("map-bank").onclick=()=>{$("map").classList.remove("on");openBankOv()};
$("bk-close").onclick=()=>{$("bankov").classList.remove("on");goBack()};
const importBank=(txt,sheets)=>{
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
  loadBank();showBankInfo();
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
$("bk-reset").onclick=()=>{if(!confirm("要還原成內建題庫嗎？匯入的題目會從這台電腦移除。"))return;try{localStorage.removeItem(BANK_KEY)}catch(e){}loadBank();showBankInfo();$("bk-msg").innerHTML='<span class="good">已還原成內建題庫。</span>'};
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
  $("lab-dan").textContent=save.dan;
  $("lab-list").innerHTML=Object.entries(PILLS).map(([k,v])=>{const n=save.items[k]||0;return `<div class="lb"><div><b>${v.n}</b>　<small>持有 ${n} / ${PILL_MAX}</small><p>${v.d}</p></div><button class="go2 lbgo" data-k="${k}" ${save.dan>=pillCost(v)&&n<PILL_MAX?"":"disabled"}>煉製（妖丹 ${pillCost(v)}）</button></div>`}).join("");
  $("lab").classList.add("on");$("lab-close").focus();
};
$("map-lab").onclick=()=>{$("map").classList.remove("on");openLab()};
$("lab-close").onclick=()=>{$("lab").classList.remove("on");goBack()};
$("lab-list").addEventListener("click",async ev=>{
  const b=ev.target.closest(".lbgo");if(!b||b.disabled)return;const k=b.dataset.k,v=PILLS[k];
  $("lab").classList.remove("on");stats=null;
  if(bankEmpty()){await story([["","還沒有題庫，沒辦法煉丹。請老師先到「題庫設定」匯入題庫。"]]);openLab();return}
  const ok=await ask(draw("e"),`煉製${v.n}・答對才能掌握火候`);
  if(ok){save.dan-=pillCost(v);save.items[k]=(save.items[k]||0)+1;persist();await story([["",`煉成一顆${v.n}！戰鬥時從「道具・戰術」使用。`]])}
  else await story([["","火候不對，丹藥沒煉成……妖丹沒有損失，再試一次吧。"]]);
  openLab();
});
$("dex-close").onclick=()=>{$("dex").classList.remove("on");goBack()};
$("map-reset").onclick=()=>{if(confirm("要清除這台電腦上的遊戲紀錄（星等、收服、熟練度）嗎？")){save.cleared={};save.caught={};save.mastery={};save.bond={};save.wrong={};save.dan=0;save.items={};save.tut={};save.sf={eq:"",dao:{},on:[]};persist();openMap()}};

/* ---------- 帳號畫面與老師專區（2026-11-30） ---------- */
const twTime=ms=>ms?new Date(ms).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}):"—";
const applyRoleUI=()=>{
  const u=cloudReady()?cloud.user:null;
  $("lb-tch").hidden=!(u&&u.role==="teacher");
  $("map-bank").hidden=!!(u&&u.role!=="teacher");   /* 學生不需要題庫設定 */
  $("map-reset").hidden=!!u;                          /* 雲端存檔時不提供「清除這台電腦的紀錄」 */
  $("lb-me").classList.toggle("lb-click",!!u);$("lb-me").title=u?"帳號：修改密碼、登出":"";
};
const applyCloud=me=>{
  cloud.user=me.user;
  Object.keys(save).forEach(k=>delete save[k]);
  if(me.save){Object.assign(save,me.save.data);cloud.version=me.save.version}else cloud.version=0;
  saveDefaults();try{localStorage.setItem(SAVE_KEY,JSON.stringify(save))}catch(e){}
  pickMain=save.lastMain||"wk";pickAllies=save.lastAllies||["bj","ss","bl"];
  if(me.bank){try{localStorage.setItem(BANK_KEY,JSON.stringify({mode:"replace",data:me.bank.data,at:me.bank.updatedAt,cloud:me.bank.className||"全部班級"}))}catch(e){}loadBank()}
  applyRoleUI();
};
const cloudInit=(async()=>{
  if(FAST)return;
  try{const me=await api("/me");cloud.on=true;if(me.user){if(me.user.mustChange)cloud.user=me.user;else applyCloud(me)}}
  catch(e){if(e.status===401)cloud.on=true}   /* 其他錯誤（沒有後端）＝離線模式 */
})();
/* 登入／改密碼：mode = login | pwforce（第一次登入必改）| pw（自己想改，可取消） */
let acctDone=null;
const openAcct=mode=>new Promise(res=>{acctDone=res;acctMode(mode)});
const acctMode=mode=>{const lg=mode==="login";
  $("ac-h").textContent=lg?"登入取經":"修改密碼";$("ac-login").hidden=!lg;$("ac-pw").hidden=lg;$("ac-cancel").hidden=mode!=="pw";
  const min=cloud.user&&cloud.user.role==="teacher"?12:8;
  $("ac-sub").textContent=lg?"帳號密碼和「題靈冒險」相同":mode==="pwforce"?`第一次登入，請設定自己的新密碼（至少 ${min} 個字）`:`新密碼至少 ${min} 個字；兩個遊戲的密碼會一起改`;
  $("ac-cur-l").hidden=mode==="pwforce";$("ac-msg").textContent="";
  ["ac-pass","ac-new","ac-new2"].forEach(i=>$(i).value="");if(mode==="pw")$("ac-cur").value="";
  $("acct").classList.add("on");setTimeout(()=>$(lg?"ac-user":mode==="pw"?"ac-cur":"ac-new").focus(),50);
};
const acctClose=ok=>{$("acct").classList.remove("on");const f=acctDone;acctDone=null;f&&f(ok)};
$("ac-login").onsubmit=async e=>{e.preventDefault();const m=$("ac-msg");m.textContent="登入中……";
  try{await api("/login",{method:"POST",body:{username:$("ac-user").value,password:$("ac-pass").value}});
    const me=await api("/me");
    if(me.user.mustChange){cloud.user=me.user;const typed=$("ac-pass").value;acctMode("pwforce");$("ac-cur").value=typed;return}  /* 同一個視窗切換成改密碼，等改好才算登入完成 */
    applyCloud(me);acctClose(true)}
  catch(err){m.textContent=err.message}};
$("ac-pw").onsubmit=async e=>{e.preventDefault();const m=$("ac-msg"),n1=$("ac-new").value,min=cloud.user&&cloud.user.role==="teacher"?12:8;
  if(n1!==$("ac-new2").value){m.textContent="兩次輸入的新密碼不一樣。";return}
  if(n1.length<min){m.textContent=`新密碼至少要 ${min} 個字。`;return}
  m.textContent="儲存中……";
  try{await api("/password",{method:"POST",body:{currentPassword:$("ac-cur").value,password:n1}});
    const me=await api("/me");const first=!cloudReady();if(first)applyCloud(me);else cloud.user=me.user;m.textContent="";acctClose(true);
    if(!first)story([["","密碼改好了！下次登入題靈和取經都用新密碼。"]])}
  catch(err){m.textContent=err.message}};
$("ac-cancel").onclick=()=>acctClose(false);
/* 大廳左上角：帳號資訊 */
$("lb-me").addEventListener("click",()=>{if(!cloudReady())return;const u=cloud.user;
  $("ap-rows").innerHTML=[["姓名",u.displayName],["班級",u.className||"（未分班）"],["帳號",u.username],["身分",u.role==="teacher"?"老師":"學生"],["進度","存在雲端，換電腦登入也接得上"]].map(([a,b])=>`<div><span>${a}</span><b>${esc(b)}</b></div>`).join("");
  $("acctp").classList.add("on")});
$("ap-close").onclick=()=>$("acctp").classList.remove("on");
$("ap-pw").onclick=async()=>{$("acctp").classList.remove("on");await openAcct("pw")};
$("ap-out").onclick=async()=>{if(!confirm("要登出嗎？進度已經存在雲端。"))return;
  await cloudSave();try{await api("/logout",{method:"POST"})}catch(e){}
  try{localStorage.removeItem(SAVE_KEY);if((JSON.parse(localStorage.getItem(BANK_KEY))||{}).cloud)localStorage.removeItem(BANK_KEY)}catch(e){}  /* 共用電腦：不留下這位學生的紀錄 */
  location.reload()};

/* 老師專區 */
let tcTab=1,tcData=null,tcClasses=null;
const tcLoad=async()=>{const cls=$("tc-cls").value;$("tc-msg").textContent="讀取中……";
  try{tcData=await api("/admin/overview?class="+encodeURIComponent(cls));$("tc-msg").textContent="";tcDraw()}catch(e){$("tc-msg").textContent=e.message}};
const tcDraw=()=>{
  ["tc-t1","tc-t2","tc-t3"].forEach((id,i)=>$(id).setAttribute("aria-pressed",String(tcTab===i+1)));
  const S=(tcData&&tcData.students)||[],cls=$("tc-cls").value;
  $("tc-info").textContent=tcData?`共 ${S.length} 人，${S.filter(s=>s.updatedAt).length} 人玩過`:"";
  let h="";
  if(tcTab===1){
    h=S.length?`<div class="tc-scroll"><table class="tc-tbl"><thead><tr><th>帳號</th><th>姓名</th><th>進度</th><th>收服</th><th>神佛</th><th>最近遊玩</th><th></th></tr></thead><tbody>${S.map(s=>`<tr><td>${esc(s.username)}</td><td>${esc(s.name)}${s.mustChange?'<small class="tc-tag">還沒改密碼</small>':""}</td><td class="tc-nw"><span class="tc-bar2"><i style="width:${s.nan/81*100}%"></i></span>${s.nan}／81 難</td><td>${s.caught}</td><td>${s.sf}</td><td class="tc-nw">${twTime(s.updatedAt)}</td><td><button class="go2 tc-rs" data-id="${esc(s.id)}" data-n="${esc(s.name)}">重設密碼</button></td></tr>`).join("")}</tbody></table></div>`:"<p>這個班級沒有學生帳號。學生帳號請在題靈的老師頁建立。</p>";
  }else if(tcTab===2){
    const rows=S.filter(s=>s.asked).sort((a,b)=>a.right/a.asked-b.right/b.asked);
    h=`<h3>每位學生（答對率低的排前面）</h3>`+(rows.length?`<div class="tc-scroll"><table class="tc-tbl"><thead><tr><th>姓名</th><th>答題數</th><th>答對</th><th>答對率</th></tr></thead><tbody>${rows.map(s=>{const p=Math.round(s.right/s.asked*100);return `<tr><td>${esc(s.name)}</td><td>${s.asked}</td><td>${s.right}</td><td class="${p<60?"tc-low":""}">${p}%</td></tr>`}).join("")}</tbody></table></div>`:"<p>還沒有學生在戰鬥中答過題。</p>")+
      `<h3>全班最常答錯的題目</h3>`+((tcData&&tcData.topWrong||[]).length?`<div class="tc-scroll"><table class="tc-tbl"><thead><tr><th>題目</th><th>正解</th><th>答錯人數</th><th>答錯次數</th></tr></thead><tbody>${tcData.topWrong.map(w=>`<tr><td class="tc-q">${esc(w.q)}</td><td>${esc(w.a)}</td><td>${w.people}</td><td>${w.n}</td></tr>`).join("")}</tbody></table></div>`:"<p>還沒有答錯紀錄。</p>");
  }else{
    const bk=(tcClasses&&tcClasses.banks)||[],own=bk.find(b=>b.class_name===cls&&cls!==""),all=bk.find(b=>b.class_name==="");
    h=`<div class="tc-bank"><p>這個班級現在用的題庫：<b>${own?`班級專屬「${esc(own.title)}」（${twTime(own.updated_at)} 上傳）`:all?`全部班級共用「${esc(all.title)}」（${twTime(all.updated_at)} 上傳）`:"還沒有上傳題庫，學生點關卡會看到提示"}</b></p>
      <p>Excel 格式和遊戲的「題庫範本」相同（地圖的「題庫（老師）」可以下載範本）。學生下次登入就會換成新題庫。</p>
      <div class="ac-btns">${cls?`<label class="go2 bkfile">上傳給「${esc(cls)}」<input type="file" id="tc-f1" accept=".xlsx"></label>`:""}
      <label class="go2 bkfile">上傳給全部班級<input type="file" id="tc-f2" accept=".xlsx"></label>
      ${own?'<button class="go2" id="tc-del">刪除這班的專屬題庫</button>':""}</div></div>`;
  }
  $("tc-body").innerHTML=h;
  $("tc-body").querySelectorAll(".tc-rs").forEach(b=>b.onclick=async()=>{if(!confirm(`要重設「${b.dataset.n}」的密碼嗎？題靈和取經會一起改。`))return;
    try{const r=await api("/admin/reset",{method:"POST",body:{userId:b.dataset.id}});$("tc-msg").innerHTML=`「${esc(b.dataset.n)}」的臨時密碼：<b class="tc-pw">${esc(r.password)}</b>　請抄給學生，第一次登入要改成自己的密碼。`;tcData=await api("/admin/overview?class="+encodeURIComponent(cls));tcDraw2()}catch(e){$("tc-msg").textContent=e.message}});
  const up=async(inp,className)=>{const f=inp.files[0];inp.value="";if(!f)return;$("tc-msg").textContent="讀取中……";
    try{const r=rowsToBank(await readXlsx(await f.arrayBuffer()));if(!r.found||!(r.data.題目||[]).length){$("tc-msg").textContent="沒有讀到題目，請用題庫範本的格式。";return}
      const err=checkBank(r.data);if(err.length){$("tc-msg").textContent="題庫有地方要修正："+err.slice(0,3).join("；");return}
      const res=await api("/admin/bank",{method:"POST",body:{className,title:f.name.replace(/\.xlsx$/i,""),data:r.data}});
      tcClasses=await api("/admin/classes");tcDraw();$("tc-msg").textContent=`上傳成功：${res.count} 題，給${className?"「"+className+"」":"全部班級"}。`}
    catch(e){$("tc-msg").textContent="上傳失敗："+e.message}};
  if($("tc-f1"))$("tc-f1").onchange=e=>up(e.target,cls);
  if($("tc-f2"))$("tc-f2").onchange=e=>up(e.target,"");
  if($("tc-del"))$("tc-del").onclick=async()=>{if(!confirm("刪除後這班會改用全部班級共用的題庫，確定嗎？"))return;await api("/admin/bank-delete",{method:"POST",body:{className:cls}});tcClasses=await api("/admin/classes");tcDraw()};
};
const tcDraw2=()=>{const m=$("tc-msg").innerHTML;tcDraw();$("tc-msg").innerHTML=m};  /* 重畫表格但保留臨時密碼訊息 */
const openTch=async()=>{leaveLobby();bgm("menu");$("tch").classList.add("on");$("tc-msg").textContent="讀取中……";$("tc-body").innerHTML="";
  try{tcClasses=await api("/admin/classes");
    $("tc-cls").innerHTML=tcClasses.classes.map(c=>`<option value="${esc(c.class_name)}">${esc(c.class_name||"（未分班）")}（${c.n} 人）</option>`).join("");
    await tcLoad()}catch(e){$("tc-msg").textContent=e.message}};
$("lb-tch").onclick=openTch;
$("tc-cls").onchange=tcLoad;
["tc-t1","tc-t2","tc-t3"].forEach((id,i)=>$(id).onclick=()=>{tcTab=i+1;tcDraw()});
$("tc-close").onclick=()=>{$("tch").classList.remove("on");openLobby()};

/* ---------- 登入（標題）畫面 ---------- */
const openTitle=()=>{
  bgm("title");
  const n=nanDone(),ts=$("titlescr");
  $("ts-go").textContent=n?"繼續取經":"開始取經";
  $("ts-note").textContent=n?`已走過 ${n} / 81 難　｜　紀錄存在這台電腦`:"紀錄會存在這台電腦，下次打開接著玩";
  ts.classList.add("on");$("ts-go").focus({preventScroll:true});
  cloudInit.then(()=>{if(!cloud.on)return;const u=cloudReady()?cloud.user:null;
    $("ts-note").textContent=u?`${u.displayName}，已走過 ${nanDone()} / 81 難　｜　進度存在雲端`:"請用「題靈冒險」的帳號登入";$("ts-go").textContent=u&&nanDone()?"繼續取經":"開始取經"});
  let gone=false;const go=async()=>{if(gone)return;gone=true;
    await cloudInit;
    if(cloud.on&&!cloudReady()){await openAcct(cloud.user&&cloud.user.mustChange?"pwforce":"login");if(!cloudReady()){gone=false;return}}
    document.removeEventListener("keydown",key);ts.classList.add("out");setTimeout(()=>{ts.classList.remove("on","out")},FAST?0:450);openLobby()};
  const key=e=>{if($("acct").classList.contains("on"))return;if(e.key==="Enter"||e.key===" "){e.preventDefault();go()}};
  $("ts-go").onclick=go;document.addEventListener("keydown",key);
};
if(FAST){$("titlescr").classList.remove("on");openMap()}else openTitle();
}
