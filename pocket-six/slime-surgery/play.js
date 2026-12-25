sky('#69ccdc','#e3fff6');view(0,2.1,11,.1)
disc(scene,0x477b94,0,-1.84,0,2.2,.48);disc(scene,white,0,-1.55,0,2.15,.21)
for(let i=0;i<24;i++){let p=group(scene,R()*7-3.5,R()*10-5,-3);box(p,white,0,0,0,.12,.37,.08);box(p,white,0,0,0,.37,.12,.08)}
let patient=group(scene),body=ball(patient,aqua,0,0,0,1.7,1.55,1.7);body.material=new T.MeshPhysicalMaterial({color:aqua,roughness:.18,clearcoat:1,transparent:true,opacity:.94})
face(patient,0,1.65,1.36);ball(patient,ink,0,-.36,1.696,.18,.115,.04)
let phase=0,level=saved,spots=[],selected,sy,sx,dragged
const tasks=['Pull each spike up','Squish the pink bubbles','Wipe the mud away','Tap the cuts to patch']
function prepare(){body.material.color.set([aqua,lilac,0xffaa62][level]);patient.rotation.y=0;spots=[]
for(let j=0;j<4+level;j++){let a=j*1.95+phase*.65,v=V(Math.cos(a)*1.08,Math.sin(a)*.99,j>=4?-1.16:1.16),m=group(patient,...v.setLength(1.68).toArray());m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize())
if(!phase){mesh(m,new T.ConeGeometry(.23,.85,7),ink,0,.37,0);ball(m,pink,0,0,0,.3,.095,.3)}
if(phase===1){ball(m,pink,0,.14,0,.31);ball(m,white,.09,.36,.11,.065)}
if(phase===2)for(let i=0;i<4;i++)ball(m,0x80605a,R()*.3-.15,.07,R()*.33-.16,.26,.13,.21)
if(phase===3)for(let k of [-1,1])round(m,0xe53a69,0,.1,0,.15,.14,.59).rotation.y=k*.8
spots.push(m)}progress()}
function progress(){stat('Patient '+(level+1)+' / 3  •  '+spots.length+' left',(level*4+phase)/12);hint(tasks[phase]+(level?' • Turn to see back':''))}
function clear(m){if(!m||!spots.includes(m))return;let q=m.getWorldPosition(V());burst(q,phase===2?white:pink);patient.remove(m);spots.splice(spots.indexOf(m),1);hit(spots.length);body.scale.y=1.22;progress()
if(spots.length&&spots.every(o=>o.getWorldPosition(V()).z<0))note("Turn me around!");if(!spots.length){if(++phase===4){phase=0;level++;save(level);if(level>=3)return end('All better!','Three little slimes healed.');note('New patient!')}prepare()}}
function target(e){let m=pick(e,[...spots,body]);if(m&&m!==body)return m
return spots.find(obj=>{let v=obj.getWorldPosition(V());if(v.z<.25)return false;v.project(cam);return Math.hypot((1+v.x)*innerWidth*.5-e.clientX,(1-v.y)*innerHeight*.5-e.clientY)<Math.max(29,innerWidth*.095)})}
down=e=>{sx=e.clientX;sy=e.clientY;selected=target(e);dragged=false;if(phase&&selected){clear(selected);dragged=true}}
move=e=>{if(dragged){if(phase===2)clear(target(e));return}if(selected){selected.scale.y=1+clamp((sy-e.clientY)/55,0,1);if(sy-e.clientY>32){clear(selected);dragged=true}}else{patient.rotation.y+=(e.clientX-sx)*.014;sx=e.clientX}}
up=()=>{if(selected&&!dragged){selected.scale.y=1;note('Pull upward ↑')}}
controls(['↻ Turn'],()=>patient.rotation.y+=pi);tick=dt=>{body.scale.y=mix(body.scale.y,1.55+.035*Math.sin(time*4),dt*10)};prepare()
