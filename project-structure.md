# 个人网站前端项目架构文档

> **快速导航**：新手上路建议按顺序阅读 → [快速开始](#0-快速开始) → [页面布局](#5-dashboard-页面布局详解) → [核心概念](#9-核心设计概念) → [文件索引](#11-文件索引)

## 0. 快速开始

### 环境要求

- Node.js >= 18
- npm 或 pnpm

### 三步启动项目

```bash
# 1. 安装依赖
npm install

# 2. 启动开发服务器
npm run dev

# 3. 构建生产版本
npm run build
```

### 项目亮点速览

- 🧭 **个人门户定位**：单页、单屏、无滚动的起始页仪表盘，聚合时间/天气/音乐/热搜/快捷入口
- 🎨 **雨夜赛博风格**：深色主题 + 青色光晕 + 玻璃态卡片
- 🌧️ **Canvas 天气动画**：雨/雪/雾/晴/多云/雷雨 6种天气效果
- 🎵 **音乐播放器**：随机音乐、进度条、重试机制
- 🗂️ **作品集弹窗**：快捷导航内点击「作品集」打开项目卡片模态框（遮罩 / 关闭按钮 / Esc 关闭）
- 🖱️ **自定义光标**：青色发光圆点 + 悬停放大效果
- 📱 **响应式布局**：从手机到大屏全适配
- ⚡ **性能优化**：对象池、GPU合成层、预渲染等多种优化手段

### 第一次启动注意事项

1. **天气接口**：当前硬编码为 `http://127.0.0.1:3000/上饶`，需要本地启动天气服务或修改地址
2. **第三方 API**：壁纸、音乐、语录、热搜等依赖 `v2.xxapi.cn`，需确保网络可访问
3. **天气效果**：`WeatherEffect` 组件默认被注释，需要时手动启用

## 1. 项目概述

本项目是一个**个人门户 / 起始页（Dashboard）**型网站，而不是内容型博客。

- **形态**：单路由、单屏、无滚动的全屏仪表盘，打开即聚合时间、天气、音乐、B 站热搜、每日一言、历史上的今天与快捷入口
- **内容**：站内不生产文章，博客内容位于外部 Knowledge Base 站点，这里只做入口聚合
- **风格**：深色 + 青色光晕 + 玻璃态的「雨夜赛博」视觉，强调氛围感与动效
- **架构**：纯前端，无后端与数据库，数据来自第三方公共 API，构建产物可直接静态部署

### 数据组织约定

| 类型 | 位置 | 示例 |
|------|------|------|
| 静态配置数据（不参与动态处理） | `src/data/` | 快捷导航入口、作品集列表 |
| 跨组件共享 / 动态处理的状态 | `src/store/` | 天气数据（Zustand） |
| 仅当前组件使用的 UI 状态 | 组件内 `useState` | 作品集模态框开关 |

### 技术栈

| 分类 | 技术 | 版本 | 用途 |
|------|------|------|------|
| 构建工具 | Vite | ^6.3.5 | 开发服务器 + 打包 |
| 前端框架 | React | ^18.3.1 | UI 框架 |
| 编程语言 | TypeScript | ~5.8.3 | 类型安全 |
| 样式方案 | Tailwind CSS | ^3.4.17 | 原子化 CSS |
| 状态管理 | Zustand | ^5.0.3 | 全局状态（天气） |
| 路由管理 | React Router DOM | ^7.3.0 | 哈希路由 |
| 图标库 | Lucide React | ^0.511.0 | SVG 图标 |
| 工具函数 | clsx / tailwind-merge | ^2.1.1 / ^3.0.2 | 类名合并 |

## 2. 项目结构

```
src/
├── components/           # 功能组件目录
│   ├── datetime/        # 日期时间组件
│   │   └── DateTimeDisplay.tsx
│   ├── history/         # 历史今天组件
│   │   └── HistoryToday.tsx
│   ├── links/           # 快捷导航 / 作品集组件
│   │   └── QuickLinks.tsx
│   ├── music/           # 音乐播放器组件
│   │   └── MusicPlayer.tsx
│   ├── quote/           # 每日一句组件
│   │   └── DailyQuote.tsx
│   ├── weather/         # 天气组件
│   │   ├── WeatherCard.tsx
│   │   └── WeatherEffect.tsx
│   └── zodiac/          # 星座运势组件
│       └── ZodiacFortune.tsx
├── pages/               # 页面目录
│   └── Dashboard.tsx    # 主仪表盘页面
├── data/                # 静态数据目录
│   └── quickLinks.ts    # 快捷导航入口 + 作品集数据
├── store/               # 状态管理目录
│   └── weather.ts       # 天气状态管理（Zustand）
├── lib/                 # 通用工具
│   └── utils.ts         # 类名合并（cn）
├── assets/              # 本地资源
├── App.tsx              # 应用根组件
├── main.tsx             # React 入口文件
└── index.css            # 全局样式文件
```

> 静态资源（logo、favicon、雨声/雷声音效）位于 `public/` 目录，通过 `import.meta.env.BASE_URL` 或根路径引用。

## 3. 架构设计

### 3.1 整体架构

```
┌─────────────────────────────────────────────────────────────┐
│                       main.tsx                              │
│                   ReactDOM.createRoot                        │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                        App.tsx                              │
│              HashRouter + Routes + Route                    │
└───────────────────────────┬─────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Dashboard.tsx                            │
│              主仪表盘 - 整合所有功能组件                       │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  背景层：壁纸 + 光晕动画 + 天气效果                    │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  内容层：Grid 布局的各个功能卡片                       │    │
│  │  Logo | DateTime+Weather | MusicPlayer | B站热搜      │    │
│  │  每日一言 | HistoryToday | QuickLinks                 │    │
│  └─────────────────────────────────────────────────────┘    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  交互层：自定义光标 + 点击波纹                        │    │
│  └─────────────────────────────────────────────────────┘    │
└───────────────────────────┬─────────────────────────────────┘
                            │
           ┌────────────────┼────────────────┬────────────────┐
           ▼                ▼                ▼                ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ DateTimeDisplay │ │  DailyQuote     │ │  WeatherCard    │ │   MusicPlayer   │
│    日期时间      │ │   每日一句      │ │    天气卡片     │ │    音乐播放器   │
└─────────────────┘ └─────────────────┘ └─────────────────┘ └─────────────────┘
           │                │                │                │
           │                │                ▼                ▼
           │                │         WeatherEffect      QuickLinks
           │                │           天气动画效果       快捷导航
           │                ▼
           │         WeatherStore (Zustand)
           │              天气状态管理
           ▼
    useEffect 计时器
    每秒更新时间
```

### 3.2 组件职责

| 组件 | 职责 | 数据源 | 核心特性 |
|------|------|--------|----------|
| **DateTimeDisplay** | 显示北京时间（时分秒、年月日、星期） | 内置 `setInterval` 计时器 | 每秒自动更新，支持紧凑模式 |
| **DailyQuote** | 展示每日一句（爱情公寓风格） | `v2.xxapi.cn/api/aiqinggongyu` | 支持手动刷新，加载状态提示 |
| **WeatherCard** | 显示实时天气信息 | WeatherStore | 温度、湿度、风速、空气质量、日出日落、体感温度、能见度、气压，支持紧凑模式 |
| **WeatherEffect** | Canvas 渲染天气动画效果 | WeatherStore | 雨/雪/雾/晴天/多云/雷雨动画，鼠标交互 |
| **MusicPlayer** | 音乐播放器 | `v2.xxapi.cn/api/randomkuwo` | 播放控制、进度条、重试机制（10次） |
| **QuickLinks** | 快捷入口导航 + 作品集弹窗 | `src/data/quickLinks.ts` | 个人博客、GitHub、作品集（点击打开模态框，支持遮罩 / 关闭按钮 / Esc 关闭） |
| **ZodiacFortune** | 星座运势查询（组件已实现，当前未挂载到 Dashboard） | 本地随机生成 | 12星座选择，恋爱/事业/财运运势 |
| **HistoryToday** | 历史上的今天事件 | `v2.xxapi.cn/api/history` | 日期解析、最多显示6条记录 |

### 3.3 状态管理

项目使用 **Zustand** 进行状态管理，目前仅有天气状态管理。快捷导航与作品集属于静态数据，放在 `src/data/quickLinks.ts`，不进入 store。

**WeatherStore (`src/store/weather.ts`)**

- **状态字段**：
  - `data`: `WeatherData | null` - 天气数据对象
  - `isLoading`: `boolean` - 加载状态
  - `error`: `string | null` - 错误信息
  - `location`: `string | null` - 当前定位城市

- **动作方法**：
  - `fetchLocation()`: 获取地理位置（优先浏览器定位，回退IP定位）
  - `fetchWeather()`: 获取天气数据

- **辅助函数**：
  - `getWeatherIcon(weather)`: 根据天气文字获取图标类型
  - `getWeatherType(data)`: 判断天气类型（sunny/cloudy/rain/heavy_rain/snow/heavy_snow/thunder/fog）

- **WeatherData 接口字段**：

| 字段 | 类型 | 说明 |
|------|------|------|
| city | string | 城市名称 |
| temperature | number | 当前温度 |
| temperatureMax | number | 最高温度 |
| temperatureMin | number | 最低温度 |
| weather | string | 天气描述 |
| humidity | number | 湿度 |
| windDirection | string | 风向 |
| windLevel | number | 风力等级 |
| sunrise | string | 日出时间 |
| sunset | string | 日落时间 |
| airQuality | string | 空气质量等级 |
| aqi | number | AQI指数 |

### 3.4 样式架构

项目采用 **Tailwind CSS** 进行样式管理，结合自定义 CSS 和组件层样式：

- **基础样式**（`@tailwind base`）：重置样式、全局字体、背景色
- **组件样式**（`@layer components`）：
  - `.glass-card`: 玻璃态卡片（backdrop-blur 4px）
  - `.glow-text`: 发光文字效果（青色光晕）
  - `.glow-border`: 发光边框效果
  - `.cyber-line`: 赛博朋克风格分割线
- **全局样式**：自定义光标、点击波纹、动画关键帧、滚动条样式

**主题色彩体系**：

| 颜色 | 值 | 用途 |
|------|-----|------|
| 背景色 | `#000a1a` | 页面主背景 |
| 文字主色 | `#e6f1ff` | 主要文字 |
| 青色光晕 | `#00f0ff` | 强调色、发光效果 |
| 玻璃态背景 | `rgba(255,255,255,0.03)` | 卡片背景 |
| 玻璃态边框 | `rgba(255,255,255,0.06)` | 卡片边框 |

### 3.5 路由设计

项目采用 **HashRouter**（哈希路由），适合静态站点部署：

```
/                     → Dashboard 主页面
```

目前仅包含一个主页面，所有功能模块都集成在 Dashboard 中。

## 4. 核心功能模块

### 4.1 日期时间模块

- 实时显示北京时间（时:分:秒）
- 显示年月日和星期
- 每秒钟自动更新（`setInterval`）
- 支持紧凑模式（响应式布局）
- 性能优化：`React.memo` + `useMemo` 缓存计算结果

### 4.2 每日一句模块

- 从 API 获取爱情公寓风格语录
- 支持手动刷新
- 加载状态提示
- 性能优化：`React.memo` + `useCallback` 稳定回调引用

### 4.3 天气模块

- **数据获取**：通过浏览器定位或 IP 定位获取城市，然后调用天气 API
- **数据展示**：温度、湿度、风力、空气质量、日出日落时间
- **动画效果**（Canvas）：
  - 雨：雨滴下落、涟漪、水花
  - 雪：雪花飘落、鼠标交互
  - 雾：粒子扩散效果
  - 晴天/多云：背景渐变
  - 雷雨：特殊背景 + 闪电效果
- **交互效果**：鼠标碰撞检测、点击涟漪
- **音效**：雨声（Web Audio API）

### 4.4 音乐播放器模块

- **数据源**：酷我音乐随机 API（`randomkuwo`）
- **核心功能**：
  - 播放/暂停控制
  - 下一首切换
  - 进度条拖动
  - 封面展示
- **容错机制**：最多重试 10 次，每次间隔 3 秒
- **加载状态**：骨架屏加载动画

### 4.5 快捷导航与作品集模块

- 3 个入口：个人博客、GitHub、作品集
- 数据统一维护在 `src/data/quickLinks.ts`（`links` / `projects`），调整入口只需改该文件
- 个人博客、GitHub 为外链（新窗口打开）
- 点击「作品集」打开模态框：
  - 卡片展示项目名称、描述、技术栈与外链
  - 支持点击遮罩、右上角关闭按钮、Esc 键关闭
  - 遮罩模糊 + 弹窗上滑淡入动画
- 悬停动画效果（缩放、颜色变化）

### 4.6 星座运势模块（未挂载）

- 组件已实现，但当前未在 Dashboard 中挂载
- 12 星座选择器
- 随机生成运势（恋爱/事业/财运）
- 运势等级用星级表示（★★★★★）
- 星座图标和日期范围展示

### 4.7 历史今天模块

- 获取历史上今天的事件列表
- 日期解析（正则匹配格式：`YYYY年MM月DD日 事件`）
- 最多显示 6 条记录
- 支持手动刷新

### 4.8 B站热搜模块

- **数据源**：`v2.xxapi.cn/api/bilibilihot`
- **缓存策略**：localStorage 缓存 30 分钟
- **展示数量**：最多显示 10 条
- **视觉效果**：前三名带渐变背景色，其余普通样式
- **热度显示**：以"万"为单位显示热度值
- **支持强制刷新**：点击刷新按钮跳过缓存

## 5. Dashboard 页面布局详解

### 5.1 整体结构（从下到上）

```
┌─────────────────────────────────────────────────────────┐
│  Layer 5: 浮层                                           │
│  - 欢迎提示（右上角，3秒后消失）                          │
│  - 数据来源说明（底部，点击展开）                         │
├─────────────────────────────────────────────────────────┤
│  Layer 4: 内容层（z-20）                                 │
│  - Grid 布局的功能卡片（12列 × 2行）                      │
│  - 页脚版权信息                                          │
├─────────────────────────────────────────────────────────┤
│  Layer 3: 装饰层                                         │
│  - 赛博朋克网格线（opacity 0.015）                       │
│  - 光晕动画（3个模糊圆 + pulse 动画）                     │
├─────────────────────────────────────────────────────────┤
│  Layer 2: 壁纸层                                         │
│  - 背景图片（cover + center）                            │
│  - 渐变遮罩 + 2px 模糊（backdrop-blur）                  │
├─────────────────────────────────────────────────────────┤
│  Layer 1: 底色层                                         │
│  - midnight-950 (#000a1a) 深黑蓝色                       │
└─────────────────────────────────────────────────────────┘
```

### 5.2 Grid 卡片布局

**大屏（lg 及以上，12列）**：

```
┌──────────┬──────────┬──────────┬──────────┐
│  Logo    │ DateTime │ Music    │ B站热搜  │  ← 第1行（4 × 3列）
│  3列     │ Weather  │  3列     │  3列     │
└──────────┴──────────┴──────────┴──────────┘

第 2 行：每日一言（6列）｜历史今天（3列）｜快捷导航（3列），三张卡片并排
```

**小屏（md 及以下）**：
- 卡片按 `col-span` 自动换行堆叠，尺寸随断点缩小
- 页面高度固定（`overflow: hidden`），卡片内部各自滚动/截断

### 5.3 Dashboard 状态

| 状态 | 类型 | 说明 |
|------|------|------|
| `wallpaper` | string | 壁纸图片 URL |
| `hotList` | HotItem[] | B站热搜列表 |
| `hotLoading` | boolean | 热搜加载状态 |
| `showWelcome` | boolean | 欢迎提示显示（3秒自动消失） |
| `showApiNotice` | boolean | 数据来源说明展开状态 |
| `interactiveElements` | HTMLElement[] | 可交互元素（供天气效果用） |

## 6. 数据流

### 6.1 启动加载流程

```
App 启动
  ↓
Dashboard 挂载
  ↓
├─→ fetchWeather()         ──→ WeatherStore ──→ WeatherCard
│                             (Zustand)
├─→ fetchWallpaper()        ──→ wallpaper state ──→ 背景层
├─→ fetchHotList()          ──→ hotList state ──→ B站热搜卡片
│                             (带 localStorage 缓存)
├─→ DateTimeDisplay         ──→ setInterval 每秒更新
├─→ MusicPlayer             ──→ fetchSongs() 获取随机歌曲
├─→ DailyQuote              ──→ API 获取语录
├─→ HistoryToday            ──→ API 获取历史事件
└─→ QuickLinks              ──→ 读取 src/data/quickLinks.ts（静态数据，无请求）
```

### 6.2 状态流向

- **全局状态**：WeatherStore（Zustand）→ 供 WeatherCard / WeatherEffect 消费
- **页面状态**：Dashboard 内部 useState → 向下传递 props
- **组件内部状态**：各组件自己的 useState / useRef

## 7. 第三方 API 依赖

| API | 用途 | 地址 | 响应格式 |
|-----|------|------|----------|
| 天气 API | 获取实时天气数据 | `http://127.0.0.1:3000/上饶` | JSON（tem, wea, humidity, win 等） |
| 壁纸 API | 获取每日壁纸 | `v2.xxapi.cn/api/wallpaper?fl=meizi` | JSON（code=200, data=图片URL） |
| 语录 API | 获取每日一句 | `v2.xxapi.cn/api/aiqinggongyu` | JSON（code=200, data=语录文本） |
| 音乐 API | 获取随机歌曲 | `v2.xxapi.cn/api/randomkuwo` | JSON（code=200, title, artist, url, cover） |
| 历史 API | 获取历史事件 | `v2.xxapi.cn/api/history` | JSON（code=200, data=事件数组） |
| 定位 API | IP 定位 | `ipapi.co/json/` | JSON（city 字段） |
| 逆地理编码 | GPS 转城市 | `nominatim.openstreetmap.org/reverse` | JSON（address.city） |

## 8. 优化手段

### 8.1 性能优化

#### 8.1.1 自定义光标优化

- **问题**：使用 `left/top` 定位光标导致浏览器重排，鼠标跟手性差
- **优化方案**：使用 `transform: translate()` 代替 `left/top`，利用 GPU 合成层
- **附加优化**：
  - 添加 `passive: true` 事件监听器，减少浏览器阻塞
  - 添加 `will-change: transform` 提前告知浏览器优化
  - 使用 `margin-left/margin-top` 实现居中偏移（配合 `left:0;top:0`）

#### 8.1.2 壁纸加载优化

- **问题**：图片加载阻塞渲染，导致页面闪烁
- **优化方案**：使用 `Image.onload` 回调，图片加载完成后再设置状态
- **附加优化**：添加 `img.decoding = 'async'` 异步解码不阻塞主线程

#### 8.1.3 玻璃态效果优化

- **问题**：`backdrop-blur(8px)` 过度消耗 GPU 资源
- **优化方案**：降低模糊半径至 `backdrop-blur(4px)`
- **附加优化**：`transition` 从 `all` 改为精确属性（`background, border-color, box-shadow`）

#### 8.1.4 点击波纹优化

- **问题**：快速点击导致波纹元素堆积，消耗内存
- **优化方案**：添加最大数量限制（MAX_RIPPLES = 5）
- **附加优化**：使用 `transform` 代替 `left/top`，添加 `will-change: transform, opacity`

#### 8.1.5 背景动画优化

- **问题**：全屏模糊动画消耗大量 GPU 资源
- **优化方案**：
  - 降低模糊半径（80px → 60px）
  - 减少光晕尺寸（400px → 300px）
  - 添加 `will-change: opacity` 到动画元素

#### 8.1.6 组件性能优化

- **DateTimeDisplay**：添加 `React.memo` 和 `useMemo` 缓存计算结果
- **DailyQuote**：添加 `React.memo` 和 `useCallback` 稳定回调引用

### 8.2 天气效果组件优化

#### 8.2.1 对象池机制

- **问题**：频繁创建/销毁涟漪、水花、爆炸对象导致 GC 压力
- **优化方案**：预分配对象池，使用 `active` 标记管理状态
- **配置**：MAX_RIPPLES = 50, MAX_SPLASHES = 100, MAX_EXPLOSIONS = 20

#### 8.2.2 移除 splice() 操作

- **问题**：`splice()` 删除数组元素是 O(n) 操作，导致大量 GC 压力
- **优化方案**：使用 `active = false` 标记，遍历检查 `!active` 跳过，实现 O(1) 回收

#### 8.2.3 雨滴渐变效果优化

- **问题**：每帧为每个雨滴调用 `createLinearGradient()` 性能开销大（数百次/帧）
- **优化方案**：使用离屏 Canvas 预渲染雨滴精灵，缓存到 Map 中
- **缓存策略**：根据粗细（5种）和长度（7种）离散化，最多 35 种组合

#### 8.2.4 距离检测优化

- **问题**：`Math.sqrt()` 计算开销大
- **优化方案**：使用平方距离比较（`distSq = dx*dx + dy*dy`），比较阈值改为平方值（50²=2500, 80²=6400）

#### 8.2.5 雪花交互修复

- **问题**：鼠标交互时 `splice()` 删除雪花导致数组变化
- **优化方案**：重置雪花位置（`snow.y = -10`）而非删除，与雨滴行为保持一致

#### 8.2.6 爆炸粒子重置修复

- **问题**：爆炸对象复用时有残留粒子导致视觉异常
- **优化方案**：添加 `particleCount` 字段，只处理实际使用的粒子；超出数量的粒子立即置为死亡状态

### 8.3 代码质量优化

- 使用 TypeScript 严格类型检查
- 使用 ESLint 进行代码规范检查
- 使用 React Hooks 最佳实践
- 组件职责单一化
- 事件监听器及时清理（useEffect return）

## 9. 核心设计概念

### 9.1 设计风格：雨夜赛博

**核心元素**：
- **深色背景**：`#000a1a`（深黑蓝色）作为基调
- **青色光晕**：`#00f0ff` 作为强调色，配合发光效果
- **玻璃态卡片**：半透明背景 + backdrop-blur 模糊
- **发光边框**：内发光 + 外发光的双重光晕
- **赛博朋克网格**：极低透明度的网格纹理背景

**字体选择**：
- **衬线体**（Playfair Display）：标题和主要文字，优雅感
- **等宽体**（JetBrains Mono）：数字、时间等数据展示
- **手写体**（Dancing Script）：签名、装饰性文字
- **潦草连笔**（Permanent Marker）：Logo 文字

### 9.2 交互设计模式

**自定义光标**：
- 青色发光圆点跟随鼠标
- 悬停按钮/链接时放大并降低透明度
- 触摸设备自动回退到系统光标

**点击反馈**：
- 青色放射状波纹从点击点扩散
- 最多同时存在 5 个波纹（性能保护）

**卡片悬停**：
- 背景色略微变亮
- 边框变为青色光晕
- 外发光阴影出现

### 9.3 响应式断点

| 断点 | 宽度 | 布局变化 |
|------|------|----------|
| `sm` | 640px | 小屏手机 → 大手机 |
| `md` | 768px | 手机 → 平板 |
| `lg` | 1024px | 平板 → 桌面端 |
| `xl` | 1280px | 普通桌面 → 大屏 |
| `2xl` | 1536px | 大屏 → 超大屏 |

### 9.4 性能优化原则

1. **优先使用 GPU 合成层**：`transform` 和 `opacity` 动画走 GPU
2. **避免重排**：用 `transform` 代替 `left/top/width/height`
3. **减少重绘**：`will-change` 提示浏览器优化
4. **对象池模式**：频繁创建销毁的元素用对象池
5. **缓存策略**：API 数据 localStorage 缓存、图片预加载
6. **节流与限制**：波纹数量上限、粒子数量上限

## 10. 构建配置

### 10.1 Vite 配置

**vite.config.ts**

- **基础路径**：`base: './'`（相对路径，适合静态部署）
- **构建选项**：`sourcemap: 'hidden'`（隐藏 sourcemap）
- **插件**：
  - `@vitejs/plugin-react`：React 支持，集成 Babel（含 `react-dev-locator`）
  - `vite-tsconfig-paths`：TypeScript 路径别名支持

### 10.2 Tailwind CSS 配置

**tailwind.config.js**

- **深色模式**：`darkMode: "class"`
- **自定义颜色**：
  - `midnight`：深蓝紫色系（11 个色阶，从 50 到 950）
  - `cyan.glow`：`#00f0ff`（青色光晕强调色）
  - `cyan.soft`：`#4fd1c5`（柔和青色）
  - `glass`：玻璃态颜色（背景、边框、悬停状态）
- **自定义字体**：
  - `mono`：JetBrains Mono / Fira Code
  - `serif`：Playfair Display / Georgia
  - `script`：Dancing Script（手写风格）
- **自定义动画**：`pulse-glow`、`fade-in`、`slide-up`、`float`

### 10.3 PostCSS 配置

**postcss.config.js**

- 标准配置：`tailwindcss` + `autoprefixer`

## 11. 文件索引

### 11.1 快速查找

| 你想找 | 文件路径 | 关键字 |
|--------|----------|--------|
| 主页面 | [Dashboard.tsx](file:///home/mobei/project/personal-website/client/src/pages/Dashboard.tsx) | Dashboard, 布局, 壁纸, 热搜 |
| 天气状态 | [weather.ts](file:///home/mobei/project/personal-website/client/src/store/weather.ts) | Zustand, fetchWeather, WeatherData |
| 天气动画 | [WeatherEffect.tsx](file:///home/mobei/project/personal-website/client/src/components/weather/WeatherEffect.tsx) | Canvas, 雨滴, 对象池 |
| 天气卡片 | [WeatherCard.tsx](file:///home/mobei/project/personal-website/client/src/components/weather/WeatherCard.tsx) | AQI, 日出日落, 体感温度 |
| 日期时间 | [DateTimeDisplay.tsx](file:///home/mobei/project/personal-website/client/src/components/datetime/DateTimeDisplay.tsx) | 北京时间, setInterval |
| 音乐播放器 | [MusicPlayer.tsx](file:///home/mobei/project/personal-website/client/src/components/music/MusicPlayer.tsx) | audio, randomkuwo, 重试 |
| 每日一句 | [DailyQuote.tsx](file:///home/mobei/project/personal-website/client/src/components/quote/DailyQuote.tsx) | aiqinggongyu, 语录 |
| 快捷导航 / 作品集 | [QuickLinks.tsx](file:///home/mobei/project/personal-website/client/src/components/links/QuickLinks.tsx) | 作品集, 模态框, 快捷入口 |
| 静态数据 | [quickLinks.ts](file:///home/mobei/project/personal-website/client/src/data/quickLinks.ts) | links, projects, 个人博客, GitHub |
| 通用工具 | [utils.ts](file:///home/mobei/project/personal-website/client/src/lib/utils.ts) | cn, clsx, tailwind-merge |
| 星座运势 | [ZodiacFortune.tsx](file:///home/mobei/project/personal-website/client/src/components/zodiac/ZodiacFortune.tsx) | 12星座, 随机生成 |
| 历史今天 | [HistoryToday.tsx](file:///home/mobei/project/personal-website/client/src/components/history/HistoryToday.tsx) | 历史事件, 日期解析 |
| 全局样式 | [index.css](file:///home/mobei/project/personal-website/client/src/index.css) | 玻璃态, 光标, 波纹, 动画 |
| 路由入口 | [App.tsx](file:///home/mobei/project/personal-website/client/src/App.tsx) | HashRouter, Routes |
| React 入口 | [main.tsx](file:///home/mobei/project/personal-website/client/src/main.tsx) | createRoot, StrictMode |

### 11.2 常用工具类速查

| 效果 | Tailwind 类 | CSS 值 |
|------|-------------|--------|
| 玻璃态卡片 | `glass-card` | 半透明 + blur(4px) |
| 发光文字 | `glow-text` | 青色 text-shadow |
| 发光边框 | `glow-border` | 内外双重 box-shadow |
| 主背景色 | `bg-midnight-950` | `#000a1a` |
| 强调色 | `text-cyan-glow` | `#00f0ff` |
| 淡入动画 | `animate-fade-in` | 0.6s ease-out |
| 上滑动画 | `animate-slide-up` | 0.5s ease-out |
| 漂浮动画 | `animate-float` | 6s ease-in-out infinite |

## 12. 开发技巧与常见问题

### 12.1 添加新功能卡片

1. 在 `src/components/` 下创建新组件目录
2. 组件使用 `glass-card` 和 `glow-border` 类保持风格一致
3. 在 `Dashboard.tsx` 中引入并放到 Grid 布局中
4. 调整列数（`col-span-3` 占 3 列，`col-span-6` 占 6 列）

### 12.2 修改主题色

1. 编辑 `tailwind.config.js` 中的 `colors.cyan.glow`
2. 更新 `index.css` 中的 `.custom-cursor` 和 `.click-ripple` 颜色
3. 更新组件中的硬编码颜色（如 `rgba(0, 240, 255, ...)`）

### 12.3 启用天气动画效果

1. 打开 [Dashboard.tsx](file:///home/mobei/project/personal-website/client/src/pages/Dashboard.tsx)
2. 取消第 3 行和第 195 行的注释
3. 确保天气 API 正常返回数据

### 12.4 常见问题

**Q: 自定义光标不显示？**
A: 检查 `body` 是否设置了 `cursor: none`，以及触摸设备会自动隐藏自定义光标。

**Q: 玻璃态模糊不生效？**
A: 确保卡片后面有内容（壁纸或其他元素），`backdrop-blur` 只对后面的内容生效。

**Q: 天气数据加载失败？**
A: 当前接口硬编码为 `http://127.0.0.1:3000/上饶`，需要本地启动服务或修改为可用的天气 API。

**Q: 动画卡顿？**
A: 参考 [优化手段](#8-优化手段) 章节，检查是否引入了新的重排/重绘元素。

### 12.5 代码规范

- 组件文件名使用大驼峰（PascalCase）
- 组件默认导出，函数组件
- 使用 TypeScript 接口定义 Props 和数据类型
- 静态配置数据放在 `src/data/`，跨组件动态状态放在 `src/store/`，纯 UI 状态留在组件内
- 事件监听器在 useEffect return 中清理
- 异步操作添加 loading 和 error 状态

## 13. 已知问题与待办事项

| 问题 | 描述 | 位置 | 优先级 |
|------|------|------|--------|
| 天气 API 硬编码 | 天气接口 URL 硬编码为 `http://127.0.0.1:3000/上饶`，需要改为动态获取 | [weather.ts](file:///home/mobei/project/personal-website/client/src/store/weather.ts#L89) | 高 |
| WeatherEffect 未启用 | Dashboard 中 WeatherEffect 组件被注释掉 | [Dashboard.tsx](file:///home/mobei/project/personal-website/client/src/pages/Dashboard.tsx#L195) | 中 |
| 星座运势随机生成 | 星座运势数据为本地随机生成，未调用真实 API | [ZodiacFortune.tsx](file:///home/mobei/project/personal-website/client/src/components/zodiac/ZodiacFortune.tsx#L39) | 低 |

## 14. 部署方式

### 开发环境

```bash
npm install
npm run dev
```

### 生产构建

```bash
npm run build
```

### 预览构建结果

```bash
npm run preview
```

项目使用 Vite 构建，支持 ES Module 输出，可部署到任意静态文件服务器。