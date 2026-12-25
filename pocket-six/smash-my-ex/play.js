sky('#453354','#ffb394');let tickPause=false,room=group(scene),targets=[],level=saved,yaw=0,pitch=0,sx,sy,ox,oy,held=0,swung=0,points=0,streak=0,prev=-9,tool=0,slow=0
const rooms=['Bedroom','Record shop','Rose café','Penthouse','Arcade','Photo booth','Glass loft','Bouquet bar','Pink suite','Pool house','Gold lounge','Hilltop villa'],tools=['Hammer','Bat','Chainsaw','Gravity'],pal=[0xce5575,0x5250ae,0xe48156,0x4f9ca0,0x962c68,0x505e97]
scene.add(cam);let weapon=group(cam);sun.position.set(0,6,2)
function equip(i){tool=i;weapon.clear();disc(weapon,wood,0,-.41,0,.043,.92)
for(let j=0;j<6;j++)disc(weapon,ink,0,-.7+j*.043,0,.047,.022)
if(!tool){round(weapon,ink,0,0,0,.52,.26,.26);for(let k of [-1,1])round(weapon,pink,k*.23,0,0,.098,.305,.29);ball(weapon,gold,0,0,.132,.068)}
if(i===1){disc(weapon,0xffab65,0,-.045,0,.092,.55);ball(weapon,cream,0,.23,0,.092)}
if(i===2){round(weapon,gold,0,-.16,0,.23,.3,.23);round(weapon,ink,0,.1,0,.17,.48,.065);for(let j=0;j<7;j++)box(weapon,white,0,j*.054,0,.205,.023,.056)}
if(i===3){disc(weapon,lilac,0,-.1,0,.139,.27);ball(weapon,aqua,0,.09,0,.155);mesh(weapon,new T.TorusGeometry(.22,.026,10,28),gold,0,.09,0)}
let choices=tools.slice(0,Math.min(4,1+Math.floor(level/3)))
controls([...choices,'Aim ›'],j=>{if(j<choices.length)equip(j);else{if(!targets.length)return;let q=targets[0].getWorldPosition(V());yaw=Math.atan2(-q.x,-q.z);pitch=Math.atan2(q.y-1.94,Math.hypot(q.x,q.z))}},i)}
function build(){
room.clear();targets=[];yaw=pitch=0;let shade=pal[level%6]
for(let j=0;j<14;j++)box(room,j%2?0xa86b61:0x945749,0,-.08,j*.6-3.9,8,.15,.59)
for(let k=0;k<4;k++){let w=group(room);w.rotation.y=k*pi/2;box(w,shade,0,2.48,-4,8,5,.14)
for(let x of [-3,-1,1,3]){round(w,0x492042,x,2.3,-3.85,1.88,3.9,.12);box(w,shade,x,2.3,-3.76,1.73,3.74,.12)}
box(w,gold,0,4.33,-3.84,8,.07,.16);box(w,cream,0,.14,-3.84,8,.28,.16)
round(w,0x673645,0,.58,-3,4.8,1.16,1.15);round(w,cream,0,1.16,-3,5,.12,1.28)
for(let x of [-1.55,0,1.55]){round(w,wood,x,.57,-2.415,1.41,.91,.08);ball(w,gold,x,.61,-2.34,.076)}
for(let j=-2;j<=2;j++)ball(w,cream,j*1.17,3.71,-3.48,.14)
if(k>Math.floor(level/3))continue
let style=level%4
if(style===0){round(w,0x702d52,0,.54,-1.71,2.6,.81,1.28);round(w,pink,0,.9,-1.65,2.6,.31,1.3);for(let x of [-.62,.62])round(w,cream,x,1.14,-1.95,1,.26,.59)}
if(style===1){for(let x of [-1.58,1.58]){let disk=disc(w,ink,x,3,-3.61,.51,.16);disk.rotation.x=pi/2;ball(w,gold,x,3,-3.51,.155,.155,.04)}}
if(style===2){for(let x of [-1.36,1.36]){disc(w,gold,x,.52,-1.67,.077,1.04);disc(w,aqua,x,.96,-1.67,.47,.19);disc(w,ink,x,.08,-1.67,.4,.1)}}
if(style===3){box(w,0x251f64,0,2.46,-3.52,4.2,2.66,.14);for(let j=0;j<15;j++){let h=.27+R()*1.2;box(w,ink,j*.27-1.9,1.21+h/2,-3.41,.23,h,.1);box(w,gold,j*.27-1.9,1.14+h,-3.33,.1,.076,.08)}}
for(let j=0;j<3;j++){let m=group(w,(j-1)*1.22,1.88,-2.81);targets.push(m);let kind=(level+k+j)%5;m.userData.kind=kind
if(kind===0){round(m,ink,0,0,0,.75,1.29,.16);round(m,0x733ec4,0,0,.093,.64,1.14,.07);for(let s of [-1,1])ball(m,pink,s*.12,.06,.15,.136,.23,.03).rotation.z=-s*.62}
if(kind===1){round(m,pink,0,-.17,0,.94,.96,.9);box(m,gold,0,-.16,0,.19,1,.94);box(m,gold,0,-.16,0,.97,.18,.94);for(let s of [-1,1])ball(m,cream,s*.18,.43,0,.24,.15,.12).rotation.z=s*.45}
if(kind===2){round(m,gold,0,0,0,1.05,1.31,.16);box(m,cream,0,0,.092,.9,1.15,.06);box(m,0x7461b2,0,0,.14,.79,.89,.05);ball(m,gold,.15,.18,.19,.17,.17,.04);ball(m,aqua,-.06,-.23,.19,.32,.18,.035)}
if(kind===3){ball(m,white,0,-.19,0,.42,.47,.42);disc(m,white,0,.19,0,.21,.42);for(let a=-1;a<=1;a++)ball(m,pink,a*.26,.56,0,.19,.23,.19)}
if(kind===4){disc(m,lilac,0,-.22,0,.43,.85);disc(m,gold,0,.25,0,.3,.12);round(m,ink,0,.44,0,.46,.32,.43)}
}}
equip(Math.min(3,Math.floor(level/3)));status();hint('Tap objects • Hold for power • Swipe to look')}
function status(){stat((level+1)+'/12  '+rooms[level]+'  •  '+targets.length+' left',level/12)}
down=e=>{sx=e.clientX;sy=e.clientY;ox=yaw;oy=pitch;held=time}
move=e=>{yaw=ox+(e.clientX-sx)*.006;pitch=clamp(oy+(e.clientY-sy)*.004,-.6,.55)}
up=e=>{if(tickPause)return;if(Math.hypot(e.clientX-sx,e.clientY-sy)>12)return
let m=pick(e,targets);swung=.32
if(!m){tone(180,60);note('Aim at a keepsake');return}
let charged=time-held>.45,center=m.getWorldPosition(V());streak=time-prev<1.3?streak+1:1;prev=time
for(let t of [...targets]){let q=t.getWorldPosition(V());if(t!==m&&center.distanceTo(q)>(charged?[1.6,2.6,2.7,6][tool]:[0,0,1.4,1.8][tool]))continue
let wall=t.parent
if(!targets.some(u=>u!==t&&u.parent===wall)){
for(let o of [...wall.children])if(!targets.includes(o)&&o.position.z> -3.2&&o.position.y<1.3){burst(o.getWorldPosition(V()),o.material.color.getHex(),7,3);wall.remove(o)}
}
burst(q,[lilac,pink,gold,white,aqua][t.userData.kind],34,5);t.removeFromParent();targets.splice(targets.indexOf(t),1);points+=streak*100}
hit(streak);shake=.25;slow=charged?.24:0;for(let i=0;i<7;i++)tone(800+R()*2200,222+R()*650,.23,.064,i*.026,'triangle')
note('×'+streak+'   +'+streak*100);status()

if(!targets.length){save(++level);let done=level;tickPause=true;setTimeout(()=>{if(done===12)return end('Over it!',points+' points • All 12 rooms cleared.');note(done%3===0?'Unlocked '+tools[done/3]:'Room cleared!');build();tickPause=false},650)}}
tick=dt=>{cam.position.set(0,1.94,0);cam.rotation.set(pitch,yaw,0,'YXZ');let s=Math.sin(pi*swung/.32);swung=Math.max(0,swung-dt);let power=active?clamp((time-held)*2,0,1):0
weapon.position.set(.36-s*.3,-.43+power*.24+s*.38,-1.26-s*.2);weapon.rotation.set(-s*1.2,0,.36+s*.51-power*.5)
if(targets.length){let m=targets.find(t=>{let q=t.getWorldPosition(V()).project(cam);return Math.abs(q.x)<1&&q.z<1&&q.z>0})
hint(power>.9?'POWER • Release!':m?'Tap to smash • Hold to charge':'Swipe to find more →')}
physicsRate=slow>0?.2:1;slow-=dt}
build()
