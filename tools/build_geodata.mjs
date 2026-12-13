import { assetNotes } from './asset_notes.mjs'
import { createServer } from 'vite'
import fs from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},appType:'custom',optimizeDeps:{noDiscovery:true}})
try {
 const load=path=>server.ssrLoadModule('/src/'+path+'.ts')
 const {BUILDING_REGISTRY:sites}=await load('data/buildingRegistry')
 const {CAMPUS_ROADS,getBuildingEntryPoint}=await load('data/roadNetwork')
 const {metersToWgs84,CAMPUS_ORIGIN_GCJ02,CAMPUS_ORIGIN_WGS84}=await load('gis/coordinates')
 const {dormPlans,bRanges,shore,lagoon,islet,upstream,inlet,outfall,culvert,boya,placements}=await load('data/campusSurvey')
 const lonlat=([x,z])=>{
   const p=metersToWgs84(x,z)
   if(!Number.isFinite(p.lng+p.lat))throw new Error('non-finite point')
   return [+p.lng.toFixed(7),+p.lat.toFixed(7)]
 }
 const project=(x,z,r,points)=>points.map(([u,v])=>[x+u*Math.cos(r)+v*Math.sin(r),z-u*Math.sin(r)+v*Math.cos(r)])
 function ring(points,hole=false){
   const list=points.map(lonlat)
   const area=list.reduce((s,[x,y],i)=>s+x*list[(i+1)%list.length][1]-y*list[(i+1)%list.length][0],0)
   if((area<0)!==hole)list.reverse()
   return [...list,list[0]]
 }
 const feature=(id,props,type,coordinates)=>({type:'Feature',id,properties:{id,confidence:'ESTIMATED',...props},geometry:{type,coordinates}})
 const line=(id,p,points)=>feature(id,p,'LineString',points.map(lonlat))
 const poly=(id,p,points,hole)=>feature(id,p,'Polygon',hole?[ring(points),ring(hole,true)]:[ring(points)])
 const rect=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]
 const bridges=[
   line('boya-bridge',{name:'博雅桥'},[[boya.west,boya.z],[boya.east,boya.z]]),
   ...['julan-bridge','zhonghuan-overpass','east-zhonghuan-overpass'].map(k=>
     line(k,{name:sites.find(b=>b.id===k).name},project(...placements[k],k==='julan-bridge'?[[-11,0],[11,0]]:[[0,-22],[0,22]])))
 ]
 const waterways=[
   poly('zhishan-lake',{name:'至善湖（范围估算）'},shore,islet),
   poly('east-bay',{name:'东侧水湾（暂称）'},lagoon),
   ...[upstream,inlet,outfall,culvert].map((path,i)=>line('channel-'+i,{segment:['菊兰段','入湖段','西北段','地下走向假设'][i],covered:i===3},path))
 ]
 const roads=CAMPUS_ROADS.map(r=>line(r.id,{name:r.name,width:r.width,kind:r.type,...(r.id==='culture-gallery-walk'?{site:'culture-gallery',levels:2}:{})},r.points))
 const buildings=[],landuse=[],landmarks=[]
 for(const b of sites){
   const {x,z}=b.meterPos,{length,width,height,floors}=b.dimensions
   const props={name:b.name,height,floors,rotationY:b.rotationY,zone:b.zone}
   landmarks.push(feature(b.id+'-poi',{...props,site:b.id,originalGcj02:b.originalPoi},'Point',lonlat([x,z])))
   if(b.id==='culture-gallery'||bridges.some(f=>f.id===b.id)||['heyiwei-stream','zhishan-lake'].includes(b.id))continue
   if(dormPlans[b.id]){
     for(const [number,cx,cz,r,shape] of dormPlans[b.id]){
       const outline=shape==='bar'?rect(54,15):[[-21,-26.84],[21,-26.84],[21,26.84],[8.7,26.84],[8.7,-11.78],[-8.7,-11.78],[-8.7,26.84],[-21,26.84]]
       buildings.push(poly(b.id+'-'+number,{...props,shape,name:b.shortName.slice(0,2)+number+'栋',rotationY:r,designation2018:bRanges[b.id],floors:7,height:shape==='bar'?24.5:24.87},project(cx,cz,r,outline)))
     }
     continue
   }
   const region=b.zone==='living_dorm'||['north-stadium','sports-courts'].includes(b.id)
   let outline=rect(length,width)
   if(b.id==='library-main')outline=[...Array.from({length:41},(_,i)=>[-72*Math.cos(i*Math.PI/40),16-72*Math.sin(i*Math.PI/40)]),
     [71,32],[69,32],[69,77],[41,77],[41,33],[21,33],[21,17],[-21,17],[-21,33],[-71,33]]
   ;(region?landuse:buildings).push(poly(b.id,{...props,shape:b.id==='library-main'?'simplified shell':'model envelope'},project(x,z,b.rotationY,outline)))
 }
 const save=(file,data)=>fs.writeFile('public/geo/'+file,JSON.stringify(data,null,2)+'\n')
 const layers={roads,bridges,waterways,buildings,landuse,landmarks}
 for(const [key,features] of Object.entries({...layers,gzhu_campus:Object.values(layers).flat()})){
   if(new Set(features.map(f=>f.id)).size!==features.length)throw Error('duplicate id in '+key)
   await save(key+'.geojson',{type:'FeatureCollection',name:key,features})
   console.log(key,features.length)
 }
 await save('sources.json',{origin:{gcj02:CAMPUS_ORIGIN_GCJ02,wgs84:CAMPUS_ORIGIN_WGS84},coordinates:'WGS84 [longitude,latitude], approximate conversion from local metres',
   status:'ESTIMATED',scope:'Simplified model envelopes and best-effort alignments, not cadastral or surveyed boundaries.',
   inputs:['src/data/buildingRegistry.ts','src/data/campusSurvey.ts','src/data/roadNetwork.ts'],references:'docs/RESEARCH_SOURCES.md',
   referenceLinks:['https://hqfwch.gzhu.edu.cn/fwzx1/xydt.htm','https://www.gzhu.edu.cn/xxgk/xyfj.htm','https://ghzyj.gz.gov.cn/attachment/7/7483/7483653/9279985.pdf']})
 await fs.writeFile('docs/ASSETS.md',assetNotes(sites,getBuildingEntryPoint))
} finally {await server.close()}
