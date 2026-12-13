import { BUILDING_MAP } from './buildingRegistry';

export type CampusRoadType =
  | 'municipal_arterial'
  | 'municipal_ring'
  | 'campus_main'
  | 'campus_loop'
  | 'concrete_lane'
  | 'campus_walkway'
  | 'warm_plaza_walk'
  | 'greenway'
  | 'pedestrian_axis';

export interface RoadPolyline {
  id: string;
  name: string;
  enName: string;
  type: CampusRoadType;
  width: number; // 车行道/步道面宽（米）
  sidewalkWidth?: number; // 单侧人行道宽度（米），默认 0
  hasMedian?: boolean;
  hasCurb?: boolean;
  isCurveSmooth?: boolean; // 是否使用平滑样条，默认 true（直线支路设 false 保持横平竖直）
  points: Array<[number, number]>; // [x_east_m, z_south_m]
}

export interface CrosswalkDef {
  x: number;
  z: number;
  width: number;  // 横跨道路宽度
  length: number; // 斑马线纵深（默认 4.8m）
  rotY: number;   // 道路走向角（弧度）
}

export interface FireLaneDef {
  x: number;
  z: number;
  width: number;
  length: number;
  rotY: number;
}

export interface SpeedBumpDef {
  x: number;
  z: number;
  width: number;
  rotY: number;
}

export interface RoadSignDef {
  x: number;
  z: number;
  rotY: number;
  roadName: string;
  enName: string;
  dirHint: string;
}

export interface BusStopDef {
  x: number;
  z: number;
  rotY: number;
  stationName: string;
  routesLabel: string;
}

/**
 * 广州大学（大学城校区）1:1 五级真实道路与连续慢行步道网络（共 54 条市政环路、校园深灰沥青主干道、浅灰水泥混凝土宿舍/后勤道、透水步砖与滨水碧道）
 * 严格区分沥青道路、水泥混凝土道路、人行透水步道与石材礼仪轴线，并确保全部标高于陆地绿地之上。
 */
