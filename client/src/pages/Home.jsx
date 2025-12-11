import React, { useEffect, useState } from 'react';
import { Play, Pause } from 'lucide-react';

const API_URL = "http://localhost:8012";

export default function HomePage({ onPlay, currentTrack, isPlaying }) {
  const [tracks, setTracks] = useState([]);

  useEffect(() => {
    fetch(`${API_URL}/home_audio`)
      .then(res => res.json())
      .then(data => setTracks(data))
      .catch(err => console.error(err));
  }, []);

  return (
    <div>
      <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-pink-500 to-violet-500 select-none mb-6">
        Most Listened This Week
      </h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {tracks.map(track => {
            const coverSrc = track.cover_url?.startsWith('http') ? track.cover_url : `${API_URL}${track.cover_url}`;
            return (
                <div 
                  key={track.id}
                  onClick={() => onPlay(track, tracks)} // Передаем ВЕСЬ список
                  className={`group no-drag p-4 rounded-xl bg-[#1e1e1e] hover:bg-[#2a2a2a] transition-all cursor-pointer border border-transparent hover:border-white/10 ${currentTrack?.id === track.id ? 'bg-[#2a2a2a] border-white/10' : ''}`}
                >
                  <div className="relative aspect-square mb-4 overflow-hidden rounded-lg shadow-lg bg-black">
                    <img src={coverSrc} alt={track.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${currentTrack?.id === track.id && isPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                      <div className="bg-white text-black rounded-full p-3 shadow-xl transform scale-100 active:scale-95 transition">
                          {currentTrack?.id === track.id && isPlaying ? <Pause size={24} fill="black" /> : <Play size={24} fill="black" className="ml-1" />}
                      </div>
                    </div>
                  </div>
                  <h3 className="font-semibold text-lg truncate select-none">{track.title}</h3>
                  <p className="text-gray-400 text-sm select-none">{track.artist}</p>
                </div>
            )
        })}
      </div>
    </div>
  );
}