// 戰術選單：四個按鈕含說明、版面、點選後沿用到下一場與重新開啟。需要 playwright 與 Edge。
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
 fs.mkdirSync('outputs',{recursive:true})
 const html=fs.readFileSync('public/index.html','utf8').replace('if(FAST){$("titlescr").classList.remove("on");openMap()}',`if(FAST){
 window.check=code=>eval(code);$("titlescr").classList.remove("on")
 for(const k of Object.keys(TUT))save.tut[k]=1
 Object.assign(save.tut,{skip:1,sfskip:1,featskip:1,prologue:1})
 EASY=[{q:"測試題",a:["甲","乙","丙","丁"]}]
 }`)
 for(const [width,height] of [[390,844],[360,740],[844,390],[820,1180],[1366,768],[1920,1080]]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<1000}),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(8000)
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.host!=='game.test')return r.abort();if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});if(u.pathname.startsWith('/api/'))return r.fulfill({status:404,json:{}});const f='public'+decodeURIComponent(u.pathname);return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404})})
  const run=s=>p.evaluate(s=>check(s),s)
  const start=async()=>{await run('document.querySelectorAll(".ov.on").forEach(e=>e.classList.remove("on"));stage=STAGES[0];openTeam()');await p.click('#tm-go');await p.waitForFunction(()=>check('cmdOn'))}
  const menu=async()=>{await p.click('#menu [data-cmd=more]');await p.click('#menu [data-cmd=tac]')}
  await p.goto('http://game.test/?fast');await start();await menu()
  assert.deepEqual(await p.locator('#menu [data-tac] span').evaluateAll(e=>e.map(x=>x.textContent)),['全力進攻隊友攻擊 ×1.3／我方受傷 ×1.2','專心破盾隊友先打妖氣盾','保護我我方受傷 ×0.8','集火隊友跟隨悟空目前目標'])
  assert.equal(await p.locator('#menu [data-tac][aria-pressed=true]').getAttribute('data-tac'),'foc')
  const bad=await p.evaluate(()=>{const m=document.getElementById('menu').getBoundingClientRect();return [...document.querySelectorAll('#menu [data-tac]')].flatMap(b=>{const r=b.getBoundingClientRect(),s=b.querySelector('small'),q=document.createRange();q.selectNodeContents(s);const t=q.getBoundingClientRect();return [t.right>r.right-3&&'說明超出按鈕 '+s.textContent+' '+Math.round(t.right-r.right),(r.left<-1||r.right>innerWidth+1)&&'按鈕出界',t.height>24&&'說明換行'].filter(Boolean)})})
  const m=await p.evaluate(()=>{const e=document.getElementById('menu');return [e.scrollHeight,e.clientHeight]})
  await p.screenshot({path:'outputs/tactic-'+width+'.jpg',type:'jpeg'})
  console.log(width,m.join('/'),bad)
  assert.deepEqual(bad,[])
  await p.click('#menu [data-tac=brk]');assert.equal(await run('tactic'),'brk')
  await run('endBattle("lose")');await start();assert.equal(await run('tactic'),'brk')
  await p.reload();await start();assert.equal(await run('tactic'),'brk')
  await menu();assert.equal(await p.locator('#menu [data-tac][aria-pressed=true]').getAttribute('data-tac'),'brk')
  assert.deepEqual(errors,[]);console.log('PASS',width);await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
