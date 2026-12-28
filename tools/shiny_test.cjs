// 異色魔王測試：node tools/shiny_test.cjs
// 2026-12-07 使用者看預覽後「套用這三隻」：大白牛牛魔王、青焰紅孩兒、月白白骨精。
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8'),css=fs.readFileSync('src/extra.css','utf8');
const grab=(src,name)=>{const i=src.indexOf('const '+name+'=');assert.ok(i>=0,name+' 找不到');const m=/;\r?\n/g;m.lastIndex=i;const r=m.exec(src);return src.slice(i,r.index+1)};
const swSrc=(()=>{const i=g.indexOf('const shinyWater=');return g.slice(i,g.indexOf('return .3};',i)+11)})();
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
const SH=new Function(grab(g,'SHINY')+';return SHINY')();
ok('異色魔王：每隻資料齊全、圖檔存在、台詞一行放得下、都是遊戲裡的魔王',()=>{
  assert.ok(Object.keys(SH).length>=11);for(const k of Object.keys(SH))assert.match(g,new RegExp('\n '+k+':\{n:"'));for(const v of Object.values(SH))assert.ok(v.t.length<=6&&v.m.length<=12,v.t+v.m);
  for(const [k,v] of Object.entries(SH)){for(const f of ['v','k','d','line'])assert.ok(v[f],k+f);assert.ok(fs.existsSync(`public/art/shiny-${k}.webp`),k+' 圖');assert.ok(v.line.length<=20,v.line)}});
ok('已通關的一般關卡有 20% 機率，首通前、試煉及鎮妖塔不會出現',()=>{
  const assignment=g.match(/^\s*shinyNow=(.*);$/m)[1];
  const pick=new Function('stage','save','SHINY','window','Math',grab(g,'SHINY_P')+';return '+assignment);
  const stage={id:8,boss:'niumo'},save={cleared:{8:1}};
  const roll=(value,current=stage,state=save)=>pick(current,state,SH,{}, {random:()=>value});
  assert.equal(roll(.19999),'niumo');
  assert.equal(roll(.2),'');
  assert.equal(roll(0,stage,{cleared:{}}),'');
  assert.equal(roll(0,{...stage,trial:true}),'');
  assert.equal(roll(0,{...stage,tower:true}),'');
  assert.equal(Array.from({length:1000},(_,i)=>roll(i/1000)).filter(Boolean).length,200);
});
ok('收服判定：收服過一般版，異色版還沒收過也能收；兩版都收過就不能再收',()=>{
  const cc=new Function('stage','save',grab(g,'canCatch')+';return canCatch');
  const st={boss:'niumo'},f=(o={})=>({boss:true,hp:10,...o});
  assert.equal(cc(st,{caught:{},shiny:{}})(f()),true);
  assert.equal(cc(st,{caught:{niumo:1},shiny:{}})(f()),false);
  assert.equal(cc(st,{caught:{niumo:1},shiny:{}})(f({shinyK:'niumo'})),true);
  assert.equal(cc(st,{caught:{niumo:1},shiny:{niumo:1}})(f({shinyK:'niumo'})),false);
  assert.equal(cc({...st,tower:1},{caught:{},shiny:{}})(f({shinyK:'niumo'})),false)});
ok('紅孩兒水攻只剩 3 成、其他屬性不受影響；三條傷害路徑都乘上',()=>{
  const sw=new Function('sayOne','bubble',swSrc+';return shinyWater')(()=>{},()=>{});
  assert.equal(sw({e:'水',s:'龍馬'},{shinyK:'honghai',hp:5}),.3);assert.equal(sw({e:'土'},{shinyK:'honghai',hp:5}),1);assert.equal(sw({e:'水'},{hp:5}),1);
  assert.equal((g.match(/\*shinyWater\((c,f|c,x|g,f)\)/g)||[]).length,3)});
