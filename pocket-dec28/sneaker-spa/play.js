sky('#57cfdf','#e5fcf1');view(0,1.04,14.8,.04)
let shoe=group(scene),side=0,dirt=[],stage=0,panels=[],tape=[],before,chosen=0,nextAngle=0,scrubs=0,dry=0
shoe.rotation.z=-.16
for(let i=-5;i<=5;i++)for(let j=-6;j<=6;j++)round(scene,(i+j)%2?0x61cfda:0x81dbe1,i*1.08,j*1.08,-3.3,1.054,1.05,.12)
disc(scene,0x178f9d,0,-2.07,0,2.84,.25);disc(scene,white,0,-1.91,0,2.7,.14)
for(let k of [-1,1]){let bottle=group(scene,k*2,-1.84,-1.02);round(bottle,k<0?pink:gold,0,.54,0,.67,1.12,.65,.2);disc(bottle,white,0,1.21,0,.2,.27);round(bottle,ink,.06,1.4,0,.52,.12,.25);ball(bottle,cream,0,.48,.31,.24,.24,.04)}
round(shoe,ink,0,-.46,0,4.76,.42,1.64,.19)
round(shoe,white,0,-.22,0,4.87,.47,1.77,.22)
for(let j=0;j<11;j++){let x=(j-5)*.4;for(let k of [-1,1]){let m=round(shoe,j%3?ink:aqua,x,-.699,k*.39,.235,.12,.69,.05);m.rotation.y=k*.28}}
round(shoe,cream,-.22,.27,0,4.29,.97,1.64,.47)
round(shoe,white,1.26,.22,0,2.17,.72,1.61,.36)
round(shoe,white,-1.17,.69,0,2.36,1.36,1.56,.45)
ball(shoe,ink,-1.39,1.3,0,.7,.13,.55)
for(let k of [-1,1]){
panels.push(round(shoe,0x9376ea,-1.68,.5,k*.743,1.18,1.26,.192,.095))
panels.push(round(shoe,0x9376ea,1.64,.2,k*.751,1.13,.57,.16))
for(let i=-1;i<=1;i++){let m=round(shoe,0x9376ea,i*.39+.06,.432,k*.821,.27,.92,.133);m.rotation.z=-.45;panels.push(m)}
let strip=round(shoe,gold,.1,-.136,k*.904,4.32,.136,.055);tape.push(strip)}
let tongue=round(shoe,0x9176e4,.23,.9,0,2.03,.32,1.36);tongue.rotation.z=-.52;panels.push(tongue)
for(let i=0;i<5;i++){let x=-.4+i*.294;rod(shoe,white,V(x,1.43-i*.168,-.68),V(x,1.43-i*.168,.68),.076)}
function spot(x,y,z,f){let m=group(shoe,x,y,z);m.userData.f=f
for(let j=0;j<5;j++)ball(m,j%2?0x764235:0x99513a,Math.sin(j*4)*.11,f===1?0:.113*Math.cos(j),f===1?.14*Math.cos(j):0,.126+R()*.083)
dirt.push(m)}
for(let i=0;i<7;i++){spot(-1.89+i*.593,i%2?.18:.39,.881,0);spot(-1.86+i*.62,-.81,i%2?.33:-.33,1)}
let original=dirt.length,peelStart
function ui(){let n=dirt.filter(m=>m.userData.f===side).length
stat(['Wash  •  '+(original-dirt.length)+' / '+original,'Choose a color','Fresh paint','Peel the tape','Studio shot'][stage],stage===0?(original-dirt.length)/28:.5+stage/8)
hint(stage===0?(n?'Swipe over the mud':'Turn the shoe to wash the other side'):['','Pick a spray color','Swipe across the shoe to spray','Drag the gold tape from left to right','Snap your before & after'][stage])
if(stage===0){controls(['Upper','Sole'],i=>{side=i;nextAngle=-i*pi/2;ui()},side);return}
if(stage===1)controls(['Candy','Ocean','Kiwi'],i=>{chosen=[0xfd4586,0x2282fa,0x9ee327][i];stage++;ui()})
else if(stage===4)controls(['Take photo'],()=>{ren.render(scene,cam);let after=cv.toDataURL('image/jpeg',.86);hit(6);end('Like new!','Before  •  After');for(let src of [before,after]){let m=new Image();m.src=src;m.style='width:45%;border-radius:12px;margin:2px';$('go').before(m)}},0)
else controls([],()=>{})}
ui()
function spray(e){if(!before){ren.render(scene,cam);before=cv.toDataURL('image/jpeg',.86)}
if(Math.abs(shoe.rotation.x-nextAngle)>.12)return
if(stage===0){
let found=0
for(let m of [...dirt]){if(m.userData.f!==side)continue
let q=m.getWorldPosition(V()),v=q.clone().project(cam)
if(Math.hypot((v.x+1)*innerWidth/2-e.clientX,(1-v.y)*innerHeight/2-e.clientY)<innerWidth*.135){found++;shoe.remove(m);dirt.splice(dirt.indexOf(m),1);burst(q,0x52deff,12)}}
if(found){tone(510,1390,.15);if(!dirt.length){hit(2);nextAngle=0;stage=1}ui()}}
else if(stage===2){
let x=e.clientX/innerWidth,y=e.clientY/innerHeight;if(y<.32||y>.68)return
for(let m of panels){let v=m.getWorldPosition(V());if(Math.abs((v.clone().project(cam).x+1)/2-x)<.19&&!m.userData.done){m.userData.done=true;m.material=new T.MeshPhysicalMaterial({color:chosen,roughness:.26,clearcoat:1});burst(v,chosen,6);tone(780,204,.125)}}
if(panels.every(m=>m.userData.done)){stage++;hit();ui()}}
else if(stage===3&&peelStart!=null){let f=clamp((e.clientX-peelStart)/(innerWidth*.58),0,1)
for(let m of tape){m.scale.x=1-f;m.position.x=.1+2.16*f}
if(f>.96){hit(5);stage++;ui()}}}
down=e=>{peelStart=e.clientX;field(e)}
function field(e){if(!dry)spray(e)}
move=field
up=()=>{if(stage===3)for(let m of tape){m.scale.x=1;m.position.x=.1}peelStart=null}
tick=dt=>{shoe.rotation.x=mix(shoe.rotation.x,nextAngle,dt*9);if(stage===4)shoe.rotation.y=.25*Math.sin(time*2)}
