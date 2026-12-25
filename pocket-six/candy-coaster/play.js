sky('#50c5ff','#fff3ef');scene.fog=new T.FogExp2(0xffcce6,.027)
const path=t=>V(3*Math.sin(t*.075),2.45*Math.cos(t*.125)+1.25*Math.sin(t*.21),-t)
for(let j=0;j<38;j++){let x=R()*40-20;ball(scene,white,x,6+R()*12,-j*5,2.7,.85,1.88)}
let track=group(scene),cart=group(scene),loot=[],gaps=[21,46,74,97,121,153,181],ob=[],speed=10,distance=0,lane=0,target=0,air=0,dy=0,stars=0,started=false,x0,y0
for(let i=0;i<197;i++){
if(!gaps.some(g=>i>=g&&i<g+3)){
for(let k of [-1,1])rod(track,k===1?pink:0x7f4dcb,path(i).add(V(k*1.5,0,0)),path(i+1).add(V(k*1.5,0,0)),.14)
let a=path(i);box(track,i%2?white:0xff8daf,a.x,a.y-.13,-i,3.5,.2,.48)
if(i%9===0)disc(track,0xe1659d,a.x,a.y-9,-i,.19,18)}
if(i%4===0){let p=path(i);for(let k of [-1,1]){let x=p.x+k*(5+R()*12);ball(track,i%8?0xffabd6:0xe0baff,x,p.y-6,-i,3,5,3);if(i%8){disc(track,cream,x,p.y-2,-i,.16,8);for(let j=0;j<8;j++)ball(track,j%2?pink:white,x+Math.sin(j*pi/4),p.y+2+Math.cos(j*pi/4),-i,.59)}}}
if(i%5===0&&i){let m=mesh(track,new T.OctahedronGeometry(.46),gold,...path(i).add(V(Math.sin(i)*1.08,.86,0)).toArray());loot.push(m)}
if([34,62,84,109,139,166].includes(i)){let k=i%3?1:-1,m=round(track,0xbd2363,...path(i).add(V(k*.76,.59,0)).toArray(),1.68,1.2,.7);box(m,white,0,0,.36,1.1,.19,.04);ob.push([i,k])}}
round(cart,pink,0,.47,0,1.37,.68,1.66);round(cart,gold,0,.77,0,1.42,.17,1.71);let rider=puppy(cart);rider.position.y=.63;rider.scale.setScalar(.47);rider.rotation.y=pi
for(let k of [-1,1])for(let j of [-1,1])ball(cart,ink,k*.64,.21,j*.48,.22)
function jump(){started=true;if(air<=0){dy=8.5;tone(230,1150,.32)}}
down=e=>{started=true;x0=e.clientX;y0=e.clientY};move=e=>{target=clamp((e.clientX/innerWidth-.5)*3.2,-1,1);if(y0-e.clientY>44){jump();y0=Infinity}};up=e=>{if(Math.hypot(e.clientX-x0,e.clientY-y0)<16)jump()}
controls(['JUMP ↑'],jump,0);hint('Tap to ride & jump • Drag to steer')
tick=dt=>{
if(started){speed=10+distance*.024;distance+=dt*speed;dy-=21*dt;air+=dy*dt;if(air<0){if(dy<-4)tone(170,75);air=dy=0}}
lane=mix(lane,target,dt*11)
let a=path(distance);cart.position.copy(a).add(V(lane,air,0));cart.rotation.z=(lane-target)*.3
cam.position.copy(path(distance-5)).add(V(lane*.56,4.25+air*.4,0));cam.lookAt(path(distance+4).add(V(lane*.6,1,0)))
if(distance>125&&distance<136)cam.rotateZ(2*pi*(distance-125)/11)
for(let m of loot)if(m.visible){m.rotation.y=time*3;if(m.position.distanceTo(cart.position.clone().add(V(0,.76,0)))<1.06){stars++;m.visible=false;burst(m.position,gold,10);tone(760,1280)}}
let g=gaps.find(x=>x>distance)
if(started)hint(g&&g-distance<4.9?'JUMP NOW ↑':'Drag to steer • Tap to jump')
if(gaps.some(x=>distance>x+.1&&distance<x+2.9)&&air<.09)return end('Mind the gap!','Jump just before the missing rails.',true)
if(ob.some(([x,k])=>Math.abs(distance-x)<.55&&lane*k>-.33)&&air<1.07)return end('Candy crash!','Steer around the red block or jump over it.',true)
stat('◆ '+stars+'   •   '+Math.floor(distance)+' m',distance/190);if(distance>=190)end('Sweet ride!',stars+' gems • 190 meters')
}
