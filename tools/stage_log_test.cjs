// 每關勝敗記錄（save.sl）測試：node tools/stage_log_test.cjs
// 用實際遊戲程式打完整場戰鬥，確認場數、勝場、答題、答對有累加；再確認雲端衝突合併時取場數較多的一邊。
const fs=require('node:fs'),assert=require('node:assert/strict');
const game=fs.readFileSync('src/game.js','utf8');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const loop=game.slice(game.indexOf('const loop=async()=>{')+'const loop='.length,game.indexOf('const startBattle=async()=>{')).trim().replace(/;$/,'');
const J=(c,e)=>JSON.parse(c.run('JSON.stringify('+e+')'));
let pass=0;const test=async(name,fn)=>{await fn();pass++;console.log('通過：'+name)};
function setup(c,P,stageId){let s=12345;c.Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
  Object.assign(c,{P,SID:stageId});
  c.run(`update=()=>{if(foes[target]&&foes[target].hp<=0){const i=foes.findIndex(f=>f.hp>0);if(i>=0)target=i}};
    ask=async(q,label)=>{shuffle(q.a.slice());const ok=Math.random()<P;stats.asked++;if(ok){stats.right++;if(inBattle)sfGain(label)}else stats.wrongs.push(q);return ok};
    playerTurn=async()=>{if(round>200)throw Error('round cap');party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});
      update();boost=0;menuMode='main';resolveTurn=()=>{};cmdOn=true;await act(energy>=3?'spc':'skill')};
    save.tut={skip:1,sfskip:1};save.sf={eq:'',dao:{},on:[]};
    EASY=[];MED=[];HARD=[];LORE={};pools={e:[],m:[],h:[]};
    for(const list of [EASY,MED,HARD])for(let i=0;i<40;i++)list.push({q:'測試'+i,a:['a','b','c','d'],t:'',x:'',noBook:true});
    stage=STAGES.find(s=>s.id===SID);pickMain='wk';pickAllies=['bj','ss','bl'];lastResult=null;
    const realLoop=${loop};loop=()=>{globalThis.battlePromise=realLoop()};`)}
const play=async c=>{await c.run('startBattle()');await c.battlePromise;return J(c,'({r:lastResult.r,asked:stats.asked,right:stats.right,sl:save.sl})')};
(async()=>{
  await test('舊存檔沒有 sl 時補成空物件',async()=>{const c=fixture();c.run('delete save.sl;saveDefaults()');assert.deepEqual(J(c,'save.sl'),{})});
  await test('打完一場：場數 1、勝場依結果、答題與答對等於本場',async()=>{const c=fixture();setup(c,.9,1);const a=await play(c);
    assert.deepEqual(a.sl['1'],[1,a.r==='win'?1:0,a.asked,a.right]);assert.ok(a.asked>0)});
  await test('同一關再打一場會累加，輸的場次只加場數',async()=>{const c=fixture();setup(c,.9,1);const a=await play(c);
    c.run('stage=STAGES.find(s=>s.id===1);lastResult=null');const b=await play(c);
    assert.equal(b.sl['1'][0],2);assert.equal(b.sl['1'][1],(a.r==='win')+(b.r==='win'));assert.equal(b.sl['1'][2],a.asked+b.asked);assert.equal(b.sl['1'][3],a.right+b.right)});
  await test('答對率很低也會記下敗場',async()=>{const c=fixture();setup(c,0,32);const a=await play(c);assert.equal(a.r,'lose');assert.deepEqual(a.sl['32'].slice(0,2),[1,0])});
  await test('雲端衝突合併：每關取場數較多的一邊，另一邊獨有的關卡保留',async()=>{const c=fixture();
    c.l=JSON.parse(c.run('JSON.stringify(save)'));c.l.sl={'1':[3,2,30,25],'5':[1,0,8,4]};c.r={sl:{'1':[5,3,50,40],'t1':[2,1,20,12]}};
    const m=J(c,'mergeSave(r,l).sl');assert.deepEqual(m,{'1':[5,3,50,40],'5':[1,0,8,4],'t1':[2,1,20,12]})});
  await test('合併時對方是舊存檔（沒有 sl）不會出錯',async()=>{const c=fixture();c.l=JSON.parse(c.run('JSON.stringify(save)'));delete c.l.sl;c.r={};assert.deepEqual(J(c,'mergeSave(r,l).sl'),{})});
  console.log(`\n${pass} 項每關勝敗記錄測試通過`);
})().catch(e=>{console.error(e);process.exitCode=1});
