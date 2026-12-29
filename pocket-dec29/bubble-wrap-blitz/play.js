sky('#148caa','#c0fdfb');view(0,4,15)
const pack=group(scene),all=[],pets=[]
disc(scene,0x13588c,0,-2.9,0,3,.42);disc(scene,aqua,0,-2.64,0,2.85,.16)
for(let i=0;i<35;i++)ball(scene,0x66dbef,(R()-.5)*10,(R()-.5)*17,-4,.04+R()*.18)
let turn=0,stage=0,show=0,total=0,combo=0,lastPop=-2
function spawn(){
pack.clear();all.length=0;turn=0;pack.rotation.y=0;pack.visible=true
round(pack,stage?0x712952:0x2b457d,0,0,0,3.52,4.55,3.52,.22)
round(pack,gold,0,2.28,0,.46,.07,3.4)
round(pack,gold,0,2.28,0,3.4,.08,.46)
for(let k=0;k<4;k++){
let f=group(pack);f.rotation.y=k*pi/2
for(let i=-1;i<=1;i++)for(let j=-1.5;j<=1.5;j++){
let c=[pink,aqua,lilac,gold][(k+stage)%4],a=group(f,i*1.09,j*1.08,1.77)
ball(a,c,0,0,0,.514,.514,.39);ball(a,white,-.16,.21,.33,.118,.076,.032)
a.userData.side=k;all.push(a)}}
hud()}
function hud(){stat('Box '+(stage+1)+' / 2   •   '+(48-all.length)+' / 48',total/96)}
spawn()
controls(['↶ Left','Right ↷'],j=>{if(!show)turn+=j?-1:1})
hint('Swipe the bubbles • Turn for more')
down=move=e=>{
if(show||Math.abs(pack.rotation.y-turn*pi/2)>.15)return
let a=pick(e,all.filter(m=>(m.userData.side+turn)%4===0))
if(!a)return
all.splice(all.indexOf(a),1);a.scale.z=.075;total++;hud()
combo=time-lastPop<.46?combo+1:1;lastPop=time
tone(390+combo*36,80,.12,.38);tone(1250,1800,.061,.09);shake=.026
burst(a.getWorldPosition(V()),white,7,2)
if(combo%4===0)note('POP × '+combo)
if(!all.some(m=>(m.userData.side+turn)%4===0)&&all.length)note('Turn the box!')
if(!all.length){
show=2.4;pack.visible=false;hit(8)
let a=puppy(scene,stage?pink:0xe69346);pets.push(a);a.position.y=-2.48;a.scale.setScalar(2)
burst(V(),gold,85,6);note(stage?'Berry unlocked!':'Cookie unlocked!')}}
tick=dt=>{
pack.rotation.y=mix(pack.rotation.y,turn*pi/2,Math.min(1,dt*11))
if(show){let a=pets[stage];a.rotation.y=Math.sin(time*5)*.4;a.position.y=-2.48+.37*Math.abs(Math.sin(time*5))
if((show-=dt)<=0){show=0;if(stage)end('Besties!','Cookie + Berry • 96 bubbles popped');else{stage++;a.visible=false;spawn()}}}}
