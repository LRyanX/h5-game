//["Wish Wire","#2d4194","#ffdd63","Trace from the gold star to the next"]
const cast=["Skye",12083768,16764569,5742591,4], story=[["Can you see my telescope?","Zoom in","Wide view","Look for the gold star.","Take in the whole sky.","You found it!","So many stars."],["Name our constellation?","Heartbeat","Little Fox","It looks like a pulse.","I see the tail!","It beats twice.","The fox is awake."],["What do we wish for?","Another night","A meteor","Tomorrow works for me.","Look up!","Cool","Cool"]], finale=["Another night under your own constellation.","You spotted a meteor together."]
setup=()=>{
look(0,22)
let pts=[],idx=0,outline=[]
for(let j=0;j<6+chapter*2;j++){let a=pi*2*j/(6+chapter*2)+chapter*.55;let m=obj(gem,j?white:gold,3*Math.sin(a),3.65*Math.cos(a),Math.sin(j*2)*1.7,.43,.58,.43);pts.push(m)}
for(let j=0;j<54;j++)obj(ball,white,rand()*12-6,rand()*14-7,-5,.035)
down=drag=(x,y)=>{
 if(distance(x,y,pts[idx])>W*.1)return
 let p=pts[idx];outline.push(screen(p));$('polyline').setAttribute('points',outline.join(' '));hit(p.position,3,'✦ '+(idx+1),gold)
 p.material=mats.get(white);p.scale.setScalar(.24)
 if(++idx===pts.length)return clearRound()
 pts[idx].material=mats.get(gold)
}
tick=()=>{meter(idx,pts.length);pts[idx].rotation.y=t*3;pts[idx].scale.setScalar(.52+Math.sin(t*6)*.1+choice*.045)}
}
