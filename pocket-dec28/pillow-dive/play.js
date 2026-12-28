sky('#6559ac','#ffb2a5')
const heights=[0,.82,.12,1.26,.76,1.85,.55,1.27,.23],pads=[],plan=[0,2.98,6.45,9.21,12.99,16.21,20.1,22.98,26.41],depth=[0,-.45,.14,-.35,.12,-.31,.25,-.43,0]
let dog=puppy(scene);dog.scale.setScalar(.52);dog.rotation.y=1.15
for(let j=0;j<9;j++){
let x=plan[j],h=heights[j],z=depth[j],c=[pink,aqua,lilac,gold][j%4],m=group(scene,x,h,z);pads.push(m)
round(m,wood,0,-1.35,0,1.85,1.77,1.93);round(m,cream,0,-.45,0,2.03,.28,2.02);round(m,c,0,-.19,0,1.99,.42,1.96,.21)
for(let i=-2;i<=2;i++)ball(m,white,i*.34,-.21,.978,.044)
let wall=group(scene,x,0,-3.3);box(wall,0x71558c,0,1,-.21,4.1,13,.33)
round(wall,cream,0,2.41,0,2.51,3.48,.2);box(wall,0x413887,0,2.41,.13,2.3,3.27,.12);ball(wall,gold,.51,3.29,.22,.37,.37,.08)
for(let k of [-1,1]){ball(wall,0xcd70ac,k*1.16,2.39,.27,.34,1.87,.25);box(wall,cream,0,2.46,.22,2.36,.062,.08)}
for(let k=-2;k<=2;k++)ball(wall,cream,k*.51,4.64+.076*k*k,.12,.09)
if(j===8)for(let k=0;k<8;k++){let p=puppy(m,[pink,cream,lilac,aqua][k%4]);p.position.set(Math.sin(k*2.4)*.73,.02,Math.cos(k*2.4)*.74);p.scale.setScalar(.47)}}
box(scene,0x775591,13,-2.27,0,44,.2,11)
let stage=0,charge=0,hold=false,flying=false,progress=0,range=0,falls=0,land=0
const meter=group(scene);round(meter,ink,0,0,0,3.26,.27,.14)
let green=box(meter,0x47faaf,0,0,.09,1,.2,.06),needle=box(meter,white,0,0,.18,.076,.43,.1)
function reset(){charge=0;hold=flying=false;progress=0;dog.rotation.z=0;dog.position.set(plan[stage],heights[stage],depth[stage]);let aim=(plan[stage+1]-plan[stage]-1.8)/3;green.position.x=-1.52+3.04*aim;green.scale.x=1.32;stat('Bounce '+(stage+1)+' / 8  •  Falls '+falls,stage/8);hint('Hold the mattress • Release in green')}
reset()
down=()=>{if(!flying&&!land){hold=true;tone(280,480)}}
up=()=>{if(!hold)return;hold=false;range=1.8+3*charge;flying=true;tone(160,1010,.4,.28);burst(dog.position,aqua,11)}
cv.addEventListener('pointercancel',()=>hold=false)
tick=dt=>{
let x=plan[stage],h=heights[stage],z=depth[stage],next=stage+1
if(land){land-=dt;if(land<=0){land=0;reset()}return}
if(hold)charge=Math.min(1,charge+dt*.76)
let f=charge*.54;pads[stage].scale.y=1-f;pads[stage].position.y=h-f*.46
if(!flying){dog.position.y=h-f*.46+.019*Math.sin(time*7);dog.scale.y=.52-f*.32}
else{charge=0;progress+=dt*1.08;let t=progress;dog.scale.y=.52;dog.position.set(x+t*range,mix(h,heights[next],t)+8.2*t*(1-t),mix(z,depth[next],t));dog.rotation.z=-Math.min(1,t)*2*pi
if(t>=1){let err=x+range-plan[next]
if(Math.abs(err)<.67){hit(stage);burst(dog.position,gold,18);if(next===8){meter.visible=false;dog.position.y=heights[next]+.64;return end('Pillow paradise!', 'Eight jumps • '+falls+' falls')}
note(Math.abs(err)<.19?'Perfect landing!':'Boing!');stage++;reset()}
else if(t>1.28){note(err<0?'Too short • Hold longer':'Too far • Release sooner');tone(340,77,.4);falls++;land=.55}}}
meter.visible=!flying;meter.position.set(x+1.44,h+2.47,.23);needle.position.x=-1.52+charge*3.04
let cx=mix(cam.position.x,dog.position.x+1.31,dt*6),cy=mix(cam.position.y,3.94+Math.max(0,dog.position.y*.66),dt*5)
cam.position.set(cx,cy,14.3);cam.lookAt(cx,cy-2.82,0)}
view(1.31,3.94,14.3,1.12)
