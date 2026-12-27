const fs=require('fs'),sharp=require('sharp'),read=f=>fs.readFileSync(f,'utf8')
process.chdir(__dirname)
const imgs={},fx={},art='../public/art/',pixel=art+'pixelfx/'
function add(k,b,type='webp'){imgs[k]='data:image/'+type+';base64,'+b.toString('base64')}
;(async()=>{
for(let k of ['hall','arms'])add(k,await sharp(k+'.png').webp({quality:94}).toBuffer())
for(let h of ['wukong','bajie','shaseng','bailongma'])for(let p of ['av','atk','px','wind'])add(p+h,fs.readFileSync(art+p+'-'+h+'.webp'))
for(let k of 'clone tempest vajra rebound frost thunder devour lotus quicksand rupture command guardians'.split(' '))add('card'+k,fs.readFileSync(art+'relic/cards/'+k+'.webp'))
for(let e of ['niumo','linggan','baigu','honghai','huangfeng','dapeng','liuer','yutu','jinjiao','xiezi','heixiong','qingshi','wolf','kulou','zhizhu','niutou'])for(let p of ['px','atk'])add(p+e,fs.readFileSync(art+p+'-'+e+'.webp'))
for(let k of ['sf-laojun',...'huoyan tongtian baihu haoshan huangfeng shituo huaguo tianzhu pingding pipa lingshan'.split(' ').map(x=>'bg-'+x)])add(k,fs.readFileSync(art+k+'.webp'))
const src=read('../src/game.js').split('const PIXEL_ART=')[1].split(';')[0]
for(let [,k,w,h] of src.matchAll(/"([^"]+)":\[(\d+)\/(\d+)/g)){
const b=fs.readFileSync(pixel+k+'.webp'),m=await sharp(b).metadata()
fx[k]=[m.width/w,w/h];add(k,b)
}
fs.writeFileSync('神兵覺醒.html','<!doctype html><html lang="zh-Hant"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>取經八十一難 ︱ 神兵覺醒</title><style>'+read('style.css')+'</style><body><main id="app"></main><dialog></dialog><div id="toast"></div><script>const RAW='+JSON.stringify(imgs)+',FX='+JSON.stringify(fx)+';\n'+read('adaptive.js')+read('quiz.js')+read('game.js')+'\nconst SAMPLES='+read('samples.json')+';\n'+read('sound.js')+'\nhome();'+'</script><!-- PixelFX\n'+read(pixel+'LICENSE')+read(pixel+'NOTICE.md')+'--></body></html>')
if(process.argv.includes('--publish-preview')){
 fs.mkdirSync('../public/relic-preview',{recursive:true})
 fs.copyFileSync('神兵覺醒.html','../public/relic-preview/index.html')
}
})()
