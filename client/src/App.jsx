import React, { useState, useRef, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  Play, Pause, SkipBack, SkipForward, Volume2, Volume1, VolumeX, 
  Search, Home, Library, Shuffle, Repeat, Repeat1, ListMusic, 
  Download, Check, Loader2 
} from 'lucide-react';

import HomePage from './pages/Home';
import SearchPage from './pages/Search';
import LibraryPage from './pages/Library';
import PlaylistPage from './pages/Playlist';

const API_URL = "http://localhost:8012";

// --- SIDEBAR (Без изменений) ---
function Sidebar({ playlists }) {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;

  const SidebarItem = ({ icon, text, to, active }) => (
    <div 
      onClick={() => navigate(to)}
      className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors select-none ${active ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
    >
      {icon}
      <span className="font-medium text-sm truncate">{text}</span>
    </div>
  );

  const callApi = (method) => {
    if (window.pywebview && window.pywebview.api) window.pywebview.api[method]();
  };

  return (
    <div className="w-64 bg-[#191919]/95 flex flex-col border-r border-[#333] shrink-0 z-30">
        <div className="h-14 flex items-center px-6 gap-2 pywebview-drag-region shrink-0">
          <div onClick={() => callApi('close')} className="w-3 h-3 rounded-full bg-red-500 hover:bg-red-600 cursor-pointer shadow-sm"></div>
          <div onClick={() => callApi('minimize')} className="w-3 h-3 rounded-full bg-yellow-500 hover:bg-yellow-600 cursor-pointer shadow-sm"></div>
          <div onClick={() => callApi('toggle_maximize')} className="w-3 h-3 rounded-full bg-green-500 hover:bg-green-600 cursor-pointer shadow-sm"></div>
        </div>
        
        <div className="p-6 pt-2 space-y-6 overflow-y-auto no-scrollbar shrink-0">
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 select-none">Menu</h3>
            <nav className="space-y-1">
              <SidebarItem icon={<Home size={20} />} text="Home" to="/" active={path === '/'} />
              <SidebarItem icon={<Search size={20} />} text="Search" to="/search" active={path === '/search'} />
              <SidebarItem icon={<Library size={20} />} text="Library" to="/library" active={path === '/library'} />
            </nav>
          </div>

          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 select-none">Playlists</h3>
            <nav className="space-y-1">
                {playlists.map(pl => (
                    <SidebarItem 
                        key={pl.id} 
                        icon={<ListMusic size={20} />} 
                        text={pl.name} 
                        to={`/playlist/${pl.id}`} 
                        active={path === `/playlist/${pl.id}`} 
                    />
                ))}
            </nav>
          </div>
        </div>
    </div>
  );
}

// --- UTILS ---
function parseDuration(input) {
    if (typeof input === 'number') return input;
    if (!input || typeof input !== 'string') return 0;
    const parts = input.split(':').map(Number);
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return 0;
}

function formatTime(seconds) {
    if (!seconds && seconds !== 0) return "0:00";
    if (!isFinite(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

// --- PLAYER ---
function Player({ 
    currentTrack, 
    isPlaying, 
    setIsPlaying, 
    onNext, 
    onPrev, 
    repeatMode, 
    setRepeatMode, 
    isShuffle, 
    setIsShuffle,
    playingContext,
    isDownloaded,
    onImport
}) {
  const audioRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (currentTrack && audioRef.current) {
      if (currentTrack.link) {
          const encodedUrl = encodeURIComponent(currentTrack.link);
          audioRef.current.src = `${API_URL}/proxy_stream?url=${encodedUrl}`;
      } else {
          audioRef.current.src = `${API_URL}/audio/${currentTrack.id}`;
      }
      
      if (currentTrack.duration) {
          setDuration(parseDuration(currentTrack.duration));
      } else {
          setDuration(0);
      }

      audioRef.current.load();
      if (isPlaying) audioRef.current.play().catch(console.error);
    }
  }, [currentTrack]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) audioRef.current.play().catch(console.error);
      else audioRef.current.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const onTimeUpdate = () => {
    if (audioRef.current && !isNaN(audioRef.current.currentTime)) {
          setCurrentTime(audioRef.current.currentTime); 
      }
  };
  
  const onLoadedMetadata = () => { 
      if (audioRef.current && (!duration || duration === 0) && Number.isFinite(audioRef.current.duration)) {
          setDuration(audioRef.current.duration); 
      }
  };

  const handleSeek = (e) => {
    const time = parseFloat(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) audioRef.current.currentTime = time;
  };

  const handleEnded = () => {
    if (repeatMode === 'one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play();
      }
    } else {
      onNext();
    }
  };

  const toggleRepeat = () => {
    if (repeatMode === 'none') setRepeatMode('all');
    else if (repeatMode === 'all') setRepeatMode('one');
    else setRepeatMode('none');
  };

  const handleDownloadClick = async () => {
      if (!currentTrack) return;
      setIsDownloading(true);
      await onImport(currentTrack);
      setIsDownloading(false);
  };

  if (!currentTrack) return null;
  const coverSrc = currentTrack.cover_url?.startsWith('http') ? currentTrack.cover_url : `${API_URL}${currentTrack.cover_url}`;
  
  // Check if current track is already in library (by comparing title and artist)
  const isTrackDownloaded = isDownloaded(currentTrack);

  return (
    <div className="absolute bottom-6 left-6 right-6 h-24 bg-[#1e1e1e] backdrop-blur-xl border border-white/10 rounded-2xl flex flex-col justify-center px-6 shadow-2xl z-50">
      <audio ref={audioRef} onTimeUpdate={onTimeUpdate} onLoadedMetadata={onLoadedMetadata} onEnded={handleEnded} />
      
      <div className="flex items-center justify-between w-full h-full">
        <div className="flex items-center gap-4 w-1/4 min-w-0">
          <img src={coverSrc} className="w-14 h-14 rounded-lg shadow-md object-cover bg-black" alt="Cover" />
          <div className="overflow-hidden min-w-0">
            <h4 className="font-semibold text-sm truncate">{currentTrack.title}</h4>
            <p className="text-xs text-gray-400 truncate">{currentTrack.artist}</p>
            {playingContext && (
                <Link to={playingContext.type === 'playlist' ? `/playlist/${playingContext.id}` : '#'} className="text-[10px] text-pink-500 hover:text-pink-400 truncate block mt-0.5">
                    Playing from: {playingContext.name}
                </Link>
            )}
          </div>
          {/* Download Button in Player */}
          {!isTrackDownloaded && currentTrack.link && (
              <button 
                onClick={handleDownloadClick}
                disabled={isDownloading}
                className="text-gray-400 hover:text-pink-500 transition ml-2"
                title="Download to Library"
              >
                  {isDownloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
              </button>
          )}
        </div>

        <div className="flex flex-col items-center w-2/4">
          <div className="flex items-center gap-6 mb-2">
            <button onClick={() => setIsShuffle(!isShuffle)} className={`transition ${isShuffle ? 'text-pink-500' : 'text-gray-400 hover:text-white'}`}><Shuffle size={16} /></button>
            <button onClick={onPrev} className="text-gray-300 hover:text-white active:scale-95"><SkipBack size={24} /></button>
            <button onClick={() => setIsPlaying(!isPlaying)} className="bg-white text-black rounded-full p-2 hover:scale-105 shadow-lg active:scale-95">
              {isPlaying ? <Pause size={24} fill="black" /> : <Play size={24} fill="black" className="ml-1" />}
            </button>
            <button onClick={onNext} className="text-gray-300 hover:text-white active:scale-95"><SkipForward size={24} /></button>
            <button onClick={toggleRepeat} className={`hover:text-white transition ${repeatMode !== 'none' ? 'text-pink-500' : 'text-gray-400'}`}>
               {repeatMode === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
            </button>
          </div>
          <div className="w-full flex items-center gap-3 text-xs text-gray-400 font-mono">
            <span>{formatTime(currentTime)}</span>
            <input type="range" min="0" max={duration || 0} value={currentTime} onChange={handleSeek} className="w-full h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-white hover:accent-pink-500" />
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 w-1/4">
          <button onClick={() => setIsMuted(!isMuted)} className="text-gray-400 hover:text-white">
            {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
          <input type="range" min="0" max="1" step="0.01" value={isMuted ? 0 : volume} onChange={(e) => setVolume(parseFloat(e.target.value))} className="w-24 h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-gray-300 hover:accent-white" />
        </div>
      </div>
    </div>
  );
}

// --- MAIN APP ---
export default function App() {
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playlists, setPlaylists] = useState([]);
  const [library, setLibrary] = useState([]); // Global library state
  
  // Player state
  const [repeatMode, setRepeatMode] = useState('none');
  const [isShuffle, setIsShuffle] = useState(false);
  const [playingContext, setPlayingContext] = useState(null);

  const fetchPlaylists = () => fetch(`${API_URL}/playlists`).then(r => r.json()).then(setPlaylists).catch(console.error);
  const fetchLibrary = () => fetch(`${API_URL}/library`).then(r => r.json()).then(setLibrary).catch(console.error);

  const refreshAll = () => {
      fetchPlaylists();
      fetchLibrary();
  }

  useEffect(() => {
    refreshAll();
    const interval = setInterval(fetchPlaylists, 5000); // Polling playlists rarely
    return () => clearInterval(interval);
  }, []);

  // Check if track is downloaded (by Title + Artist, loosely)
  const isDownloaded = (track) => {
      if (!track) return false;
      // If track has numeric ID and no link, it's likely local. 
      // But search results have link.
      return library.some(l => 
          l.title.toLowerCase().trim() === track.title.toLowerCase().trim() && 
          l.artist.toLowerCase().trim() === track.artist.toLowerCase().trim()
      );
  };

  const handleImportTrack = async (track) => {
      try {
          const payload = {
              url: track.link,
              title: track.title,
              artist: track.artist,
              cover_url: track.cover_url,
              duration_str: typeof track.duration === 'string' ? track.duration : "0:00"
          };

          const res = await fetch(`${API_URL}/import_track`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
          });

          if (!res.ok) throw new Error("Failed to import");
          await fetchLibrary(); // Update library state
          return true;
      } catch (err) {
          console.error("Import failed", err);
          return false;
      }
  };

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  const handlePlayTrack = (track, list, context) => {
    if (currentTrack?.id === track.id) {
      setIsPlaying(!isPlaying);
      return;
    }
    setQueue(list);
    setPlayingContext(context);
    const idx = list.findIndex(t => t.id === track.id);
    setCurrentIndex(idx !== -1 ? idx : 0);
    setIsPlaying(true);
  };

  const handleNext = () => {
    if (isShuffle) {
        const nextIndex = Math.floor(Math.random() * queue.length);
        setCurrentIndex(nextIndex);
    } else {
        if (currentIndex < queue.length - 1) {
            setCurrentIndex(prev => prev + 1);
        } else if (repeatMode === 'all') {
            setCurrentIndex(0);
        } else {
            setIsPlaying(false);
        }
    }
  };

  const handlePrev = () => {
    if (isShuffle) {
        handleNext();
    } else {
        setCurrentIndex(prev => prev > 0 ? prev - 1 : 0);
    }
  };

  return (
    <BrowserRouter>
      <div className="flex h-screen bg-black/60 text-white font-sans overflow-hidden select-none">
        <Sidebar playlists={playlists} />
        
        <div className="flex-1 flex flex-col relative bg-transparent">
            <header className="h-10 w-full pywebview-drag-region shrink-0 bg-transparent" />

            <main className="flex-1 overflow-y-auto pb-32 px-8 pt-2">
                <Routes>
                    <Route path="/" element={<HomePage onPlay={handlePlayTrack} currentTrack={currentTrack} isPlaying={isPlaying} />} />
                    <Route 
                        path="/search" 
                        element={
                            <SearchPage 
                                onPlay={handlePlayTrack} 
                                currentTrack={currentTrack} 
                                isPlaying={isPlaying}
                                isDownloaded={isDownloaded}
                                onImport={handleImportTrack}
                            />
                        } 
                    />
                    <Route 
                        path="/library" 
                        element={
                            <LibraryPage 
                                onPlay={handlePlayTrack} 
                                currentTrack={currentTrack} 
                                isPlaying={isPlaying} 
                                refreshPlaylists={refreshAll} 
                                playlists={playlists}
                                tracks={library} // Pass library from App state
                            />
                        } 
                    />
                    <Route path="/playlist/:id" element={<PlaylistPage onPlay={handlePlayTrack} currentTrack={currentTrack} isPlaying={isPlaying} refreshPlaylists={refreshAll} />} />
                </Routes>
            </main>

            <Player 
                currentTrack={currentTrack} 
                isPlaying={isPlaying} 
                setIsPlaying={setIsPlaying} 
                onNext={handleNext} 
                onPrev={handlePrev}
                repeatMode={repeatMode}
                setRepeatMode={setRepeatMode}
                isShuffle={isShuffle}
                setIsShuffle={setIsShuffle}
                playingContext={playingContext}
                isDownloaded={isDownloaded}
                onImport={handleImportTrack}
            />
        </div>
      </div>
    </BrowserRouter>
  );
}