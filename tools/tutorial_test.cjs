// 新手教學（畫面說明）測試：node tools/tutorial_test.cjs
// 2026-12-06 使用者要「補上缺失的引導教學」：編隊、天賦、籤筒、鎮妖塔、煉丹、錯題本、圖鑑第一次打開有說明；戰鬥中第一次有道具、帶妖怪隊友有提示；第一關多一則考驗說明。
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8'),gc=fs.readFileSync('src/gacha.js','utf8'),tw=fs.readFileSync('src/tower.js','utf8');
const battleTests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const fixture=new Function('require',battleTests.slice(0,battleTests.indexOf('const pc='))+'\nreturn fixture;')(require);
const grab=(src,name)=>{const i=src.indexOf('const '+name+'=');assert.ok(i>=0,name+' 找不到');const m=/\}\};\r?\n/g;m.lastIndex=i;const r=m.exec(src);return src.slice(i,r.index+3)};
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
const shinyRate=g.match(/const SHINY_P=([^;]+);/)[1];
const DY_GAIN=new Function('return '+g.match(/const DY_GAIN=([^;]+);/)[1])();
const TUT=new Function('shinyPercent','DY_GAIN',grab(g,'TUT')+';return TUT')(Math.round(Number(shinyRate)*100)+'%',DY_GAIN);
const FEAT=['party','talent','gacha','tower','lab','book','dex','items','monmate','daily','fusion','journeyHeart','journeyTrip','journeyPeer','journeyShadow','feats','festFoe','festLamp'];
ok('14 則畫面說明都屬於 feat 類，標題與內容齊全、內容不超過 125 字（手機一框放得下）',()=>{
  for(const k of FEAT){assert.ok(TUT[k],k);assert.equal(TUT[k].g,'feat',k);assert.ok(TUT[k].t&&TUT[k].d,k);assert.ok(TUT[k].d.length<=125,k+' '+TUT[k].d.length)}});
ok('第一關開場說明改成有中頭目、不再提第一關沒有的狼兵；多一則考驗說明',()=>{
  assert.match(TUT.start.d,/中頭目/);assert.doesNotMatch(TUT.start.d,/狼兵|三隻小妖/);assert.match(TUT.kao.d,/陷坑.*10%/);
  assert.match(g,/await coach\("start"\);if\(kaoOf\(stage\)\)await coach\("kao"\);await coach\("turn1"\)/)});
