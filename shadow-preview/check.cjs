// 版面與流程檢查，三種可同時跑：node shadow-preview/check.cjs size|ult|flow [截圖資料夾]（需 NODE_PATH 內有 playwright 與 Edge）
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict'),MODE=process.argv[2],SHOT=process.argv[3]
const url=require('node:url').pathToFileURL(path.join(__dirname,'../outputs/影子挑戰試玩.html')).href
const SIZES=[[1920,1080],[1366,768],[820,1180],[844,390],[390,844],[360,740]]
// 出界、按鈕文字被擠出或折行、戰鬥人物蓋到上下資訊
const audit=()=>{const o=[],s=document.querySelector('.scr.on'),W=innerWidth
 if(s.scrollWidth>s.clientWidth+1)o.push('橫向捲動 '+s.scrollWidth)
 for(const e of s.querySelectorAll('button,p,h1,h2,h3,li,b')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.width&&(r.left<-1||r.right>W+1))o.push('出界 '+e.textContent.slice(0,12));if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+1)o.push('按鈕擠出 '+e.textContent.slice(0,16)+e.scrollWidth+'>'+e.clientWidth)}
 if(s.id==='fight'){const top=document.querySelector('.bars').getBoundingClientRect().bottom,cmd=document.querySelector('.cmd').getBoundingClientRect()
  if(cmd.bottom>innerHeight+1)o.push('指令超出下緣');for(const p of s.querySelectorAll('.bars p,.moves span,#say'))if(p.scrollWidth>p.clientWidth+1)o.push('字超出 '+p.textContent)
  for(const i of s.querySelectorAll('.act>img')){const r=i.getBoundingClientRect();if(r.left<-12||r.right>W+12)o.push(`人物出界 ${i.alt} ${r.left|0}~${r.right|0}`);if(r.top<top-4)o.push(`人物蓋到血條 ${i.alt} ${(top-r.top)|0}`);if(r.bottom>cmd.top+4)o.push(`人物蓋到指令 ${i.alt}`)}}
 return [...new Set(o)]}
