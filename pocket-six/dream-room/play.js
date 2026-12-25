sky('#fec5a7','#ffe9ef');let room=group(scene),walls=[],items=[],angle=-.53,selected,offset,theme=0
view(0,11,16,1)
round(room,wood,0,-.21,0,5,.4,5)
for(let i=0;i<12;i++)box(room,i%2?0xffcc98:0xffd9ab,0,0,-2.28+i*.415,4.95,.045,.406)
for(let i=0;i<2;i++){let w=group(room);walls.push(w);w.rotation.y=i*pi/2;round(w,i?0xf896a2:0xf9c6af,0,1.72,-2.48,5,3.5,.15);box(w,cream,0,.22,-2.35,5,.4,.14)
if(!i){round(w,cream,.53,1.99,-2.37,2.12,2,.12);box(w,0x6fcffd,.53,2,-2.28,1.91,1.78,.07);ball(w,gold,1,2.48,-2.24,.23);for(let k of [-1,1])for(let j=0;j<3;j++)ball(w,0xe96491,.53+k*(.89+j*.11),2,-2.12,.155,1.09,.14);box(w,white,.53,2,-2.2,.08,1.9,.11);box(w,white,.53,2,-2.2,2,.085,.11)}
else for(let j=0;j<4;j++){let a=group(w,(j%2-.5)*1.46,1.35+Math.floor(j/2)*1.18,-2.31);round(a,cream,0,0,0,1.11,.99,.12);ball(a,[pink,gold,aqua,lilac][j],0,0,.07,.34,.34,.07);face(a,0,.14,.4)}}
disc(room,0xff8298,.3,.046,.3,1.51,.04);disc(room,cream,.3,.071,.3,1.34,.018)
let names=['Bed','Table','Plant','Lamp','Chair','Teddy'],positions=[[-1.57,-.94],[1.26,-1.38],[1.9,.24],[-1.77,1.46],[1.18,1.39],[-.33,.95]],parcel=group(room,0,.53,0)
round(parcel,0xcf7641,0,0,0,1.29,.98,1.25);round(parcel,gold,0,.45,0,1.35,.18,1.32);box(parcel,pink,0,0,0,.22,1.11,1.34)
for(let k of [-1,1])ball(parcel,pink,k*.23,.68,0,.29,.14,.13).rotation.z=k*.41
function unpack(){let i=items.length;if(i>=6)return
let [x,z]=positions[i],m=group(room,x,.09,z);items.push(m);m.userData.radius=[.76,.48,.32,.3,.47,.36][i]
if(!i){round(m,wood,0,.24,0,1.49,.43,2.48);round(m,white,0,.55,0,1.5,.33,2.43);round(m,lilac,0,.74,.36,1.53,.32,1.68);round(m,pink,0,.93,-1.16,1.58,1.65,.22);round(m,cream,0,.81,-.79,1.18,.37,.62);for(let j=0;j<3;j++)ball(m,white,0,.9,j*.43,.1,.04,.1)}
if(i===1){disc(m,wood,0,.46,0,.15,.85);disc(m,cream,0,.86,0,.68,.16);disc(m,pink,.2,1,0,.13,.2)}
if(i===2){disc(m,white,0,.29,0,.33,.58);for(let j=0;j<8;j++)ball(m,0x37aa70,.3*Math.cos(j),.9,.3*Math.sin(j),.18,.54,.19).rotation.z=-.6*Math.cos(j)}
if(i===3){disc(m,gold,0,.09,0,.31,.13);disc(m,wood,0,.73,0,.04,1.35);mesh(m,new T.CylinderGeometry(.24,.44,.58,12),gold,0,1.56,0);add(m,new T.PointLight(0xffa85a,2.4,3),0,1.21,0)}
if(i===4){ball(m,0x3da8a1,0,.4,0,.64,.43,.62);ball(m,aqua,0,.79,.39,.63,.62,.33);ball(m,cream,0,.71,-.11,.49,.16,.45)}
if(i===5)puppy(m).scale.setScalar(.51)
burst(m.getWorldPosition(V()),gold);hit(i);parcel.visible=items.length<6;update()}
function update(){stat('Unpacked '+items.length+' / 6',items.length/6);hint(parcel.visible?'Tap the gift • Drag furniture':'Drag to move • Tap to rotate')
controls([parcel.visible?'Open '+names[items.length]:'Finish','↻ View','Paint'],i=>{if(!i){if(parcel.visible)unpack();else end('Home sweet home!','Your tiny studio is complete.')}else if(i===1)angle+=pi/2;else{theme++;walls.forEach((w,j)=>w.children[0].material=mats.get([pink,aqua,lilac,cream][(theme+j)%4]))}})}
down=e=>{let m=pick(e,[...(parcel.visible?[parcel]:[]),...items]);if(m===parcel)return unpack();selected=m;if(m){offset=m.position.clone().sub(room.worldToLocal(plane(e)));m.userData.origin=m.position.clone();m.position.y=.33;tone()}}
move=e=>{if(!selected)return;let p=room.worldToLocal(plane(e)).add(offset),r=2.4-selected.userData.radius;selected.position.set(clamp(p.x,-r,r),.33,clamp(p.z,-r,r))}
up=()=>{if(selected){selected.position.y=.09;if(items.some(m=>m!==selected&&m.position.distanceTo(selected.position)<(m.userData.radius+selected.userData.radius)*.87)){selected.position.copy(selected.userData.origin);note('That spot is taken')}else if(selected.position.distanceTo(selected.userData.origin)<.08)selected.rotation.y+=pi/2;tone(400,110);selected=null}}
tick=dt=>{room.rotation.y=mix(room.rotation.y,angle,dt*8);walls.forEach((w,i)=>w.visible=Math.cos(room.rotation.y+i*pi/2)>-.18);parcel.position.y=.66+.078*Math.sin(time*4);parcel.rotation.y=.16*Math.sin(time*2)}
update()