export const CAMPUS_ROADS: RoadPolyline[] = [
  // ==================== 一级：大学城市政环岛干道（深灰黑沥青 + 标线 + 中央绿化隔离带） ====================
  {
    id: 'outer-ring-west',
    name: '大学城外环西路',
    enName: 'Outer Ring West Rd',
    type: 'municipal_ring',
    width: 22,
    sidewalkWidth: 3.4,
    hasMedian: true,
    hasCurb: true,
    points: [
      [-435, -555],
      [-472, -320],
      [-484, -110],
      [-476, 38],    // 西门外侧
      [-405, 222],
      [-278, 382],
      [-125, 476],
      [22, 502],     // 广大正门（外环西路230号）正前方
      [185, 504],
      [415, 482],
      [685, 432],
      [920, 355]
    ]
  },
  {
    id: 'riverside-greenway',
    name: '外环滨江骑行绿道',
    enName: 'Pearl River Greenway',
    type: 'greenway',
    width: 4.8,
    hasCurb: true,
    points: [
      [-486, -320],
      [-498, -110],
      [-490, 38],
      [-418, 228],
      [-290, 392],
      [-132, 488],
      [22, 515],
      [185, 517],
      [418, 495],
      [688, 445]
    ]
  },
  {
    id: 'middle-ring-west',
    name: '大学城中环西路',
    enName: 'Middle Ring West Rd',
    type: 'municipal_arterial',
    width: 34,
    sidewalkWidth: 3.8,
    hasMedian: true,
    hasCurb: true,
    points: [
      [-195, -555],
      [-135, -395],
      [-55, -245],
      [18, -135],
      [100.5, -33.8], // 商中过街天桥 46m 主跨正下方
      [225, 16],
      [378, 46],      // 东侧文俊—竹苑天桥正下方
      [560, 64],
      [760, 82],
      [950, 98]
    ]
  },
  {
    id: 'inner-ring-west',
    name: '大学城内环西路（星光下道）',
    enName: 'Inner Ring West / Xingguang Rd',
    type: 'municipal_ring',
    width: 20,
    sidewalkWidth: 3.2,
    hasCurb: true,
    points: [
      [285, -555],
      [465, -435],
      [655, -312],
      [835, -182],
      [955, -75]
    ]
  },

  // ==================== 二级：校园主干林荫沥青车行道（自然深灰沥青 + 立体路缘石 + 盲道人行步道） ====================
  {
    id: 'guangda-road',
    name: '大学城广大路（原南五路 · 下敷合益围涌暗涵）',
    enName: 'Guangda Ave (Nanwu Rd)',
    type: 'campus_main',
    width: 14,
    sidewalkWidth: 3.2,
    hasCurb: true,
    points: [
      [118, -56],    // 商中天桥北落地集散广场 & 学3门（商中门）口
      [146, -118],   // 广大商业中心西侧转角（与红棉路交汇口）
      [218, -145],   // 广大商业中心北门正前主干道（地下为合益围涌箱涵，外层完整优先展示沥青路面）
      [296, -167],   // 广大商中东北口与菊苑饭堂西南过街口
      [348, -175],   // 菊苑饭堂正南路口（合益围涌入地暗涵口南侧外层主路）
      [408, -144],   // 校医室西南 / 竹苑西北 / 菊兰中街交口
      [510, -148],   // 中快递驿站南 / 竹梅中街十字路口
      [605, -156],   // 兰苑饭堂正南与榕轩公寓小区正北之间核心路段！
      [685, -182],   // 榕轩公寓东北路口
      [735, -248]    // 汇入星光下道与环校东路交口
    ]
  },
  {
    id: 'hongmian-road',
    name: '红棉路（学4门 / 教4门主干道）',
    enName: 'Hongmian Rd',
    type: 'campus_main',
    width: 13,
    sidewalkWidth: 3.0,
    hasCurb: true,
    points: [
      [168, -382],   // 何世杰体育馆南广场
      [172, -359],   // 学4门（红棉东门）/ 教4门（红棉西门）/ 公交【广大站】
      [174, -295],   // 菊苑西门与室外球场群之间红棉林荫道
      [164, -202],   // 菊苑西南路口
      [146, -118],   // 与广大路平顺交汇口（广大商业中心西北侧）
      [118, -56]     // 汇入商中天桥与学3门广场
    ]
  },
  {
    id: 'shangzhong-south-road',
    name: '商中南街（学3门—学2门沿街通道）',
    enName: 'Commercial South St',
    type: 'campus_loop',
    width: 11,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [118, -56],
      [195, -10],    // 广大商中正南门骑楼广场
      [308, -14],    // 商中东南路口
      [322, 18],
      [378, 24]      // 接学2门（工行门）与东天桥北梯道
    ]
  },
  {
    id: 'campus-ring-south',
    name: '环校南路',
    enName: 'South Campus Ring Rd',
    type: 'campus_main',
    width: 12.5,
    sidewalkWidth: 3.0,
    hasCurb: true,
    points: [
      [-145, 335],
      [-45, 422],
      [22, 434],     // 正门内礼仪横街
      [95, 415],
      [165, 344],    // 文清楼南门前林荫道
      [280, 344],    // 文新楼南门前林荫道
      [442, 392],    // 文逸楼南门前林荫道
      [562, 415],    // 广州大学演艺中心正门弧形大道
      [678, 338],    // 音舞艺术楼东南侧
      [765, 225],
      [806, 142]     // 南1门（东侧校门）内广场
    ]
  },
  {
    id: 'campus-ring-west',
    name: '环校西路',
    enName: 'West Campus Ring Rd',
    type: 'campus_main',
    width: 12.5,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [-145, 335],
      [-172, 235],
      [-282, 165],
      [-404, 38],    // 西门内集散广场
      [-402, -64],   // 跨合益围涌西段出水河涌（外层优先展示路面）
      [-342, -138],
      [-332, -305],
      [-245, -378],
      [-95, -358],
      [8, -358],
      [22, -254],
      [165, -254]
    ]
  },
  {
    id: 'sports-north-loop',
    name: '环校北路（体育场馆环线）',
    enName: 'North Sports Ring Rd',
    type: 'campus_loop',
    width: 10.5,
    sidewalkWidth: 2.4,
    hasCurb: true,
    points: [
      [-245, -378],
      [-150, -542],
      [0, -545],
      [175, -528],
      [224, -472],
      [216, -405],
      [168, -382]
    ]
  },
  {
    id: 'campus-ring-east',
    name: '环校东路（学1门 / 梅苑饭堂主干道）',
    enName: 'East Campus Ring Rd',
    type: 'campus_main',
    width: 12,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [806, 142],
      [776, 62],     // 学1门（梅苑东门）与公交【广大公寓站】
      [766, -22],    // 梅苑8栋与梅苑饭堂之间林荫主干道
      [754, -148],
      [735, -248]
    ]
  },

  // ==================== 三级：教学与生活分区次级沥青车行道 ====================
  {
    id: 'teaching-north-avenue',
    name: '至善北路（教学区横贯校道）',
    enName: 'Zhishan North Ave',
    type: 'campus_loop',
    width: 11.5,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [-404, 38],
      [-295, 76],
      [-146, 86],    // 格物路与校训塔广场西南交口
      [-88, 92],     // 环绕校训塔广场南侧
      [-42, 85],     // 图书馆礼仪广场西口
      [48, 84],      // 图书馆南广场东口
      [105, 86],     // 图书馆副楼东南路口
      [208, 142],    // 文俊西楼西北路口
      [335, 146],    // 文俊东西楼北通道
      [432, 102],    // 东天桥南口 / 文渊楼西北侧
      [575, 112],
      [715, 128],
      [806, 142]
    ]
  },
  {
    id: 'science-east-avenue',
    name: '格物路（理工科与至善湖西岸主校道）',
    enName: 'Gewu Science Ave',
    type: 'campus_loop',
    width: 11.5,
    sidewalkWidth: 2.8,
    hasCurb: true,
    points: [
      [-145, 335],
      [-138, 220],
      [-140, 142],   // 理科南楼东门前
      [-148, 78],    // 校训塔广场西侧与孔子圣像南
      [-159, 32],    // 理科北楼东门与至善湖西南岸之间
      [-164, -10],   // 跨合益围涌西出水口（外层优先展示路面）
      [-164, -24],   // 博雅桥西桥头与德馨亭过街口
      [-165, -56],   // 至善湖西岸林荫道
      [-162, -118],  // 至善湖西北岸桃李园路口
      [-86, -142],   // 创新大楼东南转弯口
      [-78, -188],   // 创新大楼东主入口大道
      [-38, -295],
      [8, -358]
    ]
  },
  {
    id: 'science-mid-cross',
    name: '理学实验横街',
    enName: 'Science Lab Lane',
    type: 'campus_loop',
    width: 9.8,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [-342, -138],
      [-298, -78],
      [-212, -56],
      [-165, -56]
    ]
  },
  {
    id: 'science-north-cross',
    name: '抗震与创新北街',
    enName: 'Seismic & Innovation Lane',
    type: 'campus_loop',
    width: 9.8,
    sidewalkWidth: 2.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-334, -237],
      [-245, -237],
      [-152, -237],
      [-68, -237]
    ]
  },
  {
    id: 'humanities-mid-avenue',
    name: '博学中街（文科楼群内环道）',
    enName: 'Boxue Humanities St',
    type: 'campus_loop',
    width: 10.8,
    sidewalkWidth: 2.6,
    hasCurb: true,
    points: [
      [100, 240],
      [210, 240],
      [340, 246],
      [438, 255],
      [532, 240],
      [645, 234],
      [765, 225]
    ]
  },
  {
    id: 'living-north-avenue',
    name: '菊兰北路（学4门研宿—北快递驿站—兰苑北校道）',
    enName: 'Julan North Rd',
    type: 'campus_loop',
    width: 10.6,
    sidewalkWidth: 2.4,
    hasCurb: true,
    points: [
      [172, -359],   // 西接学4门（红棉东门）
      [255, -368],   // 学4门研究生宿舍区（B21–B23）南门前
      [372, -368],   // 北快递驿站正门前
      [446, -344],   // 平顺跨越合益围涌（外层优先展示路面 + 两侧石栏杆）
      [542, -342],   // 兰苑北侧林荫道
      [655, -312]    // 东接星光下道
    ]
  },
  {
    id: 'living-julan-cross',
    name: '菊兰中街（合益围涌东岸林荫车行道）',
    enName: 'Julan East-Creek St',
    type: 'campus_loop',
    width: 9.6,
    sidewalkWidth: 2.2,
    hasCurb: true,
    points: [
      [446, -344],   // 北接菊兰北路石桥东口
      [424, -304],   // 兰苑2栋西侧
      [414, -268],   // 菊兰步桥东桥头与兰苑1栋(7-11)路口
      [410, -206],   // 校医室西侧
      [408, -144]    // 南接广大路
    ]
  },
  {
    id: 'living-zhumei-cross',
    name: '竹梅中街（竹苑—榕轩/梅苑分界车行道）',
    enName: 'Zhumei Central St',
    type: 'campus_loop',
    width: 10.2,
    sidewalkWidth: 2.4,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [510, -148],
      [510, -64],
      [510, 0],
      [510, 36]
    ]
  },

  // ==================== 四级：浅灰水泥混凝土道路（宿舍组团内街、榕梅分界街、食堂与研宿后勤道） ====================
  {
    id: 'graduate-dorm-concrete',
    name: '学4门研究生宿舍区（B21–B23）院落水泥内街',
    enName: 'Graduate Dorm Courtyard Concrete Lane',
    type: 'concrete_lane',
    width: 7.4,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [216, -405],   // 西接环校北路与学4门北侧通道
      [272, -408],   // 贯穿B21、B22与新建研宿中心院落
      [356, -396],   // 东连北快递驿站分拣前坪
      [372, -368]    // 南接菊兰北路
    ]
  },
  {
    id: 'juyuan-inner-concrete',
    name: '菊苑1–5栋组团中央水泥内街',
    enName: 'Juyuan Courtyard Concrete Lane',
    type: 'concrete_lane',
    width: 8.4,
    hasCurb: true,
    points: [
      [174, -295],   // 西接红棉路菊苑主出入口
      [246, -298],   // 菊四东花园与菊一/菊三对望院之间
      [310, -304],   // 菊一/菊三与菊二/菊五对望院之间
      [358, -308]    // 东接菊二后方临溪水泥支道
    ]
  },
  {
    id: 'juyuan-east-creek-concrete',
    name: '菊二宿舍后方—菊苑饭堂临溪水泥支道',
    enName: 'Juyuan-2 Creekside Concrete Lane',
    type: 'concrete_lane',
    width: 7.4,
    hasCurb: true,
    points: [
      [358, -368],   // 北接菊兰北路与北快递驿站西口
      [358, -308],   // 菊五东侧后方
      [358, -268],   // 菊二东侧后方 & 菊兰步桥西引道！
      [354, -226],   // 菊苑饭堂东侧后勤口
      [348, -175]    // 南汇入广大路外层主干道
    ]
  },
  {
    id: 'juyuan-canteen-front-concrete',
    name: '菊苑饭堂北侧—菊一/菊二生活水泥连道',
    enName: 'Juyuan Canteen North Concrete Lane',
    type: 'concrete_lane',
    width: 7.2,
    hasCurb: true,
    points: [
      [164, -238],
      [268, -246],
      [354, -248]
    ]
  },
  {
    id: 'lanyuan-inner-concrete',
    name: '兰苑1–5栋组团中央水泥内街',
    enName: 'Lanyuan Courtyard Concrete Lane',
    type: 'concrete_lane',
    width: 8.4,
    hasCurb: true,
    points: [
      [414, -268],   // 西接菊兰中街与菊兰步桥东口
      [476, -278],   // 兰苑1/2栋之间
      [536, -282],   // 兰苑3/4栋与兰苑5栋合院中心
      [616, -278],   // 东接兰苑东后勤水泥道
      [655, -312]    // 东北接星光下道
    ]
  },
  {
    id: 'lanyuan-east-service-concrete',
    name: '兰苑东侧—兰苑饭堂后勤水泥路',
    enName: 'Lanyuan Canteen Service Concrete Lane',
    type: 'concrete_lane',
    width: 7.2,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [616, -326],
      [616, -278],
      [622, -210],
      [624, -162]
    ]
  },
  {
    id: 'rongmei-divider-concrete',
    name: '榕梅内街（榕轩研究生/教工公寓—梅苑北分界水泥路）',
    enName: 'Rongxuan-Meiyuan Divider Concrete St',
    type: 'concrete_lane',
    width: 7.8,
    hasCurb: true,
    points: [
      [510, -64],    // 西接竹梅中街
      [602, -66],    // 榕轩公寓南侧与梅苑1–3栋北侧之间
      [686, -64],    // 梅苑7栋北侧
      [758, -68]     // 东接环校东路
    ]
  },
  {
    id: 'zhuyuan-inner-concrete',
    name: '竹苑1–5栋（B11–B15）组团中央水泥内街',
    enName: 'Zhuyuan Dorm Concrete Lane',
    type: 'concrete_lane',
    width: 8.0,
    hasCurb: true,
    points: [
      [322, -48],
      [415, -52],
      [510, -56]
    ]
  },
  {
    id: 'meiyuan-inner-concrete',
    name: '梅苑1–10栋新老宿舍组团中央水泥内街',
    enName: 'Meiyuan Dorm Concrete Lane',
    type: 'concrete_lane',
    width: 8.2,
    hasCurb: true,
    points: [
      [510, 0],
      [628, -2],
      [766, -12]
    ]
  },
  {
    id: 'library-north-service-concrete',
    name: '图书馆北侧采编与设备后勤水泥道',
    enName: 'Library North Service Concrete Rd',
    type: 'concrete_lane',
    width: 6.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-56, -46],
      [6, -48],
      [64, -44]
    ]
  },
  {
    id: 'engineering-yard-concrete',
    name: '工程抗震实验大厅重载水泥通道',
    enName: 'Seismic Lab Heavy Concrete Lane',
    type: 'concrete_lane',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-332, -296],
      [-228, -296],
      [-168, -296],
      [-168, -237]
    ]
  },

  // ==================== 五级：礼仪中轴、环湖360°碧道、合益围涌明涌碧道与宿舍组团入户红砖步道网 ====================
  {
    id: 'central-ceremonial-axis',
    name: '图书馆中心广场礼仪中轴大道',
    enName: 'Library Central Plaza Axis',
    type: 'pedestrian_axis',
    width: 28,
    hasCurb: true,
    points: [
      [21.6, 454],
      [18.5, 405],
      [16.5, 368],
      [13.5, 330],
      [10.0, 275],
      [7.0, 210],
      [3.5, 132],
      [1.0, 52]
    ]
  },
  {
    id: 'central-plaza-south-walk',
    name: '图书馆中心广场南横步道',
    enName: 'Central Plaza South Walk',
    type: 'campus_walkway',
    width: 8.0,
    hasCurb: true,
    points: [
      [-138, 220],
      [-32, 218],
      [8, 218],
      [102, 240]
    ]
  },
  {
    id: 'red-culture-gallery-walk',
    name: '党建红色文化长廊步道',
    enName: 'Red Culture Gallery Promenade',
    type: 'warm_plaza_walk',
    width: 8.6,
    hasCurb: true,
    points: [
      [102, 248],    // 《地球上的红飘带》雕塑起点
      [86, 178],     // 中心广场东翼红色文化长廊
      [78, 108],     // 图书馆副楼南口
      [48, 84]       // 汇入图书馆南广场
    ]
  },
  {
    id: 'tower-plaza-walk',
    name: '校训塔—图书馆西礼仪连道',
    enName: 'Motto Tower to Library Promenade',
    type: 'pedestrian_axis',
    width: 18,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-148, 60.4],  // 接格物路与理科楼过街口
      [-88, 60.4],   // 校训塔同心圆广场中心
      [-32, 54],     // 图书馆南广场西侧
      [2, 52]        // 图书馆礼仪大台阶前
    ]
  },
  {
    id: 'lake-east-walk',
    name: '至善湖东岸（图书馆西岸）书香滨水步道',
    enName: 'Library West Shore Promenade',
    type: 'warm_plaza_walk',
    width: 8.8,
    hasCurb: true,
    points: [
      [-62, 56],     // 校训塔东连廊北口
      [-64, 16],     // 图书馆西侧亲水广场南段
      [-66, -19],    // 博雅桥东桥头集散广场
      [-61, -54],    // 图书馆西北角荷花湾口
      [-58, -94]     // 至善湖东北湾步道
    ]
  },
  {
    id: 'lake-north-overpass-walk',
    name: '至善湖北岸—图书馆北—商中天桥连接步道',
    enName: 'Zhishan North to Overpass Walk',
    type: 'campus_walkway',
    width: 7.8,
    hasCurb: true,
    points: [
      [-158, -118],  // 至善湖西北桃李园口
      [-118, -124],  // 跨合益围涌连湖水口石拱小涵桥
      [-76, -112],   // 至善湖东北岸观景口
      [-48, -62],    // 图书馆西北绿荫转角
      [8, -56],      // 图书馆北侧漫步广场
      [58, -42],     // 图书馆东北单车港湾与树阵
      [89, -15]      // 直达中环西路商中过街天桥南梯道口
    ]
  },
  {
    id: 'lake-ring-west-walk',
    name: '至善湖西岸（德馨亭—桃李园）环湖碧道',
    enName: 'Zhishan West Shore Dexin Walk',
    type: 'campus_walkway',
    width: 6.4,
    hasCurb: true,
    points: [
      [-158, -118],  // 北接桃李园路口
      [-152, -84],   // 西北自然景石曲岸
      [-146, -54],   // 德馨亭北侧林荫岸线
      [-133, -33],   // 德馨亭临水岬角小广场
      [-131, -21],   // 博雅桥西桥头广场
      [-142, 8],     // 西南岸垂榕水湾
      [-126, 40],    // 孔子圣像人文广场
      [-88, 34],     // 校训塔北侧临湖观景平台
      [-62, 42]      // 闭合回图书馆西岸滨水步道
    ]
  },
  {
    id: 'boya-science-connector',
    name: '博雅桥西口—理科南北楼学术连通道',
    enName: 'Boya Bridge to Science Cluster Walk',
    type: 'warm_plaza_walk',
    width: 9.2,
    hasCurb: true,
    points: [
      [-131, -21],   // 博雅桥西桥头广场
      [-164, -22],   // 跨越格物路斑马线
      [-186, 4],     // 理科北楼东入口前广场
      [-216, 86]     // 贯穿理科北楼与理科南楼中央合院
    ]
  },
  {
    id: 'heyiwei-west-greenway',
    name: '合益围涌（菊兰溪明涌段）西岸亲水碧道（菊二后方滨水步道）',
    enName: 'Heyiwei Creek West Bank Walk',
    type: 'campus_walkway',
    width: 4.6,
    hasCurb: true,
    points: [
      [482, -388],
      [434, -348],
      [399, -306],
      [376, -268],   // 菊二宿舍后方 & 菊兰步桥西桥头！
      [365, -226],   // 菊苑饭堂东侧溪畔
      [356, -196],   // 抵达菊苑饭堂东南暗涵洞口，南接广大路人行道！
      [348, -175]
    ]
  },
  {
    id: 'heyiwei-east-greenway',
    name: '合益围涌（菊兰溪明涌段）东岸兰苑亲水碧道',
    enName: 'Heyiwei Creek East Bank Walk',
    type: 'campus_walkway',
    width: 4.6,
    hasCurb: true,
    points: [
      [506, -374],
      [458, -338],
      [422, -300],
      [400, -268],   // 兰苑1栋前 & 菊兰步桥东桥头！
      [388, -224],
      [380, -198],   // 暗涵洞口东侧汇入菊兰中街与广大路
      [408, -144]
    ]
  },
  {
    id: 'julan-footbridge-connector',
    name: '菊兰步桥跨溪步道（菊二/菊苑饭堂 ↔ 合益围涌 ↔ 兰苑1栋7-11）',
    enName: 'Julan Creek Footbridge Walk',
    type: 'warm_plaza_walk',
    width: 6.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [358, -268],   // 菊二后方临溪水泥支道
      [376, -268],   // 菊兰步桥西桥头小广场
      [400, -268],   // 菊兰步桥东桥头小广场
      [414, -268],   // 跨菊兰中街斑马线直入兰苑1栋(7-11)与兰苑内街
      [452, -274]
    ]
  },
  {
    id: 'heyiwei-west-outfall-walk',
    name: '教学区合益围涌西段（格物路—西门北）溪畔步道',
    enName: 'Heyiwei West Outfall Trail',
    type: 'campus_walkway',
    width: 4.6,
    hasCurb: true,
    points: [
      [-142, -16],
      [-164, -16],
      [-218, -35],
      [-272, -55],
      [-332, -71],
      [-402, -71],
      [-476, -73]
    ]
  },
  {
    id: 'library-east-annex-walk',
    name: '图书馆东翼—副楼校史馆—商中天桥东步道',
    enName: 'Library East & Annex Promenade',
    type: 'warm_plaza_walk',
    width: 8.6,
    hasCurb: true,
    points: [
      [48, 84],
      [58, 34],
      [68, -8],
      [89, -15]
    ]
  },
  {
    id: 'overpass-commercial-spine',
    name: '天桥北口（学3门）—广大商业中心中央步行主街',
    enName: 'Overpass to Commercial Center Spine',
    type: 'warm_plaza_walk',
    width: 14.0,
    hasCurb: true,
    points: [
      [118, -56],
      [176, -68],
      [230, -89],
      [288, -158]    // 北接广大路商中北过街斑马线
    ]
  },
  {
    id: 'science-courtyard-axis',
    name: '理科南楼—理科北楼合院连廊步道',
    enName: 'Science South-North Courtyard Walk',
    type: 'campus_walkway',
    width: 10.0,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [-282, 86],
      [-208, 86],
      [-146, 86]
    ]
  },
  {
    id: 'science-west-lab-walk',
    name: '理学实验楼—电信计算机楼科研连道',
    enName: 'Science Lab to EIC Walk',
    type: 'campus_walkway',
    width: 8.2,
    hasCurb: true,
    points: [
      [-328, 36],
      [-304, -52],
      [-238, -96],
      [-165, -172]
    ]
  },
  {
    id: 'humanities-west-lane',
    name: '文清—文新庭院步道',
    enName: 'Wenqing-Wenxin Courtyard Walk',
    type: 'campus_walkway',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [210, 142],
      [210, 240],
      [210, 344]
    ]
  },
  {
    id: 'humanities-east-lane',
    name: '文新—文逸庭院步道',
    enName: 'Wenxin-Wenyi Courtyard Walk',
    type: 'campus_walkway',
    width: 8.8,
    hasCurb: true,
    isCurveSmooth: false,
    points: [
      [340, 146],
      [340, 246],
      [356, 362]
    ]
  },
  {
    id: 'wenyuan-wenji-walk',
    name: '文渊楼—文济楼—演艺中心学术步道',
    enName: 'Wenyuan-Wenji Smart Campus Walk',
    type: 'warm_plaza_walk',
    width: 9.0,
    hasCurb: true,
    points: [
      [496, 110],
      [568, 172],
      [552, 240],
      [548, 312]
    ]
  },
  {
    id: 'east-bridge-south-walk',
    name: '学2门天桥文俊楼接驳步道',
    enName: 'East Overpass South Walk',
    type: 'campus_walkway',
    width: 8.2,
    hasCurb: true,
    points: [
      [340, 146],
      [382, 108],
      [381, 68]
    ]
  },
  {
    id: 'clinic-parcel-front-walk',
    name: '校医室—中快递驿站—兰苑饭堂沿街连廊步道',
    enName: 'Clinic to Central Parcel & Lanyuan Walk',
    type: 'warm_plaza_walk',
    width: 7.4,
    hasCurb: true,
    points: [
      [414, -158],
      [440, -166],   // 校医室正门前
      [491, -168],   // 中快递驿站取件前坪
      [558, -176]    // 兰苑饭堂西南广场
    ]
  },
  {
    id: 'juyuan-west-garden-walk',
    name: '学4门—菊苑西花园球场—菊苑饭堂红砖步道',
    enName: 'Xue-4 Gate to Juyuan Garden Brick Walk',
    type: 'campus_walkway',
    width: 6.2,
    hasCurb: true,
    points: [
      [246, -368],   // 北接菊兰北路（正对研究生宿舍区南口）
      [246, -298],   // 菊苑社区花园与羽毛球场东侧
      [252, -246]    // 南接菊苑饭堂北连道
    ]
  },
  {
    id: 'juyuan-east-alley-walk',
    name: '菊苑中东院（菊一/菊三—菊二/菊五）南北红砖步街',
    enName: 'Juyuan Central Alley Brick Walk',
    type: 'campus_walkway',
    width: 6.2,
    hasCurb: true,
    points: [
      [304, -368],
      [304, -302],
      [310, -248]
    ]
  },
  {
    id: 'graduate-courtyard-walk',
    name: '学4门—研究生宿舍区（B21–B23）研途读书庭院步道',
    enName: 'Xue-4 Gate Graduate Courtyard Walk',
    type: 'warm_plaza_walk',
    width: 6.4,
    hasCurb: true,
    points: [
      [182, -359],   // 学4门（红棉东门）入口闸机
      [246, -368],
      [272, -408],   // 研究生宿舍区研途木廊庭院
      [285, -438]
    ]
  },
  {
    id: 'lanyuan-north-south-walk',
    name: '兰苑1–5栋组团—兰苑饭堂南北红砖步街',
    enName: 'Lanyuan to Canteen Brick Walk',
    type: 'campus_walkway',
    width: 6.6,
    hasCurb: true,
    points: [
      [506, -342],
      [502, -280],
      [556, -220]
    ]
  },
  {
    id: 'rongxuan-courtyard-walk',
    name: '兰苑饭堂过街—榕轩公寓区—梅苑中心步街',
    enName: 'Rongxuan Apartments to Meiyuan Walk',
    type: 'campus_walkway',
    width: 6.8,
    hasCurb: true,
    points: [
      [592, -156],   // 广大路兰苑饭堂正对面榕轩小区北门
      [600, -106],   // 贯穿榕轩1–7栋研究生与教工公寓庭院
      [604, -66],    // 跨榕梅内街
      [612, -2],     // 贯穿梅苑中庭
      [618, 42]
    ]
  },
  {
    id: 'zhuyuan-courtyard-walk',
    name: '竹苑1–5栋组团—学2门南北红砖步街',
    enName: 'Zhuyuan Dorm Cluster Walk',
    type: 'campus_walkway',
    width: 7.2,
    hasCurb: true,
    points: [
      [412, -144],
      [415, -52],
      [382, 22]      // 直达学2门（工行门）与东过街天桥
    ]
  },
  {
    id: 'meiyuan-east-canteen-walk',
    name: '梅苑8栋运动场—梅苑饭堂—学1门步街',
    enName: 'Meiyuan Sports Court to Canteen & Xue-1 Gate Walk',
    type: 'warm_plaza_walk',
    width: 7.4,
    hasCurb: true,
    points: [
      [708, -2],     // 梅苑8栋旁社区运动场东侧
      [766, -22],    // 跨环校东路斑马线
      [796, -21],    // 梅苑饭堂正门广场
      [776, 62]      // 南连学1门（梅苑东门 / 广大公寓站）
    ]
  },
  {
    id: 'sports-courts-east-walk',
    name: '室外球场群—教4门/学4门—菊苑西连接步道',
    enName: 'Sports Courts to Xue-4 & Juyuan Walk',
    type: 'campus_walkway',
    width: 7.2,
    hasCurb: true,
    points: [
      [90, -280],
      [174, -295]
    ]
  }
];

