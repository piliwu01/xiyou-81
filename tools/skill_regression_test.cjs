// 逐技能完整對戰回歸：node tools/skill_regression_test.cjs [每組場數，預設 3]
// 直接載入 src/game.js 的實際戰鬥流程（開戰、主角指令、隊友、敵方回合、結算），略過動畫與音效。
// 涵蓋：4 位主角的攻擊／蓄力／招式／絕技／揭露弱點／收服、20 位神佛的加成＋法術＋合擊＋三項慧根能力、32 隻收服妖怪與 24 隻融合妖怪的被動。
// 每場第一次全隊合擊固定答對，確保每位神佛的合擊成功路徑一定被測到；其餘題目依易 85%／中 70%／難 55% 隨機。
const fs=require('node:fs'),assert=require('node:assert/strict');
const game=fs.readFileSync('src/game.js','utf8');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const loop=game.slice(game.indexOf('const loop=async()=>{')+'const loop='.length,game.indexOf('const startBattle=async()=>{')).trim().replace(/;$/,'');
const N=Number(process.argv[2]||3);
const STAGES_USED=[17,'t8']; // 一般關（1 魔王＋小妖）與雙魔王試煉

async function battle(cfg,seed){
  const c=fixture();let state=seed>>>0;c.Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  
  c.run(`globalThis.cfg=${JSON.stringify(cfg)};
    globalThis.log=[];globalThis.used={};globalThis.okUsed={};
    const keep=t=>{if(t!=null)log.push(String(t))};
    say=(line,who='')=>{keep(line);keep(who);return Promise.resolve()};sayOne=keep;sayWait=l=>{keep(l);return Promise.resolve()};
    bubble=(u,t)=>{keep(t);return Promise.resolve()};banner=t=>{keep(t);return Promise.resolve()};floatNum=(u,t)=>keep(t);
    update=()=>{if(foes[target]&&foes[target].hp<=0){const i=foes.findIndex(f=>f.hp>0);if(i>=0)target=i}};
    let lastCmd='';
    ask=async(q,label)=>{shuffle(q.a.slice());const prob=/易/.test(label)?.85:/難/.test(label)?.55:.7;const ok=Math.random()<prob||(/全隊合擊/.test(label)&&!stats.ultOkOnce&&(stats.ultOkOnce=1));if(inBattle)fuAnswer(ok);stats.asked++;if(ok){stats.right++;okUsed[lastCmd]=(okUsed[lastCmd]||0)+1;if(inBattle)sfGain(label)}else stats.wrongs.push(q);return ok};
    playerTurn=async()=>{
      if(round>150)throw Error('round cap');
      party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});
      update();boost=0;menuMode='main';resolveTurn=()=>{};cmdOn=true;
      const f=foes[target];const b=foes.find(x=>x.boss&&x.hp>0);
      let cmd;
      const gb=foes.find(x=>gourdReady(x));
      if(gb){target=foes.indexOf(gb);cmd='gourd'}
      else if(sfNow&&morale>=10&&energy>=3)cmd='ult';
      else if(sfNow&&round>=sfReady)cmd='sf';
      else if(energy>=3&&!(cfg.group==='神佛'&&!stats.ultDone))cmd='spc'; // 神佛組先把能量留給合擊
      else if(f&&!f.mini&&f.weak.some(w=>!w[1]))cmd='rev';
      else{cmd='skill';if(energy>0&&round%3===0)boost=Math.min(energy,round%6===0?3:1)}
      lastCmd=cmd+(boost?'+蓄力':'');used[lastCmd]=(used[lastCmd]||0)+1;if(cmd==='ult')stats.ultDone=1;await act(cmd);
    };
    for(let v=1;v<=8;v++)save.cleared['t'+v]=3;
    Object.keys(BOSS).forEach(k=>save.caught[k]=true);
    save.tut={skip:1,sfskip:1,featskip:1};
    const sf=cfg.sf||'';save.sf={eq:sf,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,60])),on:sf?[sf+'-0',sf+'-1',sf+'-2']:[]};
    EASY=[];MED=[];HARD=[];LORE={};pools={e:[],m:[],h:[]};
    for(const list of [EASY,MED,HARD])for(let i=0;i<40;i++)list.push({q:'測試'+i,a:['a','b','c','d'],t:'',x:'',noBook:true});
    stage=typeof cfg.stage==='string'?makeTrial(+cfg.stage.slice(1)):STAGES.find(s=>s.id===cfg.stage);
    if(cfg.gourd&&stage.boss)save.caught[stage.boss]=false;
    pickMain=cfg.main;pickAllies=cfg.allies;lastResult=null;
    for(const id of pickAllies)if(fuMap.has(id))fuData().own[id]=1;
    const realLoop=${loop};
    loop=()=>{globalThis.battlePromise=realLoop()};
  `);
  try{
    await c.run('startBattle()');await c.battlePromise;
    const r=c.run(`({result:lastResult&&lastResult.r,round,used,okUsed,caught:foes.some(f=>f.caughtNow),
      bad:[...party,...foes].filter(u=>!Number.isFinite(u.hp)||u.hp<0||u.hp>u.max+0.5||!Number.isFinite(u.max)).map(u=>u.n+':'+u.hp+'/'+u.max),
      badText:log.filter(t=>/undefined|NaN|\\[object/.test(t)).slice(0,3)})`);
    return r;
  }catch(e){return {result:'error',error:String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')}}
}

const configs=[];
for(const main of ['wk','bj','ss','bl'])for(const stage of STAGES_USED)configs.push({group:'主角',name:main,main,allies:['wk','bj','ss','bl'].filter(k=>k!==main),stage,sf:'',gourd:true});
const ctx=fixture();
const sfKeys=ctx.run('Object.keys(SF)'),monKeys=ctx.run('Object.keys(MPASSIVE)');
for(const sf of sfKeys)for(const stage of STAGES_USED)configs.push({group:'神佛',name:sf,main:'wk',allies:['bj','ss','bl'],stage,sf});
for(const m of monKeys)for(const stage of STAGES_USED)configs.push({group:'妖怪被動',name:m,main:'ss',allies:[m,'bj','wk'],stage,sf:'weituo'});

(async()=>{
  const failures=[],coverage={},rows=[];let total=0,wins=0;
  for(const cfg of configs){
    for(let i=0;i<N;i++){
      const r=await battle(cfg,20261202+i*104729+cfg.name.length*31+String(cfg.stage).length);total++;
      const tag=`${cfg.group}/${cfg.name}/第${cfg.stage}關/#${i+1}`;
      if(r.result==='error'){failures.push(tag+' 執行錯誤：'+r.error);continue}
      if(!['win','lose'].includes(r.result))failures.push(tag+' 沒有結算：'+r.result);
      if(r.bad.length)failures.push(tag+' 血量異常：'+r.bad.join(','));
      if(r.badText.length)failures.push(tag+' 文字異常：'+r.badText.join('／'));
      if(r.result==='win')wins++;
      const key=cfg.group+'/'+cfg.name;coverage[key]=coverage[key]||{used:{},ok:{},caught:0};
      for(const [k,v] of Object.entries(r.used))coverage[key].used[k]=(coverage[key].used[k]||0)+v;
      for(const [k,v] of Object.entries(r.okUsed))coverage[key].ok[k]=(coverage[key].ok[k]||0)+v;
      if(r.caught)coverage[key].caught++;
      rows.push({tag,result:r.result,round:r.round});
    }
  }
  // 覆蓋檢查：每位主角每種指令都答對成功過；每位神佛的法術與合擊都成功發動過。
  for(const main of ['wk','bj','ss','bl']){const cv=coverage['主角/'+main];
    for(const k of ['skill','spc','rev','gourd'])if(!cv.ok[k])failures.push(`主角 ${main} 的 ${k} 沒有成功發動過`);
    if(!Object.keys(cv.ok).some(k=>k.includes('蓄力')))failures.push(`主角 ${main} 沒有成功蓄力過`);
    if(!cv.caught)failures.push(`主角 ${main} 沒有成功收服過`);}
  for(const sf of sfKeys){const cv=coverage['神佛/'+sf];for(const k of ['sf','ult'])if(!cv.ok[k])failures.push(`神佛 ${sf} 的 ${k} 沒有成功發動過`)}
  fs.mkdirSync('outputs',{recursive:true});
  fs.writeFileSync('outputs/skill_regression.json',JSON.stringify({method:'actual game code, headless full battles; not human play',N,total,wins,failures,coverage,rows},null,2));
  console.log(`完整對戰 ${total} 場（勝 ${wins}），設定 ${configs.length} 組：主角 8、神佛 ${sfKeys.length*2}、妖怪被動 ${monKeys.length*2}`);
  if(failures.length){console.log(failures.slice(0,40).join('\n'));console.log(`\n失敗 ${failures.length} 項`);process.exitCode=1}
  else console.log('全部通過：沒有執行錯誤、未結算、血量異常或 undefined／NaN 文字；所有主角指令、收服與神佛法術／合擊皆成功發動');
})().catch(e=>{console.error(e);process.exitCode=1});
