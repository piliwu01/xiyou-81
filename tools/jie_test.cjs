// 再劫難度：node tools/jie_test.cjs [截圖資料夾]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),url=require('node:url')
const SHOT=process.argv[2],file=`outputs/zz-jie-${process.pid}.html`,at='if(FAST){$("titlescr").classList.remove("on");openMap()}'
const HOOK=`if(FAST){window.check=c=>eval(c);$("titlescr").classList.remove("on");save.tut={skip:true,featskip:true,sfskip:true,prologue:true};for(const k of Object.keys(TUT))save.tut[k]=1
 window.Q=(k,n)=>Array.from({length:n},(_,i)=>({q:k+"題"+i,a:["正解"+k+i,"錯一","錯二","錯三"],x:"解析"}));cloudSave=async()=>true;cloudDirty=()=>{};window.confirm=()=>true;
 for(const s of STAGES)save.cleared[s.id]=2;for(let v=1;v<8;v++)save.cleared["t"+v]=2;save.dan=100;mapVol=8;openMap()}`
;(async()=>{const b=await chromium.launch({channel:'msedge',headless:true,args:['--mute-audio']});try{
 const src=fs.readFileSync('public/index.html','utf8').replace('<head>','<head><base href="../public/">');assert.ok(src.includes(at));fs.writeFileSync(file,src.replace(at,()=>HOOK))
 const p=await b.newPage({viewport:{width:1366,height:768}}),err=[];p.on('pageerror',e=>err.push(String(e.stack).slice(0,300)));await p.route('https://**/*',r=>r.abort());p.setDefaultTimeout(20000)
 await p.goto(url.pathToFileURL(file).href+'?fast');await p.waitForFunction(()=>window.check);const run=s=>p.evaluate(s=>check(s),s)
 await run('bankReady.then(()=>{EASY=Q("易",30);MED=Q("中",30);HARD=Q("難",30)})')
 const st='.stg[data-i="31"]',lv=i=>p.click(`#si-jie [data-lv="${i}"]`),vis=()=>p.isVisible('#si-jie')
 // 沒通過第八卷試煉不出現
 await p.click(st);assert.equal(await vis(),false);await p.click('#si-back');await run('save.cleared.t8=1;0')
 // 妖丹不夠的難度不能選
 await run('save.dan=25;0');await p.click(st);assert.equal(await vis(),true);assert.deepEqual(await run('[...document.querySelectorAll("#si-jie button")].map(b=>b.disabled)'),[false,false,false,true]);await p.click('#si-back')
 // Tab 只在卷軸內循環
 await p.click(st);const seen=new Set();for(let i=0;i<7;i++){await p.keyboard.press('Tab');seen.add(await run('document.activeElement.id||document.activeElement.dataset.lv'))}assert.deepEqual([...seen].sort(),['0','1','2','si-back','si-go']);await p.click('#si-back')
 const start=async(tier,sel=st)=>{await run('document.querySelectorAll(".ov.on").forEach(e=>e.classList.remove("on"));openMap();0');await p.click(sel);if(tier)await lv(tier);await p.click('#si-go')
  for(let i=0;i<80&&!await run('$("team").classList.contains("on")');i++){await run('(()=>{const s=document.querySelector("#story.on,.story.on");const b=[...document.querySelectorAll("button")].find(b=>b.offsetParent&&/略過|跳過/.test(b.textContent));if(b)b.click();else $("game").click()})()');await p.waitForTimeout(60)}
  await run('pickMain="wk";pickAllies=["bj","ss","bl"];Math.random=()=>.9;openTeam();0');const note=await p.innerText('#tm-note');await p.click('#tm-go');await p.waitForFunction(()=>check('cmdOn'));return {note,foes:await run('foes.filter(f=>!f.mini||1).map(f=>[f.max,f.atk])'),dan:await run('save.dan'),tag:await run('$("intro").querySelector("small").textContent')}}
 const finish=r=>run(`(()=>{if("${r}"==="win")foes.forEach(f=>f.hp=0);stats.asked=10;stats.right=9;endBattle("${r}");const t=$("end-r").innerText;return [t,save.dan,JSON.stringify(save.sl)]})()`)
 await run('save.dan=100;0');const base=await start(0);assert.equal(base.dan,100);assert.equal(base.tag,'BOSS');assert.doesNotMatch(base.note,/再劫/);await finish('win');const sl0=await run('JSON.stringify(save.sl)')
 const want=[[2,1.4,10],[3,1.8,20],[4,2.8,30]]
 for(const [i,[h,a,fee]] of want.entries()){await run('save.dan=100;0');const x=await start(i+1);assert.equal(x.dan,100-fee);assert.match(x.note,new RegExp(`血量 ×${h}、攻擊 ×${a}，出戰花 ${fee} 顆`));assert.equal(x.tag,`再劫${'一二三'[i]}重`)
  x.foes.forEach(([m,k],j)=>{assert.ok(Math.abs(m/base.foes[j][0]-h)<.02,'血 '+m);assert.ok(Math.abs(k/base.foes[j][1]-a)<.06,'攻 '+k+'/'+base.foes[j][1])})
  const [t,,sl]=await finish(i===2?'lose':'win');assert.match(t,new RegExp(`入場花 ${fee} 顆`));assert.equal(sl,sl0,'不計入一般統計');assert.equal(await run('save.jie[32]'),Math.min(i+1,2));assert.deepEqual(await run(`save.jl['32-${i+1}']`),[1,i===2?0:1,10,9])}
 // 再戰一次：沿用難度、再收一次；妖丹不夠就不能出戰
 await run('save.dan=30;0');await p.click('#e-retry');assert.equal(await run('$("tm-go").disabled'),false);await run('save.dan=29;drawTeam();0');assert.equal(await run('$("tm-go").disabled'),true);assert.match(await p.innerText('#tm-note'),/妖丹不夠/)
 // 回地圖就清掉；大雷音寺、鎮妖塔不套用
 await p.click('#tm-back');assert.equal(await run('jieSel.lv'),0);assert.equal(await run('jieSel={lv:3,id:"tw1"};stage=towerStage(1);const z=jieNow();stage=null;jieSel={lv:0,id:""};z'),null)
 // 中途離開不退；程式出錯退還；兩者都不算進勝敗紀錄
 await run('window.jl0=JSON.stringify(save.jl);0')
 await run('save.dan=100;0');await start(2);await run('resolveTurn("leave");0');await p.waitForFunction(()=>!check('inBattle'));assert.equal(await run('save.dan'),80)
 await start(2);assert.equal(await run('save.dan'),60);await run('battleFail(Error("測試"));0');assert.equal(await run('save.dan'),80)
 await run('document.querySelectorAll(".ov.on").forEach(e=>e.classList.remove("on"));$("story")&&$("story").classList.remove("on");0')
 assert.equal(await run('JSON.stringify(save.jl)===jl0'),true)
 // 勝敗紀錄合併：兩台裝置各自新增的場次相加，沒有起點時取場數多的
 assert.deepEqual(await run('(()=>{const b=copyProgress(save);b.jl={"32-1":[2,1,20,15]};const r=copyProgress(b),l=copyProgress(b);r.jl["32-1"]=[3,2,30,24];r.jl["5-2"]=[1,0,9,4];l.jl["32-1"]=[4,1,40,29];return [mergeSave(r,l,progressBase(b)).jl,mergeSave(r,l).jl["32-1"]]})()'),[{'32-1':[5,2,50,38],'5-2':[1,0,9,4]},[4,1,40,29]])
 // 稱號：5 關、較高算進較低、預設順序、合併取較高
 assert.deepEqual(await run('save.jie={1:3,2:2,3:2,4:1};jieTitles()'),[]);assert.deepEqual(await run('save.jie[5]=2;jieTitles()'),['再入紅塵']);assert.deepEqual(await run('save.jie[4]=3;jieTitles()'),['百劫不磨','再入紅塵'])
 assert.deepEqual(await run('save.tower.title={top:1};save.jie={1:3,2:3,3:3,4:3,5:3};gcTitles().slice(0,4)'),['鬥戰勝佛','百劫不磨','鎮妖塔・塔頂','再入紅塵'])
 assert.deepEqual(await run('(()=>{const m={jie:{1:1,2:3}};xtMerge(m,{jie:{1:2,3:1}});return m.jie})()'),{1:2,2:3,3:1});assert.deepEqual(await run('(()=>{const m={};xtMerge(m,{});return m.jie})()'),{})
 // 版面
 await run('save.dan=4011;save.jie={32:2,t8:3};stage=null;0')
 for(const [w,h] of [[1920,1080],[1366,768],[1180,820],[820,1180],[390,844],[360,740],[844,390]]){await p.setViewportSize({width:w,height:h})
  for(const sel of [st,'.stg[data-trial="8"]'])for(const i of [0,3]){await run('document.querySelectorAll(".ov.on").forEach(e=>e.classList.remove("on"));mapVol=8;openMap();0');await p.click(sel);if(i)await lv(i);await p.waitForTimeout(80)
   const r=await p.evaluate(()=>{const s=document.querySelector('.si'),bad=[...s.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<0||r.right>innerWidth||e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline')}).map(e=>e.tagName+e.textContent.slice(0,12));for(const b of s.querySelectorAll('button')){const q=b.getBoundingClientRect();if(!b.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2)))bad.push('點不到 '+b.textContent)}if(s.getBoundingClientRect().top<0||s.getBoundingClientRect().bottom>innerHeight+1)bad.push('卷軸出界');return {bad,body:document.querySelector('#si-body').clientHeight}})
   assert.deepEqual(r.bad,[],w+sel);assert.ok(r.body>=60,`${w} 內容只剩 ${r.body}`);if(SHOT&&i===3&&sel===st)await p.screenshot({path:`${SHOT}/jie-${w}.png`})}}
 assert.deepEqual(err,[]);console.log('再劫難度測試通過')
}catch(e){console.log(String(e.stack||e).slice(0,1200));process.exitCode=1}finally{await b.close();try{fs.unlinkSync(file)}catch{}}})()