/**
 * 29 处真实路口人行横道斑马线与停止线（新增学4门过红棉路、兰苑饭堂过广大路至榕轩公寓、中快递驿站、学1门等）
 */
export const CAMPUS_CROSSWALKS: CrosswalkDef[] = [
  { x: 22, z: 434, width: 11.8, length: 4.8, rotY: 1.54 },
  { x: 15, z: 502, width: 20.8, length: 5.5, rotY: 1.55 },
  { x: -476, z: 48, width: 20.8, length: 5.2, rotY: 0.14 },
  { x: 2, z: 84, width: 11.2, length: 4.8, rotY: 1.54 },
  { x: -44, z: 85, width: 11.2, length: 4.6, rotY: 1.52 },
  { x: 52, z: 84, width: 11.2, length: 4.6, rotY: 1.54 },
  { x: -164, z: -22, width: 11.2, length: 4.8, rotY: 0.04 },
  { x: -147, z: 78, width: 11.2, length: 4.8, rotY: 0.05 },
  { x: 84, z: -47, width: 32.0, length: 5.8, rotY: 1.15 },
  { x: 372, z: 45, width: 32.0, length: 5.8, rotY: 1.44 },
  { x: 760, z: 82, width: 32.0, length: 5.8, rotY: 1.48 },
  { x: 132, z: -84, width: 12.6, length: 4.8, rotY: -0.35 },
  { x: 172, z: -359, width: 12.6, length: 4.8, rotY: 0.06 },  // 学4门（红棉东门）↔ 教4门（红棉西门）过街斑马线！
  { x: 174, z: -295, width: 12.6, length: 4.8, rotY: 0.06 },  // 菊苑西门过红棉路往室外球场斑马线
  { x: 414, z: -268, width: 9.4, length: 4.6, rotY: 0.12 },   // 菊兰步桥东口过菊兰中街入兰苑1栋(7-11)斑马线！
  { x: 408, z: -144, width: 13.6, length: 4.8, rotY: 1.52 },  // 校医室/竹苑西北过广大路斑马线
  { x: 491, z: -148, width: 13.6, length: 4.6, rotY: 1.54 },  // 中快递驿站南过广大路斑马线！
  { x: 592, z: -155, width: 13.6, length: 4.8, rotY: 1.48 },  // 兰苑饭堂 ↔ 榕轩公寓北门过广大路斑马线！
  { x: 156, z: -34, width: 10.6, length: 4.6, rotY: 0.92 },
  { x: 288, z: -165, width: 13.6, length: 4.8, rotY: 1.32 },  // 广大商业中心北口过广大路往菊苑饭堂斑马线！
  { x: 344, z: -174, width: 13.6, length: 4.8, rotY: 1.45 },  // 菊苑饭堂正门过广大路斑马线
  { x: 766, z: -22, width: 11.6, length: 4.8, rotY: 0.08 },   // 梅苑8栋过环校东路至梅苑饭堂斑马线
  { x: 776, z: 58, width: 11.6, length: 4.6, rotY: 0.14 },    // 学1门（梅苑东门 / 广大公寓站）斑马线
  { x: 168, z: -382, width: 12.6, length: 4.8, rotY: 1.55 },
  { x: 250, z: -368, width: 10.2, length: 4.6, rotY: 1.50 },  // 学4门研究生宿舍区南门过菊兰北路往菊苑斑马线！
  { x: 372, z: -368, width: 10.2, length: 4.6, rotY: 1.48 },  // 北快递驿站门前过菊兰北路斑马线
  { x: -45, z: -358, width: 11.6, length: 4.8, rotY: 1.56 },
  { x: 210, z: 344, width: 11.8, length: 4.6, rotY: 1.56 },
  { x: 545, z: 410, width: 11.8, length: 4.8, rotY: 1.42 }
];

