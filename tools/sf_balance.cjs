// 神佛加持平衡分析（唯讀）：node tools/sf_balance.cjs [每格場數，預設 40] [關卡，逗號分隔，預設 17,28,32,t8] [神佛，逗號分隔，預設全部] [輸出檔名]
// 用實際遊戲程式（src/game.js）無畫面對戰；四人全上場，神佛帶自己 3 項慧根能力（道行 60）。
// 比較：勝率、平均回合（越少越快）、勝場剩餘血量比例（越高越穩）；另跑「沒有神佛」當對照組。
const fs=require('node:fs');
// 試算用：環境變數 SF_VARIANT='[["原字串","新字串"],...]' 只在記憶體中替換 src/game.js，不改原檔。
const VAR=process.env.SF_VARIANT?JSON.parse(process.env.SF_VARIANT):[];
if(VAR.length){const rf=fs.readFileSync.bind(fs);fs.readFileSync=(f,...a)=>{let t=rf(f,...a);if(typeof t==='string'&&/game\.js$/.test(String(f)))for(const [o,n] of VAR){if(!t.includes(o))throw Error('試算字串找不到：'+o);t=t.split(o).join(n)}return t}}
const game=fs.readFileSync('src/game.js','utf8');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const loop=game.slice(game.indexOf('const loop=async()=>{')+'const loop='.length,game.indexOf('const startBattle=async()=>{')).trim().replace(/;$/,'');
const N=Number(process.argv[2]||40);
const XTQ_P=+(game.match(/abOn\("erlang-1"\)&&f&&f\.hp>0&&Math\.random\(\)<([.\d]+)/)||[0,.25])[1];
const STAGES_USED=(process.argv[3]||'17,28,32,t8').split(',').map(x=>/^t/.test(x)?x:+x);
const SF_PICK=process.argv[4]?process.argv[4].split(','):null;
const OUT=process.argv[5]||'outputs/sf_balance.json';
const HEROES=['wk','bj','ss','bl'];
const PS=[.6,.8];

async function battle(hero,sf,stageId,p,seed){
  const c=fixture();let state=seed>>>0;c.Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  Object.assign(c,{P:p,hero,SFK:sf,SID:stageId,XTQ_P});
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
    save.sf={eq:SFK,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,60])),on:SFK?[SFK+'-0',SFK+'-1',SFK+'-2']:[]};
    EASY=[];MED=[];HARD=[];LORE={};pools={e:[],m:[],h:[]};
    for(const list of [EASY,MED,HARD])for(let i=0;i<40;i++)list.push({q:'測試'+i,a:['a','b','c','d'],t:'',x:'',noBook:true});
    stage=typeof SID==='string'?makeTrial(+SID.slice(1)):STAGES.find(s=>s.id===SID);
    pickMain=hero;pickAllies=['wk','bj','ss','bl'].filter(k=>k!==hero);lastResult=null;
    const realLoop=${loop};
    loop=()=>{globalThis.battlePromise=realLoop()};
  `);
  try{await c.run('startBattle()');await c.battlePromise;
    return c.run('({r:lastResult.r,round,hp:party.reduce((a,p)=>a+Math.max(0,p.hp),0)/party.reduce((a,p)=>a+p.max,0)})');
  }catch(e){return {r:'error',error:String(e).slice(0,160)}}
}

(async()=>{
  const ctx=fixture();const sfKeys=ctx.run('Object.keys(SF)'),names=ctx.run('Object.fromEntries(Object.entries(SF).map(([k,v])=>[k,[v.n,v.vol,v.r]]))');
  const rows=[],errors=[];
  for(const sf of ['',...(SF_PICK||sfKeys)]){
    const row={sf,name:sf?names[sf][0]:'（沒有神佛）',vol:sf?names[sf][1]:0,role:sf?names[sf][2]:'',byP:{}};
    for(const p of PS){let w=0,n=0,rounds=0,hpSum=0;const byStage={};
      for(const st of STAGES_USED){let sw=0;
        for(const h of HEROES)for(let i=0;i<N;i++){
          const r=await battle(h,sf,st,p,20261203+i*7919+String(st).charCodeAt(0)*31+h.charCodeAt(0));
          if(r.r==='error'){errors.push(`${sf}/${st}/${h}: ${r.error}`);continue}
          n++;rounds+=r.round;if(r.r==='win'){w++;sw++;hpSum+=r.hp}}
        byStage[st]=+(sw/(HEROES.length*N)).toFixed(3)}
      row.byP[p]={win:+(w/n).toFixed(3),rounds:+(rounds/n).toFixed(1),hpLeft:w?+(hpSum/w).toFixed(3):0,byStage}}
    rows.push(row);console.log(row.name.padEnd(8,'　'),PS.map(p=>`P${p}: 勝率 ${(row.byP[p].win*100).toFixed(1)}% 回合 ${row.byP[p].rounds} 剩血 ${(row.byP[p].hpLeft*100).toFixed(0)}%`).join(' ｜ '));
  }
  fs.mkdirSync('outputs',{recursive:true});
  fs.writeFileSync(OUT,JSON.stringify({method:'actual game code, headless, 4 heroes x given stages, own 3 abilities at dao 60; not human play',N,PS,stages:STAGES_USED,rows,errors:errors.slice(0,20)},null,2));
  if(errors.length)console.log('錯誤',errors.length,errors.slice(0,3));
})().catch(e=>{console.error(e);process.exitCode=1});
