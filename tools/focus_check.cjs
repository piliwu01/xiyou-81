const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
const file="outputs/focus-"+process.pid+".html"
;(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true})
try{
fs.mkdirSync('outputs',{recursive:true})
const html=fs.readFileSync('public/index.html','utf8').replace('<head>','<head><base href="../public/">')
fs.writeFileSync(file,html.replace('if(FAST){$("titlescr").classList.remove("on");openMap()}',`if(FAST){
 window.check=code=>eval(code)
 $("titlescr").classList.remove("on")
 save.tut={skip:true,featskip:true,sfskip:true,prologue:true}
 for(const k of Object.keys(TUT))save.tut[k]=1
 stage=STAGES[0];$("stage").style.backgroundImage="url("+stage.bg+")"
 openTeam()
}`))
for(const [width,height] of [[1366,768],[390,844]]){
 const p=await b.newPage({viewport:{width,height},hasTouch:width===390})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('https://**/*',r=>r.abort())
 p.setDefaultTimeout(4000)
 await p.goto(require('url').pathToFileURL(file).href+'?fast')
 const run=s=>p.evaluate(s=>window.check(s),s)
 await p.click('#tm-go')
 await p.waitForFunction(()=>check('cmdOn'))
 const id=await run('foes.find(x=>x.mini).id')
 const sel='#u-'+id
 if(width===390)await p.tap(sel);else await p.click(sel)
 assert.equal(await run('foes[target].id'),id)
 await run('setCmd(false);Math.random=()=>.75;allyTurn(allies[0])')
 assert(await run('foes.find(x=>x.mini).hp<foes.find(x=>x.mini).max&&foes[0].hp===foes[0].max'))
 await run('foes.filter(x=>x.mini).forEach(x=>{x.dead=true;x.hp=0;elOf(x).classList.add("down")});update();callMini()')
 await run("callMini()")
 assert(await run('foes.filter(x=>x.mini&&x.hp>0&&!elOf(x).classList.contains("down")).length===1'))
 await p.screenshot({path:'outputs/集火召回-'+width+'.jpg'})
 assert.deepEqual(errors,[])
 console.log('PASS',width)
 await p.close()
}
}finally{await b.close();fs.unlinkSync(file)}
})()
