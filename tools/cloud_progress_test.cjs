// 模擬登入、斷線和換帳號。整套測試只使用記憶體中的瀏覽器存檔。
const assert=require('node:assert/strict'),fs=require('node:fs');
const rules=fs.readFileSync('tools/battle_rules_test.cjs','utf8');
const prefix=rules.slice(0,rules.indexOf('const pc='));
const fixture=new Function('require',prefix+'\nreturn fixture;')(require);
const user=(id,bank=null,dan=11,version=3)=>({user:{id,role:'student',displayName:id},bank,save:{version,data:{dan}}});
const bank={className:'A',updatedAt:123,data:{題目:[{難度:'基本',題目:'甲班測試題',答案:'甲',錯誤選項:['乙','丙','丁']}]}};
const json=(data,status=200)=>({status,ok:status<400,json:async()=>data});
const open=(c,me)=>{c.me=structuredClone(me);c.crypto=require('node:crypto').webcrypto;c.run('cloud.on=true;applyCloud(me)')};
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
      assert.equal(body.data.dan,20); // 11 顆起算，兩台各新增 8 顆和 1 顆。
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
  await test('兩裝置使用共同起點加總作答、關卡、熟練度、卡片與獎勵，保留購買及消耗',async()=>{
    const local=fixture(),remote=fixture();
    const start=user('a',null,100);
    Object.assign(start.save.data,{items:{guard:2},stat:{asked:10,right:5},bond:{虎視眈眈:10},gacha:{tix:2,n:1,pity:1,own:{'b-yin':1}}});
    open(local,start);open(remote,start);
    local.run(`save.dan=103;save.items.guard=1;save.stat={asked:25,right:20};save.sl[1]=[1,0,15,15];
      save.bond['虎視眈眈']++;save.gacha.n++;save.gacha.tix--;save.gacha.own['b-yin']++;save.gacha.wear.title='本機稱號';persist()`);
    remote.run(`save.dan=90;save.items.peach=1;save.stat={asked:30,right:14};save.sl[1]=[2,2,20,9];
      save.bond['虎視眈眈']++;save.gacha.n++;save.gacha.pity++;save.gacha.tix++;save.gacha.tl['book-2026-12-10']=1;
      save.gacha.own['b-xiong']=1;persist()`);
    let cloudData;
    applyResponse(remote,body=>{cloudData=body.data;return json({version:4})});
    assert.equal(await remote.run('cloudSave()'),true);
    applyResponse(local,body=>{
      if(body.version===3)return json({save:{version:4,data:cloudData}},409);
      assert.equal(body.version,4);assert.equal(body.data.dan,93);
      assert.deepEqual(body.data.items,{peach:1,guard:1});
      assert.deepEqual(body.data.stat,{asked:45,right:29});
      assert.deepEqual(body.data.sl[1],[3,2,35,24]);
      assert.equal(body.data.bond['虎視眈眈'],12);
      assert.deepEqual(body.data.gacha.own,{'b-yin':2,'b-xiong':1});
      assert.equal(body.data.gacha.tix,2);
      assert.equal(body.data.gacha.tl['book-2026-12-10'],1);
      assert.equal(body.data.gacha.wear.title,'本機稱號');
      return json({version:5});
    });
    assert.equal(await local.run('cloudSave()'),true);
  });
  await test('同一筆三星、守關妖丹與送籤都只計一次，班級獎勵依伺服器值',()=>{
    const c=fixture();open(c,user('a',null,100));
    const result=c.run(`(()=>{const base=progressBase(save),month='2026-12',towerDan=towerStage(5,month).dan;
      save.dan+=10+towerDan+4;save.threeStarClaims=['1'];save.tower.m=month;save.tower.got[5]=1;
      save.classDan=4;save.gacha.tl['tw-'+month+'-5']=1;save.gacha.tix=1;
      const remote=copyProgress(save),merged=mergeSave(remote,save,base);
      return JSON.stringify([merged.dan,merged.gacha.tix,merged.classDan,100+10+towerDan+4]);})()`);
    const [dan,tix,classDan,expected]=JSON.parse(result);
    assert.equal(dan,expected);assert.equal(tix,1);assert.equal(classDan,4);
  });
  await test('伺服器存好但回覆遺失，重開只同步送出後新增的進度',async()=>{
    const before=fixture(),after=fixture(),me=user('a',null,100);
    before.console={...console,warn(){}};
    open(before,me);
    before.run('save.dan+=5;save.stat.asked=3;persist()');
    let committed;
    applyResponse(before,body=>{committed=body.data;throw Error('回覆遺失')});
    assert.equal(await before.run('cloudSave()'),false);
    before.run('save.dan+=7;save.stat.asked++;persist()');
    after.localStorage.setItem('xiyou-ch1-v1-pending-a',saved(before,'a'));
    open(after,{...me,save:{version:4,data:committed}});
    applyResponse(after,body=>{
      assert.equal(body.version,4);assert.equal(body.data.dan,112);assert.equal(body.data.stat.asked,4);
      return json({version:5});
    });
    assert.equal(await after.run('cloudSave()'),true);
    assert.equal(saved(after,'a'),null);
  });
  await test('舊版待同步存檔缺少共同起點時維持保守合併，不重加歷史答題',()=>{
    const c=fixture(),me=user('a',null,12,4);
    me.save.data.stat={asked:30,right:20};
    c.localStorage.setItem('xiyou-ch1-v1-pending-a',JSON.stringify({version:3,data:{dan:19,stat:{asked:25,right:22}}}));
    open(c,me);
    assert.equal(c.run('save.dan'),19);
    assert.equal(c.run('save.stat.asked'),30);
    assert.equal(c.run('save.stat.right'),22);
  });
  function pair(){
    const seed=fixture();
    seed.run('saveDefaults();save.dan=0;save.lastMain="wk";save.lastAllies=["ss","bj","bl"];save.caught={yin:true,xiong:true,te:true};addWrong({q:"題目",a:["甲","乙","丙","丁"]})');
    let data=JSON.parse(seed.run('JSON.stringify(save)')),version=1;
    const devices=[fixture(),fixture()];
    for(const c of devices){
      open(c,{user:{id:"student",role:"student",className:"A"},save:{data,version}});
      applyResponse(c,req=>{
        if(req.version!==version)return json({save:{version,data}},409);
        data=req.data;return json({version:++version});
      });
    }
    return {devices,read:()=>data};
  }
  await test('舊裝置只改妖丹，不會覆蓋另一台的主角和隊友',async()=>{
    const {devices:[a,b],read}=pair();
    a.run('pickMain="ss";pickAllies=["wk","bj","bl"];ptSave()');
    await a.run('cloudSave()');edit(b,1);await b.run('cloudSave()');
    assert.equal(read().lastMain,'ss');assert.deepEqual(read().lastAllies,['wk','bj','bl']);
    assert.equal(b.run('pickMain'),'ss');assert.equal(read().dan,1);
  });
  await test('同一題兩台訂正，妖丹與遠征步數各算一次，再答錯能重新獎勵',async()=>{
    const {devices,read}=pair();
    for(const c of devices){
      c.run('jrState().trip={r:0,ids:["yin","xiong","te"],uid:"A",steps:[]};resolveWrong(Object.keys(save.wrong)[0],Object.values(save.wrong)[0]);save.dan+=BOOK_DAN;persist()');
      await c.run('cloudSave()');
    }
    assert.equal(read().dan,2);assert.equal(read().journey.trip.steps.length,1);
    const b=devices[1];
    b.run('addWrong({q:"題目",a:["甲","乙","丙","丁"]});resolveWrong(Object.keys(save.wrong)[0],Object.values(save.wrong)[0]);save.dan+=BOOK_DAN;persist()');
    await b.run('cloudSave()');
    assert.equal(read().dan,4);assert.equal(read().journey.trip.steps.length,2);
  });
  await test('兩台各派一隊時保留雲端先存的路線與進度，另一台收到通知',async()=>{
    const {devices,read}=pair();
    for(const [r,c] of devices.entries()){
      c.run('jrState().trip={r:'+r+',ids:["yin","xiong","te"],uid:"u'+r+'",steps:["s'+r+'"]};persist()');
      await c.run('cloudSave()');
    }
    assert.equal(read().journey.trip.r,0);
    assert.deepEqual(read().journey.trip.steps,['s0']);
    assert.match(devices[1].run('save.journey.notice'),/火焰山/);
  });
  await test('錯題本同一輪全對獎勵不重複，換題仍能得獎',async()=>{
    const {devices,read}=pair();
    for(const c of devices){
      c.run('const receipt=resolveWrong(Object.keys(save.wrong)[0],Object.values(save.wrong)[0]);recordBookAward("p"+wrongStamp(receipt));save.dan+=BOOK_DAN+BOOK_PERFECT;persist()');
      await c.run('cloudSave()');
    }
    assert.equal(read().dan,5);
    devices[1].run('addWrong({q:"新題",a:["乙","甲"]});const k=Object.keys(save.wrong)[0];const receipt=resolveWrong(k,save.wrong[k]);recordBookAward("p"+wrongStamp(receipt));save.dan+=BOOK_DAN+BOOK_PERFECT;persist()');
    await devices[1].run('cloudSave()');assert.equal(read().dan,10);
  });
  await test('兩台都編隊時採較晚調整的一整隊',async()=>{
    const {devices:[a,b],read}=pair();
    a.run('pickMain="bj";pickAllies=["wk","ss","bl"];ptSave();save.teamEdited=100');
    b.run('pickMain="bl";pickAllies=["ss","bj","wk"];ptSave();save.teamEdited=200');
    await b.run('cloudSave()');await a.run('cloudSave()');
    assert.equal(read().lastMain,'bl');assert.deepEqual(read().lastAllies,['ss','bj','wk']);
  });
  await test('大存檔離開頁面改用一般請求，小存檔維持 keepalive',async()=>{
    for(const [chars,keep] of [[1000,true],[24000,false]]){
      const c=fixture();open(c,user('a'));let sent;
      c.fetch=async(path,opts)=>{sent=opts;return json({version:4})};
      c.run(`save.pad='中'.repeat(${chars});persist()`);
      assert.equal(await c.run('cloudSave(true)'),true);
      assert.equal(sent.keepalive,keep);assert.equal(c.run('cloud.big'),!keep);
      if(keep)assert(Buffer.byteLength(sent.body)<65536);
    }
  });
  await test('存檔失敗會自動重試、間隔拉長，成功後恢復',async()=>{
    const c=fixture();open(c,user('a'));c.console={...console,warn(){}};
    const waits=[];let retry;c.setTimeout=(fn,ms)=>{waits.push(ms);retry=fn;return 1};
    edit(c,19);waits.length=0;
    applyResponse(c,()=>json({error:'x'},500));
    for(let i=0;i<6;i++)await c.run('cloudSave()');
    assert.deepEqual(waits,[20000,40000,80000,160000,300000,300000]);
    assert.equal(c.run('$("lb-acct").textContent'),'進度未同步');
    applyResponse(c,body=>{assert.equal(body.data.dan,19);return json({version:4})});
    await retry();
    await c.run('cloud.saving');
    assert.equal(c.run('cloud.fails'),0);assert.equal(saved(c,'a'),null);
    assert.equal(c.run('$("lb-acct").textContent'),'帳號・登出');
  });
  await test('登入過期保留題庫與進度，重新登入後補存',async()=>{
    const c=fixture();open(c,user('a',bank));c.console={...console,warn(){}};
    edit(c,19);applyResponse(c,()=>json({error:'請先登入。'},401));
    assert.equal(await c.run('cloudSave()'),false);
    assert.equal(c.run('cloud.expired'),true);assert.equal(c.run('EASY.length'),1);
    assert.equal(c.run('draw("e").q'),'甲班測試題');
    edit(c,23); // 過期後繼續打完這場
    open(c,user('a',bank));
    assert.equal(c.run('cloud.expired'),false);assert.equal(c.run('save.dan'),23);
    // 先補送過期時沒送成的那一份，再送之後的新進度
    const dans=[];applyResponse(c,body=>{dans.push(body.data.dan);return json({version:3+dans.length})});
    assert.equal(await c.run('cloudSave()'),true);assert.equal(await c.run('cloudSave()'),true);
    assert.deepEqual(dans,[19,23]);assert.equal(saved(c,'a'),null);
  });
  console.log(`${passed} 項雲端進度與班級題庫測試通過`);
})().catch(e=>{console.error(e);process.exitCode=1});
