const {chromium}=require('playwright'),assert=require('node:assert/strict'),sharp=require('sharp')
;(async()=>{const b=await chromium.launch({channel:'msedge'})
try{
const p=await b.newPage(),errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
await p.goto(require('url').pathToFileURL(require('path').resolve('神兵覺醒.html')).href)
const ev=code=>p.evaluate(code),snap=async name=>{await p.waitForTimeout(320);await sharp(await p.screenshot({fullPage:true})).resize({width:760,withoutEnlargement:true}).png().toFile('../outputs/relic-'+name+'.png')}
for(const [width,height] of [[390,844],[820,1180],[1024,768],[1366,768]]){
await p.setViewportSize({width,height});await snap('home'+width)
console.log(width,await ev('[document.body.scrollWidth,document.body.scrollHeight]'))
}
console.log(await ev('[quiz.length,quiz.every(a=>a.length===6),FX]'))
await p.getByText('挑戰牛魔王',{exact:true}).click()
for(const [width,height] of [[390,844],[820,1180],[1024,768],[1366,768]]){
await p.setViewportSize({width,height})
assert.ok(await p.evaluate(()=>{
const center=sel=>{const box=document.querySelector(sel).getBoundingClientRect();return box.x+box.width/2}
return [...document.querySelectorAll('.actors img')].every(x=>getComputedStyle(x).scale==='none') && ['.player','.ally','.hud>div:first-child'].every(x=>center(x)>innerWidth/2)&&
['.foe','.minion','.hud>div:last-child'].every(x=>center(x)<innerWidth/2)
}), '敵左我右 '+width)
}
await snap('fight')
await ev('answer(1)');await p.waitForTimeout(1000);await snap('result')
await ev('next();answer(1);next();answer(1);next()')
await snap('cards')
await p.reload()
await ev('battle();choose(r.options[0])')
await p.setViewportSize({width:390,height:844});await ev('answer(2)');await snap('phone')
assert.deepEqual(errors,[])
}finally{await b.close()}})()
