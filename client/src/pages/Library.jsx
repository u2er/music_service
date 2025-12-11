import React, { useEffect, useState, useRef } from 'react';
import { Play, Pause, Upload, Music, Plus, Search, ListPlus, X, Check, MoreVertical, Trash2, Edit2, Clock } from 'lucide-react';

const API_URL = "http://localhost:8012";

function EditModal({ track, onClose, onUpdate }) {
    const [title, setTitle] = useState(track.title);
    const [artist, setArtist] = useState(track.artist);
    const [file, setFile] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('title', title);
        fd.append('artist', artist);
        if (file) fd.append('cover_file', file);
        
        await fetch(`${API_URL}/tracks/${track.id}`, { method: 'PUT', body: fd });
        onUpdate();
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm no-drag">
            <form onSubmit={handleSubmit} className="bg-[#1e1e1e] border border-white/10 p-6 rounded-2xl w-96 shadow-2xl">
                <h3 className="text-xl font-bold mb-4">Edit Track</h3>
                <div className="space-y-4">
                    <div>
                        <label className="text-xs text-gray-400">Title</label>
                        <input value={title} onChange={e=>setTitle(e.target.value)} className="w-full bg-[#2a2a2a] p-2 rounded text-sm focus:outline-none focus:ring-1 focus:ring-pink-500"/>
                    </div>
                    <div>
                        <label className="text-xs text-gray-400">Artist</label>
                        <input value={artist} onChange={e=>setArtist(e.target.value)} className="w-full bg-[#2a2a2a] p-2 rounded text-sm focus:outline-none focus:ring-1 focus:ring-pink-500"/>
                    </div>
                    <div>
                        <label className="text-xs text-gray-400">Cover (Optional)</label>
                        <input type="file" onChange={e=>setFile(e.target.files[0])} className="w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-pink-600 file:text-white hover:file:bg-pink-700"/>
                    </div>
                </div>
                <div className="flex justify-end gap-2 mt-6">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded text-sm hover:bg-white/5">Cancel</button>
                    <button type="submit" className="px-4 py-2 rounded bg-pink-600 hover:bg-pink-700 text-sm font-medium">Save</button>
                </div>
            </form>
        </div>
    )
}

