# 產生給老師填的 Excel 題庫範本：取經題庫範本.xlsx（和「題庫轉換器」相同欄位）
# 2026-11-27 改方針：拿掉成語元素，範本只放幾題「範例」（狀態＝範例，遊戲不會出），老師自己填題目。
import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

HEAD = ["題號", "題目", "選項A", "選項B", "選項C", "選項D", "答案", "解析",
        "單元", "題型", "難易度", "出處", "狀態", "圖片"]
WID = [10, 48, 18, 18, 18, 18, 7, 36, 12, 12, 8, 14, 8, 50]
CATS = "修辭,字音字形,詞語運用,文意理解,語文常識,國學常識,閱讀理解,典故"
BOSSES = "寅將軍、熊山君、特處士、六賊、白衣秀士、黑熊精、虎先鋒、黃風怪"
hfill = PatternFill('solid', fgColor='FCE4B6')
efill = PatternFill('solid', fgColor='EEEEEE')
wb = openpyxl.Workbook()
ws = wb.active; ws.title = '題目'
ws.append(HEAD)
for i, w in enumerate(WID):
    c = ws.cell(row=1, column=i + 1)
    c.font = Font(bold=True); c.fill = hfill
    c.alignment = Alignment(horizontal='center', vertical='center')
    ws.column_dimensions[c.column_letter].width = w
ws.freeze_panes = 'A2'
# 範例（狀態＝範例，遊戲會略過；照格式在下面填自己的題目，或直接改掉這幾列並清空「狀態」）
EX = [
    ["範例1", "「春眠不覺曉」的下一句是？", "處處聞啼鳥", "夜來風雨聲", "花落知多少", "床前明月光", "A", "出自孟浩然〈春曉〉。", "第一課", "國學常識", "易", "", "範例"],
    ["範例2", "下列哪一個詞語用了「譬喻」修辭？", "她笑得很開心", "時間像流水一樣過去", "天空很藍", "他跑得很快", "B", "用「像」把時間比作流水。", "第二課", "修辭", "中", "", "範例"],
    ["範例3", "下列「」中的字，哪一組讀音相同？", "「冠」軍／衣「冠」", "「間」斷／中「間」", "「差」別／參「差」", "「長」短／「常」常", "D", "長、常都讀ㄔㄤˊ。", "第三課", "字音字形", "難", "", "範例"],
    ["範例4", "（典故題範例）寅將軍的真身是什麼動物？", "老虎", "熊", "野牛", "狼", "A", "", "寅將軍", "典故", "中", "", "範例"],
    ["範例5", "（圖片題範例）根據右邊「圖片」欄的長條圖，下列敘述何者正確？", "丁班的平均閱讀時數是丙班的兩倍以上", "乙班的平均閱讀時數最多", "甲班比戊班多將近一小時", "五個班的平均都超過三小時", "A", "丁班 5.6 小時，是丙班 2.5 小時的兩倍以上。", "第四課", "閱讀理解", "中", "", "範例", ""],
]
for r in EX:
    ws.append(r)
    for c in ws[ws.max_row]: c.fill = efill
# 圖片題範例：圖片貼在同一列的「圖片」欄（N 欄），列高拉高讓圖完整顯示
from openpyxl.drawing.image import Image as XImage
pic = XImage('tools/template-sample-chart.png'); ws.add_image(pic, f'N{ws.max_row}')
ws.row_dimensions[ws.max_row].height = pic.height * 0.75 + 8
for row in ws.iter_rows(min_row=2):
    for c in row: c.alignment = Alignment(wrap_text=True, vertical='top')
for rng, f in [("G2:G2000", '"A,B,C,D"'), ("K2:K2000", '"易,中,難"'),
               ("M2:M2000", '"待審,範例"'), ("J2:J2000", f'"{CATS}"')]:
    dv = DataValidation(type='list', formula1=f, allow_blank=True); dv.add(rng); ws.add_data_validation(dv)

ws3 = wb.create_sheet('填寫說明')
ws3.column_dimensions['A'].width = 110
for t in [
    '【必填】題目、選項A～D、答案（A～D，也可填 1～4）。格式和「題庫轉換器」的題庫範本相同，可以直接用同一份 Excel。',
    '【範例】灰底的「範例」列只是示範，狀態填「範例」的題目遊戲不會出。可以直接在下面接著填，或把範例改成自己的題目並清空「狀態」。',
    '【選填】難易度：易／中／難，不填視為「中」。對應指令：易＝防禦蓄氣、收服；中＝揭露弱點、招式（蓄力 0～2 格）、神佛法術；難＝招式蓄滿 3 格、絕技、全隊合擊。戰鬥先抽同難度的新題，再借其他難度的新題；整輪抽完才重複。',
    '【選填】解析：答錯時顯示，也會收進錯題本。',
    '【選填・圖片題】把圖片直接貼在該題同一列的「圖片」欄（圖片左上角要落在這一列裡；也可以用 Excel 的「放在儲存格內」）。也可以在「圖片」欄填 https 開頭的圖片網址。一題只用一張圖，建議用 PNG 或 JPG。學生可以點圖放大。全班討伐暫時不出圖片題。',
    '【戰鬥作答時間】一般單人戰鬥的文字題與圖片題均為 60 秒。限時關卡及鎮妖塔的限時樓層，依該關卡標示為準。',
    f'【選填・典故題】題型填「典故」、單元填魔王名字（{BOSSES}），揭露該魔王弱點時會優先出。沒有也沒關係，會改出一般中題。',
    '【選填】題號、單元、題型、出處可以不填。狀態填「待審」或「範例」的題目不會出題。',
    '可以有多個工作表，遊戲會讀取所有有「題目」「答案」表頭的工作表；本「填寫說明」工作表會自動略過。',
    '四個選項不可空白、不可重複；有問題的題目會略過，並寫出是 Excel 第幾列。',
]:
    ws3.append([t]); ws3.cell(row=ws3.max_row, column=1).alignment = Alignment(wrap_text=True)
# 內容沒變就保留原檔：xlsx 內含產生時間，每次重存都會讓首頁與範本出現無意義的差異
import io, os, zipfile
def content(source):
    with zipfile.ZipFile(source) as z:
        return {n: z.read(n) for n in z.namelist() if n != 'docProps/core.xml'}
new = io.BytesIO(); wb.save(new)
if not os.path.exists('取經題庫範本.xlsx') or content('取經題庫範本.xlsx') != content(new):
    open('取經題庫範本.xlsx', 'wb').write(new.getvalue())
print('範本已產生（範例', len(EX), '題）')
