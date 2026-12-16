# 把 source.html、正式大廳樣式與圖片組成單一檔案：outputs/今日一難試玩.html
# 用法：在專案根目錄執行 python outputs/今日一難/build_preview.py
import re, base64, json, pathlib
root = pathlib.Path(__file__).resolve().parents[2]
html = (root/'outputs/今日一難/source.html').read_text(encoding='utf-8')
html = html.replace('/*LOBBY_CSS*/', (root/'src/lobby.css').read_text(encoding='utf-8').split('/* ===== 其他畫面統一風格')[0])
uri = lambda n: 'data:image/webp;base64,' + base64.b64encode((root/f'public/art/{n}.webp').read_bytes()).decode()
foes = {'huangfeng': 'huangfeng', 'baigu': 'baihu', 'honghai': 'haoshan', 'niumo': 'huoyan', 'liuer': 'huaguo'}
names = ['px-wukong', 'wind-wukong', 'atk-wukong', 'fx-atk', 'fx-ult'] + [p+f for f in foes for p in ('px-', 'atk-')] + ['bg-'+b for b in foes.values()]
html = re.sub(r'art/([\w-]+)\.webp', lambda m: uri(m[1]), html)
html = html.replace('<script>\n/*CORE*/', '<script>\nconst ART=' + json.dumps({n: uri(n) for n in names}) + ';\n/*CORE*/')
out = root/'outputs/今日一難試玩.html'
out.write_text(html, encoding='utf-8')
print(out.name, round(out.stat().st_size/1e6, 1), 'MB')
