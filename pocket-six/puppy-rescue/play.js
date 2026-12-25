sky('#64cfff','#fff4ca');view(0,11,8)
const field=group(scene),trail=group(scene),pack=group(scene),swarm=group(scene)
disc(field,wood,0,-.6,0,2.38,1);disc(field,0x87cb59,0,-.14,0,2.36,.28)
for(let j=0;j<35;j++){let a=j*2.4,r=2+R()*.28,x=r*Math.sin(a),z=r*Math.cos(a);ball(field,0x5dae53,x,-.08,z,.23);if(j%2)for(let k=0;k<5;k++)ball(field,k===4?gold:white,x+.08*Math.sin(k*pi/2),.14+k*.008,z+.08*Math.cos(k*pi/2),.066)}
for(let j=0;j<12;j++)ball(scene,white,(R()-.5)*10,-3,R()*12-6,1,.51,.7)
let bees=[],pups=[],rocks=[],line=[],wave=saved,elapsed=0,stage=0,used=0
for(let i=0;i<9;i++){let m=group(swarm);ball(m,gold,0,0,0,.19,.18,.26);ball(m,ink,0,0,.01,.2,.19,.076);for(let k of [-1,1]){ball(m,white,k*.15,.18,0,.135,.055,.115);ball(m,ink,k*.07,.055,.22,.033)}bees.push(m)}
function setup(){pack.clear();trail.clear();line=[];stage=0;used=0;elapsed=0
pups=(wave<2?[0]:[-.67,.67]).map((x,i)=>{let d=puppy(pack,i?0xeab881:0xe29145);d.scale.setScalar(wave<2?.74:.51);d.position.set(x,0,wave>3?(i?.48:-.48):.1);d.rotation.x=-.42;return d})
rocks=[];for(let i=0;i<Math.min(wave,4);i++){let a=i*1.57+.4;rocks.push(ball(pack,0x78748e,1.86*Math.cos(a),.19,1.86*Math.sin(a),.31,.46,.31))}
hint(rocks.length?'Circle every pup • Avoid the rocks':'Draw a loop around the puppy');stat('Meadow '+(wave+1)+' / 6',wave/6)}
setup()
function draw(e){if(stage)return;let q=plane(e),a=line.at(-1);if(!a){trail.clear();line=[q];return}let l=q.distanceTo(a);if(l<.06)return;used+=l;if(used>15.8){note('Out of rope!');stage=-1;return}
for(let y of [.16,.46])rod(trail,0xffad36,V(a.x,y,a.z),V(q.x,y,q.z),.065)
if(line.length%3===1){disc(trail,cream,q.x,.3,q.z,.073,.62);tone(370+used*28,570,.08,.07)}
line.push(q);stat('Rope '+Math.round(100-used/15.8*100)+'%',1-used/15.8)}
down=e=>{if(stage===0){line=[];used=0;draw(e)}};move=draw
function inside({x,z}){let ok=false;for(let i=0,j=line.length-1;i<line.length;j=i++){let a=line[i],b=line[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)ok=!ok}return ok}
up=()=>{if(stage>0)return;let bad=stage<0?'Too much rope':line.length<5||line[0].distanceTo(line.at(-1))>.86?'Close the loop':!pups.every(m=>inside(m.position))?'A pup is outside':rocks.some(r=>line.some(q=>Math.hypot(r.position.x-q.x,r.position.z-q.z)<.35))?'Rock broke the fence':''
if(bad){stage=0;note(bad);tone(300,94);trail.clear();line=[];return}
let a=line[0],b=line.at(-1);rod(trail,gold,V(a.x,.4,a.z),V(b.x,.4,b.z),.075);stage=1;elapsed=0;hit();hint('Hold tight!')}
tick=dt=>{elapsed+=dt;bees.forEach((b,i)=>{let a=i*2.4+time*.54,r=2.35+.19*Math.sin(i+time);if(stage===1){let edge=line.reduce((m,v)=>Math.max(m,v.x*Math.cos(a)+v.z*Math.sin(a)),.3);r=mix(r,edge+.13,Math.min(1,elapsed*2))+.48*Math.abs(Math.cos(elapsed*6))}b.position.set(Math.cos(a)*r,.56+.17*Math.sin(time*7+i),Math.sin(a)*r);b.rotation.y=-a-pi/2})
pups.forEach(m=>m.position.y=.055+.055*Math.sin(time*5));if(stage===1&&elapsed>1.55){burst(V(0,1,0),pink);hit(4);wave++;save(wave);if(wave===6)end('Safe & sound!','All six meadows protected.');else setup()}}
