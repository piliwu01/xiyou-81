// node tools/question_repeat_test.cjs
const fs=require('node:fs'),assert=require('node:assert/strict');
const tests=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=tests.slice(0,tests.indexOf('const pc='));
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const towerSource=fs.readFileSync('src/tower.js','utf8').split('/* 塔上 20 個層數圓章')[0];
const read=(c,expression)=>JSON.parse(c.run('JSON.stringify('+expression+')'));
const question=(q,u)=>({q,u,a:['對','錯一','錯二','錯三']});
const group=(n,label,u)=>Array.from({length:n},(_,i)=>question(label+i,u));
const load=(c,groups)=>{
  c.bankGroups=groups;
  c.run('[EASY,MED,HARD]=bankGroups');
};
const draw=(c,n,levels=['e'])=>{
  c.levels=levels;
  return read(c,`Array.from({length:${n}},(_,i)=>draw(levels[i%levels.length]))`);
};
const names=questions=>questions.map(q=>q.q);
const tower=(c,units,rules=[])=>{
  // 讓 draw() 用遊戲內真正的鎮妖塔出題掛鉤。
  c.run(`${towerSource}\ntwCfg.units=${JSON.stringify(units)};twBuildPools()`);
  c.run(`inBattle=true;stage={tower:true,rules:${JSON.stringify(rules)}}`);
};
let passed=0;
function test(name,fn){fn();passed++;console.log('通過：'+name)}

