"""Compact, human-readable measurements and planted sole plots from decoded originals."""
import csv
from PIL import Image, ImageDraw
from evidence import E, validation, label, BG, GREEN, GOLD, WHITE, DIM

poses=validation['poses']
steps={(row['chain'],row['frame']):row for row in validation['contactIntervals']}


def table():
    fields=['frame','next','leg','stance','cells','toeX','oldCX','newCX','centroidZ',
            'anchorStep','oldCXStep','newCXStep','oldBend','bend','oldBendStep','bendStep',
            'oldDistal','distal','oldDistalStep','distalStep','ratio1','ratio2','ratio3']
    with (E/'poses.csv').open('w',newline='') as out:
        writer=csv.writer(out,lineterminator='\n')
        writer.writerow(fields)
        for f,p in enumerate(poses):
            for name,a in p['chains'].items():
                s=steps.get((name,f),{})
                values=[f,(f+1)%24,name,int(a['contact']),a['foot']['groundCells'],a['toe'][0],
                        a['oldFoot']['centroidX'],a['foot']['centroidX'],a['foot']['centroidZ'],
                        s.get('anchor'),s.get('oldFoot'),s.get('foot')]
                for j in [0,1]:
                    values.extend([a['oldTurns'][j],a['turns'][j],a['next']['oldTurns'][j],a['next']['turns'][j]])
                writer.writerow([round(x,6) if isinstance(x,float) else x for x in values+a['ratios']])


def graph():
    page=Image.new('RGB',(1490,858),BG)
    d=ImageDraw.Draw(page)
    label(page,32,20,'前脚の動きと肩からの断面',30)
    for x,k,color in [(1010,'IK1　旧候補',GOLD),(1230,'IK2　修正候補',GREEN)]:
        label(page,x,26,k,20,color)
    for j,name in enumerate(['nearF','farF']):
        x0=85+j*728
        label(page,x0,88,['手前の前脚','奥側の前脚'][j]+'　／　次の姿勢までの肘の角度変化（°）',20)
        for tick in range(0,31,10):
            y=387-tick*8
            d.line((x0,y,x0+621,y),fill='#36495b')
            label(page,x0-37,y-12,str(tick),17,DIM)
        for i in range(24):
            x=x0+i*26
            if i%2==0 or i in (17,23):
                label(page,x,398,f'{i:02d}',15,WHITE if i in (17,23) else DIM)
            for k,ink,offset in [('oldTurns',GOLD,1),('turns',GREEN,11)]:
                a=poses[i]['chains'][name]
                value=abs(a['next'][k][0])
                d.rectangle((x+offset,387-value*8,x+offset+8,387),fill=ink)
        label(page,x0,470,'姿勢18　／　肩から肘へたどった外側面の位置（局所 Z）',20)
        for tick in [27,33,39,45]:
            y=767-(tick-27)*12
            d.line((x0,y,x0+621,y),fill='#36495b')
            label(page,x0-37,y-12,str(tick),17,DIM)
        for k,ink in [('oldOuterZ',GOLD),('outerZ',GREEN)]:
            profile=poses[18]['chains'][name][k]
            xy=[(x0+69*i,767-(z-27)*12) for i,z in enumerate(profile)]
            d.line(xy,fill=ink,width=4)
            for x,y in xy:
                d.ellipse((x-5,y-5,x+5,y+5),fill=ink)
        for i in range(10):
            label(page,x0+69*i-9,776,str(10+i*5),16,DIM)
        label(page,x0+214,808,'肩からの距離（原画座標）',17,DIM)
    page.save(E/'measurements.png')


def soles():
    page=Image.new('RGB',(1490,1020),BG)
    d=ImageDraw.Draw(page)
    label(page,28,16,'接地セルの連続性　／　進行量を差し引いた足裏',29)
    label(page,28,68,'各列は同じ足先座標に合わせて表示。白線は足先、丸は接地重心。下の数値は前の姿勢からの重心移動量。',19,DIM)
    for j,(name,desc,first) in enumerate([('nearF','手前前脚',12),('farF','奥側前脚',8),('nearH','手前後脚',2),('farH','奥側後脚',23)]):
        y0=114+j*221
        label(page,27,y0,desc,19)
        for i in range(7):
            f=(first+i)%24
            x=240+i*186
            a=poses[f]['chains'][name]
            assert a['contact']
            label(page,x-10,y0,f'{f:02d}',17)
            for k,ink,r in [('oldFoot',GOLD,0),('foot',GREEN,1)]:
                y=y0+59+84*r
                if i==0:
                    label(page,28,y-17,f'IK{r+1}',19,ink)
                traces=a[k]['traces']
                cx=(traces[0][0]+traces[-1][0])/2
                toe=a['toe'][0]
                for z,n,l,h in traces:
                    for m in range(n):
                        u=x+(l+3*m-toe)*3
                        v=y+(z-cx)*9
                        d.rectangle((u-3,v-3,u+3,v+3),fill=ink)
                d.line((x,y-25,x,y+25),fill=WHITE,width=2)
                center=x+(a[k]['centroidX']-toe)*3
                d.ellipse((center-5,y-5,center+5,y+5),outline=WHITE,fill='#122634',width=2)
                if i>0:
                    residual=steps[name,(f-1)%24][k]
                    label(page,x-24,y+25,f'{residual:+.2f}',16,ink)
        d.line((26,y0+215,1460,y0+215),fill='#36495b')
    page.save(E/'sole-traces.png')


if __name__=='__main__':
    table()
    graph()
    soles()
