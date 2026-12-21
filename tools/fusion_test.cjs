const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('url'),fs=require('fs')
const read=f=>fs.readFileSync(f,'utf8')
const file='outputs/乾坤煉妖爐試玩版.html'
const lore=JSON.parse(read('fusion/lore.js').split('=')[1])
;(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({reducedMotion:'reduce'})
 p.setDefaultTimeout(4500)
 const errors=[]
 p.on('pageerror',e=>{console.log(e.stack);errors.push(e.message)})
 p.on('requestfailed',r=>{if(r.url().endsWith('webp'))errors.push(r.url())})
 await p.route('https://**/*',r=>r.abort())
 const click=s=>p.locator(s).first().click()
 const action=k=>click('[data-f="'+k+'"]')
 await p.goto(pathToFileURL(file).href)
 await click('#co-ok')
 for(const [width,height] of [[1920,1080],[1366,768],[820,1180],[390,844],[360,740]]){
 await p.setViewportSize({width,height})
 for(const tab of ['home','book','pick']){
 if(tab!=='home')await action(tab)
 assert(await p.evaluate(()=>document.querySelector('#fu-room').scrollWidth<=innerWidth))
 if(tab!=='home')await action('home')
 }
 await action('back')
 const bounds=await p.evaluate(()=>[...document.querySelectorAll('.lb-tab')].map(n=>{const r=n.getBoundingClientRect();return [r.left,r.right,r.bottom]}))
 assert(bounds.every(([x,y,z])=>x>=0&&y<=width+1&&z<=height+1),JSON.stringify(bounds))
 if(width===390)await p.screenshot({path:'outputs/fu-lobby.jpg'})
 await click('[data-go="fusion"]')
 }
 async function solve(){
 const stem=await p.locator('#q-t').innerText()
 const ans=lore.find(r=>r[0]===stem)[1]
 await click('#q-o button:has-text("'+ans+'")')
 await p.waitForSelector('#qov:not(.on)',{state:'attached',timeout:1300}).catch(()=>{})
 }
 await action('go')
 for(let n=0;n<3;n++){await p.waitForSelector('#qov.on');await solve()}
 await p.waitForSelector('[data-f="equip"]')
 await action('equip');await p.waitForSelector('#party.on')
 assert(await p.locator('#pt-slots').innerText().then(t=>t.includes('焚天風魔')))
 await p.screenshot({path:'outputs/fu-team.jpg'})
 await p.reload();await action('book')
 assert.match(await p.locator('#fu-room').innerText(),/焚天風魔/)
 console.log('UI / persistence OK')
 // 隔離頁面，直接測試正式主線函式，既有程式不輸出測試介面。
 const h=read('public/index.html').replace('<head>','<head><base href="'+pathToFileURL('public/').href+'/">')
 .replace('if(GO_LOBBY)history.replaceState',`window.qa=async()=>{
 const check=(v,msg)=>{if(!v)throw Error(msg)}
 save.tut={skip:true,sfskip:true,featskip:true}
 $("titlescr").classList.remove("on")
 fuEnter();check($('fu-room').innerText.includes('通過第一卷'),'unlock')
 save.cleared.t1=1
 check(!fuHave('fu0')&&!fuHave('honghai'),'locked')
 for(const s of STAGES)save.caught[s.boss]=true
 check(fuAll.length===24&&new Set(fuAll.map(t=>fuCode([t.a,t.b]))).size===24,'unique')
 check(Object.keys(BOSS).length===32,'boss')
 const d=fuData()
 let tested=0
 for(const t of fuAll){
 check(fuHave(t.a)&&fuHave(t.b),'material '+t.n)
 fuSlots=[t.b,t.a];check(fuFind()===t,'order')
 d.own[t.id]=1
 for(const sh of [false,true]){
 const im=new Image();im.src=fuPic(t,sh);await im.decode()
 }
 fuResult(t)
 pickAllies=[t.id,...fuParents(t)]
 ptDraw();stage=STAGES[0];drawTeam()
 const c=unitOf(t.id)
 party=[unitOf('wk'),c,...fuParents(t).map(unitOf)]
 party.forEach(p=>p.hp=p.max)
 main=party[0];fuInitBattle(c)
 check(c.fuLinks.length===2,'共鳴')
 fuAnswer(true);fuAttack(c);fuHurt(c,10)
 tested++
 }
 // 既有收藏不重煉，從 1 星＋2 星直接升到 2 星＋2 星。
 pickAllies=['fu0','bj','ss'];ptSlot='0';ptTab='mon'
 save.bond[BOSS.huangfeng.cy]=BOND_PER
 save.bond[unitOf('fu0').cy]=2*BOND_PER
 fuSlots=['honghai','huangfeng'];fuHome()
 check(fuRoot.innerText.includes('紅孩兒 1 星 ＋ 黃風怪 2 星'),'素材星級')
 for(const [stars,risk] of [[1,15],[2,10]]){
  save.bond[BOSS.honghai.cy]=(stars-1)*BOND_PER
  ptDraw();drawTeam()
  check($('pt-info').textContent.includes('反叛按 '+stars+' 星計算・本隊 '+risk+'%'),'編隊反叛率')
  check($('tm-note').textContent.includes('焚天風魔（反叛按 '+stars+' 星）'+risk+'%'),'戰前反叛率')
 }
 const base=progressBase(save),r=copyProgress(save)
 r.fusion.own.fu1=3;d.own.fu1=2
 check(mergeSave(r,save,base).fusion.own.fu1===4,'merge')
 save.shiny.honghai=1;check(fuRate(fuAll[0])===15,'shiny15')
 save.shiny.huangfeng=1;check(fuRate(fuAll[0])===35,'shiny35')
 fuRoot.hidden=true
 pickAllies=['fu22','bj','ss'];stage=STAGES[7];openTeam()
 $('tm-ally').querySelector('[data-id="fu23"]').click()
 check(pickAllies.filter(id=>fuMap.has(id)).length===1&&pickAllies.includes('fu23'),'one')
 $('team').classList.remove('on')
 EASY=[{q:'題目',a:['甲','乙','丙','丁']}]
 await startBattle()
 return tested
 };if(GO_LOBBY)history.replaceState`)
 await p.setContent(h,{waitUntil:'domcontentloaded'})
 console.log('verified',await p.evaluate(()=>qa()))
 await p.waitForSelector('#u-m-fu23')
 await p.screenshot({path:'outputs/fu-battle.jpg'})
 assert.deepEqual(errors,[])
}finally{await b.close()}
})()
