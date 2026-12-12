//["Paper Plane Date","#158ac0","#ffff93","Drag sideways to fly through hoops"]
const cast=["Ash",4729377,14915184,6802431,6], story=[["Can I pass you a note?","Send it!","Fold it first","Here it comes.","Folding a tiny jet.","You got my note!","That flew so far!"],["Guess what it says?","I like you","Meet at lunch","You read my mind.","Courtyard at noon.","I meant it.","Lunch was fun."],["Send a reply?","See you Friday","Nice flight!","Friday it is.","Ready for takeoff.","Cool","Cool"]], finale=["A Friday plan sealed with a paper heart.","Your glider set a school record."]
setup=()=>{
look(4,12,-6)
city(-8,-26)
let jet=group(0,0,3),rings=[],n=0
for(let s of [-1,1]){let wing=obj(new T.ConeGeometry(.52,1.9,3),choice?mint:white,.29*s,0,0,1,1,.26,jet);wing.rotation.x=-pi/2;wing.rotation.z=.32*s}
for(let j=0;j<6;j++){let m=obj(ring,j?white:gold,0,0,-j*8,1.23);m.position.x=Math.sin(j*2+chapter)*2.3;rings.push(m)}
down=drag=x=>{let v=clamp((x/W-.5)*4.9,-2.26,2.26);jet.rotation.z=(jet.position.x-v)*.27;jet.position.x=v}
tick=dt=>{
 jet.rotation.z*=.91
 for(let m of rings)m.position.z+=dt*(6+chapter)
 if(rings[0].position.z>=3){let m=rings.shift()
 if(Math.abs(m.position.x-jet.position.x)<1.16){hit(jet.position,6,'FLY ×'+(n+1),gold);n++}else miss('Aim inside')
 if(n===6+chapter)return clearRound()
 m.position.z-=48;m.position.x=rand()*4-2;m.material=mats.get(white);rings.push(m);rings[0].material=mats.get(gold)}
 meter(n,6+chapter)}
}