/**
 * 7 处真实中国大学校园“消防通道 禁止占用”黄黑网格标线
 */
export const CAMPUS_FIRE_LANES: FireLaneDef[] = [
  { x: 185, z: -295, width: 8.2, length: 4.5, rotY: 0.0 },    // 菊苑西消防出入口
  { x: 192, z: -359, width: 8.0, length: 4.4, rotY: 0.0 },    // 学4门（红棉东门）消防通道
  { x: 438, z: -154, width: 8.6, length: 4.6, rotY: 1.52 },   // 校医室（门诊部）救护消防通道
  { x: 424, z: -268, width: 8.2, length: 4.5, rotY: 0.12 },   // 兰苑西消防出入口
  { x: 412, z: -132, width: 7.8, length: 4.4, rotY: 1.57 },   // 竹苑北消防出入口
  { x: 6, z: -48, width: 9.0, length: 4.6, rotY: 0.04 },      // 图书馆北消防扑救面
  { x: 168, z: -396, width: 9.2, length: 4.6, rotY: 0.0 }     // 何世杰体育馆南消防口
];

export const CAMPUS_SPEED_BUMPS: SpeedBumpDef[] = [
  { x: -12, z: 431, width: 11.0, rotY: 1.45 },
  { x: 62, z: 424, width: 11.0, rotY: 1.32 },
  { x: -368, z: 54, width: 10.6, rotY: 1.24 },
  { x: 146, z: -118, width: 13.0, rotY: -0.42 },
  { x: 378, z: -158, width: 13.0, rotY: 1.35 },
  { x: 554, z: -152, width: 13.0, rotY: 1.48 },
  { x: 172, z: -250, width: 12.0, rotY: 0.12 },
  { x: 172, z: -346, width: 12.0, rotY: 0.06 },
  { x: -139, z: 178, width: 10.6, rotY: 0.0 },
  { x: -85, z: -138, width: 10.6, rotY: 0.35 },
  { x: 768, z: 18, width: 11.0, rotY: 0.18 }
];

