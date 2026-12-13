import {galleryEnds,stairRun} from '../data/cultureGallery';
import * as THREE from 'three';
import { CAMPUS_ROADS, getBuildingEntryPoint } from '../data/roadNetwork';
import { placements, XZ, shore, lagoon, islet, upstream, outfall } from '../data/campusSurvey';
import { CollisionWorld, overpasses, surfaceY, waterAt } from './collisionWorld';

export interface RouteSolution {
  fromBuildingId: string;
  toBuildingId: string;
  points: THREE.Vector3[];
  distanceMeters: number;
  walkMinutes: number;
  passesBoyaBridge: boolean;
}

// Two-metre grid, built lazily from the same walls, shoreline and roads as the scene.
// Bridge ramps above a road are separate graph edges rather than ground cells.
const W=675,H=560,N=W*H;
const X=(n:number)=>n%W*2-452;
const Z=(n:number)=>Math.floor(n/W)*2-630;
const cell=(x:number,z:number)=>Math.round((x+452)/2)+Math.round((z+630)/2)*W;
const cache=new WeakMap<CollisionWorld,ReturnType<typeof buildGrid>>();

function buildGrid(world:CollisionWorld) {
  const cost=new Uint8Array(N).fill(5);
  const links=new Map<number,{to:number; via:THREE.Vector3[]}>();
  function scan(points:XZ[],margin:number,fn:(n:number,x:number,z:number)=>void){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    const x0=Math.max(-452,Math.floor((Math.min(...xs)-margin)/2)*2);
    const z0=Math.max(-630,Math.floor((Math.min(...zs)-margin)/2)*2);
    const x1=Math.min(895,Math.max(...xs)+margin),z1=Math.min(488,Math.max(...zs)+margin);
    for(let z=z0;z<=z1;z+=2)for(let x=x0;x<=x1;x+=2)fn(cell(x,z),x,z);
  }
  for(const r of CAMPUS_ROADS){
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],u=b[0]-a[0],v=b[1]-a[1];
      const w=r.width/2+(r.sidewalkWidth??0);
      scan([a,b],w,(n,x,z)=>{
        const t=THREE.MathUtils.clamp(((x-a[0])*u+(z-a[1])*v)/(u*u+v*v||1),0,1);
        const d=Math.hypot(x-a[0]-t*u,z-a[1]-t*v);
        if(d<=w)cost[n]=Math.min(cost[n],d<r.width/2 && r.width>9?3:1);
        if(r.id==='middle-ring-west' && d<16)cost[n]=0;
      });
    }
  }
  for(const points of [shore,lagoon,islet,upstream,outfall]){
    scan(points,7,(n,x,z)=>{
      if(surfaceY(x,z)!==null)cost[n]=1;
      else if(waterAt(x,z))cost[n]=0;
    });
  }
  for(const c of world.colliders){
    if(c.isWalkableDeck && c.maxY>1)continue;
    const co=Math.cos(c.rotY),si=Math.sin(c.rotY);
    scan([[c.cx,c.cz]],Math.hypot(c.halfW,c.halfD)+2,(n,x,z)=>{
      const dx=x-c.cx,dz=z-c.cz;
      if(Math.abs(dx*co-dz*si)<c.halfW+.8 && Math.abs(dx*si+dz*co)<c.halfD+.8)
        cost[n]=c.isWalkableDeck?1:0;
    });
  }
  // Route guidance stays on the ground floor, clear of the staircase backs.
  for(const [x,z] of galleryEnds){
    scan([[x,z],[x+stairRun,z]],3.3, (n,px)=>{
      if(px>=x-.5 && px<=x+stairRun)cost[n]=0;
    });
  }
  for(const id of overpasses){
    const [x,z,r]=placements[id],end=id===overpasses[0]?22:21;
    const path=[-1,1].map(sign=>[[4.5,end,.25],[4.5,9,6.7],[0,9,6.7]].map(([u,v,h])=>
      new THREE.Vector3(x+sign*(u*Math.cos(r)+v*Math.sin(r)),h,z+sign*(v*Math.cos(r)-u*Math.sin(r)))));
    const [a,b]=path.map(p=>cell(p[0].x,p[0].z));
    const via=[...path[0],...path[1].reverse()];
    links.set(a,{to:b,via});
    links.set(b,{to:a,via:[...via].reverse()});
    cost[a]=cost[b]=1;
  }
  return {cost,links};
}

