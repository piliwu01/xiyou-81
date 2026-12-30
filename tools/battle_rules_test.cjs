// 執行：node tools/battle_rules_test.cjs；直接載入遊戲原碼，畫面演出以替身略過。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const questionOrder=fs.readFileSync('src/question-order.mjs','utf8').split('\nexport ')[0];
const source=fs.readFileSync('src/game.js','utf8').replace('/*__FUSION_JS__*/',fs.readFileSync('src/fusion.js','utf8')).replace('/*__JOURNEY_JS__*/',()=>fs.readFileSync('src/extras.js','utf8')).replace('/*__GACHA_JS__*/',()=>fs.readFileSync('src/gacha.js','utf8')).replace('/*__QUESTION_ORDER__*/',questionOrder);
const visual=['sleep','update','build','bgm','bubble','banner','floatNum','shake','sparks','impact','swingIn','swingOut','reswing','coach','cutIn','playFx','faxiang','say','sayOne','sayWait','xtq','loop'];
function fixture(){
  const elements=new Map(),storage=new Map();
  const element=()=>({style:{setProperty(){}},classList:{add(){},remove(){},toggle(){},contains(){return false}},dataset:{},addEventListener(){},removeEventListener(){},appendChild(){},remove(){},focus(){},setAttribute(){},getAttribute(){},removeAttribute(){},querySelector(){return element()},querySelectorAll(){return []},getBoundingClientRect(){return {width:100,height:100,left:0,right:100,top:0,bottom:100}},clientWidth:1000,clientHeight:700,innerHTML:'',textContent:'',value:''});
  const document={getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},querySelectorAll(){return []},querySelector(){return element()},createElement:element,addEventListener(){},removeEventListener(){}};
  const context={document,console,location:{search:'?fast=1'},matchMedia:()=>({matches:false}),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout(){return 1},clearTimeout(){},setInterval(){return 1},clearInterval(){},requestAnimationFrame(){},performance:{now:()=>0},fetch:async()=>({ok:false,status:404,json:async()=>({})}),Image:class {decode(){return Promise.resolve()}},Audio:class {},TextDecoder,Uint8Array,DataView,Blob,Response,DecompressionStream,URL,atob,confirm:()=>false,innerWidth:1920,innerHeight:1080,addEventListener(){}};
  context.window=context;context.Math=Object.create(Math);context.Math.random=()=>.5;vm.createContext(context);
  let code=source.replaceAll("__BUILTIN_XLSX__","");
  for(const name of [...visual,'ask'])code=code.replace(new RegExp(`const ${name}=`),`let ${name}=`);
  // 開場區塊（含 2026-12-02 的 ?go=lobby 分支）整段替換成測試掛鉤。
  const initStart=code.indexOf('if(FAST){$("titlescr").classList.remove("on");openMap()}'),initEnd=code.indexOf('else openTitle();',initStart)+'else openTitle();'.length;
  const init=initStart>=0&&initEnd>initStart?code.slice(initStart,initEnd):'(找不到開場區塊)';
  assert(code.includes(init));
  code=code.replace(init,`globalThis.run=code=>eval(code);${visual.map(n=>`${n}=()=>Promise.resolve();`).join('')}ask=async()=>true;`);
  vm.runInContext(code,context);
  context.run(`main={id:'bl',n:'龍馬',s:'龍馬',e:'土',hp:1000,max:1000,atk:100,buff:1};party=[main];allies=[];foes=[];stats={asked:1,right:1,pills:0,dan:0,wrongs:[],hairUsed:0};stage={id:1,boss:'yin',vol:1,trial:true};round=5;sfNow='';sfGuardTo=0;sfGuardM=1;morale=5;save.sf.on=[];save.sf.dao={};save.cleared={};save.caught={};`);
  return context;
}
const pc=(id='bj')=>({id,n:id,s:id,e:'木',hp:1000,max:1000,atk:100,buff:1});
const foe=extra=>({id:'f',n:'魔王',s:'魔王',e:'火',hp:10000,max:10000,atk:100,sh:3,shMax:3,broken:0,weak:[['土',0]],boss:true,sp:{kind:'one',mult:2,name:'大招'},...extra});
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name)}
function enable(c,keys){c.run(`save.sf.on=${JSON.stringify(keys)};save.sf.dao=Object.fromEntries(Object.keys(SF).map(k=>[k,60]));`)}
async function attack(c,f,opts={}){c.f=f;c.opts=opts;await c.run('foes=[f];enemyAttack(f,party,f.atk,opts)')}
(async()=>{
  await test('借用中題或難題時按實際難度計道行，借成易題則不加',()=>{
    const c=fixture();
    c.run(`sfNow='taibai';inBattle=true;stage=null;EASY=[];MED=[];HARD=[{q:'難題',a:['對','錯']}];
      sfGain('攻擊・易題',draw('e').drawLevel)`);
    assert.equal(c.run('stats.dao'),2);
    c.run("sfGain('絕技・難題','m');sfGain('招式・中題','e');sfGain('揭露弱點・典故・中題')");
    assert.equal(c.run('stats.dao'),4);
    c.run('sfSettle(true)');
    assert.equal(c.run("sfDao('taibai')"),4);
  });
  await test('黃風怪開戰只為實際削盾的敵人顯示盾 −1',async()=>{
    const c=fixture();
    c.run(`save.cleared.t7=3;stage=makeTrial(7);pickMain='bj';pickAllies=['huangfeng'];
      globalThis.cues=[];bubble=(u,t)=>cues.push([u.mid,t]);floatNum=(u,t)=>cues.push([u.id,t]);`);
    await c.run('startBattle()');
    assert(c.cues.some(([id,t])=>id==='huangfeng'&&t==='三昧神風'));
    const chips=c.cues.filter(([,t])=>t==='盾 −1');
    assert.equal(chips.length,c.run('foes.filter(f=>f.shMax>0).length'));
    assert(c.run('foes.every(f=>f.sh===Math.max(0,f.shMax-1))'));
  });
  await test('妖怪被動圖載好才開始播放，逾時或換場後的圖片不再出現',()=>{
    const c=fixture(),timers=new Map();
    let timerId=0,shown=0;
    c.setTimeout=(cb,ms)=>{timers.set(++timerId,{cb,ms});return timerId};
    c.clearTimeout=id=>timers.delete(id);
    c.parent={appendChild(image){image.isConnected=true}};
    c.onShow=()=>shown++;
    c.run('inBattle=true');

    const begin=()=>{
      const handlers={};
      const image={addEventListener(name,cb){handlers[name]=cb},remove(){this.isConnected=false}};
      c.image=image;
      c.run('playMonsterFeatImage(parent,image,"art/feat-huangfeng-fx.webp",850,onShow)');
      assert.equal(image.hidden,true);
      return {image,load:handlers.load,error:handlers.error};
    };
    const fireTimer=ms=>{
      const entry=[...timers.entries()].find(([,timer])=>timer.ms===ms);
      assert.ok(entry,`缺少 ${ms}ms 計時器`);
      timers.delete(entry[0]);entry[1].cb();
    };

    const ready=begin();
    assert.deepEqual([...timers.values()].map(t=>t.ms),[2000]);
    ready.load();
    assert.equal(ready.image.hidden,false);
    assert.deepEqual([...timers.values()].map(t=>t.ms),[850]);
    fireTimer(850);
    assert.equal(ready.image.isConnected,false);

    const slow=begin();
    fireTimer(2000);slow.load();
    assert.equal(slow.image.hidden,true);
    const stale=begin();
    c.run('stats={}');stale.load();
    assert.equal(stale.image.isConnected,false);
    const broken=begin();
    broken.error();
    assert.equal(broken.image.isConnected,false);
    assert.equal(shown,1);
    assert.equal(timers.size,0);
  });
  await test('多隻妖怪的首次放大演出依序播放，後續觸發只留短特效',async()=>{
    const c=fixture(),seen=[],cleaned=[];
    const element=()=>({dataset:{},style:{setProperty(){}},classList:{toggle(){}},setAttribute(){},append(){},
      appendChild(){},remove(){cleaned.push(this.dataset.caster)}});
    c.document.createElement=element;
    c.document.getElementById('stage').appendChild=node=>{
      assert.equal(seen.length,cleaned.length);
      seen.push(node.dataset.caster);
    };
    c.setTimeout=(callback,ms)=>setTimeout(callback,ms===1180?0:1000);
    c.clearTimeout=clearTimeout;
    c.image=()=>({...element(),complete:true,naturalWidth:360,decode:()=>Promise.resolve()});
    c.run(`inBattle=true;
      for(const id of ['yutu','xiong']){
        featPreloads.set(featImage(id,'pose'),image());featPreloads.set(featImage(id,'fx'),image());
      }
      const queue=id=>queueMonsterFeatSpotlight({mid:id,n:BOSS[id].n,hp:1},'');
      queue('yutu');queue('yutu');queue('xiong');queue('te');queue('honghai');`);
    await c.run('showQueuedMonsterFeatSpotlights()');
    assert.deepEqual(seen,['yutu','xiong']);assert.deepEqual(cleaned,seen);
    c.run(`queueMonsterFeatSpotlight({mid:'yutu',n:'玉兔精',hp:1},'');`);
    await c.run('showQueuedMonsterFeatSpotlights()');
    assert.deepEqual(seen,['yutu','xiong']);
  });
  await test('百眼魔君只在看穿新弱點時顯示千眼，紫風黃風怪維持原遮眼判定',async()=>{
    const c=fixture();c.f=foe({weak:[['火',1],['土',0],['水',0]]});
    c.run(`foes=[f];globalThis.eye={mid:'baiyan'};globalThis.cues=[];bubble=(u,t)=>cues.push(t)`);
    assert.equal(c.run('revealWithBaiyan(eye)'),true);
    assert.deepEqual(c.f.weak,[['火',1],['土',1],['水',1]]);
    assert.equal(c.run('revealWithBaiyan(eye)'),false);
    c.run("foes[0].weak[1][1]=0;shinyNow='huangfeng'");
    assert.equal(c.run('revealWithBaiyan(eye)'),false);
    assert.deepEqual(Array.from(c.cues),['千眼']);
  });
  await test('紅孩兒有灼燒目標才演出，跳字顯示實扣血量且至少留下 1 HP',async()=>{
    const c=fixture();c.f=foe({hp:5});c.already=foe({id:'low',hp:1});
    c.run(`foes=[f,already];party.push({id:'m-honghai',mid:'honghai',hp:1});
      globalThis.cues=[];bubble=(u,t)=>cues.push(t);floatNum=(u,t)=>cues.push(t);`);
    c.run('burnWithHonghai();burnWithHonghai()');
    assert.equal(c.f.hp,1);assert.equal(c.already.hp,1);
    assert.deepEqual(Array.from(c.cues),['三昧真火','−4']);
  });
  await test('黑熊精存活且掉落有加成時才顯示趁火打劫',async()=>{
    const c=fixture();c.f=foe({});
    c.run(`party.push({id:'m-heixiong',mid:'heixiong',hp:1});globalThis.cues=[];
      bubble=(u,t)=>cues.push(t);dropDan({...f,boss:false,mini:true,called:true});dropDan(f);party[1].hp=0;dropDan(f);`);
    assert.equal(c.run('stats.dan'),9);
    assert.deepEqual(Array.from(c.cues),['趁火打劫・妖丹 +1','趁火打劫・妖丹 +1']);
  });
  await test('厚皮、大力王和金蟬脫殼保留原本減傷、四捨五入與留血順序',()=>{
    const c=fixture();
    c.bear={...pc('m-xiong'),mid:'xiong'};
    c.bull={...pc('m-niumo'),mid:'niumo'};
    c.tiger={...pc('m-hu'),mid:'hu',hp:40};
    c.run(`party.push(bear,bull,tiger);globalThis.cues=[];bubble=(u,t)=>cues.push(t);
      hurt(bear,80);hurt(tiger,100)`);
    assert.equal(c.bear.hp,946);
    assert.equal(c.tiger.hp,1);
    assert(c.cues.includes('山君厚皮・受傷 −25%'));
    assert(c.cues.includes('大力王・受傷 −10%'));
    assert(c.cues.includes('金蟬脫殼・保留 1 HP'));
  });
  await test('魚籃甘露只在實際回血時提示，士氣滿時青獅也不誤報',()=>{
    const c=fixture();
    c.run(`party.push({id:'m-linggan',mid:'linggan',hp:100,max:100},{id:'m-qingshi',mid:'qingshi',hp:100,max:100});
      main.hp=990;morale=9;globalThis.cues=[];bubble=(u,t)=>cues.push(t);
      monsterDefeatSupport();monsterDefeatSupport()`);
    assert.equal(c.run('main.hp'),1000);
    assert.equal(c.run('morale'),10);
    assert.deepEqual(Array.from(c.cues),['坐騎威風・士氣 +1','魚籃甘露']);
  });
  await test('金剛琢取消大招時有專屬提示，每場仍只有一次',async()=>{
    const c=fixture();c.f=foe({charging:true});
    c.run(`foes=[f];party.push({id:'m-dujiao',mid:'dujiao',hp:100,max:100});
      globalThis.cues=[];bubble=(u,t)=>cues.push(t)`);
    await c.run('foeTurn(f)');
    assert.equal(c.f.charging,false);
    assert.equal(c.run('stats.zhuo'),1);
    c.f.charging=true;
    await c.run('foeTurn(f)');
    assert.equal(c.cues.filter(t=>t==='金剛琢・大招落空').length,1);
  });
  await test('太白金星加持讓全隊攻擊增加 10%，開場士氣增加 2',async()=>{
    const c=fixture();
    c.run("save.cleared.t1=3;stage=makeTrial(1);pickMain='wk';pickAllies=['bj','ss','bl']");
    await c.run('startBattle()');
    const base=Array.from(c.run('party.map(p=>p.atk)'));
    const morale=c.run('morale');
    c.run("save.sf.eq='taibai';globalThis.blessing='';faxiang=async(title,text)=>{blessing=text}");
    await c.run('startBattle()');
    assert.equal(c.run('sfNow'),'taibai');
    assert.deepEqual(Array.from(c.run('party.map(p=>p.atk)')),base.map(atk=>Math.round(atk*1.10)));
    assert.equal(c.run('morale'),morale+2);
    assert.equal(c.blessing,'全隊攻擊 +10%；開戰全隊士氣 +2');
    enable(c,['taibai-0']);
    c.run('morale=8');
    assert.equal(c.run('damageBonus(main,foes[0])'),1.10);
  });
  await test('師徒合體技支援兩邊當主角，搭檔缺席、倒下或被定身時不可用',async()=>{
    for(const [key,ids] of Object.entries({monkey:['wk','bj'],guard:['bj','ss'],wave:['wk','bl']})){
      for(const [hero,ally] of [ids,[...ids].reverse()]){
        const c=fixture();
        c.hero=pc(hero);c.partner=pc(ally);c.f=foe({weak:[]});
        c.run('main=hero;party=[hero,partner];allies=[partner];foes=[f];energy=3');
        assert.equal(c.run('duoOptions()[0].key'),key);
        assert.equal(c.run('duoReason(duoOptions()[0])'),'');
        c.run('partner.kaoTo=round');
        assert.notEqual(c.run('duoReason(duoOptions()[0])'),'');
        c.run('partner.kaoTo=0;partner.hp=0');
        assert.notEqual(c.run('duoReason(duoOptions()[0])'),'');
        c.run('allies=[]');
        assert.equal(c.run('duoOptions().length'),0);
      }
    }
  });
  await test('義激猴王集中打魔王兩次，合體技耗氣且同場只能成功施放一次',async()=>{
    const c=fixture();c.hero=pc('wk');c.partner=pc('bj');c.f=foe({weak:[]});
    c.mini=foe({id:'mini',boss:false,mini:true,weak:[]});
    c.run('main=hero;party=[hero,partner];allies=[partner];foes=[f,mini];energy=3;cmdOn=true;globalThis.turns=0;resolveTurn=()=>turns++');
    c.run('target=1');
    await c.run("useDuo('monkey')");
    assert.equal(c.run('energy'),3);
    c.run('target=0');
    await c.run("useDuo('monkey')");
    assert.equal(c.f.hp,9745);assert.equal(c.f.sh,1);assert.equal(c.mini.hp,10000);
    assert.equal(c.run('energy'),0);assert.equal(c.run('stats.duoAlly'),'bj');assert.equal(c.turns,1);
    c.run('energy=3;cmdOn=true');
    await c.run("useDuo('monkey')");
    assert.equal(c.f.hp,9745);assert.equal(c.turns,1);
  });
  await test('合體技答錯耗氣並結束回合，下一次補滿能量仍可重試',async()=>{
    const c=fixture();c.hero=pc('wk');c.partner=pc('bj');c.f=foe({weak:[],sh:1});
    c.run('main=hero;party=[hero,partner];allies=[partner];foes=[f];energy=3;cmdOn=true;globalThis.turns=0;resolveTurn=()=>turns++;ask=async()=>false');
    await c.run("useDuo('monkey')");
    assert.equal(c.run('energy'),0);assert.equal(c.turns,1);assert.equal(c.f.hp,10000);assert.equal(c.f.sh,2);
    assert.equal(c.run('stats.duoUsed'),undefined);assert.equal(c.run('stats.duoAlly'),undefined);
    c.run('energy=3;cmdOn=true;ask=async()=>true');
    await c.run("useDuo('monkey')");
    assert.equal(c.run('stats.duoUsed'),true);
  });
  await test('架耙護駕只補最低血隊員，八戒代擋一次而且不還擊',async()=>{
    const c=fixture();c.hero={...pc('ss'),hp:200};c.partner=pc('bj');c.f=foe({weak:[]});
    c.run('main=hero;party=[hero,partner];allies=[partner];foes=[f];energy=3;cmdOn=true;resolveTurn=()=>{}');
    await c.run("useDuo('guard')");
    assert.equal(c.hero.hp,500);assert.equal(c.run('stats.duoCover'),'bj');
    await c.run('enemyAttack(f,[hero],100,{all:true})');
    assert.equal(c.hero.hp,500);assert.equal(c.partner.hp,960);assert.equal(c.f.hp,10000);
    assert.equal(c.run('stats.duoCover'),'');
    await c.run('enemyAttack(f,[hero],100)');
    assert.equal(c.hero.hp,400);assert.equal(c.partner.hp,960);
  });
  await test('踏浪破陣掃過所有敵人及打斷蓄力，悟空只追打選中的魔王',async()=>{
    const c=fixture();c.hero=pc('wk');c.partner=pc('bl');c.f=foe({weak:[],charging:true});
    c.mini=foe({id:'mini',boss:false,mini:true,weak:[]});
    c.run('main=hero;party=[hero,partner];allies=[partner];foes=[f,mini];energy=3;cmdOn=true;resolveTurn=()=>{}');
    await c.run("useDuo('wave')");
    assert.equal(c.f.hp,9775);assert.equal(c.f.sh,1);assert.equal(c.f.charging,false);
    assert.equal(c.mini.hp,9925);assert.equal(c.mini.sh,2);
  });
  await test('角色招式答錯只打 0.3 倍的一擊，蓄力照扣且觸發反擊',async()=>{
    for(const charge of [0,1,2,3]){
      const c=fixture();c.f=foe({weak:[],sh:0});c.charge=charge;
      c.run(`foes=[f];energy=3;boost=charge;cmdOn=true;resolveTurn=()=>{};ask=async()=>false;
        globalThis.messages=[];say=line=>messages.push(line);`);
      await c.run("act('skill')");
      assert.equal(c.f.hp,9970);
      assert.equal(c.run('energy'),3-charge);
      assert.equal(c.run('main.hp'),900);
      assert(c.messages.some(line=>line.includes('×0.3')));
    }
  });
  await test('防禦蓄氣出易題，答對耗一回合、加 1 格能量，只讓主角本回合的受擊減半',async()=>{
    const c=fixture();c.ally=pc('ss');c.f=foe({sh:2});
    c.run(`foes=[f];party.push(ally);allies=[ally];energy=1;boost=1;cmdOn=true;
      EASY=[{q:'易題示範',a:['對','錯']}];MED=[{q:'中題示範',a:['對','錯']}];
      globalThis.turns=0;resolveTurn=()=>turns++;ask=async(q,label)=>{globalThis.asked=[q.q,label];return true}`);
    await c.run("act('defend')");
    assert.equal(JSON.stringify(c.asked),JSON.stringify(['易題示範','防禦蓄氣・易題']));
    assert.equal(c.turns,1);assert.equal(c.run('energy'),2);assert.equal(c.run('boost'),0);assert.equal(c.run('skipAllies'),false);
    assert.equal(c.f.hp,10000);assert.equal(c.f.sh,2);
    await attack(c,c.f,{all:true,foeAction:true});
    assert.equal(c.run('main.hp'),950);assert.equal(c.ally.hp,900);
    c.run('round++');
    await attack(c,c.f,{all:true,foeAction:true});
    assert.equal(c.run('main.hp'),850);assert.equal(c.ally.hp,800);
  });
  await test('防禦蓄氣的能量上限是 3 格，已滿仍可防禦',async()=>{
    const c=fixture();c.f=foe();
    c.run('foes=[f];energy=3;boost=3;cmdOn=true;resolveTurn=()=>{}');
    await c.run("act('defend')");
    assert.equal(c.run('energy'),3);assert.equal(c.run('boost'),0);assert.equal(c.run('stats.defendRound'),5);
  });
  await test('鎮妖塔只出難題時，防禦蓄氣抽難題且標示一致',async()=>{
    const c=fixture();c.f=foe();
    c.run(`stage={tower:true,rules:['hard']};inBattle=true;foes=[f];energy=1;cmdOn=true;resolveTurn=()=>{};
      EASY=[{q:'易題示範',a:['對','錯']}];HARD=[{q:'難題示範',a:['對','錯']}];
      ask=async(q,label)=>{globalThis.asked=[q.q,label];return true}`);
    await c.run("act('defend')");
    assert.equal(JSON.stringify(c.asked),JSON.stringify(['難題示範','防禦蓄氣・難題']));
  });
  await test('防禦蓄氣答錯耗一回合、承受反擊，沒有減傷或回氣，隊友停手',async()=>{
    const c=fixture();c.f=foe({sh:2});
    c.run('foes=[f];energy=1;boost=1;cmdOn=true;globalThis.turns=0;resolveTurn=()=>turns++;ask=async()=>false');
    await c.run("act('defend')");
    assert.equal(c.turns,1);assert.equal(c.run('energy'),1);assert.equal(c.run('boost'),0);assert.equal(c.run('stats.defendRound'),undefined);
    assert.equal(c.run('skipAllies'),true);assert.equal(c.run('morale'),4);assert.ok(c.run('main.hp')<1000);assert.equal(c.f.sh,3);
  });
  for(const k of ['yudi','weituo','sitian'])await test(k+' 護身恰好 2 回合／合擊 1 回合',async()=>{const c=fixture();c.run(`sfNow='${k}'`);await c.run('sfSpell({hp:1})');assert.equal(c.run('sfGuardTo'),6);await c.run('ultEffect()');assert.equal(c.run('sfGuardTo'),5)});
  await test('南極仙翁持續回血僅 2 次',async()=>{const c=fixture();c.run("sfNow='nanji'");await c.run('sfSpell({})');assert.equal(c.run('stats.njTo'),6)});
  await test('白龍馬絕技士氣只加 2',async()=>{const c=fixture();c.f=foe({weak:[],sh:0});c.run("main.id='bl';foes=[f];cmdOn=true;resolveTurn=()=>{};energy=3");await c.run("act('spc')");assert.equal(c.run('morale'),7)});
  for(const opts of [{},{wrong:true},{special:true,all:true}])await test('龍雨在各攻擊路徑只消耗一次 '+JSON.stringify(opts),async()=>{const c=fixture();await attack(c,foe({soaked:true}),opts);assert.equal(c.run('main.hp'),930);assert.equal(c.f.soaked,false);await attack(c,c.f,opts);assert.equal(c.run('main.hp'),830)});
  await test('全體攻擊龍雨對每位隊員均減傷',async()=>{const c=fixture();c.ally=pc();c.run('party.push(ally)');await attack(c,foe({soaked:true}),{special:true,all:true});assert.equal(c.run('main.hp'),930);assert.equal(c.ally.hp,930)});
  for(const opts of [{},{wrong:true},{special:true,all:true}])await test('彌勒各攻擊路徑只減傷 10% '+JSON.stringify(opts),async()=>{const c=fixture();c.run("sfNow='mile'");await attack(c,foe(),opts);assert.equal(c.run('main.hp'),910)});
  for(const opts of [{},{wrong:true},{special:true,all:true}])await test('悟空架開支援所有敵方攻擊 '+JSON.stringify(opts),async()=>{const c=fixture();c.wk=pc('wk');c.run('party.push(wk);allies=[wk]');c.Math.random=()=>.1;await attack(c,foe(),opts);assert.equal(c.run('main.hp'),1000);assert.equal(c.run('stats.wkG'),1)});
  for(const mid of ['baigu','liuzei'])await test(mid+' 全體大招與反擊可打偏',async()=>{const c=fixture();c.mon={...pc(),mid};c.run('party.push(mon);round=1');c.Math.random=()=>.01;await attack(c,foe(),{special:true,all:true});await attack(c,foe(),{wrong:true});assert.equal(c.run('main.hp'),1000)});
  for(const opts of [{},{wrong:true},{special:true,all:true}])await test('八戒代擋一次並反打一次 '+JSON.stringify(opts),async()=>{const c=fixture();c.guard={...pc(),guard:2,counter:true};c.run('party.push(guard);allies=[guard]');await attack(c,foe(),opts);assert.equal(c.run('main.hp'),1000);assert.equal(c.guard.hp,960);assert.equal(c.f.hp,9900)});
  await test('鐵壁招架的反擊接在八戒受擊之後，八戒出招時才扣敵方血量',async()=>{
    const c=fixture();c.f=foe({sh:0});
    c.run(`main={...main,id:'bj',atk:100,guard:2,counter:true};party=[main];foes=[f];globalThis.poses=[];
      swingIn=(from,to)=>poses.push(['出招',from.id,to.id,to.hp]);
      impact=(from,to)=>poses.push(['命中',from.id,to.id,to.hp]);
      swingOut=from=>poses.push(['收招',from.id]);`);
    await c.run('enemyAttack(f,[main],f.atk)');
    assert.deepEqual(JSON.parse(JSON.stringify(c.poses)),[
      ['出招','f','bj',1000],['命中','f','bj',1000],['收招','f'],
      ['出招','bj','f',10000],['命中','bj','f',9900],['收招','bj']
    ]);
    assert.equal(c.run('main.hp'),966);
  });
  await test('鐵壁招架未受到命中或八戒倒下時，不播放反擊動作',async()=>{
    for(const missed of [true,false]){
      const c=fixture();c.f=foe({sh:0});c.missed=missed;c.Math.random=()=>0;
      c.run(`main={...main,id:'bj',hp:1,guard:2,counter:true};const ally={...unitOf(missed?'liuzei':'ss'),hp:1000};
        party=[main,ally];allies=[ally];foes=[f];globalThis.actors=[];swingIn=from=>actors.push(from.id);`);
      await c.run('enemyAttack(f,[main],f.atk)');
      assert.equal(c.run('main.hp'),missed?1:0);
      assert.equal(c.f.hp,10000);
      assert.deepEqual(JSON.parse(JSON.stringify(c.actors)),['f']);
    }
  });
  await test('悟空多個目標的血、盾在同一拍結算，龍馬依浪潮方向命中才打斷',async()=>{
    for(const hero of ['wk','bl']){
      const c=fixture();c.hero=hero;
      c.left=foe({id:'left',weak:[],sh:3,charging:true});c.right=foe({id:'right',weak:[],sh:3,charging:true});
      c.document.getElementById('u-left').getBoundingClientRect=()=>({left:40,width:60,height:100,top:20});
      c.document.getElementById('u-right').getBoundingClientRect=()=>({left:100,width:60,height:100,top:20});
      c.document.getElementById('u-'+hero).getBoundingClientRect=()=>({left:300,width:60,height:100,top:20});
      c.run(`main={...main,id:hero,atk:100};party=[main];foes=[left,right];energy=3;cmdOn=true;resolveTurn=()=>{};
        globalThis.frames=[];update=()=>frames.push([left.hp,right.hp,left.sh,right.sh,left.charging,right.charging]);`);
      await c.run("act('spc')");
      const frames=JSON.parse(JSON.stringify(c.frames));
      if(hero==='wk'){
        assert.deepEqual(frames.find(frame=>frame[0]<10000||frame[1]<10000),[9800,9800,2,2,true,true]);
      }else{
        assert(frames.some(frame=>frame[0]===10000&&frame[1]===9860&&frame[4]===true&&frame[5]===false));
        assert.deepEqual(frames.at(-1),[9860,9860,2,2,false,false]);
        assert.equal(c.run('energy'),1);
      }
    }
  });
  await test('1 血虎先鋒保命只用一次',async()=>{const c=fixture();c.run("main.id='bj';main.mid='hu';main.hp=1");c.run('hurt(main,999)');assert.equal(c.run('main.hp'),1);assert.equal(c.run('main.shed'),true);c.run('hurt(main,999)');assert.equal(c.run('main.hp'),0)});
  await test('1 血玉帝保命只用一次',async()=>{const c=fixture();enable(c,['yudi-2']);c.run('main.hp=1;hurt(main,999)');assert.equal(c.run('main.hp'),1);c.run('hurt(main,999)');assert.equal(c.run('main.hp'),0)});
  await test('韋陀期間 1 血仍能保命，過期失效',async()=>{const c=fixture();c.run('main.hp=1;stats.wtTo=5;hurt(main,999);hurt(main,999)');assert.equal(c.run('main.hp'),1);c.run('round=6;hurt(main,999)');assert.equal(c.run('main.hp'),0)});
  await test('毫毛三根越救越少（50%／25%／10%），八九玄功每根 +15%，任何一次使用均影響評星',async()=>{const c=fixture();enable(c,['weituo-2']);c.run('hurt(main,9999)');assert.equal(c.run('stats.hairUsed'),1);assert.equal(c.run('main.hp'),500);assert.equal(c.run('hairLeft()'),2);assert.equal(c.run('reviveUsed'),true);c.run("endBattle('win')");assert.equal(c.run('lastResult.stars'),2);c.run('hurt(main,9999)');assert.equal(c.run('main.hp'),250);c.run('hurt(main,9999)');assert.equal(c.run('main.hp'),100);assert.equal(c.run('hairLeft()'),0);c.run('hurt(main,9999)');assert.equal(c.run('main.hp'),0);
    const d=fixture();enable(d,['weituo-2','erlang-2']);d.run('hurt(main,9999)');assert.equal(d.run('main.hp'),650);d.run('hurt(main,9999)');assert.equal(d.run('main.hp'),400)});
  await test('觀音無人倒下不消耗復活，復活血量為 30%',async()=>{const c=fixture();c.ally=pc();c.run("party.push(ally);sfNow='guanyin'");await c.run('sfSpell({})');assert(!c.run('stats.sfRev'));c.ally.hp=0;await c.run('sfSpell({})');assert.equal(c.ally.hp,300);assert.equal(c.run('stats.sfRev'),1);c.ally.hp=0;await c.run('sfSpell({})');assert.equal(c.ally.hp,0)});
  await test('開場最後 1 格盾觸發破防且不重複獎勵',async()=>{const c=fixture();c.f=foe({sh:1});await c.run('openingShield(f)');assert.equal(c.f.sh,0);assert.equal(c.f.broken,2);assert.equal(c.run('morale'),6);await c.run('openingShield(f)');assert.equal(c.run('morale'),6)});
  await test('文殊破防暈眩增傷套用普攻、絕技、合擊一次',async()=>{const c=fixture();enable(c,['wenshu-2']);c.f=foe({sh:0,broken:2,weak:[]});c.run('foes=[f]');assert.equal(c.run('damageBonus(main,f)'),1.2);assert.equal(c.run('damageBonus(main,f,true)'),1.2);await c.run('strike(main,f)');assert.equal(c.f.hp,9760);c.f.hp=10000;await c.run('aoeHit(main,f,1)');assert.equal(c.f.hp,9760);c.run("sfNow='wenshu'");assert.equal(c.run('ultDmg(f)'),3000)});
  await test('單體魔王技能以選中目標為準',async()=>{const c=fixture();c.a=foe();c.b=foe({id:'second',charging:true});c.run('foes=[a,b];target=1');assert.equal(c.run('bossOf().id'),'second');c.b.hp=0;assert.equal(c.run('bossOf().id'),'f')});
  for(const kind of ['one','all'])await test('魔王 '+kind+' 大招實際流程只套一次彌勒減傷',async()=>{const c=fixture();c.f=foe({charging:true,sp:{kind,mult:1,dmg:100,name:'測試大招'}});c.run("foes=[f];sfNow='mile'");await c.run('foeTurn(f)');assert.equal(c.run('main.hp'),910)});
  await test('答錯反擊實際流程套用龍雨且恢復妖氣盾',async()=>{const c=fixture();c.f=foe({soaked:true,sh:2});c.run('foes=[f]');await c.run('wrongPenalty(f)');assert.equal(c.run('main.hp'),930);assert.equal(c.f.sh,3);assert.equal(c.run('skipAllies'),true)});
  await test('大招完全閃過時不消耗第一次命中減傷',async()=>{const c=fixture();enable(c,['nezha-1']);c.mon={...pc(),mid:'liuzei'};c.run('party.push(mon)');c.Math.random=()=>.01;await attack(c,foe(),{special:true,all:true});assert(!c.run('stats.hunt'));c.Math.random=()=>.5;await attack(c,foe(),{special:true,all:true});assert.equal(c.run('main.hp'),950);assert.equal(c.run('stats.hunt'),1)});
  await test('實際開戰流程對兩隻魔王揭露與削盾至破防',async()=>{const c=fixture();enable(c,['juling-0']);c.run("save.cleared.t7=3;save.sf.eq='puxian';stage=makeTrial(7);pickMain='wk';pickAllies=['baixiang','huangfeng','baiyan']");await c.run('startBattle()');assert.equal(c.run('liveBosses().length'),2);assert(c.run('liveBosses().every(f=>f.sh===0&&f.broken===2&&f.weak.every(w=>w[1]))'))});
  await test('帶悟空有三根毫毛，用完就不能再救；沒有來源時不可使用',async()=>{const c=fixture();c.wk=pc('wk');c.run('party.push(wk);allies=[wk];hurt(main,9999);hurt(main,9999);hurt(main,9999)');assert.equal(c.run('stats.hairUsed'),3);assert.equal(c.run('hairLeft()'),0);c.run('hurt(main,9999)');assert.equal(c.run('main.hp'),0);const d=fixture();d.run('hurt(main,9999)');assert.equal(d.run('main.hp'),0);assert.equal(d.run('stats.hairUsed||0'),0)});
  await test('傷害不致命時不消耗一次性留血',async()=>{const c=fixture();enable(c,['yudi-2']);c.run("main.id='bj';main.hp=100;hurt(main,110)");assert.equal(c.run('main.hp'),6);assert(!c.run('stats.ySave'))});
  await test('魔王倒下且僅剩小妖時仍可完成合擊',async()=>{const c=fixture();c.f=foe({boss:false,mini:true});c.run("foes=[f];sfNow='taibai';cmdOn=true;energy=3;morale=10;resolveTurn=()=>{}");await c.run("act('ult')");assert(c.f.hp<10000);assert.equal(c.run('elOf(bossOf())'),null)});
  await test('窄戰場等比縮放、血量標籤留在邊界內且不覆蓋攻擊位移',async()=>{const c=fixture();c.f=foe({pos:{l:91,b:5,h:40,w:16}});c.run("$('stage').clientWidth=300;$('stage').clientHeight=180;$('t-f').offsetWidth=80;$('t-f').offsetHeight=24;elOf(f).style.transform='translateX(12px)';fitBattleUnit(f,{naturalWidth:200,naturalHeight:100})");assert.equal(c.run("$('t-f').style.left"),'258px');assert.equal(c.run("$('t-f').style.top"),'154px');assert.equal(c.run('elOf(f).style.transform'),'translateX(12px)');assert(Math.abs(parseFloat(c.run('elOf(f).style.height'))-13.333333)<.001)});
  for(const morale of [0,10])await test('沙僧隊友以目標最大血量補 20%，不受士氣改變 '+morale,async()=>{const c=fixture();c.ss=pc('ss');c.low={...pc('bj'),max:2000,hp:600};c.run(`party.push(ss,low);allies=[ss,low];main.hp=700;morale=${morale}`);await c.run('allyTurn(ss)');assert.equal(c.low.hp,1000)});
  await test('沙僧優先救援低於 40% 的主角，補 30%',async()=>{const c=fixture();c.ss=pc('ss');c.low={...pc('bj'),hp:50};c.run('party.push(ss,low);allies=[ss,low];main.hp=399');await c.run('allyTurn(ss)');assert.equal(c.run('main.hp'),699);assert.equal(c.low.hp,50)});
  await test('主角剛好 40% 時不搶救援優先序',async()=>{const c=fixture();c.ss=pc('ss');c.low={...pc('bj'),hp:50};c.run('party.push(ss,low);allies=[ss,low];main.hp=400');await c.run('allyTurn(ss)');assert.equal(c.run('main.hp'),400);assert.equal(c.low.hp,250)});
  await test('沙僧中難題補血不需神佛，每回合一次，下回合可再用',async()=>{const c=fixture();c.low={...pc('bj'),max:2000,hp:400};c.dead={...pc('wk'),hp:0};c.run("party.push(low,dead);main.id='ss';main.hp=600;inBattle=true;sfNow='';sfGain('招式・中題')");assert.equal(c.low.hp,500);assert.equal(c.dead.hp,0);c.run("sfGain('法術・中題');sfGain('絕技・難題')");assert.equal(c.low.hp,500);c.run("round++;sfGain('招式・難題')");assert.equal(c.low.hp,600)});
  await test('沙僧易題及非戰鬥答題不補血',async()=>{const c=fixture();c.run("main.id='ss';main.hp=500;inBattle=true;sfGain('攻擊・易題')");assert.equal(c.run('main.hp'),500);c.run("inBattle=false;sfGain('練習・中題')");assert.equal(c.run('main.hp'),500)});
  await test('全隊滿血不浪費沙僧本回合補血額度，補量不超過上限',async()=>{const c=fixture();c.run("main.id='ss';inBattle=true;sfGain('招式・中題')");assert.equal(c.run('stats.ssHealRound'),undefined);c.run("main.hp=990;sfGain('招式・中題')");assert.equal(c.run('main.hp'),1000);assert.equal(c.run('stats.ssHealRound'),5)});
  await test('沙僧擔任隊友時不提供主角專屬答題補血',async()=>{const c=fixture();c.ss=pc('ss');c.run("party.push(ss);main.hp=500;inBattle=true;sfGain('招式・中題')");assert.equal(c.run('main.hp'),500)});
  await test('沙僧絕技補 40%、不復活、不暈小妖，兩回合減傷 15% 可與神佛相乘',async()=>{const c=fixture();c.ally={...pc('bj'),hp:400};c.dead={...pc('wk'),hp:0};c.f=foe({mini:true,boss:false});c.run("main.id='ss';main.hp=300;party.push(ally,dead);foes=[f];cmdOn=true;energy=3;resolveTurn=()=>{};sfGuardTo=6;sfGuardM=.5");await c.run("act('spc')");assert.equal(c.run('main.hp'),700);assert.equal(c.ally.hp,800);assert.equal(c.dead.hp,0);assert(!c.f.dazed);assert.equal(c.run('stats.ssGuardTo'),6);c.run('hurt(main,100);round=6;hurt(main,100);hurt(ally,100)');assert.equal(c.run('main.hp'),614);assert.equal(c.ally.hp,757);c.run('round=7;hurt(main,100)');assert.equal(c.run('main.hp'),514)});
  await test('沙僧絕技答錯不補血、不開啟護體',async()=>{const c=fixture();c.f=foe({broken:2});c.run("main.id='ss';main.hp=300;foes=[f];cmdOn=true;energy=3;resolveTurn=()=>{};ask=async()=>false");await c.run("act('spc')");assert.equal(c.run('main.hp'),300);assert.equal(c.run('stats.ssGuardTo'),undefined)});
  for(const mode of ['strike','ultHit'])await test('小妖被 '+mode+' 打倒時不顯示 undefined',async()=>{const c=fixture();c.run("globalThis.messages=[];say=(line,who='')=>messages.push(who?`${who}：${line}`:line);sayOne=line=>messages.push(line)");c.f=foe({n:'狼兵',boss:false,mini:true,hp:1,weak:[],sh:0});c.run("foes=[f];sfNow='taibai'");await c.run(mode==='strike'?'strike(main,f)':'ultHit(1)');assert(c.messages.length>0);assert(c.messages.every(x=>typeof x==='string'&&!x.includes('undefined')));assert(c.messages.some(x=>x.includes('狼兵')))});
  for(const mode of ['aoeHit(main,f,1)','counterHit(main,f)','bagFoe(f)'])await test('小妖其他退場流程不產生 undefined：'+mode,async()=>{const c=fixture();c.run("globalThis.messages=[];say=(line,who='')=>messages.push(who?`${who}：${line}`:line);sayOne=line=>messages.push(line);main.counter=true");c.f=foe({n:'狼兵',boss:false,mini:true,hp:1,weak:[],sh:0});c.run('foes=[f]');await c.run(mode);assert.equal(c.f.hp,0);assert.equal(c.f.dead,true);assert(c.messages.every(x=>typeof x==='string'&&!x.includes('undefined')))});
  await test('所有小妖都有有效死亡提示，魔王專屬台詞保留',async()=>{const c=fixture();c.run("globalThis.messages=[];say=(line,who='')=>messages.push(who?`${who}：${line}`:line);sayOne=line=>messages.push(line)");await c.run('Promise.all(Object.values(MINI).map(sayDefeat))');assert.equal(c.messages.length,c.run('Object.keys(MINI).length'));assert(c.messages.every(x=>typeof x==='string'&&!x.includes('undefined')&&x.endsWith('倒下了！')));c.f=foe({die:'這次算你們厲害！'});await c.run('sayDefeat(f)');assert.equal(c.messages.at(-1),'魔王：這次算你們厲害！');c.f.die=undefined;await c.run('sayDefeat(f)');assert.equal(c.messages.at(-1),'魔王倒下了！')});
  for(const charging of [false,true])await test('踏浪突襲多段額外削盾整招一次 '+charging,async()=>{const c=fixture();c.f=foe({sh:8,charging});c.run('foes=[f];energy=3;boost=2;cmdOn=true;resolveTurn=()=>{}');await c.run("act('skill')");assert.equal(c.f.sh,charging?4:5);assert.equal(c.run('energy'),1)});
  for(const kind of ['skill','spc'])await test('白龍本人成功指令破防回能 '+kind,async()=>{const c=fixture();c.f=foe({sh:1,charging:true});c.run('foes=[f];energy=3;boost=0;cmdOn=true;resolveTurn=()=>{}');await c.run(`act('${kind}')`);assert.equal(c.run('energy'),kind==='spc'?1:3);assert.equal(c.f.charging,false);assert.equal(c.f.waited,false);assert.equal(c.run('stats.blEnergyRound'),5)});
  await test('踏浪額外一盾能單獨造成破防回能',async()=>{const c=fixture();c.f=foe({sh:2,weak:[],charging:true});c.run('foes=[f];energy=1;boost=0;cmdOn=true;resolveTurn=()=>{}');await c.run("act('skill')");assert.equal(c.f.sh,0);assert.equal(c.f.broken,2);assert.equal(c.run('energy'),2)});
  await test('雙魔王破盾兼打斷只回一格，下一回合可再回',async()=>{const c=fixture();c.f=foe({sh:1,charging:true});c.g=foe({id:'g',sh:4,charging:true});c.run('foes=[f,g];energy=3;cmdOn=true;resolveTurn=()=>{}');await c.run("act('spc')");assert.equal(c.run('energy'),1);assert.equal(c.g.charging,false);c.run('cmdOn=true;energy=3;f.sh=1;f.broken=0');await c.run("act('spc')");assert.equal(c.run('energy'),0);c.run('round++;cmdOn=true;energy=3;f.sh=1;f.broken=0');await c.run("act('spc')");assert.equal(c.run('energy'),1)});
  await test('只打斷未破盾也能回能',async()=>{const c=fixture();c.f=foe({sh:5,charging:true});c.run('foes=[f];cmdOn=true;resolveTurn=()=>{};energy=3');await c.run("act('spc')");assert.equal(c.f.sh,4);assert.equal(c.run('energy'),1)});
  for(const mode of ['minion','ally','spell','combined','otherHero','broken'])await test('白龍回能排除 '+mode,async()=>{const c=fixture();c.f=foe({sh:1,charging:false});c.other=pc();c.run('foes=[f];energy=1');if(mode==='minion'){c.f.boss=false;c.f.mini=true;await c.run('strike(main,f,{chip:true,credit:true})')}if(mode==='ally')await c.run('strike(other,f,{chip:true,credit:true})');if(mode==='spell'){c.run("sfNow='lijing'");await c.run('sfSpell(f)')}if(mode==='combined'){c.run("sfNow='lijing'");await c.run('ultEffect()')}if(mode==='otherHero'){c.run("main.id='wk'");await c.run('strike(main,f,{chip:true,credit:true})')}if(mode==='broken'){c.f.broken=2;await c.run('strike(main,f,{chip:true,credit:true,extraShield:true})')}assert.equal(c.run('energy'),1);assert.equal(c.run('stats.blEnergyRound'),undefined)});
  for(const kind of ['skill','spc'])await test('白龍答錯無回能或額外削盾 '+kind,async()=>{const c=fixture();c.f=foe({sh:2,shMax:2,weak:[],charging:true});c.run('foes=[f];energy=3;boost=0;cmdOn=true;resolveTurn=()=>{};ask=async()=>false');await c.run(`act('${kind}')`);assert.equal(c.run('stats.blEnergyRound'),undefined);assert.equal(c.f.sh,2);assert.equal(c.run('energy'),kind==='spc'?0:3)});
  await test('悟空低於三成血仍集火，追打削最後一盾，每場一組',async()=>{
    const c=fixture();c.wk=pc('wk');c.f=foe({sh:1,charging:true,weak:[]});
    c.a=foe({id:'a',boss:false,mini:true,hp:600,weak:[],sh:0});
    c.b=foe({id:'b',boss:false,mini:true,hp:900,weak:[],sh:0});
    c.run("stage.trial=false;main.hp=300;party.push(wk);allies=[wk];foes=[f,a,b]");
    c.Math.random=()=>.24;
    await c.run('allyTurn(wk)');
    assert.equal(c.wk.reaction,undefined);
    c.run('main.hp=299;a.hp=600;b.hp=900;f.hp=10000');
    c.Math.random=()=>.25;
    await c.run('allyTurn(wk)');
    assert.equal(c.wk.reaction,undefined);
    c.run('a.hp=600;b.hp=900;f.hp=10000');
    c.Math.random=()=>.24;
    await c.run('allyTurn(wk)');
    assert.equal(c.wk.reaction,'pending');
    assert.equal(c.a.hp,600);
    assert.equal(c.b.hp,900);
    assert.ok(c.f.hp<10000);
    await c.run('round++;allyTurn(wk)');
    assert.equal(c.wk.reaction,'used');
    assert.equal(c.f.sh,0);
    assert.equal(c.f.charging,false);
    await c.run('round++;allyTurn(wk)');
    assert.equal(c.wk.reaction,'used');
  });
  for(const id of ['wk','yin','fu1'])await test('單體集火、轉移及收服留血 '+id,async()=>{
    const c=fixture();c.u={...pc(id),...(id==='wk'?{reaction:'pending'}:{mid:id,kind:'mon',ai:'brk',mst:5,fuLinks:[]})};
    c.f=foe({hp:2});c.a=foe({boss:false,mini:true,id:'a',ai:'shield',hp:400});c.b=foe({boss:false,mini:true,id:'b'});
    c.run('stage.trial=false;party.push(u);allies=[u];foes=[f,a,b];target=2');
    await c.run('allyTurn(u)');
    assert.ok(c.b.hp<10000);assert.equal(c.a.hp,400);assert.equal(c.f.hp,2);
    await c.run('b.hp=0;allyTurn(u)');assert.equal(c.f.hp,1);
    await c.run('allyTurn(u)');assert.equal(c.f.hp,1);assert.equal(c.a.hp,400);
  });
  await test('只有集火跟主角，其他戰術各依順序挑目標且不改主角目標',async()=>{
    const c=fixture();c.u=pc('bj');
    const set=(t,list,target=0)=>{c.t=t;c.n=target;c.list=list.map(x=>foe({sh:0,weak:[],...x}));c.run("stage.trial=false;party=[main,u];allies=[u];foes=list;target=n;tactic=t")};
    const pick=()=>{const before=c.run('target'),id=c.run('allyFoe(u).id');assert.equal(c.run('target'),before);return id};
    const boss=x=>({id:'f',...x}),mini=(id,x)=>({id,boss:false,mini:true,hp:400,max:400,...x});
    for(const t of ['atk','pro','brk']){
      set(t,[boss(),mini('a'),mini('b',{hp:90})]);assert.equal(pick(),'b');               // 血最少
      set(t,[boss({weak:[['木',1]]}),mini('b',{hp:90})],1);assert.equal(pick(),'f');       // 剋中已揭露弱點
      set(t,[boss({weak:[['木',0]]}),mini('b',{hp:90})]);assert.equal(pick(),'b');         // 沒揭露不洩漏
      set(t,[boss({weak:[['木',1]]}),mini('a',{broken:1}),mini('b',{hp:90})]);assert.equal(pick(),'a'); // 破盾中最優先
    }
    set('foc',[boss({weak:[['木',1]]}),mini('a',{broken:1}),mini('b',{hp:90})],2);assert.equal(pick(),'b');
    set('foc',[boss({weak:[['木',1]]}),mini('a'),mini('b',{hp:90})],1);assert.equal(pick(),'a');
    // 專心破盾
    set('brk',[boss({sh:3}),mini('a',{sh:2,weak:[['木',1]]}),mini('b',{hp:90})],2);assert.equal(pick(),'a'); // 自己削得動
    set('brk',[mini('a',{sh:2}),boss({sh:3}),mini('b',{hp:90})],2);assert.equal(pick(),'f');                  // 都削不動先打魔王
    set('brk',[boss({sh:1,weak:[['木',1]]}),mini('a',{sh:1})]);assert.equal(pick(),'a');                      // 最後一格留給主角
    c.u.ai='brk';set('brk',[boss({sh:3}),mini('b',{hp:90})],1);await c.run('allyTurn(u)');
    assert.equal(c.list[0].sh,2);assert.equal(c.list[1].hp,90);
    // 可收服的魔王：還有小妖就先留著，只剩魔王時照打
    c.run("save.caught={}");for(const t of ['atk','pro','brk']){
      set(t,[boss({hp:1500,sh:3,weak:[['木',1]]}),mini('a')]);assert(c.run('gourdReady(list[0])'));assert.equal(pick(),'a');
      set(t,[boss({hp:1500})]);assert.equal(pick(),'f');
    }
    set('atk',[boss({hp:0}),mini('a',{hp:0})]);assert.equal(c.run('allyFoe(u)'),null);
  });
  await test('戰術預設集火，選過就沿用到下一場，兩台裝置合併取有改動的',()=>{
    const c=fixture();
    assert.equal(c.run('savedTactic()'),'foc');
    c.run("save.tactic='constructor'");assert.equal(c.run('savedTactic()'),'foc');
    c.run("save.tactic='pro'");assert.equal(c.run('savedTactic()'),'pro');
    c.run("globalThis.base=progressBase(save);globalThis.remote=copyProgress(save);remote.tactic='atk'");
    assert.equal(c.run('mergeSave(remote,save,base).tactic'),'atk');
    c.run("save.tactic='brk'");assert.equal(c.run('mergeSave(remote,save,base).tactic'),'brk');
    c.run('delete save.tactic');assert.equal(c.run('mergeSave(remote,save).tactic'),'atk');
  });
  await test('相同關卡連敗兩次才提示，勝利或改關重算，提示符合當關角色',()=>{
    const c=fixture();
    c.run('stage=STAGES.find(s=>s.id===5);endBattle("lose")');
    assert.doesNotMatch(c.run('$("end-r").innerHTML'),/唐僧提醒/);
    c.run('endBattle("lose")');
    assert.match(c.run('$("end-r").innerHTML'),/唐僧提醒.*山貓醫妖/s);
    c.run('stage=makeTrial(1);endBattle("lose")');
    assert.doesNotMatch(c.run('$("end-r").innerHTML'),/唐僧提醒/);
    c.run('endBattle("lose")');
    assert.match(c.run('$("end-r").innerHTML'),/唐僧提醒.*一位對手/s);
    c.run('endBattle("win");endBattle("lose")');
    assert.doesNotMatch(c.run('$("end-r").innerHTML'),/唐僧提醒/);
    c.run('stage={tower:true,rules:["noSF"],floor:3,mini:[]};lossAdvice(false)');
    assert.doesNotMatch(c.run('lossAdvice(false)'),/加持/);
  });
  await test('悟空接續保留中頭目護主與普通隊友留盾規則',async()=>{
    const c=fixture();c.wk={...pc('wk'),reaction:'pending'};c.f=foe({sh:1,weak:[['木',1]]});
    c.chief=foe({id:'chief',chief:true,partner:true,guard:1,sh:1,weak:[]});
    c.run('stage.trial=false;party.push(wk);allies=[wk];foes=[f,chief]');
    await c.run('allyTurn(wk)');
    assert.equal(c.chief.guard,0);
    assert.ok(c.chief.hp<10000);
    assert.equal(c.f.sh,1);
    await c.run('strike(wk,f,{ally:true})');
    assert.equal(c.f.sh,1);
  });
  await test('八戒第一次偷懶後優先守護，之後可以再偷懶但不再接續',async()=>{
    const c=fixture();c.bj=pc();c.Math.random=()=>.01;
    c.run("party.push(bj);allies=[bj];tactic='pro'");
    await c.run('allyTurn(bj)');
    assert.equal(c.bj.reaction,'pending');
    assert.equal(c.bj.taunt,false);
    await c.run('round++;allyTurn(bj)');
    assert.equal(c.bj.reaction,'used');
    assert.equal(c.bj.taunt,true);
    await c.run('round++;allyTurn(bj)');
    assert.equal(c.bj.reaction,'used');
    assert.equal(c.bj.taunt,false);
  });
  await test('沙僧先補血，引敵落空後照樣照顧隊友並回士氣',async()=>{
    const c=fixture();c.ss=pc('ss');c.f=foe({charging:true,weak:[]});c.Math.random=()=>.24;
    c.run('party.push(ss);allies=[ss];foes=[f];main.hp=300;morale=2');
    await c.run('allyTurn(ss)');
    assert.equal(c.run('main.hp'),600);
    assert.equal(c.ss.reaction,undefined);
    await c.run('round++;allyTurn(ss)');
    assert.equal(c.ss.reaction,'pending');
    assert.equal(c.f.hp,10000);
    assert.equal(c.f.charging,true);
    c.run('main.hp=300');
    await c.run('round++;allyTurn(ss)');
    assert.equal(c.run('main.hp'),600);
    assert.equal(c.run('morale'),4);
    assert.equal(c.ss.reaction,'used');
    await c.run('round++;allyTurn(ss)');
    assert.ok(c.f.hp<10000);
    assert.equal(c.run('morale'),4);
  });
  for(const mode of ['normal','all','wrong','opening','chief','blocked','below','at threshold','revived','main','no shield']){
    await test('白龍馬救主觸發與排除 '+mode,async()=>{
      const c=fixture();c.bl=pc('bl');c.Math.random=()=>.5;
      c.f=foe({sh:1,weak:[],turns:1,charging:mode==='all',sp:{kind:'all',name:'大招',dmg:100,line:'出招！'}});
      c.run("main.id='bj';main.hp=300;foes=[f];if("+JSON.stringify(mode)+"!=='main'){party.push(bl);allies=[bl]}else main.id='bl'");
      if(mode==='chief')c.f.chief=true;
      if(mode==='blocked')c.bl.kaoTo=5;
      if(mode==='below')c.run('main.hp=249');
      if(mode==='at threshold'){c.run('main.hp=335')}
      if(mode==='revived'){enable(c,['weituo-2']);c.run('stats.hairUsed=2');c.f.atk=1000}
      if(mode==='no shield')c.f.sh=0;
      if(mode==='wrong')await c.run('foeHit(f,main,1,{wrong:true})');
      else if(mode==='opening')await c.run('enemyAttack(f,[main],100,{all:true})');
      else if(mode==='all')await c.run('foeTurn(f)');
      else if(mode==='normal'){c.Math.random=()=>0;await c.run('foeTurn(f)')}
      else await c.run('foeHit(f,main)');
      if(['normal','all'].includes(mode)){
        assert.equal(c.bl.reaction,'pending');
        assert.equal(c.f.sh,0);
        assert.equal(c.f.broken,2);
        assert.equal(c.f.charging,false);
        await c.run('round++;allyTurn(bl)');
        assert.equal(c.bl.reaction,'used');
        assert.equal(c.f.hp,10000);
        assert.equal(c.run('main.buff'),1);
        await c.run('round++;allyTurn(bl)');
        assert.equal(c.run('main.buff'),1.3);
      }else{
        assert.equal(c.bl.reaction,undefined);
        assert.equal(c.f.sh,mode==='no shield'?0:1);
      }
    });
  }
  await test('換一場清除上一場接續狀態，只由隊友發動',async()=>{
    const c=fixture();c.run("stage=STAGES[0];pickMain='bj';pickAllies=['wk','ss','bl']");
    await c.run('startBattle()');
    c.run("party.forEach(p=>p.reaction='pending')");
    await c.run('allyTurn(main)');
    assert.equal(c.run('main.reaction'),'pending');
    await c.run('startBattle()');
    assert.ok(c.run('party.every(p=>p.reaction===undefined)'));
  });
  await test('評星按實際答對率，79.63% 與正好 80% 分別得兩星與三星',async()=>{
    for(const [correct,asked,stars] of [[43,54,2],[40,50,3]]){
      const c=fixture();
      c.run(`stats.right=${correct};stats.asked=${asked};endBattle('win')`);
      assert.equal(c.run('lastResult.stars'),stars);
    }
  });
  await test('主線首度三星另發 10 顆妖丹，重打只發一般妖丹，手記可直接閱讀',()=>{
    const c=fixture();
    c.run("stage=STAGES.find(s=>s.id===20);stats.dan=3;save.cleared[20]=2;endBattle('win')");
    assert.equal(c.run('save.dan'),13);
    assert.match(c.run('$("end-r").innerHTML'),/三星獎勵.*10 顆.*解鎖〈三借芭蕉扇〉/s);
    assert.match(c.run('$("end-btns").innerHTML'),/閱讀取經手記/);
    c.run('$("e-journal").onclick()');
    const journal=c.run('$("journal-list").innerHTML');
    assert.match(journal,/<details class="journal-entry" open>.*三借芭蕉扇/s);
    assert.match(journal,/<blockquote cite="[^"]+第061回">只消連搧四十九扇，永遠再不發了。<\/blockquote>/);
    assert.match(journal,/一借・舊怨找上門.*二借・兩次變身騙扇.*三借・把火根斷掉/s);
    assert.doesNotMatch(journal,/繡球背後的假公主/);
    assert.doesNotMatch(journal,/廣寒宮搗玄霜仙藥/);
    assert.match(journal,/天竺國.*三星後解鎖/);
    c.run("endBattle('win')");
    assert.equal(c.run('save.dan'),16);
    assert.doesNotMatch(c.run('$("end-r").innerHTML'),/三星獎勵|解鎖〈/);
  });
  await test('敗北、兩星及鎮妖塔不發三星獎；卷末試煉可各領一次',()=>{
    const c=fixture();
    c.run("stage={id:'t1',vol:1,trial:true};endBattle('lose');reviveUsed=true;endBattle('win')");
    assert.equal(c.run('save.dan'),0);
    c.run("reviveUsed=false;endBattle('win');endBattle('win')");
    assert.equal(c.run('save.dan'),10);
    c.run("globalThis.twRecord=()=>({});stage={id:'tw1',tower:true,floor:1};endBattle('win')");
    assert.equal(c.run('save.dan'),10);
    assert.equal(c.run('save.cleared.tw1'),undefined);
  });
  await test('舊三星紀錄立即開手記，改版後再拿一次三星才領獎',()=>{
    const c=fixture();
    c.run("save.cleared[9]=3;openJournal('map')");
    assert.match(c.run('$("journal-list").innerHTML'),/白骨三變/);
    assert.equal(c.run('save.dan'),0);
    c.run("stage=STAGES.find(s=>s.id===9);endBattle('win')");
    assert.equal(c.run('save.dan'),10);
  });
  await test('合擊答題提示、按鈕與實際士氣一致',async()=>{
    for(const [sf,wind,expected] of [['guanyin',0,5],['taibai',0,8],['taiyi',0,8],['taibai',5,10]]){
      const c=fixture();c.f=foe({sh:0,weak:[]});
      c.run(`foes=[f];energy=3;morale=10;sfNow='${sf}';stats.windTo=${wind};cmdOn=true;resolveTurn=()=>{};ask=async(q,label)=>(globalThis.label=label,true)`);
      const hint=c.run('ultMoraleHint()');
      c.run('drawMenu()');
      assert.ok(c.document.getElementById('menu').innerHTML.includes(hint));
      await c.run("act('ult')");
      assert.ok(c.label.includes(hint));
      assert.equal(c.run('morale'),expected);
    }
  });
  console.log(`\n${passed} 項戰鬥規則測試通過`);
})().catch(e=>{console.error(e);process.exitCode=1});
