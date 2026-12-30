// 組成可單獨開啟的試玩頁：node shadow-preview/build.cjs → outputs/影子挑戰試玩.html
const fs=require('node:fs'),path=require('node:path'),D=__dirname,R=f=>fs.readFileSync(path.join(D,f),'utf8')
const Core=require('./core.js'),names=['bg-huaguo','btn-wood','btn-red','scroll-px-wide','quiz-scroll','quiz-card','quiz-seal','fx-atk','fx-ult']
for(const u of Object.values(Core.U))for(const p of ['px','wind','atk','fol'])names.push(p+'-'+u.img)
const assets=Object.fromEntries(names.map(n=>[n,'data:image/webp;base64,'+fs.readFileSync(path.join(D,'../public/art',n+'.webp')).toString('base64')]))
const html=R('page.html').replace('/*CSS*/',()=>R('style.css')).replace('/*ASSETS*/{}',()=>JSON.stringify(assets)).replace('/*JS*/',()=>['core.js','quiz.js','ui.js'].map(R).join('\n'))
const out=path.join(D,'../outputs/影子挑戰試玩.html');fs.writeFileSync(out,html);console.log(out,(html.length/1e6).toFixed(1)+' MB')
