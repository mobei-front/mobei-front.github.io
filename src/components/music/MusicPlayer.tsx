import { Play, Pause, SkipBack, SkipForward, Volume2, Music, List, X, Shuffle, RefreshCw, AlertCircle, WifiOff } from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';

interface Song {
  id: number;
  title: string;
  artist: string;
  album?: string;
  duration: string;
  url: string;
  cover: string;
  lrc?: string;
}

const RETRY_DELAY = 3000;
const MAX_RETRY_ATTEMPTS = 10;
const MAX_CONSECUTIVE_FAILURES = 5;
const MIN_TRACK_DURATION = 60;
const MAX_SHORT_TRACK_SKIPS = 5;
const PLAYLIST_ID = '3778678';

// 公共 Meting 接口（网易云音乐热歌榜），无需 API Key，按顺序降级
const METING_SOURCES = [
  'https://api.injahow.cn/meting/',
  'https://api.qijieya.cn/meting/',
  'https://api.i-meto.com/meting/api',
];

const buildMetingUrl = (baseUrl: string) =>
  `${baseUrl}?server=netease&type=playlist&id=${PLAYLIST_ID}`;

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

const normalizeSongs = (data: unknown): Song[] => {
  if (!Array.isArray(data)) return [];
  return data.reduce<Song[]>((songs, item) => {
    if (!item || typeof item.url !== 'string' || !item.url.startsWith('http')) {
      return songs;
    }
    songs.push({
      id: songs.length,
      title: item.name || item.title || '未知歌曲',
      artist: item.artist || item.author || '未知歌手',
      duration: '--:--',
      url: item.url,
      cover: item.pic || '',
      lrc: item.lrc || '',
    });
    return songs;
  }, []);
};

