const pw=require('playwright'),assert=require('node:assert/strict')
async function test(engine){
const browser=await pw[engine].launch(engine==='chromium'?{channel:'msedge'}:{})
try{
const page=await browser.newPage({...pw.devices['iPad (gen 7)'],viewport:{width:1024,height:768}})
const ev=expr=>page.evaluate(expr),errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
await page.addInitScript(()=>{
 window.live=new Set();window.imgErrors=[]
 const create=URL.createObjectURL.bind(URL),release=URL.revokeObjectURL.bind(URL)
 URL.createObjectURL=o=>{const u=create(o);live.add(u);return u}
 URL.revokeObjectURL=u=>{live.delete(u);release(u)}
 addEventListener('error',e=>{if(e.target.tagName==='IMG'&&e.target.isConnected)imgErrors.push([e.target.className,e.target.src.slice(-8),live.has(e.target.src),r?.f])},true)
})
for(let file of ['../outputs/relic-before-auto.html','神兵覺醒.html'].filter(f=>require('fs').existsSync(f))){
 await page.goto(require('url').pathToFileURL(require('path').resolve(file)).href)
 console.log(engine,file,await ev('[live.size,Math.round(performance.now())]'))
}
assert.ok(await ev('live.size<=10&&!ctx&&pace.level===1'))
await ev('pauseSampling();for(let j=0;j<40;j++)observeFrame(65)')
assert.equal(await ev('pace.level'),2)
await ev('for(let j=0;j<160;j++)observeFrame(16)')
assert.equal(await ev('pace.level'),0)
const click=t=>page.getByRole('button',{name:t,exact:true}).first().click({timeout:4500})
await click('試聽')
await click('覺醒')
await page.waitForTimeout(150)
if(await ev('!!ctx')){
console.log(engine,await ev('[ctx.state,!!hearth,playing.size]'))
assert.ok(await ev("ctx.state==='running'&&hearth&&playing.size>0"))
await click('靜音')
await page.waitForFunction("ctx.state==='suspended'",null,{timeout:3500})
assert.ok(await ev('!hearth&&!playing.size'))
await click('取消靜音');await click('✕')
await click('挑戰牛魔王')
assert.ok(await ev('!hearth'))
await ev('answer(1)')
await page.waitForTimeout(100)
await ev("dispatchEvent(new Event('pagehide'))")
await page.waitForFunction("ctx.state==='suspended'",null,{timeout:3500})
assert.ok(await ev('!playing.size&&!hearth&&!pace.id'))
await ev("dispatchEvent(new Event('pageshow'))")
await page.locator('.bottom button').click()
await page.locator('.answers button').first().click()
await page.waitForTimeout(60)
assert.equal(await ev('ctx.state'),'running')
await page.waitForFunction("ctx.state==='suspended'",null,{timeout:6000})
await ev('r=null;home()')
await page.waitForTimeout(300)
assert.ok(await ev("hearth&&ctx.state==='running'"))
}else{console.log('No audio',await ev('[typeof AudioContext,typeof webkitAudioContext,db.mute]'));assert.equal(engine,'webkit');await click('✕')}
let peak=0,total=0
for(let round=0;round<Number(process.argv[3]||1);round++)for(let j=0;j<12;j++){
 const count=await page.evaluate(async j=>{
 s.h=Math.floor(j/3);s.p[s.h]=j%3
 start(true)
 let n=0
 while(r.f<=10&&n<120){
 if(r.phase==='fight'){answer(1);n++;await new Promise(done=>setTimeout(done,24));next()}
 else if(r.phase==='cards')choose(r.options[0])
 else if(r.phase==='event'){r.hp=180;floor()}
 else if(r.phase==='won'){r.hp=180;advance()}
 else if(r.phase==='lost'){break}
 }
 r=null;home()
 return n
 },j)
 await page.waitForTimeout(285)
 peak=Math.max(peak,await ev('live.size'))
 total+=count;if(j===11)console.log(engine,round,total,peak)
}
await page.waitForTimeout(3200)
console.log(engine,await ev('[playing.size,live.size,imgErrors.slice(0,8),pace.id,!!hearth]'))
assert.ok(total>=180*Number(process.argv[3]||1)&&peak<=10)
assert.ok(await ev('!playing.size&&!imgErrors.length&&!pace.id&&(!ctx||hearth)&&live.size===pictures.size'))
assert.deepEqual(errors,[])
}finally{await browser.close()}
}
test(process.argv[2]||'chromium').catch(e=>{console.error(e);process.exitCode=1})
