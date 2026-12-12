//["Plush Crush","#cc4282","#ffe08c","Tap when the claw is over a bunny"]
const cast=["Rae",5449035,16763027,16737435,1], story=[["Help me win a plush?","The pink one!","Mint, please","Pink is very you.","Mint it is.","It matches your shoes!","Mint looks good on you."],["Name our bunny?","Cupid","Pickles","That sounds like a hint.","Pickles is perfect.","Cupid needs a buddy.","Pickles needs a pal."],["Where to next?","Photo booth","Bonus round","Save me a frame.","I found more tokens.","Cool","Cool"]], finale=["Two plushies, one very cute photo.","A new arcade tradition."]
setup=()=>{
look(5,18)
obj(box,ink,0,-2.7,0,8,.6,5)
for(let s of [-1,1])obj(box,accent,s*3.9,0,0,.12,7,5)
obj(box,accent,0,3.55,0,8,.18,1)
let claw=group(0,1.4,0),toys=[],drop=0,grab,n=0
obj(disc,white,0,2,0,.07,4,.07,claw)
for(let s of [-1,1])obj(box,gold,.47*s,-.38,0,.16,1,.22,claw).rotation.z=s*.34
for(let j=0;j<4;j++){let o=face((j-1.5)*1.77,-1.76,0,choice?mint:pink);o.scale.setScalar(1.36);toys.push(o)}
down=()=>{if(drop)return;drop=.01;note(620,.34,.23,'triangle',120)}
tick=dt=>{
 meter(n,4)
 if(!drop){claw.position.x=3.2*Math.sin(t*(1.52+.29*chapter));return}
 drop+=dt;claw.position.y=1.4-2.72*Math.sin(pi*Math.min(1,drop/.72))
 if(drop>.33&&grab===undefined){grab=toys.find(o=>Math.abs(o.position.x-claw.position.x)<.75)||null;if(grab)hit(grab.position,5,'Got one!');else miss('Closer!')}
 if(grab)grab.position.y=claw.position.y-.5
 if(drop>.72){if(grab){scene.remove(grab);toys=toys.filter(g=>g!==grab);n++}grab=undefined;drop=0;if(n===4)clearRound()}
}
}
