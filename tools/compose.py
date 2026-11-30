# 取經八十一難：用程式寫的兩首配樂（大廳、戰鬥）。全部音色用數學合成，不取樣、不用 AI 模型。
import numpy as np, subprocess, os, sys
SR = 44100
OUT = r'D:\chinese-raid-online\work\xiyou-ch1\music'
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(81)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
N = {}
for o in range(1, 7):
    for i, n in enumerate(['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']):
        N[f'{n}{o}'] = 12 * (o + 1) + i

def env_adsr(n, a, d, s, r, sr=SR):
    a, d, r = int(a*sr), int(d*sr), int(r*sr)
    e = np.full(n, s, dtype=float)
    a = min(a, n); e[:a] = np.linspace(0, 1, a, endpoint=False)
    d2 = min(d, max(0, n-a)); e[a:a+d2] = np.linspace(1, s, d2, endpoint=False)
    if r and n > r: e[-r:] *= np.linspace(1, 0, r)
    return e

def phase(f, n, vib=0, vrate=5.5, vdelay=0.15, slide=None):
    t = np.arange(n) / SR
    fr = np.full(n, f, dtype=float)
    if slide is not None:   # 由 slide 頻率滑進目標音（二胡、嗩吶的滑音）
        k = min(n, int(0.07*SR)); fr[:k] = np.linspace(slide, f, k)
    if vib:
        depth = np.clip((t - vdelay) / 0.25, 0, 1) * vib
        fr = fr * (1 + depth * np.sin(2*np.pi*vrate*t))
    return 2*np.pi*np.cumsum(fr)/SR

# ---------- 樂器 ----------
def guzheng(f, dur, vel=1.0):
    n = int((dur + 1.6) * SR); t = np.arange(n)/SR
    out = np.zeros(n)
    for h in range(1, 9):     # 撥弦：高次泛音衰減快、略不諧和
        fh = f * h * (1 + 0.0008*h*h)
        out += np.sin(2*np.pi*fh*t + rng.random()) * np.exp(-t*(2.2 + 1.6*h)) / h**1.1
    bend = 1 + 0.004*np.exp(-t*18)        # 撥下去那一下的音高微抖
    out *= np.exp(-t*1.4)
    pl = np.exp(-t*120) * rng.standard_normal(n) * 0.07   # 指甲撥弦的噪音
    return (out + pl) * vel * 0.5

def dizi(f, dur, vel=1.0):
    n = int((dur + 0.25) * SR)
    p = phase(f, n, vib=0.009, vrate=5.6)
    tone = np.sin(p) + 0.32*np.sin(2*p) + 0.12*np.sin(3*p) + 0.05*np.sin(4*p)
    breath = rng.standard_normal(n); breath = np.convolve(breath, np.ones(10)/10, 'same') * 0.025   # 笛膜氣聲
    e = env_adsr(n, 0.035, 0.12, 0.8, 0.22)
    return (tone + breath) * e * vel * 0.32

def erhu(f, dur, vel=1.0, slide=True):
    n = int((dur + 0.2) * SR)
    p = phase(f, n, vib=0.012, vrate=6.2, vdelay=0.1, slide=f*0.94 if slide else None)
    tone = sum(np.sin(h*p) * (0.9**h) / h**0.6 * (1.3 if h in (2, 3) else 1) for h in range(1, 12))   # 弓弦：泛音豐富
    bow = 1 + 0.06*np.sin(2*np.pi*9*np.arange(n)/SR) * rng.random()
    e = env_adsr(n, 0.06, 0.1, 0.85, 0.15)
    return tone * bow * e * vel * 0.16

def suona(f, dur, vel=1.0):
    n = int((dur + 0.15) * SR)
    p = phase(f, n, vib=0.014, vrate=6.5, vdelay=0.08, slide=f*0.97)
    tone = sum(np.sin(h*p) * (0.82**h) for h in range(1, 16))   # 嗩吶：亮、鼻音重
    tone = np.tanh(tone * 1.6)
    e = env_adsr(n, 0.025, 0.08, 0.9, 0.1)
    return tone * e * vel * 0.17

