// 輪到的角色呼吸 4.5%、其他 1.8%，等比例、腳底不動、換人漸變、動作時停止。需要 playwright 與 Edge。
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
 for(const [width,height,reducedMotion] of [[390,844],[1366,768],[1920,1080],[1366,768,'reduce']]){
  const p=await b.newPage({viewport:{width,height},hasTouch:width<1000,reducedMotion:reducedMotion||'no-preference'}),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000)
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.host!=='game.test')return r.abort();if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});if(u.pathname.startsWith('/api/'))return r.fulfill({status:404,json:{}});const f='public'+decodeURIComponent(u.pathname);return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404})})
  await p.goto('http://game.test/?fast')
  await p.evaluate(()=>check('stage=STAGES[21];openTeam()'));await p.click('#tm-go');await p.waitForFunction(()=>check('cmdOn'))
  await p.waitForTimeout(700)
  // 把動畫停在吸氣最高點，量放大倍率、腳底位移，以及頭頂與名牌的重疊
  const measure=()=>p.evaluate(()=>[...document.querySelectorAll('.u')].map(u=>{
   const i=u.querySelector('.spr img'),a=i.getAnimations().find(x=>x.animationName==='breathe'),now=u.classList.contains('now-ring')
   if(!a)return {id:u.id,now,none:1}
   const t=a.effect.getTiming(),at=k=>{a.currentTime=t.delay+t.duration*(3+k);return i.getBoundingClientRect()}
   a.pause();const x=at(0),y=at(.5),g=document.getElementById('t-'+u.id.slice(2))?.getBoundingClientRect(),s=document.getElementById('stage').getBoundingClientRect()
   return {id:u.id,now,h:y.height/x.height,w:y.width/x.width,foot:y.bottom-x.bottom,grow:+(y.height-x.height).toFixed(1),tag:g&&+(g.bottom-y.top).toFixed(1),out:y.top<s.top-1}
  }))
  let m=await measure()
  if(reducedMotion){assert.ok(m.every(x=>x.none),'減少動態時不應呼吸');console.log('PASS 減少動態');await p.close();continue}
  console.log(width,JSON.stringify(m))
  assert.equal(m.filter(x=>x.now).length,1)
  const verify=m=>{for(const x of m){if(x.none)continue;const want=x.now?1.045:1.018;assert.ok(Math.abs(x.h-want)<.002,x.id+' 幅度 '+x.h);assert.ok(Math.abs(x.h-x.w)<.002,x.id+' 變形');assert.ok(Math.abs(x.foot)<.1,x.id+' 腳底移動');assert.ok(!x.out,x.id+' 出界')}}
  verify(m);await p.screenshot({path:'outputs/turn-breathe-'+width+'.jpg',type:'jpeg',quality:85})
  await p.evaluate(()=>document.querySelectorAll('.u .spr img').forEach(i=>i.getAnimations().forEach(a=>a.play())))
  // 換人：金圈移到另一位後漸變到位，原本那位降回 1.8%
  const mid=await p.evaluate(async()=>{const o=document.querySelector('.u.now-ring'),n=[...document.querySelectorAll('.u:not(.now-ring):not(.foe)')][0];o.classList.remove('now-ring');n.classList.add('now-ring');await new Promise(r=>setTimeout(r,150));return [o,n].map(e=>+getComputedStyle(e.querySelector('.spr img')).getPropertyValue('--ba'))})
  assert.ok(mid.every(v=>v>1.018&&v<1.045),'沒有漸變 '+mid)
  await p.waitForTimeout(600);verify(await measure())
  // 動作中即使有金圈也要停
  const stop=await p.evaluate(()=>{const u=document.querySelector('.u.now-ring'),i=u.querySelector('.spr img');return ['windup','posing','swing','flash','ko','down','broken'].map(c=>{u.classList.add(c);const v=getComputedStyle(i).animationName;u.classList.remove(c);return v})})
  assert.ok(stop.every(v=>v==='none'),String(stop))
  assert.deepEqual(errors,[]);console.log('PASS',width);await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