export default function LibraryPage({ onPlay, currentTrack, isPlaying, playlists, refreshPlaylists, tracks }) { // <--- Принимаем tracks
  const [searchQuery, setSearchQuery] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [showAddToPlaylist, setShowAddToPlaylist] = useState(null); 
  const [showMenu, setShowMenu] = useState(null); 
  const [editingTrack, setEditingTrack] = useState(null); 
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const fileInputRef = useRef(null);

  // Убираем внутренний loadData и useEffect для него, так как данные приходят сверху
  
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
        await fetch(`${API_URL}/load_audio`, { method: 'POST', body: formData });
        refreshPlaylists(); // Это обновит библиотеку в App через коллбэк
    } catch (err) { console.error(err); } 
    finally { setIsUploading(false); }
  };

  const handleCreatePlaylist = async (e) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const formData = new FormData();
    formData.append('name', newPlaylistName);
    await fetch(`${API_URL}/playlists`, { method: 'POST', body: formData });
    setNewPlaylistName("");
    setIsCreatingPlaylist(false);
    refreshPlaylists();
  };

  const addToPlaylist = async (playlistId, trackId) => {
    const formData = new FormData();
    formData.append('track_id', trackId);
    await fetch(`${API_URL}/playlists/${playlistId}/add_track`, { method: 'POST', body: formData });
    setShowAddToPlaylist(null);
  };

  const handleDeleteTrack = async (trackId) => {
      if(!confirm("Are you sure you want to delete this track?")) return;
      await fetch(`${API_URL}/tracks/${trackId}`, { method: 'DELETE' });
      refreshPlaylists(); // Обновляем
      setShowMenu(null);
  };

  // Используем tracks из пропсов
  const filteredTracks = (tracks || []).filter(t => 
    (t.title || "").toLowerCase().includes(searchQuery.toLowerCase()) || 
    (t.artist || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  function formatTime(seconds) {
    if (!seconds && seconds !== 0) return "-:--";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  const gridClass = "grid grid-cols-[40px_1fr_1fr_80px_80px] gap-4 px-4 items-center";

  return (
    <div className="relative min-h-full pb-20">
      {editingTrack && (
          <EditModal track={editingTrack} onClose={() => setEditingTrack(null)} onUpdate={refreshPlaylists} />
      )}

      {/* Header */}
      <div className="flex flex-col gap-4 mb-6 sticky top-0 bg-[#0f0f0f] z-20 py-4 border-b border-white/5 no-drag">
        {/* ... (код Header без изменений) ... */}
        {/* Просто копируйте JSX заголовка из предыдущего кода LibraryPage, он не менялся, кроме обработчиков */}
         <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-white select-none">My Library</h1>
            <div className="flex gap-2">
                {!isCreatingPlaylist ? (
                    <button 
                        onClick={() => setIsCreatingPlaylist(true)}
                        className="flex items-center gap-2 bg-[#333] hover:bg-[#444] text-white px-4 py-2 rounded-full font-medium transition no-drag"
                    >
                        <ListPlus size={18} /> New Playlist
                    </button>
                ) : (
                    <form onSubmit={handleCreatePlaylist} className="flex items-center gap-2 bg-[#333] rounded-full px-2 py-1 border border-pink-500 animate-in fade-in slide-in-from-right-4">
                        <input 
                            autoFocus
                            type="text" 
                            placeholder="Name..." 
                            className="bg-transparent border-none text-white text-sm px-2 focus:outline-none w-32 no-drag"
                            value={newPlaylistName}
                            onChange={(e) => setNewPlaylistName(e.target.value)}
                        />
                        <button type="submit" className="p-1 hover:text-green-400 no-drag"><Check size={16}/></button>
                        <button type="button" onClick={() => setIsCreatingPlaylist(false)} className="p-1 hover:text-red-400 no-drag"><X size={16}/></button>
                    </form>
                )}

                <input type="file" accept="audio/*" ref={fileInputRef} onChange={handleFileUpload} className="hidden" />
                <button 
                    onClick={() => fileInputRef.current.click()}
                    disabled={isUploading}
                    className="flex items-center gap-2 bg-pink-600 hover:bg-pink-700 text-white px-4 py-2 rounded-full font-medium transition disabled:opacity-50 no-drag shadow-lg shadow-pink-900/20"
                >
                    {isUploading ? '...' : <><Upload size={18} /> Upload</>}
                </button>
            </div>
        </div>

        <div className="relative w-full no-drag">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input 
                type="text" 
                placeholder="Search tracks..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#1e1e1e] border border-transparent focus:border-pink-500 rounded-lg py-2 pl-10 pr-4 text-sm text-white focus:outline-none transition no-drag"
            />
        </div>
      </div>

      {/* Tracks List Header */}
      <div className={`text-sm text-gray-500 uppercase font-medium border-b border-white/10 mb-2 py-2 select-none ${gridClass}`}>
          <span className="text-center">#</span>
          <span>Title</span>
          <span>Artist</span>
          <div className="flex justify-end pr-1">
              <Clock size={16} />
          </div>
          <span></span>
      </div>

      {/* Tracks List */}
      <div className="space-y-1">
        {filteredTracks.map((track, index) => {
             const coverSrc = track.cover_url?.startsWith('http') ? track.cover_url : `${API_URL}${track.cover_url}`;
             const isPlayingThis = currentTrack?.id === track.id;
             return (
              <div 
                key={track.id}
                className={`${gridClass} py-3 rounded-lg hover:bg-white/5 group transition ${isPlayingThis ? 'bg-white/10' : ''}`}
              >
                <div 
                    onClick={() => onPlay(track, filteredTracks, { type: 'library', name: 'Library' })}
                    className="text-center text-gray-400 group-hover:text-white flex justify-center cursor-pointer no-drag"
                >
                    {isPlayingThis && isPlaying ? (
                        <Music size={16} className="text-pink-500 animate-pulse" />
                    ) : (
                        <>
                            <span className="group-hover:hidden">{index + 1}</span>
                            <Play size={16} className="hidden group-hover:block" />
                        </>
                    )}
                </div>
                
                <div onClick={() => onPlay(track, filteredTracks, { type: 'library', name: 'Library' })} className="flex items-center gap-3 min-w-0 cursor-pointer no-drag">
                    <img src={coverSrc} className="w-10 h-10 rounded object-cover bg-[#333]" alt="" />
                    <span className={`font-medium truncate ${isPlayingThis ? 'text-pink-500' : 'text-white'}`}>{track.title}</span>
                </div>
                
                <div onClick={() => onPlay(track, filteredTracks, { type: 'library', name: 'Library' })} className="text-gray-400 truncate cursor-pointer no-drag">{track.artist}</div>
                
                <div className="text-gray-500 tabular-nums text-right select-none">{formatTime(track.duration)}</div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-1">
                    <div className="relative">
                        <button 
                            onClick={() => { setShowAddToPlaylist(showAddToPlaylist === track.id ? null : track.id); setShowMenu(null); }}
                            className="text-gray-500 hover:text-white p-1 rounded hover:bg-white/10 no-drag"
                            title="Add to Playlist"
                        >
                            <Plus size={18} />
                        </button>
                        {showAddToPlaylist === track.id && (
                            <div className="absolute right-0 top-8 bg-[#2a2a2a] border border-[#444] rounded-lg shadow-xl z-50 w-48 py-1 no-drag">
                                <div className="px-3 py-2 text-xs font-bold text-gray-500 uppercase border-b border-[#444]">Add to...</div>
                                <div className="max-h-40 overflow-y-auto">
                                    {playlists.length === 0 ? <div className="px-3 py-2 text-gray-500 text-xs">No playlists</div> : 
                                    playlists.map(pl => (
                                        <div key={pl.id} onClick={() => addToPlaylist(pl.id, track.id)} className="px-3 py-2 text-sm hover:bg-pink-600 cursor-pointer truncate text-white">{pl.name}</div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    
                    <div className="relative">
                        <button 
                            onClick={() => { setShowMenu(showMenu === track.id ? null : track.id); setShowAddToPlaylist(null); }}
                            className="text-gray-500 hover:text-white p-1 rounded hover:bg-white/10 no-drag"
                        >
                            <MoreVertical size={18} />
                        </button>
                        {showMenu === track.id && (
                            <div className="absolute right-0 top-8 bg-[#2a2a2a] border border-[#444] rounded-lg shadow-xl z-50 w-32 py-1 no-drag">
                                <div onClick={() => { setEditingTrack(track); setShowMenu(null); }} className="px-3 py-2 text-sm hover:bg-white/10 cursor-pointer flex items-center gap-2"><Edit2 size={14}/> Edit</div>
                                <div onClick={() => handleDeleteTrack(track.id)} className="px-3 py-2 text-sm hover:bg-red-900/50 text-red-400 cursor-pointer flex items-center gap-2"><Trash2 size={14}/> Delete</div>
                            </div>
                        )}
                    </div>
                </div>
              </div>
            )
        })}
      </div>
    </div>
  );
}