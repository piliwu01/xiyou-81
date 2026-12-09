// 覺醒台詞測試：node tools/awake_line_test.cjs
// 2026-12-05 使用者：覺醒台詞要等反叛率降到 0% 才說（有台詞還偷打隊友不合理）。用實際遊戲的 startBattle() 驗證。
const fs=require('node:fs'),assert=require('node:assert/strict');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn','sayOne']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const J=(c,e)=>JSON.parse(c.run('JSON.stringify('+e+')'));
let pass=0;const queue=[];const test=(n,f)=>queue.push([n,f]);
/* mons：帶上場的妖怪；bond：各妖怪的同行勝場；unawakened：沒有魔王卡的妖怪。 */
const run=async({mons,bond={},unawakened=[],sf=''})=>{const c=fixture();c.MONS=mons;c.BOND=bond;c.UNAWAKENED=unawakened;c.SFK=sf;c.run(`loop=()=>{};said=[];sayOne=(t)=>{said.push(t)};
  save.tut={skip:1,sfskip:1};EASY=[];MED=[];HARD=[];for(const l of [EASY,MED,HARD])for(let i=0;i<20;i++)l.push({q:'測'+i,a:['a','b','c','d'],t:'',x:''});
  save.gacha=save.gacha||{};save.gacha.own=save.gacha.own||{};
  for(const id of MONS){save.caught[id]=true;if(!UNAWAKENED.includes(id))save.gacha.own['b-'+id]=1;save.bond[BOSS[id].cy]=BOND[id]??20}
  save.sf={eq:SFK,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,60])),on:[]};
  for(let v=1;v<=8;v++)save.cleared['t'+v]=3;
  stage=STAGES.find(s=>s.id===5);pickMain='wk';pickAllies=[...MONS,'bj'].slice(0,3);
`);
  await c.run('startBattle()');
  return J(c,`(()=>{const mons=party.filter(p=>p.kind==='mon');return {
    rates:mons.map(p=>Math.round(rateOf(p.mid,mons.length,p.mst,sfNow)*100)),
    lines:said.filter(t=>t.startsWith('覺醒・'))
  }})()`);
};
test('帶 1 隻滿星覺醒妖怪：反叛率 0%，開戰說覺醒台詞',async()=>{const r=await run({mons:['baigu']});assert.deepEqual(r.rates,[0]);assert.equal(r.lines.length,1);assert.match(r.lines[0],/白骨精/)});
test('帶 1 隻熟練度 1 星的覺醒妖怪：反叛率 10%，不說',async()=>{const r=await run({mons:['baigu'],bond:{baigu:0}});assert.deepEqual(r.rates,[10]);assert.equal(r.lines.length,0)});
test('帶 2 或 3 隻滿星覺醒妖怪：各為 0%，開戰選 1 隻說',async()=>{
  const mons=['baigu','yinjiao','qingshi'];
  for(const count of [2,3]){const r=await run({mons:mons.slice(0,count)});assert.deepEqual(r.rates,Array(count).fill(0));assert.equal(r.lines.length,1)}
});
test('混合編隊：滿星覺醒、差 1 勝滿星、滿星未覺醒各為 0%、35%、35%',async()=>{
  const r=await run({mons:['baigu','yinjiao','qingshi'],bond:{yinjiao:19},unawakened:['qingshi']});
  assert.deepEqual(r.rates,[0,35,35]);assert.equal(r.lines.length,1);assert.match(r.lines[0],/白骨精/);
});
test('神佛鎮妖只把反叛率壓到 5%，仍不說',async()=>{const c=fixture();const kin=J(c,'(()=>{for(const id of Object.keys(SF_KIN))return [id,SF_KIN[id][0]]})()');
  assert.ok(kin);const r=await run({mons:[kin[0]],bond:{[kin[0]]:0},sf:kin[1]});assert.deepEqual(r.rates,[5]);assert.equal(r.lines.length,0)});
(async()=>{for(const [n,f] of queue){await f();pass++;console.log('通過：'+n)}console.log(pass+' 項覺醒台詞測試通過')})().catch(e=>{console.error(e);process.exit(1)});
