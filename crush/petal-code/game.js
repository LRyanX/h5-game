//["Petal Code","#568038","#fff9a8","Remember the blooms • Tap in order"]
const cast=["June",6433814,16039316,16740496,7], story=[["Help me pick flowers?","Roses","Daisies","Follow the red petals.","White petals first.","These smell sweet.","Sunshine in a vase!"],["Choose a ribbon?","Red satin","Blue silk","Red suits you.","Blue like the sky.","Nice bow!","Perfect knot."],["Write the card?","Thinking of you","Have a great day","That made me blush.","You made my day.","Cool","Cool"]], finale=["A bouquet and a handwritten invitation.","A bright surprise at your desk."]
setup=()=>{
look(17,11)
let flowers=[],seq=[],n=0,play=0,tempo=.68+choice*.09
for(let j=0;j<5;j++){
 let a=pi*.4*j,g=group(2.65*Math.sin(a),0,-3*Math.cos(a))
 for(let k=0;k<6;k++)obj(ball,choice?white:pink,Math.sin(k*pi/3)*.61,0,Math.cos(k*pi/3)*.61,.43,.22,.42,g)
 obj(ball,gold,0,.15,0,.44,.39,.44,g);flowers.push(g)
}
for(let j=0;j<3+chapter;j++){let a=Math.floor(rand()*5);seq.push(seq.at(-1)===a?(a+1)%5:a)}
let prev=-1
down=(x,y)=>{
 if(play<seq.length*tempo)return
 let j=flowers.findIndex(g=>distance(x,y,g)<W*.13);if(j<0)return
 if(j!==seq[n]){n=0;play=0;prev=-1;return miss('Watch again')}
 hit(flowers[j].position,7,'Bloom!',gold,392+j*80);flowers[j].scale.setScalar(1.45)
 if(++n===seq.length)clearRound()
}
tick=dt=>{
 play+=dt
 let a=Math.floor(play/tempo)
 if(a!==prev){prev=a;tip(a<seq.length?'Watch the order…':'Your turn • Tap in order');if(a<seq.length)note(392+seq[a]*80,.48,.32,'triangle')}
 flowers.forEach((g,j)=>{let active=seq[a]===j;g.position.y=active?.85:0;g.rotation.y+=dt*.5;g.scale.lerp(V(1,1,1).multiplyScalar(active?1.38:1),.36)})
 meter(n,seq.length)}
}
