// 煉丹爐道具平衡分析（唯讀）：node tools/item_balance.cjs [每位主角每關場數，預設 10] [關卡，預設弱點平均的 12 關] [道具，逗號分隔，預設全部] [輸出檔] [設定，預設 p60sf,p60]
// 用實際遊戲程式（src/game.js）無畫面對戰。隊伍＝四師徒（主角輪流），身上只帶 5 個要測的道具，
// 機器人在「該用的時候」才用（規則見 USE），每場最多用到遊戲允許的次數；另跑「不帶道具」當對照組。
// 比較：勝率提升、每場平均用掉幾個、每場花掉的妖丹，以及每花 10 顆妖丹換到多少勝率。
const fs=require('node:fs');
// 試算用：環境變數 SF_VARIANT='[["原字串","新字串"],...]' 只在記憶體中替換 src/game.js，不改原檔。
const VAR=process.env.SF_VARIANT?JSON.parse(process.env.SF_VARIANT):[];
if(VAR.length){const rf=fs.readFileSync.bind(fs);fs.readFileSync=(f,...a)=>{let t=rf(f,...a);if(typeof t==='string'&&/game\.js$/.test(String(f)))for(const [o,n] of VAR){if(!t.includes(o))throw Error('試算字串找不到：'+o);t=t.split(o).join(n)}return t}}
const game=fs.readFileSync('src/game.js','utf8');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const loop=game.slice(game.indexOf('const loop=async()=>{')+'const loop='.length,game.indexOf('const startBattle=async()=>{')).trim().replace(/;$/,'');
const N=Number(process.argv[2]||10);
const XTQ_P=+(game.match(/abOn\("erlang-1"\)&&f&&f\.hp>0&&Math\.random\(\)<([.\d]+)/)||[0,.25])[1];
const STAGES_USED=(process.argv[3]||'8,10,12,13,20,21,24,25,28,29,31,32').split(',').map(x=>/^t/.test(x)?x:+x);
const ITEM_PICK=process.argv[4]?process.argv[4].split(','):null;
const OUT=process.argv[5]||'outputs/item_balance.json';
const SETS=(process.argv[6]||'p60sf,p60').split(',');
const HEROES=['wk','bj','ss','bl'];

/* 使用時機（每回合開始、選指令前檢查；可以用就用掉這回合） */
const USE={
  xian:"party.some(p=>p.hp>0&&p.hp<p.max*.4)",
  peach:"party.filter(p=>p.hp>0&&p.hp<p.max*.7).length>=2",
  ginseng:"party.filter(p=>p.hp>0&&p.hp<p.max*.6).length>=2",
  qi:"energy<=1",
  ding:"liveBosses().some(b=>b.charging)",
  sleep:"foes.filter(f=>f.mini&&f.hp>0&&!f.dazed).length>=2",
  needle:"(()=>{const b=bossOf();return b&&b.broken===0&&b.sh>=2})()",
  wind:"morale>=6",
  fan:"foes.filter(f=>f.mini&&f.hp>0).length>=2"};