ok('大白牛變身、白骨精假死：所有會打倒魔王的地方都先檢查（一般攻擊、絕技、反擊、合擊）',()=>{
  assert.equal((g.match(/await shinyAfter\((f|x|t)\);\r?\n\s*if\((f|x|t)\.hp<=0&&!(f|x|t)\.dead\)/g)||[]).length,4);
  assert.match(g,/f0\.fakeLeft=party\.some\(p=>p\.id==="wk"\)\?1:2/)});
ok('異色戰：打倒多 3 顆妖丹；收服後存 save.shiny，雲端合併不會弄丟；隊友換異色圖、用異色版動作圖',()=>{
  assert.match(g,/\(f\.boss\?3:1\)\+\(f\.shinyK\?3:0\)/);
  assert.match(g,/save\.shiny\[capture\.shiny\]=1/);assert.match(g,/for\(const k in R\.shiny\|\|\{\}\)if\(R\.shiny\[k\]\)m\.shiny\[k\]=1/);
  assert.match(g,/img:sh\?shinyImg\(id\):b\.img,fr:sh\?\"s-\"\+id:b\.fr/)});
ok('戰場泛紅光、異色魔王身上有光，減少動態時不閃',()=>{assert.match(css,/#stage\.shiny-on::after/);assert.match(css,/\.u\.shy:not\(\.flash\)/);assert.match(css,/prefers-reduced-motion:reduce\)\{#stage\.shiny-on::after\{animation:none\}/)});
ok('圖鑑與遊戲規則有說明',()=>{assert.match(g,/SHINY\[k\]\?`<p>異色「/);assert.match(g,/<li><b>異色魔王<\/b>/)});
// 2026-12-07 第一、二卷 8 隻
ok('第一、二卷 8 隻都有異色資料',()=>{for(const k of ['yin','xiong','te','liuzei','bai','heixiong','hu','huangfeng'])assert.ok(SH[k],k)});
ok('赤銅熊山君：沒破盾時傷害 ×0.7，破盾後恢復',()=>{
  const sw=new Function('sayOne','bubble',swSrc+';return shinyWater')(()=>{},()=>{});
  assert.equal(sw({e:'金'},{shinyK:'xiong',broken:0,hp:5}),.7);assert.equal(sw({e:'金'},{shinyK:'xiong',broken:2,hp:5}),1)});
ok('碧鱗秀士前 3 回合可能打偏、墨紋虎先鋒第一下打虎皮；三條傷害路徑都先檢查',()=>{
  const i0=g.indexOf('const shinyDodge='),src=g.slice(i0,g.indexOf('return false};',i0)+14);
  const mk=r=>new Function('party','round','bubble','floatNum','sayOne',src+';return shinyDodge');
  const c={s:'悟空'},P=[c],nop=()=>{};
  const hu={shinyK:'hu',hp:9};const d=mk()(P,1,nop,nop,nop);assert.equal(d(c,hu),true);assert.equal(d(c,hu),false);
  const bai={shinyK:'bai',hp:9};const late=mk()(P,4,nop,nop,nop);for(let i=0;i<50;i++)assert.equal(late(c,bai),false);
  assert.equal(d({s:'x'},{shinyK:'hu',hp:9}),false,'不是我方的攻擊不算');
  assert.equal((g.match(/shinyDodge\((c,f|c,x|g,f)\)/g)||[]).length,3)});
ok('墨角特處士第一次破盾暴衝、六賊每 3 回合亂心、雪紋寅將軍開戰先撲、紫風黃風怪吹散弱點',()=>{
  assert.match(g,/f\.shinyK==="te"&&!f\.rage/);assert.match(g,/f\.shinyK==="liuzei"&&f\.turns%3===0/);
  assert.match(g,/shinyNow==="yin"&&main\.hp>0/);assert.match(g,/shinyNow==="huangfeng"\)foes\[0\]\.weak\.forEach\(w=>w\[1\]=0\)/)});
ok('守山黑熊精偷道具：打贏才還',()=>{assert.match(g,/save\.items\[k\]--;stats\.stolen=k;persist\(\)/);assert.match(g,/if\(r==="win"&&stats\.stolen\)\{save\.items\[stats\.stolen\]=/)});
// 2026-12-07 第三、四卷 6 隻
ok('第三、四卷：虎力前 3 回合火攻減半、鼉龍被土打中記回合',()=>{
  const sw=new Function('sayOne','bubble','round',swSrc+';return shinyWater');
  const nop=()=>{};assert.equal(sw(nop,nop,2)({e:'火'},{shinyK:'huli',hp:5}),.5);assert.equal(sw(nop,nop,4)({e:'火'},{shinyK:'huli',hp:5}),1);
  const t={shinyK:'tuolong',hp:5};assert.equal(sw(nop,nop,7)({e:'土'},t),1);assert.equal(t.earthRound,7)});
ok('第三、四卷：變虎、推井（答對救出、井裡每回合扣血不會倒下）、答錯被收進葫蘆、冰封先手且那回合不再出手',()=>{
  assert.match(g,/f\.shinyK==="huangpao"&&f\.turns%4===0/);assert.match(g,/f\.shinyK==="qingshi"&&f\.turns%4===2/);
  assert.match(g,/if\(ok\)\{stats\.right\+\+;shinyRight\(\)\}/);assert.match(g,/party\.filter\(p=>p\.well&&p\.hp>1\)/);
  assert.match(g,/shinyNow==="yinjiao"&&foes\[0\]&&foes\[0\]\.hp>0/);
  assert.match(g,/fz\.shinyK==="linggan"&&round<=3/);assert.match(g,/if\(f\.hp<=0\|\|f\.iceRound===round(?:\|\|[^)]*)?\)continue/)});
// 2026-12-07 第五、六卷 6 隻
ok('第五、六卷：六耳假身（打弱點識破）、紫金鈴的沙讓下回合打偏',()=>{
  const i0=g.indexOf('const shinyDodge='),src=g.slice(i0,g.indexOf('return false};',i0)+14);
  const nop=()=>{};const mk=r=>new Function('party','round','bubble','floatNum','sayOne',src+';return shinyDodge')([c],r,nop,nop,nop);const c={s:'悟空',e:'火'};
  const lr={shinyK:'liuer',hp:9,weak:[['火',0]]};assert.equal(mk(1)(c,lr),false);assert.equal(lr.revealed,1);
  const lr2={shinyK:'liuer',hp:9,weak:[['水',0]],revealed:1};for(let i=0;i<50;i++)assert.equal(mk(1)(c,lr2),false);
  const st={shinyK:'saitaisui',hp:9,weak:[],sandRound:5};for(let i=0;i<50;i++)assert.equal(mk(4)(c,st),false)});
ok('第五、六卷：金剛琢套兵器破盾還、毒樁答對解毒、金鐃連對兩題、答錯重來、九頭再咬、紫金鈴三響',()=>{
  assert.match(g,/shinyNow==="dujiao"/);assert.match(g,/f\.shinyK==="dujiao"\)\{party\.filter\(p=>p\.ringAtk\)/);
  assert.match(g,/f\.shinyK==="xiezi"&&f\.turns%3===0/);assert.match(g,/party\.filter\(p=>p\.poison&&p\.hp>1\)/);
  assert.match(g,/party\.filter\(p=>p\.poison\)\.forEach\(p=>\{p\.poison=0/);
  assert.match(g,/f\.shinyK==="huangmei"&&f\.turns%4===2/);assert.match(g,/party\.filter\(p=>p\.nao&&p\.nao<2\)/);
  assert.match(g,/f\.shinyK==="jiutou"&&f\.hp>0/);assert.match(g,/f\.shinyK==="saitaisui"&&f\.turns%3===0/);
  for(const k of ['dujiao','xiezi','liuer','jiutou','huangmei','saitaisui'])assert.ok(SH[k],k)});
// 2026-12-07 第七、八卷 9 隻（全部 32 隻）
ok('第七、八卷：千眼金光沒破盾 ×0.6、梅花假身那回合減半、遁地那回合全打到鞋',()=>{
  const sw=new Function('sayOne','bubble','round',swSrc+';return shinyWater');const nop=()=>{};
  assert.equal(sw(nop,nop,3)({e:'金'},{shinyK:'baiyan',broken:0,hp:5}),.6);assert.equal(sw(nop,nop,3)({e:'金'},{shinyK:'baiyan',broken:1,hp:5}),1);
  assert.equal(sw(nop,nop,4)({e:'金'},{shinyK:'baozi',halfRound:4,hp:5}),.5);assert.equal(sw(nop,nop,5)({e:'金'},{shinyK:'baozi',halfRound:4,hp:5}),1);
  const i0=g.indexOf('const shinyDodge='),src=g.slice(i0,g.indexOf('return false};',i0)+14);const c={s:'悟空',e:'火'};
  const mk=r=>new Function('party','round','bubble','floatNum','sayOne',src+';return shinyDodge')([c],r,nop,nop,nop);
  assert.equal(mk(6)(c,{shinyK:'laoshu',hp:9,weak:[],burrowRound:6}),true);assert.equal(mk(7)(c,{shinyK:'laoshu',hp:9,weak:[],burrowRound:6}),false)});
ok('第七、八卷：捲人、叼走、二氣瓶（答對放出、時間到放出）、國丈吸血、偷能量、搗藥；32 隻魔王全部有異色版',()=>{
  for(const k of ['baixiang','jiuling','dapeng','xiniu','yutu','laoshu','baozi'])assert.match(g,new RegExp('f\.shinyK==="'+k+'"&&f\.turns%'));
  assert.match(g,/party\.filter\(p=>p\.bottle\)\.forEach\(p=>\{p\.bottle=0;p\.kaoTo=0/);assert.match(g,/if\(!\(p\.kaoTo>round\)\)p\.bottle=0/);
  assert.match(g,/fz\.shinyK==="bailu"&&fz\.hp>0/);
  const B=[...new Set((g.match(/\bboss:"[a-z]+"/g)||[]).map(x=>x.slice(6,-1)))];
  assert.ok(B.length>=32,B.length);for(const k of B)assert.ok(SH[k],k+' 沒有異色版')});
// 2026-12-07 第一次遇到異色魔王的說明框（畫面說明，可跳過）
ok('第一次遇到異色魔王：跳出畫面說明框，寫上這一隻的異色招，在開戰異色招發動之前',()=>{
  assert.match(g,/ shiny:\{g:"feat",t:"異色魔王",d:\x60[^\x60]*\$\{shinyPercent\}/);
  assert.match(g,/<b>異色魔王<\/b>[^<]*\$\{shinyPercent\}/);
  const i=g.indexOf('await coach("shiny")');assert.ok(i>0);assert.ok(g.indexOf('if(shinyNow==="heixiong")',i)>i,'要在偷道具之前');
  assert.match(g,/TUT\.shiny\.d=TUT\.shiny\.d\.split\("這一隻的"\)\[0\]\+`這一隻的異色招「\$\{sv\.k\}」：\$\{sv\.d\}。`/)});
// 2026-12-07 異色魔王也會換姿勢
ok('異色魔王與異色隊友用異色動作圖（蓄力／出招／收招三張都有），大白牛變身後換成大白牛動作圖',()=>{
  assert.match(g,/Object\.keys\(SHINY\)\.forEach\(b=>\{FRAME_POSES\["s-"\+b\]=\["wind","atk","fol"\]\}\);/);
  assert.match(g,/f0\.img=shinyImg\(shinyNow\);f0\.fr="s-"\+shinyNow/);assert.match(g,/f\.img=shinyImg\("niumo"\);f\.fr="s-niumo";/);
  for(const k of Object.keys(SH))for(const p of ['wind','atk','fol'])assert.ok(fs.existsSync(`public/art/${p}-s-${k}.webp`),`${p}-s-${k}.webp 圖`)});
console.log(pass+' 項異色魔王測試通過');
