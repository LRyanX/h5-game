import fs from 'node:fs'
const names=['Mall Magnet','Bubble Wrap Blitz','Pancake Panic']
const blurbs=['Sweep the magnet up three sloping mall floors. Dodge the moving belts to keep your haul.','Swipe to pop the bubbles. Turn the parcel and unwrap two mystery pets.','Swipe up in the golden zone, then slide the pan to catch five flying pancakes.']
const dir=process.argv[2]
if(dir)fs.writeFileSync(dir+'/names.json',JSON.stringify(names))
for(let [i,n] of names.entries()){
let slug=n.toLowerCase().replaceAll(' ','-'),d=dir?dir+'/'+i:slug
fs.mkdirSync(d,{recursive:true})
fs.writeFileSync(d+'/README.md',n+'\n\n'+blurbs[i]+'\n\nOriginal models generated in Three.js (MIT, see LICENSE). Original instrumental from Little Days made with Sound. Serve dist over HTTP.')
const html=fs.readFileSync('shell.html','utf8').replaceAll('NAME',n).replace('INDEX',i)
if(dir)fs.writeFileSync(d+'/index.html',html)
fs.cpSync('shared',d+'/dist',{recursive:true})
fs.writeFileSync(d+'/dist/index.html',html)
fs.writeFileSync(d+'/dist/game.js',fs.readFileSync('base.js')+'\n'+fs.readFileSync(slug+'/play.js'))
}
