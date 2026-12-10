// node tools/revival_rating_test.cjs：驗證復活各路徑及結算，不更動正式資料。
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const fixture=new Function('require',source.slice(0,source.indexOf('const pc='))+'\nreturn fixture;')(require);
const ally=id=>({id,n:id,s:id,hp:1000,max:1000,atk:100,e:'木',kind:'pc'});
let passed=0;
async function test(name,fn){await fn();passed++;console.log('PASS '+name)}
function enable(c,keys){c.run(`save.sf.on=${JSON.stringify(keys)};save.sf.dao=Object.fromEntries(Object.keys(SF).map(k=>[k,60]));`)}
function setup(){const c=fixture();c.a=ally('bj');c.b=ally('ss');c.run('party.push(a,b);allies=[a,b];stats.asked=5;stats.right=4');return c}
function stars(c){c.run("endBattle('win')");return c.run('lastResult.stars')}
(async()=>{
  await test('勝利、80% 答對且全隊未復活可獲三星',async()=>{const c=setup();assert.equal(stars(c),3);assert(c.run('$("end-r").textContent')!==undefined);assert(c.run('$("end-r").innerHTML').includes('全隊未使用復活'))});
  await test('一般與異色收服在勝利結算就寫入，重開可讀到',()=>{
    for(const shiny of [false,true]){
      const c=setup();
      c.run(`stage=STAGES[0];foes=[{boss:true,caughtNow:true,shinyK:${shiny?"stage.boss":"null"}}];`);
      assert.equal(stars(c),3);
      const saved=JSON.parse(c.localStorage.getItem('xiyou-ch1-v1'));
      assert.equal(saved.caught.yin,true);
      assert.equal(saved.shiny.yin,shiny?1:undefined);
      assert.equal(c.run('lastResult.capture.had'),false);
    }
  });
  await test('已收服普通版時仍記下新異色，保留異色專屬對話的判斷',()=>{
    const c=setup();
    c.run('stage=STAGES[0];save.caught.yin=true;foes=[{boss:true,caughtNow:true,shinyK:"yin"}];');
    stars(c);
    assert.equal(c.run('lastResult.capture.had'),true);
    assert.equal(c.run('save.shiny.yin'),1);
  });
  await test('兩星結算顯示差在答對率，數字與實際判定一致',async()=>{
    const c=setup();c.run('stats.asked=4;stats.right=3');
    assert.equal(stars(c),2);
    const html=c.run('$("end-r").innerHTML');
    assert.equal((html.match(/data-met="true"/g)||[]).length,2);
    assert.match(html,/data-met="false"[^\n]*75%／80%/);
    assert.doesNotMatch(html,/戰後接話/);
  });
  await test('敗北仍呈現達成條件，但評價維持零星',async()=>{
    const c=setup();c.run("endBattle('lose')");
    assert.equal(c.run('lastResult.stars'),0);
    assert.match(c.run('$("end-r").innerHTML'),/打贏後，其他達成的條件才會計入星等/);
  });
  await test('八戒實際替悟空擋傷才有戰後接話，比先前補血事件優先',async()=>{
    const c=setup();c.f={id:'f',n:'魔王',s:'魔王',boss:true,hp:10000,max:10000,atk:100};
    c.run("main.id='wk';main.s='悟空';foes=[f];a.guard=1;rememberExchange(1,[['沙僧','治療測試']])");
    await c.run('enemyAttack(f,[main],100)');
    assert.equal(c.run('main.hp'),1000);
    assert.ok(c.a.hp<1000);
    assert.equal(stars(c),3);
    const html=c.run('$("end-r").innerHTML');
    assert.match(html,/戰後接話/);assert.match(html,/這回倒是你救了俺/);assert.doesNotMatch(html,/治療測試/);
  });
  await test('八戒只擋自己原本就要挨的攻擊，沒有代擋對話',async()=>{
    const c=setup();c.f={id:'f',n:'魔王',s:'魔王',boss:true,hp:10000,max:10000,atk:100};
    c.run('foes=[f];a.guard=1');
    await c.run('enemyAttack(f,[a],100)');
    assert.equal(c.run('stats.exchange'),undefined);
  });
  await test('救命毫毛實際復活主角計一人次，最多兩星',async()=>{const c=setup();enable(c,['weituo-2']);c.run('hurt(main,9999)');assert.equal(c.run('stats.revives'),1);assert.equal(c.run("stats.reviveSources['救命毫毛']"),1);assert.equal(stars(c),2);assert(c.run('$("end-r").innerHTML').includes('1 人次'))});
  await test('兩根毫毛各記一次，首次就失去復活條件星',async()=>{const c=setup();enable(c,['weituo-2']);c.run('hurt(main,9999);hurt(main,9999)');assert.equal(c.run('stats.revives'),2);assert.equal(c.run('stats.hairUsed'),2);assert.equal(stars(c),2)});
  await test('觀音主動法術救起隊友，最多兩星',async()=>{const c=setup();c.run("sfNow='guanyin';a.hp=0");await c.run('sfSpell({})');assert.equal(c.a.hp,300);assert.equal(c.run('stats.revives'),1);assert.equal(c.run("stats.reviveSources['楊柳甘露']"),1);assert.equal(stars(c),2)});
  await test('觀音一次救起兩隊員計兩人次，法術額度只用一次',async()=>{const c=setup();c.run("sfNow='guanyin';a.hp=0;b.hp=0");await c.run('sfSpell({})');assert.equal(c.run('stats.revives'),2);assert.equal(c.run('stats.sfRev'),1);c.a.hp=0;await c.run('sfSpell({})');assert.equal(c.a.hp,0);assert.equal(c.run('stats.revives'),2)});
  await test('觀音只補血、沒有復活不扣星也不消耗復活額度',async()=>{const c=setup();c.run("sfNow='guanyin';a.hp=500");await c.run('sfSpell({})');assert.equal(c.a.hp,800);assert.equal(c.run('stats.sfRev'),undefined);assert.equal(c.run('reviveUsed'),false);assert.equal(stars(c),3)});
  await test('觀音被動自動復活同樣扣除第三星',async()=>{const c=setup();enable(c,['guanyin-1']);c.Math.random=()=>.1;c.run('hurt(a,9999)');assert.equal(c.a.hp,250);assert.equal(c.run("stats.reviveSources['觀音救苦']"),1);assert.equal(stars(c),2)});
  await test('觀音機率未觸發、隊友倒下未復活不算復活',async()=>{const c=setup();enable(c,['guanyin-1']);c.Math.random=()=>.9;c.run('hurt(a,9999)');assert.equal(c.a.hp,0);assert.equal(c.run('reviveUsed'),false);assert.equal(stars(c),3)});
  await test('太乙被動復活同樣扣星、每場僅一次',async()=>{const c=setup();enable(c,['taiyi-2']);c.run('hurt(a,9999)');assert.equal(c.a.hp,300);assert.equal(c.run("stats.reviveSources['太乙慈航']"),1);c.run('hurt(b,9999)');assert.equal(c.b.hp,0);assert.equal(c.run('stats.revives'),1);assert.equal(stars(c),2)});
  await test('太乙與觀音同時裝備，同一次復活不重複記錄',async()=>{const c=setup();enable(c,['taiyi-2','guanyin-1']);c.Math.random=()=>.1;c.run('hurt(a,9999)');assert.equal(c.a.hp,300);assert.equal(c.run('stats.revives'),1);assert.equal(c.a.saved,undefined);c.run('hurt(b,9999)');assert.equal(c.b.hp,250);assert.equal(c.run('stats.revives'),2)});
  for(const kind of ['yudi','weituo','hu'])await test(kind+' 留 1 血並未倒下，不影響第三星',async()=>{const c=setup();if(kind==='yudi')enable(c,['yudi-2']);if(kind==='weituo')c.run('stats.wtTo=5');if(kind==='hu')c.run("main.mid='hu'");c.run('main.hp=100;hurt(main,9999)');assert.equal(c.run('main.hp'),1);assert.equal(c.run('reviveUsed'),false);assert.equal(stars(c),3)});
  await test('一般補血、護體與隊友治療不誤計復活',async()=>{const c=setup();c.run("main.id='ss';main.hp=300;cmdOn=true;resolveTurn=()=>{};energy=3;foes=[{id:'f',hp:1000}]");await c.run("act('spc')");assert.equal(c.run('reviveUsed'),false);assert.equal(stars(c),3)});
  await test('實際敵方全體攻擊復活隊友，結算不能三星',async()=>{const c=setup();enable(c,['taiyi-2']);c.f={id:'f',n:'魔王',s:'魔王',boss:true,hp:10000,max:10000,atk:100};c.a.hp=1;c.run('foes=[f]');await c.run('enemyAttack(f,party,100,{all:true,special:true})');assert.equal(c.a.hp,300);assert.equal(c.run('stats.revives'),1);assert.equal(stars(c),2)});
  await test('復活後正確率低於 80% 只剩勝利一星',async()=>{const c=setup();c.run("a.hp=0;reviveUnit(a,.3,'楊柳甘露');stats.right=3");assert.equal(stars(c),1)});
  await test('新一場戰鬥清空復活紀錄，不影響後續挑戰',async()=>{const c=setup();c.run("a.hp=0;reviveUnit(a,.3,'楊柳甘露');pickMain='bl';pickAllies=['wk','bj','ss'];stage=STAGES[0]");await c.run('startBattle()');assert.equal(c.run('reviveUsed'),false);assert.equal(c.run('stats.revives'),0);assert.equal(c.run('Object.keys(stats.reviveSources).length'),0)});
  await test('沒有實際倒下的角色或隊外對象不記復活',async()=>{const c=setup();assert.equal(c.run("reviveUnit(a,.3,'測試')"),false);c.x=ally('外部');c.x.hp=0;assert.equal(c.run("reviveUnit(x,.3,'測試')"),false);assert.equal(c.run('reviveUsed'),false)});
  await test('既有最高三星保留，新一場復活仍顯示本次兩星',async()=>{const c=setup();c.run("save.cleared[stage.id]=3;a.hp=0;reviveUnit(a,.3,'楊柳甘露')");assert.equal(stars(c),2);assert.equal(c.run('save.cleared[stage.id]'),3)});
  console.log(`\n${passed} 項復活評星測試通過`);
})().catch(e=>{console.error(e);process.exitCode=1});
