import { create } from 'zustand';

export interface WeatherData {
  city: string;
  temperature: number;
  weather: string;
  humidity: number;
  windDirection: string;
}

export type WeatherType =
  | 'sunny'
  | 'cloudy'
  | 'rain'
  | 'heavy_rain'
  | 'snow'
  | 'heavy_snow'
  | 'thunder'
  | 'fog';

interface Coords {
  lat: number;
  lon: number;
}

interface WeatherStore {
  data: WeatherData | null;
  isLoading: boolean;
  error: string | null;
  location: string | null;
  coords: Coords | null;
  isDefaultLocation: boolean;
  isIpLocation: boolean;
  fetchLocation: () => Promise<string | null>;
  fetchWeather: (force?: boolean) => Promise<void>;
}

// Open-Meteo 免费天气 API：无需 Key、无需注册，支持浏览器跨域直连
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
// 所有定位方式都失败时的兜底位置（北京）
const DEFAULT_LOCATION = { lat: 39.9075, lon: 116.3972, city: '北京' };
const CACHE_KEY = 'open_meteo_weather_cache_v2';
const CACHE_TTL = 10 * 60 * 1000; // 10 分钟

// WMO 天气代码 → 常用中文天气表述
const WEATHER_CODE_MAP: Record<number, string> = {
  0: '晴',
  1: '晴',
  2: '多云',
  3: '阴',
  45: '雾',
  48: '雾',
  51: '小雨',
  53: '小雨',
  55: '小雨',
  56: '冻雨',
  57: '冻雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  66: '冻雨',
  67: '冻雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  77: '小雪',
  80: '阵雨',
  81: '阵雨',
  82: '暴雨',
  85: '阵雪',
  86: '大雪',
  95: '雷阵雨',
  96: '雷阵雨',
  99: '雷阵雨',
};

function mapWeatherText(code: number): string {
  return WEATHER_CODE_MAP[code] ?? '未知';
}

// 风向角度（0°=北，顺时针）→ 中文八方位
const WIND_DIRS = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
function windDirectionToText(deg: number): string {
  const idx = Math.round((deg % 360) / 45) % 8;
  return WIND_DIRS[idx];
}

interface WeatherCacheEntry {
  data: WeatherData;
  isDefaultLocation: boolean;
  isIpLocation: boolean;
  timestamp: number;
}

function getCache(): WeatherCacheEntry | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const entry = JSON.parse(raw) as WeatherCacheEntry;
    if (Date.now() - entry.timestamp < CACHE_TTL) return entry;
  } catch {
    /* ignore */
  }
  return null;
}

function setCache(data: WeatherData, isDefaultLocation: boolean, isIpLocation: boolean): void {
  try {
    const entry: WeatherCacheEntry = { data, isDefaultLocation, isIpLocation, timestamp: Date.now() };
    localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    /* ignore */
  }
}

function clearCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    /* ignore */
  }
}

