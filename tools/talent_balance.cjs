// 依序跑比較，避免同時常駐多個對戰程序；相同原碼與場數可續跑。
const fs=require('node:fs'),{execFileSync}=require('node:child_process');
const hash=require('node:crypto').createHash('sha256').update(fs.readFileSync('src/game.js')).digest('hex');
const n=Number(process.argv[2]||40);
for(const mode of ['talent-standard','talent-adaptive'])for(const build of ['none','war','guard','self','mixed']){
  const file=`outputs/hero_balance_${mode}_${build}.json`;
  let old;try{old=JSON.parse(fs.readFileSync(file))}catch{}
  if(!(old?.sourceHash===hash&&old.N===n&&old.rows.length===24))execFileSync(process.execPath,['tools/hero_balance.cjs',String(n),mode,build],{stdio:['ignore','pipe','inherit'],maxBuffer:2e6,windowsHide:true});
  const rows=JSON.parse(fs.readFileSync(file)).rows;
  const errors=rows.flatMap(r=>r.errors);if(errors.length)throw Error(JSON.stringify(errors));
  console.log(JSON.stringify({mode,build,battles:rows.reduce((s,r)=>s+r.n,0),wins:rows.reduce((s,r)=>s+r.wins,0),errors:errors.length}));
}
