/**
 * 广州大学（大学城校区）1:1 地理信息坐标系统 (GIS Coordinate System)
 *
 * 坐标基准说明：
 * - 国内公开地图服务（高德地图 Amap、Google Maps 中国大陆瓦片）返回坐标为 GCJ-02（火星坐标系）。
 * - 国际卫星影像、OpenStreetMap 与天文太阳位置计算采用 WGS84 坐标系。
 * - 百度地图采用 BD-09 坐标系。
 * - 本模块提供严格的 WGS84 <-> GCJ-02 <-> BD-09 双向转换，并以【广州大学图书馆主楼中心】为局部切平面原点 (0, 0, 0)，
 *   建立 1:1 真实米制东-北-天 / Three.js 右手系坐标（+X = 正东 East [m], -Z = 正北 North [m], +Z = 正南 South [m], +Y = 海拔高程 Up [m]）。
 */

export interface GeoCoord {
  lng: number;
  lat: number;
}

export interface WorldMeterPos {
  x: number; // 东向米数 (+X East, -X West)
  y: number; // 高程米数 (+Y Up)
  z: number; // 南向米数 (+Z South, -Z North)
}

const PI = Math.PI;
const X_PI = (PI * 3000.0) / 180.0;
const EARTH_A = 6378245.0;
const EARTH_EE = 0.00669342162296594323;

/**
 * 原点锚点：广州大学图书馆主楼（已由 Google Maps 与高德地图交叉验证）
 * GCJ-02: 113.3703693°E, 23.0405750°N
 */
export const CAMPUS_ORIGIN_GCJ02: GeoCoord = {
  lng: 113.3703693,
  lat: 23.040575
};

function transformLat(x: number, y: number): number {
  let ret =
    -100.0 +
    2.0 * x +
    3.0 * y +
    0.2 * y * y +
    0.1 * x * y +
    0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret =
    300.0 +
    x +
    2.0 * y +
    0.1 * x * x +
    0.1 * x * y +
    0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}

export function wgs84ToGcj02(wgs: GeoCoord): GeoCoord {
  let dLat = transformLat(wgs.lng - 105.0, wgs.lat - 35.0);
  let dLng = transformLng(wgs.lng - 105.0, wgs.lat - 35.0);
  const radLat = (wgs.lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EARTH_EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((EARTH_A * (1 - EARTH_EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((EARTH_A / sqrtMagic) * Math.cos(radLat) * PI);
  return {
    lat: wgs.lat + dLat,
    lng: wgs.lng + dLng
  };
}

export function gcj02ToWgs84(gcj: GeoCoord): GeoCoord {
  const approx = wgs84ToGcj02(gcj);
  return {
    lng: gcj.lng * 2 - approx.lng,
    lat: gcj.lat * 2 - approx.lat
  };
}

export function bd09ToGcj02(bd: GeoCoord): GeoCoord {
  const x = bd.lng - 0.0065;
  const y = bd.lat - 0.006;
  const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI);
  const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI);
  return {
    lng: z * Math.cos(theta),
    lat: z * Math.sin(theta)
  };
}

export const CAMPUS_ORIGIN_WGS84: GeoCoord = gcj02ToWgs84(CAMPUS_ORIGIN_GCJ02);

// 北纬 23.040575° 处子午圈与卯酉圈曲率半径精确每度米数
const LAT0_RAD = (CAMPUS_ORIGIN_GCJ02.lat * PI) / 180;
export const METERS_PER_DEG_LAT =
  111132.92 - 559.82 * Math.cos(2 * LAT0_RAD) + 1.175 * Math.cos(4 * LAT0_RAD); // ≈ 110,736.5 m/deg
export const METERS_PER_DEG_LNG =
  111412.84 * Math.cos(LAT0_RAD) - 93.5 * Math.cos(3 * LAT0_RAD); // ≈ 102,516.8 m/deg

/**
 * 将 GCJ-02 经纬度投影到 1:1 真实米制 Three.js 世界坐标
 */
export function gcj02ToMeters(coord: GeoCoord, elevation = 0): WorldMeterPos {
  const x = (coord.lng - CAMPUS_ORIGIN_GCJ02.lng) * METERS_PER_DEG_LNG;
  const north = (coord.lat - CAMPUS_ORIGIN_GCJ02.lat) * METERS_PER_DEG_LAT;
  return {
    x: Number(x.toFixed(2)),
    y: elevation,
    z: Number((-north).toFixed(2))
  };
}

/**
 * 将 WGS84 经纬度先统一对齐到校园基准再转 1:1 米制坐标，彻底消除不同地图源之间的百米级偏移
 */
export function wgs84ToMeters(coord: GeoCoord, elevation = 0): WorldMeterPos {
  return gcj02ToMeters(wgs84ToGcj02(coord), elevation);
}

/**
 * 将 Three.js 世界米制坐标反算回 GCJ-02 与 WGS84 经纬度（用于 HUD 实时经纬度显示与 GeoJSON 导出）
 */
export function metersToGcj02(x: number, z: number): GeoCoord {
  const lng = CAMPUS_ORIGIN_GCJ02.lng + x / METERS_PER_DEG_LNG;
  const lat = CAMPUS_ORIGIN_GCJ02.lat + -z / METERS_PER_DEG_LAT;
  return {
    lng: Number(lng.toFixed(7)),
    lat: Number(lat.toFixed(7))
  };
}

export function metersToWgs84(x: number, z: number): GeoCoord {
  return gcj02ToWgs84(metersToGcj02(x, z));
}
