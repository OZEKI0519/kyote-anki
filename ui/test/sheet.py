# 複数の画面を1枚に並べる： sheet.py 出力 画像...
import sys
from PIL import Image, ImageDraw
out, *fs = sys.argv[1:]
ims=[Image.open(f).convert('RGB') for f in fs]; h=max(i.height for i in ims); w=sum(i.width for i in ims)+16*(len(ims)-1)
c=Image.new('RGB',(w,h),(90,90,90)); x=0
for i in ims: c.paste(i,(x,0)); x+=i.width+16
c.save(out)
