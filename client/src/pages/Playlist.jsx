import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Play, Music, ListMusic, Clock, Trash2, Edit2, MinusCircle } from 'lucide-react';

const API_URL = "http://localhost:8012";

function formatTime(seconds) {
    if (!seconds && seconds !== 0) return "-:--";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function EditPlaylistModal({ playlist, onClose, onUpdate }) {
    const [name, setName] = useState(playlist.name);
    const [file, setFile] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData();
        fd.append('name', name);
        if (file) fd.append('cover_file', file);
        
        await fetch(`${API_URL}/playlists/${playlist.id}`, { method: 'PUT', body: fd });
        onUpdate();
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm no-drag">
            <form onSubmit={handleSubmit} className="bg-[#1e1e1e] border border-white/10 p-6 rounded-2xl w-96 shadow-2xl">
                <h3 className="text-xl font-bold mb-4">Edit Playlist</h3>
                <div className="space-y-4">
                    <div>
                        <label className="text-xs text-gray-400">Name</label>
                        <input value={name} onChange={e=>setName(e.target.value)} className="w-full bg-[#2a2a2a] p-2 rounded text-sm focus:outline-none focus:ring-1 focus:ring-pink-500"/>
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

export default function PlaylistPage({ onPlay, currentTrack, isPlaying, refreshPlaylists }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [playlist, setPlaylist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);

  const fetchDetails = () => {
    fetch(`${API_URL}/playlists/${id}`)
      .then(res => {
          if (!res.ok) throw new Error("Not found");
          return res.json();
      })
      .then(data => {
          setPlaylist(data);
          setLoading(false);
          refreshPlaylists();
      })
      .catch(err => {
          console.error(err);
          setLoading(false);
      });
  }

  useEffect(() => {
    setLoading(true);
    fetchDetails();
  }, [id]);

  const handleDeletePlaylist = async () => {
      if(!confirm(`Delete playlist "${playlist.name}"?`)) return;
      await fetch(`${API_URL}/playlists/${playlist.id}`, { method: 'DELETE' });
      refreshPlaylists();
      navigate('/library');
  }

  const handleRemoveTrack = async (e, trackId) => {
      e.stopPropagation();
      const fd = new FormData();
      fd.append('track_id', trackId);
      await fetch(`${API_URL}/playlists/${playlist.id}/remove_track`, { method: 'POST', body: fd });
      fetchDetails();
  }

  if (loading) return <div className="text-center py-20 text-gray-500">Loading playlist...</div>;
  if (!playlist) return <div className="text-center py-20 text-gray-500">Playlist not found.</div>;

  const handlePlayAll = () => {
      if (playlist.tracks.length > 0) {
          onPlay(playlist.tracks[0], playlist.tracks, { type: 'playlist', id: playlist.id, name: playlist.name });
      }
  };

  const coverSrc = playlist.cover_url?.startsWith('http') ? playlist.cover_url : `${API_URL}${playlist.cover_url}`;

  // Сетка для плейлиста: 40px | 1fr | 1fr | 80px | 40px (тут actions уже)
  const gridClass = "grid grid-cols-[40px_1fr_1fr_80px_40px] gap-4 px-4 items-center";

  return (
    <div className="relative min-h-full pb-20">
      {isEditing && <EditPlaylistModal playlist={playlist} onClose={()=>setIsEditing(false)} onUpdate={fetchDetails} />}

      {/* Header */}
      <div className="flex items-end gap-6 mb-8 no-drag group/header relative">
        <div className="relative w-52 h-52 shrink-0 group/cover">
            {playlist.cover_url ? (
                <img src={coverSrc} className="w-full h-full object-cover rounded-lg shadow-2xl" />
            ) : (
                <div className="w-full h-full bg-gradient-to-br from-gray-800 to-gray-900 rounded-lg shadow-2xl flex items-center justify-center">
                    <ListMusic size={64} className="text-gray-600" />
                </div>
            )}
             <div onClick={() => setIsEditing(true)} className="absolute inset-0 bg-black/50 opacity-0 group-hover/cover:opacity-100 flex items-center justify-center cursor-pointer transition rounded-lg">
                <Edit2 className="text-white"/>
             </div>
        </div>
        
        <div className="flex flex-col gap-2 w-full">
            <span className="text-sm font-bold uppercase text-white">Playlist</span>
            <h1 className="text-6xl font-black text-white tracking-tight line-clamp-2" onClick={() => setIsEditing(true)}>{playlist.name}</h1>
            <div className="text-gray-400 text-sm mt-4 flex items-center justify-between w-full">
                <span className="text-white font-medium">{playlist.tracks.length} songs</span>
                
                <button 
                    onClick={handleDeletePlaylist} 
                    className="text-gray-500 hover:text-red-500 flex items-center gap-1 transition"
                >
                    <Trash2 size={16}/> Delete Playlist
                </button>
            </div>
        </div>
      </div>

      {/* Play Actions */}
      <div className="mb-6 no-drag">
          <button 
            onClick={handlePlayAll}
            className="w-14 h-14 rounded-full bg-pink-600 hover:bg-pink-500 text-white flex items-center justify-center shadow-lg hover:scale-105 transition active:scale-95"
          >
              <Play fill="white" size={28} className="ml-1" />
          </button>
      </div>

      {/* Tracks List Header */}
      <div className={`text-sm text-gray-400 uppercase font-medium border-b border-white/10 mb-2 py-2 select-none ${gridClass}`}>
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
        {playlist.tracks.length === 0 ? (
            <div className="text-gray-500 py-10 px-4">This playlist is empty. Add songs from your library.</div>
        ) : (
            playlist.tracks.map((track, index) => {
                const trackCover = track.cover_url?.startsWith('http') ? track.cover_url : `${API_URL}${track.cover_url}`;
                const isPlayingThis = currentTrack?.id === track.id;
                return (
                <div 
                    key={track.id}
                    onClick={() => onPlay(track, playlist.tracks, { type: 'playlist', id: playlist.id, name: playlist.name })}
                    className={`${gridClass} py-3 rounded-lg hover:bg-white/5 group transition cursor-pointer no-drag ${isPlayingThis ? 'bg-white/10' : ''}`}
                >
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
                    
                    <div className="flex items-center gap-3 min-w-0">
                        <img src={trackCover} className="w-10 h-10 rounded object-cover bg-[#333]" alt="" />
                        <span className={`font-medium truncate ${isPlayingThis ? 'text-pink-500' : 'text-white'}`}>{track.title}</span>
                    </div>
                    
                    <div className="text-gray-400 truncate group-hover:text-white">{track.artist}</div>
                    
                    <div className="text-gray-500 tabular-nums text-right">{formatTime(track.duration)}</div>

                    <div className="flex justify-end">
                        <button 
                            onClick={(e) => handleRemoveTrack(e, track.id)}
                            className="text-gray-600 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition"
                            title="Remove from Playlist"
                        >
                            <MinusCircle size={18}/>
                        </button>
                    </div>
                </div>
                )
            })
        )}
      </div>
    </div>
  );
}