test('同難度超過舊版 500 題上限，每一輪 700 道全部不同',()=>{
  const c=fixture();
  load(c,[[],group(700,'中題'),[]]);
  const list=names(draw(c,1400,['m']));
  assert.equal(new Set(list.slice(0,700)).size,700);
  assert.equal(new Set(list.slice(700)).size,700);
  assert.notEqual(list[699],list[700]);
  assert.equal(read(c,'Object.values(save.questionRounds)[0].seen.length'),22);
});
test('連用攻擊時優先易題，再依序借中題和難題，整份做完才再抽易題',()=>{
  const c=fixture();
  load(c,[group(2,'易'),group(3,'中'),group(2,'難')]);
  const questions=draw(c,8);
  assert.deepEqual(questions.map(q=>q.drawLevel),['e','e','m','m','m','h','h','e']);
  assert.equal(new Set(names(questions.slice(0,7))).size,7);
});
test('交錯使用易中難指令，連續三輪都各包含所有題目一次',()=>{
  const c=fixture();
  c.Math.random=Math.random;
  load(c,[group(14,'易'),group(23,'中'),group(9,'難')]);
  const questions=names(draw(c,138,['e','h','m','e','m']));
  for(let offset=0;offset<138;offset+=46)assert.equal(new Set(questions.slice(offset,offset+46)).size,46);
});
test('同題跨難度或重複匯入時一輪只出一次，附圖不同仍為不同題',()=>{
  const c=fixture(),same=question('重複題'),imageA={...same,img:'a.png'},imageB={...same,img:'b.png'};
  load(c,[[same,{...same}], [same,imageA], [imageB]]);
  const questions=draw(c,4);
  assert.deepEqual(questions.map(q=>q.img||''),['','a.png','b.png','']);
});
test('換關、重開網頁以及調換試卷列序，都從存下的這一輪接續',()=>{
  const a=fixture(),b=fixture(),groups=[group(20,'易'),group(10,'中'),group(15,'難')];
  load(a,groups);
  const first=names(draw(a,16));
  const data=a.localStorage.getItem('xiyou-ch1-v1');
  assert.ok(data);
  b.saved=JSON.parse(data);
  b.run('replaceProgress(saved);stage=makeTrial(1)');
  load(b,groups.map(list=>list.slice().reverse()));
  const rest=names(draw(b,29,['h','m']));
  assert.equal(new Set([...first,...rest]).size,45);
});
test('換題庫獨立計算，切回原題庫時仍接續原來那一輪',()=>{
  const c=fixture(),a=[group(12,'甲'),[],[]],b=[group(3,'乙'),[],[]];
  load(c,a);
  const first=names(draw(c,4));
  load(c,b);
  assert.equal(new Set(names(draw(c,3))).size,3);
  load(c,a);
  assert.equal(new Set([...first,...names(draw(c,8))]).size,12);
});
test('兩台裝置同輪已出題取聯集；換輪後合併不會帶回上一輪',()=>{
  const a=fixture(),b=fixture(),groups=[group(10,'共用'),[],[]];
  load(a,groups);
  load(b,groups);
  b.Math.random=()=>.99;
  const initialA=names(draw(a,3)),initialB=names(draw(b,2));
  assert.equal(new Set([...initialA,...initialB]).size,5);
  a.remote=read(b,'save');
  a.run('replaceProgress(mergeSave(remote,save))');
  const rest=names(draw(a,5));
  assert.equal(new Set([...initialA,...initialB,...rest]).size,10);
  assert.equal(new Set(names(draw(a,3))).size,3);
  const next=read(a,'save.questionRounds');
  a.run('replaceProgress(mergeSave(remote,save))');
  assert.deepEqual(read(a,'save.questionRounds'),next);
});
test('鎮妖塔指定範圍少於 5 題也不會借到範圍外，範圍內仍整輪輪替',()=>{
  const c=fixture();
  load(c,[group(1,'甲易','甲'),group(1,'甲中','甲'),group(3,'乙難','乙')]);
  tower(c,['甲']);
  assert.deepEqual(names(draw(c,4,['h'])),['甲中0','甲易0','甲中0','甲易0']);
});
test('鎮妖塔只出難題時，指定範圍內的難題單獨輪完才重複',()=>{
  const c=fixture();
  load(c,[group(3,'甲易','甲'),group(2,'甲中','甲'),[...group(2,'甲難','甲'),...group(2,'乙難','乙')]]);
  tower(c,['甲'],['hard']);
  const list=names(draw(c,4));
  assert.ok(list.every(q=>q.startsWith('甲難')));
  assert.equal(new Set(list.slice(0,2)).size,2);
});
test('未限單元的只出難題樓層抽整個難題池；完全沒難題時照舊借題',()=>{
  const c=fixture();
  load(c,[group(2,'易'),[],group(3,'難')]);
  tower(c,[],['hard']);
  const list=names(draw(c,6));
  assert.ok(list.every(q=>q.startsWith('難')));
  assert.equal(new Set(list.slice(0,3)).size,3);
  load(c,[group(2,'易'),[],[]]);
  assert.ok(names(draw(c,2)).every(q=>q.startsWith('易')));
});
test('指定單元沒有難題時只借該單元的中易題，答對按實際難度計道行',()=>{
  const c=fixture();
  load(c,[group(1,'甲易','甲'),group(1,'甲中','甲'),group(2,'乙難','乙')]);
  tower(c,['甲'],['hard']);
  c.run("sfNow='taibai';stats.dao=0");
  const borrowed=draw(c,2,['h']);
  assert.deepEqual(borrowed.map(q=>[q.q,q.drawLevel]),[['甲中0','m'],['甲易0','e']]);
  c.borrowed=borrowed;
  c.run("borrowed.forEach(q=>sfGain('絕技・難題',q.drawLevel))");
  assert.equal(c.run('stats.dao'),1);
});
test('鎮妖塔指定範圍無題時不會回退到整份題庫',()=>{
  const c=fixture();
  load(c,[group(2,'乙易','乙'),[],[]]);
  tower(c,['甲']);
  assert.equal(draw(c,1)[0].noBook,true);
});
test('魔王典故跨關卡接續，在鎮妖塔指定範圍或只出難題時跳過',()=>{
  const c=fixture();
  c.run("LORE={魔王:[{q:'典故一',a:['對']},{q:'典故二',a:['對']}]};globalThis.testBoss={boss:true,n:'魔王',loreCount:0}");
  const a=c.run('drawLore(testBoss).q');
  c.run('testBoss.loreCount=0;stage=makeTrial(1)');
  assert.notEqual(c.run('drawLore(testBoss).q'),a);
  tower(c,['甲']);
  assert.equal(c.run('drawLore(testBoss)'),null);
  c.run("stage.rules=['hard']");
  assert.equal(c.run('drawLore(testBoss)'),null);
});
test('舊存檔和異常輪次資料可開啟，升級後正常開始第一輪',()=>{
  const c=fixture();
  load(c,[group(2,'易'),[],[]]);
  c.run("save.qh='舊資料';save.questionRounds=[]");
  assert.equal(new Set(names(draw(c,2))).size,2);
  assert.equal(c.run('save.qh'),undefined);
});
console.log(passed+' 項題目不重複測試通過');
