sky('#080638','#722299');scene.fog=new T.FogExp2(0x391258,.034);ren.shadowMap.enabled=false
const cyan=0x00ffff,rose=0xff2487,road=group(scene),rider=group(scene)
function lit(m){m.material=new T.MeshBasicMaterial({color:m.material.color});return m}
box(road,0x171134,0,-.19,0,6,.35,108)
for(let x of [-3,-.95,.95,3])lit(box(road,Math.abs(x)>2?rose:0x4f69df,x,.008,0,.046,.015,108))
let strips=[]
for(let j=0;j<30;j++){
let m=group(road);strips.push(m)
lit(box(m,j%4===0?cyan:0x5546a7,0,.011,0,6,.02,.033))
for(let k of [-1,1]){
let h=1.2+R()*11,x=k*(4.7+R()*4)
box(m,0x221552,x,h/2,0,2.36,h,1.6)
for(let l=1;l<h;l+=1.45)lit(box(m,j%2?0x7350cb:0xff68cb,x,l,.82,1.45,.13,.02))
if(j%3===0){lit(box(m,cyan,k*3.17,1.8,0,.13,3.6,.13));lit(box(m,rose,k*3,3.58,0,.51,.13,.13))}}}
let doll=puppy(rider,0xf6a755);doll.scale.setScalar(.62);doll.rotation.y=pi;doll.position.y=.24
ball(rider,rose,0,1.27,0,.64,.41,.54);ball(rider,white,0,1.28,.012,.128,.422,.54)
round(rider,aqua,0,.58,.36,.54,.55,.24);lit(ball(rider,rose,0,.6,.495,.124,.12,.045))
for(let k of [-1,1]){round(rider,white,k*.29,.18,0,.41,.21,.66);for(let z of [-.2,.2])lit(ball(rider,cyan,k*.29,.092,z,.1));lit(box(rider,rose,k*.29,.04,1.03,.066,.025,1.66))}
let chart=[0,1,0,-1,-1,0,1,0,-1,0,1,1,0,-1,0,1,0,-1],gates=[],beat=0,index=0,lane=0,hearts=3,score=0,combo=0,run=false,duck=0,sx,sy,offset=0,stamp=0
chart.forEach((l,i)=>{
beat+=i<6?4:i<12?3:2
let m=group(scene,l*1.9,0,0),low=[2,5,7,11,14,16].includes(i),color=low?rose:cyan
for(let k of [-1,1]){lit(box(m,color,k*.88,1.42,0,.115,2.84,.14));box(m,ink,k*.88,.22,0,.25,.5,.35)}
lit(box(m,color,0,2.83,0,1.88,.13,.15));lit(box(m,color,0,.032,0,1.68,.04,.57))
if(low){box(m,rose,0,1.56,0,1.74,1.15,.23);for(let k of [-1,1])lit(box(m,white,k*.21,1.48,.15,.58,.115,.08)).rotation.z=k*.64}
else{let gem=mesh(m,new T.OctahedronGeometry(.32),gold,0,1.21,0);gem.rotation.z=.34}
gates.push({m,low,l,at:beat*.625})})
function start(){if(!run){run=true;song.currentTime=0;stamp=performance.now();offset=0}}
function action(i){start();if(i===1){duck=.86;tone(460,110,.18)}else{lane=clamp(lane+(i?1:-1),-1,1);tone(260,510,.1)}}
controls(['◀ Left','Duck ↓','Right ▶'],action,1)
down=e=>{start();sx=e.clientX;sy=e.clientY}
up=e=>{let dx=e.clientX-sx,dy=e.clientY-sy;if(dy>28||Math.abs(dx)<18)action(1);else action(dx<0?0:2)}
function status(){stat('♥ '+hearts+'   •   '+score+' pts   •   Run '+Math.min(3,1+Math.floor(index/6))+'/3',index/18)}
status();hint('Swipe left or right • Tap to start')
let elapsed=0,prevBeat=-1
tick=dt=>{
if(run){elapsed+=dt;if(!muted&&!song.paused&&song.currentTime>0)elapsed=song.currentTime
if(Math.floor(elapsed/.625)!==prevBeat){prevBeat=Math.floor(elapsed/.625);tone(135,48,.12,.15)}}
duck=Math.max(0,duck-dt);rider.scale.y=mix(rider.scale.y,duck>0?.46:1,dt*18);rider.position.x=mix(rider.position.x,lane*1.9,dt*14);rider.rotation.z=(rider.position.x-lane*1.9)*.16
doll.rotation.z=.08*Math.sin(time*6)
cam.position.set(rider.position.x*.62,3.05,5.43);cam.lookAt(rider.position.x*.48,1.12,-4)
strips.forEach((m,i)=>m.position.z=7-((i*1.8-(run?elapsed*7:0))%54+54)%54)
for(let g of gates){g.m.position.z=(elapsed-g.at)*7+(run?0:8);g.m.visible=g.m.position.z<1&&g.m.position.z>-48}
let g=gates[index];if(!run||!g)return
let left=g.at-elapsed
hint((g.l===lane?'Stay':g.l>lane?'Right →':'← Left')+(g.low?(left<.63?'  •  DUCK NOW!':'  •  Low bar'):'  •  Blue gate'))
if(left<=0){
if(Math.abs(rider.position.x-g.l*1.9)>.82||(g.low&&rider.scale.y>.62)){hearts--;combo=0;shake=.32;tone(220,58,.33);note(lane!==g.l?'Wrong lane':'Duck earlier!');if(!hearts)return end('Wipeout!','Blue gates are open. Duck just before pink bars.',true)}
else{score+=100+25*combo++;burst(V(rider.position.x,1,0),g.low?pink:aqua);hit(combo);note('Perfect ×'+combo)}
index++;status();if(index===18)end('Neon legend!',score+' points • All three runs cleared')}
}
