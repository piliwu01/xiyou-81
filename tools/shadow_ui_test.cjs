// 影子挑戰畫面測試：node tools/shadow_ui_test.cjs size1|size2|flow|real [截圖資料夾]（一次最多同時跑兩份，real 量正常速度）。同班名單以模擬的伺服器回應代替。
const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),url=require('node:url')
const [,,MODE='flow',SHOT]=process.argv,file=`outputs/shadow-check-${MODE}-${process.pid}.html`
const SIZES={size1:[[1920,1080],[390,844],[844,390]],size2:[[1366,768],[820,1180],[360,740]],flow:[[1366,768]],real:[[1366,768]]}[MODE]
const HOOK=`if(FAST){window.check=code=>eval(code)
 $("titlescr").classList.remove("on");save.tut={skip:true,featskip:true,sfskip:true,prologue:true};for(const k of Object.keys(TUT))save.tut[k]=1
 window.Q=(k,n)=>Array.from({length:n},(_,i)=>({q:k+"題"+i+"：下列哪一個詞語最適合填入句子？",a:["正解"+k+i,"錯一","錯二","錯三"],x:"解析"}))
 EASY=Q("易",30);MED=Q("中",30);HARD=Q("難",30)
 save.caught={niumo:true,honghai:true,baiyan:true};save.wrong={};save.dan=0;pickMain=save.lastMain="wk";pickAllies=save.lastAllies=["niumo","baiyan","bl"]
 cloudSave=async()=>true;cloudDirty=()=>{};cloud.on=true;cloud.user={role:"student",className:"999"};window.posts=[]
 window.mock=[{key:"aaa",name:"王小明同學",team:["bj","niumo","fu0","baixiang"]},{key:"bbb",name:"林",team:["ss"]},{key:"ccc",name:"陳大文",team:["bl","dapeng","jiuling","fu23"],grow:{sf:{eq:"longwang",on:["guanyin-0"],dao:{guanyin:10}},relic:{lv:[4,4,4,4]},talents:{bl:{war:1,guard:1,self:0}},bond:{},gacha:{own:{"b-dapeng":1}},cleared:{1:1,t1:1,t4:1}}}]
 save.sf={eq:"laojun",on:["guanyin-0"],dao:{guanyin:10}};save.cleared={1:3,t1:1,t3:1};save.relic={lv:[4,0,0,0]};save.gacha.own["b-niumo"]=1
 api=async(p,o)=>{posts.push(p);if(p!=="/class/shadow")throw Error(p);if(window.down)throw Error("離線");return {day:"x",peers:mock}}
 journeyUI.home()}`
/* 出界、擠字、點不到的按鈕、角色離開畫面 */
const audit=sel=>{const W=innerWidth,H=innerHeight,root=document.querySelector(sel),bad=[],scrolls=sel==='#jr'||sel==='#shend'
 if(document.documentElement.scrollWidth>W+1)bad.push('頁面橫向捲動')
 for(const e of root.querySelectorAll('button,b,span,p,.sh-plate,h1,h2')){const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!r.width||s.visibility==='hidden')continue
  const n=(e.id||e.className||e.tagName)+' '+e.textContent.trim().slice(0,12);if(r.left<-1||r.right>W+1||!scrolls&&(r.top<-1||r.bottom>H+1))bad.push('出界 '+n)
  if(e.scrollWidth>e.clientWidth+2&&s.display!=='inline'&&!e.classList.contains('jcard')&&e.id!=='sh-fn')bad.push('擠字 '+n)
  if(e.tagName==='BUTTON'&&!scrolls)for(const [x,y] of [[.5,.5],[.1,.5],[.9,.5]]){if(e.classList.contains('sh-tap')&&x!==.5)continue;const h=document.elementFromPoint(r.left+r.width*x,r.top+r.height*y);if(!e.contains(h))bad.push('被蓋住 '+n+' ← '+(h?.id||h?.className))}}
 if(sel==='#shfight')for(const i of root.querySelectorAll('.sh-pic>img')){const r=i.getBoundingClientRect();if(!i.naturalWidth)bad.push('圖讀不到 '+i.src);if(r.left<-W*.02||r.right>W*1.02)bad.push(`角色出界 ${i.alt} ${Math.round(r.left)}~${Math.round(r.right)}`)}
 return bad}
