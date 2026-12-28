import fs from 'node:fs'
const names=['Charm Spill','Pillow Dive','Sneaker Spa']
const blurbs=['Tilt a transparent bead tray by dragging left or right. Guide twelve glossy charms down the ramps into matching lanes and finish a bracelet.','Press and hold to squash a mattress. Release to launch a puppy across high and low bedroom cushions into a plush pile.','Rotate a chunky trainer, pressure wash the upper and tread, spray a fresh finish, peel the tape and take a before and after photo.']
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
