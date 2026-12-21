const fs=require('node:fs'),assert=require('node:assert/strict')
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8')
const fixture=new Function('require',tests.slice(0,tests.indexOf('const pc='))+'\nreturn fixture;')(require)
const c=fixture(),run=c.run
run(`
 save.caught=Object.fromEntries(STAGES.map(t=>[t.boss,true]))
 save.fusion={own:Object.fromEntries(fuAll.map(t=>[t.id,1])),rare:{},known:{},miss:{}}
 globalThis.train=(id,n)=>{
  save.bond[BOSS[id].cy]=(Math.min(n,3)-1)*BOND_PER
  save.gacha.own['b-'+id]=n===4?1:0
 }
 globalThis.setStars=(id,n)=>{
  const t=fuMap.get(id)
  if(t){setStars(t.a,n);setStars(t.b,n)}else train(id,n)
 }
 globalThis.pct=(id,n)=>riskPercent(rateOf(id,n,unitOf(id).mst,''))
`)
let cases=0
for(let i=0;i<24;i++)for(let a=1;a<=4;a++)for(let b=1;b<=4;b++){
 run(`setStars(fuAll[${i}].a,${a}); setStars(fuAll[${i}].b,${b})`)
 for(const n of [1,2,3]){
 const low=Math.min(a,b)
 assert.equal(run(`pct('fu${i}',${n})`),low===4?0:15*n-5*(low-1))
 cases++
 }
}
run("setStars('fu22',4);train('honghai',1);train('huangfeng',2);save.bond[unitOf('fu0').cy]=20;pickAllies=['fu0','bj','ss']")
const base=run("JSON.stringify(unitOf('fu0'))")
assert.equal(run("pct('fu0',1)"),15)
assert.equal(run("pct('fu22',1)"),15)
assert.match(run('fuInfo(fuAll[0])'),/反叛按 1 星計算・本隊 15%/)
run("train('honghai',2)")
assert.equal(run("pct('fu0',1)"),10)
assert.equal(run("pct('fu22',1)"),10)
assert.equal(run("JSON.stringify(unitOf('fu0'))"),base)
run("train('honghai',4);train('huangfeng',4)")
assert.equal(run("pct('fu22',3)"),0)
run("train('honghai',1);save.fusion.rare.fu0=1;save.sf.on=['taibai-2'];save.sf.dao.taibai=60")
assert.equal(run("pct('fu0',1)"),7.5)
run("save.sf.on=[];party=[main,unitOf('fu0')];party[1].hp=party[1].max;globalThis.hpBefore=main.hp")
c.Math.random=()=>.12
;(async()=>{
 await run('allyTurn(party[1])')
 assert(run('main.hp<hpBefore'))
 run("train('honghai',2);globalThis.hpAfter=main.hp")
 await run('allyTurn(party[1])')
 assert(run('main.hp===hpAfter'))
 console.log(cases,'rates OK; live updates, emperor, stats, shiny, Taibai, 12% action threshold OK')
})()
