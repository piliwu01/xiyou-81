const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs")
const file="outputs/journey-check-"+process.pid+".html"
;(async()=>{
 const b=await chromium.launch({channel:"msedge",headless:true})
 try{
 fs.mkdirSync("outputs",{recursive:true})
 const html=fs.readFileSync("public/index.html","utf8").replace("<head>",'<head><base href="../public/">')
 fs.writeFileSync(file,html.replace('if(FAST){$("titlescr").classList.remove("on");openMap()}',`if(FAST){
 window.check=code=>eval(code)
 $("titlescr").classList.remove("on")
 save.tut={skip:true,featskip:true,sfskip:true,prologue:true}
 for(const k of Object.keys(TUT))save.tut[k]=1
 save.wrong={};save.wrongDone={a:1,b:2,c:3,d:4,old:4}
 EASY=[{q:"測試題",a:["甲","乙","丙","丁"]}]
 addWrong(EASY[0])
 save.caught={yin:true,xiong:true,te:true,bai:true}
 pickAllies=save.lastAllies=["yin","ss","bl"]
 openLobby()
 }`))
 for(const [width,height] of [[390,844],[1366,768],[820,1180],[1920,1080],[844,390]]){
 const p=await b.newPage({viewport:{width,height},hasTouch:width<1000})
 const errors=[]
 p.on('pageerror',e=>{console.error(e);errors.push(e)})
 await p.route('https://**/*',r=>r.abort())
 p.setDefaultTimeout(3200)
 await p.goto(require('url').pathToFileURL(file).href+'?fast')
 const run=s=>p.evaluate(s=>window.check(s),s)
 const shot=n=>p.screenshot({path:'outputs/journey-live-'+width+'-'+n+'.jpg'})
 const click=k=>p.click('[data-act="'+k+'"]')
 await shot("lobby")
 await p.click('[data-go="journey"]')
 await shot("home")
 await click("trip")
 assert.equal(await p.locator('[data-act="pick:yin"]').count(),0)
 for(const id of ["xiong","te","bai"])await click("pick:"+id)
 await click("send")
 assert.equal(await run('fuParty().includes("te")'),false)
 await click("heart")
 assert.equal(await run("jrCount()"),4)
 await click("correct")
 await p.locator("#q-o .opt").filter({hasText:"甲"}).click()
 await p.waitForFunction(()=>check("jrCount()===5"))
 await shot("heart")
 assert.equal(await run("unitOf('bj').img"),"art/journey/0.webp")
 await click("home");await click("trip")
 for(let i=0;i<2;i++){
  await click("practice")
  await p.locator("#q-o .opt").filter({hasText:"甲"}).click()
 }
 await p.click('[data-act^="claim:"]')
 assert.equal(await run("jrState().loot[0]"),1)
 assert.equal(await run("fuParty().includes('te')"),true)
 await click("map")
 await p.click("#jr-map")
 assert.equal(await run("journeyUI.meet()"),false)
 await run(`cloud.on=true;cloud.owner=1;cloud.user={id:1,className:'A',role:'student'};cloud.base=progressBase(save);
 window.fetch=async path=>({status:200,ok:true,json:async()=>path.includes("encounter")?{peer:{name:'<同學>',team:['ss','wk','yin','fu1']}}:{version:cloud.version+1}})
 window.rand=Math.random; Math.random=()=>.19`)
 await run("Math.random=()=>.2")
 assert.equal(await run("journeyUI.meet()"),false)
 await run("Math.random=()=>.19")
 assert.equal(await run("journeyUI.meet()"),true)
 await shot('meet')
 await click("invite:wk")
 await run("Math.random=window.rand")
 assert.equal(await run("journeyUI.meet()"),false)
 await run('stage={trial:true};journeyUI.assist()')
 assert(!await run("jrState().aid.spent"))
 await run('$("map").classList.remove("on");stage=STAGES[0];openTeam()')
 assert((await p.innerText('#tm-note')).includes('同班助陣'))
 await p.click("#tm-go")
 await p.waitForFunction(()=>check('cmdOn'))
 assert(await run('!!jrState().aid.spent&&foes[0].hp<foes[0].max'))
 const hp=await run("foes[0].hp")
 await run("journeyUI.assist()");assert.equal(await run("foes[0].hp"),hp)
 assert.deepEqual(errors,[])
 console.log("PASS",width)
 await p.close()
 }
 }finally{await b.close();fs.unlinkSync(file)}
})()
