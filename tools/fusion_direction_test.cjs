const {chromium}=require('playwright')
const fs=require('node:fs'),{pathToFileURL}=require('node:url')
async function verify(){
 const check=(im,t,phase,sh)=>{
  const s=getComputedStyle(im),sx=parseFloat(s.scale)||1
  const x=new DOMMatrix(s.transform==='none'?undefined:s.transform).a*sx
  if(x>=0||!im.src.endsWith('/'+fuPic(t,sh)))throw Error([t.n,phase,sh,x,im.src].join(' '))
 }
 const d=fuData()
 for(const t of fuAll)d.own[t.id]=1
 fuRoot.hidden=true
 pickAllies=['fu0','bj','ss']
 openParty();ptTab='mon';ptSlot='0'
 for(const sh of [false,true]){
  for(const t of fuAll)d.rare[t.id]=Number(sh)
  for(const t of fuAll){
   pickAllies[0]=t.id;ptDraw()
   check(document.querySelector('#pt-slots [data-slot="0"] img'),t,'slot',sh)
   check(document.querySelector('#pt-grid [data-id="'+t.id+'"] img'),t,'grid',sh)
  }
 }
 $('party').classList.remove('on')
 stage=STAGES[7];openTeam()
 for(const sh of [false,true]){
  for(const t of fuAll)d.rare[t.id]=Number(sh)
  drawTeam()
  for(const t of fuAll)check(document.querySelector('#tm-ally [data-id="'+t.id+'"] img'),t,'team',sh)
 }
 $('team').classList.remove('on')
 await startBattle()
 let n=0
 for(const sh of [false,true])for(const t of fuAll){
  d.rare[t.id]=Number(sh)
  const c=unitOf(t.id)
  c.hp=c.max;c.buff=1;c.pos=party[1].pos
  party[1]=allies[0]=c
  fuInitBattle(c)
  foes.forEach(f=>{f.hp=f.max;f.dead=false})
  build();update()
  const im=elOf(c).querySelector('.spr img')
  await im.decode()
  if(foes.some(f=>f.pos.l>=c.pos.l))throw Error('站位錯誤')
  check(im,t,'idle',sh)
  const states=[]
  window.pose=(a,phase)=>{if(a===c){check(im,t,phase,sh);states.push(phase)}}
  await allyTurn(c)
  if(states.join()!=='wind,atk,fol')throw Error(t.n+states.join())
  check(im,t,'idle again',sh)
  n++
 }
 return n
}
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
 const file='outputs/乾坤煉妖爐試玩版.html'
 const html=fs.readFileSync(file,'utf8')
 .replace('if(GO_LOBBY)history.replaceState','window.verify='+verify.toString()+';if(GO_LOBBY)history.replaceState')
 .replace('el.classList.add(setFrame(a,"wind")?"posing":"windup");','el.classList.add(setFrame(a,"wind")?"posing":"windup");window.pose(a,"wind");')
 .replace('setFrame(a,"atk");','setFrame(a,"atk");window.pose(a,"atk");')
 .replace('setFrame(a,"fol");','setFrame(a,"fol");window.pose(a,"fol");')
 for(const [width,height] of [[1366,768],[390,844]]){
  const p=await b.newPage({viewport:{width,height},reducedMotion:'reduce'})
  await p.route('https://**/*',r=>r.abort())
  await p.goto(pathToFileURL(file).href+'?fast=1',{waitUntil:'domcontentloaded'})
  await p.setContent(html,{waitUntil:'domcontentloaded'})
  console.log(width,await p.evaluate(()=>window.verify()),'variants passed')
  await p.close()
 }
 }finally{await b.close()}
})()
