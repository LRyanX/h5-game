sky('#ff9463','#fff3b1');view(0,8,14,1.5)
const pan=group(scene),cake=group(scene),tray=group(scene,-1.69,0,-3.4)
box(scene,wood,0,-.56,0,18,.7,19)
for(let i=-5;i<=5;i++)box(scene,i%2?0xd98049:0xe9955d,i*1.6,-.2,0,1.58,.15,18)
for(let i=-5;i<=5;i++)for(let j=0;j<6;j++)round(scene,(i+j)%2?cream:0x5dbfb1,i,j,-6,1,1,.22)
round(scene,0x29415a,0,0,1,6,.36,5)
for(let k of [-1,0,1]){disc(scene,ink,k*1.75,.2,1,.86,.1);disc(scene,0xff4824,k*1.75,.26,1,.69,.05)}
disc(tray,cream,0,0,0,1.38,.25)
for(let i=0;i<9;i++)ball(tray,0x452271,Math.cos(i*.7)*1.05,.22,Math.sin(i*.7)*1.05,.15)
disc(scene,0xff5354,1.65,.65,-3.4,.58,1.51);disc(scene,white,1.65,1.43,-3.4,.62,.16);disc(scene,gold,1.65,1.64,-3.4,.24,.3)
pan.position.set(0,.54,1)
disc(pan,ink,0,0,0,1.27,.22);mesh(pan,new T.TorusGeometry(1.21,.093,12,64),0x768499,0,.14,0).rotation.x=pi/2
round(pan,0x273349,0,0,2.29,.39,.32,2.45);round(pan,0xff5454,0,0,2.67,.44,.36,1.69)
disc(cake,0xffcc72,0,0,0,.94,.25)
for(let k of [-1,1]){disc(cake,0xc86b24,0,.126*k,0,.85,.015);for(let i=0;i<12;i++)ball(cake,0xe69438,Math.cos(i*5)*.68,.14*k,Math.sin(i*5)*.68,.088,.017,.08)}
const bar=group(scene,0,4.96,-1)
round(bar,ink,0,0,0,4.8,.39,.18)
let zone=round(bar,0x4feb8a,0,0,.1,1,.31,.1),needle=box(bar,white,0,0,.21,.105,.6,.1)
let n=0,air=0,from,target,heat=0,miss=0,startY,pause=0
function reset(){pan.position.x=0;cake.position.set(0,.82,1);cake.rotation.x=0;target=[1.55,-1.55,1.78,-1.68,1.6][n];zone.position.x=[0,.67,-.78,.82,-.4][n];zone.scale.x=1.5-.13*n;hint('Swipe up on green • Slide '+(target>0?'right →':'left ←')+' to catch');stat('Orders '+n+' / 5   •   Misses '+miss,n/5)}
reset()
down=e=>{startY=e.clientY;move(e)}
move=e=>{if(pause)return
if(air){pan.position.x=clamp(plane(e,.55).x,-1.88,1.88);return}
if(startY-e.clientY>innerHeight*.045){startY=Infinity
if(Math.abs(needle.position.x-zone.position.x)>zone.scale.x*.5){miss++;note('Wait for green!');tone(280,60);reset();startY=-Infinity;return}
air=.001;from=pan.position.x;tone(140,850,.38);note(target>0?'Catch right!':'Catch left!')}}
tick=dt=>{
if(pause){if((pause-=dt)<=0){pause=0;if(n===5)return end('Breakfast served!',miss+' misses • Five hot pancakes');reset()}return}
if(!air){heat+=dt*(1.9+n*.27);needle.position.x=2.21*Math.sin(heat);return}
air+=dt/(1.22-n*.07);let u=Math.min(air,1)
cake.position.set(mix(from,target,u),.82+16*u*(1-u),1-1.5*Math.sin(pi*u));cake.rotation.x=u*pi
if(u>=1){air=0;pause=.76
if(Math.abs(target-pan.position.x)<.78){hit(n);burst(cake.position,gold);let a=cake.clone();tray.add(a);a.position.set(0,.3+n*.265,0);n++;note('Perfect flip!');stat('Orders '+n+' / 5',n/5)}
else{miss++;note('Missed the pan!');tone(180,39,.45);cake.position.y=.37}}}
