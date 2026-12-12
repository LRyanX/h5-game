//["Wheel of Blush","#b14373","#fff667","Tap as the heart crosses the gold ring"]
const cast=["Kai",1582395,11956048,16747088,5], story=[["Ferris wheel pics?","Golden hour","Blue hour","Catch the warm light.","Night lights it is.","Look at that glow.","The city looks tiny."],["What pose?","Heart hands","Goofy faces","Make half a heart.","Try not to laugh!","A perfect heart!","That face!"],["Save one more shot?","Both of us","City lights","Say cheese!","Frame the skyline.","Cool","Cool"]], finale=["A photo strip with matching smiles.","City lights for your scrapbook."]
setup=()=>{
look(0,21)
city(-7,-5)
let wheel=group(0,0,0),n=0,angle=0
obj(ring,choice?mint:pink,0,0,0,3,3,3,wheel)
for(let j=0;j<8;j++){let a=pi*j/4;obj(box,white,0,0,0,.062,6,.06,wheel).rotation.z=a;obj(ball,accent,3*Math.sin(a),3*Math.cos(a),0,.21,.21,.21,wheel)}
let mark=heart(0,3,.22,pink,1.1);wheel.add(mark)
let target=obj(ring,gold,0,0,.3,.88)
function place(){angle=-pi/2-n*1.85;target.position.set(-3*Math.sin(angle),3*Math.cos(angle),.42)}
place()
down=()=>{if(Math.cos(wheel.rotation.z-angle)>.91){hit(mark.getWorldPosition(V()),8,'SNAP!',gold);n++;place();if(n===3+chapter)clearRound()}else miss('Wait for the ring')}
tick=dt=>{wheel.rotation.z-=dt*(1.48+chapter*.42);wheel.rotation.y=.38*Math.sin(t);target.position.x=-3*Math.sin(angle)*Math.cos(wheel.rotation.y);target.position.z=3*Math.sin(angle)*Math.sin(wheel.rotation.y)+.42;meter(n,3+chapter)}
}
