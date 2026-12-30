// 魔王記仇、羈絆、隱藏成就、節慶活動：node tools/extras_test.cjs core|lamp|nian|xmas|newyear|fests|fests2 [截圖資料夾]（三段互不相依，可同時跑兩段）
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),url=require('node:url')
const [,,MODE='core',SHOT]=process.argv,file=`outputs/extras-check-${process.pid}.html`
const HOOK=`if(FAST){window.check=code=>eval(code)
 $("titlescr").classList.remove("on");save.tut={skip:true,featskip:true,sfskip:true,prologue:true};for(const k of Object.keys(TUT))save.tut[k]=1
 window.Q=(k,n)=>Array.from({length:n},(_,i)=>({q:k+"題"+i,a:["正解"+k+i,"錯一","錯二","錯三"],x:"解析"}))
 cloudSave=async()=>true;cloudDirty=()=>{};window.says=[];const s0=sayOne;sayOne=(...a)=>{says.push(a);return s0(...a)};const b0=bubble;bubble=(u,t,...r)=>{says.push([u?.n+"："+t]);return b0(u,t,...r)};openLobby()}`
let pass=0;const ok=n=>{pass++;console.log('通過：'+n)}
;(async()=>{const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});try{
 const src=fs.readFileSync('public/index.html','utf8').replace('<head>','<head><base href="../public/">'),at='if(FAST){$("titlescr").classList.remove("on");openMap()}'
 assert.ok(src.includes(at));let html=src.replace(at,()=>HOOK)
 html=html.replace('const sayOne=','let sayOne=').replace('const bubble=','let bubble=');fs.writeFileSync(file,html)
 const p=await b.newPage({viewport:{width:1366,height:768}}),err=[];p.on('pageerror',e=>err.push(String(e.stack).slice(0,300)));await p.route('https://**/*',r=>r.abort());p.setDefaultTimeout(20000)
 const go=q=>p.goto(url.pathToFileURL(file).href+'?fast'+q),run=s=>p.evaluate(s=>check(s),s),bank=()=>run('bankReady.then(()=>{EASY=Q("易",30);MED=Q("中",30);HARD=Q("難",30)})')
 const shot=async n=>{if(SHOT)await p.screenshot({path:`${SHOT}/ex-${n}.png`}).catch(()=>{})}
 if(MODE==='core'){
 await go('');await bank()
 // 資料完整
 const bad=await run(`Object.keys(BOSS).filter(k=>!GRUDGE[k]||GRUDGE[k].length!==2||GRUDGE[k].some(x=>x.length>24)).concat(TIES.flatMap(t=>[...t.who,...t.say.map(s=>s[0])].filter(k=>!CH[k]&&!BOSS[k])),LAMPS.filter(l=>new Set([l[2],...l[3]]).size!==4||l[3].length!==3).map(l=>l[1]))`);assert.deepEqual(bad,[])
 for(const y of [2027,2028,2029,2030])assert.equal(await run(`new Set([0,1,2,3,4,5,6].flatMap(i=>lampPick({i,day:"${y}-02-20"}).map(l=>l[1]))).size`),21);ok('32 隻魔王台詞、10 組羈絆、24 道燈謎格式正確，7 天不重複')
 // 日期（台北時間）
 const at0=async d=>run(`(f=>f&&f.k+f.i)(festAt(Date.parse("${d}+08:00")))`)
 for(const [d,x] of [['2027-03-09T00:00','arbor0'],['2027-04-05T12:00','qingming3'],['2027-05-09T23:59','mother6'],['2027-05-10T00:00','null'],['2028-05-14T12:00','mother6'],['2027-06-09T12:00','duanwu3'],['2027-07-23T12:00','dashu4'],['2027-08-08T12:00','qixi3'],['2027-08-16T12:00','zhongyuan3'],['2027-09-15T12:00','moon3'],['2027-10-08T12:00','chongyang3'],['2028-10-29T12:00','chongyang6'],['2028-10-30T00:00','halloween2'],['2027-10-31T12:00','halloween3'],['2027-11-07T12:00','lidong3'],['2031-02-01T12:00','null'],['2031-03-12T12:00','arbor3'],['2027-02-04T23:59','null'],['2027-02-05T00:00','nian0'],['2027-02-11T23:59','nian6'],['2027-02-12T00:00','null'],['2027-02-17T00:00','lamp0'],['2027-02-20T12:00','lamp3'],['2027-02-23T23:59','lamp6'],['2027-02-24T00:00','null'],['2026-12-28T23:59','null'],['2026-12-29T00:00','newyear0'],['2026-12-31T12:00','newyear2'],['2027-01-01T00:00','newyear3'],['2027-01-04T23:59','newyear6'],['2027-01-05T00:00','null'],['2027-12-18T23:59','null'],['2027-12-19T00:00','xmas0'],['2035-12-25T23:59','xmas6'],['2027-12-26T00:00','null'],['2028-01-25T00:00','nian0'],['2030-02-17T12:00','lamp3']])assert.equal(String(await at0(d)),x,d)
 assert.equal(await run('DY_IDS.some(k=>FEST[k])||DY_IDS.length!==5'),false);ok('活動日期從台北午夜開始與結束，今日一難不會抽到年獸')
 // 全年每月都有活動；兩個活動不會同一天衝突到看不到
 const seen=await run(`(()=>{const r={},m=new Set;for(let y=2027;y<2031;y++)for(let d=Date.parse(y+"-01-01T04:00Z");d<Date.parse((y+1)+"-01-01T00:00Z");d+=864e5){const f=festAt(d);if(f){r[y+f.k]=(r[y+f.k]||0)+1;m.add(y+"-"+gcDay(d).slice(5,7))}}return {few:Object.entries(r).filter(e=>e[1]<5),n:Object.keys(r).length,m:m.size}})()`)
 assert.deepEqual(seen.few,[]);assert.equal(seen.n,60);console.log('2027～2030 有活動的月份',seen.m,'/ 48');assert.equal(seen.m,47) /* 只有 2028 年 6 月沒有：那年端午在 5 月 28 日 */
 // 難度：全易題答對 3 題以下打不贏的不應超過一半；任何活動答對 4 題（只錯 1 題）都有機會贏，全對一定贏
 const odds=await run(`Object.keys(FEST).filter(k=>FEST[k].who).map(k=>{const win=(lv,mask)=>{let s={n:0,run:0,brk:false,hp:DY_FOES[k].hp};for(let i=0;i<5&&s.hp>0;i++)s=dyStep(k,s,lv,!!(mask>>i&1));return s.hp<=0},c=(lv,q)=>{const a=[...Array(32).keys()].filter(m=>[0,1,2,3,4].filter(i=>m>>i&1).length===q);return a.filter(m=>win(lv,m)).length+"/"+a.length};return [k,c("e",3),c("e",4),c("e",5),c("h",2),c("h",3),c("h",4)]})`)
 console.log('  勝算（易題對 3／4／5，難題對 2／3／4）');for(const o of odds){console.log('  '+o.join('　'));assert.equal(o[3],'1/1');assert.equal(o[6],'5/5');assert.notEqual(o[2],'0/5')}
 // 籤的紀錄滿了：先刪最舊，本月日曆的紀錄要留著
 assert.deepEqual(await run(`(()=>{const g=save.gacha.tl;save.gacha.tl={};for(let i=0;i<210;i++)save.gacha.tl["tw-2027-01-"+i]=1;save.gacha.tl["dy-2030-12-20-0"]=1;gcTicket("fest-2030-12-19");const r=[Object.keys(save.gacha.tl).length,save.gacha.tl["dy-2030-12-20-0"],save.gacha.tl["fest-2030-12-19"]];save.gacha.tl=g;save.gacha.tix--;return r})()`),[200,1,1]);ok('全年 15 個活動每月都有、勝算合理、送籤紀錄先刪最舊')
 // 記仇
 assert.equal(await run('grudgeLine(STAGES[0])'),'');await run('save.sl[1]=[1,0,5,2]');assert.equal(await run('grudgeLine(STAGES[0])===GRUDGE.yin[0]'),true)
 await run('save.grudge.yin=[1,0,5]');assert.equal(await run('grudgeLine(STAGES[0])===GRUDGE.yin[1]'),true);assert.equal(await run('grudgeLine({...STAGES[0],tower:true})'),'')
 assert.deepEqual(await run(`(()=>{const m={grudge:{yin:[1,0,5],te:[0,2,9]},feat:{a:9}};xtMerge(m,{grudge:{yin:[0,1,8],te:[1,0,3]},feat:{a:4,b:7}});return m})()`),{crit:{},grudge:{yin:[0,1,8],te:[0,2,9]},feat:{a:4,b:7},jie:{}});ok('記仇：沒打過、輸過、贏過三種台詞；舊存檔可判斷；兩台裝置合併')
 // 真實開戰：20 關帶一家團圓
 await run('for(let i=1;i<=32;i++)save.cleared[i]=1;for(let v=1;v<=8;v++)save.cleared["t"+v]=1;for(const k in BOSS)save.caught[k]=true;save.grudge.niumo=[0,3,1];SHINY_OFF=1;Math.random0=Math.random');
 await run('leaveLobby();pickMain="wk";pickAllies=["niumo","honghai","bl"];stage=STAGES[19];openTeam()');assert.match(await p.textContent('#tm-note'),/羈絆「一家團圓」：全隊攻擊 \+5%/);await shot('team')
 const start=()=>run('const r=Math.random;Math.random=()=>.99;beginBattle().finally?.(()=>0);setTimeout(()=>Math.random=r,3000);0').catch(()=>run('Math.random=()=>.99;$("tm-go").click()'))
 await start();await p.waitForFunction(()=>check('$("intro-q").textContent')!=='');assert.equal(await run('$("intro-q").textContent===GRUDGE.niumo[0]'),true)
 await p.waitForFunction(()=>says.some(s=>s[0].includes('羈絆「一家團圓」')));const s=await run('says.filter(s=>/孩兒來了|跟爹|羈絆/.test(s[0])).map(s=>s[0])');assert.equal(s.length,3);assert.match(s[2],/手也軟了/);assert.ok(await run('save.feat["t-family"]>0'));await shot('tie');ok('正式開戰：牛魔王嘲諷、父子對話、羈絆加成')
 await p.waitForFunction(()=>check('cmdOn'));
 // 贏：成就揭曉
 await run('stats.asked=10;stats.right=10;foes.forEach(f=>f.hp=0);endBattle("win")');const r=await p.textContent('#end-r');for(const n of ['不必看穿','清官難斷家務事','一字不差','百折不撓'])assert.ok(r.includes(n),n);assert.ok(!r.includes('師徒同心'))
 assert.deepEqual(await run('save.grudge.niumo.slice(0,2)'),[1,0]);assert.equal(await run('save.gacha.tl["feat-blind"]'),1);await shot('end')
 const tix=await run('save.gacha.tix');assert.equal(await run('featGive("blind")'),null);assert.equal(await run('save.gacha.tix'),tix);ok('結算揭曉成就、每個只送一次籤')
 await run('$("end").classList.remove("on");openDex();openFeats()');assert.match(await p.textContent('#feats-list'),/隱藏成就　4 \/ 17/);await shot('feats')
 }
 const wide=async sel=>{for(const [w,h] of [[1920,1080],[1366,768],[820,1180],[390,844],[360,740]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(120)
  const o=await p.evaluate(s=>[...document.querySelectorAll(s+' button,'+s+' b,'+s+' p,'+s+' img')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<-1||r.right>innerWidth+1||!e.classList.contains('jcard')&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')}).map(e=>e.textContent.slice(0,20)),sel);assert.deepEqual(o,[],w+sel);await shot(sel.slice(1)+w)}await p.setViewportSize({width:1366,height:768})}
 if(MODE==='core'){await run('openDex();openFeats()');await wide('#feats');ok('成就冊五種尺寸不出界')}
 // 節慶：試玩模式不給獎勵
 if(MODE==='lamp'){await go('&fest=lamp');await bank();const t0=await run('save.gacha.tix');await run('journeyUI.home()');await wide('#jr');await shot('home');await p.setViewportSize({width:390,height:844});await shot('home390');await p.setViewportSize({width:1366,height:768});await p.click('[data-act=fest]');await wide('#jr')
 const lamp=async(i,good)=>{await p.click(`[data-act="fs-lamp:${i}"]`);await p.waitForSelector('#q-o .opt');const a=await run(`lampPick(festNow())[${i}][${good?2:3}]${good?'':'[0]'}`);await p.locator('#q-o .opt').filter({hasText:a}).first().click();await p.waitForFunction(()=>!document.querySelector('#jr').hidden)}
 await lamp(0,false);assert.match(await p.textContent('#jr'),/沒猜中/);for(const i of [0,1,2])await lamp(i,true);assert.match(await p.textContent('#jr'),/試玩模式，沒有獎勵/);assert.equal(await run('save.gacha.tix'),t0);assert.equal(await run('Object.keys(save.wrong).length'),0);ok('燈謎：猜錯可再猜、不進錯題本、試玩不給獎勵')}
 // 年獸：正式日期
const Y=MODE==='fests'?null:{nian:['2027-02-06',/年獸嚇跑了/,/爆竹一聲除舊歲/,'年獸：輸贏、爆竹加倍'],xmas:['2027-12-24',/禮物追回來了/,/物歸原主/,'雪鹿大王：輸贏、禮物加傷'],newyear:['2026-12-31',/新年鐘聲響了/,/辭舊迎新/,'倒數鐘王：輸贏、倒數加傷']}[MODE]
 if(Y){await go('');await bank();await run('Date.now0=Date.now;window.D=Date.parse("'+Y[0]+'T10:00+08:00")-Date.now();Date.now=()=>Date.now0()+D');const t1=await run('save.gacha.tix')
 assert.equal(await run('festUI.dot()'),true)
 const fight=async good=>{await run('journeyUI.home()');await p.click('[data-act=fest]');await shot(MODE);await p.click('[data-act=fs-go]')
  for(let i=0;i<5;i++){await p.waitForFunction(()=>!document.querySelector('#dy-e').disabled||document.querySelector('#dyend.on'));if(await p.locator('#dyend.on').count())break;if(i===2)await shot(MODE+'fight');await p.click('#dy-e');await p.waitForSelector('#q-o .opt');await p.locator('#q-o .opt').filter({hasText:good?'正解':'錯一'}).click();await p.waitForFunction(()=>!document.querySelector('#qov.on'))}
  await p.waitForSelector('#dyend.on');const t=await p.textContent('#dyend');await shot(MODE+'end'+good);await p.click('#dy-ok');await p.waitForSelector('[data-act=fs-go]');return t}
 assert.match(await fight(false),/差一點點/);assert.equal(await run('save.gacha.tix'),t1);const w=await fight(true);assert.match(w,Y[1]);assert.match(w,/取經籤 \+1/);assert.match(w,Y[2]);assert.match(w,/答對 4 題/)
 assert.equal(await run('save.gacha.tix'),t1+2);assert.match(await fight(true),/已經領過/);assert.equal(await run('save.gacha.tix'),t1+2);assert.equal(await run('festUI.dot()'),false);assert.deepEqual(await run('save.daily.d'),{});ok(Y[3]+'、每天一次獎勵，不影響今日一難的章')
 await run('$("jr").hidden=true;openLobby();openDaily()');await p.click('#dy-go');await p.waitForFunction(()=>!document.querySelector('#dy-e').disabled);await p.click('#dy-quit');assert.equal(await run('$("jr").hidden'),true);ok('今日一難照常開始與離開')}
 // 每個打妖怪的活動：真的打一場（試玩模式），圖都讀得到、不出界
 if(MODE==='fests'||MODE==='fests2'){const L=['arbor','qingming','mother','duanwu','dashu','qixi','zhongyuan','moon','chongyang','halloween','lidong'],part=MODE==='fests'?L.slice(0,6):L.slice(6)
  for(const k of part){await go('&fest='+k);await bank();await run('journeyUI.home()');await p.click('[data-act=fest]');await p.waitForFunction(()=>[...document.querySelectorAll('#jr img')].every(i=>i.complete&&i.naturalWidth));await shot('f-'+k)
   await p.setViewportSize({width:390,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=391&&[...document.querySelectorAll('#jr p,#jr h1,#jr h2,#jr img')].every(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=391})),k);await p.setViewportSize({width:1366,height:768})
   await p.click('[data-act=fs-go]');for(let i=0;i<5;i++){await p.waitForFunction(()=>!document.querySelector('#dy-e').disabled||document.querySelector('#dyend.on'));if(await p.locator('#dyend.on').count())break;if(i===1)await shot('g-'+k)
    await p.click('#dy-h');await p.waitForSelector('#q-o .opt');await p.locator('#q-o .opt').filter({hasText:'正解'}).click();await p.waitForFunction(()=>!document.querySelector('#qov.on'))}
   await p.waitForSelector('#dyend.on');const t=await p.textContent('#dyend');assert.ok(t.includes(await run(`FEST.${k}.win`))&&t.includes('試玩模式'),t);assert.ok(await run('$("dy-foe").naturalWidth>0'),k);console.log('  打完 '+k)}
  ok('節慶妖怪實際打完一場')}
 assert.deepEqual(err,[]);console.log('全部通過 '+pass)
}finally{await b.close();fs.rmSync(file,{force:true})}})().catch(e=>{console.error(e);process.exit(1)})
