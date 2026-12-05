// 神佛開光、師徒真身測試：node tools/zhen_lit_test.cjs
// 2026-12-05 使用者選推薦方案：開光＝加持時打贏一場道行額外 +2；真身＝血量攻擊 +5%、當主角開戰能量 +1。用實際遊戲的 startBattle()／sfSettle() 驗證。
const fs=require('node:fs'),assert=require('node:assert/strict');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn','sayOne']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const J=(c,e)=>JSON.parse(c.run('JSON.stringify('+e+')'));
let pass=0;const queue=[];const test=(n,f)=>queue.push([n,f]);
const setup=(c,{own=[],main='wk',sf='',dao=0})=>{c.OWN=own;c.MAIN=main;c.SFK=sf;c.DAO=dao;c.run(`loop=()=>{};sayOne=()=>{};
  save.tut={skip:1,sfskip:1};EASY=[];MED=[];HARD=[];for(const l of [EASY,MED,HARD])for(let i=0;i<20;i++)l.push({q:'測'+i,a:['a','b','c','d'],t:'',x:''});
  save.gacha=save.gacha||{};save.gacha.own={};for(const id of OWN)save.gacha.own[id]=1;
  save.sf={eq:SFK,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,DAO])),on:[]};
  for(let v=1;v<=8;v++)save.cleared['t'+v]=3;
  stage=STAGES.find(s=>s.id===5);pickMain=MAIN;pickAllies=['bj','ss','bl'].filter(x=>x!==MAIN).slice(0,2);`)};
test('沒有師徒卡：沒有真身，數值不變',async()=>{const c=fixture();setup(c,{});const u=J(c,'unitOf("bj")');assert.equal(u.zs,false)});
test('有八戒仙品卡：八戒血量、攻擊約 +5%，標記真身',async()=>{const a=fixture();setup(a,{});const b=fixture();setup(b,{own:['h-bj']});
  const u0=J(a,'unitOf("bj")'),u1=J(b,'unitOf("bj")');assert.equal(u1.zs,true);
  assert.ok(Math.abs(u1.max/u0.max-1.05)<.01,'血量 '+u0.max+'→'+u1.max);assert.ok(Math.abs(u1.atk/u0.atk-1.05)<.03,'攻擊 '+u0.atk+'→'+u1.atk)});
test('悟空真身當主角：開戰能量 2（平常 1）',async()=>{const a=fixture();setup(a,{main:'wk'});await a.run('startBattle()');const b=fixture();setup(b,{own:['h-wk'],main:'wk'});await b.run('startBattle()');
  assert.equal(J(a,'energy'),1);assert.equal(J(b,'energy'),2)});
test('白龍馬真身當主角：開戰能量 3（本來 2，最多 3）',async()=>{const c=fixture();setup(c,{own:['h-bl'],main:'bl'});await c.run('startBattle()');assert.equal(J(c,'energy'),3)});
test('只有隊友有真身：主角開戰能量不變',async()=>{const c=fixture();setup(c,{own:['h-bj'],main:'wk'});await c.run('startBattle()');assert.equal(J(c,'energy'),1);assert.equal(J(c,'party.find(p=>p.id==="bj").zs'),true)});
test('開光：加持中打贏、沒答中難題，道行也 +2',async()=>{const c=fixture();setup(c,{own:['s-taibai'],sf:'taibai'});await c.run('startBattle()');
  c.run('stats.dao=0;sfSettle(true)');assert.equal(J(c,'save.sf.dao.taibai'),2);assert.equal(J(c,'stats.daoLit'),2)});
test('開光：答對累積 3 點＋開光 2 點＝5',async()=>{const c=fixture();setup(c,{own:['s-taibai'],sf:'taibai'});await c.run('startBattle()');c.run('stats.dao=3;sfSettle(true)');assert.equal(J(c,'save.sf.dao.taibai'),5)});
test('開光：打輸不加，答對的也照舊不算',async()=>{const c=fixture();setup(c,{own:['s-taibai'],sf:'taibai'});await c.run('startBattle()');c.run('stats.dao=3;sfSettle(false)');assert.equal(J(c,'save.sf.dao.taibai'),0);assert.equal(J(c,'stats.daoLost'),3)});
test('沒開光：打贏只算答對的道行',async()=>{const c=fixture();setup(c,{sf:'taibai'});await c.run('startBattle()');c.run('stats.dao=0;sfSettle(true)');assert.equal(J(c,'save.sf.dao.taibai'),0)});
test('開光：道行到上限不會超過',async()=>{const c=fixture();setup(c,{own:['s-taibai'],sf:'taibai',dao:59});await c.run('startBattle()');c.run('stats.dao=0;sfSettle(true)');assert.equal(J(c,'save.sf.dao.taibai'),J(c,'Math.min(SF_MAX,61)'))});
(async()=>{for(const [n,f] of queue){await f();pass++;console.log('通過：'+n)}console.log(pass+' 項開光真身測試通過')})().catch(e=>{console.error(e);process.exit(1)});