async function battle(hero,item,stageId,p,sf,seed){
  const c=fixture();let state=seed>>>0;c.Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  Object.assign(c,{P:p,hero,SFK:sf,SID:stageId,XTQ_P,ITEM:item,USE_RULE:item?USE[item]:'false'});
  c.run(`
    var useRuleFn;
    update=()=>{if(foes[target]&&foes[target].hp<=0){const i=foes.findIndex(f=>f.hp>0);if(i>=0)target=i}};
    xtq=async f=>{if(abOn("erlang-1")&&f&&f.hp>0&&Math.random()<XTQ_P){await strike(main,f,{mult:.6})}};
    ask=async(q,label)=>{shuffle(q.a.slice());
      const prob=Math.max(0,Math.min(1,P+(/易|基本/.test(label)?.15:/難|挑戰/.test(label)?-.15:0)));
      const ok=Math.random()<prob;stats.asked++;if(ok){stats.right++;if(inBattle)sfGain(label)}else stats.wrongs.push(q);return ok};
    useRuleFn=()=>(${item?USE[item]:'false'});
    playerTurn=async()=>{
      if(round>200)throw Error('round cap');
      party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});
      update();boost=0;menuMode='main';resolveTurn=()=>{};cmdOn=true;
      if(ITEM&&!pillReason(ITEM)&&useRuleFn()){await usePill(ITEM);if(!cmdOn)return} /* 不佔回合的道具用完後照常出指令 */
      const f=foes[target];
      let cmd=sfNow&&morale>=10&&energy>=3?'ult':sfNow&&round>=sfReady?'sf':energy>=3?'spc':f&&!f.mini&&f.weak.some(w=>!w[1])?'rev':'skill';
      await act(cmd)};
    for(let v=1;v<=8;v++)save.cleared['t'+v]=3;
    Object.keys(BOSS).forEach(k=>save.caught[k]=true);
    save.tut={skip:1,sfskip:1};
    save.sf={eq:SFK,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,60])),on:SFK?[SFK+'-0',SFK+'-1',SFK+'-2']:[]};
    save.items=ITEM?{[ITEM]:5}:{};
    EASY=[];MED=[];HARD=[];LORE={};pools={e:[],m:[],h:[]};
    for(const list of [EASY,MED,HARD])for(let i=0;i<40;i++)list.push({q:'測試'+i,a:['a','b','c','d'],t:'',x:'',noBook:true});
    stage=typeof SID==='string'?makeTrial(+SID.slice(1)):STAGES.find(s=>s.id===SID);
    pickMain=hero;pickAllies=['wk','bj','ss','bl'].filter(k=>k!==hero);lastResult=null;
    const realLoop=${loop};
    loop=()=>{globalThis.battlePromise=realLoop()};
  `);
  try{await c.run('startBattle()');await c.battlePromise;
    return c.run('({r:lastResult.r,round,used:stats.pills,dan:stats.dan,hp:party.reduce((a,p)=>a+Math.max(0,p.hp),0)/party.reduce((a,p)=>a+p.max,0)})');
  }catch(e){return {r:'error',error:String(e).slice(0,160)}}
}

(async()=>{
  const ctx=fixture();const keys=ctx.run('Object.keys(PILLS)'),info=ctx.run('Object.fromEntries(Object.entries(PILLS).map(([k,v])=>[k,[v.n,v.cost,!!v.once]]))');
  const VOL1_LAST=4,rows=[],errors=[];
  for(const item of ['',...(ITEM_PICK||keys)]){
    const row={item,name:item?info[item][0]:'（不帶道具）',cost:item?info[item][1]:0,once:item?info[item][2]:false,bySet:{}};
    for(const set of SETS){const p=set.startsWith('p85')?.85:.6;let w=0,n=0,rounds=0,used=0,dan=0;
      for(const st of STAGES_USED){const sf=set.endsWith('sf')&&!(st==='t1'||(typeof st==='number'&&st<=VOL1_LAST))?'taibai':'';
        for(const h of HEROES)for(let i=0;i<N;i++){
          const r=await battle(h,item,st,p,sf,20261203+i*7919+(typeof st==='number'?st:+st.slice(1)+100)*17+h.charCodeAt(0)*3);
          if(r.r==='error'){errors.push(`${item}/${st}/${h}: ${r.error}`);continue}
          n++;rounds+=r.round;used+=r.used;dan+=r.dan;if(r.r==='win')w++}}
      row.bySet[set]={win:+(w/n).toFixed(3),n,rounds:+(rounds/n).toFixed(1),usedPerBattle:+(used/n).toFixed(2),danSpent:+(used/n*row.cost).toFixed(2),danEarned:+(dan/n).toFixed(1)}}
    rows.push(row);console.log(row.name.padEnd(6,'　'),String(row.cost).padStart(2),SETS.map(s=>{const b=row.bySet[s];return `${s} 勝率 ${(b.win*100).toFixed(1)}% 用 ${b.usedPerBattle} 個 花 ${b.danSpent} 丹 賺 ${b.danEarned} 丹`}).join(' ｜ '));
  }
  fs.mkdirSync('outputs',{recursive:true});
  fs.writeFileSync(OUT,JSON.stringify({method:'actual game code, headless, 4 heroes rotating main, carry 5 of one item, bot uses by USE rules; p60sf taibai (vol1 none); not human play',USE,N,SETS,stages:STAGES_USED,rows,errors:errors.slice(0,20)},null,2));
  if(errors.length)console.log('錯誤',errors.length,errors.slice(0,3));
})().catch(e=>{console.error(e);process.exitCode=1});
