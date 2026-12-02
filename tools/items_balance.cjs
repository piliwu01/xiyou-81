// 沿用原碼對戰分析環境，比較同種子下使用一件新道具的完整戰鬥。
const fs=require('node:fs'),assert=require('node:assert/strict');
let source=fs.readFileSync('tools/hero_balance.cjs','utf8').split('(async()=>{\n  const rows=[];')[0];
source=source.replace('const f=foes[target];',`const f=foes[target];
      if(scenario.item&&stats.pills<1&&round>=2&&!pillReason(scenario.item)){
        telemetry.commands[scenario.item]=(telemetry.commands[scenario.item]||0)+1;
        await usePill(scenario.item);return;
      }`);
source=source.replace('save.tut={skip:1,sfskip:1};',"save.items=Object.fromEntries(Object.keys(PILLS).map(k=>[k,1]));save.tut={skip:1,sfskip:1};");
const battle=new Function('require','process',source+'\nreturn battle;')(require,{...process,argv:['node','items_balance',40]});
(async()=>{
 const rows=[];
 const rare=process.argv.includes('--rare'),items=rare?['','ginseng','fan']:['','peach','sleep','needle','wind','ginseng','fan'];
 for(const id of [4,32])for(const hero of ['wk','bj','ss','bl'])for(const item of items){
   let wins=0,uses=0,rounds=0;
   for(let n=0;n<40;n++){
     const r=await battle(hero,{id,sf:'',item},.7,20261201+n*7919);
     assert.notEqual(r.result,'error',r.error);rounds+=r.round;wins+=r.result==='win';uses+=r.telemetry.commands[item]||0;
   }
   rows.push({id,hero,item:item||'none',battles:40,wins,uses,avgRounds:+(rounds/40).toFixed(1)});
 }
 const result={method:'實際原碼、略過畫面音效；固定四主角、無神佛、最多使用一件；同種子對照；非真人勝率預測',battles:rows.length*40,errors:0,rows};
 fs.writeFileSync(rare?'outputs/items-rare-balance.json':'outputs/items-balance.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1});