export const CAMPUS_ROAD_SIGNS: RoadSignDef[] = [
  { x: 34, z: 428, rotY: 0.1, roadName: '环校南路', enName: 'South Campus Ring Rd', dirHint: '← 行政西楼 · 图书馆广场 · 文清楼 →' },
  { x: -14, z: 76, rotY: 0.05, roadName: '至善北路', enName: 'Zhishan North Ave', dirHint: '← 校训塔/至善湖 · 图书馆 · 红色长廊 →' },
  { x: -64, z: -10, rotY: -1.48, roadName: '环湖碧道', enName: 'Zhishan Lakeside Walk', dirHint: '← 校训塔广场 · 博雅桥/德馨亭 · 图书馆 →' },
  { x: -154, z: -15, rotY: 1.52, roadName: '格物路', enName: 'Gewu Science Ave', dirHint: '← 创新大楼/理北 · 德馨亭/博雅桥 →' },
  { x: -140, z: 84, rotY: 0.65, roadName: '格物路', enName: 'Gewu Science Ave', dirHint: '← 至善湖/理科北楼 · 行政西楼 →' },
  { x: -392, z: 46, rotY: 1.2, roadName: '环校西路', enName: 'West Campus Ring Rd', dirHint: '← 北区田径场 · 西门 · 理科南楼 →' },
  { x: -84, z: -178, rotY: -0.9, roadName: '格物路', enName: 'Gewu Science Ave', dirHint: '← 北区田径场 · 创新大楼 · 至善湖 →' },
  { x: 217, z: 248, rotY: -0.4, roadName: '博学中街', enName: 'Boxue Humanities St', dirHint: '← 行政东楼 · 文清/文新 · 文渊楼 →' },
  { x: 538, z: 404, rotY: 0.15, roadName: '环校南路', enName: 'South Campus Ring Rd', dirHint: '← 文逸楼 · 演艺中心 · 南1门 →' },
  { x: 128, z: -64, rotY: 0.55, roadName: '广大路', enName: 'Guangda Ave', dirHint: '← 学3门/商中天桥 · 广大商中/四苑 →' },
  { x: 180, z: -348, rotY: 1.48, roadName: '红棉路 · 学4门', enName: 'Hongmian Rd (Xue-4)', dirHint: '← 研究生宿舍区/北驿站 · 菊苑1-5栋 →' },
  { x: 372, z: -260, rotY: 0.15, roadName: '合益围涌碧道', enName: 'Heyiwei Creek Walk', dirHint: '← 菊二宿舍/菊苑饭堂 · 菊兰步桥 · 兰苑 →' },
  { x: 404, z: -136, rotY: 0.12, roadName: '广大路', enName: 'Guangda Ave', dirHint: '← 广大商中/菊苑饭堂 · 校医室/中驿站 →' },
  { x: 516, z: -138, rotY: 0.25, roadName: '广大路 · 竹梅街', enName: 'Guangda Ave & Zhumei St', dirHint: '← 兰苑饭堂/中驿站 · 榕轩公寓/梅苑 →' },
  { x: 422, z: -258, rotY: 1.35, roadName: '菊兰中街', enName: 'Julan East-Creek St', dirHint: '← 兰苑1栋(7-11) · 菊兰步桥 · 校医室 →' },
  { x: 758, z: -14, rotY: -1.35, roadName: '环校东路', enName: 'East Campus Ring Rd', dirHint: '← 梅苑8栋球场 · 梅苑饭堂 · 学1门 →' }
];

