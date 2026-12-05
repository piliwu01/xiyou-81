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
ok('收服處先播小對話再開收服面板',()=>{assert.match(g,/storyMood="catch";await story\(catchTalk\(stage\.boss\)\);await showCatch\(b\)/)});
ok('籤筒只在新卡、魔王卡、已收服時播覺醒，劇情框疊到籤筒上面、播完還原',()=>{assert.match(gc,/x\.isNew&&x\.c\.r===1/);assert.match(gc,/save\.caught\[id\]/);assert.match(gc,/ov\.style\.zIndex="45"/);assert.match(gc,/finally\{ov\.style\.zIndex=""\}/);assert.match(gc,/await gcAwakeTalk\(res\);\s*gcBusy=false/)});
console.log(pass+' 項收服小對話測試通過');
