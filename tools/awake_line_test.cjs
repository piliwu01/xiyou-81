// 覺醒台詞測試：node tools/awake_line_test.cjs
// 2026-12-05 使用者：覺醒台詞要等反叛率降到 0% 才說（有台詞還偷打隊友不合理）。用實際遊戲的 startBattle() 驗證。
const fs=require('node:fs'),assert=require('node:assert/strict');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn','sayOne']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const J=(c,e)=>JSON.parse(c.run('JSON.stringify('+e+')'));
let pass=0;const queue=[];const test=(n,f)=>queue.push([n,f]);
/* mons：帶上場的妖怪；full：熟練度滿 3 星；sf：加持的神佛 */
const run=async({mons,full=true,sf=''})=>{const c=fixture();c.MONS=mons;c.FULL=full;c.SFK=sf;c.run(`loop=()=>{};said=[];sayOne=(t)=>{said.push(t)};
  save.tut={skip:1,sfskip:1};EASY=[];MED=[];HARD=[];for(const l of [EASY,MED,HARD])for(let i=0;i<20;i++)l.push({q:'測'+i,a:['a','b','c','d'],t:'',x:''});
  save.gacha=save.gacha||{};save.gacha.own=save.gacha.own||{};
  for(const id of MONS){save.caught[id]=true;save.gacha.own['b-'+id]=1;save.bond[BOSS[id].cy]=FULL?30:0}
  save.sf={eq:SFK,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,60])),on:[]};
  for(let v=1;v<=8;v++)save.cleared['t'+v]=3;
  stage=STAGES.find(s=>s.id===5);pickMain='wk';pickAllies=['bj',...MONS].slice(0,3);
`);
  await c.run('startBattle()');return J(c,'said.filter(t=>t.startsWith("覺醒・"))')};
test('帶 1 隻妖怪、熟練度 3 星＋覺醒星：反叛率 0%，開戰說覺醒台詞',async()=>{const r=await run({mons:['baigu']});assert.equal(r.length,1);assert.match(r[0],/白骨精/)});
test('帶 1 隻妖怪、熟練度 1 星＋覺醒星：反叛率 10%，不說',async()=>{assert.equal((await run({mons:['baigu'],full:false})).length,0)});
test('帶 2 隻覺醒妖怪、都滿星：反叛率各 15%，不說',async()=>{assert.equal((await run({mons:['baigu','yinjiao']})).length,0)});
test('神佛鎮妖只把反叛率壓到 5%，仍不說',async()=>{const c=fixture();const kin=J(c,'(()=>{for(const id of Object.keys(SF_KIN))return [id,SF_KIN[id][0]]})()');
  if(!kin)return;assert.equal((await run({mons:[kin[0]],full:false,sf:kin[1]})).length,0)});
(async()=>{for(const [n,f] of queue){await f();pass++;console.log('通過：'+n)}console.log(pass+' 項覺醒台詞測試通過')})().catch(e=>{console.error(e);process.exit(1)});
