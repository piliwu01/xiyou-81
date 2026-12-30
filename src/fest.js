/* ---------- 節慶活動（2026-12-30）：全年 15 個，各 7 天 ----------
   日期一律用台北時間。打妖怪的活動沿用今日一難的戰場（daily.js），元宵燈謎沿用答題畫面。
   每天第一次完成送 1 支取經籤，用 gcTicket 的日期代號記錄，換裝置也不會重複給；參加過哪些節慶記在 save.feat["f-代號"]。
   網址加 ?fest=代號（例如 ?fest=nian）可以提前試玩，不給獎勵、不算成就。 */
/* 農曆節日的國曆日期：正月初一、端午、七夕、中元、中秋、重陽。用完要補；沒有的年份只剩國曆活動 */
const FEST_LUNAR={2027:["02-06","06-09","08-08","08-16","09-15","10-08"],2028:["01-26","05-28","08-26","09-03","10-03","10-26"],
 2029:["02-13","06-16","08-16","08-24","09-22","10-16"],2030:["02-03","06-05","08-05","08-13","09-12","10-05"]};
const fDay=(y,md,add=0)=>md?Date.parse(y+"-"+md)+add*864e5:NaN,fLunar=(i,add)=>y=>fDay(y,FEST_LUNAR[y]?.[i],add);
const fMother=y=>{const w=new Date(Date.UTC(y,4,1)).getUTCDay();return Date.UTC(y,4,1+(7-w)%7+7-6)}; /* 5 月第二個星期日，往前算 7 天 */
/* at：哪一天開始（7 天）；who、e：妖怪與屬性；t、d、hp、dmg：規則（s.n 第幾題、s.run 連對、s.hit 累計答對、s.brk 下次加倍）；note：答對後的字幕；win：打贏標題；tip：沒打贏的提示 */
const FEST={
 newyear:{n:"跨年倒數",when:"跨年與元旦",at:y=>fDay(y,"12-29"),who:"倒數鐘王",e:"金",bg:"newyear",feat:"bell",intro:"倒數鐘王不讓舊的一年過完",say:"有我在，明年別想來！",t:"倒數計時",d:"每過 1 題，傷害 +8；答錯也照樣倒數。",hp:130,dmg:(b,s)=>b+8*s.n,note:s=>`倒數 ${DY_TURNS-s.n}！下一擊更重。`,win:"新年鐘聲響了",tip:"越後面的題目傷害越高，最後幾題要把握"},
 nian:{n:"年獸來了",when:"春節",at:fLunar(0,-1),who:"年獸",e:"火",bg:"yuanxiao",feat:"nian",intro:"除夕到初六，年獸下山搗亂",say:"吼——！過年了，該我飽餐一頓！",t:"怕響怕光",d:"累計答對 2 題就點燃爆竹，之後傷害加倍。",hp:110,dmg:(b,s)=>b*(s.hit>=2?2:1),note:s=>s.hit===2?"爆竹點著了！年獸嚇壞了，傷害加倍！":"",win:"年獸嚇跑了",tip:"先答對 2 題點燃爆竹，後面傷害就加倍"},
 lamp:{n:"元宵猜燈謎",when:"元宵節",at:fLunar(0,11),bg:"yuanxiao",cta:"猜燈謎",intro:"每天 3 道燈謎：字謎、歇後語、猜物品"},
 arbor:{n:"植樹護林",when:"植樹節",at:y=>fDay(y,"03-09"),who:"蛀木天牛王",e:"木",bg:"liangjie",intro:"天牛王要把新種的樹苗啃光",say:"好嫩的樹苗，全是我的點心！",t:"連種成林",d:"連續答對時，第 2 題起傷害 +15；答錯就重新算。",hp:110,dmg:(b,s)=>b+(s.run?15:0),note:s=>s.run>1?`連種 ${s.run} 棵！樹苗擋住了天牛王。`:"",win:"樹苗保住了",tip:"連續答對，傷害才會提高"},
 qingming:{n:"清明時節",when:"清明節",at:y=>fDay(y,"04-02"),who:"紛紛雨妖",e:"水",bg:"heishui",intro:"雨妖下個不停，路上行人回不了家",say:"清明時節——雨，再下大一點！",t:"時雨時晴",d:"第 1、3、5 題放晴，傷害 +15。",hp:110,dmg:(b,s)=>b+(s.n%2?0:15),note:s=>s.n%2?"又下雨了，這一題傷害普通。":"放晴了！這一題傷害 +15。",win:"雨過天晴",tip:"放晴的那幾題要答對"},
 mother:{n:"母親節大掃除",when:"母親節",at:fMother,who:"懶蟲大王",e:"土",bg:"jisai",intro:"懶蟲大王什麼家事都不肯做",say:"碗放著，明天再洗嘛……",t:"再給一次機會",d:"每題第一次答錯不算，可以再選一次。",hp:100,retry:true,dmg:b=>b,win:"家裡煥然一新",tip:"每題第一次答錯可以重選，別急著亂猜"},
 duanwu:{n:"端午驅五毒",when:"端午節",at:fLunar(1,-3),who:"五毒蟾王",e:"木",bg:"panshi",intro:"端午掛艾草，把五毒趕出門",say:"五毒齊聚，看你們往哪裡躲！",t:"艾草驅毒",d:"累計答對 3 題就掛好艾草，之後傷害加倍。",hp:100,dmg:(b,s)=>b*(s.hit>=3?2:1),note:s=>s.hit===3?"艾草掛好了！五毒散去，傷害加倍！":"",win:"五毒退散",tip:"累計答對 3 題，艾草就會生效"},
 dashu:{n:"大暑消夏",when:"大暑",at:y=>fDay(y,"07-19"),who:"大暑火鴉王",e:"火",bg:"huoyan",intro:"一年最熱的時候，火鴉王還在搧火",say:"再熱一點！再熱一點！",t:"以熱制熱",d:"全力一擊傷害 +10。",hp:100,dmg:(b,s,k)=>b+(k==="h"?10:0),win:"涼風吹來了",tip:"全力一擊的難題，傷害特別高"},
 qixi:{n:"七夕鵲橋",when:"七夕",at:fLunar(2,-3),who:"銀河蛟王",e:"水",bg:"wuji",intro:"銀河蛟王擋住牛郎織女的路",say:"銀河是我的，誰也別想過！",t:"喜鵲搭橋",d:"累計答對第 2、4 題時鵲橋搭好，那一擊傷害加倍。",hp:110,dmg:(b,s)=>b*(s.hit%2?2:1),note:s=>s.hit%2?"喜鵲飛來了！下一次答對傷害加倍。":"鵲橋搭好一段了！",win:"鵲橋搭好了",tip:"每答對兩題，就有一次加倍的傷害"},
 zhongyuan:{n:"中元普渡",when:"中元節",at:fLunar(3,-3),who:"貪吃鬼王",e:"土",bg:"chechi",intro:"貪吃鬼王想獨吞大家的供品",say:"供品全是我的，一口也不分！",t:"分享供品",d:"答對傷害 +10；答錯牠回 5 血。",hp:110,heal:5,dmg:b=>b+10,win:"供品大家分享",tip:"答錯牠會回血，看清楚再作答"},
 moon:{n:"中秋救月",when:"中秋節",at:fLunar(4,-3),who:"食月天狗",e:"金",bg:"yuanxiao",intro:"天狗咬了月亮一口，中秋不能沒有月亮",say:"月亮好香！讓我再咬一口！",t:"月有圓缺",d:"前 2 題月亮缺了，傷害減半；第 3 題起月圓，傷害 ×1.5。",hp:80,dmg:(b,s)=>Math.round(b*(s.n<2?.5:1.5)),note:s=>s.n===2?"月亮圓了！接下來傷害 ×1.5。":"",win:"月亮圓了",tip:"第 3 題起傷害最高，要把握"},
 chongyang:{n:"重陽登高",when:"重陽節",at:fLunar(5,-3),who:"霧嶺猿王",e:"土",bg:"yinwu",intro:"猿王守著山路，不讓大家登高賞菊",say:"想上山？先過我這一關！",t:"步步登高",d:"每多連對 1 題，傷害再 +8。",hp:100,dmg:(b,s)=>b+8*s.run,note:s=>s.run>1?`連對 ${s.run} 題，越登越高！`:"",win:"登上山頂了",tip:"連續答對，傷害會一路往上加"},
 halloween:{n:"萬聖夜",when:"萬聖節",at:y=>fDay(y,"10-28"),who:"南瓜大王",e:"木",bg:"wudi",intro:"南瓜大王收走糖果，還要搗蛋",say:"不給糖，就搗蛋！",t:"最後的糖果",d:"最後 2 題傷害加倍。",hp:110,dmg:(b,s)=>b*(s.n>=3?2:1),note:s=>s.n===3?"剩下最後 2 題，傷害加倍！":"",win:"糖果搶回來了",tip:"最後 2 題傷害加倍，留到最後都有機會"},
 lidong:{n:"立冬進補",when:"立冬",at:y=>fDay(y,"11-04"),who:"寒甲龜將",e:"水",bg:"zhujie",intro:"寒甲龜將擋在門口，不讓大家喝補湯",say:"我這身冰甲，看你怎麼敲！",t:"敲碎冰甲",d:"全力一擊答對後，下次傷害 ×1.5。",hp:100,crack:true,dmg:(b,s)=>Math.round(b*(s.brk?1.5:1)),win:"補湯上桌了",tip:"先用全力一擊敲碎冰甲，下一擊更重"},
 xmas:{n:"聖誕雪夜",when:"聖誕節",at:y=>fDay(y,"12-19"),who:"雪鹿大王",e:"水",bg:"xmas",feat:"gift",intro:"雪鹿大王偷走了大家的禮物",say:"這些禮物，全歸本大王了！",t:"追回禮物",d:"每答對 1 題搶回 1 份禮物，之後傷害再 +10。",hp:110,dmg:(b,s)=>b+10*s.hit,note:s=>`搶回第 ${s.hit} 份禮物！傷害再 +10。`,win:"禮物追回來了",tip:"每答對一題搶回一份禮物，後面的傷害會越來越高"}};
