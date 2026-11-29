import { create } from 'zustand';

export interface WeatherData {
  city: string;
  cityEn: string;
  country: string;
  temperature: number;
  temperatureMax: number;
  temperatureMin: number;
  weather: string;
  weatherId: string;
  humidity: number;
  windDirection: string;
  windLevel: number;
  windSpeed: number;
  pressure: number;
  visibility: number;
  uvIndex: string;
  airQuality: string;
  sunrise: string;
  sunset: string;
  icon: string;
  feelsLike: number;
  updateTime: string;
  aqi: number;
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
  fetchLocation: () => Promise<string | null>;
  fetchWeather: (force?: boolean) => Promise<void>;
}

// Open-Meteo 免费 API：无需 Key、无需注册，支持浏览器跨域直连
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
// 所有定位方式都失败时的兜底位置（上饶）
const DEFAULT_LOCATION = { lat: 28.45, lon: 117.94, city: '上饶' };
const CACHE_KEY = 'open_meteo_weather_cache';
const CACHE_TTL = 10 * 60 * 1000; // 10 分钟

// WMO 天气代码 → 中文描述。
// 描述中刻意保留 晴/雨/雪/雷/雾/云/阴/大/强 等关键字，
// 以兼容 WeatherCard 的图标判断 与 getWeatherType 的特效判断。
const WEATHER_CODE_MAP: Record<number, string> = {
  0: '晴',
  1: '大部晴朗',
  2: '局部多云',
  3: '阴',
  45: '雾',
  48: '冻雾',
  51: '小毛毛雨',
  53: '毛毛雨',
  55: '大毛毛雨',
  56: '冻毛毛雨',
  57: '冻毛毛雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  66: '冻雨',
  67: '冻雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  77: '雪粒',
  80: '小阵雨',
  81: '阵雨',
  82: '强阵雨',
  85: '小阵雪',
  86: '强阵雪',
  95: '雷暴',
  96: '雷暴伴冰雹',
  99: '雷暴伴强冰雹',
};

function mapWeatherText(code: number): string {
  return WEATHER_CODE_MAP[code] ?? '未知';
}

// 风向角度（0°=北，顺时针）→ 中文八方位
const WIND_DIRS = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
function windDirectionToText(deg: number): string {
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return WIND_DIRS[idx];
}

// 风速 km/h → 蒲福风级（0~12）
function windSpeedToLevel(kmh: number): number {
  const thresholds = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
  for (let i = 0; i < thresholds.length; i++) {
    if (kmh < thresholds[i]) return i;
  }
  return 12;
}

// US AQI 数值 → 中文等级描述
function aqiToText(aqi: number): string {
  if (aqi <= 50) return '优';
  if (aqi <= 100) return '良';
  if (aqi <= 150) return '轻度污染';
  if (aqi <= 200) return '中度污染';
  if (aqi <= 300) return '重度污染';
  return '严重污染';
}

// 把 "2026-11-29T06:41" 截成 "06:41"
function toTimeOnly(iso: string): string {
  if (!iso) return '--:--';
  const t = iso.split('T')[1];
  return t ? t.slice(0, 5) : '--:--';
}