;(async()=>{
 const b=await chromium.launch({channel:'msedge'});let bad=0
 try{
  if(MODE!=='flow')for(const group of MODE==='ult'?[[[1366,768]]]:[SIZES.slice(0,3),SIZES.slice(3)])await Promise.all(group.map(async([w,h])=>{
   const c=await b.newContext({viewport:{width:w,height:h}}),p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(e.message))
   const see=async n=>{const r=await p.evaluate(audit);if(r.length){bad++;console.log(w+'x'+h,n,r.join('；'))}if(SHOT)await p.screenshot({path:`${SHOT}/sh-${w}-${n}.png`})}
   await p.goto(url);await p.waitForTimeout(300);if(MODE==='size'){await see('home')
   // 六支對手隊伍、我方換成最寬的妖怪，逐一檢查站位
   for(let i=0;i<6;i++){await p.evaluate(i=>{const old=db.allies;peer=PEERS[i];db.allies=['niumo','honghai','tieshan'];fight();db.allies=old},i);await p.waitForTimeout(60);const r=await p.evaluate(audit);if(r.length){bad++;console.log(w+'x'+h,'隊伍'+i,r.join('；'))}}
   await p.evaluate(()=>home())
   await p.click('.peer');await p.waitForTimeout(200);await see('prep')
   await p.click('#go');await p.waitForFunction(()=>!document.querySelector('[data-c=skill]').disabled);await see('fight')
   { // 每位對手都要點得到，且目標真的換過去
    for(const u of ['foe3','foe2','foe1','foe0']){const c=await p.evaluate(u=>{const e=document.querySelector(`[data-t=${u}]`),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return {x,y,on:h?.dataset.t}},u);assert.equal(c.on,u,`${w}x${h} 點不到 ${u}`);await p.mouse.click(c.x,c.y);assert.equal(await p.locator('.act.aim').getAttribute('data-u'),u)}}
   await p.click('[data-b="1"]');await p.click('[data-c=skill]');await see('quiz');await p.click('.opt');await see('answer')
   await p.click('#qn');const t0=Date.now();await p.waitForTimeout(620);if(SHOT)await p.screenshot({path:`${SHOT}/sh-${w}-hit.png`})
   await p.waitForFunction(()=>!document.querySelector('[data-c=skill]').disabled,null,{timeout:40000});if(w===390)console.log('1 倍速一回合動畫',((Date.now()-t0)/1000).toFixed(1)+' 秒')
   }else for(const k of ['wk','bj','ss','bl']){ // 四位絕技；血條要和規則一致，主角倒下要能接手
    await p.evaluate(k=>{db.speed=2;db.lead=k;db.allies=['wk','bj','ss','bl'].filter(x=>x!==k);peer=PEERS[4];fight()},k)
    await p.waitForFunction(()=>!busy);await p.evaluate(()=>{S.me.energy=3;S.me.us.forEach(u=>{u.hp-=40;hpNow[u.id]=u.hp});S.foe.us[0].hp=hpNow.foe0=1;hud()})
    await p.click('[data-c=ult]');const right=await p.evaluate(()=>[...document.querySelectorAll('.opt')].findIndex(b=>b.lastChild.textContent===[...QUIZ.h].find(q=>q.q===$('qq').textContent).a[0]))
    await p.click(`.opt[data-i="${right}"]`);await p.click('#qn');await p.waitForTimeout(430);if(SHOT)await p.screenshot({path:`${SHOT}/sh-ult-${k}.png`})
    await p.waitForFunction(()=>!busy||$('end').classList.contains('on'),null,{timeout:30000})
    assert.ok(await p.evaluate(()=>[...S.me.us,...S.foe.us].every(u=>u.hp===hpNow[u.id])),'血條不一致')
    assert.equal(await p.evaluate(()=>S.foe.us[0].hp),0);assert.notEqual(await p.evaluate(()=>leads.foe),'foe0')}
   assert.deepEqual(err,[]);await c.close()}))
  if(MODE!=='flow'){assert.equal(bad,0,'版面有問題');console.log('PASS',MODE);return}
  // 快轉打完全部同學：獎勵只給 3 場、同一位不重複、重設、中途離開
  const c=await b.newContext({viewport:{width:1366,height:768}}),p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(e.message));p.on('dialog',d=>d.accept())
  await p.goto(url+'?fast');const DB=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('xy-shadow-demo4'))||{fought:[],prized:0})
  await p.click('.peer');await p.click('[data-l=bj]');assert.deepEqual((await DB()).allies,['wk','ss','bl'])
  await p.click('[data-a=honghai]');assert.deepEqual((await DB()).allies,['ss','bl','honghai'])
  await p.click('#go');await p.waitForFunction(()=>!document.querySelector('[data-c=skill]').disabled);await p.click('#quit');assert.equal((await DB()).fought.length,0)
  for(let n=1;n<=6;n++){
   await p.click('.peer');await p.click('#go')
   for(let r=0;r<9;r++){await p.waitForFunction(()=>document.getElementById('end').classList.contains('on')||document.getElementById('fight').classList.contains('on')&&!document.querySelector('[data-c=skill]').disabled)
    if(await p.evaluate(()=>document.getElementById('end').classList.contains('on')))break
    await p.click(await p.locator('[data-c=ult]').isEnabled()?'[data-c=ult]':r%3===1?'[data-c=def]':'[data-c=skill]')
    const right=await p.evaluate(()=>{const q=[...QUIZ.e,...QUIZ.m,...QUIZ.h].find(q=>q.q===document.getElementById('qq').textContent);return [...document.querySelectorAll('.opt')].findIndex(b=>b.lastChild.textContent===q.a[0])})
    await p.click(`.opt[data-i="${n%2?right:(right+1)%4}"]`);await p.click('#qn')}
   await p.waitForSelector('#end.on');const d=await DB();assert.equal(d.fought.length,n);assert.equal(new Set(d.fought).size,n);assert.equal(d.prized,Math.min(3,n))
   if(n===2){const r=await p.evaluate(audit);if(r.length){bad++;console.log('end',r)}if(SHOT)await p.screenshot({path:`${SHOT}/sh-end.png`})}
   if(n<6)await p.click('#ea')}
  await p.click('#ea');assert.equal((await DB()).fought.length,0);assert.equal(await p.locator('.peer').count(),3);assert.deepEqual(err,[])
  assert.equal(bad,0,'版面有問題');console.log('PASS flow：6 場完整流程、獎勵上限、換隊友、中途離開、重設')
 }finally{await b.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,900));process.exitCode=1})