const festMd=ms=>{const d=new Date(ms);return `${d.getUTCMonth()+1} 月 ${d.getUTCDate()} 日`};
/* 今天的活動。兩個活動重疊時，先開始的先辦完 */
const festAt=(t=Date.now())=>{const day=gcDay(t),now=Date.parse(day),y0=+day.slice(0,4);let hit=null;
  for(const k in FEST)for(const y of [y0-1,y0]){const z=FEST[k].at(y),i=Math.round((now-z)/864e5);if(i>=0&&i<7&&(!hit||i>hit.i))hit={k,i,day,end:festMd(z+6*864e5)}}
  return hit};
/* 某個活動下一次（或正在進行）的日期，給成就冊看 */
const festNext=(k,t=Date.now())=>{const now=Date.parse(gcDay(t)),y0=+gcDay(t).slice(0,4);
  for(let y=y0-1;y<y0+3;y++){const z=FEST[k].at(y);if(z+6*864e5>=now)return `${new Date(z).getUTCFullYear()} 年 ${festMd(z)}～${festMd(z+6*864e5)}`}return "日期待公布"};
const festNow=()=>{const p=new URLSearchParams(location.search).get("fest");return Object.hasOwn(FEST,p||"")?{k:p,i:0,day:gcDay(),test:true,end:"試玩模式"}:festAt()};
const festDone=f=>!f.test&&!!save.gacha.tl["fest-"+f.day];
const FEST_ALL=8; /* 參加幾種節慶，揭曉「四時有節」 */
/* 每天第一次完成的獎勵 */
const festPay=(f,feat)=>{if(f.test)return "試玩模式，沒有獎勵";
  const tix=gcTicket("fest-"+f.day),got=[];if(!save.feat["f-"+f.k])save.feat["f-"+f.k]=Date.now();
  if(feat)got.push(featGive(feat));if(Object.keys(FEST).filter(k=>save.feat["f-"+k]).length>=FEST_ALL)got.push(featGive("year"));
  persist();if(cloudReady())cloudSave();
  return [tix?"取經籤 +1":"今天的獎勵已經領過了",...got.filter(Boolean).map(a=>`隱藏成就「${a.n}」揭曉，取經籤 +1`)].join("；")};

