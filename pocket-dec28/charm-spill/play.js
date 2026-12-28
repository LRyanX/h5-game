sky('#7e68d9','#ffbedd');view(0,1.25,14.3,.04)
const board=group(scene,0,.7,0),colors=[0xff447d,0x14c6d6,0xffb410],order=[0,1,2,1,2,0,2,1,0,1,0,2],labels=['Pink','Blue','Gold']
const glaze=colors.map(c=>new T.MeshPhysicalMaterial({color:c,clearcoat:1,roughness:.21,metalness:.16}))
function bead(p,i,x,y,z,r){let m=group(p,x,y,z);ball(m,white,0,0,0,r).material=glaze[i];disc(m,gold,0,r*.9,0,r*.33,r*.27);disc(m,ink,0,r*1.05,0,r*.2,.013);ball(m,white,-r*.35,r*.39,r*.836,r*.155);return m}
round(board,0x673ba8,0,0,-.38,4.62,5.93,.31)
round(board,0xb7a6f4,0,0,-.17,4.37,5.7,.17)
for(let k of [-1,1]){round(board,cream,k*2.22,0,.16,.19,5.83,.76);round(board,cream,0,k*2.88,.14,4.56,.16,.74)}
let glass=box(board,white,0,0,.65,4.3,5.65,.035);glass.material=new T.MeshPhysicalMaterial({color:0xe5faff,transparent:true,opacity:.085,depthWrite:false,roughness:.1});glass.castShadow=false
for(let i=-1;i<=1;i++){let x=i*1.42;round(board,colors[i+1],x,-2.36,.05,1.31,.85,.49);for(let k of [-1,1])round(board,white,x+.69*k,-2.15,.25,.091,1.38,.63)
let slot=mesh(board,new T.TorusGeometry(.3,.049,8,28),cream,x,-2.32,.33)}
const ramps=[]
for(let j=0;j<2;j++)for(let k of [-1,1]){let m=round(board,0x7651dc,k*1.67,1.33-1.77*j,.16,.94,.18,.55);m.rotation.z=k*.27;ramps.push(m);ball(board,gold,k*1.24,m.position.y-.1,.19,.11)}
for(let i=0;i<18;i++)ball(board,0xe2d6fe,Math.sin(i*12.5+i)*1.93,2.36-i*.21,-.068,.035)
let ring=group(scene,0,-3.5,.5);let hoop=mesh(ring,new T.TorusGeometry(1.29,.049,9,60),gold);ring.rotation.x=.82
let count=0,fails=0,item,lean=0,target=0,vx=0,vy=0,busy=0,running=false,locked=false
function next(){let i=order[count];item=bead(board,i,0,2.23,.24,.313);vx=vy=0;locked=false;stat('Charm '+(count+1)+' / 12   •   '+labels[i],count/12);hint('Drag to tilt • Match the bead to its cup')}
next()
function steer(e){if(busy)return;running=true;target=clamp((e.clientX/innerWidth-.5)*2.65,-1,1)}
down=e=>{steer(e);tone(330,510)};move=steer;up=()=>target=0
tick=dt=>{
ring.rotation.z+=dt*.36
if(count===12){ring.position.y=mix(ring.position.y,0,.07);ring.rotation.x*=.93;ring.scale.setScalar(1.38);board.position.y+=dt*7;if((busy-=dt)<0)end('Wrist candy!','12 charms • '+fails+' retries');return}
lean=mix(lean,target,dt*10);board.rotation.z=-lean*.162;board.rotation.y=lean*.16;board.rotation.x=-.1
if(busy){if((busy-=dt)<=0){busy=0;next()}return}
if(!running){item.position.y=2.18+.05*Math.sin(time*4);return}
let q=item.position,prev=q.y;vy=Math.min(2.1+count*.074,vy+dt*4.8);q.y-=dt*vy
if(!locked){
vx=mix(vx,lean*3.55,dt*8);q.x=clamp(q.x+vx*dt,-1.79,1.79)
for(let r of ramps){let h=r.position.y+.32;if(prev>=h&&q.y<h&&Math.abs(q.x-r.position.x)<.75){q.x=Math.sign(q.x)*.89;vx*=-.22;vy*=.56;tone(890,440,.09)}}
if(q.y< -1.3){locked=true;vx=0}}
else q.x=mix(q.x,Math.round(q.x/1.42)*1.42,dt*15)
if(q.y< -2.09){let lane=Math.round(q.x/1.42)+1,i=order[count];board.remove(item);busy=.47;running=false;target=0
if(lane!==i){fails++;tone(315,90,.43);note('Wrong cup • Try again');return}
let a=count*pi/6;bead(ring,i,1.29*Math.cos(a),1.29*Math.sin(a),0,.315);burst(board.localToWorld(q.clone()),colors[i]);hit(++count);stat(count+' / 12',count/12);note(count%4?'Click!':'Set complete!');if(count===12)busy=2.1}}
