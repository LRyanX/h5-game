import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
const local=existsSync('vendor')
const entries=process.argv.slice(2)
const games=await Promise.all(entries.map(async key=>{
 const src=await readFile(key+'/game.js','utf8')
 const [title,bg,accent,hint]=JSON.parse(src.split('\n')[0].slice(2))
 return {key,src,title,bg,accent,hint}
}))
const shell=await readFile('shell.html','utf8'),engine=await readFile('engine.js','utf8')
for(const main of local?[games[0]]:games){
 const dir=local?'dist':main.key+'/dist'
 await mkdir(dir,{recursive:true})
 for(const f of ['three.module.js','three.core.js','LICENSE'])await copyFile((local?'':'../overseas-3d/shared/')+'vendor/'+f,dir+'/'+f)
 for(const game of local?games:[main]){
 const {key,src,title,bg,accent,hint}=game
 const menu=local&&games.length>1?'<div id="more">'+games.filter(g=>g!==game).map(g=>'<a href="./'+(g===main?'index':g.key)+'.html">'+g.title+' ↗</a>').join('')+'</div>':''
 await writeFile(dir+'/'+(game===main?'index':key)+'.html',shell.replaceAll('@TITLE',title).replaceAll('@BG',bg).replaceAll('@ACC',accent).replaceAll('@TIP',hint).replace('app.js',key+'.js').replace('</article>',menu+'</article>'))
 await writeFile(dir+'/'+key+'.js',engine+'\n'+src+'\nintro();loop(performance.now())')
 }
}
