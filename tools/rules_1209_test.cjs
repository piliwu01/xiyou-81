// 2026-12-09 使用者六項規則調整：拿掉攻擊、收服易題、道具不花回合、恢復叫小妖、觀音一開始就有、火眼金睛只看穿 1 個
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8'),body=fs.readFileSync('src/body.html','utf8');
const source=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const fixture=new Function('require',source.slice(0,source.indexOf('const pc='))+'\nreturn fixture;')(require);
let passed=0;
async function test(n,fn){await fn();passed++;console.log('通過：'+n)}
(async()=>{
  await test('戰鬥選單沒有「攻擊」，act 也沒有 atk 分支；規則頁、教學、題庫說明不再提攻擊指令',async()=>{
    assert.ok(!/data-cmd="atk"/.test(g));assert.ok(!/kind==="atk"/.test(g));
    assert.ok(!/<b>攻擊<\/b>/.test(g),'規則頁不提攻擊指令');assert.ok(!/按「攻擊」/.test(g));
    assert.ok(!/易<\/b>：攻擊/.test(body));assert.match(g,/turn1:\{[^}]*sel:'\[data-cmd="skill"\]'/)});
  await test('收服答易題，選單與規則頁同步寫易題',async()=>{
    assert.match(g,/ask\(draw\("e"\),`收服\$\{b\.n\}・易題`\)/);assert.match(g,/gourdReady\(tf\)\?"易題・"/);
    assert.match(g,/<b>防禦蓄氣<\/b>、<b>收服<\/b><\/td><td>易題/);assert.ok(!/收服.{0,12}答對.{0,4}難題/.test(g))});
  await test('使用道具不花回合：不呼叫 resolveTurn，用完回到指令選單',async()=>{
    const c=fixture();let ended=0;c.run("save.items={peach:5};cmdOn=true;stats.pills=0;party.forEach(p=>p.hp=Math.round(p.max/2))");c.run('resolveTurn=()=>{globalThis.__end=1}');
    await c.run("usePill('peach')");assert.equal(c.run('globalThis.__end'),undefined);assert.equal(c.run('cmdOn'),true);assert.equal(c.run('stats.pills'),1)});
  await test('一般關連續兩回合清場後召回，每次擊倒都有妖丹',async()=>{
    const c=fixture();assert.match(g,/await callMini\(\);\s*round\+\+/);
    c.run("stage.trial=false;foes=[{boss:true,hp:500,id:'boss',n:'頭目'},{id:'m',mini:true,hp:0,max:5,dead:true,shMax:1,weak:[],n:'狼兵',s:'狼兵',broken:2,dazed:true}]");
    for(let i=1;i<=3;i++){
      await c.run('callMini()');assert.equal(c.run('foes[1].hp'),0);
      await c.run('callMini()');assert(c.run('foes[1].hp===5&&foes[1].sh===1&&!foes[1].dead&&!foes[1].dazed&&!foes[1].broken'));
      await c.run('strike(main,foes[1])');assert.equal(c.run('stats.dan'),i);
    }
    await c.run('stage.id=26;callMini()');assert.equal(c.run('foes[1].hp'),5);
    await c.run('foes[1].hp=0;stage.trial=true;callMini()');assert.equal(c.run('foes[1].hp'),0);
    await c.run('stage.trial=false;foes[0].hp=0;callMini()');assert.equal(c.run('foes[1].hp'),0);
  });
  await test('觀音一開始就能加持，其他神佛仍要打贏卷末試煉',async()=>{
    const c=fixture();c.run("save.cleared={}");assert.equal(c.run("sfOpen('guanyin')"),true);assert.equal(c.run("sfOpen('taibai')"),false);assert.equal(c.run("sfOpen('lingji')"),false)});
  await test('韋陀護法改成第二卷通關加入；第二卷試煉只宣布新加入的靈吉、韋陀，不重複觀音',async()=>{
    const c=fixture();assert.equal(c.run('SF.weituo.vol'),2);assert.match(c.run('SF.weituo.from'),/^第二卷通關/);
    c.run("save.cleared={t1:3}");assert.equal(c.run("sfOpen('weituo')"),false);c.run("save.cleared.t2=3");assert.equal(c.run("sfOpen('weituo')"),true);
    assert.deepEqual(c.run("JSON.stringify(Object.keys(SF).filter(k=>SF[k].vol===2&&!SF[k].start))"),JSON.stringify(['lingji','weituo']));
    assert.match(g,/const nw=Object\.keys\(SF\)\.filter\(k=>SF\[k\]\.vol===stage\.vol&&!SF\[k\]\.start\)/);
    assert.match(g,/\["哮天犬","主角招式答對後/)});
  await test('火眼金睛只隨機看穿 1 個弱點，說明文字一致',async()=>{
    assert.match(g,/const hid=f0\.weak\.filter\(x=>!x\[1\]\),w=hid\[Math\.floor\(Math\.random\(\)\*hid\.length\)\]/);
    assert.match(g,/wk:\{n:"火眼金睛",d:"開戰時隨機看穿魔王 1 個弱點；/);assert.match(g,/<b>主角「火眼金睛」<\/b>開戰隨機看穿魔王 1 個弱點/)});
  await test('健檢修正：教學第二步改教揭露弱點、手機版搭檔名牌不疊魔王名牌、拿掉不存在的背景圖',async()=>{
    const c=fixture();assert.equal(c.run('TUT.turn2.t'),'第二步：揭露弱點');assert.equal(c.run('TUT.turn2.sel'),'[data-cmd="rev"]');
    assert.ok(g.includes('const bt=foes.filter(f=>f.boss).map(f=>$("t-"+f.id))'));
    const fs=require('fs');assert.ok(!fs.readFileSync('src/base-battle.html','utf8').includes('px-bg.webp'));
    const css=fs.readFileSync('src/battle-responsive.css','utf8');assert.ok(css.includes('--battle-stage-h:min(63vw,41dvh)'));assert.ok(css.includes('#game #menu .boostrow{padding-right:54px}'))});
  await test('慧根沒用完：只在有學會、沒勾、放得下的能力時提示（大廳紅點、靈台方寸分頁、面板提示）',async()=>{
    const c=fixture();c.run("save.cleared={1:3,t1:3,t2:3,t3:3};save.sf.dao={guanyin:30,taibai:10};save.sf.on=[]");assert.equal(c.run('sfSpare()'),6);
    c.run("save.sf.on=['taibai-0','guanyin-0','guanyin-1']");assert.equal(c.run('sfCap()-sfUsed()'),2);assert.equal(c.run('sfSpare()'),0,'剩 2 點但沒有能力可勾，不提示');
    c.run("save.sf.on=[];save.sf.dao={}");assert.equal(c.run('sfSpare()'),0,'還沒學會任何能力，不提示');
    assert.ok(g.includes('sd.textContent="慧"+sp'));assert.ok(g.includes('t.classList.toggle("sf-spare",!!sp)'));assert.ok(g.includes('$("sf-spare").hidden=!sp'))});
  await test('長清單的返回鈕：底部那顆看不到時，右上角補一顆一樣的（看得到就不重複）',async()=>{
    for(const id of ['map-lobby','journal-close','book-close','lab-close','bk-close','sf-close','dex-close','tc-close','tm-back','buff-close'])assert.ok(g.includes('"'+id+'"]'),id);
    assert.ok(g.includes('t.onclick=()=>b.click()'),'右上角按鈕等於按底部那顆');assert.ok(g.includes('if(t.hidden!==!need)t.hidden=!need'),'只在需要捲動時顯示');
    const css=require('fs').readFileSync(require('path').join(__dirname,'..','src','extra.css'),'utf8');assert.ok(css.includes('.panel>.go2.topback[hidden]{display:none}'))});
  await test('士氣列顯示隊友攻擊加成：士氣 5＝±0%、每點 8%，和實際倍率一致',async()=>{
    const c=fixture();for(const [m,p] of [[0,-40],[3,-16],[5,0],[8,24],[10,40]]){c.run('morale='+m);assert.equal(c.run('moralePct()'),p);assert.equal(Math.round((c.run('moraleMult()')-1)*100),p)}
    assert.ok(g.includes('class="mor-pct'),'士氣列有加成文字');assert.ok(g.includes('士氣影響隊友的普通攻擊'),'規則頁有說明')});
  await test('戰鬥選單多了返回大廳也不出捲軸：寬螢幕道具與返回並排、雙欄指令多時改三欄、矮螢幕收緊',async()=>{
    const css=require('fs').readFileSync(require('path').join(__dirname,'..','src','battle-responsive.css'),'utf8');
    assert.ok(g.includes('m.dataset.n=m.querySelectorAll(".mi").length'),'選單記下指令數');
    assert.ok(css.includes('#menu .mi[data-cmd="more"]{float:left')&&css.includes('#menu .mi[data-cmd="leave"]{float:right'),'道具與返回大廳並排');
    assert.ok(css.includes('#game #menu[data-n="8"]{grid-template-columns:repeat(3,minmax(0,1fr))}'),'雙欄超過 6 個改三欄');
    assert.ok(css.includes('{#menu{max-height:60%}}'),'單欄選單高度上限 60%')});
  console.log(passed+' 項 12-09 規則調整測試通過');
})().catch(e=>{console.error(e);process.exit(1)});