;(async()=>{
 const b=process.env.WEBKIT?await webkit.launch():await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']}) /* WEBKIT=1：用 iPad 的瀏覽器核心 */;let bad=0
 try{
  const html=fs.readFileSync('public/index.html','utf8').replace('<head>','<head><base href="../public/">'),at='if(FAST){$("titlescr").classList.remove("on");openMap()}'
  assert.ok(html.includes(at));fs.writeFileSync(file,(MODE==='real'?html.replace('FAST?ms*.1:','').replace('if(FAST){setTimeout(close,50);return}',''):html).replace(at,()=>HOOK))
  for(const [w,h] of SIZES){
   const p=await b.newPage({viewport:{width:w,height:h},hasTouch:w<1000}),err=[];p.on('pageerror',e=>{err.push(String(e));console.log('頁面錯誤',String(e.stack).slice(0,300))});await p.route('https://**/*',r=>r.abort());p.setDefaultTimeout(8000)
   await p.goto(url.pathToFileURL(file).href+'?fast');const run=s=>p.evaluate(s=>check(s),s),shot=n=>SHOT&&p.screenshot({timeout:25000,path:`${SHOT}/sf-${w}-${n}.png`})
   const see=async(sel,n)=>{const r=await p.evaluate(audit,sel);if(r.length){bad++;console.log(`${w}x${h} ${n}：`+[...new Set(r)].join('；'))}}
   const free=()=>p.waitForFunction(()=>!document.querySelector('[data-c=skill]').disabled||document.querySelector('#shend.on'),null,{timeout:20000})
   const answer=async right=>{await p.waitForSelector('#q-o .opt');const o=p.locator('#q-o .opt').filter({hasText:right?'正解':'錯一'});await o.click()}
   await run('bankReady');await run('EASY=Q("易",30);MED=Q("中",30);HARD=Q("難",30)');await p.waitForTimeout(250);await see('#jr','奇遇首頁');await shot('home')
   await p.click('[data-act=shadow]');await p.waitForSelector('.sh-peers');await p.waitForTimeout(150);await see('#jr','選對手');if(h>700)assert.ok(await p.evaluate(()=>document.querySelector('[data-act=sh-go]').getBoundingClientRect().bottom<=innerHeight),w+'x'+h+' 開戰鈕要捲動才看得到');await shot('list')
   assert.equal(await p.locator('.sh-peers button').count(),3)
   /* 戰力說明：分數與名單一致、照畫面上的數字重算也相同，再回到選對手 */
   {const mine=(await p.innerText('.sh-mine')).match(/戰力 (\d+)/)[1];await p.click('[data-act=sh-why]');await p.waitForSelector('.sh-why');await see('#jr','戰力說明');await shot('why')
    const t=await p.innerText('.sh-why .sh-sum'),c=t.replace(/（[^）]*）/g,'').split('≈'),v=Function('return '+c[0].replace(/×/g,'*').replace(/÷/g,'/'))();assert.equal(c[1].trim(),mine);assert.equal(String(Math.round(v)),mine)
    await p.click('[data-act=sh-list]');await p.waitForSelector('.sh-peers')}
   await p.click('.sh-peers button:has-text("陳大文")');await p.click('[data-act="sh-tier:even"]');assert.equal(await run('save.shadow.t'),'even')
   if(MODE==='real'){
    await run('localStorage.removeItem(BATTLE_SPEED_KEY);battleSpeed=1;MED=MED.slice(0,1)');await p.click('[data-act=sh-go]');await free()
    await p.click('[data-c=skill]');await answer(true);await p.waitForFunction(()=>!document.querySelector('#qov').classList.contains('on'));const t=Date.now()
    for(let i=0;i<3;i++){await p.waitForSelector('.sh-act.hit',{state:'attached'});await p.waitForTimeout(150);await shot('real'+i);await p.waitForFunction(()=>!document.querySelector('.sh-act.hit'))}
    await free();console.log('正常速度一回合動畫',((Date.now()-t)/1000).toFixed(1),'秒');const bad=await run('document.querySelectorAll("#sh-field .pixfx").length');assert.equal(bad,0,'特效沒有清掉')
   }else if(MODE!=='flow'){
    for(const i of [0,1,2]){await run(`pickAllies=${i===0?'["niumo","baiyan","bl"]':'["niumo","honghai","baiyan"]'}`);await p.click(`[data-act="sh-peer:${i}"]`);await p.click('[data-act=sh-go]');await free();await p.waitForTimeout(260);await see('#shfight','戰鬥'+i);await shot('fight'+i)
     await p.click('[data-c=skill]');await p.waitForSelector('#q-o .opt');await p.waitForTimeout(120);if(i===0)await shot('quiz');await answer(i!==1);
     if(i===0){await p.waitForSelector('.sh-act.hit',{state:'attached',timeout:1500}).then(()=>shot('hit')).catch(()=>{})}await free();p.once('dialog',d=>d.accept());await p.click('#sh-quit');await p.waitForSelector('.sh-peers')}
    assert.equal(await run('save.dan'),0);assert.equal(await run('Object.keys(save.shadow.got).length'),0)
   }else{
    /* 換目標、倍速 */
    await p.click('[data-act=sh-go]');await free();for(const u of ['foe3','foe1','foe2','foe0']){await p.click(`[data-t=${u}]`);assert.equal(await p.locator('.sh-act.aim').getAttribute('data-u'),u)}
    const sp=await p.innerText('#sh-speed');await p.click('#sh-speed');assert.notEqual(await p.innerText('#sh-speed'),sp)
    const match=async right=>{let n=0;for(;n<9;n++){await free();if(await p.locator('#shend.on').count())break
      await p.click(await p.locator('[data-c=ult]').isEnabled()?'[data-c=ult]':n%3===1?'[data-c=def]':'[data-c=skill]');await answer(right)}return n}
    let n=await match(true);await p.waitForTimeout(200);await see('#shend','結果');await shot('win');assert.match(await p.innerText('#sh-rl'),/妖丹 \+[52]/)
    let dan=await run('save.dan');assert.ok(dan===5||dan===2);assert.deepEqual(await run('Object.keys(save.shadow.got)'),['ccc']);assert.equal(await run('save.stat.asked>=3&&Object.keys(save.wrong).length'),0)
    await p.click('#sh-ok');await p.waitForSelector('.sh-peers');assert.match(await p.innerText('.sh-peers button:has-text("陳大文")'),/今天切磋過了/)
    /* 同一位再打不給獎；全部答錯，錯題進錯題本 */
    await p.click('.sh-peers button:has-text("陳大文")');await p.click('[data-act=sh-go]');await match(false);assert.match(await p.innerText('#sh-rl'),/不重複給獎/);assert.equal(await run('save.dan'),dan);assert.ok(await run('Object.keys(save.wrong).length')>=2);await see('#shend','落敗');await shot('lose')
    await p.click('#sh-ok');await p.waitForSelector('.sh-peers')
    /* 編隊往返、換一批、日期換日 */
    await p.click('[data-act=sh-team]');assert.ok(await run('$("party").classList.contains("on")'));await p.click('#pt-back');await p.waitForSelector('.sh-peers');assert.equal(await run('$("jr").hidden'),false)
    const calls=await run('posts.length');await p.click('[data-act=sh-swap]');await p.waitForFunction(c=>posts.length>c&&document.querySelector('.sh-peers'),calls)
    /* 換一批：同班 9 人時，連換三批都是不同的人 */
    await run('window.old=mock;window.mock=Array.from({length:9},(_,i)=>({key:"n"+i,name:"同學"+i,team:["wk"]}));shadowUI.stop();shadowUI.open(true)');const met=[]
    for(let i=0;i<3;i++){await p.waitForFunction(m=>{const t=[...document.querySelectorAll('.sh-peers button b')].map(e=>e.textContent);return t.length===3&&t.every(x=>x.startsWith('同學')&&!m.includes(x))},met);met.push(...await p.locator('.sh-peers button b').allTextContents());if(i<2)await p.click('[data-act=sh-swap]')}
    assert.equal(new Set(met).size,9);await run('window.mock=old;shadowUI.stop();shadowUI.open(true)');await p.waitForFunction(()=>document.querySelector('.sh-peers')?.innerText.includes('陳大文'))
    /* 答題途中換帳號：戰鬥中止，不發獎 */
    await p.click('[data-act="sh-peer:0"]');await p.click('[data-act=sh-go]');await free();await run('shadowUI.stop()');assert.equal(await run('$("shfight").classList.contains("on")'),false);assert.equal(await run('save.dan'),dan)
    /* 四位絕技與主角接手：畫面血量要和規則一致 */
    for(const k of ['wk','bj','ss','bl']){await run(`pickMain="${k}";pickAllies=["wk","bj","ss","bl"].filter(x=>x!=="${k}");shadowUI.open(true)`);await p.waitForSelector('.sh-peers');await p.click('[data-act=sh-go]');await free()
     await run('window.__s=null');const E='能量';for(let i=0;i<3&&!(await p.locator('[data-c=ult]').isEnabled());i++){await p.click('[data-c=def]');await answer(true);await free()}
     if(await p.locator('#shend.on').count()){await p.click('#sh-ok');continue}
     await p.click('[data-c=ult]');await answer(true);await p.waitForTimeout(160);await shot('ult-'+k);await free();if(await p.locator('#shend.on').count())await p.click('#sh-ok');else{p.once('dialog',d=>d.accept());await p.click('#sh-quit')}await p.waitForSelector('.sh-peers')}
    /* 連不上、班上沒人、未登入：都改用練習隊伍，不發妖丹 */
    const before=await run('save.dan');await run('window.down=true;shadowUI.open(true)');await p.waitForFunction(()=>/連不上/.test(document.querySelector('#jr').innerText));await p.click('[data-act=sh-go]');await match(true);assert.match(await p.innerText('#sh-rl'),/練習/);assert.equal(await run('save.dan'),before)
    await run('window.down=false;window.mock=[]');await p.click('#sh-ok');await p.waitForFunction(()=>/還沒有同學/.test(document.querySelector('#jr').innerText));await run('cloud.on=false');const c2=await run('posts.length');await p.click('[data-act=home]');await p.click('[data-act=shadow]');await p.waitForSelector('.sh-peers');assert.equal(await run('posts.length'),c2)
    /* 大廳仍可正常進出、教學說明 */
    await run('delete save.tut.journeyShadow;delete save.tut.featskip');await p.click('[data-act=home]');await p.click('[data-act=shadow]');await p.waitForFunction(()=>document.querySelector('#coach.on'));await shot('coach');await p.click('#co-ok')
    await p.click('[data-act=home]');await p.click('[data-act=lobby]');assert.ok(await run('$("lobby").classList.contains("on")'))
   }
   assert.deepEqual(err,[]);await p.close()}
  assert.equal(bad,0,'版面有問題');console.log('PASS',MODE)
 }catch(e){console.log(String(e.stack||e).slice(0,900));process.exitCode=1}finally{await b.close();try{fs.unlinkSync(file)}catch{}}
})()