/* [類別, 謎面, 謎底, 誘答三個, 解釋] */
const LAMPS=[
 ["猜一字","千里相逢","重",["量","里","種"],"「千」和「里」上下相疊，就是「重」。"],
 ["猜一成語","1、2、5、6、7、8、9","丟三落四",["七上八下","三心二意","五顏六色"],"數字裡少了 3 和 4，所以是「丟三落四」。"],
 ["猜一種食物","麻屋子，紅帳子，裡面住個白胖子","花生",["紅豆","核桃","栗子"],"麻屋子是殼，紅帳子是薄膜，白胖子是花生仁。"],
 ["猜一字","一口咬掉牛尾巴","告",["古","吉","舌"],"「牛」去掉下面的尾巴，再加「口」，就是「告」。"],
 ["猜歇後語下半句","豬八戒照鏡子","裡外不是人",["越看越高興","好事成雙","大吃一驚"],"鏡裡鏡外都是豬的模樣，比喻兩邊都不討好。"],
 ["猜一字","人在草木中","茶",["苗","荼","菜"],"上面是草，下面是木，中間有人，就是「茶」。"],
 ["猜一自然現象","千條線，萬條線，掉到水裡看不見","雨",["風","雪","雷"],"雨絲像線，落進水裡就分不出來了。"],
 ["猜一字","十月十日","朝",["明","期","早"],"把「十、日、十」和「月」合起來，就是「朝」。"],
 ["猜歇後語下半句","外甥打燈籠","照舅（舊）",["前途光明","越走越亮","一路平安"],"外甥替舅舅照路，「照舅」和「照舊」諧音。"],
 ["猜一字","門裡有個人","閃",["問","間","閉"],"「門」裡加「人」，就是「閃」。"],
 ["猜一成語","0000","四大皆空",["一無所有","十全十美","五體投地"],"四個 0 又大又空，就是「四大皆空」。"],
 ["猜一字","牛過獨木橋","生",["半","牢","午"],"「牛」下面加一橫當作橋，就是「生」。"],
 ["猜一樣物品","遠看山有色，近聽水無聲，春去花還在，人來鳥不驚","畫",["鏡子","窗戶","扇子"],"山水花鳥都不會動、沒有聲音，因為是一幅畫。"],
 ["猜一字","王先生和白小姐，一起坐在石頭上","碧",["皇","泉","玻"],"「王」「白」在上，「石」在下，就是「碧」。"],
 ["猜歇後語下半句","泥菩薩過江","自身難保",["一帆風順","步步高升","水到渠成"],"泥做的菩薩碰到水會化掉，連自己都保不住。"],
 ["猜一字","十五天","胖",["朋","肚","肥"],"十五天是半個月，「月」加「半」就是「胖」。"],
 ["猜一字","一百減一","白",["百","九","日"],"「百」去掉上面的一橫，就是「白」。"],
 ["猜歇後語下半句","孔夫子搬家","淨是書（輸）",["人山人海","空手而回","滿載而歸"],"孔子家裡都是書，「淨是書」和「淨是輸」諧音。"],
 ["猜一字","三個太陽","晶",["品","星","昌"],"三個「日」疊在一起，就是「晶」。"],
 ["猜一字","有水能養魚，有土能種花，有人不是你和我，有馬能走遍天下","也",["也許的「許」","每","可"],"加水是「池」，加土是「地」，加人是「他」，加馬是「馳」。"],
 ["猜歇後語下半句","十五個吊桶打水","七上八下",["十全十美","一乾二淨","四平八穩"],"七個上來、八個下去，形容心裡忐忑不安。"],
 ["猜一字","二人力大衝破天","夫",["太","失","從"],"「二」「人」合起來是「天」，往上衝出頭就是「夫」。"],
 ["猜一字","畫時圓，寫時方；冬天短，夏天長","日",["月","口","回"],"太陽畫成圓形，寫成方正的「日」；冬天白晝短，夏天白晝長。"],
 ["猜一字","有一個人，他姓王，口袋裡裝著兩塊糖","金",["全","玉","主"],"「人」下面是「王」，再加兩點當作糖，就是「金」。"]];
