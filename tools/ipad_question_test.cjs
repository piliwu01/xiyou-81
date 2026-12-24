// iPad：底圖沒載到題目仍看得見、圖片題載入中與重抓、答題時背景停住、觸控裝置特效上限與釋放。需要 playwright 與 Edge。
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
;(async()=>{const b=await chromium.launch({channel:'msedge',headless:true});try{
 const A='const openMap=()=>{setRet("map");',html=fs.readFileSync('public/index.html','utf8').replace(A,'window.__g=e=>eval(e);'+A)
 const page=async(touch,api)=>{const x=await b.newContext({viewport:{width:1180,height:820},hasTouch:touch,isMobile:touch}),p=await x.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message))
  await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.host!=='game.test')return r.abort();if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:html});if(u.pathname.startsWith('/api/img/'))return api(r,u);if(u.pathname.startsWith('/api/')||(api&&u.pathname.includes('/quiz-')))return r.abort();const f='public'+decodeURIComponent(u.pathname);fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:''})})
  await p.goto('http://game.test/');await p.waitForTimeout(500);await p.evaluate(()=>__g(`for(const k of Object.keys(TUT))save.tut[k]=1;Object.assign(save.tut,{skip:1,sfskip:1,featskip:1,prologue:1});STAGES.forEach(s=>save.cleared[s.id]=1);EASY=MED=HARD=[{q:'測試題目',a:['甲','乙','丙','丁']}];$('titlescr').classList.remove('on');0`));return p}
 const ask=(p,img='')=>p.evaluate(img=>__g(`void ask({q:'測試題目',a:['甲','乙','丙','丁'],img:'${img}'},'易題');0`),img)
 const blank=async()=>{let n=0;const p=await page(true,(r,u)=>{n++;return u.pathname.endsWith('/bad')||n===1?r.abort():r.fulfill({path:'public/art/quiz-seal.webp'})})
  await ask(p,'/api/img/x');assert.equal(await p.textContent('#q-figcap'),'圖片載入中……')
  const bg=await p.evaluate(()=>['.qtext','.opt'].map(s=>getComputedStyle(document.querySelector('#qov '+s)).backgroundColor));assert.deepEqual(bg,Array(2).fill('rgb(251, 230, 188)'));console.log('PASS 底圖沒載到仍有米色底')
  await p.waitForFunction(()=>document.querySelector('#q-figcap').textContent==='點圖可放大',null,{timeout:5000});assert.equal(n,2);console.log('PASS 圖片第一次失敗會自動重抓')
  await p.locator('#q-o .opt').first().click();await p.waitForTimeout(300);assert.ok((await p.evaluate(()=>[...document.querySelectorAll('#qov .opt')].map(e=>getComputedStyle(e).backgroundColor))).every(c=>c==='rgb(251, 230, 188)'));console.log('PASS 作答後底色仍在')
  await p.reload();await p.waitForTimeout(500);await p.evaluate(()=>__g(`for(const k of Object.keys(TUT))save.tut[k]=1;$('titlescr').classList.remove('on');0`));n=5;await ask(p,'/api/img/bad');await p.waitForFunction(()=>document.querySelector('#q-fig').classList.contains('bad'),null,{timeout:5000});assert.equal(n,7);console.log('PASS 重抓仍失敗才顯示讀不到');assert.deepEqual(p.errs,[])}
 const battle=async touch=>{const p=await page(touch);await p.evaluate(()=>__g(`stage=STAGES[21];pickMain='wk';pickAllies=['bj','ss'];save.sf.eq='';startBattle();0`));await p.waitForFunction(()=>__g('cmdOn&&pixelImgs.size>1&&[...pixelImgs.keys()].every(pixelReady)'),null,{timeout:20000})
  const run=()=>p.evaluate(()=>{const a=[...document.querySelectorAll('.u .spr img')].flatMap(i=>i.getAnimations().filter(x=>x.animationName==='breathe').map(x=>[!!i.closest('.now-ring'),x.playState]));return {n:a.length,ring:a.filter(x=>x[0]).length,run:a.filter(x=>x[1]==='running').length}})
  const r=await run();assert.ok(r.ring===1&&r.run===r.n&&(touch?r.n===1:r.n>3),JSON.stringify(r))
  await ask(p);await p.waitForTimeout(200);assert.equal((await run()).run,0);await p.evaluate(()=>document.querySelector('#qov').classList.remove('on'));await p.waitForTimeout(100);assert.equal((await run()).run,r.n);console.log('PASS',touch?'觸控':'電腦','呼吸',r.n,'隻，答題時停住、關掉後恢復')
  const m=await p.evaluate(()=>{__g('for(const a of party)for(const f of foes)pixelHit(a,f,1,true)');return document.querySelectorAll('.pixfx').length});assert.ok(touch?m===4:m>4,String(m));await p.waitForFunction(()=>!document.querySelector('.pixfx')&&__g('pixelLive')===0);console.log('PASS',touch?'觸控':'電腦','同時特效',m)
  await p.evaluate(()=>{__g('endBattle("lose");0')});assert.equal(await p.evaluate(()=>__g('pixelImgs.size')),0);console.log('PASS 戰鬥結束釋放特效圖');assert.deepEqual(p.errs,[])}
 await Promise.all([blank(),battle(true),battle(false)]);console.log('iPad 題目與省資源測試全部通過')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
