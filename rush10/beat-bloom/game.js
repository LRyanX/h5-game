//["Beat Bloom","#4917a3","#55fff6","Tap the glowing lane at the bar"]
look(10,13,-2)
bpm=120+12*tier
const interval=60/bpm
const cols=[0xff3890,0x16e0ff,0xffcf26,0x93ff58],seq=[1,2,0,3,2,1,3,0,1,1,2,3,0,2,1,0,3,2,1,3,0,1,2,3],notes=[262,330,392,523]
if(tier)seq.push(...seq.splice(0,5*tier))
let ix=0,hits=0,keys=[],tiles=[]
for(let i=0;i<4;i++){
 let x=(i-1.5)*1.45;obj(box,ink,x,-.24,-5,1.42,.4,21)
 keys.push(obj(box,cols[i],x,0,4.2,1.36,.3,1.5))
}
obj(box,white,0,.2,3.3,5.9,.09,.11)
seq.forEach((n,i)=>{let m=obj(box,cols[n],(n-1.5)*1.45,.2,3.3-i*3.5,1.24,.37,1.28);tiles.push(m)})
function advance(){tiles[ix++].visible=false;if(ix===24)finish(hits>=16,hits+'/24 notes')}
down=(x,y)=>{
 let n=clamp(Math.floor(plane(x,screen(keys[0])[1]).x/1.45+2),0,3)
 keys[n].scale.y=.06
 let e=Math.abs(t-ix*interval)
 if(seq[ix]===n&&e<.235){hits++;hit(tiles[ix].position,e<.09?10:5,e<.09?'PERFECT':'GOOD',cols[n],notes[n]*2);advance()}
 else miss(e>.235?'Too early':'Wrong lane')
}
tick=dt=>{
 for(let i=ix;i<24;i++){let m=tiles[i];m.position.z=3.3+(t-i*interval)*3.5/interval;m.visible=m.position.z>-15}
 keys.forEach(m=>m.scale.y=Math.min(.3,m.scale.y+dt*3))
 hud(ix/24,hits+' hits  •  '+bpm+' BPM')
 if(t>ix*interval+.235){miss('Late');advance()}
}
