const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
;(async()=>{const b=await chromium.launch({channel:'msedge'})
try{
const p=await b.newPage(),errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.goto(require('url').pathToFileURL(require('path').resolve('神兵覺醒.html')).href)
const click=t=>p.getByRole('button',{name:t,exact:true}).first().click({timeout:2500})
await click('試聽')
for(let h of ['孫悟空','豬八戒','沙悟淨','白龍馬']){
 await click(h)
 for(let row of await p.locator('.track').all())for(let button of await row.locator('button').all()){
 await button.click();assert.ok(await p.evaluate(()=>playing.size>0&&ctx.state==='running'))}
}
await click('停止試聽');assert.equal(await p.evaluate(()=>playing.size),0)
await p.setViewportSize({width:390,height:844})
await p.screenshot({path:'../outputs/relic-studio.png'})
assert.ok(await p.evaluate(()=>dlg.scrollWidth<=dlg.clientWidth))
await p.locator('input').first().fill('61');await click('靜音');await click('覺醒')
assert.equal(await p.evaluate(()=>playing.size),0)
await p.reload();assert.ok(await p.evaluate(()=>db.mute&&db.sfx===61))
await click('試聽');await click('取消靜音');await click('✕')
await click('挑戰牛魔王')
await p.evaluate(()=>answer(1))
assert.ok(await p.evaluate(()=>playing.size>0))
assert.deepEqual(errors,[])
const out=await p.evaluate(async()=>{
 const rate=24000,time=4.65
 ctx=new OfflineAudioContext(2,rate*time*12,rate)
 master=ctx.createGain();master.gain.value=.72
 const limiter=ctx.createDynamicsCompressor()
 limiter.threshold.value=-10;limiter.ratio.value=6;limiter.attack.value=.003
 master.connect(limiter);limiter.connect(ctx.destination)
 db.sfx=72
 for(let j=0;j<12;j++)for(let aw of [false,true])mix(score(j,aw).map(([k,t,...v])=>[k,t+time*j+(aw?1.55:0),...v]))
 const buf=await ctx.startRendering(),res=[]
 for(let j=0;j<12;j++){
 const chunk=[]
 for(let ch=0;ch<2;ch++){
 let a=buf.getChannelData(ch).slice(Math.round(j*time*rate),Math.round((j+1)*time*rate))
 for(let part of [a.slice(0,rate*1.55),a.slice(rate*1.55)]){
 let peak=part.reduce((m,v)=>Math.max(m,Math.abs(v)),0)
 if(!(peak>.04&&peak<1))throw Error('peak '+j+' '+peak)
 }
 chunk.push(Array.from(a,v=>Math.round(v*32767)))
 }
 res.push(chunk)
 }
 return res
})
for(let [i,[l,r]] of out.entries()){
let x=Buffer.alloc(44+l.length*4)
x.write('RIFF');x.writeUInt32LE(x.length-8,4);x.write('WAVEfmt ',8);x.writeUInt32LE(16,16);x.writeUInt16LE(1,20);x.writeUInt16LE(2,22);x.writeUInt32LE(24000,24);x.writeUInt32LE(96000,28);x.writeUInt16LE(4,32);x.writeUInt16LE(16,34);x.write('data',36);x.writeUInt32LE(x.length-44,40)
for(let j=0;j<l.length;j++){x.writeInt16LE(l[j],44+4*j);x.writeInt16LE(r[j],46+4*j)}
fs.writeFileSync('../outputs/relic-originals/check'+i+'.wav',x)
}
console.log('24 stereo cues OK')
}finally{await b.close()}})()