/**
 * 官方校门命名推文核实的大学城真实公交站位（广大站对应学4门、广大生活区站对应学3门、广大公寓站对应学1门）
 */
export const CAMPUS_BUS_STOPS: BusStopDef[] = [
  { x: 181, z: -344, rotY: -1.52, stationName: '广大站（学4门/红棉东）', routesLabel: '大学城环线1/2 · 383路 · 番201 · 夜48' },
  { x: 148, z: -6, rotY: -2.22, stationName: '广大生活区站（学3门）', routesLabel: '大学城环线1/2 · 番202 · 夜50 · 专线4' },
  { x: 748, z: 74, rotY: 0.08, stationName: '广大公寓站（学1门/梅苑）', routesLabel: '大学城环线1/2 · 383路 · 节假日专线' },
  { x: 56, z: 486, rotY: 0.02, stationName: '广大正门站（外环西）', routesLabel: '383路 · 大学城专线4 · 环岛观光线' },
  { x: -460, z: 12, rotY: 1.42, stationName: '广大西门站', routesLabel: '外环西路环岛小巴 · 滨江绿道接驳' }
];

export interface NavNode {
  id: string;
  x: number;
  z: number;
  label?: string;
}

export const NAV_NODES: NavNode[] = [
  { id: 'n_gate_main', x: 22, z: 442, label: '正门礼仪广场' },
  { id: 'n_south_plaza', x: 16.5, z: 368, label: '正门迎宾广场' },
  { id: 'n_tower', x: -88, z: 86, label: '校训塔（钟楼）广场' },
  { id: 'n_admin_plaza', x: 10, z: 275, label: '行政楼中轴广场' },
  { id: 'n_plaza_south', x: 8, z: 215, label: '图书馆中心广场南' },
  { id: 'n_plaza_north', x: 3, z: 85, label: '图书馆中心广场北' },
  { id: 'n_lib_front', x: 1, z: 54, label: '图书馆南大台阶' },
  { id: 'n_lake_east', x: -66, z: -19, label: '博雅桥东桥头（图书馆西岸）' },
  { id: 'n_boya_lake_west', x: -131, z: -21, label: '博雅桥西桥头（德馨亭畔）' },
  { id: 'n_dexin', x: -133, z: -33, label: '德馨亭观景平台' },
  { id: 'n_lake_nw', x: -124, z: -118, label: '至善湖西北（桃李园）' },
  { id: 'n_lib_north', x: 8, z: -54, label: '图书馆北漫步道' },
  { id: 'n_lib_east', x: 66, z: 34, label: '图书馆—副楼学术内院' },
  { id: 'n_boya_sw', x: 89, z: -15, label: '商中天桥教学区端' },
  { id: 'n_boya_ne', x: 118, z: -56, label: '学3门 / 商中天桥生活区端' },
  { id: 'n_comm_west', x: 146, z: -118, label: '广大路与红棉路交口' },
  { id: 'n_comm_south', x: 195, z: -12, label: '广大商中南门' },
  { id: 'n_comm_north', x: 218, z: -145, label: '广大商中北（广大路）' },
  { id: 'n_guangda_mid', x: 348, z: -175, label: '菊苑饭堂南路口（广大路）' },
  { id: 'n_comm_se', x: 308, z: -14 },
  { id: 'n_zhuyuan_gate', x: 378, z: 24, label: '学2门（工行门）/ 东天桥北' },
  { id: 'n_east_bridge_s', x: 382, z: 72, label: '东天桥教学区端' },
  { id: 'n_julan_s', x: 408, z: -144, label: '广大路/菊兰街口' },
  { id: 'n_clinic_front', x: 440, z: -166, label: '校医室（门诊部）门前' },
  { id: 'n_parcel_mid', x: 491, z: -168, label: '中快递驿站门前' },
  { id: 'n_zhumei_n', x: 510, z: -148, label: '广大路/竹梅中街口' },
  { id: 'n_rongxuan_n', x: 592, z: -156, label: '兰苑饭堂南 / 榕轩公寓北门' },
  { id: 'n_rongxuan_s', x: 602, z: -66, label: '榕梅内街（榕轩南/梅苑北）' },
  { id: 'n_zhumei_mid', x: 510, z: -56, label: '竹苑/梅苑中街' },
  { id: 'n_lanyuan_e', x: 635, z: -165, label: '兰苑饭堂东口' },
  { id: 'n_xue4_gate', x: 182, z: -359, label: '学4门（红棉东门 / 广大站）' },
  { id: 'n_grad_dorm', x: 268, z: -372, label: '学4门研究生宿舍区南口' },
  { id: 'n_juyuan_inner', x: 276, z: -300, label: '菊苑1–5栋组团中心' },
  { id: 'n_juyuan2_creek_w', x: 376, z: -268, label: '菊二后方 · 菊兰步桥西口' },
  { id: 'n_julan_bridge_e', x: 400, z: -268, label: '菊兰步桥东口 · 兰苑1栋(7-11)' },
  { id: 'n_lanyuan_inner', x: 528, z: -278, label: '兰苑1–5栋组团中心' },
  { id: 'n_juyuan_can', x: 354, z: -226, label: '菊苑饭堂东临溪道' },
  { id: 'n_hongmian_mid', x: 174, z: -295, label: '红棉路菊苑西口' },
  { id: 'n_parcel_n', x: 372, z: -368, label: '北快递驿站门前' },
  { id: 'n_julan_n', x: 446, z: -344, label: '菊兰北路跨涌处' },
  { id: 'n_lanyuan_n', x: 542, z: -342, label: '兰苑北门' },
  { id: 'n_meiyuan_inner', x: 612, z: -2, label: '梅苑宿舍区中心' },
  { id: 'n_meiyuan_e', x: 766, z: -22, label: '梅苑饭堂西路口' },
  { id: 'n_xue1_gate', x: 776, z: 62, label: '学1门（梅苑东门 / 广大公寓站）' },
  { id: 'n_ring_ne', x: 735, z: -248, label: '广大路北端交口' },
  { id: 'n_south1_gate', x: 806, z: 142, label: '南1门' },
  { id: 'n_wenqing_s', x: 165, z: 344, label: '文清楼南' },
  { id: 'n_hum_w_mid', x: 210, z: 240, label: '文清/文新内街口' },
  { id: 'n_wenxin_s', x: 280, z: 344, label: '文新楼南' },
  { id: 'n_hum_e_mid', x: 340, z: 246, label: '文新/文俊内街口' },
  { id: 'n_wenjun_n', x: 335, z: 146, label: '文俊东西楼北' },
  { id: 'n_wenyi_s', x: 442, z: 392, label: '文逸楼南' },
  { id: 'n_arts_s', x: 562, z: 415, label: '演艺中心正门' },
  { id: 'n_music_e', x: 660, z: 250, label: '音舞艺术楼旁' },
  { id: 'n_wenyuan_n', x: 495, z: 108, label: '文渊楼北通道' },
  { id: 'n_wenji_n', x: 640, z: 120, label: '文济楼北通道' },
  { id: 'n_gewu_s', x: -138, z: 220, label: '行政西楼西口' },
  { id: 'n_sci_south', x: -140, z: 142, label: '理科南楼东' },
  { id: 'n_sci_cross', x: -148, z: 78 },
  { id: 'n_sci_north', x: -164, z: -22, label: '理科北楼东/博雅桥西过街口' },
  { id: 'n_lake_west', x: -165, z: -56, label: '至善湖西岸格物道' },
  { id: 'n_west_gate', x: -404, z: 38, label: '西门内广场' },
  { id: 'n_sci_lab', x: -298, z: -52, label: '理学实验楼南' },
  { id: 'n_elec_comp', x: -342, z: -138, label: '电信计算机楼西' },
  { id: 'n_innovation', x: -92, z: -185, label: '创新大楼东门' },
  { id: 'n_eng', x: -245, z: -237, label: '工程与抗震中心门前' },
  { id: 'n_stadium', x: -45, z: -358, label: '北区田径场南门' },
  { id: 'n_courts_s', x: 22, z: -254, label: '室外球场群南' },
  { id: 'n_gym', x: 168, z: -382, label: '何世杰体育馆南广场' }
];

