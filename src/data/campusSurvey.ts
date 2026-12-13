import { galleryAnchor, galleryEntry, galleryAim } from './cultureGallery';
// Approximate, hand-modelled local metres, +Z south. See docs/RESEARCH_SOURCES.md.
// The original POI is retained separately. Feature centres are not entrances.
export type XZ = [number, number];
export const placements: Record<string, [number, number, number]> = {
  'culture-gallery': [...galleryAnchor,0],
  'library-main': [0,0,0], 'library-annex': [88,63,0],
  'zhishan-lake': [-109,-37,0], 'dexin-pavilion': [-143,-17,0],
  'boya-bridge': [-122,-5,0], 'motto-tower': [-80,92,0],
  'gymnasium': [0,-288,0], 'north-stadium': [0,-503,0],
  'sports-courts': [139,-478,0], 'innovation-bldg': [-260,38,0],
  'science-north': [-346,-34,0], 'science-south': [-346,108,0],
  'science-lab': [-206,312,0], 'electronic-info': [-348,238,0],
  'engineering-complex': [-285,-242,-0.5],
  'admin-west': [-91,250,0], 'admin-east': [94,250,0],
  'zhonghuan-overpass': [139,-4,-1.17],
  'east-zhonghuan-overpass': [408,130,-0.09],
  'xue4-gate': [240,-342,-.85],
  'commercial-center': [240,-84,-1.32],
  'juyuan-dorms': [355,-316,0], 'juyuan-canteen': [332,-212,-.85],
  'lanyuan-dorms': [490,-211,0], 'lanyuan-canteen': [581,-207,-.68],
  'graduate-dorms': [168,-453,0], 'rongxuan-apartments': [636,-92,0],
  'heyiwei-stream': [404,-220,0], 'julan-bridge': [404,-220,-.65],
  'zhuyuan-dorms': [394,18,0], 'meiyuan-dorms': [655,50,0],
  'meiyuan-canteen': [786,31,0], 'campus-clinic': [466,-49,-.32],
  'parcel-stations': [451,-391,-.45], 'central-parcel-station': [513,-68,-.28],
  'wenqing':[201,285,0], 'wenxin':[315,285,0], 'wenjun-west': [251,194,0], 'wenjun-east': [349,194,0],
  'wenyuan': [162,190,0], 'wenji': [483,202,0], 'arts-music': [669,257,0]
};
export const entries: Record<string, XZ> = {
  'culture-gallery': galleryEntry,
  'main-gate':[38,481], 'electronic-info':[-295,258], 'engineering-complex':[-246,-183],
  'library-main':[0,99], 'library-annex':[83,89], 'zhishan-lake':[-85,-5],
  'motto-tower':[-62,92], 'dexin-pavilion':[-143,-11], 'boya-bridge':[-84,-5],
  'juyuan-canteen':[367,-192], 'lanyuan-canteen':[606,-169],
  'julan-bridge':[393,-228], 'heyiwei-stream':[396,-242],
  'graduate-dorms':[203,-400], 'xue4-gate':[235,-335],
  'commercial-center':[194,-42], 'campus-clinic':[480,-27],
  'zhonghuan-overpass':[113,7], 'east-zhonghuan-overpass':[406,155],
  'north-stadium':[0,-400], 'gymnasium':[58,-286],
  'innovation-bldg':[-203,38], 'science-south':[-290,110],
  'science-north':[-291,-34], 'rongxuan-apartments':[619,-38]
};

// Long axes and court openings follow the fan-shaped blocks on the school map.
// A single residential bar has no implied courtyard or guessed B number.
type Block = [number, number, number, number, 'court'|'bar'];
// Historic designation ranges in the university's 2018 admissions guide.
export const bRanges:Record<string,string>={
  'meiyuan-dorms':'B1–B10','zhuyuan-dorms':'B11–B15',
  'lanyuan-dorms':'B16–B20','juyuan-dorms':'B21–B25'
};
export const dormPlans: Record<string, Block[]> = {
  'juyuan-dorms': [[1,277,-277,-.86,'bar'],[2,374,-269,-.82,'court'],
    [3,320,-320,2.32,'court'],[4,425,-316,-.82,'court'],[5,371,-367,2.32,'court']],
  'lanyuan-dorms': [[1,506,-113,-2.09,'court'],[2,434,-155,1.03,'court'],
    [3,541,-160,-.58,'bar'],[4,477,-214,.89,'court'],[5,523,-268,.86,'court']],
  'zhuyuan-dorms': [[1,427,75,-1.71,'court'],[2,351,66,1.42,'court'],
    [3,439,9,-1.79,'court'],[4,362,-7,1.36,'court'],[5,382,-82,1.24,'court']],
  'meiyuan-dorms': [[1,770,115,-.08,'bar'],[2,702,103,-1.64,'court'],
    [3,634,98,-1.64,'court'],[4,562,94,1.5,'court'],[5,710,49,-.07,'bar'],
    [6,638,44,-.08,'bar'],[7,570,40,-.08,'bar'],[8,718,0,1.51,'court'],
    [9,643,-5,-1.64,'court'],[10,574,-10,1.45,'court']]
};

