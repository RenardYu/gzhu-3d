import { chromium } from 'playwright-core'
import fs from 'node:fs/promises'

const output = process.argv[2] || '.run/review'
const views = {
  galleryWest: [-505,109,-196,-234,4,-108],
  galleryPool: [-30,34,-379,-197,5,-198],
  galleryBend: [-137,24,209,-246,3,157],
  galleryWalk: [-246,2.06,-42,-246,2,-89],
  galleryUpper: [-246,6.36,-78,-245,6,-100],
  galleryPassage: [-246,2.06,88,-246,2,36],
  court: [365.95,2.2,-261.5,381.3,9,-275.82],
  atrium: [181.9,3,-69.1,240,7,-84],
  southGate: [22,3.2,508,22,3,468],
  plum: [793,3,89,786,7,31],
  baseline: [65,310,620,85,8,45],
  juyuan: [352,56,-185,355,8,-296],
  lanyuan: [395,55,-226,504,9,-185],
  gate4: [205,12,-317,250,6,-346],
  pathway: [-86,2.5,-4,-143,2.8,-5],
  east: [516,185,243,564,4,10],
  commerce: [113,31,15,240,7,-84],
  field: [-180,188,-320,18,0,-420],
  front: [0,2.2,160,0,10,0],
  scenic: [-177,19,190,-56,14,38],
  arch: [-117,3,39,-117,3,-5],
  pavilion: [-143,2.7,-3.5,-143,4.9,-17],
  creek: [395,2.6,-227,437,2,-194],
  aerial: [434,265,-31,434,0,-260],
  science: [-186,2.6,38,-260,13,38],
  drive: [158,2,-196,131,4,-130],
  forecourt: [0,3,86,0,11,19],
  lake: [-67, 10, -134, 0, 10, -13],
  library: [0, 3, 134, 0, 11, 0],
  bridge: [-86, 3, -1, -122, 2, -12],
  tower: [-175, 12, 115, -80, 21, 92],
  ju: [382, 38, -227, 308, 9, -305],
  lan: [393, 23, -223, 501, 9, -282],
  gate: [140, 26, -312, 218, 7, -378],
  market: [103, 51, 16, 213, 7, -95],
  teach: [215, 55, 411, 210, 6, 276],
  sports: [48, 95, -212, 77, 10, -437],
  road: [24, 2.1, 418, 16, 2.9, 365],
  panorama: [90,490,860,145,0,25]
}
await fs.mkdir(output,{recursive:true})
await fs.writeFile(output+'/cameras.json',JSON.stringify(views,null,2))
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true})
try {
 const page=await browser.newPage({viewport:{width:1280,height:720}, deviceScaleFactor:1})
 page.on('pageerror',e=>console.error(e))
 page.on('console',m=>{if(['error','warning'].includes(m.type())) console.error(m.text().slice(-800))})
 await page.route('**/src/main.ts*',async route=>{
   const result=await route.fetch()
   await route.fulfill({response:result,body:(await result.text())+'\nwindow.campus = engine;'})
 })
 await page.goto((process.env.URL||'http://localhost:5173/')+(process.env.QUERY || ''),{timeout:90000})
 await page.waitForFunction(()=>window.campus,{},{timeout:60000})
 await page.waitForTimeout(2300)
 const stats = await page.evaluate(async (old)=>{
   const e=window.campus
   if(!old){
     e.perspCamera.position.set(65,310,620)
     e.controls.target.set(85,8,45)
     e.controls.update()
     await new Promise(r=>setTimeout(r,950))
   }
   const {scene,renderer}=window.campus
   const gl=renderer.getContext()
   const ext=gl.getExtension('WEBGL_debug_renderer_info')
   const frames=[]
   const start=performance.now()
   const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
   const samples=[],queries=[],gpuTimes=[]
   const render=renderer.render
   let nested=false
   renderer.render=function(...args) {
     if(nested)return render.apply(this,args)
     nested=true
     if(timer){
       while(queries.length && gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
         const item=queries.shift()
         if(!gl.getParameter(timer.GPU_DISJOINT_EXT))gpuTimes.push(gl.getQueryParameter(item,gl.QUERY_RESULT)/1e6)
         gl.deleteQuery(item)
       }
       const query=gl.createQuery()
       gl.beginQuery(timer.TIME_ELAPSED_EXT,query)
       queries.push(query)
     }
     const value=render.apply(this,args)
     if(timer)gl.endQuery(timer.TIME_ELAPSED_EXT)
     nested=false
     samples.push([renderer.info.render.calls,renderer.info.render.triangles])
     return value
   }
   let meshes=0,instances=0
   scene.traverse(o=>{if(o.isMesh)meshes++; if(o.isInstancedMesh)instances+=o.count})
   for(let i=0;i<65;i++)frames.push(await new Promise(resolve=>requestAnimationFrame(resolve)))
   const r=performance.getEntriesByType('resource')
   renderer.render=render
   const mean=list=>list.length?list.reduce((a,b)=>a+b,0)/list.length:null
   return {gpuMs:mean(gpuTimes),gpuSamples:gpuTimes.length,meanCalls:mean(samples.map(p=>p[0])),meanTriangles:mean(samples.map(p=>p[1])),gpu:ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),start,load:performance.getEntriesByType('navigation')[0].loadEventEnd,bytes:r.reduce((s,f)=>s+f.transferSize,0),models:r.filter(f=>f.name.endsWith('glb')).map(f=>[f.name.split('/').pop(),f.duration]), meshes,instances, memory:renderer.info.memory, render:renderer.info.render,fps:64000/(frames[64]-frames[0]),size:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
 },!!process.env.BASELINE)
 console.log(stats)
 if(!process.env.SHOTS_ONLY)await fs.writeFile(output+'/stats.json',JSON.stringify(stats,null,2))
 if(!process.env.BASELINE){
   await page.evaluate(()=>{
     const e=window.campus
     e.controls.target.set(-52,13,25)
     e.perspCamera.position.set(-181,46,181)
     e.controls.update()
   })
   await page.waitForTimeout(550)
 }
 if(!process.env.SHOTS_ONLY)await page.screenshot({path:output+'/hud.jpg',quality:88})
 if(!process.env.BASELINE)await page.evaluate(()=>window.campus.setImmersive(true))
 else await page.addStyleTag({content:'#app > :not(#canvas-container){display:none!important}'})
 for(const [name,view] of Object.entries(views)){
   if(process.argv.length>3&&!process.argv.slice(3).includes(name))continue
   await page.evaluate(v=>{
    const e=window.campus
    e.flight=null
    e.controls.target.set(...v.slice(3))
    e.perspCamera.position.set(...v.slice(0,3))
    e.controls.update()
   },view)
   await page.waitForTimeout(450)
   await page.screenshot({path:output+'/'+name+'.jpg',quality:90})
 }
}finally{await browser.close()}
