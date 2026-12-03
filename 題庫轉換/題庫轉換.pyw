# -*- coding: utf-8 -*-
"""Word 轉取經題庫：圖形化介面（2026-12-03）。雙擊本檔開啟；轉換邏輯在 word_to_bank.py。"""
import os
import sys
import threading
import traceback
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from tkinter.scrolledtext import ScrolledText

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
os.environ['XIYOU_GUI'] = '1'
os.environ['XIYOU_NOPAUSE'] = '1'

try:  # 高解析度螢幕上字不要糊
    import ctypes
    ctypes.windll.shcore.SetProcessDpiAwareness(1)
except Exception:
    pass

PAPER, INK, RED, WOOD = '#f3e6c8', '#3b2412', '#9c2b1b', '#7a5530'
FONT = 'Microsoft JhengHei UI'


class App:
    def __init__(self, root):
        self.root = root
        self.files = []
        self.last = None
        self.busy = False
        root.title('Word 轉取經題庫')
        root.configure(bg=PAPER)

        tk.Label(root, text='Word 轉取經題庫', font=(FONT, 22, 'bold'), fg=RED, bg=PAPER).pack(pady=(16, 2))
        tk.Label(root, text='選「題目與詳解」的 Word 檔（.docx），按「開始轉換」。\n題庫 Excel 和轉換報告會存在 Word 檔旁邊。',
                 font=(FONT, 12), fg=INK, bg=PAPER, justify='center').pack(pady=(0, 10))

        box = tk.Frame(root, bg=PAPER)
        box.pack(fill='x', padx=20)
        self.lst = tk.Listbox(box, height=4, font=(FONT, 11), bg='#fffaf0', fg=INK, relief='solid', bd=1,
                              selectbackground='#e0c58f', activestyle='none')
        self.lst.pack(side='left', fill='x', expand=True)
        side = tk.Frame(box, bg=PAPER)
        side.pack(side='left', padx=(10, 0))
        self.b_pick = self.btn(side, '選擇 Word 檔…', self.pick, WOOD)
        self.b_pick.pack(fill='x')
        self.b_clear = self.btn(side, '清除清單', self.clear, WOOD)
        self.b_clear.pack(fill='x', pady=(6, 0))

        self.b_go = self.btn(root, '開始轉換', self.start, RED, big=True)
        self.b_go.pack(pady=12)
        self.bar = ttk.Progressbar(root, mode='determinate')
        self.bar.pack(fill='x', padx=20)
        self.status = tk.Label(root, text='請先選擇 Word 檔。', font=(FONT, 11), fg=INK, bg=PAPER)
        self.status.pack(pady=(6, 4))

        row = tk.Frame(root, bg=PAPER)
        row.pack(side='bottom', pady=12)
        self.log = ScrolledText(root, font=(FONT, 11), bg='#fffaf0', fg=INK, relief='solid', bd=1, wrap='char', height=10)
        self.log.pack(fill='both', expand=True, padx=20)
        self.log.tag_configure('bad', foreground=RED)
        self.log.tag_configure('head', font=(FONT, 12, 'bold'))
        self.log.configure(state='disabled')

        self.b_xlsx = self.btn(row, '開啟題庫 Excel', lambda: self.open_last('xlsx'), WOOD)
        self.b_rep = self.btn(row, '開啟轉換報告', lambda: self.open_last('report'), WOOD)
        self.b_dir = self.btn(row, '開啟所在資料夾', lambda: self.open_last('dir'), WOOD)
        for b in (self.b_xlsx, self.b_rep, self.b_dir):
            b.pack(side='left', padx=6)
            b.configure(state='disabled')

        root.update_idletasks()  # 依字型大小決定視窗大小（高解析度螢幕也不會被切掉）
        w, h = max(root.winfo_reqwidth(), 760), root.winfo_reqheight()
        root.geometry(f'{w}x{h}')
        root.minsize(w, h)
        # 也接受把 Word 拖到本檔圖示上開啟
        for a in sys.argv[1:]:
            self.add(a)

    def btn(self, parent, text, cmd, color, big=False):
        return tk.Button(parent, text=text, command=cmd, font=(FONT, 15 if big else 11, 'bold'), fg='white', bg=color,
                         activebackground=color, activeforeground='#ffe9b0', disabledforeground='#d9c6a4',
                         relief='raised', bd=2, padx=28 if big else 12, pady=6 if big else 3, cursor='hand2')

    def add(self, path):
        path = os.path.abspath(path)
        if path.lower().endswith('.doc'):
            messagebox.showwarning('舊版 Word', f'{os.path.basename(path)} 是舊版 .doc。\n請先在 Word 用「另存新檔」存成 .docx。')
            return
        if path.lower().endswith('.docx') and path not in self.files:
            self.files.append(path)
            self.lst.insert('end', os.path.basename(path))
            self.status.configure(text=f'已選 {len(self.files)} 個檔案，按「開始轉換」。')

    def pick(self):
        for f in filedialog.askopenfilenames(title='選擇題目與詳解的 Word 檔', filetypes=[('Word 文件', '*.docx *.doc')]):
            self.add(f)

    def clear(self):
        self.files.clear()
        self.lst.delete(0, 'end')
        self.status.configure(text='請先選擇 Word 檔。')

    def write(self, text, tag=None):
        self.log.configure(state='normal')
        self.log.insert('end', text + '\n', tag)
        self.log.see('end')
        self.log.configure(state='disabled')

    def start(self):
        if self.busy:
            return
        if not self.files:
            messagebox.showinfo('還沒選檔案', '請先按「選擇 Word 檔…」。')
            return
        self.busy = True
        for b in (self.b_go, self.b_pick, self.b_clear):
            b.configure(state='disabled')
        self.log.configure(state='normal')
        self.log.delete('1.0', 'end')
        self.log.configure(state='disabled')
        self.bar.configure(maximum=len(self.files), value=0)
        threading.Thread(target=self.work, args=(list(self.files),), daemon=True).start()

    def work(self, files):
        try:
            import word_to_bank as W
        except Exception as e:
            self.root.after(0, lambda: self.done_all(0, len(files), f'程式無法啟動：{e}'))
            return
        good = 0
        for i, f in enumerate(files, 1):
            name = os.path.basename(f)
            self.root.after(0, lambda n=name, i=i: self.status.configure(text=f'轉換中（{i}/{len(files)}）：{n}……'))
            try:
                r = W.convert_file(f)
            except PermissionError:
                r = {'ok': False, 'text': '無法寫入 Excel：同名的 Excel 可能正開著，請先關掉再轉一次。'}
            except Exception as e:
                r = {'ok': False, 'text': f'轉換失敗：{e}\n' + traceback.format_exc(limit=2)}
            good += r['ok']
            self.root.after(0, lambda n=name, r=r, i=i: self.show(n, r, i))
        self.root.after(0, lambda: self.done_all(good, len(files)))

    def show(self, name, r, i):
        self.write(('✔ ' if r['ok'] else '✘ ') + name, 'head')
        self.write(r['text'], None if r['ok'] else 'bad')
        self.write('')
        self.bar.configure(value=i)
        if r['ok']:
            self.last = r

    def done_all(self, good, total, err=None):
        self.busy = False
        for b in (self.b_go, self.b_pick, self.b_clear):
            b.configure(state='normal')
        if err:
            self.write(err, 'bad')
            messagebox.showerror('無法轉換', err)
            return
        self.status.configure(text=f'完成：{good} / {total} 個檔案轉換成功。' + ('請看下方報告。' if good else ''))
        on = 'normal' if self.last else 'disabled'
        for b in (self.b_xlsx, self.b_rep, self.b_dir):
            b.configure(state=on)
        if good:
            messagebox.showinfo('轉換完成', f'{good} 個檔案轉換成功。\n請看報告裡「待審」和「請確認」的題目，再到老師專區上傳 Excel。')

    def open_last(self, what):
        if not self.last:
            return
        p = self.last['xlsx'] if what == 'xlsx' else self.last['report'] if what == 'report' else os.path.dirname(self.last['xlsx'])
        try:
            os.startfile(p)
        except Exception as e:
            messagebox.showerror('無法開啟', str(e))


if __name__ == '__main__':
    root = tk.Tk()
    App(root)
    root.mainloop()