export const useWeatherStore = create<WeatherStore>((set, get) => ({
  data: null,
  isLoading: false,
  error: null,
  location: null,
  coords: null,
  isDefaultLocation: false,
  isIpLocation: false,

  fetchLocation: async () => {
    // 1) 浏览器定位 → 拿到经纬度，再逆地理编码出城市名
    try {
      if ('geolocation' in navigator) {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: false,
            timeout: 5000,
            maximumAge: 60000,
          });
        });
        const { latitude, longitude } = position.coords;
        set({ coords: { lat: latitude, lon: longitude } });
        const city = await reverseGeocode(latitude, longitude);
        if (city) {
          set({ location: city, isIpLocation: false, isDefaultLocation: false });
          return city;
        }
      }
    } catch (err) {
      console.warn('浏览器定位失败，回退到 IP 定位', err instanceof Error ? err.message : err);
    }

    // 2) IP 定位 → 经纬度 + 城市名
    try {
      const res = await fetch('https://ipwho.is/');
      if (!res.ok) {
        throw new Error(`IP 定位接口请求失败 (${res.status})`);
      }
      const data = await res.json();
      if (data?.success === false) {
        throw new Error(data.message || 'IP 定位接口返回失败');
      }
      if (data?.latitude == null || data?.longitude == null) {
        throw new Error('IP 定位接口未返回坐标');
      }
      const latitude = Number(data.latitude);
      const longitude = Number(data.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        throw new Error('IP 定位接口返回了无效坐标');
      }
      const city = await reverseGeocode(latitude, longitude);
      set({
        coords: { lat: latitude, lon: longitude },
        location: city,
        isIpLocation: true,
        isDefaultLocation: false,
      });
      return city;
    } catch (err) {
      console.error('IP 定位失败', err);
      return null;
    }
  },

  fetchWeather: async (force = false) => {
    set({ isLoading: true, error: null });

    // 非强制刷新时优先命中本地缓存，减少对免费接口的调用
    if (!force) {
      const cached = getCache();
      if (cached) {
        set({
          data: cached.data,
          isDefaultLocation: cached.isDefaultLocation,
          isIpLocation: cached.isIpLocation,
          isLoading: false,
        });
        return;
      }
    } else {
      clearCache();
      set({ coords: null, location: null, isDefaultLocation: false, isIpLocation: false });
    }

    try {
      // 确保拿到坐标
      let coords = get().coords;
      if (!coords) {
        await get().fetchLocation();
        coords = get().coords;
      }
      let isDefaultLocation = false;
      if (!coords) {
        coords = { lat: DEFAULT_LOCATION.lat, lon: DEFAULT_LOCATION.lon }; // 全部定位失败的兜底
        isDefaultLocation = true;
      }

      const city = isDefaultLocation ? DEFAULT_LOCATION.city : get().location || '未知城市';

      const params = new URLSearchParams({
        latitude: String(coords.lat),
        longitude: String(coords.lon),
        current: 'temperature_2m,relative_humidity_2m,weather_code,wind_direction_10m',
      });

      const forecastRes = await fetch(`${FORECAST_URL}?${params.toString()}`);
      if (!forecastRes.ok) {
        throw new Error(`天气接口请求失败 (${forecastRes.status})`);
      }

      const f = await forecastRes.json();
      const cur = f?.current ?? {};
      const weatherCode = Number(cur.weather_code) || 0;
      const weather: WeatherData = {
        city,
        temperature: Math.round(Number(cur.temperature_2m) || 0),
        weather: mapWeatherText(weatherCode),
        humidity: Number(cur.relative_humidity_2m) || 0,
        windDirection: windDirectionToText(Number(cur.wind_direction_10m) || 0),
      };

      const isIpLocation = !isDefaultLocation && get().isIpLocation;
      set({ data: weather, isDefaultLocation, isIpLocation, error: null });
      setCache(weather, isDefaultLocation, isIpLocation);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '获取天气失败';
      console.error('天气接口调用失败', err);
      set({ data: null, error: msg });
    } finally {
      set({ isLoading: false });
    }
  },
}));

async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`,
    );
    if (!res.ok) {
      throw new Error(`逆地理编码接口请求失败 (${res.status})`);
    }
    const data = await res.json();
    const city = data?.city || data?.locality || data?.principalSubdivision;
    return typeof city === 'string' && city ? city.replace(/市$/, '') : null;
  } catch (err) {
    console.warn('逆地理编码失败', err);
    return null;
  }
}

export function getWeatherType(weather: WeatherData): WeatherType {
  const w = weather.weather;
  if (w.includes('雪')) {
    return w.includes('大') ? 'heavy_snow' : 'snow';
  }
  if (w.includes('雷')) return 'thunder';
  if (w.includes('雨')) {
    return w.includes('大') || w.includes('暴') ? 'heavy_rain' : 'rain';
  }
  if (w.includes('雾') || w.includes('霾')) return 'fog';
  if (w.includes('晴')) return 'sunny';
  return 'cloudy';
}
