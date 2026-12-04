// 鎮妖塔平衡分析（唯讀，2026-12-04）：node tools/tower_balance.cjs [每位主角場數，預設 40] [層表 A|B|AB，預設 AB] [層，預設 1-20] [設定，預設 p85,p60]
// 用實際遊戲程式（src/game.js）無畫面對戰。隊伍依該層規則挑：主角限定就只用那位，其餘主角輪流；隊友先放符合規則的師徒，
// 屬性限定不夠 3 位時補一隻已收服、符合屬性的妖怪（模擬玩家只收服前幾卷的妖怪：寅將軍、熊山君、特處士、六賊、白衣秀士、黑熊精）。
// 「只出難題」：答對率按難題計算（−15%）。限時不模擬（自動對戰沒有作答時間）。p60sf＝帶太白金星（不能帶守護神的層不帶）。
// 試算：環境變數 SF_VARIANT='[["原字串","新字串"]]' 只在記憶體中替換 src/game.js（和 stage_balance 相同）。
const fs=require('node:fs');
const VAR=process.env.SF_VARIANT?JSON.parse(process.env.SF_VARIANT):[];
if(VAR.length){const rf=fs.readFileSync.bind(fs);fs.readFileSync=(f,...a)=>{let t=rf(f,...a);if(typeof t==='string'&&/game\.js$/.test(String(f)))for(const [o,n] of VAR){if(!t.includes(o))throw Error('試算字串找不到：'+o);t=t.split(o).join(n)}return t}}
const game=fs.readFileSync('src/game.js','utf8');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc=')).replace("[...visual,'ask']","[...visual,'ask','playerTurn']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const loop=game.slice(game.indexOf('const loop=async()=>{')+'const loop='.length,game.indexOf('const startBattle=async()=>{')).trim().replace(/;$/,'');
const N=Number(process.argv[2]||40);
const SETL=(process.argv[3]||'AB').split('');
const FL=(process.argv[4]||'1-20').split(',').flatMap(x=>{const [a,b]=x.split('-').map(Number);return b?Array.from({length:b-a+1},(_,i)=>a+i):[a]});
const SETS=(process.argv[5]||'p85,p60').split(',');
const XTQ_P=+(game.match(/abOn\("erlang-1"\)&&f&&f\.hp>0&&Math\.random\(\)<([.\d]+)/)||[0,.25])[1];
const MONTH={A:'2026-12',B:'2027-01'}; /* 月份決定層表：(年×12＋月) 除以 2 的餘數；2026-12＝A */
async function battle(hero,sf,month,floor,p,seed){
  const c=fixture();let state=seed>>>0;c.Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  Object.assign(c,{P:p,hero,SFK:sf,MON:month,FLOOR:floor,XTQ_P});
  c.run(`
    update=()=>{if(foes[target]&&foes[target].hp<=0){const i=foes.findIndex(f=>f.hp>0);if(i>=0)target=i}};
    xtq=async f=>{if(abOn("erlang-1")&&f&&f.hp>0&&Math.random()<XTQ_P){await strike(main,f,{mult:.6})}};
    twRecord=()=>null;
    ask=async(q,label)=>{shuffle(q.a.slice());
      const hard=twR("hard")||/難|挑戰/.test(label);
      const prob=Math.max(0,Math.min(1,P+(hard?-.15:/易|基本/.test(label)?.15:0)));
      const ok=Math.random()<prob;stats.asked++;if(ok){stats.right++;if(inBattle)sfGain(label)}else stats.wrongs.push(q);return ok};
    playerTurn=async()=>{
      if(round>200)throw Error('round cap');
      party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});
      update();boost=0;menuMode='main';resolveTurn=()=>{};cmdOn=true;
      const f=foes[target];
      let cmd=sfNow&&morale>=10&&energy>=3?'ult':sfNow&&round>=sfReady?'sf':energy>=3?'spc':f&&!f.mini&&f.weak.some(w=>!w[1])?'rev':'skill';
      await act(cmd)};
    for(let v=1;v<=8;v++)save.cleared['t'+v]=3;
    ['yin','xiong','te','liuzei','bai','heixiong'].forEach(k=>save.caught[k]=true);
    save.tut={skip:1,sfskip:1};
    save.sf={eq:SFK,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,60])),on:SFK?[SFK+'-0',SFK+'-1',SFK+'-2']:[]};
    EASY=[];MED=[];HARD=[];LORE={};pools={e:[],m:[],h:[]};
    for(const list of [EASY,MED,HARD])for(let i=0;i<40;i++)list.push({q:'測試'+i,a:['a','b','c','d'],t:'',x:'',noBook:true});
    stage=towerStage(FLOOR,MON);
    pickMain=twV("main")||hero;
    const pool=[...Object.keys(CH).filter(k=>k!==pickMain),...Object.keys(BOSS).filter(k=>save.caught[k])];
    pickAllies=pool.filter(twAllyOk).slice(0,allyCap());
    lastResult=null;
    const realLoop=${loop};
    loop=()=>{globalThis.battlePromise=realLoop()};
  `);
  try{await c.run('startBattle()');await c.battlePromise;
    return c.run('({r:lastResult.r,round,team:[pickMain,...pickAllies].join("+")})');
  }catch(e){return {r:'error',error:String(e).slice(0,200)}}
}
(async()=>{
  const out=[];
  for(const L of SETL)for(const f of FL){
    const heroes=(()=>{const c=fixture();c.run(`stage=towerStage(${f},"${MONTH[L]}")`);const m=c.run('twV("main")');return m?[m]:['wk','bj','ss','bl']})();
    const row={set:L,floor:f,by:{}};let team='';
    for(const s of SETS){const p=s.startsWith('p85')?.85:.6,sf=s.endsWith('sf')?'taibai':'';let w=0,n=0,rd=0;
      const per=Math.round(N*4/heroes.length);
      for(const h of heroes)for(let i=0;i<per;i++){const r=await battle(h,sf,MONTH[L],f,p,20261204+i*7919+f*131+h.charCodeAt(0)*17+(L==='B'?999:0));
        if(r.r==='error'){console.log('錯誤',L,f,h,r.error);continue}n++;rd+=r.round;if(r.r==='win')w++;team=r.team}
      row.by[s]={win:n?w/n:0,n,rounds:n?rd/n:0}}
    out.push(row);console.log(`${L}${String(f).padStart(2)}`,SETS.map(s=>`${s} ${(row.by[s].win*100).toFixed(0).padStart(3)}% ${row.by[s].rounds.toFixed(1)}回`).join(' ｜ '),' ',team);
  }
  fs.mkdirSync('outputs',{recursive:true});fs.writeFileSync('outputs/tower_balance.json',JSON.stringify({N,SETS,out},null,1));
})().catch(e=>{console.error(e);process.exitCode=1});
