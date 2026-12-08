// 模擬登入、斷線和換帳號。整套測試只使用記憶體中的瀏覽器存檔。
const assert=require('node:assert/strict'),fs=require('node:fs');
const rules=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=rules.slice(0,rules.indexOf('const pc='));
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const user=(id,bank=null,dan=11,version=3)=>({user:{id,role:'student',displayName:id},bank,save:{version,data:{dan}}});
const bank={className:'A',updatedAt:123,data:{題目:[{難度:'基本',題目:'甲班測試題',答案:'甲',錯誤選項:['乙','丙','丁']}]}};
const json=(data,status=200)=>({status,ok:status<400,json:async()=>data});
const open=(c,me)=>{c.me=me;c.run('cloud.on=true;applyCloud(me)')};
const edit=(c,dan)=>c.run(`save.dan=${dan};persist()`);
const saved=(c,id)=>c.localStorage.getItem('xiyou-ch1-v1-pending-'+id);
const applyResponse=(c,handler)=>{c.fetch=async(path,opts)=>{
  assert.equal(path,'/api/save');
  return handler(JSON.parse(opts.body));
}};
let passed=0;
const test=async(name,fn)=>{await fn();passed++;console.log('PASS '+name)};

(async()=>{
  await test('雲端失敗後重載同帳號，保留較新的進度，也保留已花費的妖丹',async()=>{
    for(const dan of [19,4]){
      const before=fixture(),after=fixture(),me=user('a');
      before.console={...console,warn(){}};
      open(before,me);
      edit(before,dan);
      applyResponse(before,()=>{throw Error('模擬斷線')});
      assert.equal(await before.run('cloudSave()'),false);
      after.localStorage.setItem('xiyou-ch1-v1-pending-a',saved(before,'a'));
      open(after,me);
      assert.equal(after.run('save.dan'),dan);
      applyResponse(after,body=>{
        assert.equal(body.accountId,'a');
        assert.equal(body.data.dan,dan);
        assert.equal(body.version,3);
        return json({version:4,classDan:0});
      });
      assert.equal(await after.run('cloudSave()'),true);
      assert.equal(saved(after,'a'),null);
    }
  });
  await test('請求送出後有新進度，收到舊回覆時仍保留新進度',async()=>{
    const c=fixture();open(c,user('a'));edit(c,19);
    let reply;
    applyResponse(c,body=>new Promise(resolve=>{reply=resolve;assert.equal(body.data.dan,19)}));
    const waiting=c.run('cloudSave()');
    edit(c,23);
    reply(json({version:4,classDan:0}));
    assert.equal(await waiting,true);
    assert.equal(JSON.parse(saved(c,'a')).data.dan,23);
    assert.equal(JSON.parse(saved(c,'a')).version,4);
  });
  await test('重開後若雲端版本較新，合併同帳號雙方進度後再同步',async()=>{
    const c=fixture();
    open(c,user('a'));
    c.run("save.cleared['1']=2;persist()");
    const remote=user('a',null,13,4);remote.save.data.cleared={'2':3};
    open(c,remote);
    applyResponse(c,body=>{
      assert.equal(body.version,4);
      assert.deepEqual(body.data.cleared,{'1':2,'2':3});
      return json({version:5});
    });
    assert.equal(await c.run('cloudSave()'),true);
    assert.equal(saved(c,'a'),null);
  });
  await test('同步發生版本衝突時保留草稿並依新版本重試',async()=>{
    const c=fixture();
    open(c,user('a'));edit(c,19);
    let calls=0;
    applyResponse(c,body=>{
      calls++;
      if(calls===1)return json({save:{version:4,data:{dan:12,cleared:{2:3}}}},409);
      assert.equal(body.version,4);
      assert.equal(body.data.cleared['2'],3);
      assert.equal(body.data.dan,19);
      return json({version:5});
    });
    assert.equal(await c.run('cloudSave()'),true);
    assert.equal(calls,2);
    assert.equal(saved(c,'a'),null);
  });
  await test('換帳號不帶入上一班題庫或進度，原帳號重登仍能接續',async()=>{
    const c=fixture();
    open(c,user('a',bank));edit(c,19);
    assert.equal(c.run('EASY.length'),1);
    assert.equal(c.run('classBank.at'),123);
    assert.equal(c.localStorage.getItem('xiyou-bank-v1'),null);
    open(c,user('b',null,7));
    assert.equal(c.run('EASY.length'),0);
    assert.equal(c.run('classBank'),null);
    assert.equal(c.run('save.dan'),7);
    assert.equal(saved(c,'b'),null);
    open(c,user('a',bank));
    assert.equal(c.run('save.dan'),19);
    assert.equal(c.run('EASY.length'),1);
  });
  await test('忽略舊版班級題庫快取，保留老師手動匯入的本機題庫',async()=>{
    const c=fixture(),device={mode:'replace',data:bank.data,at:12};
    c.localStorage.setItem('xiyou-bank-v1',JSON.stringify({...device,cloud:'A'}));
    c.run('loadBank()');
    assert.equal(c.run('EASY.length'),0);
    assert.equal(c.localStorage.getItem('xiyou-bank-v1'),null);
    c.localStorage.setItem('xiyou-bank-v1',JSON.stringify(device));
    open(c,user('a',bank));open(c,user('b'));
    assert.equal(c.run('EASY.length'),1);
    assert.equal(c.run('classBank'),null);
  });
  await test('合併錯題時保留訂正，也接受訂正後重新答錯的紀錄',()=>{
    const c=fixture();open(c,user('a'));
    c.run(`globalThis.question={q:'錯題測試',a:['甲','乙','丙','丁']};addWrong(question);
      globalThis.oldSave=JSON.parse(JSON.stringify(save));globalThis.key=wkey(question);
      resolveWrong(key,save.wrong[key]);globalThis.fixed=JSON.parse(JSON.stringify(save));`);
    assert.equal(c.run('Object.keys(mergeSave(oldSave,fixed).wrong).length'),0);
    assert.equal(c.run('Object.keys(mergeSave(fixed,oldSave).wrong).length'),0);
    c.run('addWrong(question)');
    assert.equal(c.run('Object.keys(mergeSave(fixed,save).wrong).length'),1);
  });
  await test('錯題本採用唯一吻合的新圖，兩張圖都可能時保留舊紀錄',()=>{
    const c=fixture(),base={...bank.data.題目[0],解析:'原解析',圖片:'https://example.test/new.webp'};
    open(c,user('a',{...bank,data:{題目:[base]}}));
    c.run(`globalThis.oldQuestion={...EASY[0],img:'https://example.test/old.webp'};addWrong(oldQuestion);
      globalThis.old=JSON.parse(JSON.stringify(save));refreshWrongPictures();`);
    assert.equal(c.run('Object.values(save.wrong)[0].img'),base.圖片);
    c.run('resolveWrong(wkey(EASY[0]),Object.values(save.wrong)[0])');
    assert.equal(c.run('Object.keys(mergeSave(old,save).wrong).length'),0);
    open(c,user('a',{...bank,data:{題目:[base,{...base,圖片:'https://example.test/other.webp'}]}},11,4));
    c.run('save.wrong=JSON.parse(JSON.stringify(old.wrong));save.wrongDone={};refreshWrongPictures()');
    assert.equal(c.run('Object.values(save.wrong)[0].img'),'https://example.test/old.webp');
  });
  await test('跨裝置同關三星獎勵只算一次，不同關分別保留',()=>{
    const c=fixture();open(c,user('a'));
    c.run(`save.threeStarClaims=['9'];save.dan=21;globalThis.other={threeStarClaims:['9'],dan:21};`);
    assert.equal(c.run('mergeSave(other,save).dan'),21);
    c.run("other.threeStarClaims=['20']");
    assert.equal(c.run('mergeSave(other,save).dan'),31);
    assert.equal(c.run('mergeSave(other,save).threeStarClaims.sort().join()'),'20,9');
    c.run(`globalThis.merged=mergeSave(other,save);`);
    assert.equal(c.run('mergeSave(other,merged).dan'),31);
  });
  console.log(`${passed} 項雲端進度與班級題庫測試通過`);
})().catch(e=>{console.error(e);process.exitCode=1});
