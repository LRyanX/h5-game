sky('#ffbbce','#ffead5');view(0,2.53,11,1.43)
let pet=group(scene),fur=[],stage=0,client=saved,style=[],clothes=[],color=0,done=0
round(scene,0xef7eac,0,2,-3,9,12,.36)
for(let i=-4;i<=4;i++)box(scene,0xffabc7,i,2,-2.78,.48,12,.11)
round(scene,gold,0,2,-2.5,5.25,5.6,.25,.12);round(scene,0x9cdeee,0,2,-2.33,4.94,5.31,.25)
for(let k of [-1,1])for(let j=0;j<7;j++)ball(scene,cream,k*2.35,-.24+j*.73,-2.11,.145)
disc(scene,pink,0,-.42,0,2.33,.66);disc(scene,cream,0,-.056,0,2.27,.16);disc(scene,0xed7596,0,-1.5,0,.54,2.1)
let colors=[0xffba62,0xe7d5fe,0xfff3da],clientNames=['Biscuit','Fig','Peach']
function setup(){
pet.clear();fur=[];clothes=[];style=[];stage=done=0
let a=puppy(pet,colors[client]);a.scale.setScalar(1.39);style=a.children.filter(m=>m.material?.color.getHex()===colors[client])
for(let k of [-1,1]){
if(client===1)mesh(pet,new T.ConeGeometry(.46,1.12,4),lilac,k*.81,2.88,0).rotation.z=-k*.34
if(client===2)ball(pet,cream,k*.61,3.18,0,.33,.84,.27).rotation.z=-k*.28}
for(let i=0;i<30;i++){let a=i*2.4;let m=ball(pet,i%2?colors[client]:cream,1.39*Math.cos(a),1.7+1.23*Math.sin(a),.31+.27*R(),.42+R()*.12);fur.push(m)}
update()}
function update(){stat(clientNames[client]+' • '+(client+1)+' / 3',(client+stage/5)/3)
hint(['Swipe through the fluffy coat','Rub away all the bubbles','Choose a coat color','Pick an accessory','Ready for a portrait!'][stage]+(stage<2?'  '+fur.length:''))
if(stage<2)controls([],()=>{})
if(stage===2)controls(['Berry','Mint','Honey'],i=>{color=[pink,aqua,gold][i];style.forEach(m=>m.material=mats.get(color)||new T.MeshStandardMaterial({color}));burst(V(0,2,1),color);stage++;update()})
if(stage===3)controls(['Bow','Crown','Glasses'],i=>{let hat=group(pet,0,2.88,.84);for(let k of [-1,1]){if(!i)ball(hat,pink,k*.27,0,0,.31,.23,.12).rotation.z=k*.39
if(i===1)mesh(hat,new T.ConeGeometry(.29,.52,6),gold,k*.28,.15,0)
if(i===2)mesh(hat,new T.TorusGeometry(.3,.044,8,32),ink,k*.47,-.95,.26)}
if(i===0)ball(hat,gold,0,0,.12,.15);if(i===1)round(hat,gold,0,0,0,1,.24,.41)
if(i===2)box(hat,ink,0,-.95,.26,.34,.07,.08)
stage++;hit();update()})
if(stage===4)controls(['Take photo'],()=>{ren.render(scene,cam);const img=new Image();img.src=cv.toDataURL('image/jpeg',.75);img.style='width:30%;border:3px solid white;border-radius:9px;transform:rotate('+(client*7-7)+'deg)';$('desc').before(img);document.body.animate([{opacity:.15},{opacity:1}],{duration:300});hit(6);client++;save(client);if(client===3)end('Cover stars!','Three fresh looks for the salon.');else setup()},0)}
function groom(e){if(stage>1)return;let touch=V(e.clientX,e.clientY,0),count=0
for(let m of [...fur]){let q=m.getWorldPosition(V()),v=q.clone().project(cam);if(touch.distanceTo(V((v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2,0))<innerWidth*.17){burst(q,stage?0x9be3ff:cream,5);fur.splice(fur.indexOf(m),1);pet.remove(m);count++}}
if(!count)return;tone(stage?610:240,stage?1400:92,.125,.12,0,stage?'sine':'triangle')
if(!fur.length){hit();stage++;if(stage===1)for(let j=0;j<18;j++){let a=j*2.4;let m=ball(pet,0xbaf5ff,Math.cos(a)*1.05,1.72+Math.sin(a)*1.06,1.04,.18+R()*.16);ball(m,white,-.25,.42,.78,.22);fur.push(m)}}update()}
down=move=groom;tick=()=>{pet.rotation.y=Math.sin(time*1.7)*.11;pet.position.y=.049+.048*Math.sin(time*3)};setup()