export default function MusicPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showList, setShowList] = useState(false);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [songList, setSongList] = useState<Song[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [duration, setDuration] = useState('');
  const [failedCoverUrl, setFailedCoverUrl] = useState('');
  const audioRef = useRef<HTMLAudioElement>(null);
  const progressInterval = useRef<number | null>(null);
  const retryTimeoutRef = useRef<number | null>(null);
  const currentIndexRef = useRef(0);
  const failedAttemptsRef = useRef(0);
  const shortTrackSkipsRef = useRef(0);
  const autoplayBlockedRef = useRef(false);

  const fetchPlaylist = useCallback(async (attempt = 1) => {
    setIsLoading(true);
    setHasError(false);
    setRetryCount(attempt - 1);

    for (const baseUrl of METING_SOURCES) {
      try {
        const res = await fetch(buildMetingUrl(baseUrl));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const songs = normalizeSongs(await res.json());
        if (!songs.length) throw new Error('歌单为空');

        setSongList(songs);
        currentIndexRef.current = Math.floor(Math.random() * songs.length);
        setCurrentSong(songs[currentIndexRef.current]);
        setIsLoading(false);
        return;
      } catch (err) {
        console.error('音乐接口调用失败', baseUrl, err);
      }
    }

    if (attempt < MAX_RETRY_ATTEMPTS) {
      retryTimeoutRef.current = window.setTimeout(() => {
        fetchPlaylist(attempt + 1);
      }, RETRY_DELAY);
    } else {
      setHasError(true);
      setErrorMessage('音乐加载失败，请检查网络后重试');
      setIsLoading(false);
    }
  }, []);

  const nextSong = useCallback(() => {
    if (!songList.length) {
      fetchPlaylist();
      return;
    }
    if (songList.length === 1) {
      setCurrentSong({ ...songList[0] });
      return;
    }
    let nextIndex = Math.floor(Math.random() * songList.length);
    if (nextIndex === currentIndexRef.current) {
      nextIndex = (nextIndex + 1) % songList.length;
    }
    currentIndexRef.current = nextIndex;
    setCurrentSong(songList[nextIndex]);
  }, [songList, fetchPlaylist]);

  const handleRetry = () => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }
    failedAttemptsRef.current = 0;
    fetchPlaylist(1);
  };

  useEffect(() => {
    fetchPlaylist();
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, [fetchPlaylist]);

  // 切换歌曲时加载音频并尝试播放
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;

    if (audio.src !== currentSong.url) {
      audio.src = currentSong.url;
      audio.load();
    }
    if (audio.ended) {
      audio.currentTime = 0;
    }
    setProgress(0);
    setDuration('');
    audio
      .play()
      .then(() => {
        setIsPlaying(true);
        failedAttemptsRef.current = 0;
      })
      .catch(() => {
        // 浏览器自动播放策略会拦截，等待首次用户交互后再恢复
        autoplayBlockedRef.current = true;
        setIsPlaying(false);
      });
  }, [currentSong]);

  // 首次用户交互后恢复被浏览器拦截的播放
  useEffect(() => {
    const resumePlayback = () => {
      const audio = audioRef.current;
      if (audio && currentSong && autoplayBlockedRef.current) {
        autoplayBlockedRef.current = false;
        audio.play().then(() => setIsPlaying(true)).catch(() => {});
      }
      document.removeEventListener('click', resumePlayback);
      document.removeEventListener('keydown', resumePlayback);
    };

    document.addEventListener('click', resumePlayback);
    document.addEventListener('keydown', resumePlayback);

    return () => {
      document.removeEventListener('click', resumePlayback);
      document.removeEventListener('keydown', resumePlayback);
    };
  }, [currentSong]);

  const updateProgress = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.duration > 0) {
      setProgress((audio.currentTime / audio.duration) * 100);
    }
  }, []);

  useEffect(() => {
    if (isPlaying && progressInterval.current === null) {
      progressInterval.current = window.setInterval(updateProgress, 1000);
    }
    return () => {
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
        progressInterval.current = null;
      }
    };
  }, [isPlaying, updateProgress]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => nextSong();
    const handleError = () => {
      setIsPlaying(false);
      failedAttemptsRef.current += 1;
      if (failedAttemptsRef.current >= MAX_CONSECUTIVE_FAILURES) {
        setHasError(true);
        setErrorMessage('歌曲加载失败，请点击重试');
        return;
      }
      nextSong();
    };
    const handleLoadedMetadata = () => {
      if (!Number.isFinite(audio.duration)) return;
      // 网易云部分 VIP 歌曲只返回 30 秒试听，自动跳过
      if (
        audio.duration < MIN_TRACK_DURATION &&
        songList.length > 1 &&
        shortTrackSkipsRef.current < MAX_SHORT_TRACK_SKIPS
      ) {
        shortTrackSkipsRef.current += 1;
        nextSong();
        return;
      }
      shortTrackSkipsRef.current = 0;
      setDuration(formatTime(audio.duration));
    };

    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    return () => {
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
    };
  }, [nextSong, songList]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !currentSong) {
      if (!songList.length) fetchPlaylist();
      return;
    }
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setHasError(true);
          setErrorMessage('无法播放该歌曲，正在切换');
          nextSong();
        });
    }
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !currentSong) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    const time = percent * audioRef.current.duration;
    audioRef.current.currentTime = time;
    setProgress(percent * 100);
  };

  return (
    <>
      <audio ref={audioRef} preload="metadata" />

      {isLoading ? (
        <div className="glass-card p-3 sm:p-4 glow-border relative">
          <div className="flex items-center gap-3">
            {/* 封面骨架 */}
            <div className="w-16 h-16 sm:w-18 sm:h-18 md:w-20 md:h-20 rounded-xl bg-midnight-800/50 animate-pulse flex-shrink-0" />

            {/* 信息骨架 */}
            <div className="flex-1 min-w-0 space-y-2">
              <div className="h-4 w-3/4 bg-midnight-800/50 rounded animate-pulse" />
              <div className="h-3 w-1/2 bg-midnight-800/30 rounded animate-pulse" />
              <div className="h-1 w-full bg-midnight-800/30 rounded animate-pulse mt-3" />
            </div>

            {/* 按钮骨架 */}
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-midnight-800/50 animate-pulse" />
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-midnight-800/30 animate-pulse" />
            </div>
          </div>
        </div>
      ) : (
        <div className="glass-card p-3 sm:p-4 glow-border relative">
          {hasError && (
            <div className="absolute top-0 left-0 right-0 z-20 bg-red-500/10 border-b border-red-500/30 px-3 py-1.5 flex items-center justify-between rounded-t-lg">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                <span className="text-[10px] text-red-300">{errorMessage}</span>
              </div>
              <button
                onClick={handleRetry}
                className="flex items-center gap-1 px-2 py-0.5 bg-red-500/20 hover:bg-red-500/30 text-red-300 text-[10px] rounded transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                重试
              </button>
            </div>
          )}

          <div className={`flex items-center gap-3 ${hasError ? 'mt-5' : ''}`}>
            {/* 封面 */}
            <div className="relative flex-shrink-0">
              <div className="w-16 h-16 sm:w-18 sm:h-18 md:w-20 md:h-20 rounded-xl bg-gradient-to-br from-cyan-glow/20 to-midnight-700 overflow-hidden shadow-lg shadow-cyan-glow/5">
                {currentSong?.cover && currentSong.cover !== failedCoverUrl ? (
                  <img
                    src={currentSong.cover}
                    alt={currentSong.title}
                    className="w-full h-full object-cover"
                    onError={() => setFailedCoverUrl(currentSong.cover)}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Music className="w-6 h-6 sm:w-7 sm:h-7 text-cyan-glow" />
                  </div>
                )}
              </div>
              {isPlaying && (
                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-cyan-glow/20 backdrop-blur-sm border border-cyan-glow/30 flex items-center justify-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-glow animate-pulse" />
                </div>
              )}
            </div>

            {/* 信息和控制 */}
            <div className="flex-1 min-w-0 flex flex-col justify-center">
              <h3 className="text-sm font-semibold text-white truncate font-serif">
                {currentSong?.title || '未选择'}
              </h3>
              <p className="text-[11px] text-midnight-200 truncate mt-0.5">
                {currentSong?.artist || '未知歌手'}
              </p>
              {currentSong?.album && (
                <p className="text-[10px] text-midnight-400 truncate mt-0.5">
                  {currentSong.album}
                </p>
              )}

              {/* 进度条 */}
              <div className="mt-2">
                <div
                  className="relative h-1 bg-midnight-800 rounded-full overflow-hidden cursor-pointer group"
                  onClick={handleProgressClick}
                >
                  <div
                    className="absolute left-0 top-0 h-full bg-gradient-to-r from-cyan-glow to-cyan-soft rounded-full"
                    style={{ width: `${progress}%` }}
                  />
                  <div
                    className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ left: `calc(${progress}% - 5px)` }}
                  />
                </div>
                <div className="flex justify-between mt-0.5 text-[10px] text-midnight-400 font-mono">
                  <span>{formatTime((progress / 100) * (audioRef.current?.duration || 180))}</span>
                  <span>{duration || currentSong?.duration || '--:--'}</span>
                </div>
              </div>
            </div>

            {/* 控制按钮 */}
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                onClick={togglePlay}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-cyan-glow/15 border border-cyan-glow/30 flex items-center justify-center text-cyan-glow hover:bg-cyan-glow/25 hover:border-cyan-glow/50 transition-all"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <Play className="w-4 h-4 sm:w-5 sm:h-5 ml-0.5" />
                )}
              </button>
              <button
                onClick={nextSong}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-midnight-200 hover:text-cyan-glow hover:bg-cyan-glow/10 transition-all"
              >
                <SkipForward className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
