import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
const local=existsSync('vendor')
for(const key of process.argv.slice(2)){
 const dir=local?'dist':key+'/dist'
 await mkdir(dir,{recursive:true})
 for(const f of ['three.module.js','three.core.js','LICENSE'])await copyFile((local?'':'../overseas-3d/shared/')+'vendor/'+f,dir+'/'+f)
 const src=await readFile(key+'/game.js','utf8')
 const [title,bg,accent,hint]=JSON.parse(src.split('\n')[0].slice(2))
 await writeFile(dir+'/index.html',(await readFile('shell.html','utf8')).replaceAll('@TITLE',title).replaceAll('@BG',bg).replaceAll('@ACC',accent).replaceAll('@TIP',hint))
 await writeFile(dir+'/app.js',(await readFile('engine.js','utf8'))+'\n'+src+'\nloop(performance.now())')
}