interface WeatherCacheEntry {
  data: WeatherData;
  isDefaultLocation: boolean;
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

function setCache(data: WeatherData, isDefaultLocation: boolean): void {
  try {
    const entry: WeatherCacheEntry = { data, isDefaultLocation, timestamp: Date.now() };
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
          set({ location: city });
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
      if (data?.latitude != null && data?.longitude != null) {
        set({ coords: { lat: Number(data.latitude), lon: Number(data.longitude) } });
      }
      if (data?.city) {
        set({ location: data.city });
        return data.city;
      }
      return null;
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
        set({ data: cached.data, isDefaultLocation: cached.isDefaultLocation, isLoading: false });
        return;
      }
    } else {
      clearCache();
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
        current:
          'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,visibility,is_day',
        daily:
          'temperature_2m_max,temperature_2m_min,sunrise,sunset,weather_code,wind_speed_10m_max,wind_direction_10m_dominant',
        timezone: 'auto',
      });

      // 并行请求天气预报 + 空气质量（两个接口均免费、无需 Key）
      const [forecastRes, airRes] = await Promise.all([
        fetch(`${FORECAST_URL}?${params.toString()}`),
        fetch(
          `${AIR_QUALITY_URL}?latitude=${coords.lat}&longitude=${coords.lon}&current=us_aqi,pm2_5,pm10&timezone=auto`,
        ),
      ]);

      if (!forecastRes.ok) {
        throw new Error(`天气接口请求失败 (${forecastRes.status})`);
      }

      const f = await forecastRes.json();
      const cur = f?.current ?? {};
      const daily = f?.daily ?? {};

      let aqi = 0;
      if (airRes.ok) {
        const a = await airRes.json();
        aqi = Number(a?.current?.us_aqi) || 0;
      }

      const weatherCode = Number(cur.weather_code) ?? 0;
      const weatherText = mapWeatherText(weatherCode);
      const windSpeedKmh = Number(cur.wind_speed_10m) || 0;

      const weather: WeatherData = {
        city,
        cityEn: '',
        country: '中国',
        temperature: Math.round(Number(cur.temperature_2m) || 0),
        temperatureMax: Math.round(Number(daily.temperature_2m_max?.[0]) || 0),
        temperatureMin: Math.round(Number(daily.temperature_2m_min?.[0]) || 0),
        weather: weatherText,
        weatherId: String(weatherCode),
        humidity: Number(cur.relative_humidity_2m) || 0,
        windDirection: windDirectionToText(Number(cur.wind_direction_10m) || 0),
        windLevel: windSpeedToLevel(windSpeedKmh),
        windSpeed: Math.round(windSpeedKmh),
        pressure: Math.round(Number(cur.pressure_msl) || 0),
        visibility: Math.round((Number(cur.visibility) || 0) / 1000), // 米 → 公里
        uvIndex: '未知',
        airQuality: aqi > 0 ? aqiToText(aqi) : '未知',
        sunrise: toTimeOnly(daily.sunrise?.[0]),
        sunset: toTimeOnly(daily.sunset?.[0]),
        icon: getWeatherIcon(weatherText),
        feelsLike: Math.round(Number(cur.apparent_temperature) || 0),
        updateTime: cur.time || new Date().toISOString(),
        aqi,
      };

      set({ data: weather, isDefaultLocation, error: null });
      setCache(weather, isDefaultLocation);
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
    return data?.city || data?.locality || data?.principalSubdivision || null;
  } catch (err) {
    console.warn('逆地理编码失败', err);
    return null;
  }
}

function getWeatherIcon(weather: string): string {
  if (weather.includes('晴')) return 'sun';
  if (weather.includes('雨')) return 'rain';
  if (weather.includes('雪')) return 'snow';
  if (weather.includes('云') || weather.includes('阴')) return 'cloud';
  if (weather.includes('雷')) return 'thunder';
  if (weather.includes('雾') || weather.includes('霾')) return 'fog';
  return 'cloud';
}

export function getWeatherType(weather: WeatherData): WeatherType {
  const w = weather.weather;
  if (w.includes('雪')) {
    if (w.includes('大') || w.includes('强') || weather.windLevel >= 6) return 'heavy_snow';
    return 'snow';
  }
  if (w.includes('雷')) return 'thunder';
  if (w.includes('雨')) {
    if (w.includes('大') || w.includes('强') || weather.aqi > 100 || weather.windLevel >= 5) return 'heavy_rain';
    return 'rain';
  }
  if (w.includes('雾') || w.includes('霾')) return 'fog';
  if (w.includes('晴')) return 'sunny';
  return 'cloudy';
}
