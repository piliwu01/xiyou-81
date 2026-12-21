const fs=require('node:fs'),assert=require('node:assert/strict')
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8')
const fixture=new Function('require',tests.slice(0,tests.indexOf('const pc='))+'\nreturn fixture;')(require)
const c=fixture()
c.run(`
 globalThis.setupFu=()=>{
 save.cleared.t1=1;save.caught=Object.fromEntries(STAGES.map(s=>[s.boss,true]))
 EASY=Array.from({length:8},(_,i)=>({q:'題'+i,a:['甲','乙','丙','丁']}));MED=[];HARD=[]
 globalThis.calls=0;ask=async()=>{calls++;return true}
 }
 setupFu()
`)
;(async()=>{
 const run=c.run
 c.setTimeout=fn=>fn();c.Math.random=()=>.95
 await run('fuStart(fuAll[22])')
 assert.equal(c.calls,0)
 for(let i=0;i<24;i++){
 const before=c.calls
 await run('fuStart(fuAll['+i+'])')
 assert.equal(c.calls-before,run('fuAll['+i+'].total'))
 assert.equal(run('save.fusion.own.fu'+i),1)
 }
 assert.equal(run('saveSummary().caught'),32)
 assert.equal(run('fuOwned().length'),24)
 assert.equal(run('fuSh("fu0")'),false)
 run('save.fusion.own.fu0=9')
 await run('fuStart(fuAll[0])')
 assert(run('fuSh("fu0")'))
 run('ask=async()=>false;save.fusion.own.fu0=10')
 await run('fuStart(fuAll[0])')
 assert.equal(run('save.fusion.own.fu0'),10)
 run('delete save.caught.honghai;setupFu();delete save.caught.honghai')
 const count=c.calls;await run('fuStart(fuAll[0])');assert.equal(count,c.calls)
 console.log('24 recipes, second fusion, pity, failure, missing parent, capture score OK')
})()