export const NAV_EDGES: Array<[string, string]> = [
  ['n_gate_main', 'n_south_plaza'],
  ['n_south_plaza', 'n_admin_plaza'],
  ['n_admin_plaza', 'n_plaza_south'],
  ['n_plaza_south', 'n_plaza_north'],
  ['n_plaza_north', 'n_lib_front'],
  ['n_plaza_north', 'n_tower'],
  ['n_lib_front', 'n_tower'],
  ['n_tower', 'n_lake_east'],
  ['n_lib_front', 'n_lake_east'],
  ['n_lake_east', 'n_boya_lake_west'], // 跨至善湖博雅桥
  ['n_boya_lake_west', 'n_dexin'],
  ['n_boya_lake_west', 'n_sci_north'],
  ['n_dexin', 'n_lake_west'],
  ['n_lake_east', 'n_lib_north'],
  ['n_lib_north', 'n_lake_nw'],
  ['n_lib_north', 'n_boya_sw'],
  ['n_tower', 'n_sci_cross'],
  ['n_lib_front', 'n_lib_east'],
  ['n_lib_east', 'n_boya_sw'],
  ['n_boya_sw', 'n_boya_ne'], // 跨中环西路商中过街天桥

  ['n_boya_ne', 'n_comm_west'],
  ['n_boya_ne', 'n_comm_south'],
  ['n_comm_west', 'n_comm_north'],
  ['n_comm_west', 'n_hongmian_mid'],
  ['n_hongmian_mid', 'n_xue4_gate'],
  ['n_xue4_gate', 'n_gym'],
  ['n_xue4_gate', 'n_grad_dorm'],
  ['n_grad_dorm', 'n_parcel_n'],
  ['n_grad_dorm', 'n_juyuan_inner'],
  ['n_hongmian_mid', 'n_juyuan_inner'],
  ['n_juyuan_inner', 'n_juyuan2_creek_w'],
  ['n_juyuan2_creek_w', 'n_julan_bridge_e'], // 跨越菊二后方合益围涌【菊兰步桥】直达兰苑！
  ['n_julan_bridge_e', 'n_lanyuan_inner'],
  ['n_julan_bridge_e', 'n_julan_s'],
  ['n_julan_bridge_e', 'n_julan_n'],
  ['n_juyuan2_creek_w', 'n_juyuan_can'],
  ['n_juyuan_can', 'n_guangda_mid'],
  ['n_juyuan2_creek_w', 'n_parcel_n'],
  ['n_comm_north', 'n_guangda_mid'],
  ['n_comm_south', 'n_comm_se'],
  ['n_comm_se', 'n_zhuyuan_gate'],
  ['n_guangda_mid', 'n_julan_s'],
  ['n_julan_s', 'n_clinic_front'],
  ['n_clinic_front', 'n_parcel_mid'],
  ['n_parcel_mid', 'n_zhumei_n'],
  ['n_zhumei_n', 'n_rongxuan_n'],
  ['n_rongxuan_n', 'n_lanyuan_e'],
  ['n_rongxuan_n', 'n_rongxuan_s'],
  ['n_rongxuan_s', 'n_zhumei_mid'],
  ['n_rongxuan_s', 'n_meiyuan_inner'],
  ['n_meiyuan_inner', 'n_meiyuan_e'],
  ['n_zhumei_n', 'n_zhumei_mid'],
  ['n_zhumei_mid', 'n_zhuyuan_gate'],
  ['n_lanyuan_inner', 'n_lanyuan_e'],
  ['n_lanyuan_e', 'n_ring_ne'],
  ['n_ring_ne', 'n_meiyuan_e'],
  ['n_meiyuan_e', 'n_xue1_gate'],
  ['n_xue1_gate', 'n_south1_gate'],
  ['n_parcel_n', 'n_julan_n'],
  ['n_julan_n', 'n_lanyuan_n'],
  ['n_lanyuan_n', 'n_lanyuan_inner'],
  ['n_lanyuan_n', 'n_ring_ne'],

  ['n_zhuyuan_gate', 'n_east_bridge_s'], // 跨东侧文俊—竹苑天桥
  ['n_east_bridge_s', 'n_wenjun_n'],
  ['n_east_bridge_s', 'n_wenyuan_n'],

  ['n_gate_main', 'n_wenqing_s'],
  ['n_wenqing_s', 'n_wenxin_s'],
  ['n_wenxin_s', 'n_wenyi_s'],
  ['n_wenyi_s', 'n_arts_s'],
  ['n_arts_s', 'n_music_e'],
  ['n_music_e', 'n_south1_gate'],
  ['n_plaza_south', 'n_hum_w_mid'],
  ['n_wenqing_s', 'n_hum_w_mid'],
  ['n_hum_w_mid', 'n_hum_e_mid'],
  ['n_wenxin_s', 'n_hum_e_mid'],
  ['n_hum_e_mid', 'n_wenjun_n'],
  ['n_lib_east', 'n_wenjun_n'],
  ['n_wenjun_n', 'n_wenyuan_n'],
  ['n_wenyuan_n', 'n_wenji_n'],
  ['n_wenji_n', 'n_south1_gate'],
  ['n_hum_e_mid', 'n_music_e'],

  ['n_plaza_south', 'n_gewu_s'],
  ['n_gate_main', 'n_gewu_s'],
  ['n_gewu_s', 'n_sci_south'],
  ['n_sci_south', 'n_sci_cross'],
  ['n_sci_cross', 'n_plaza_north'],
  ['n_sci_cross', 'n_sci_north'],
  ['n_sci_north', 'n_lake_west'],
  ['n_lake_west', 'n_lake_nw'],
  ['n_lake_nw', 'n_innovation'],
  ['n_sci_cross', 'n_west_gate'],
  ['n_sci_south', 'n_west_gate'],
  ['n_west_gate', 'n_sci_lab'],
  ['n_sci_lab', 'n_lake_west'],
  ['n_sci_lab', 'n_elec_comp'],
  ['n_innovation', 'n_eng'],
  ['n_elec_comp', 'n_eng'],
  ['n_eng', 'n_stadium'],
  ['n_innovation', 'n_stadium'],
  ['n_stadium', 'n_courts_s'],
  ['n_courts_s', 'n_hongmian_mid'],
  ['n_stadium', 'n_gym']
];

export function getNearestNavNodeId(x: number, z: number): string {
  let bestId = NAV_NODES[0].id;
  let bestDist = Infinity;
  for (const node of NAV_NODES) {
    const d = Math.hypot(node.x - x, node.z - z);
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

export function getBuildingEntryPoint(buildingId: string): { x: number; z: number } | null {
  const b = BUILDING_MAP.get(buildingId);
  if (!b) return null;
  const cosR = Math.cos(b.rotationY);
  const sinR = Math.sin(b.rotationY);
  const ox = b.walkAnchorOffset.x;
  const oz = b.walkAnchorOffset.z;
  return {
    x: b.meterPos.x + ox * cosR + oz * sinR,
    z: b.meterPos.z - ox * sinR + oz * cosR
  };
}
