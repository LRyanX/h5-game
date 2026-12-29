sky('#302060','#9677e9')
view(0,12,9)
const floor=group(scene),mag=group(floor),loot=[],belts=[]
floor.rotation.x=.17
round(floor,0x39245c,0,-.32,0,5.25,.55,8.85)
for(let x=-2;x<=2;x++)for(let z=-4;z<=4;z++)round(floor,(x+z)%2?0x79d9e4:0xb3f3ef,x,-.08,z,.995,.16,.99,.03)
for(let k of [-1,1]){
round(floor,white,k*2.55,.15,0,.15,.45,9)
for(let j=-3;j<=3;j+=3){
let t=group(floor,k*3.33,0,j)
box(t,0x52366e,0,.75,0,1.2,1.5,2.8)
for(let a=-2;a<=2;a++)round(t,a%2?white:pink,-k*.32,1.5,a*.54,1.4,.21,.54)
for(let a of [-1,1])ball(t,gold,-k*.61,.8,a*.72,.27)}}
let arc=mesh(mag,new T.TorusGeometry(.43,.166,14,32,pi),0xf32755);arc.rotation.x=-pi/2
for(let k of [-1,1]){round(mag,0xf32755,k*.43,0,.21,.33,.33,.52);round(mag,white,k*.43,0,.58,.34,.34,.26)}
mag.position.set(0,.38,3.5)
for(let z of [-1.5,1.5]){
let a=group(floor,0,.08,z);belts.push(a);round(a,ink,0,0,0,2.32,.14,.7)
for(let j=-2;j<=2;j++)box(a,0xff593b,j*.43,.08,0,.17,.06,.58).rotation.y=.35}
let level=1,loss=0,busy=false,start
function load(){
busy=false;mag.position.set(0,.38,3.6)
for(let z of [-3,0,3])for(let x of [-1.86,-.93,0,.93,1.86]){
let a=group(floor,x,.32,z);loot.push(a)
if(x===0&&z===3+0){a.position.z=2.68}
if(!x){round(a,pink,0,0,0,.59,.56,.59);box(a,cream,0,0,0,.12,.59,.61);box(a,cream,0,0,0,.61,.59,.12);for(let k of [-1,1])ball(a,gold,k*.12,.34,0,.14,.1,.1)}
else{disc(a,gold,0,0,0,.28,.115).rotation.x=.8;ball(a,cream,0,.08,.08,.11)}}
hud()}
function hud(){stat('Floor '+level+' / 3   •   '+(15-loot.length)+' / 15', (level*15-loot.length)/45)}
load();hint('Drag to grab • Lift over red belts')
down=move=e=>{if(busy)return;cast(e);let v=ray.ray.intersectPlane(new T.Plane(V(0,1,0),0).applyMatrix4(floor.matrixWorld),V());if(v){floor.worldToLocal(v);mag.position.set(clamp(v.x,-2,2),.38,clamp(v.z,-3.8,3.8))}}
tick=dt=>{
belts.forEach((a,j)=>a.position.x=Math.sin(time*level*.65+j*pi)*1.3)
if(busy)return
loot.forEach(a=>a.rotation.y+=dt*2)
if(!active){mag.position.y=.54+.07*Math.sin(time*5);return}
let v=mag.position
if(belts.some(a=>Math.abs(v.z-a.position.z)<.42&&Math.abs(v.x-a.position.x)<1.21)&&loot.length<15){
let a=floor.children.find(m=>!m.visible&&m.userData.taken)
if(a){a.visible=true;loot.push(a);loss++;hud();tone(320,50,.4);note('Belt stole one!');active=false}return}
for(let a of [...loot])if(a.position.distanceTo(v)<.75){a.visible=false;a.userData.taken=true;loot.splice(loot.indexOf(a),1);burst(a.getWorldPosition(V()),gold,10);hit(15-loot.length);hud()}
if(!loot.length){busy=true;active=false;note('Floor cleared!');setTimeout(()=>{for(let m of [...floor.children])if(m.userData.taken)floor.remove(m);if(level===3)end('Shopping spree!','45 treasures • '+loss+' stolen back by belts');else{level++;load()}},900)}}
