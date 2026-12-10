// 收服覺醒小對話測試：node tools/catch_talk_test.cjs
// 2026-12-05 使用者要「收服覺醒小對話」：收服時播師徒一句＋魔王一句（已有卡就再加覺醒台詞），籤筒第一次覺醒也播。
const fs=require('node:fs'),assert=require('node:assert/strict');
const g=fs.readFileSync('src/game.js','utf8'),gc=fs.readFileSync('src/gacha.js','utf8');
const grab=(src,name)=>{const i=src.indexOf('const '+name+'=');assert.ok(i>=0,name+' 找不到');const m=/;\r?\n/g;m.lastIndex=i;const r=m.exec(src);return src.slice(i,r.index+1)};
let pass=0;const ok=(n,f)=>{f();pass++;console.log('通過：'+n)};
const AW=new Function(grab(g,'AWAKE_LINE')+';return AWAKE_LINE')();
const CT=new Function(grab(g,'CATCH_TALK')+';return CATCH_TALK')();
const SPK=['孫悟空','豬八戒','沙悟淨','唐僧'],FACE=['happy','frown','sweat','cry'];
ok('32 位可收服魔王都有收服小對話，代號與覺醒台詞一致',()=>{assert.equal(Object.keys(CT).length,32);assert.deepEqual(Object.keys(CT).sort(),Object.keys(AW).sort())});
ok('說話的是師徒（頭像在右），唐僧那句有標表情',()=>{for(const [id,t] of Object.entries(CT)){assert.ok(SPK.includes(t[0]),id);if(t[0]==='唐僧')assert.ok(FACE.includes(t[3]),id+' 表情');else assert.equal(t[3],undefined,id)}});
ok('每句不超過 26 字（手機一框放得下）',()=>{for(const [id,t] of Object.entries(CT))for(const s of [t[1],t[2]])assert.ok(s.length<=26,id+' '+s)});
// 用遊戲裡的 awakeTalk／catchTalk 本體算台詞
const mk=(caught,own)=>new Function('BOSS','AWAKE_LINE','CATCH_TALK','awake',grab(g,'awakeTalk')+';'+grab(g,'catchTalk')+';return catchTalk')
  (new Proxy({},{get:(_,k)=>({n:'名'+k})}),AW,CT,id=>!!(caught[id]&&own['b-'+id]));
ok('收服時還沒有魔王卡：只播 2 句（師徒、魔王）',()=>{const L=mk({yin:1},{})('yin');assert.equal(L.length,2);assert.equal(L[1][0],'名yin')});
ok('收服時已經抽過魔王卡（＝第一次覺醒）：再加旁白＋覺醒台詞共 4 句',()=>{const L=mk({yin:1},{'b-yin':1})('yin');assert.equal(L.length,4);assert.equal(L[2][0],'');assert.equal(L[3][1],AW.yin)});
ok('收服處先播小對話再開收服面板',()=>{assert.match(g,/storyMood="catch";await story\(catchTalk\(capture\.boss\)\);await showCatch\(b\)/)});
// 2026-12-05 加：神佛開光、師徒真身第一次也說一句；圖鑑可重看收服對話
const SFN=Object.fromEntries([...g.matchAll(/^ ([a-z]+):\{n:"([^"]+)",r:/gm)].map(m=>[m[1],m[2]]));
const LIT=new Function(grab(g,'LIT_LINE')+';return LIT_LINE')(),ZSL=new Function(grab(g,'ZS_LINE')+';return ZS_LINE')();
const PF=new Function(grab(g,'ST_PF')+';return ST_PF')(),PFI=new Function(grab(g,'ST_PF_IMG')+';return ST_PF_IMG')();
ok('20 位神佛都有開光台詞與對話頭像，4 位徒弟都有真身台詞',()=>{assert.equal(Object.keys(SFN).length,20);assert.deepEqual(Object.keys(LIT).sort(),Object.keys(SFN).sort());
  for(const [k,n] of Object.entries(SFN)){assert.ok(PF[n],n+' 頭像');assert.equal(PFI[n],`art/sf-${k}.webp`);assert.ok(fs.existsSync('public/'+PFI[n]))}
  assert.deepEqual(Object.keys(ZSL).sort(),['bj','bl','ss','wk']);for(const t of [...Object.values(LIT),...Object.values(ZSL)])assert.ok(t.length<=26,t)});
ok('籤筒只播新卡：魔王卡要已收服，神佛卡播開光、師徒卡播真身，劇情框疊在面板上、播完還原',()=>{assert.match(gc,/res\.filter\(x=>x\.isNew\)/);assert.match(gc,/x\.c\.r===1\)return save\.caught\[id\]\?awakeTalk/);
  assert.match(gc,/x\.c\.r===2\)return SF\[id\]\?litTalk/);assert.match(gc,/x\.c\.r===3\)return CH\[id\]\?zsTalk/);assert.match(gc,/await gcAwakeTalk\(res\);\s*gcBusy=false/);
  assert.match(g,/ov\.style\.zIndex="45";storyMood="catch";try\{await story\(lines\)\}finally\{ov\.style\.zIndex=""\}/)});
ok('圖鑑：有收服對話的已收服魔王才出現「重看收服對話」，點了播 catchTalk',()=>{assert.match(g,/CATCH_TALK\[k\]\?`<button type="button" class="dxtalk"/);assert.match(g,/closest\("\.dxtalk"\).*storyTop\(catchTalk\(b\.dataset\.k\)\)/)});
// 2026-12-06 加：神佛譜／編隊可重聽開光、真身台詞；每卷通關師徒感想
ok('神佛譜與編隊詳情：有神佛卡出「重聽開光台詞」、有師徒卡出「重聽真身台詞」，點了播 litTalk／zsTalk',()=>{
  assert.equal((g.match(/sfLit\(k\)\?`(<br>)?<button type="button" class="dxtalk" data-lit="\$\{k\}">▶ 重聽開光台詞<\/button>`/g)||[]).length,2);
  assert.match(g,/u\.zs\?`<br><button type="button" class="dxtalk" data-zs="\$\{id\}">▶ 重聽真身台詞/);
  assert.match(g,/b\.dataset\.lit\?litTalk\(b\.dataset\.lit\):zsTalk\(b\.dataset\.zs\);storyTop\(L\)/);
  assert.match(g,/\$\('pt-info'\)\.addEventListener\('click',replayTalk\);\$\('sf-rows'\)\.addEventListener\('click',replayTalk\)/)});
const VT=new Function(grab(g,'VOL_TALK')+';return VOL_TALK')();
ok('8 卷都有通關感想：每卷 3 句、說話的是師徒、唐僧標表情、每句不超過 26 字，接在通關之證後面',()=>{
  assert.deepEqual(Object.keys(VT),['1','2','3','4','5','6','7','8']);
  const who=['孫悟空','豬八戒','沙悟淨','唐僧','白龍馬'];
  for(const [v,L] of Object.entries(VT)){assert.equal(L.length,3,v);for(const t of L){assert.ok(who.includes(t[0]),v+t[0]);assert.ok(t[1].length<=26,t[1]);if(t[0]==='唐僧')assert.ok(FACE.includes(t[2]),v+' 表情');else assert.equal(t[2],undefined)}}
  for(const t of [...VT[1]])assert.ok(!['豬八戒','沙悟淨'].includes(t[0]),'第一卷八戒、沙僧還沒入門');
  assert.match(g,/卷通關之證」！`\]\]\.concat\(VOL_TALK\[v\]\|\|\[\],VOLS/)});
console.log(pass+' 項收服小對話測試通過');
