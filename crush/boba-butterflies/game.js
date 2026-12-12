//["Boba Butterflies","#a2523b","#fff4a1","Drag the cup under falling pearls"]
const cast=["Ari",6498092,16431766,3782579,3], story=[["Boba after class?","Berry tea","Mint tea","Extra strawberries!","Fresh mint coming up.","Berry was a good call.","That smells so fresh."],["Pick the toppings?","Double pearls","Light pearls","Big scoop it is.","Just a few then.","That was a mouthful!","Perfect balance."],["Where should we sit?","By the window","Under the tree","Best sunset seats.","I packed a picnic.","Cool","Cool"]], finale=["Two cups and a sunset for two.","Your favorite table is waiting."]
setup=()=>{
look(2,18)
let cup=group(0,-3.3,0),n=0,items=[],nextAt=0
obj(disc,choice?mint:pink,0,0,0,.96,1.8,.96,cup)
obj(disc,ink,0,.95,0,1.12,.13,1.12,cup);obj(ball,white,0,0,.96,.42,.42,.06,cup)
for(let s of [-1,1])obj(ball,ink,s*.16,.05,1.01,.05,.08,.04,cup)
down=drag=x=>cup.position.x=clamp((x/W-.5)*8,-3,3)
tick=dt=>{
 if(t>=nextAt){let m=obj(ball,rand()<.5?ink:gold,rand()*5.8-2.9,4,0,.39);items.push(m);nextAt=t+.58-chapter*.065}
 for(let m of [...items]){m.position.y-=dt*(4.6+chapter)
 if(m.position.y< -2){scene.remove(m);items.shift()
 if(Math.abs(m.position.x-cup.position.x)<1.24){n++;hit(m.position,3,'POP ×'+n,choice?mint:pink);if(n===8+chapter*2)return clearRound()}else miss('Slide under it')}}
 meter(n,8+chapter*2)}
}