ok('三類教學各自跳過：戰鬥 skip、神佛 sfskip、畫面說明 featskip；畫面說明不限第一關',()=>{
  assert.match(g,/const g=TUT\[k\]\.g\|\|\(TUT\[k\]\.any\?"sf":""\),sk=g\?g\+"skip":"skip"/);
  assert.match(g,/if\(save\.tut\[sk\]\|\|!g&&!TUT\[k\]\.later&&\(!stage\|\|stage\.id!==1\)\)return res\(\)/);
  assert.match(g,/\$\("co-skip"\)\.onclick=\(\)=>\{save\.tut\[sk\]=1;persist\(\);done\(\)\}/);
  // 用遊戲裡的 coach 判斷邏輯模擬：feat 類在第 5 關、沒打過第一關也會出現
  const gate=(k,tut,stage)=>{const g2=TUT[k].g||(TUT[k].any?"sf":""),sk=g2?g2+"skip":"skip";return !(tut[k]||tut[sk]||!g2&&!TUT[k].later&&(!stage||stage.id!==1))};
  assert.equal(gate('party',{skip:1,sfskip:1},null),true);assert.equal(gate('party',{featskip:1},null),false);assert.equal(gate('party',{party:1},null),false);
  assert.equal(gate('turn1',{},{id:5}),false);assert.equal(gate('turn1',{},{id:1}),true);assert.equal(gate('sfpu',{skip:1},null),true);
  for(const key of ['wrong','brk','charge','gourd','full','boost','defend','tactics','spc-bl']){
    assert.equal(gate(key,{},{id:5}),true,key);assert.equal(gate(key,{skip:1},{id:5}),false,key);
  }
});
ok('看完一次就記下（save.tut[k]=1），只有指令提示會重畫戰鬥選單',()=>{assert.match(g,/save\.tut\[k\]=1;persist\(\)/);assert.match(g,/if\(inBattle&&TUT\[k\]\.sel\)\{pulseSel=TUT\[k\]\.sel;drawMenu\(\)\}/)});
ok('七個畫面打開時呼叫說明，關掉說明後游標回到返回鍵',()=>{
  assert.match(g,/\$\("party"\)\.classList\.add\("on"\);.*coach\("party"\)\.then/);
  assert.match(g,/\$\('talentov'\)\.classList\.add\('on'\);.*coach\('talent'\)\.then/);
  for(const k of ['lab','book','dex'])assert.match(g,new RegExp(`\\$\\("${k}"\\)\\.classList\\.add\\("on"\\);\\$\\("${k}-close"\\)\\.focus\\(\\);coach\\("${k}"\\)\\.then`));
  assert.match(gc,/coach\("gacha"\)\.then\(\(\)=>\$\("gc-back"\)\.focus/);assert.match(tw,/coach\("tower"\)\.then\(\(\)=>\$\("tw-back"\)\.focus/)});
ok('戰鬥中：帶妖怪隊友提示窩裡反；有道具且還能用時提示「道具・戰術」（不能用道具的塔層、考驗回合、第一關教學中不提）',()=>{
  assert.match(g,/if\(party\.some\(p=>p\.kind==="mon"\)\)await coach\("monmate"\)/);
  assert.match(g,/round>1&&pillMax\(\)>stats\.pills&&Object\.values\(save\.items\)\.some\(n=>n>0\)&&!twR\("noItem"\)&&!\(kao\("noItem"\)&&round<=kao\("noItem"\)\)&&!\(stage&&stage\.id===1&&!save\.tut\.skip&&!save\.tut\.map\)\)await coach\("items"\)/);
  assert.equal(TUT.items.sel,'[data-cmd="more"]');assert.match(g,/data-cmd="more"/)});
ok('說明裡的數字和規則一致',()=>{
  assert.match(g,/PILL_MAX=5,PILL_PER_BATTLE=2/);assert.match(TUT.lab.d,/最多帶 5 件/);assert.match(TUT.lab.d,/每場共用 2 次/);assert.match(TUT.items.d,/每場共用 2 次/);
  assert.match(g,/betray:\.15/);assert.match(g,/loyal:\.05/);assert.match(TUT.monmate.d,/基礎反叛率.*15%.*30%.*45%/);
  assert.match(TUT.monmate.d,/熟練度 3 星且已覺醒.*反叛率固定為 0%/);
  const battle=fixture();
  assert.equal(battle.run('dropDan({boss:false});stats.dan'),1);
  assert.equal(battle.run('stats.dan=0;dropDan({boss:true});stats.dan'),3);
  assert.match(TUT.lab.d,/小妖（含召回）得 1 顆妖丹、魔王 3 顆/);
  const BD=+g.match(/BOOK_DAN=(\d+)/)[1],BP=+g.match(/BOOK_PERFECT=(\d+)/)[1];assert.match(TUT.book.d,new RegExp(`得 ${BD} 顆妖丹`));assert.match(TUT.book.d,new RegExp(`再加 ${BP} 顆`));
  assert.match(gc,/每天免費抽一支<\/b>（台北時間每天 0:00 更新）/);assert.match(TUT.dex.d,/32 位/)});
ok('新增教學文案齊全，前三類仍能各自跳過',()=>{
  for(const key of ['relicForge','relicPaths','relicPower','relicChoice','relicGold','relicTemple','relicRank','lobby','journal','stars','mates','image','ai','defend','tactics','teacher','teachStats','teachBank','teachAccounts','spc-wk','spc-bj','spc-ss','spc-bl']){
    assert.ok(TUT[key]?.d,key);
    assert.ok(TUT[key].d.length<=125,key);
  }
  assert.match(g,/if\(q\.img&&imgSrc\(q\.img\)\)await coach\("image"\);\s*const ok=await showQuestion\(q,label\);\s*if\(inBattle&&!fuBusy\)await relic\?\.answer\(ok,q\);\s*return ok;/);
  assert.match(g,/if\(foes\.some\(gourdReady\)&&!save\.tut\.gourd\)/);
  assert.match(g,/if\(energy>=3&&!save\.tut\.full\)/);
  assert.match(g,/if\(r==="win"&&!stage\.tower\)coach\("stars"\)/);
  assert.match(g,/HELP_PAGES\.push\(\{t:"新手教學"/);
});
console.log(pass+' 項新手教學測試通過');
