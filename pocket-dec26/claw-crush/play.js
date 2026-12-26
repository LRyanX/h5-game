sky('#7545bf','#ffe2f6')
let cabinet=group(scene),claw=group(scene,0,3.8,0),arms=[],toys=[],mode=0,phase=0,caught=null,won=0,miss=0,origin
const colors=[pink,aqua,lilac,0xff904c,0x70aeff,gold],names=['Berry','Mint','Moon','Peaches','Blue','Goldie']
round(cabinet,0x723878,0,-.53,0,5.47,1.12,4.76)
round(cabinet,pink,0,-.18,0,5.55,.45,4.8)
round(cabinet,lilac,0,.02,0,5.14,.16,4.48)
round(cabinet,0xc86df2,0,2.2,-2.34,5.48,4.9,.25)
for(let x=-2;x<=2;x+=.5)round(cabinet,x%1?pink:0xe896ff,x,2.25,-2.17,.4,4.6,.09)
for(let k of [-1,1]){
for(let z of [-2.24,2.24]){disc(cabinet,white,2.56*k,2.3,z,.09,4.6);ball(cabinet,gold,k*2.56,4.6,z,.15)}
round(cabinet,pink,k*2.55,4.57,0,.27,.23,4.71)}
for(let j=0;j<13;j++){ball(cabinet,cream,(j-6)*.39,4.21,-2,.105);ball(cabinet,j%2?gold:white,(j-6)*.39,-.18,2.41,.085)}
for(let j=0;j<60;j++)ball(cabinet,[cream,0xff99c3,0xf4cdfe][j%3],(j%10-4.5)*.5,.1,(Math.floor(j/10)-2.5)*.71,.34,.22,.4)
function plush(i){
let m=group(cabinet,(i%3-1)*1.53,.22,i<3?-1:1)
let c=colors[i];ball(m,c,0,.49,0,.49,.48,.47);ball(m,c,0,1,0,.68,.58,.61);ball(m,cream,0,.51,.28,.33,.34,.21)
for(let k of [-1,1]){ball(m,c,k*.43,1.41,0,.21,i%2?.46:.23,.18).rotation.z=-k*.25;ball(m,cream,k*.44,1.43,.093,.127,i%2?.31:.13,.103);ball(m,c,k*.36,.22,.26,.21);ball(m,c,k*.48,.56,.22,.18,.24,.16)}
face(m,1,.57,.9);m.userData.i=i;return m}
for(let i=0;i<5;i++)toys.push(plush(i))
disc(claw,gold,0,.08,0,.35,.36);disc(claw,ink,0,.32,0,.22,.17)
let wire=disc(scene,ink,0,4,0,.039,1)
for(let j=0;j<3;j++){let a=group(claw);a.rotation.y=j*2*pi/3;let m=group(a,.19,0,0);rod(m,cream,V(),V(.42,-.39,0),.071);rod(m,white,V(.42,-.39,0),V(.32,-.93,0),.071);rod(m,gold,V(.32,-.93,0),V(.04,-1.04,0),.064);arms.push(m)}
let aim=mesh(scene,new T.TorusGeometry(.61,.048,10,44),white,0,2.26,0);aim.rotation.x=pi/2
let rail=round(cabinet,aqua,0,4.65,0,5.17,.13,.15)
function ui(){stat('Plushies  '+won+' / 6   •   Misses '+miss,won/6);hint(won===5?'Catch the secret golden bunny!':'Drag to aim • Line up the ring');controls(['Front','Top','Side','DROP'],i=>{if(phase)return;if(i===3){phase=.001;tone(820,140,.56);caught=toys.find(m=>Math.hypot(m.position.x-claw.position.x,m.position.z-claw.position.z)<.59)}else mode=i},3)}
down=e=>{origin=[e.clientX,e.clientY,claw.position.x,claw.position.z]}
move=e=>{if(phase)return;let dx=(e.clientX-origin[0])*6/innerWidth,dy=(e.clientY-origin[1])*6/innerWidth;claw.position.x=clamp(origin[2]+(mode===2?dy:dx),-2.04,2.04);claw.position.z=clamp(origin[3]+(mode===2?-dx:dy),-1.65,1.65)}
ui()
tick=dt=>{
if(mode===0)view(2.1,7.8,15.4,2)
if(mode===1)view(0,19,.01,1)
if(mode===2)view(15.7,6.7,1,2)
let a=claw.position
if(phase){phase+=dt;let f=clamp(Math.min(phase/.64,(1.57-phase)/.65),0,1);a.y=3.82-f*1.87
if(caught&&phase>.84){caught.position.y=.22+(1-f)*1.87}
if(phase>1.58){if(caught){burst(caught.position,colors[caught.userData.i],26);note(names[caught.userData.i]+' collected!');toys.splice(toys.indexOf(caught),1);cabinet.remove(caught);hit(++won);if(won===5){let secret=plush(5);secret.position.z=-1;toys.push(secret)}if(won===6)end('Full collection!', 'Goldie is yours • '+miss+' misses')}else{miss++;tone(245,81,.32);note('Miss! Try the top view')}phase=0;ui()}}
arms.forEach(m=>m.rotation.z=phase>.67?-.21:.28)
rail.position.z=a.z;wire.position.set(a.x,(4.67+a.y)/2,a.z);wire.scale.y=4.67-a.y
aim.position.x=a.x;aim.position.z=a.z;aim.visible=!phase;aim.material=mats.get(toys.some(m=>Math.hypot(m.position.x-a.x,m.position.z-a.z)<.59)?aqua:white)
}
