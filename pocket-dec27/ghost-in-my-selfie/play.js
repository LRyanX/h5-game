sky('#100f35','#63326a');scene.background=new T.Color(0x241334);sun.intensity=.74
let mirrorScene=new T.Scene(),reflection=new T.PerspectiveCamera(2*Math.atan(3.72/5)*180/pi,1,.1,45)
reflection.position.z=-10;reflection.lookAt(0,0,0)
let rt=new T.WebGLRenderTarget(1024,1024)
rt.texture.repeat.x=-1;rt.texture.offset.x=1
mirrorScene.background=new T.Color(0x302353);mirrorScene.add(new T.HemisphereLight(0xe1dfff,0x9076f1,2.1))
add(mirrorScene,new T.PointLight(0xff99eb,32),0,3,1)
let mirror=add(scene,new T.Mesh(new T.PlaneGeometry(7.44,7.44),new T.MeshBasicMaterial({map:rt.texture})),0,0,-5)
for(let k of [-1,1]){round(scene,gold,k*3.79,0,-5,.21,7.8,.31);round(scene,gold,0,k*3.79,-5,7.8,.21,.31)
for(let j=-5;j<6;j++)ball(scene,cream,k*3.79,j*.66,-4.84,.103)}
for(let i=-10;i<=10;i++){box(mirrorScene,i%2?0x584a8a:0x413774,i*1.33,0,8,1.34,25,.2);box(mirrorScene,0x512f59,i*1.32,-3.42,2,1.3,.09,14)}
round(mirrorScene,0x120f33,0,1.6,7.68,5.9,6.92,.36);ball(mirrorScene,0xffdc90,-1,2.7,7.34,1.08,1.08,.13)
for(let i=0;i<56;i++)ball(mirrorScene,cream,R()*5.5-2.75,R()*6-1.4,7.34,.019+R()*.048)
for(let j=-1;j<=1;j++)box(mirrorScene,0x86629a,0,j*2+1.6,7.09,5.96,.12,.17)
box(mirrorScene,0x86629a,0,1.5,7,.15,6.3,.17)
for(let k of [-1,1]){
for(let j=0;j<5;j++)ball(mirrorScene,0x6e3289,k*(3.03+j*.45),1,6.73,.43,4.58,.39)
let shelf=group(mirrorScene,5.4*k,-2.1,4.9);round(shelf,wood,0,0,0,3,2.66,1.27);for(let j=0;j<8;j++)round(shelf,[pink,lilac,aqua,gold][j%4],j*.32-1.1,1.75,0,.27,.72+R()*.55,.61)}
let spirit=group(mirrorScene),veil=ball(spirit,white,0,.1,0,.85,.94,.77);disc(spirit,white,0,-.35,0,.82,.82)
for(let k=0;k<8;k++)ball(spirit,white,.63*Math.cos(k*pi/4),-.7,.63*Math.sin(k*pi/4),.27)
face(spirit,.12,.74,1.25);spirit.rotation.y=pi
for(let k of [-1,1])ball(spirit,white,k*.86,-.16,0,.32,.19,.23).rotation.z=k*.58
let eyes=ball(spirit,ink,0,-.24,.77,.107,.157,.067)
let avatar=puppy(mirrorScene,0xbc6a37);avatar.position.set(0,-3.4,.4);avatar.rotation.y=pi;avatar.scale.setScalar(1.27)
let frame=document.createElement('div');frame.style='pointer-events:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:43vw;height:43vw;border:2px dashed white;border-radius:24%;box-shadow:0 0 16px #fff5;z-index:1';document.body.append(frame)
let yaw=0,pitch=0,x0,y0,ox,oy,count=0,can=false
let album=document.createElement('div');album.style='display:flex;justify-content:center;gap:4px;flex-wrap:wrap';$('desc').after(album)
function status(){stat('Spirit album   '+count+' / 4',count/4);hint('Drag to pan • Center the ghost')}
status()
down=e=>{x0=e.clientX;y0=e.clientY;ox=yaw;oy=pitch}
move=e=>{yaw=clamp(ox+(e.clientX-x0)/innerHeight,-.53,.53);pitch=clamp(oy+(e.clientY-y0)/innerHeight,-.47,.49)}
function snap(){
if(!can){tone(210,98);note('Get closer to the center');return}
let photo=new Image();photo.src=cv.toDataURL('image/jpeg',.81);photo.style='width:22%;border:3px solid white;transform:rotate('+(count*4-6)+'deg)';album.append(photo)
document.body.animate([{opacity:.16},{opacity:1}],{duration:310});hit(++count);note('Captured!');tone(1800,390,.07,.24);can=false;status()
if(count===4){frame.remove();end('Boo crew!','Four spirits caught on camera.')}
}
controls(['◉  SNAP'],snap,0)
tick=dt=>{
let [x,y,z]=[[-1.03,1.2,2.3],[3.7,-.36,3.8],[-4.41,2.65,5.12],[2.1,3.18,2.6]][count]
spirit.position.set(x+Math.sin(time*(.8+count*.19))*(.21+count*.22),y+Math.sin(time*2)*.32,z);spirit.rotation.z=.12*Math.cos(time*2)
cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld()
let v=V(spirit.position.x,spirit.position.y,-10-z).project(cam)
can=Math.hypot(v.x,v.y/cam.aspect)<.21
frame.style.borderColor=can?'#62ffbd':'white';hint(can?'Got you! Tap SNAP':'Drag to pan • Center the ghost')
ren.setRenderTarget(rt);ren.render(mirrorScene,reflection);ren.setRenderTarget(null)
}
