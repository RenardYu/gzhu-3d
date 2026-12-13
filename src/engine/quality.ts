export const profiles = {
  low:       { pixelRatio: 0.8, shadow:  512, distance: 460, reflection: 0,    foliage: 50 },
  medium:    { pixelRatio: 1,   shadow: 1024, distance: 700, reflection: 0,    foliage: 100 },
  high:      { pixelRatio: 1.3, shadow: 2048, distance: 960, reflection: 512,  foliage: 175 },
  ultra:     { pixelRatio: 1.6, shadow: 3072, distance: 1300,reflection: 768,  foliage: 275 },
  cinematic: { pixelRatio: 2,   shadow: 4096, distance: 2200,reflection: 1280, foliage: 450 }
};
export type Quality = keyof typeof profiles;
export function qualityFor(value: string | null): Quality {
  return value && Object.hasOwnProperty.call(profiles, value) ? value as Quality : 'high';
}
