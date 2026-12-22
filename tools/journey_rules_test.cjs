// 使用正式存檔合併程式，在記憶體內模擬兩台裝置。
const assert=require('node:assert/strict'),fs=require('node:fs')
const source=fs.readFileSync('tools/battle_rules_test.cjs','utf8').split('const pc=')[0]
const fixture=new Function('require',source+'\nreturn fixture;')(require)
const c=fixture()
c.crypto=require('node:crypto').webcrypto
const run=c.run
run('saveDefaults();save.dan=20;save.caught={yin:1,xiong:1,te:1}')
for(let r=0;r<4;r++){
 c.route=r
 run('jrState().trip={r:route,ids:["yin","xiong","te"],uid:jrToken(),steps:[]}')
 assert(run('jrAway("yin")&&!fuParty().includes("yin")&&!fuCleanTeam(["te"]).length'))
 assert.equal(run('jrClaim()'),0)
 run('jrAdvance();globalThis.origin=copyProgress(save);globalThis.base=progressBase(save);jrAdvance();globalThis.remote=copyProgress(save);replaceProgress(origin);jrAdvance()')
 run('replaceProgress(mergeSave(remote,save,base))')
 assert.equal(run('jrState().trip.steps.length'),3)
 run('for(let i=0;i<10;i++)jrAdvance();globalThis.both=copyProgress(save);globalThis.before=progressBase(save)')
 const prev=run('save.dan')
 assert.equal(run('jrClaim()'),2*(r+3))
 assert.equal(run('jrClaim()'),0)
 run('globalThis.claimed=copyProgress(save);replaceProgress(both);jrClaim();save.dan+=4;replaceProgress(mergeSave(claimed,save,before))')
 assert.equal(run('save.dan'),prev+2*(r+3)+4)
 assert.equal(run('jrState().loot[route]'),1)
 assert(!run('jrState().trip'))
 assert(run('fuParty().includes("te")'))
 run('replaceProgress(mergeSave(save,both,before))')
 assert(!run('jrState().trip'))
}
run('jrState().aid={seq:1,uid:"A",id:"wk"};globalThis.start=progressBase(save);jrState().aid.spent="first";globalThis.first=copyProgress(save);jrState().aid.spent="second";replaceProgress(mergeSave(first,save,start))')
assert.equal(run('jrState().aid.spent'),'first')
run('globalThis.next=copyProgress(save);next.journey.aid={seq:2,uid:"B",id:"ss"};replaceProgress(mergeSave(save,next,start))')
assert.equal(run('jrState().aid.uid'),'B')
run('save.wrongDone=Object.fromEntries(Array.from({length:20},(_,i)=>["q"+i,i+1]));save.wrongDone.alias=1')
assert.equal(run('jrCount()'),20)
for(const id of ['wk','bj','ss','bl']){
 c.hero=id
 assert(run('jrUnlocked(hero)'))
 run('jrState().skins[hero]=true')
 assert(run('unitOf(hero).img.includes("art/journey/")&&unitOf(hero).flip'))
}
// 寶物兌換：3 份換 1 件，滿 5 件不能換，累計序號不減少
for(let r=0;r<4;r++){
 c.route=r
 run('save.journey=jrNew();save.items={};jrState().loot[route]=2')
 assert.equal(run('jrSwap(route)'),false)
 run('jrState().loot[route]=7')
 assert(run('jrSwap(route)'))
 assert.equal(run('save.items[jrGoods[route]]'),1)
 assert.equal(run('jrLeft(jrState(),route)'),4)
 assert.equal(run('jrTotal(jrState())'),7)
 run('save.items[jrGoods[route]]=PILL_MAX')
 assert.equal(run('jrSwap(route)'),false)
 assert.equal(run('jrLeft(jrState(),route)'),4)
}
const both=(loot,extra='')=>run(`save.journey=jrNew();jrState().loot[0]=${loot};save.items={fan:1};globalThis.o=copyProgress(save);globalThis.bs=progressBase(save);
 jrSwap(0);globalThis.rm=copyProgress(save);replaceProgress(o);${extra||'jrSwap(0)'};replaceProgress(mergeSave(rm,save,bs))`)
both(6) // 兩台各換一次，夠換兩件
assert.equal(run('save.items.fan'),3);assert.equal(run('jrLeft(jrState(),0)'),0)
both(4) // 同一批寶物在兩台各換一次，只算一件
assert.equal(run('save.items.fan'),2);assert.equal(run('jrLeft(jrState(),0)'),1)
both(3,'save.dan++') // 只有另一台換過
assert.equal(run('save.items.fan'),2);assert.equal(run('jrLeft(jrState(),0)'),0)
both(3,'save.items.fan--;jrSwap(0)') // 本機用掉一件又重複換
assert.equal(run('save.items.fan'),1);assert.equal(run('jrLeft(jrState(),0)'),0)
run('replaceProgress(mergeSave(save,save,progressBase(save)))')
assert.equal(run('save.items.fan'),1)
console.log('PASS 寶物兌換、持有上限與兩台裝置重複兌換')
console.log('PASS 4 條路線、跨裝置進度、重複領獎、助陣衝突與 4 套歷史造型')
