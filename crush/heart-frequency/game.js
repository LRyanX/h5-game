//["Heart Frequency","#5944bc","#6cfdea","Tap a lane as its heart hits the line"]
const cast=["Jules",2104647,10113849,8547327,2], story=[["Make a playlist with me?","Dance pop","Lo-fi","Turn it up!","Soft beats first.","Love that energy.","That was cozy."],["What should we call it?","You + Me","Bus Rides","I was hoping for that.","Window seat is yours.","Our song is on!","This is my stop."],["One last track?","Duet","Solo","Take the high notes.","Show me your solo.","Cool","Cool"]], finale=["Your duet is on repeat.","A playlist for the long way home."]
setup=()=>{
look(11,14,-1)
bpm=112+chapter*10-choice*8
let gap=60/bpm,seq=[1,0,2,1,2,0,1,1,0,2,1,2].slice(0,8+chapter*2),i=0,keys=[],tiles=[],colors=[pink,mint,gold],hits=0,origin=t+1
for(let j=0;j<3;j++){let x=2*(j-1);obj(box,ink,x,-.38,-3,1.93,.55,16);keys.push(obj(box,colors[j],x,0,4,1.88,.27,1.48))}
obj(box,white,0,.27,3.15,6,.1,.1)
for(let j of seq)tiles.push(heart((j-1)*2,.55,-15,colors[j],1.27))
function step(){tiles[i++].visible=false;if(i===seq.length){if(hits>=Math.ceil(i*.55))return clearRound();i=0;hits=0;origin=t+1;pop('Retry • Feel the beat')}}
down=(x,y)=>{let lane=clamp(Math.round(plane(x,screen(keys[1])[1]).x/2)+1,0,2)
 if(lane===seq[i]&&Math.abs(t-origin-i*gap)<.25){hits++;hit(tiles[i].position,6,'SYNC!',colors[lane],[440,554,659][lane]);step()}else miss('Watch the line')}
tick=()=>{meter(hits,seq.length);for(let j=i;j<seq.length;j++){let m=tiles[j];m.position.z=3.15+(t-origin-j*gap)*8;m.visible=m.position.z>-11}
 if(t>origin+i*gap+.25){miss('Late');step()}}
}
