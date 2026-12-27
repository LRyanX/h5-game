sky('#fba9be','#fff0bf');view(4,6.1,13.8,2.55)
let turn=group(scene),tiers=[],swing,stage=saved,goal=[4,5,6],travel=0,dy=0,spin=0,startX,tilt=0,done=0
let icing=[0xff6588,0x89392e,0x7bca9d]
round(scene,0xffbb97,0,-.38,0,10,.65,7)
for(let k=-7;k<=7;k++){box(scene,k%2?0xffdfd1:0xffacae,k*.68,3.5,-3,.69,10,.24);ball(scene,cream,k*.68,5.85,-2.64,.39,.44,.39)}
disc(scene,0xb75367,0,.07,0,1.81,.26);disc(scene,cream,0,.21,0,1.97,.18)
for(let i=0;i<24;i++)ball(turn,gold,1.83*Math.sin(i*pi/12),.34,1.83*Math.cos(i*pi/12),.089)
function cake(p,i){let m=group(p),r=1.13-i*.043,c=icing[(stage+i)%3];disc(m,0xe48b40,0,0,0,r,.49);disc(m,cream,0,0,0,r+.014,.11);disc(m,c,0,.235,0,r+.04,.14)
for(let j=0;j<16;j++){let x=Math.sin(j*pi/8),z=Math.cos(j*pi/8);ball(m,c,r*x,.19,r*z,.081,.12+(j%3)*.056,.083);if(j%2===0)ball(m,cream,r*x*.83,.31,r*z*.83,.128,.08,.128)}
return m}
function spawn(){swing=cake(scene,tiers.length);swing.position.y=5.31;dy=0;travel=tiers.length%2?-1.45:1.45;swing.position.x=Math.sin(travel)*1.59;stat('Cake '+(stage+1)+' / 3  •  '+(tiers.length-1)+' / '+goal[stage],(tiers.length-1)/goal[stage]);hint('Tap to drop • Drag to rotate the stack')}
function setup(){tiers.forEach(m=>turn.remove(m));tiers=[cake(turn,0)];tiers[0].position.y=.62;turn.rotation.set(0,0,0);spawn()}
setup()
let marker=mesh(scene,new T.TorusGeometry(.97,.031,8,48),white);marker.rotation.x=pi/2
function drop(){if(!dy&&!tilt&&!done){dy=-.2;tone(630,156,.22)}}
controls(['↶ Rotate','DROP','Rotate ↷'],i=>{if(i===1)drop();else if(!dy)turn.rotation.y+=i===0?-.52:.52},1)
down=e=>{startX=e.clientX;spin=turn.rotation.y}
move=e=>{if(!dy&&!tilt)turn.rotation.y=spin+(e.clientX-startX)*.018}
up=e=>{if(Math.abs(e.clientX-startX)<8)drop()}
tick=dt=>{
if(tilt){tilt+=dt;turn.rotation.z=-tilt*1.82;turn.position.y=-tilt*tilt*3;if(tilt>.78)end('Cake down!','Line up the white ring with the tier below.',true);return}
if(done){turn.rotation.y+=dt;done-=dt;if(done<=0){done=0;save(++stage);if(stage===3)return end('Bakery star!','Three cakes ready for the window.');setup()}return}
let top=tiers.at(-1).getWorldPosition(V()),y=top.y+.58
if(!dy){travel+=dt*(1.33+stage*.28+tiers.length*.084);swing.position.x=Math.sin(travel)*1.59;swing.position.z=Math.sin(travel*.5)*stage*.175;swing.rotation.z=.079*Math.sin(travel)}
marker.position.set(swing.position.x,top.y+.43,swing.position.z)
if(dy){dy-=dt*15;swing.position.y+=dy*dt;swing.rotation.z*=.8
if(swing.position.y<=y){swing.position.y=y;swing.rotation.z=0;turn.attach(swing);tiers.push(swing)
for(let j=0;j<tiers.length-1;j++){let center=V();for(let m of tiers.slice(j+1))center.add(m.position);center.divideScalar(tiers.length-1-j).sub(tiers[j].position);if(Math.hypot(center.x,center.z)>.92-j*.035){tilt=.01;marker.visible=false;shake=.18;tone(300,60,.55);return}}
hit(tiers.length);burst(top.add(V(0,.55,0)),pink);note(swing.position.distanceTo(tiers.at(-2).position)<.65?'Perfect!':'Stacked!')
if(tiers.length>goal[stage]){stat('Cake '+(stage+1)+' complete!',(stage+1)/3);done=1.55;marker.visible=false;ball(swing,0xe5234b,0,.57,0,.27);rod(swing,0x42823e,V(0,.76,0),V(.18,1.03,0),.035);note('Ready to serve!')}else spawn()}}
marker.visible=!done
}
