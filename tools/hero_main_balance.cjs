// 四位主角平衡分析（唯讀）：node tools/hero_main_balance.cjs [每關場數，預設 30] [關卡，預設全部 1～32 與 t1～t8] [設定，預設 p85,p60,p60sf] [輸出檔] [主角，逗號分隔，預設全部]
// 用實際遊戲程式（src/game.js）無畫面對戰。隊伍＝四師徒，分別讓每位當主角（其餘三位當隊友），不帶收服妖怪、不配天賦。
// 設定：p85＝答對 85% 不帶神佛；p60＝答對 60% 不帶神佛；p60sf＝答對 60% 帶太白金星（第一卷不帶）。
const fs=require('node:fs');
// 試算用：環境變數 SF_VARIANT='[["原字串","新字串"],...]' 只在記憶體中替換 src/game.js，不改原檔。
const VAR=process.env.SF_VARIANT?JSON.parse(process.env.SF_VARIANT):[];
if(VAR.length){const rf=fs.readFileSync.bind(fs);fs.readFileSync=(f,...a)=>{let t=rf(f,...a);if(typeof t==='string'&&/game\.js$/.test(String(f)))for(const [o,n] of VAR){if(!t.includes(o))throw Error('試算字串找不到：'+o);t=t.split(o).join(n)}return t}}
const game=fs.readFileSync('src/game.js','utf8');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const loop=game.slice(game.indexOf('const loop=async()=>{')+'const loop='.length,game.indexOf('const startBattle=async()=>{')).trim().replace(/;$/,'');
const N=Number(process.argv[2]||30);
const XTQ_P=+(game.match(/abOn\("erlang-1"\)&&f&&f\.hp>0&&Math\.random\(\)<([.\d]+)/)||[0,.25])[1];
const STAGES_USED=(process.argv[3]||[...Array(32)].map((_,i)=>i+1).concat([1,2,3,4,5,6,7,8].map(v=>'t'+v)).join(',')).split(',').map(x=>/^t/.test(x)?x:+x);
const SETS=(process.argv[4]||'p85,p60,p60sf').split(',');
const OUT=process.argv[5]||'outputs/hero_main_balance.json';
const MINI_SWAP=''; // 主角平衡不換小妖
// 環境變數 TALENT='{"war":3,"guard":2,"self":0}'：主角帶這組天賦（各分支 0～3 層，總花費最多 9 點）。
const TALENT_BUILD=process.env.TALENT?JSON.parse(process.env.TALENT):null;
const HEROES=process.argv[6]?process.argv[6].split(','):['wk','bj','ss','bl'];
const VOL1_LAST=Math.max(...[...game.matchAll(/\{id:(\d+),(?!vol:)/g)].map(m=>+m[1]));

async function battle(hero,sf,stageId,p,seed){
  const c=fixture();let state=seed>>>0;c.Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  Object.assign(c,{P:p,hero,SFK:sf,SID:stageId,XTQ_P,SWAP:MINI_SWAP,TB:TALENT_BUILD});
  c.run(`
    update=()=>{if(foes[target]&&foes[target].hp<=0){const i=foes.findIndex(f=>f.hp>0);if(i>=0)target=i}};
    /* 測試夾具把 xtq 當畫面演出略過；它其實是二郎神「哮天犬」的追擊，這裡接回原本的效果（數值跟著 src/game.js） */
    xtq=async f=>{if(abOn("erlang-1")&&f&&f.hp>0&&Math.random()<XTQ_P){await strike(main,f,{mult:.6})}};
    ask=async(q,label)=>{shuffle(q.a.slice());
      const prob=Math.max(0,Math.min(1,P+(/易|基本/.test(label)?.15:/難|挑戰/.test(label)?-.15:0)));
      const ok=Math.random()<prob;stats.asked++;if(ok){stats.right++;if(inBattle)sfGain(label)}else stats.wrongs.push(q);return ok};
    playerTurn=async()=>{
      if(round>200)throw Error('round cap');
      party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});
      update();boost=0;menuMode='main';resolveTurn=()=>{};cmdOn=true;
      const f=foes[target];
      let cmd=sfNow&&morale>=10&&energy>=3?'ult':sfNow&&round>=sfReady?'sf':energy>=3?'spc':f&&!f.mini&&f.weak.some(w=>!w[1])?'rev':'skill';
      await act(cmd)};
    for(let v=1;v<=8;v++)save.cleared['t'+v]=3;
    Object.keys(BOSS).forEach(k=>save.caught[k]=true);
    save.tut={skip:1,sfskip:1};
    if(TB){save.cleared[1]=3;save.talents={[hero]:{...TB}};save.talentEdited={[hero]:1}} /* 天賦：打滿第 1 關與 8 卷試煉＝9 點上限 */
    save.sf={eq:SFK,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,60])),on:SFK?[SFK+'-0',SFK+'-1',SFK+'-2']:[]};
    EASY=[];MED=[];HARD=[];LORE={};pools={e:[],m:[],h:[]};
    for(const list of [EASY,MED,HARD])for(let i=0;i<40;i++)list.push({q:'測試'+i,a:['a','b','c','d'],t:'',x:'',noBook:true});
    stage=typeof SID==='string'?makeTrial(+SID.slice(1)):STAGES.find(s=>s.id===SID);
    if(SWAP&&!stage.trial)stage={...stage,mini:SWAP==='none'?[]:stage.mini.map(()=>({raid:'wolf',shield:'pangolin',heal:'fox'})[SWAP])};
    pickMain=hero;pickAllies=['wk','bj','ss','bl'].filter(k=>k!==hero);lastResult=null;
    const realLoop=${loop};
    loop=()=>{globalThis.battlePromise=realLoop()};
  `);
  try{await c.run('startBattle()');await c.battlePromise;
    return c.run('({tl:JSON.stringify(main.talents||{}),mx:main.max,vol:stage.vol||1,r:lastResult.r,round,hp:party.reduce((a,p)=>a+Math.max(0,p.hp),0)/party.reduce((a,p)=>a+p.max,0)})');
  }catch(e){return {r:'error',error:String(e).slice(0,160)}}
}

(async()=>{
  const rows=[],errors=[];
  for(const h of HEROES){
    const row={hero:h,bySet:{}};
    for(const set of SETS){const p=set.startsWith('p85')?.85:.6;let w=0,n=0,rounds=0,hpSum=0;const byVol={};
      for(const st of STAGES_USED){
        const sf=set.endsWith('sf')&&!(st==='t1'||(typeof st==='number'&&st<=VOL1_LAST))?'taibai':'';
        for(let i=0;i<N;i++){
          const r=await battle(h,sf,st,p,20261203+i*7919+(typeof st==='number'?st:+st.slice(1)+100)*17+h.charCodeAt(0)*3);
          if(r.r==='error'){errors.push(`${h}/${st}/${set}: ${r.error}`);continue}
          n++;rounds+=r.round;const v=byVol[r.vol]=byVol[r.vol]||[0,0];v[1]++;if(r.r==='win'){w++;v[0]++;hpSum+=r.hp}}}
      row.bySet[set]={win:+(w/n).toFixed(3),n,rounds:+(rounds/n).toFixed(1),hpLeft:w?+(hpSum/w).toFixed(3):0,byVol:Object.fromEntries(Object.entries(byVol).map(([k,v])=>[k,+(v[0]/v[1]).toFixed(3)]))}}
    rows.push(row);console.log(h,SETS.map(s=>`${s} 勝率 ${(row.bySet[s].win*100).toFixed(1)}% 回合 ${row.bySet[s].rounds} 剩血 ${(row.bySet[s].hpLeft*100).toFixed(0)}%`).join(' ｜ '));
  }
  fs.mkdirSync('outputs',{recursive:true});
  fs.writeFileSync(OUT,JSON.stringify({method:'actual game code, headless, 4 heroes, each as main; no talents, no monsters; p85/p60 no SF, p60sf taibai (vol1 none); not human play',N,SETS,rows,errors:errors.slice(0,20)},null,2));
  if(errors.length)console.log('錯誤',errors.length,errors.slice(0,3));
})().catch(e=>{console.error(e);process.exitCode=1});
