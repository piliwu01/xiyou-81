# -*- coding: utf-8 -*-
"""
Word 題目與詳解 → 取經八十一難題庫 Excel（2026-12-03）

用法：把 .docx 拖到同資料夾的「把Word拖到這裡轉題庫.bat」上，或執行
    python word_to_bank.py 檔案1.docx [檔案2.docx ...]
輸出：和 Word 同一個資料夾的「<檔名>_取經題庫.xlsx」與「<檔名>_轉換報告.txt」。

支援的 Word 格式（常見題庫軟體匯出的「題目與詳解」）：
    1.（　）題目……
    （Ａ）選項（Ｂ）選項（Ｃ）選項（Ｄ）選項。【90基本學測二】
    《答案》Ｂ　　（也接受 答案：B、【答案】B）
    詳解：……　　（也接受 解析：、【解析】）
    難易度：中
- 選項可以每個一行，也可以擠在同一行；全形／半形代號都可以。
- 題目裡的圖片會貼進 Excel 的「圖片」欄；舊版 Word 視窗截圖會自動裁掉工具列。
- 選項畫在圖片裡（Word 裡沒有選項文字）時，選項先填「（Ａ）～（Ｄ）」，報告會列出來請老師確認。
- 複選答案（例如ＡＣ）、沒有答案的題目，狀態設「待審」，遊戲不會出，報告會列出來。
"""
import os
import re
import sys
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATE = os.path.join(HERE, '..', '取經題庫範本.xlsx')
FW = 'ＡＢＣＤ'
HALF2FW = {'A': 'Ａ', 'B': 'Ｂ', 'C': 'Ｃ', 'D': 'Ｄ', 'a': 'Ａ', 'b': 'Ｂ', 'c': 'Ｃ', 'd': 'Ｄ'}
OPT_RE = re.compile(r'[（(]\s*([ＡＢＣＤABCD])\s*[）)]')
Q_START = re.compile(r'^\s*(\d{1,4})\s*[\.．、]\s*([（(]\s*[）)])?\s*(.*)$', re.S)
ANS_RE = re.compile(r'^(?:《答案》|【答案】|答案\s*[:：])\s*(.*)$')
EXP_RE = re.compile(r'^(?:詳解\s*[:：]|解析\s*[:：]|【詳解】|【解析】)\s*(.*)$', re.S)
DIFF_RE = re.compile(r'^(?:難易度|難度)\s*[:：]\s*(.*)$')
SRC_RE = re.compile(r'【([^】]*\d[^】]*)】')


def need(mod, pip):
    try:
        return __import__(mod)
    except ImportError:
        msg = f'缺少 Python 套件 {pip}，請先在命令列執行：pip install {pip}'
        if os.environ.get('XIYOU_GUI') == '1':  # 圖形介面會接住這個錯誤並跳出提示
            raise RuntimeError(msg)
        print(msg)
        input('按 Enter 結束……')
        sys.exit(1)


docx = need('docx', 'python-docx')
openpyxl = need('openpyxl', 'openpyxl')
PIL = need('PIL', 'pillow')
from docx.oxml.ns import qn  # noqa: E402
from PIL import Image  # noqa: E402
import io  # noqa: E402

VML_IMG = '{urn:schemas-microsoft-com:vml}imagedata'


# ---------- 讀 Word ----------
def para_text(el):
    """段落文字：<w:br/> 換成換行、<w:tab/> 換成空白。"""
    out = []
    for node in el.iter():
        tag = node.tag
        if tag == qn('w:t'):
            out.append(node.text or '')
        elif tag in (qn('w:br'), qn('w:cr')):
            out.append('\n')
        elif tag == qn('w:tab'):
            out.append('\t')
    return ''.join(out).replace('\r', '')


def para_images(el, part):
    """段落裡的圖片（一般圖片＋舊式物件的預覽圖），回傳 [bytes]。"""
    blobs = []
    rids = [b.get(qn('r:embed')) for b in el.iter(qn('a:blip'))]
    rids += [v.get(qn('r:id')) for v in el.iter(VML_IMG)]
    for rid in rids:
        if not rid or rid not in part.rels:
            continue
        try:
            blobs.append(part.rels[rid].target_part.blob)
        except Exception:
            pass
    return blobs


def read_doc(path):
    d = docx.Document(path)
    paras = []
    for el in d.element.body.iterchildren():
        if el.tag == qn('w:p'):
            paras.append((para_text(el), para_images(el, d.part)))
        elif el.tag == qn('w:tbl'):  # 表格：每格當一段
            for p in el.iter(qn('w:p')):
                paras.append((para_text(p), para_images(p, d.part)))
    return paras