/* 7 天 21 題不重複，每年起點不同 */
const lampPick=f=>[0,1,2].map(j=>LAMPS[(f.i*3+j+ +f.day.slice(0,4))*7%LAMPS.length]);
let lampS={day:"",ok:[],miss:0};
/* 在 DY_IDS 之後才加，今日一難不會輪到節慶妖怪 */
const FEST_FOE={};
for(const [k,f] of Object.entries(FEST))if(f.who){FEST_FOE[k]={n:f.who,e:f.e};
  DY_FOES[k]={fest:true,t:f.t,d:f.d,bg:f.bg,hp:f.hp,heal:f.heal,retry:f.retry,crack:f.crack,note:f.note,line:f.say,dmg:(b,s)=>f.dmg(DY_BASE[b],{hit:0,...s},b)}}

const festUI=(()=>{
 const {show,btn}=journeyUI;
 const open=(msg="")=>{const f=festNow();if(!f)return journeyUI.home();
  const x=FEST[f.k],who=x.who;
  if(who)return show(x.n,`<p role="status">${msg||(f.test?"試玩模式：不給獎勵，也不算成就。":"活動到 "+f.end+"。"+(festDone(f)?"今天的取經籤領過了，還可以再打。":"每天第一次打跑"+who+"，送 1 支取經籤。"))}</p>
   <div class="fs-nian"><img src="art/px-${f.k}.webp" alt="${who}"></div><h2>${who}・${x.t}</h2><p>最多答 5 題。${x.d}<br>血量 ${x.hp}，易題傷害 ${DY_BASE.e}、難題傷害 ${DY_BASE.h}，答錯沒有傷害。</p>
   <footer>${btn("fs-go",festDone(f)?"再打一次":"出戰",false,"gold")}</footer>`,x.bg);
  if(lampS.day!==f.day)lampS={day:f.day,ok:[],miss:0};
  const all=lampS.ok.length===3;
  show(FEST.lamp.n,`<p role="status">${msg||(f.test?"試玩模式：不給獎勵，也不算成就。":"活動到 "+f.end+"。"+(festDone(f)?"今天的取經籤領過了，明天換新燈謎。":"3 道都猜中，送 1 支取經籤；猜錯可以再猜。"))}</p>
   <div class="fs-lamps">${lampPick(f).map((l,j)=>{const ok=lampS.ok.includes(j);return btn("fs-lamp:"+j,`<small>${l[0]}</small><b>${l[1]}</b><p>${ok?"謎底："+l[2]:"點燈籠作答"}</p>`,ok,ok?"done":"")}).join("")}</div>
   ${all?"<p>今天的燈謎都猜中了！</p>":""}`,"yuanxiao")};
 const lamp=async j=>{const f=festNow();if(!f||f.k!=="lamp")return open();
  if(lampS.day!==f.day||lampS.ok.includes(j))return open();
  const l=lampPick(f)[j],owner=cloud.generation;$("jr").hidden=true;stats=null;
  const ok=await ask({q:l[1],a:[l[2],...l[3]],x:l[4],noBook:true},"燈謎・"+l[0]);
  if(owner!==cloud.generation)return;
  if(ok)lampS.ok.push(j);else lampS.miss++;
  open(!ok?"沒猜中，再想想看！":lampS.ok.length<3?"猜中了！還有 "+(3-lampS.ok.length)+" 道。":"3 道都猜中了！"+festPay(f,lampS.miss?"":"lamp"))};
 return {open,
  click(act,k){if(act==="fs-lamp")return lamp(+k);
   const f=festNow();if(!f||!FEST[f.k].who)return open();
   $("jr").hidden=true;leaveLobby();$("map").classList.remove("on");stage=null;dyStart(f)},
  over(f,win){const x=FEST[f.k];return win?festPay(f,x.feat):"再試一次！"+x.tip},
  dot(){const f=festNow();return !!f&&!f.test&&!festDone(f)},
  card(card){const f=festNow();if(!f)return "";const x=FEST[f.k];
   return card("fest",x.bg,x.who?`<img src="art/px-${f.k}.webp" alt="">`:"",x.n,x.when+"活動，到 "+f.end+"<br>"+x.intro,festDone(f)?"今天已完成":x.cta||"出戰")}}})();
