// 開戰前排距離測試：node tools/front_gap_test.cjs
// 2026-12-06 使用者：「戰鬥開始時，我方及敵方的最前面那個角色好像距離有點太近了」→ 我方往右、敵方前排往左。
// 站位 l 是角色中心（戰場寬度 %），w 是寬度上限；用「最寬可能」算敵方最右邊與我方最左邊，中間至少留 3%。
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8');
const grab=name=>{const m=g.match(new RegExp('(?:const |,)'+name+'=(\\[[^\\]]*\\]|\\{[^}]*\\})'));assert.ok(m,name+' 找不到');return Function('return '+m[1])()};
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
const edge=(arr,side)=>[].concat(arr).map(p=>side>0?p.l+p.w/2:p.l-p.w/2);
for(const [k,F] of [['D',['FPOS_D','PPOS_D','PPOS2_D','CPOS_D','FDUO_D']],['M',['FPOS_M','PPOS_M','PPOS2_M','CPOS_M','FDUO_M']]]){
  ok((k==='D'?'電腦／橫向平板':'手機／直立平板')+'：敵方最前面與我方最前面之間至少留 3%',()=>{
    const ally=Math.min(...edge(grab('SLOT_'+k),-1));
    for(const n of F){const foe=Math.max(...edge(grab(n),1));assert.ok(ally-foe>=3,`${n} 右緣 ${foe}% 與我方左緣 ${ally}% 只差 ${(ally-foe).toFixed(1)}%`)}})}
ok('我方最右邊的隊友不超出戰場',()=>{for(const k of ['D','M'])assert.ok(Math.max(...edge(grab('SLOT_'+k),1))<=100)});
console.log(pass+' 項開戰前排距離測試通過');