# ---------- 切題 ----------
def split_questions(paras):
    qs, cur, mode = [], None, None
    for text, imgs in paras:
        s = text.strip()
        m = Q_START.match(text)
        if m and (m.group(2) or (mode != 'x' and OPT_RE.search(text))):  # 有「（　）」作答括號，或（不在詳解裡）有選項代號
            cur = {'n': int(m.group(1)), 'raw': m.group(3), 'imgs': list(imgs), 'ans': '', 'x': '', 'diff': ''}
            qs.append(cur)
            mode = 'q'
            continue
        if cur is None:
            continue
        if not s and not imgs:
            continue
        a, e, df = ANS_RE.match(s), EXP_RE.match(s), DIFF_RE.match(s)
        if a:
            cur['ans'], mode = a.group(1).strip(), 'a'
        elif e:
            cur['x'], mode = e.group(1).strip(), 'x'
        elif df:
            cur['diff'], mode = df.group(1).strip(), 'd'
        elif mode == 'x':
            cur['x'] += '\n' + s
        elif mode == 'q':
            cur['raw'] += '\n' + text
            cur['imgs'] += imgs
    return qs


def parse_question(q):
    raw = q['raw']
    src = ''
    ms = list(SRC_RE.finditer(raw))
    if ms:
        mm = ms[-1]
        src = mm.group(1).strip()
        raw = raw[:mm.start()] + raw[mm.end():]
    # 找選項代號（Ａ）（Ｂ）（Ｃ）（Ｄ）依序出現的位置
    marks, want = [], 0
    for mo in OPT_RE.finditer(raw):
        k = HALF2FW.get(mo.group(1), mo.group(1))
        if want < 4 and k == FW[want]:
            marks.append(mo)
            want += 1
    opts = ['', '', '', '']
    after = ''
    if len(marks) == 4:
        stem = raw[:marks[0].start()]
        for i, mo in enumerate(marks):
            end = marks[i + 1].start() if i < 3 else len(raw)
            opts[i] = raw[mo.end():end]
        # (Ｄ) 之後換行的內容（例如【注釋】）放回題目
        if '\n' in opts[3].strip('\n'):
            first, rest = opts[3].strip('\n').split('\n', 1)
            opts[3], after = first, rest
        opts = [re.sub(r'[ \t\r\n]+', ' ', o).strip(' \t\r\n') for o in opts]  # 全形空白是填空用，保留
        opts[3] = re.sub(r'[。．]$', '', opts[3]).strip()
    else:
        stem = raw
    lines = [l.strip() for l in (stem + '\n' + after).split('\n')]
    q['stem'] = '\n'.join(l for l in lines if l)
    q['opts'] = opts
    q['src'] = src
    ans = re.sub(r'[\s、,，]', '', q['ans'])
    ans = ''.join(HALF2FW.get(c, c) for c in ans)
    q['ans_fw'] = ans
    return q


# ---------- 圖片 ----------
def is_word_screenshot(im):
    if im.size != (1024, 768):
        return False
    r, g, b = im.convert('RGB').getpixel((200, 8))
    return b > 100 and b > r + 40  # 舊版 Word 藍色標題列


