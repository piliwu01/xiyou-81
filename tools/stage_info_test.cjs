// 地圖關卡卷軸（三星條件、專屬成就）：node tools/stage_info_test.cjs [截圖資料夾]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),url=require('node:url')
const SHOT=process.argv[2],file=`outputs/stage-info-check-${process.pid}.html`,at='if(FAST){$("titlescr").classList.remove("on");openMap()}'
const HOOK=`if(FAST){window.check=c=>eval(c);$("titlescr").classList.remove("on");save.tut={skip:true,featskip:true,sfskip:true,prologue:true};for(const k of Object.keys(TUT))save.tut[k]=1
 window.Q=(k,n)=>Array.from({length:n},(_,i)=>({q:k+"題"+i,a:["正解"+k+i,"錯一","錯二","錯三"],x:"解析"}));cloudSave=async()=>true;cloudDirty=()=>{};
 save.cleared={1:3,2:1,3:2,4:3,t1:3,5:3,6:2,7:2};save.crit={5:[1,1,92,5],6:[0,1,72.5,5]};save.threeStarClaims=["5"];save.feat={gao:1};mapVol=2;openMap()}`
;(async()=>{const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});try{
 const src=fs.readFileSync('public/index.html','utf8').replace('<head>','<head><base href="../public/">');assert.ok(src.includes(at));fs.writeFileSync(file,src.replace(at,()=>HOOK))
 const p=await b.newPage({viewport:{width:1366,height:768}}),err=[];p.on('pageerror',e=>err.push(String(e.stack).slice(0,300)));await p.route('https://**/*',r=>r.abort());p.setDefaultTimeout(25000)
 await p.goto(url.pathToFileURL(file).href+'?fast');await p.waitForFunction(()=>window.check);const run=s=>p.evaluate(s=>check(s),s)
 await run('bankReady.then(()=>{EASY=Q("易",30);MED=Q("中",30);HARD=Q("難",30)})')
 const open=async i=>{await p.click(`.stg[data-i="${i}"]`);await p.waitForSelector('#stinfo.on');return p.innerText('#stinfo')},close=()=>p.click('#si-back')
 const ons=()=>p.locator('#si-body li.on').count()
 let t=await open(4);assert.equal(await ons(),3);assert.match(t,/已領取/);await close()
 t=await open(5);assert.equal(await ons(),2);assert.match(t,/最佳一場 72.5%/);assert.match(t,/高老莊的女婿/);assert.doesNotMatch(t,/還藏著/);await close()
 t=await open(6);assert.match(t,/待記錄[\s\S]*待記錄/);assert.match(t,/沒有專屬成就/);await p.keyboard.press('Escape');assert.equal(await p.locator('#stinfo.on').count(),0);assert.equal(await run('document.activeElement.dataset.i'),'6')
 t=await open(7);assert.equal(await ons(),0);assert.match(t,/還藏著 2 個/);assert.doesNotMatch(t,/流沙河的故人|定風/);await close()
 // 羈絆：沒湊成不洩漏組合；湊成後和編隊畫面相同
 t=await open(4);assert.match(t,/目前隊伍沒有羈絆，線索在「圖鑑」/);assert.equal(await run('TIES.some(t=>document.querySelector("#stinfo").innerText.includes(t.n))'),false);await close()
 await run('save.caught={niumo:true,honghai:true};window.old=[...pickAllies];pickAllies=["niumo","honghai","bl"]');t=await open(4);assert.match(t,/目前隊伍的羈絆：一家團圓，全隊攻擊 \+5%/);assert.match(await run('tieNote()'),/一家團圓[\s\S]*全隊攻擊 \+5%/);await close();await run('pickAllies=old;save.caught={}')
 // 每關星數＝亮起的印；綁定關卡的成就共 7 個，任何關卡都能達成的 5 個
 assert.equal(await run('STAGES.concat([1,2,3,4,5,6,7,8].map(v=>({id:"t"+v,t:1}))).every(s=>{const st=save.cleared[s.id]||0,n=(stageInfo(s.id,s.t?null:s).match(/li class="on"/g)||[]).length;return s.id===3||s.id===7?n===1:n===st})'),true)
 assert.equal(await run('FEATS.filter(f=>f.at&&STAGES.filter(s=>s.id===f.at||s.boss===f.at).length===1).length'),7);assert.equal(await run('FEATS.filter(f=>f.w&&!f.at).length'),5)
 // 三關「正解條件」與達成判定一致：在別的關卡不會達成
 assert.equal(await run('(()=>{const o=stage;stats={asked:0};const r=FEATS.filter(f=>f.at).every(f=>STAGES.filter(s=>s.id!==f.at&&s.boss!==f.at).every(s=>{stage=s;return !f.w({streak:0})}));stage=o;return r})()'),true)
 // 合併：星數高的優先，同星數取新的
 assert.deepEqual(await run('(()=>{const m={crit:{1:[1,1,90,1],2:[1,0,85,3],3:[0,0,50,1]}};xtMerge(m,{crit:{1:[0,1,70,9],2:[0,1,60,8],4:[0,0,40,1]}});return m.crit})()'),{1:[1,1,90,1],2:[0,1,60,8],3:[0,0,50,1],4:[0,0,40,1]})
 // 實際結算：較差的一場不蓋掉、同星數更新、三星寫入
 const end=async(asked,right,rev)=>{await run('stage=STAGES[5];leaveLobby();openTeam();$("tm-go").click()');await p.waitForFunction(()=>check('cmdOn'),null,{timeout:20000});return run(`(()=>{foes.forEach(f=>f.hp=0);stats.asked=${asked};stats.right=${right};reviveUsed=${rev};endBattle("win");document.querySelectorAll(".ov.on").forEach(e=>e.classList.remove("on"));return [save.cleared[6],save.crit[6].slice(0,3)]})()`)}
 assert.deepEqual(await end(10,2,true),[2,[0,1,72.5]]);assert.deepEqual(await end(10,9,true),[2,[1,0,90]]);assert.deepEqual(await end(10,10,false),[3,[1,1,100]])
 assert.equal(await run('JSON.parse(localStorage.getItem("xiyou-ch1-v1")).crit[6][2]'),100)
 // 版面
 await run('stage=null;save.cleared={1:3,2:1,3:2,4:3,t1:3,5:3,6:2,7:2,8:1};save.crit={6:[0,1,72.5,5]};mapVol=2;openMap()')
 for(const [w,h] of [[1920,1080],[1366,768],[1180,820],[820,1180],[390,844],[360,740],[844,390]]){await p.setViewportSize({width:w,height:h})
  for(const sel of ['[data-i="5"]','[data-i="6"]','[data-trial="2"]']){await p.click('.stg'+sel);await p.waitForTimeout(80);const r=await p.evaluate(()=>{const s=document.querySelector('.si'),g=document.querySelector('#si-go').getBoundingClientRect(),bad=[...s.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<0||r.right>innerWidth||e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')}).map(e=>e.tagName+e.textContent.slice(0,12));if(s.getBoundingClientRect().top<0)bad.push("卷軸超出上緣");return {bad,go:g.bottom<=innerHeight&&document.querySelector('#si-go').contains(document.elementFromPoint(g.x+g.width/2,g.y+g.height/2)),scroll:(e=>e.scrollHeight-e.clientHeight)(document.querySelector("#si-body"))}})
   assert.deepEqual(r.bad,[],w+sel);assert.ok(r.go,`${w}x${h} 出發鈕看不到`);if(r.scroll>1)console.log(`${w}x${h} ${sel} 內容可捲 ${r.scroll}px`);if(SHOT&&sel.includes('5'))await p.screenshot({path:`${SHOT}/si-${w}.png`});await close()}}
 // 出發：關卷軸、關地圖、進劇情或編隊
 await p.setViewportSize({width:1366,height:768});await p.click('.stg[data-i="5"]');await p.click('#si-go');await p.waitForFunction(()=>!document.querySelector('#map').classList.contains('on')&&!document.querySelector('#stinfo').classList.contains('on'));assert.equal(await run('stage.id'),6)
 assert.deepEqual(err,[]);console.log('地圖關卡卷軸測試通過')
}catch(e){console.log(String(e.stack||e).slice(0,900));process.exitCode=1}finally{await b.close();try{fs.unlinkSync(file)}catch{}}})()
