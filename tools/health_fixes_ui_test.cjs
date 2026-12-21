const assert=require('node:assert/strict'),fs=require('node:fs')
const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
 fs.mkdirSync('outputs',{recursive:true})
 const html=fs.readFileSync('public/index.html','utf8').replace('if(FAST){$("titlescr").classList.remove("on");openMap()}',`if(FAST){
 window.check=code=>eval(code)
 $("titlescr").classList.remove("on")
 save.tut={skip:1,sfskip:1,prologue:1}
 for(const k of Object.keys(TUT))if(!k.startsWith("journey"))save.tut[k]=1
 save.caught={yin:true,xiong:true,te:true}
 EASY=[{q:"測試題",a:["甲","乙","丙","丁"]}]
 openLobby()
 }`)
 for(const [width,height] of [[390,844],[1366,768],[820,1180],[1920,1080],[844,390]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<1000})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',r=>{
   const u=new URL(r.request().url())
   if(u.host!=='game.test')return r.abort()
   if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html})
   if(u.pathname.startsWith('/api/'))return r.fulfill({status:401,json:{}})
   return r.fulfill({path:'public'+decodeURIComponent(u.pathname)})
  })
  p.setDefaultTimeout(4200)
  await p.goto('http://game.test/?fast')
  const run=s=>p.evaluate(s=>check(s),s)
  const shot=s=>p.screenshot({path:'outputs/health-fixes-'+width+'-'+s+'.jpg'})
  const click=k=>p.click('[data-act="'+k+'"]')
  await p.click('[data-go="journey"]')
  for(const [k,name] of [['heart','心魔降臨'],['trip','妖怪遠征隊'],['peer','同班偶遇']]){
   await click(k)
   await p.waitForSelector('#coach.on')
   assert.equal(await p.innerText('#co-t'),name)
   await shot(k)
   await p.click('#co-ok')
   await click('home');await click(k)
   assert.equal(await p.locator('#coach.on').count(),0)
   await click('home')
  }
  await run('delete save.tut.journeyHeart;delete save.tut.journeyTrip')
  await click('heart');await p.click('#co-skip');await click('home');await click('trip')
  assert.equal(await p.locator('#coach.on').count(),0)
  await click('home');await click('lobby');await p.click('#lb-help');await p.click('#hp-tutorials')
  for(const title of ['心魔降臨','妖怪遠征隊','同班偶遇']){
   await p.locator('#hp-page summary').filter({hasText:title}).first().click()
  }
  await run('$("help").classList.remove("on");stage=STAGES[4];openTeam()')
  await p.click('#tm-go')
  await p.waitForFunction(()=>check('cmdOn'))
  await run('endBattle("lose")')
  assert.equal(await p.locator('.loss-tip').count(),0)
  await p.click('#e-retry');await p.click('#tm-go')
  await p.waitForFunction(()=>check('cmdOn'))
  await run('endBattle("lose")')
  assert.match(await p.innerText('.loss-tip'),/山貓醫妖/)
  assert(await p.locator('.loss-tip').evaluate(el=>el.getBoundingClientRect().top>=0))
  await shot('loss')
  await p.click('#e-retry')
  await p.waitForSelector('#team.on')
  if(width===390){
   await p.waitForTimeout(450) // 等結算排定的存檔完成，再模擬登入
   await run(`$("team").classList.remove("on");pickMain='wk';pickAllies=['bj','ss','bl'];save.lastAllies=pickAllies.slice();save.caught={yin:true,xiong:true,te:true};journeyUI.home();cloud.on=true;cloud.owner=1;cloud.user={id:1,className:"A",role:"student"};cloud.base=progressBase(save);
    window.fetch=async()=>{throw Error("offline")}`)
   await click('trip')
   const send=async()=>{for(const k of ['yin','xiong','te'])await click('pick:'+k);await click('send')}
   await send()
   await p.getByText(/尚未派遣/).waitFor()
   assert(!await run('jrState().trip'))
   await run(`cloud.attempt=null;window.n=0;
    window.fetch=async()=>++window.n===1?{status:409,ok:false,json:async()=>({save:{version:2,data:{...save,journey:{...jrState(),trip:{uid:"other",r:1,ids:["yin","xiong","te"],steps:["one"]}}}}})}:{status:200,ok:true,json:async()=>({version:3})}`)
   await send()
   await p.getByText(/另一台裝置已派隊前往通天河/).waitFor()
   assert.equal(await run('jrState().trip.steps.length'),1)
   await shot('conflict')
  }
  assert.deepEqual(errors,[])
  console.log('PASS',width)
  await p.close()
 }
 }finally{await b.close()}
})()