def square(f, dur, vel=1.0, duty=0.5):   # 像素遊戲的方波低音
    n = int((dur + 0.02) * SR); t = np.arange(n)/SR
    w = np.where((t*f) % 1 < duty, 1.0, -1.0)
    w = np.convolve(w, np.ones(3)/3, 'same')
    return w * env_adsr(n, 0.004, 0.05, 0.7, 0.03) * vel * 0.10

def pluck_arp(f, dur, vel=1.0):   # 琵琶輪指：快速連撥同一音
    n = int((dur + 0.3) * SR); out = np.zeros(n); step = int(0.055*SR)
    for k in range(0, int(dur*SR), step):
        g = guzheng(f*1.0, 0.1, vel*(0.55 + 0.15*rng.random()))[:n-k]
        out[k:k+len(g)] += g * np.exp(-np.arange(len(g))/SR*9)
    return out * 0.6

def kick(vel=1.0):
    n = int(0.35*SR); t = np.arange(n)/SR
    f = 50 + 110*np.exp(-t*28)
    return np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t*9) * vel * 0.9

def taiko(vel=1.0):     # 大鼓
    n = int(0.9*SR); t = np.arange(n)/SR
    f = 62 + 50*np.exp(-t*12)
    body = np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t*4.5)
    skin = rng.standard_normal(n) * np.exp(-t*40) * 0.35
    return (body + skin) * vel * 0.95

def snare(vel=1.0):
    n = int(0.25*SR); t = np.arange(n)/SR
    nz = rng.standard_normal(n); nz = nz - np.convolve(nz, np.ones(4)/4, 'same')
    return (nz*np.exp(-t*26)*0.4 + np.sin(2*np.pi*190*t)*np.exp(-t*30)*0.6) * vel * 0.5

def hat(vel=1.0, open_=False):
    n = int((0.25 if open_ else 0.06)*SR); t = np.arange(n)/SR
    nz = rng.standard_normal(n); nz = np.diff(np.concatenate([[0], nz]))
    return nz * np.exp(-t*(14 if open_ else 70)) * vel * 0.065

def woodblock(vel=1.0):
    n = int(0.12*SR); t = np.arange(n)/SR
    return (np.sin(2*np.pi*1150*t) + 0.5*np.sin(2*np.pi*1780*t)) * np.exp(-t*55) * vel * 0.22

def gong(vel=1.0):
    n = int(3.5*SR); t = np.arange(n)/SR
    fs = [92, 141, 187, 233, 311, 377, 452]
    out = sum(np.sin(2*np.pi*f*t*(1 + 0.012*np.exp(-t*2)) + i) * np.exp(-t*(0.9 + 0.3*i)) for i, f in enumerate(fs))
    return out * (1 - np.exp(-t*60)) * vel * 0.12

def bell(f, vel=1.0):
    n = int(2.5*SR); t = np.arange(n)/SR
    return sum(np.sin(2*np.pi*f*r*t) * np.exp(-t*d) * a for r, d, a in [(1,1.2,1),(2.76,2.2,.5),(5.4,3.5,.3),(8.93,5,.15)]) * vel * 0.18

# ---------- 編曲工具 ----------
class Track:
    def __init__(s, beats, bpm):
        s.bpm = bpm; s.spb = 60/bpm
        s.L = np.zeros(int((beats*s.spb + 4)*SR)); s.R = np.zeros_like(s.L); s.beats = beats
    def add(s, sig, beat, pan=0.0, gain=1.0):
        i = int(beat*s.spb*SR); j = min(len(s.L), i+len(sig)); sig = sig[:j-i]*gain
        s.L[i:j] += sig*np.cos((pan+1)*np.pi/4); s.R[i:j] += sig*np.sin((pan+1)*np.pi/4)
    def seq(s, inst, notes, start=0, pan=0.0, gain=1.0, **kw):   # notes: [(拍, 長度, 音名或 None)]
        for b, d, m in notes:
            if m is None: continue
            s.add(inst(hz(N[m]), d*s.spb, **kw), start+b, pan, gain)

