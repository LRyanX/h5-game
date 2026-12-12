//["Firefly Promise","#00766e","#fff58d","Circle the fireflies • Avoid thorns"]
const cast=["Milo",3285048,14985341,3529391,0], story=[["Meet me by the pond?","Race you there","Walk together","Catch the bright ones!","We can go slow.","You won!","I liked that walk."],["Make a wish?","Us again tomorrow","Clear skies","Saving my evening.","Look at that sky!","I saved the date.","No clouds tonight."],["One last glow?","Write our initials","Fill the jar","Two letters coming up.","Leave the lid open.","Nice!","Nice!"]], finale=["Tomorrow, same pond. Two names in lights.","A little jar of borrowed stars."]
setup=()=>{
look(19,8)
obj(disc,0x125065,0,-.3,0,4.45,.4,6.1)
let dots=[],path=[],n=0
for(let j=0;j<12;j++){
 let x=(j%3-1)*2.15,z=(Math.floor(j/3)-1.5)*2.44,g=group(x,.55,z)
 g.bad=j===[4,7,5][chapter];g.x=x
 obj(g.bad?gem:ball,g.bad?pink:gold,0,0,0,.42,.56,.42,g)
 if(g.bad){for(let a of [0,1,2])obj(box,pink,0,0,0,.13,.16,1.65,g).rotation.y=a}
 else for(let s of [-1,1])obj(ball,white,s*.41,.13,0,.3,.14,.16,g)
 dots.push(g)
}
down=(x,y)=>path=[[x,y]]
drag=(x,y)=>{path.push([x,y]);$('polyline').setAttribute('points',path.join(' '))}
up=()=>{
 $('polyline').removeAttribute('points')
 let got=dots.filter(o=>{let [x,y]=screen(o),yes=false;path.forEach(([a,b],j)=>{let [u,v]=path[(j+1)%path.length];if((b>y)!=(v>y)&&x<a+(u-a)*(y-b)/(v-b))yes=!yes});return yes})
 if(got.some(o=>o.bad))return miss('Thorn! Try a smaller loop')
 if(!got.length)return pop('Draw around the glow')
 got.forEach((o,j)=>{scene.remove(o);burst(o.position,gold,6);note(540+j*70,.24,.22,'triangle',950,j*.044)})
 dots=dots.filter(o=>!got.includes(o));n+=got.length;hit(got[0].position,got.length,'+'+got.length+' lights',gold);if(n===11)clearRound()
}
tick=()=>{meter(n,11);dots.forEach((o,j)=>{o.position.x=o.x+.35*Math.sin(t*(1.4+chapter-.3*choice)+j);o.position.y=.64+.3*Math.sin(t*3+j)})}
}
