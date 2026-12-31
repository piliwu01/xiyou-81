# 把舊戰鬥頁的樣式＋第一卷新增樣式、版面、程式組成 index.html
import re,sys as _s
PREVIEW=len(_s.argv)>1 and _s.argv[1]=='preview'  # 新風格（殘卷紙＋木牌）2026-11-27 已套用正式版；python build.py preview 只是另外輸出 preview.html
old=open('src/base-battle.html',encoding='utf-8').read()
css=re.search(r'<style>(.*?)</style>',old,re.S).group(1)
css=css.replace('/* VOICE game:','/* 第一卷試玩　VOICE game:')
# 內建題庫＝老師的 Excel「內建題庫.xlsx」（2026-11-27 改方針：不再用成語題庫 題庫範本.json）；沒有這個檔就是空的
import base64,subprocess,sys,os
builtin=base64.b64encode(open('內建題庫.xlsx','rb').read()).decode() if os.path.exists('內建題庫.xlsx') else ''
print('內建題庫：', '內建題庫.xlsx' if builtin else '（沒有，遊戲會提示老師匯入）')
if '--keep-template' not in sys.argv:
    subprocess.run([sys.executable,'make_xlsx.py'],check=True)
xlsx=base64.b64encode(open('取經題庫範本.xlsx','rb').read()).decode()
js=open('src/game.js',encoding='utf-8').read().replace('__BUILTIN_XLSX__',builtin).replace('__XLSX__',xlsx)
js=js.replace('/*__QUESTION_ORDER__*/',open('src/question-order.mjs',encoding='utf-8').read().rsplit('\nexport ',1)[0])
js=js.replace('/*__TOWER_JS__*/',open('src/tower.js',encoding='utf-8').read()) # 鎮妖塔畫面（2026-12-04）
# 神兵沿用試玩版的圖鑑資料、特效、音軌和調節規則。正式遊戲使用自己的答題、編隊與存檔。
import json
def source(path):
    with open(path,encoding='utf-8') as f: return f.read()
def section(text,start,end):
    i=text.index(start)
    return text[i:text.index(end,i)]
rp=source('relic-preview/game.js')
ra=source('relic-preview/adaptive.js')
rs=source('relic-preview/sound.js')
rc=source('relic-preview/style.css').replace('body:before','.home:before').replace('body{',':host{')
relic=source('src/relic.js').replace('/*CATALOG*/',section(rp,'const heroes=', 'const foes=')+section(rp,'const weeks=', 'function fresh()'))
relic=relic.replace('/*ART*/',section(rp,'function arm(', 'const route=')+section(rp,'function burst(', 'function animate(')+section(rp,'function cinema(', 'function next()'))
relic=relic.replace('/*PACE*/',section(ra,'function unpack64','const pictures=')+section(ra,'const touchStart=',"document.addEventListener('visibilitychange'"))
relic=relic.replace('/*SOUND*/',section(rs,'const strikes=', 'function listen(').replace('if(db.mute||away','if(!SAMPLES.fire||db.mute||away'))
relic=relic.replace('/*STYLE*/',json.dumps(rc,ensure_ascii=False))
js=js.replace('/*__RELIC_JS__*/',relic)
js=js.replace('/*__GACHA_JS__*/',open('src/gacha.js',encoding='utf-8').read()) # 取經籤筒（2026-12-04）
js=js.replace('/*__DAILY_JS__*/',open('src/daily.js',encoding='utf-8').read()) # 今日一難（2026-12-16）
fusion=open('src/fusion.js',encoding='utf-8').read()
parents=re.findall(r"^ *\['(\w+)','(\w+)'",fusion,re.M)
bosses=set(re.findall(r'^ (\w+):\{n:',js.split('const BOSS={')[1].split('const MINI=')[0],re.M))
levels=set(re.findall(r'^ *\{id:\d+,.*?\bboss:"(\w+)"',js.split('const STAGES=[')[1].split('const VOLS=')[0],re.M))
if len(parents)!=24 or len({tuple(sorted(row)) for row in parents})!=24:
    raise ValueError('融合配方須有 24 組且不可重複')
for i,pair in enumerate(parents):
    allowed=bosses & levels if i<22 else {'fu0','fu2','fu4','fu5'}
    if len(set(pair))!=2 or not set(pair)<=allowed:
        raise ValueError(f'第 {i+1} 式含無法收服或取得的素材')
    for suffix in ('','r'):
        if not os.path.isfile(f'public/art/fusion/{i}{suffix}.webp'):
            raise ValueError(f'缺少第 {i+1} 式圖片')
js=js.replace('/*__FUSION_JS__*/',fusion)
js=js.replace('/*__JOURNEY_JS__*/',source('src/shadow-rules.js')+source('src/journey.js')+'\n'+source('src/shadow.js')+'\n'+source('src/extras.js')+'\n'+source('src/fest.js')) # 取經奇遇與影子挑戰（2026-12-30）
# 遮字（2026-12-31）：羈絆、隱藏成就、燈謎的文字換成亂碼，遊戲載入時才還原（規則同 src/veil.mjs）
def veil(s):
    def one(ch):
        c=ord(ch)
        if 0x4e00<=c<0xa000: return chr(0x4e00+(c-0x4e00+10496)%20992)
        return chr(33+(c-33+47)%94) if 32<c<127 else ch
    return ''.join(map(one,s))
def hide(text,start,end):
    part=section(text,start,end)
    if '\\' in part or '`' in part: raise ValueError(start+' 含反斜線或反引號，遮字處理不了')
    return text.replace(part,re.sub(r'"([^"\n]*)"',lambda m:'veil('+json.dumps(veil(m[1]),ensure_ascii=False).replace('</','<\\/')+')',part))
js=js.replace('/*__VEIL__*/',source('src/veil.mjs').rsplit('\nexport ',1)[0])
for start,end in (('const TIES=[','const TIE_UP='),('const FEATS=[','/* 給成就'),('const LAMPS=[','/* 7 天 21 題')):
    js=hide(js,start,end)
html=f'''<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>取經八十一難</title>
<link rel="icon" href="/favicon.ico">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@600;900&family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
<style>{css}
{open('src/extra.css',encoding='utf-8').read()}
{open('src/theme-scroll.css',encoding='utf-8').read()}
{open('src/prologue.css',encoding='utf-8').read()}
{open('src/lobby.css',encoding='utf-8').read()}
{open('src/battle-responsive.css',encoding='utf-8').read()}
{open('src/question.css',encoding='utf-8').read()}
{open('src/talents.css',encoding='utf-8').read()}
{open('src/ui-scroll.css',encoding='utf-8').read()}
{open('src/tower.css',encoding='utf-8').read()}
{open('src/gacha.css',encoding='utf-8').read()}
{open('src/daily.css',encoding='utf-8').read()}
{open('src/battle-tablet.css',encoding='utf-8').read()}{open('src/fusion.css',encoding='utf-8').read()}{open('src/journey.css',encoding='utf-8').read()}{source('src/relic.css')}{source('src/shadow.css')}{source('src/extras.css')}</style>
</head>
<body>
{open('src/body.html',encoding='utf-8').read()}
<script>
{js}
</script>
</body>
</html>
'''
open('preview.html' if PREVIEW else 'public/index.html','w',encoding='utf-8').write(html)
print(len(html))