def autocrop_screenshot(im):
    """裁掉舊版 Word 視窗截圖的工具列、尺規、頁面邊緣、頁角記號與游標，只留內容。"""
    import numpy as np
    g = np.asarray(im.convert('L'), dtype=np.int16)
    x0, x1, y0, y1 = 110, 1000, 168, 650              # 工具列、尺規、捲軸、狀態列以內
    sub = g[y0:y1, x0:x1]
    white = sub > 245
    cols = np.where(white.mean(axis=0) > .6)[0]
    if len(cols) < 50:
        return im
    cx0, cx1 = cols[0] + 6, cols[-1] - 6              # 白色頁面左右
    rows = np.where(white[:, cx0:cx1].mean(axis=1) > .6)[0]
    if len(rows) < 50:
        return im
    ry0, ry1 = rows[0] + 6, rows[-1] - 6              # 白色頁面上下（排除頁面外的灰底與頁緣線）
    dark = sub < 200
    area = np.zeros_like(dark)
    area[ry0:ry1, cx0:cx1] = True
    dark &= area
    h, w = dark.shape
    seen = np.zeros_like(dark)
    keep = np.zeros_like(dark)
    for sy, sx in zip(*np.nonzero(dark)):
        if seen[sy, sx]:
            continue
        stack, pts = [(sy, sx)], []
        seen[sy, sx] = True
        while stack:
            y, x = stack.pop()
            pts.append((y, x))
            for ny in (y - 1, y, y + 1):
                for nx in (x - 1, x, x + 1):
                    if 0 <= ny < h and 0 <= nx < w and dark[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        stack.append((ny, nx))
        ys = [p[0] for p in pts]
        xs = [p[1] for p in pts]
        bh, bw = max(ys) - min(ys) + 1, max(xs) - min(xs) + 1
        thin = min(bh, bw) <= 3 or len(pts) / (bh * bw) < .15
        if thin and max(bh, bw) < 45:                 # 頁角記號、游標、小雜點
            continue
        for y, x in pts:
            keep[y, x] = True
    ys, xs = np.nonzero(keep)
    if len(ys) == 0:
        return im
    pad = 10
    box = (max(0, x0 + xs.min() - pad), max(0, y0 + ys.min() - pad),
           min(im.width, x0 + xs.max() + 1 + pad), min(im.height, y0 + ys.max() + 1 + pad))
    return im.crop(box)


def prepare_image(blob):
    """回傳 PNG bytes；讀不了（例如 EMF）回傳 None。"""
    try:
        im = Image.open(io.BytesIO(blob))
        im.load()
    except Exception:
        return None, False
    cropped = False
    if is_word_screenshot(im):
        im = autocrop_screenshot(im)
        cropped = True
    if im.mode not in ('RGB', 'L'):
        bg = Image.new('RGB', im.size, 'white')
        im = im.convert('RGBA')
        bg.paste(im, mask=im.split()[-1])
        im = bg
    buf = io.BytesIO()
    im.save(buf, 'PNG', optimize=True)
    return buf.getvalue(), cropped


# ---------- 寫 Excel ----------
def write_excel(qs, out_path):
    from openpyxl.drawing.image import Image as XImage
    from openpyxl.styles import Alignment
    if os.path.exists(TEMPLATE):
        wb = openpyxl.load_workbook(TEMPLATE)
        ws = wb['題目']
        ws._images = []
        if ws.max_row > 1:
            ws.delete_rows(2, ws.max_row)
        for r in range(2, 12):
            ws.row_dimensions[r].height = None
    else:  # 找不到範本：做一份同欄位的
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = '題目'
        ws.append(["題號", "題目", "選項A", "選項B", "選項C", "選項D", "答案", "解析",
                   "單元", "題型", "難易度", "出處", "狀態", "圖片"])
    keep_files = []
    for q in qs:
        ws.append([q['n'], q['stem'], *q['opts'], q['ans_out'], q['x'], '', '',
                   q['diff_out'], q['src'], q['status'], ''])
        r = ws.max_row
        for c in ws[r]:
            c.alignment = Alignment(wrap_text=True, vertical='top')
        if q.get('png'):
            bio = io.BytesIO(q['png'])
            keep_files.append(bio)
            xi = XImage(bio)
            k = min(1, 360 / xi.width, 260 / xi.height)
            xi.width, xi.height = int(xi.width * k), int(xi.height * k)
            ws.add_image(xi, f'N{r}')
            ws.row_dimensions[r].height = xi.height * 0.75 + 8
    wb.save(out_path)


def convert_file(path):
    """轉換一個 Word 檔，回傳 {'ok', 'text'（報告文字）, 'xlsx', 'report'}；圖形介面與命令列共用。"""
    base = os.path.splitext(path)[0]
    out_x, out_r = base + '_取經題庫.xlsx', base + '_轉換報告.txt'
    qs = [parse_question(q) for q in split_questions(read_doc(path))]
    rep = []
    if not qs:
        return {'ok': False, 'text': '找不到題目。請確認是「題目與詳解」的 Word 檔（題號像「1.（　）」）。'}
    if all(not q['ans'] for q in qs):
        return {'ok': False, 'text': '這份 Word 沒有《答案》，可能是只有題目的「題目卷」。請改用「題目與詳解」那一份。'}
    img_opt, pend, crop, noimg, extra_img = [], [], [], [], []
    for q in qs:
        q['status'] = ''
        a = q['ans_fw']
        q['ans_out'] = 'ABCD'[FW.index(a)] if len(a) == 1 and a in FW else ''
        dv = q['diff'].strip()
        q['diff_out'] = dv if dv in ('易', '中', '難') else {'容易': '易', '簡單': '易', '普通': '中', '適中': '中', '困難': '難'}.get(dv, dv)
        png = None
        if q['imgs']:
            png, c = prepare_image(q['imgs'][0])
            if png is None:
                noimg.append(q['n'])
            elif c:
                crop.append(q['n'])
            if len(q['imgs']) > 1:
                extra_img.append(q['n'])
        q['png'] = png
        if not any(q['opts']) or any(not o for o in q['opts']):
            if png:
                q['opts'] = ['（Ａ）', '（Ｂ）', '（Ｃ）', '（Ｄ）']
                img_opt.append(q['n'])
            else:
                q['status'] = '待審'
                pend.append((q['n'], '找不到選項'))
        elif len(set(q['opts'])) < 4:
            q['status'] = '待審'
            pend.append((q['n'], '選項有重複'))
        if not q['ans_out']:
            q['status'] = '待審'
            pend.append((q['n'], f'答案是「{q["ans"] or "空白"}」，不是單一的 A～D'))
            if not q['ans_out']:
                q['ans_out'] = 'A'  # 先填 A 讓格式完整；狀態「待審」遊戲不會出
                q['x'] = (q['x'] + '\n' if q['x'] else '') + f'（原答案為「{q["ans"] or "空白"}」，請確認後改正答案並清空狀態）'
        if not q['stem']:
            q['stem'] = '（題目在圖片中，請看圖作答）' if png else ''
            if not png:
                q['status'] = '待審'
                pend.append((q['n'], '沒有題目文字'))
    write_excel(qs, out_x)
    nums = [q['n'] for q in qs]
    dup = [n for n, c in Counter(nums).items() if c > 1]
    miss = sorted(set(range(1, max(nums) + 1)) - set(nums))
    ok = sum(1 for q in qs if not q['status'])
    rep.append(f'來源：{os.path.basename(path)}')
    rep.append(f'輸出：{os.path.basename(out_x)}')
    rep.append(f'讀到 {len(qs)} 題；可直接出題 {ok} 題，待審 {len(qs) - ok} 題；圖片題 {sum(1 for q in qs if q["png"])} 題。')
    rep.append('難易度：' + '、'.join(f'{k or "未填"} {v} 題' for k, v in Counter(q['diff_out'] for q in qs).items()))
    rep.append(f'有詳解 {sum(1 for q in qs if q["x"])} 題。')
    if miss:
        rep.append(f'⚠ 題號不連續，少了：{miss[:30]}（可能是格式特殊沒讀到，請對照 Word）')
    if dup:
        rep.append(f'⚠ 題號重複：{dup}')
    if pend:
        rep.append('\n【待審：遊戲不會出，請在 Excel 修正後把「狀態」欄清空】')
        rep += [f'  第 {n} 題：{why}' for n, why in pend]
    if img_opt:
        rep.append('\n【選項畫在圖片裡】選項先填「（Ａ）～（Ｄ）」，學生看圖作答即可；想改成文字選項可直接在 Excel 修改：')
        rep.append('  第 ' + '、'.join(map(str, img_opt)) + ' 題')
    if crop:
        rep.append('\n【自動裁切的 Word 視窗截圖】請在 Excel 看一下圖片是否完整：')
        rep.append('  第 ' + '、'.join(map(str, crop)) + ' 題')
    if noimg:
        rep.append('\n【圖片格式讀不到（例如 EMF）】請在 Word 把圖另存成 PNG，貼進 Excel 的「圖片」欄：')
        rep.append('  第 ' + '、'.join(map(str, noimg)) + ' 題')
    if extra_img:
        rep.append('\n【一題有多張圖，只放第一張】第 ' + '、'.join(map(str, extra_img)) + ' 題')
    rep.append('\n提醒：解析裡寫（Ａ）～（Ｄ）的題目，遊戲會照 A～D 順序顯示選項並標代號。')
    open(out_r, 'w', encoding='utf-8-sig').write('\n'.join(rep) + '\n')
    return {'ok': True, 'text': '\n'.join(rep), 'xlsx': out_x, 'report': out_r}


def convert(path):
    r = convert_file(path)
    print(r['text'])
    return r['ok']


def main():
    files = [f for f in sys.argv[1:] if f.lower().endswith('.docx')]
    if not files:
        print('請把 Word（.docx）檔拖到「把Word拖到這裡轉題庫.bat」上。')
        if any(f.lower().endswith('.doc') for f in sys.argv[1:]):
            print('（舊版 .doc 請先在 Word 用「另存新檔」存成 .docx）')
        return
    for f in files:
        print('=' * 60)
        print('轉換中：', f)
        try:
            convert(f)
        except PermissionError:
            print('無法寫入 Excel：可能同名的 Excel 正開著，請先關掉再試一次。')
        except Exception as e:
            print('轉換失敗：', e)


if __name__ == '__main__':
    main()
    if os.environ.get('XIYOU_NOPAUSE') != '1':
        input('\n按 Enter 關閉視窗……')
