//["Love Locks","#7044b8","#ffd478","Swipe the cube • Tap glowing hearts"]
const cast=["Robin",3480377,12150595,12290815,9], story=[["Open my puzzle box?","Gold key","Silver key","Gold looks lucky.","Try the silver one.","It fits!","You found a clue."],["What is inside?","A secret note","A lucky charm","Read it with me.","Shake the box!","You saw my handwriting.","Hear that jingle?"],["One final secret?","Tell me now","Surprise me","I like spending time with you.","One more twist.","Cool","Cool"]], finale=["You unlocked an invitation for two.","Matching charms for good luck."]
setup=()=>{
look(2,15)
let cube=group(0,0,0),buttons=[],n=0,x0,rot
obj(box,ink,0,0,0,3.84,3.84,3.84,cube)
for(let j=0;j<4;j++){
 let face=group(0,0,0);cube.add(face);face.rotation.y=j*pi/2
 for(let k=0;k<9;k++)obj(box,[0xbd63f0,0x317ad7,0xf35996,0x338787][j],(k%3-1)*1.27,(Math.floor(k/3)-1)*1.27,1.94,1.18,1.18,.17,face)
 let m=heart(0,0,2.14,choice?white:gold,1.17);face.add(m);buttons.push(m)
}
let order=[0,1,2,3,1,0,3,2].slice(0,4+chapter*2)
function show(){buttons.forEach((o,j)=>o.visible=j===order[n]);tip('Swipe to turn • Tap the '+(choice?'white':'gold')+' heart')}
show()
down=x=>{x0=x;rot=cube.rotation.y}
drag=x=>cube.rotation.y=rot+(x-x0)/W*4
up=(x,y)=>{
 let g=buttons[order[n]]
 if(Math.abs(x-x0)>W*.05){cube.rotation.y=Math.round(cube.rotation.y/(pi/2))*pi/2;note(270);return}
 if(g.getWorldPosition(V()).z<1.65||distance(x,y,g)>W*.15)return miss('Turn the box')
 hit(g.getWorldPosition(V()),6,'Unlocked!',gold);if(++n===order.length)return clearRound();show()
}
tick=()=>{cube.rotation.x=.14*Math.sin(t);meter(n,order.length)}
}
