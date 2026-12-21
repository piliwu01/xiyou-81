const assert=require('node:assert/strict'),{chromium}=require('playwright'),{pathToFileURL}=require('node:url')
const url=pathToFileURL('public/index.html').href+'?go=lobby'
;(async()=>{
 const browser=await chromium.launch({channel:'msedge'})
 try{
 for(const [width,height] of [[1366,768],[390,844],[360,740],[844,390]]){
 const p=await browser.newPage({viewport:{width,height}})
 p.setDefaultTimeout(3500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('https://**/*',r=>r.abort())
 const enter=async()=>{await p.goto(url);await p.click('[data-go="fusion"]')}
 const put=(unlock,skip=false)=>p.evaluate(([unlock,skip])=>localStorage.setItem('xiyou-ch1-v1',JSON.stringify({cleared:unlock?{t1:1}:{},tut:{lobby:1,featskip:skip}})),[unlock,skip])
 const saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('xiyou-ch1-v1')).tut)
 await p.goto(url);await put(false);await enter()
 assert.equal(await p.isVisible('#coach'),false)
 assert(!(await saved()).fusion)
 await put(true);await enter()
 assert.equal(await p.innerText('#co-t'),'乾坤煉妖爐')
 const text=await p.innerText('#co-d')
 assert.match(text,/查配方.*已收服.*答對.*加入隊伍.*較低.*覺醒星.*不必重煉/)
 assert.equal(await p.innerText('#co-skip'),'跳過畫面說明')
 assert.equal(await p.locator('#coach').evaluate(el=>getComputedStyle(el).maskImage),'none')
 await p.screenshot({path:'outputs/fusion-tutorial-'+width+'.jpg'})
 assert(await p.evaluate(()=>['co-ok','co-skip'].every(id=>{
 const el=document.getElementById(id),r=el.getBoundingClientRect()
 return el===document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
 })),width+' buttons hidden')
 await p.click('#co-ok');assert((await saved()).fusion)
 await enter();assert.equal(await p.isVisible('#coach'),false)
 await p.click('[data-f="back"]');await p.click('#lb-help');await p.click('#hp-tutorials')
 await p.click('#hp-page summary:has-text("乾坤煉妖爐")')
 assert.equal(await p.locator('#hp-page details[open] p').innerText(),text)
 await put(true);await enter();await p.click('#co-skip')
 assert.equal((await saved()).featskip,1)
 await put(true,true);await enter();assert.equal(await p.isVisible('#coach'),false)
 assert.deepEqual(errors,[])
 console.log(width,height,'PASS')
 await p.close()
 }
 }finally{await browser.close()}
})()
