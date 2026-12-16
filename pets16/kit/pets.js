import * as T from 'three';
const sphere=new T.SphereGeometry(1,32,20);
function oval(group,mat,x,y,z,a,b,c,tilt=0){
  const o=new T.Mesh(sphere,mat);
  o.position.set(x,y,z); o.scale.set(a,b,c); o.rotation.z=tilt;
  o.castShadow=o.receiveShadow=true;group.add(o);return o;
}
export function paw(parent,size,z,mat=new T.MeshPhysicalMaterial({color:0xffe8ac,metalness:.25,clearcoat:1,roughness:.26})){
  const p=new T.Group();parent.add(p);p.scale.setScalar(size);p.position.z=z;
  oval(p,mat,0,-.3,0,.58,.45,.105);
  for(const s of [-1,1]){
    oval(p,mat,s*.26,.5,0,.21,.29,.09,-s*.2);
    oval(p,mat,s*.72,.18,0,.18,.25,.09,-s*.53);
  }
}
export function pet(head,type,r,y){
  const face=new T.Group();head.add(face);face.scale.setScalar(r);face.position.y=y;
  const fur=color=>new T.MeshPhysicalMaterial({color,roughness:.73,sheen:.65,sheenColor:0xffdfbe});
  const coat=fur({cat:0xf89138,bear:0xd68a59,bunny:0xfff8ef,mouse:0xb0a3de}[type]);
  const cream=fur(0xffefd6),pink=fur(0xff938d),tip=fur(type==='bunny'?0xd2a2e0:0x884226);
  const ink=new T.MeshPhysicalMaterial({color:0x221625,roughness:.2,clearcoat:1});
  const glint=new T.MeshBasicMaterial({color:0xffffff});
  const blob=(...args)=>oval(face,...args);
  blob(coat,0,0,0,1,.85,.85);
  for(const s of [-1,1]){
    if(type==='cat'){
      for(const inner of [false,true]){
        const ear=new T.Mesh(new T.ConeGeometry(inner?.23:.39,inner?.52:.8,24),inner?pink:coat);
        ear.position.set(s*.66,.82,inner?.21:0);ear.rotation.z=-s*.32;face.add(ear);
      }
      for(let i=0;i<2;i++)blob(tip,s*.36,.39-i*.29,-.68,.093,.21,.07,s*.83);
    } else {
      const long=type==='bunny',w=long?.24:type==='mouse'?.49:.36,h=long?.78:w;
      for(const inner of [false,true])blob(inner?pink:coat,s*(long?.47:.76),long?1.02:.68,inner?.14:0,w*(inner?.66:1),h*(inner?.78:1),inner?.09:.21,-s*.25);
    }
    blob(ink,s*.396,.044,.784,.115,.154,.078);
    blob(glint,s*.396-.032,.097,.85,.036,.042,.026);
    blob(pink,s*.585,-.167,.68,.128,.065,.047);
    blob(cream,s*.143,-.23,.802,.226,.18,.142);
  }
  blob(ink,0,-.13,.944,.105,.072,.061);
  blob(pink,0,-.389,.801,.076,.093,.052);
  blob(cream,0,-.7,0,.66,.179,.63);
  const tag=new T.MeshPhysicalMaterial({color:0xffb12a,metalness:.55,clearcoat:1,roughness:.22});
  blob(tag,0,-.775,-.609,.146,.15,.072);
}
