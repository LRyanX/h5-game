//["Strike City","#185198","#7efaff","Swipe up to bowl • Angle to aim"]
look(11,15,-1)
obj(box,0xf4ac54,0,-.3,0,7,.55,17)
for(let j=-3;j<=3;j++)obj(box,0xd88840,j,0,0,.025,.01,17)
for(let s of [-1,1])obj(box,mint,3.55*s,.08,0,.13,.25,17)
for(let x of [-2,-1,0,1,2])obj(gem,ink,x,.01,.8-Math.abs(x)*.36,.1,.02,.22)
let marble=obj(ball,0x6324ef,0,.64,5,.64),pins=[],shots=0,rolling=false,x0,y0,vx=0,total=0
for(let j=0;j<4;j++)for(let k=0;k<=j;k++){
 let g=group((k-j/2)*(1.26+tier*.17),0,-3-j*1.27+(k%2)*tier*.24)
 obj(ball,white,0,.59,0,.39,.65,.39,g);obj(ball,white,0,1.4,0,.27,.35,.27,g);obj(disc,pink,0,1.1,0,.21,.21,.21,g);pins.push({g,v:V()})
}
down=(x,y)=>{x0=x;y0=y}
up=(x,y)=>{if(!rolling&&y0-y>20){vx=clamp((x-x0)/(y0-y),-.5,.5)*14;rolling=true;shots++;note(95,.8,.26,'triangle',44)}}
tick=dt=>{
 if(rolling){marble.position.x+=vx*dt;marble.position.z-=14*dt;marble.rotation.x-=dt*17
 if(Math.abs(marble.position.x)>3){vx*=-1;marble.position.x=3*Math.sign(marble.position.x)}
 if(marble.position.z<-10){rolling=false;marble.position.set(0,.64,5)}}
 for(let o of pins){let p=o.g.position
 if(o.hit){p.addScaledVector(o.v,dt);o.v.y-=dt*16;o.g.rotation.x+=dt*9;continue}
 let src=[marble,...pins.filter(a=>a.hit).map(a=>a.g)].find(m=>Math.hypot(m.position.x-p.x,m.position.z-p.z)<(m===marble?1.03:.96)&&m.position.y>-1)
 if(src){o.hit=true;o.v.set((p.x-src.position.x)*8,3,-6);total++;hit(p,10,total+' DOWN',white);note(0,.14,.28)}
 }
 hud(total/10,total+'/10  •  '+(3-shots)+' rolls');if(!rolling&&(total===10||shots===3))finish(total===10,total+' pins')
}