// A group centroid can face a service wall or an empty lawn. Start at
// the open end of a courtyard, looking toward its central stair instead.
export const walkTargets: Record<string, XZ> = { 'culture-gallery': galleryAim };
for (const [id, blockNumber] of Object.entries({
  'juyuan-dorms':2, 'lanyuan-dorms':4, 'zhuyuan-dorms':3, 'meiyuan-dorms':2
})) {
  const [,x,z,r] = dormPlans[id].find(([n]) => n === blockNumber)!;
  entries[id] = [x+23.8*Math.sin(r), z+23.8*Math.cos(r)];
  walkTargets[id] = [x,z];
}

// Simplified boundary, guided by the school map and oblique aerial photos.
// Keep the north island out of the open-water polygon for collision tests.
export const shore: XZ[] = [
  [-93,12],[-98,-8],[-91,-37],[-76,-61],[-62,-76],[-36,-81],
  [-10,-76],[17,-80],[41,-65],[73,-58],[88,-47],[85,-94],
  [88,-123],[78,-140],[56,-145],[48,-174],[23,-175],
  [-3,-171],[-37,-177],[-54,-202],[-74,-207],[-80,-188],
  [-78,-160],[-83,-134],[-102,-99],[-121,-78],[-113,-64],
  [-120,-47],[-132,-23],[-147,-13],[-161,0],[-150,10],
  [-141,25],[-143,51],[-151,72],[-145,96],[-141,123],
  [-122,140],[-93,136],[-75,130],[-52,136],[-34,128],
  [-27,108],[-47,106],[-76,117],[-102,109],[-106,86],
  [-95,70],[-70,60],[-52,52],[-64,47],[-89,48]
];
export const islet: XZ[] = [[-23,-128],[-12,-148],[10,-150],[22,-139],[19,-114],[5,-103],[-16,-111]];
export const lagoon: XZ[] = [[96,14],[111,31],[127,51],[146,70],[135,84],[117,91],[96,114],[57,128],[28,116],[62,107],[110,84],[116,65],[108,45]];
export const upstream: XZ[] = [[514,-351],[483,-337],[454,-298],[431,-264],[404,-220],[390,-191],[376,-159]];
export const inlet: XZ[] = [[100,-115],[88,-117],[78,-119]];
export const culvert: XZ[] = [[376,-159],[334,-135],[313,-89],[255,-103],[100,-115]];
export const outfall: XZ[] = [[-62,-194],[-89,-216],[-114,-246],[-132,-296],[-161,-336],[-203,-387],[-255,-444],[-290,-474]];
export const island: XZ[] = [[-605,-198],[-460,-267],[-290,-474],[-170,-642],[12,-974],[308,-1530],[980,-2700],[3100,-2750],[3150,250],[1630,435],[1110,564],[716,562],[411,534],[85,548],[-293,590],[-741,566],[-837,420],[-810,-96]];
export function inside(x:number,z:number, ring:XZ[]) {
  let hit = false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i], [c,d]=ring[j];
    if ((b>z)!==(d>z) && x < a+(c-a)*(z-b)/(d-b)) hit=!hit;
  }
  return hit;
}
export const inLake = (x:number,z:number) => (inside(x,z,shore)&&!inside(x,z,islet))||inside(x,z,lagoon);
export const boya = {west:-156,east:-88,z:-5};
export function bridgeHeight(t:number) {
  const u=Math.min(1,Math.max(0,(t-.16)/.68));
  return .76+1.72*(4*u*(1-u));
}