// Binary min-heap for A*. Duplicate entries are discarded on expansion.
class Frontier {
  heap:{n:number;f:number}[]=[];
  push(n:number,f:number){
    const h=this.heap;
    let i=h.length;
    while(i>0 && h[(i-1)>>1].f>f){h[i]=h[(i-1)>>1];i=(i-1)>>1;}
    h[i]={n,f};
  }
  pop(){
    const h=this.heap, top=h[0],last=h.pop()!;
    if(h.length){
      let i=0;
      while(2*i+1<h.length){
        let j=i*2+1;
        if(h[j+1]?.f<h[j].f)j++;
        if(last.f<=h[j].f)break;
        h[i]=h[j]; i=j;
      }
      h[i]=last;
    }
    return top.n;
  }
}

export function computeCampusRoute(fromBuildingId:string,toBuildingId:string,world:CollisionWorld):RouteSolution|null{
  const grid=cache.get(world)??buildGrid(world);
  cache.set(world,grid);
  const {cost,links}=grid;
  function nearest(id:string) {
    const p=getBuildingEntryPoint(id);
    if(!p)return -1;
    let best=-1,dist=Infinity;
    for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){
      const n=cell(p.x,p.z)+i+j*W;
      const d=Math.hypot(X(n)-p.x,Z(n)-p.z);
      if(cost[n] && d<dist){best=n;dist=d;}
    }
    return best;
  }
  const start=nearest(fromBuildingId),end=nearest(toBuildingId);
  if(start<0||end<0)return null;
  const parent=new Int32Array(N).fill(-1),g=new Float64Array(N).fill(Infinity),closed=new Uint8Array(N);
  const queue=new Frontier();
  g[start]=0;
  queue.push(start,0);
  while(queue.heap.length){
    const n=queue.pop();
    if(n===end)break;
    if(closed[n])continue;
    closed[n]=1;
    const relax=(m:number,d:number)=>{
      if(!cost[m]||closed[m]||g[n]+d>=g[m])return;
      parent[m]=n;
      g[m]=g[n]+d;
      queue.push(m,g[m]+Math.hypot(X(m)-X(end),Z(m)-Z(end)));
    };
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      if((!i&&!j)||n%W+i<0||n%W+i>=W)continue;
      if(i&&j&&(!cost[n+i]||!cost[n+j*W]))continue;
      const m=n+i+j*W;
      relax(m,(i&&j?Math.SQRT2:1)*(cost[n]+cost[m]));
    }
    const link=links.get(n);
    if(link)relax(link.to,58);
  }
  if(!Number.isFinite(g[end]))return null;
  const chain:number[]=[];
  for(let n=end;n>=0;n=parent[n])chain.push(n);
  const points:THREE.Vector3[]=[];
  let passesBoyaBridge=false;
  for(const n of chain.reverse()){
    const link=links.get(parent[n]);
    if(link?.to===n)points.push(...link.via);
    const x=X(n),z=Z(n);
    if(x<=-115&&x>=-130&&Math.abs(z+5)<2.3)passesBoyaBridge=true;
    points.push(new THREE.Vector3(x,(surfaceY(x,z)??.1)+.36,z));
  }
  const distanceMeters=Math.round(points.slice(1).reduce((s,p,i)=>s+p.distanceTo(points[i]),0));
  return {fromBuildingId,toBuildingId,points,distanceMeters,walkMinutes:Math.max(1,Math.round(distanceMeters/78)),passesBoyaBridge};
}
