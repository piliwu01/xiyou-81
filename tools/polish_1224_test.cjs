// 2026-12-24 整體優化：版面修正、戰鬥出錯自救、字型不擋畫面（需要 playwright 與 Edge）
const assert=require('node:assert/strict'),fs=require('node:fs')
const {chromium}=require('playwright')
const file=process.env.HTML||'public/index.html'
const html=fs.readFileSync(file,'utf8').replace('const openMap=()=>{setRet("map");',m=>'window.__g=e=>eval(e);'+m)
assert(html.includes('window.__g='),'找不到測試掛鉤')
const SETUP=`for(const s of STAGES){save.cleared[s.id]=3;save.caught[s.boss]=true;save.shiny[s.boss]=1}
for(let i=1;i<=8;i++)save.cleared['t'+i]=3;for(const k in SF)save.sf.dao[k]=60;save.dan=999
for(const k of Object.keys(TUT))save.tut[k]=1;Object.assign(save.tut,{skip:1,sfskip:1,featskip:1,prologue:1})
EASY=MED=HARD=[{q:'測試題',a:['甲','乙','丙','丁']}];$('titlescr').classList.remove('on');0`
const open=async(b,width,height,touch=width<1200)=>{
 const p=await b.newPage({viewport:{width,height},hasTouch:touch});p.setDefaultTimeout(20000)
 await p.route('**/*',r=>{const u=new URL(r.request().url())
  if(u.host!=='game.test')return r.abort()
  if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html})
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:404,json:{}})
  return r.fulfill({path:'public'+decodeURIComponent(u.pathname)})})
 await p.goto('http://game.test/?fast');const g=s=>p.evaluate(s=>__g(s),s)
 await g(SETUP);return {p,g}
}
const HIDE=`document.querySelectorAll('.ov.on,#lobby,#party').forEach(x=>x.classList.remove('on'));`
const fight=async({p,g})=>{await g(HIDE+`stage=STAGES[8];pickMain='wk';pickAllies=['bj','ss','bl'];openTeam();$('tm-go').click();0`);await p.waitForFunction(()=>__g('cmdOn'))}
const tests=[
 ['大廳導覽列文字一行',async b=>{for(const [w,h] of [[360,740],[390,844],[820,1180],[1366,768]]){
  const t=await open(b,w,h);await t.g('openLobby();0')
  const r=await t.p.evaluate(()=>[...document.querySelectorAll('.lb-tab')].map(e=>{const s=e.querySelector(':scope>span:last-child'),q=s.getBoundingClientRect(),b=e.getBoundingClientRect(),f=parseFloat(getComputedStyle(s).fontSize);return {t:s.textContent,f,one:q.height<f*1.7,fit:s.scrollWidth<=b.width+1}}))
  assert(await t.p.evaluate(()=>{const d=document.querySelector('.lb-tab[data-go=sf] .lb-dot'),q=d.getBoundingClientRect();return /^慧/.test(d.textContent)&&getComputedStyle(d).zIndex>0&&d.scrollHeight<=d.clientHeight+2}),'慧根標記被圖示蓋住');assert(r.some(x=>x.t==='神佛譜'));for(const x of r)assert(x.one&&x.fit&&x.f>=11,w+' '+JSON.stringify(x));await t.p.close()}}],
 ['音樂圓鈕不蓋防禦蓄氣',async b=>{await Promise.all([[600,960],[768,1024],[820,1180],[1024,1366],[390,844],[844,390]].map(async([w,h])=>{
  const t=await open(b,w,h);await fight(t)
  const r=await t.p.evaluate(()=>{const d=document.querySelector('.defend-btn');d.scrollIntoView({block:'nearest'});const a=d.getBoundingClientRect(),m=document.querySelector('#musfab').getBoundingClientRect();return {over:a.right>m.left&&a.left<m.right&&a.bottom>m.top&&a.top<m.bottom,cut:d.scrollWidth>d.clientWidth+1,a:a.toJSON(),m:m.toJSON()}})
  assert(!r.over&&!r.cut,w+'x'+h+' '+JSON.stringify(r));await t.p.close()}))}],
 ['出戰卡片說明完整、標題不拆名稱',async b=>{for(const [w,h] of [[1366,768],[1920,1080],[390,844],[360,740]]){
  const t=await open(b,w,h);await t.g(HIDE+'stage=STAGES[8];openTeam();0')
  const cut=await t.p.evaluate(()=>[...document.querySelectorAll('#team .pick span:not(.etag)')].filter(e=>e.offsetWidth&&(e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().bottom>e.closest('.pick').getBoundingClientRect().bottom)).map(e=>e.textContent))
  assert.deepEqual(cut,[],w+'');await t.g(HIDE+'openMap();0')
  for(const id of ['map-h'])assert(await t.p.evaluate(id=>[...document.querySelectorAll('#'+id+' .hw')].every(e=>e.getBoundingClientRect().height<parseFloat(getComputedStyle(e).fontSize)*1.8),id),w+' '+id);await t.p.close()}}],
 ['單一指令出錯會換隊友，不會卡住',async b=>{const t=await open(b,1366,768);await fight(t)
  await t.g(`MED=[{get q(){throw Error('測試')}}];document.querySelector('[data-cmd=skill]').click();0`)
  await t.p.waitForFunction(()=>__g('cmdOn&&round>=2||!inBattle'),null,{timeout:30000});assert(await t.g('inBattle&&round>=2'));await t.p.close()}],
 ['整場出錯會回大廳且不記勝敗',async b=>{const t=await open(b,1366,768);await fight(t);const sl=await t.g('JSON.stringify(save.sl)')
  await t.g(`party[1]=allies[0]={get hp(){throw Error('測試')}};resolveTurn();0`)
  await t.p.waitForSelector('#story.on');await t.p.click('#st-next')
  await t.p.waitForFunction(()=>document.querySelector('#lobby').classList.contains('on'));assert.equal(await t.g('inBattle'),false);assert.equal(await t.g('JSON.stringify(save.sl)'),sl);await t.p.close()}],
 ['字型伺服器沒回應也能開頁',async b=>{const p=await b.newPage()
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.host!=='game.test')return;if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});if(u.pathname.startsWith('/api/'))return r.fulfill({status:404,json:{}});return r.fulfill({path:'public'+decodeURIComponent(u.pathname)})})
  await p.goto('http://game.test/',{waitUntil:'commit'})
  await p.waitForFunction(()=>performance.getEntriesByType('paint').length>0,null,{timeout:5000});await p.close()}],
]
;(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});let bad=0
 const one=async([n,f])=>{try{await f(b);console.log('PASS '+n)}catch(e){bad++;console.log('FAIL '+n+'\n  '+String(e.message).slice(0,600))}}
 try{await Promise.all(tests.slice(0,-1).map(one));await one(tests.at(-1)) /* 字型測試要看首次繪製，背景分頁不會繪製，所以單獨跑 */}finally{await b.close()}
 if(bad)process.exitCode=1;else console.log(tests.length+' 項整體優化測試通過')})()
