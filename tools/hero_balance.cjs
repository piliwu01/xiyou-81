// 唯讀戰鬥分析：node tools/hero_balance.cjs [每格場數，預設 80]
// 使用實際遊戲程式及回歸測試隔離環境，略過 DOM、動畫與音效。
const fs=require('node:fs');
const game=fs.readFileSync('src/game.js','utf8');
const sourceHash=require('node:crypto').createHash('sha256').update(game).digest('hex');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc='))
  .replace("[...visual,'ask']","[...visual,'ask','playerTurn']");
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const loop=game.slice(game.indexOf('const loop=async()=>{')+'const loop='.length,game.indexOf('const startBattle=async()=>{')).trim().replace(/;$/,'');
const N=Number(process.argv[2]||80);
const mode=process.argv[3]||'standard';
const policy=mode==='talent-adaptive'?'adaptive':mode==='bl-timing'?'timing':mode==='situational'?'situational':'standard';
const output=mode.startsWith('talent-')?`outputs/hero_balance_${mode}_${process.argv[4]||'none'}.json`:mode.startsWith('bl-')?`outputs/hero_balance_${mode}_${process.argv[4]||'new'}.json`:mode==='ss-guard'?'outputs/hero_balance_ss_guard15.json':mode==='water-control'?'outputs/hero_balance_water.json':policy==='situational'?'outputs/hero_balance_situational.json':'outputs/hero_balance.json';
const talentBuilds={none:{war:0,guard:0,self:0},war:{war:3,guard:2,self:0},guard:{war:2,guard:3,self:0},self:{war:2,guard:0,self:3},mixed:{war:2,guard:2,self:2}};
const scenarios=[
  {id:4,sf:'',name:'第 4 關／無加持'},
  {id:5,sf:'',name:'第 5 關／無加持（水弱點）'},
  {id:17,sf:'weituo',name:'第 17 關／韋陀'},
  {id:28,sf:'weituo',name:'第 28 關／韋陀'},
  {id:26,sf:'weituo',name:'第 26 關／韋陀（水弱點）'},
  {id:32,sf:'weituo',name:'第 32 關／韋陀'},
  {id:'t7',sf:'weituo',name:'第 7 卷試煉／韋陀'},
  {id:'t8',sf:'weituo',name:'第 8 卷試煉／韋陀'},
];
async function battle(hero,s,p,seed,policy='standard'){
  const c=fixture();let state=seed>>>0;c.Math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  Object.assign(c,{P:p,hero,scenario:s,policy});
  c.run(`
    globalThis.telemetry={commands:{},openEnergy:0,heals:0,healAmount:0};
    update=()=>{if(foes[target]&&foes[target].hp<=0){const i=foes.findIndex(f=>f.hp>0);if(i>=0)target=i}};
    floatNum=(unit,text,kind)=>{if(kind==='heal'){telemetry.heals++;telemetry.healAmount+=parseInt(text)||0}};
    ask=async(q,label)=>{
      shuffle(q.a.slice()); // 對齊題目選項洗牌，但不建立畫面。
      const prob=Math.max(0,Math.min(1,P+(/易|基本/.test(label)?.15:/難|挑戰/.test(label)?-.15:0)));
      const ok=Math.random()<prob;stats.asked++;if(ok){stats.right++;if(inBattle)sfGain(label)}else stats.wrongs.push(q);
      return ok;
    };
    playerTurn=async()=>{
      if(round>200)throw Error('round cap');
      party.forEach(p=>{p.guard=Math.max(0,(p.guard||0)-1);if(!p.guard)p.counter=false});
      update();boost=0;menuMode='main';resolveTurn=()=>{};cmdOn=true;
      const f=foes[target];
      // 與既有瀏覽器機器人相同的指令優先序；全收服狀態不使用葫蘆。
      let cmd=sfNow&&morale>=10&&energy>=3?'ult':sfNow&&round>=sfReady?'sf':energy>=3?'spc':f&&!f.mini&&f.weak.some(w=>!w[1])?'rev':'skill';
      if(policy==='timing'||policy==='adaptive'){const i=foes.findIndex(f=>f.boss&&f.hp>0&&f.charging);if(i>=0){target=i;cmd=energy>=3?'spc':'skill'}}
      if(policy==='adaptive'){
        if(hero==='wk'&&stats.tlWkReady&&energy<3)cmd='atk';
        if((cmd==='atk'||cmd==='skill')&&energy>0&&energy<3&&foes[target]?.broken>0)boost=1;
      }
      // 回復型／坦克型的第二種策略：沒人受傷時先攻擊，敵方未蓄力時暫緩鐵壁。
      if(policy==='situational'&&cmd==='spc'&&((hero==='ss'&&!party.some(p=>p.hp>0&&p.hp<p.max*.7))||(hero==='bj'&&!foes.some(f=>f.hp>0&&f.charging)&&main.hp>main.max*.6)))cmd='skill';
      telemetry.commands[cmd]=(telemetry.commands[cmd]||0)+1;await act(cmd);
    };
    for(let v=1;v<=8;v++)save.cleared['t'+v]=3;
    ${mode.startsWith('talent-')?`save.cleared[1]=3;save.talents[hero]=${JSON.stringify(talentBuilds[process.argv[4]||'none'])};`:''}
    Object.keys(BOSS).forEach(k=>save.caught[k]=true);
    save.tut={skip:1,sfskip:1};save.sf={eq:scenario.sf,dao:Object.fromEntries(Object.keys(SF).map(k=>[k,60])),on:scenario.sf?[scenario.sf+'-0',scenario.sf+'-1',scenario.sf+'-2']:[]};
    EASY=[];MED=[];HARD=[];LORE={};pools={e:[],m:[],h:[]};
    for(const list of [EASY,MED,HARD])for(let i=0;i<40;i++)list.push({q:'測試'+i,a:['a','b','c','d'],t:'',x:'',noBook:true});
    stage=typeof scenario.id==='string'?makeTrial(+scenario.id.slice(1)):STAGES.find(s=>s.id===scenario.id);
    pickMain=hero;pickAllies=['wk','bj','ss','bl'].filter(k=>k!==hero);lastResult=null;
    const realLoop=${loop};
    loop=()=>{telemetry.openEnergy=energy;globalThis.battlePromise=realLoop()};
  `);
  try{await c.run('startBattle()');await c.battlePromise;
    return c.run('({result:lastResult.r,round,asked:stats.asked,right:stats.right,hair:stats.hairUsed||0,telemetry})');
  }catch(e){return {result:'error',error:String(e)}}
}
async function group(hero,s,p,n,policy){
  let wins=0,winRounds=0,allRounds=0,asked=0,right=0,hair=0,heals=0,healAmount=0;const errors=[];
  for(let i=0;i<n;i++){
    const r=await battle(hero,s,p,20261201+i*7919+String(s.id).split('').reduce((a,b)=>a+b.charCodeAt(0),0),policy);
    if(r.result==='error'){errors.push(r.error);continue}
    if(r.result==='win'){wins++;winRounds+=r.round}
    allRounds+=r.round;asked+=r.asked;right+=r.right;hair+=r.hair;heals+=r.telemetry.heals;healAmount+=r.telemetry.healAmount;
  }
  return {hero,scenario:s.name,id:s.id,sf:s.sf,p,n,policy,wins,winRate:wins/n,avgWinRounds:wins?+(winRounds/wins).toFixed(1):null,avgAllRounds:+(allRounds/n).toFixed(1),actualRightRate:+(right/asked).toFixed(3),avgHair:+(hair/n).toFixed(2),avgHealEvents:+(heals/n).toFixed(1),avgNominalHeal:+(healAmount/n).toFixed(1),errors};
}
(async()=>{
  const rows=[];
  const probabilities=policy==='situational'||mode==='ss-guard'?[.6]:[.6,.85];
  const selectedScenarios=mode.startsWith('talent-')?scenarios.filter(s=>[4,32,'t8'].includes(s.id)):mode==='water-control'?scenarios.filter(s=>[5,26].includes(s.id)):policy==='situational'||mode==='ss-guard'?scenarios.filter(s=>[32,'t8'].includes(s.id)):scenarios;
  const heroes=mode.startsWith('bl-')?['bl']:mode==='ss-guard'?['ss']:policy==='situational'?['bj','ss']:['wk','bj','ss','bl'];
  for(const p of probabilities)for(const s of selectedScenarios)for(const hero of heroes){
    const r=await group(hero,s,p,N,policy);rows.push(r);console.log(JSON.stringify(r));
    fs.mkdirSync('outputs',{recursive:true});fs.writeFileSync(output,JSON.stringify({method:'actual game code, headless, full four heroes roster; not browser or human play',sourceHash,N,policy,rows},null,2));
  }
})().catch(e=>{console.error(e);process.exitCode=1});
