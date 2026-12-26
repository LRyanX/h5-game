sky('#394278','#9daaff');view(2.3,5.1,14.8,2.44)
let stage=saved,items=[],drag,sy,ox,phone,falling=0,cleared=0,total=0,shelf=group(scene)
for(let k=-1;k<=1;k++){
let x=5.16*k;box(scene,k?0x8758b9:0x442348,x,2.62,-1.21,5.11,7.09,.23)
for(let s of [-1,1])round(scene,0xe490e8,x+2.49*s,2.65,0,.17,7.38,2.55)
for(let y of [-.13,5.54,6.25])round(scene,0xe490e8,x,y,0,5.06,.23,2.6)
if(k)round(scene,lilac,x,2.6,1.26,4.91,7.29,.18)}
for(let j=-3;j<=3;j++)round(scene,ink,j*.48,5.86,1.21,.31,.09,.16)
round(scene,0xb866c3,0,-.57,1.16,5.02,.71,.28)
let palette=[pink,aqua,gold,lilac,0x4586fc,0xff8457]
function make(x,y,z,i,isPhone=false){
let m=group(shelf,x*1.54,.425+y*.88,z);m.userData={x,y,z};items.push(m);let touch=box(m,ink,0,0,0,1.45,.87,.92);touch.material=new T.MeshBasicMaterial({visible:false});touch.castShadow=false
let c=palette[i%6]
if(isPhone){round(m,ink,0,0,0,1.31,.71,.51);round(m,0x7372ff,0,0,.27,1.15,.6,.12);for(let j of [-1,1])ball(m,pink,j*.097,.01,.35,.109,.19,.04).rotation.z=-j*.59;return m}
if(i%3===0){for(let k of [-1,1]){round(m,k===1?c:cream,0,k*.19,0,1.41,.357,.87);round(m,ink,-.51,k*.19,.43,.086,.35,.045);round(m,ink,.1,k*.19,.43,.43,.055,.045)}}
if(i%3===1){round(m,c,0,0,0,1.4,.832,.88,.33);for(let k of [-1,1])ball(m,c,.46*k,.315,0,.16);face(m,.034,.445,.79)}
if(i%3===2){round(m,c,0,0,0,1.39,.792,.85);round(m,cream,0,.19,.424,1.31,.093,.05);ball(m,gold,.31,.08,.48,.083,.148,.056);box(m,ink,0,-.14,.43,.35,.062,.04)}
return m}
function status(){stat('Locker '+(stage+1)+' / 5  •  '+(total-cleared)+' items',(stage+cleared/total)/5);hint('Pull down from the top • Find the phone')}
function setup(){shelf.clear();items=[];cleared=0;let col=[0,-1,1,0,-1][stage];for(let x=-1;x<=1;x++){
let h=3+Math.min(3,stage)+((x===col&&stage<3)?1:0)
for(let y=0;y<h;y++){if(x===col&&!y){phone=make(x,y,stage>0?-.57:.55,1,true);if(stage===0)continue}make(x,y,.55,y+stage*2+x+4)}
if(stage>=2&&x===col)for(let y=1;y<stage;y++)make(x,y,-.57,y+3)}
total=items.length;status()}
setup()
down=e=>{if(falling)return;drag=pick(e,items);sy=e.clientY;ox=e.clientX;if(drag)tone(380,250,.11)}
move=e=>{if(!drag)return;let d=clamp((e.clientY-sy)/90,0,1);drag.position.z=drag.userData.z+1.71*d;drag.rotation.x=.27*d}
up=e=>{if(!drag)return;let m=drag;drag=null;let {x,y,z}=m.userData;m.position.z=z;m.rotation.x=0
if(e.clientY-sy<32){note('Swipe down ↓');return}
if(items.some(n=>n.userData.x===x&&n.userData.z===z&&n.userData.y>y)){falling=.73;tone(191,40,.5,.32);shake=.31;note('Stack fell! Start at the top');m.visible=false;return}
burst(m.getWorldPosition(V()),pink,14);shelf.remove(m);items.splice(items.indexOf(m),1);hit(++cleared);status()
if(m===phone){save(++stage);if(stage===5)return end('Phone saved!','All five lockers cleared safely.');note('Got it!');setup()}}
tick=dt=>{if(falling){falling-=dt;for(let m of items){m.position.y-=dt*(.73-falling)*9;m.position.z+=dt*2;m.rotation.z+=dt*m.position.x}if(falling<=0){falling=0;setup()}}}
