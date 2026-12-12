import * as THREE from 'three';
import { CAMPUS_ORIGIN_WGS84 } from './coordinates';

export type TimePreset = 'dawn' | 'noon' | 'dusk' | 'night';

export interface SolarSolution {
  elevationDeg: number;
  azimuthDeg: number; // 从正北顺时针角度 (0°=北, 90°=东, 180°=南, 270°=西)
  direction: THREE.Vector3; // 指向太阳的单位向量 (+X=东, +Y=上, +Z=南)
  localTimeLabel: string;
}

/**
 * 基于广州大学大学城校区真实经纬度 (WGS84: 23.038°N, 113.365°E, UTC+8) 的天文太阳位置计算
 * 北回归线 (23.44°N) 紧邻广州番禺，正午太阳高度角极高、阴影紧凑写实。
 */
export function computeGzhuSolarPosition(
  month: number,
  day: number,
  hourBeijing: number
): SolarSolution {
  const latRad = THREE.MathUtils.degToRad(CAMPUS_ORIGIN_WGS84.lat);
  const lng = CAMPUS_ORIGIN_WGS84.lng;

  // 计算儒略日近似年积日 N
  const monthDays = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const dayOfYear = (monthDays[Math.max(0, Math.min(11, month - 1))] ?? 0) + day;

  // 太阳赤纬角 delta (Spencer 公式简化)
  const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hourBeijing - 12) / 24);
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma);

  // 均时差 (分钟) 与广州番禺地方真太阳时修正（东八区中央经线 120°E，广大约 113.37°E，真太阳时比北京时间晚约 26.5 分钟）
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const trueSolarMinutes = hourBeijing * 60 + eqTime + 4 * (lng - 120);
  const hourAngleRad = THREE.MathUtils.degToRad(trueSolarMinutes / 4 - 180);

  // 太阳高度角
  const sinEl =
    Math.sin(latRad) * Math.sin(decl) +
    Math.cos(latRad) * Math.cos(decl) * Math.cos(hourAngleRad);
  const elRad = Math.asin(THREE.MathUtils.clamp(sinEl, -1, 1));

  // 太阳方位角（从正北顺时针）
  const cosAz =
    (Math.sin(decl) - Math.sin(latRad) * Math.sin(elRad)) /
    Math.max(1e-5, Math.cos(latRad) * Math.cos(elRad));
  let azRad = Math.acos(THREE.MathUtils.clamp(cosAz, -1, 1));
  if (hourAngleRad > 0) {
    azRad = 2 * Math.PI - azRad;
  }

  // 转换到 Three.js 右手系 (+X=East, +Y=Up, -Z=North, +Z=South)
  const cosEl = Math.cos(elRad);
  const dirX = cosEl * Math.sin(azRad);
  const dirY = Math.sin(elRad);
  const dirZ = -cosEl * Math.cos(azRad);

  const hh = Math.floor(hourBeijing);
  const mm = Math.round((hourBeijing - hh) * 60);
  const localTimeLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} CST`;

  return {
    elevationDeg: Number(THREE.MathUtils.radToDeg(elRad).toFixed(2)),
    azimuthDeg: Number(THREE.MathUtils.radToDeg(azRad).toFixed(2)),
    direction: new THREE.Vector3(dirX, dirY, dirZ).normalize(),
    localTimeLabel
  };
}

export function getPresetSolarPosition(preset: TimePreset): SolarSolution {
  // 采用广州秋季学期开学校园晴朗日（10月中旬）的真实太阳轨迹
  switch (preset) {
    case 'dawn':
      return computeGzhuSolarPosition(10, 15, 6.85); // 06:51 清晨东偏南低角度晨光
    case 'noon':
      return computeGzhuSolarPosition(10, 15, 12.45); // 12:27 广州真太阳正午高角度日照
    case 'dusk':
      return computeGzhuSolarPosition(10, 15, 17.55); // 17:33 珠江岸西偏南暖金落日
    case 'night':
      return computeGzhuSolarPosition(10, 15, 21.5); // 21:30 校园夜晚
  }
}
