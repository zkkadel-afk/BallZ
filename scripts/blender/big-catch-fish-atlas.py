import json,os
from PIL import Image
F=json.load(open('allfish.json'));CW,CH,COLS=300,188,10;PAD=4
rows=(len(F)+COLS-1)//COLS;atlas=Image.new('RGBA',(CW*COLS,CH*rows),(0,0,0,0));M={}
for i,f in enumerate(F):
    im=Image.open('render/'+f['id']+'.png').convert('RGBA');im=im.crop(im.getbbox())
    s=min((CW-2*PAD)/im.width,(CH-2*PAD)/im.height);im=im.resize((max(1,round(im.width*s)),max(1,round(im.height*s))),Image.LANCZOS)
    x=(i%COLS)*CW+(CW-im.width)//2;y=(i//COLS)*CH+(CH-im.height)//2;atlas.paste(im,(x,y),im);M[f['id']]=[x,y,im.width,im.height]
atlas.save('fish-atlas.webp','WEBP',quality=86,method=6);json.dump(M,open('map.json','w'))
print(os.path.getsize('fish-atlas.webp'),atlas.size)
print(','.join("'%s':[%s]"%(k,','.join(map(str,v))) for k,v in M.items()))
