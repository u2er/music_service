import React, { useState, useEffect, useRef } from 'react';
import { Search as SearchIcon, Cloud, Database, Download, Check, Loader2, Play, Music, Clock } from 'lucide-react';

const API_URL = "http://localhost:8012";

export default function SearchPage({ onPlay, currentTrack, isPlaying, isDownloaded, onImport }) {
  const [query, setQuery] = useState('');
  
  const [localResults, setLocalResults] = useState([]);
  const [onlineResults, setOnlineResults] = useState([]);
  
  const [showLocal, setShowLocal] = useState(true);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [importingIds, setImportingIds] = useState(new Set());

  const observerRef = useRef();
  const loadMoreRef = useRef();

  const handleSearch = async (e) => {
    e?.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setOnlineResults([]);
    setPage(0);
    setHasMore(true);

    try {
        const fetchLocal = showLocal ? fetch(`${API_URL}/downladed_tracks_search?q=${query}`).then(r => r.json()) : Promise.resolve([]);
        const fetchOnline = fetch(`${API_URL}/tracks_search?q=${query}&page=0`).then(r => r.json());

        const [localData, onlineData] = await Promise.all([fetchLocal, fetchOnline]);
        
        setLocalResults(localData || []);
        
        const normalizedOnline = (onlineData || []).map((t, idx) => ({
            ...t,
            id: `online-${idx}-${Date.now()}`,
            title: t.name,
            cover_url: t.img,
            isOnline: true
        }));
        
        setOnlineResults(normalizedOnline);
        if (normalizedOnline.length === 0) setHasMore(false);

    } catch (err) {
        console.error(err);
    } finally {
        setLoading(false);
    }
  };

  useEffect(() => {
      if (query && !loading) handleSearch();
  }, [showLocal]);

  // Infinite Scroll
  useEffect(() => {
      const observer = new IntersectionObserver((entries) => {
          if (entries[0].isIntersecting && hasMore && !loading && !loadingMore && onlineResults.length > 0) {
              loadNextPage();
          }
      }, { threshold: 1.0 });

      if (loadMoreRef.current) observer.observe(loadMoreRef.current);
      return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, onlineResults, page]);

  const loadNextPage = async () => {
      setLoadingMore(true);
      const nextPage = page + 1;
      try {
          const res = await fetch(`${API_URL}/tracks_search?q=${query}&page=${nextPage}`);
          const data = await res.json();
          
          if (data && data.length > 0) {
              const normalized = data.map((t, idx) => ({
                  ...t,
                  id: `online-${nextPage}-${idx}-${Date.now()}`,
                  title: t.name,
                  cover_url: t.img,
                  isOnline: true
              }));
              setOnlineResults(prev => [...prev, ...normalized]);
              setPage(nextPage);
          } else {
              setHasMore(false);
          }
      } catch (err) {
          setHasMore(false);
      } finally {
          setLoadingMore(false);
      }
  };

  const handleClickImport = async (e, track) => {
      e.stopPropagation();
      setImportingIds(prev => new Set(prev).add(track.id));
      await onImport(track);
      // We don't need to remove from importingIds immediately to keep "Check" state visible if we wanted, 
      // but isDownloaded check will handle the UI update.
      setImportingIds(prev => {
          const next = new Set(prev);
          next.delete(track.id);
          return next;
      });
  };

  // Сетка (как в Library): 40px | 1fr | 1fr | 80px | 80px
  const gridClass = "grid grid-cols-[40px_1fr_1fr_80px_80px] gap-4 px-4 items-center";

  return (
    <div className="max-w-5xl mx-auto pb-10">
      {/* Search Bar */}
      <div className="sticky top-0 bg-[#0f0f0f] z-20 py-4 border-b border-white/5 no-drag mb-6">
        <form onSubmit={handleSearch} className="relative">
            <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input 
            type="text" 
            placeholder="Search songs, artists..." 
            className="w-full bg-[#1e1e1e] text-white pl-12 pr-4 py-3 rounded-full border border-white/10 focus:border-pink-500 focus:outline-none transition-all placeholder:text-gray-500 shadow-lg"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            />
        </form>
        
        <div className="flex items-center gap-4 mt-4 px-2">
            <label className="flex items-center gap-2 cursor-pointer select-none group">
                <div className={`w-10 h-5 rounded-full relative transition-colors ${showLocal ? 'bg-pink-600' : 'bg-gray-600'}`}>
                    <input type="checkbox" className="hidden" checked={showLocal} onChange={() => setShowLocal(!showLocal)} />
                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${showLocal ? 'left-6' : 'left-1'}`}></div>
                </div>
                <span className="text-sm text-gray-400 group-hover:text-white flex items-center gap-1">
                    <Database size={14}/> Search Downloaded
                </span>
            </label>
        </div>
      </div>

      {loading && (
          <div className="flex justify-center py-10">
              <Loader2 className="animate-spin text-pink-500" size={32} />
          </div>
      )}

      {!loading && (
          <div className="space-y-8">
              {/* Local Results */}
              {showLocal && localResults.length > 0 && (
                  <div className="animate-in fade-in slide-in-from-bottom-4">
                      <h2 className="text-xl font-bold text-white mb-4 px-4 flex items-center gap-2">
                          <Database className="text-pink-500" size={20}/> Downloaded Tracks
                      </h2>
                      {/* Header */}
                      <div className={`text-sm text-gray-500 uppercase font-medium border-b border-white/10 mb-2 py-2 select-none ${gridClass}`}>
                          <span className="text-center">#</span>
                          <span>Title</span>
                          <span>Artist</span>
                          <div className="flex justify-end pr-1"><Clock size={16} /></div>
                          <span></span>
                      </div>
                      
                      <div className="space-y-1">
                          {localResults.map((track, i) => (
                              <TrackItem 
                                index={i}
                                key={track.id} 
                                track={track} 
                                onPlay={onPlay} 
                                currentTrack={currentTrack} 
                                context={localResults} 
                                gridClass={gridClass}
                                isPlaying={isPlaying}
                              />
                          ))}
                      </div>
                  </div>
              )}

              {/* Online Results */}
              {onlineResults.length > 0 && (
                  <div className="animate-in fade-in slide-in-from-bottom-8">
                      <h2 className="text-xl font-bold text-white mb-4 px-4 flex items-center gap-2">
                          <Cloud className="text-blue-500" size={20}/> Online Results
                      </h2>
                      {/* Header */}
                      <div className={`text-sm text-gray-500 uppercase font-medium border-b border-white/10 mb-2 py-2 select-none ${gridClass}`}>
                          <span className="text-center">#</span>
                          <span>Title</span>
                          <span>Artist</span>
                          <div className="flex justify-end pr-1"><Clock size={16} /></div>
                          <span>Action</span>
                      </div>

                      <div className="space-y-1">
                          {onlineResults.map((track, i) => {
                              const downloading = importingIds.has(track.id);
                              const downloaded = isDownloaded(track);
                              return (
                                <TrackItem 
                                    key={track.id} 
                                    index={i}
                                    track={track} 
                                    onPlay={onPlay} 
                                    currentTrack={currentTrack} 
                                    context={onlineResults}
                                    gridClass={gridClass}
                                    isPlaying={isPlaying}
                                    action={
                                        downloaded ? (
                                            <div className="text-green-500 flex items-center justify-center gap-1 text-xs">
                                                <Check size={16} />
                                            </div>
                                        ) : (
                                            <button 
                                                onClick={(e) => handleClickImport(e, track)}
                                                disabled={downloading}
                                                className="bg-white/5 hover:bg-white/10 text-white p-2 rounded-full flex items-center justify-center transition disabled:opacity-50 mx-auto"
                                                title="Download"
                                            >
                                                {downloading ? <Loader2 size={16} className="animate-spin"/> : <Download size={16} />}
                                            </button>
                                        )
                                    }
                                />
                              )
                          })}
                      </div>
                      
                      <div ref={loadMoreRef} className="h-20 flex items-center justify-center text-gray-500 text-sm">
                          {loadingMore ? <Loader2 className="animate-spin" /> : hasMore ? 'Scroll for more' : ''}
                      </div>
                  </div>
              )}

              {!loading && localResults.length === 0 && onlineResults.length === 0 && query && (
                  <div className="text-center text-gray-500 py-10">No results found for "{query}"</div>
              )}
          </div>
      )}
    </div>
  );
}

function TrackItem({ index, track, onPlay, currentTrack, context, gridClass, action, isPlaying }) {
    const isPlayingThis = currentTrack?.id === track.id;
    const coverSrc = track.cover_url?.startsWith('http') ? track.cover_url : `${API_URL}${track.cover_url}`;
    
    const durationDisplay = typeof track.duration === 'string' ? track.duration : formatTime(track.duration);

    return (
        <div 
            onClick={() => onPlay(track, context, { type: 'search', name: 'Search Results' })}
            className={`${gridClass} py-3 rounded-lg hover:bg-white/5 group transition cursor-pointer no-drag border border-transparent ${isPlayingThis ? 'bg-white/10 border-white/5' : ''}`}
        >
            {/* Index / Play Icon */}
            <div className="text-center text-gray-400 group-hover:text-white flex justify-center">
                {isPlayingThis && isPlaying ? (
                    <Music size={16} className="text-pink-500 animate-pulse" />
                ) : (
                    <>
                        <span className="group-hover:hidden">{index + 1}</span>
                        <Play size={16} className="hidden group-hover:block" />
                    </>
                )}
            </div>

            {/* Title + Image */}
            <div className="flex items-center gap-3 min-w-0">
                <img src={coverSrc} className="w-10 h-10 rounded object-cover bg-[#333]" alt="" />
                <span className={`font-medium truncate text-sm ${isPlayingThis ? 'text-pink-500' : 'text-white'}`}>{track.title}</span>
            </div>
            
            {/* Artist */}
            <div className="text-gray-400 truncate text-sm">{track.artist}</div>

            {/* Duration */}
            <div className="text-gray-500 font-mono text-xs text-right">
                {durationDisplay}
            </div>

            {/* Action */}
            <div className="flex justify-center">
                {action}
            </div>
        </div>
    )
}

function formatTime(seconds) {
    if (!seconds && seconds !== 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}