def reverb(x, wet=0.22):
    out = x.copy()
    for dly, g in [(0.029,.5),(0.037,.45),(0.043,.42),(0.051,.38),(0.067,.32),(0.083,.28)]:
        k = int(dly*SR); y = np.zeros_like(x); y[k:] = x[:-k]
        fb = y.copy()
        for rep in range(1, 7):
            kk = k*rep
            if kk >= len(x): break
            z = np.zeros_like(x); z[kk:] = x[:-kk]; fb += z * g**rep
        out += fb * wet / 6
    return out

def eighths(bar, seq, oct_shift=0):   # 用八分音符字串寫旋律：'E5 E5 D5 - G5 . ...'（- 延長、. 休止）
    toks = seq.split(); res = []; cur = None
    for i, tk in enumerate(toks):
        if tk == '-' and cur: cur[1] += 0.5; continue
        if cur: res.append(tuple(cur))
        cur = None if tk == '.' else [bar*4 + i*0.5, 0.5, tk]
    if cur: res.append(tuple(cur))
    if oct_shift:
        res = [(b, d, m[:-1] + str(int(m[-1]) + oct_shift)) for b, d, m in res]
    return res

def finish(tr, name, loop_beats, drive=0.62):
    from scipy.signal import butter, sosfilt
    sos = butter(2, 9000, 'low', fs=SR, output='sos')
    L, R = reverb(sosfilt(sos, tr.L)), reverb(sosfilt(sos, tr.R))
    # 循環：把超出循環長度的尾巴（殘響）疊回開頭，接起來不會斷
    n = int(loop_beats*tr.spb*SR)
    for ch in (L, R):
        tail = ch[n:]; ch[:len(tail)] += tail
    L, R = L[:n], R[:n]
    st = np.stack([L, R], 1)
    st = np.tanh(st / (np.abs(st).max()*drive)) * 0.89     # 柔和壓縮＋限幅
    pcm = (st*32767).astype(np.int16)
    wav = os.path.join(OUT, name + '.wav')
    import wave
    with wave.open(wav, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    mp3 = os.path.join(OUT, name + '.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-b:a', '192k', mp3], check=True)
    os.remove(wav)
    print(name, f'{n/SR:.1f} 秒', os.path.getsize(mp3)//1024, 'KB')

# ===================== 一、大廳：花果山（D 大調五聲，90 BPM，16 小節） =====================
def lobby():
    tr = Track(64, 90)
    chords = ['D','D','Bm','A','G','D','Em','D'] * 2
    tones = {'D':['D3','A3','D4','F#4','A4'],'Bm':['B2','F#3','B3','D4','F#4'],'A':['A2','E3','A3','E4','A4'],
             'G':['G2','D3','G3','B3','D4'],'Em':['E3','B3','E4','G4','B4']}
    root = {'D':'D2','Bm':'B1','A':'A1','G':'G1','Em':'E2'}
    for bar, c in enumerate(chords):
        t = tones[c]
        pat = [0,1,2,3,4,3,2,1]                       # 古箏上行下行琶音
        for i, k in enumerate(pat):
            tr.add(guzheng(hz(N[t[k]]), 0.5*tr.spb, 0.55 if i else 0.75), bar*4 + i*0.5, pan=-0.35)
        if bar >= 2:                                    # 像素方波低音
            tr.seq(square, [(0, 1.5, root[c]), (2, 1, root[c]), (3, 1, root[c][:-1] + str(int(root[c][-1]) + 1))], bar*4, gain=0.9, duty=0.25)
        if bar >= 4:                                    # 木魚、沙鈴
            for b in (1, 3): tr.add(woodblock(0.8), bar*4 + b + 0.5, pan=0.4)
            for e in range(8): tr.add(hat(0.35 + 0.2*(e % 2 == 0)), bar*4 + e*0.5, pan=0.25)
            tr.add(kick(0.45), bar*4)
    theme = [
        'A4 - B4 A4 F#4 - E4 -', 'D4 - - E4 F#4 - - -', 'A4 - D5 - B4 A4 F#4 -', 'E4 - - - - - . .',
        'F#4 A4 B4 - D5 - E5 -', 'D5 - B4 - A4 - - -', 'B4 A4 F#4 - E4 - F#4 -', 'D4 - - - - - . .']
    for i, m in enumerate(theme):                       # 前八小節：笛子主旋律
        if i >= 2: tr.seq(dizi, eighths(i, m), pan=0.15)
    for i, m in enumerate(theme):                       # 後八小節：笛子高八度＋二胡低音對位
        bar = 8 + i
        tr.seq(dizi, eighths(bar, m, 1 if i < 4 else 0), pan=0.15, gain=0.85)
        tr.seq(erhu, eighths(bar, m, -1), pan=-0.2, gain=0.55)
    tr.add(bell(hz(N['D5']), 0.7), 0, pan=0.3); tr.add(bell(hz(N['A5']), 0.5), 32, pan=-0.3)
    finish(tr, 'xiyou-lobby', 64)

# ===================== 二、戰鬥（A 小調五聲，150 BPM，24 小節） =====================
def battle():
    tr = Track(96, 150)
    chords = (['Am','G','F','G'] * 6)
    root = {'Am':'A1','G':'G1','F':'F1'}
    tones = {'Am':['A3','C4','E4'],'G':['G3','B3','D4'],'F':['F3','A3','C4']}
    for bar, c in enumerate(chords):
        r = root[c]; r2 = r[:-1] + str(int(r[-1]) + 1)
        tr.seq(square, [(e*0.5, 0.5, r if e % 2 == 0 else r2) for e in range(8)], bar*4, gain=1.1, duty=0.5)   # 八分音符脈動低音
        if bar >= 1:
            for b in (0, 1.5, 2.5): tr.add(kick(0.9), bar*4 + b)
            for b in (1, 3): tr.add(snare(0.9), bar*4 + b, pan=0.05)
            for e in range(8): tr.add(hat(0.5 if e % 2 else 0.8, open_=(e == 7)), bar*4 + e*0.5, pan=0.3)
        if bar % 4 == 0: tr.add(taiko(1.0), bar*4, pan=-0.15)
        if bar % 4 == 3: [tr.add(taiko(0.6 + 0.1*k), bar*4 + 3 + k*0.25, pan=-0.15) for k in range(4)]   # 每四小節大鼓過門
        if 4 <= bar < 8 or 16 <= bar < 24:              # 琵琶輪指鋪底
            for k, nt in enumerate(tones[c]): tr.add(pluck_arp(hz(N[nt])*2, 3.8*tr.spb, 0.5), bar*4 + k*0.02, pan=-0.45, gain=0.55)
    tr.add(gong(1.0), 0, pan=0); tr.add(gong(0.8), 64)
    A = ['E5 E5 D5 E5 G5 - E5 D5', 'D5 - C5 D5 E5 - D5 C5', 'C5 - A4 C5 D5 - C5 A4', 'G4 - - A4 C5 - D5 -',
         'E5 E5 D5 E5 G5 - A5 G5', 'E5 - D5 E5 G5 - E5 D5', 'C5 D5 E5 - D5 C5 A4 G4', 'A4 - - - - - . .']
    B = ['A5 - G5 E5 D5 - E5 G5', 'A5 - G5 E5 G5 - - -', 'E5 - D5 C5 D5 - E5 G5', 'E5 - - - D5 - - -',
         'C5 D5 E5 G5 A5 - G5 E5', 'G5 A5 G5 E5 D5 - C5 D5', 'E5 - D5 C5 A4 - C5 D5', 'A4 - - - A4 - . .']
    for i, m in enumerate(A): tr.seq(erhu, eighths(i, m), pan=0.1)                        # 1～8：二胡
    for i, m in enumerate(B): tr.seq(suona, eighths(8 + i, m, -1), pan=0.15)              # 9～16：嗩吶接手
    for i, m in enumerate(A):                                                             # 17～24：二胡＋嗩吶齊奏收尾
        tr.seq(erhu, eighths(16 + i, m), pan=-0.1, gain=0.85)
        tr.seq(suona, eighths(16 + i, m, -1), pan=0.2, gain=0.6)
    finish(tr, 'xiyou-battle', 96, drive=0.38)

which = sys.argv[1:] or ['lobby', 'battle']
if 'lobby' in which: lobby()
if 'battle' in which: battle()
