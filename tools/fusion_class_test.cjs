const {DatabaseSync}=require('node:sqlite'),fs=require('node:fs'),assert=require('node:assert/strict')
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE users(id TEXT PRIMARY KEY,display_name TEXT,class_name TEXT,role TEXT);')
for(const f of ['0001_xiyou','0005_fusion'])db.exec(fs.readFileSync('migrations/'+f+'.sql','utf8'))
const insert=db.prepare('INSERT INTO users VALUES(?,?,?,?)')
for(const [id,c] of [['a','1'],['b','1'],['c','2'],['t','1']])insert.run(id,id,c,id==='t'?'teacher':'student')
const sql=fs.readFileSync('server/worker.js','utf8').match(/INSERT INTO xiyou_progress[^\x60]+RETURNING version/)[0]
let now=0
const write=(id,own,ver=0)=>db.prepare(sql).get(id,JSON.stringify({fusion:{own}}),0,0,0,0,0,++now,ver)
write('t',{fu1:1});write('a',{});write('a',{fu1:1},1);write('b',{fu1:1,fu2:1});write('c',{fu1:1})
write('a',{fu1:2,fu2:1,fu3:1},2)
write('b',{fu1:1,fu2:1,fu3:1},1)
assert(!write('b',{fu9:1},0))
assert.deepEqual(db.prepare('select class_name,fusion,user_id from xiyou_fusion_first order by 1,2').all().map(x=>Object.values(x)),[['1','fu1','a'],['1','fu2','b'],['1','fu3','a'],['2','fu1','c']])
;(async()=>{
const {classPlay}=await import('../server/class-play.js')
const env={DB:{prepare:q=>({bind:x=>({all:()=>({results:db.prepare(q).all(x)})})})}}
const res=await classPlay(env,{role:'student',class_name:'1'},'/class/fusion','GET',{},new URL('https://local/?class=2'))
assert.deepEqual(res.first.map(x=>x.name),['a','b','a'])
console.log('Class first / retry / conflict / privacy OK')
})()
