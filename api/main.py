import os
import shutil
import uuid
import random
from datetime import datetime, timedelta
from typing import Optional
 
import uvicorn
import aiohttp
from pydantic import BaseModel

from fastapi import FastAPI, UploadFile, File, Form, Depends, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from sqlalchemy import create_engine, Column, Integer, String, DateTime, ForeignKey, func, text, Float, Table
from sqlalchemy.orm import sessionmaker, declarative_base, Session, relationship

import mutagen
from mutagen.mp3 import MP3
from mutagen.id3 import APIC

# --- НАСТРОЙКИ ---
MUSIC_DIR = "music"
COVERS_DIR = "covers"
DEFAULTS_DIR = "defaults"
DATA_DIR = "data"
DB_PATH = f"sqlite:///{DATA_DIR}/music.db"

# Создаем необходимые директории
for d in [MUSIC_DIR, COVERS_DIR, DEFAULTS_DIR, DATA_DIR]:
    os.makedirs(d, exist_ok=True)

engine = create_engine(DB_PATH, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# --- MODELS ---
playlist_tracks = Table(
    "playlist_tracks",
    Base.metadata,
    Column("playlist_id", Integer, ForeignKey("playlists.id", ondelete="CASCADE")),
    Column("track_id", Integer, ForeignKey("tracks.id", ondelete="CASCADE"))
)


class Track(Base):
    __tablename__ = "tracks"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    artist = Column(String, index=True)
    album = Column(String, nullable=True)
    cover_url = Column(String, nullable=True)
    filename = Column(String)
    duration = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.utcnow)


class Playlist(Base):
    __tablename__ = "playlists"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    cover_url = Column(String, nullable=True)
    
    tracks = relationship("Track", secondary=playlist_tracks, backref="playlists")


class PlayHistory(Base):
    __tablename__ = "play_history"
    id = Column(Integer, primary_key=True, index=True)
    track_id = Column(Integer, ForeignKey("tracks.id", ondelete="CASCADE"))
    timestamp = Column(DateTime, default=datetime.utcnow)
    track = relationship("Track")


class ImportTrackSchema(BaseModel):
    url: str
    title: str
    artist: str
    cover_url: str
    duration_str: str


Base.metadata.create_all(bind=engine)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/covers", StaticFiles(directory=COVERS_DIR), name="covers")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def save_cover_file(file_data):
    ext = "jpg"
    filename = f"{uuid.uuid4()}.{ext}"
    path = os.path.join(COVERS_DIR, filename)
    with open(path, "wb") as f:
        f.write(file_data)
    return f"/covers/{filename}"


# --- HELPER (метаданные) ---
def extract_metadata(file_path, original_filename):
    title = original_filename
    artist = "Unknown Artist"
    album = "Unknown Album"
    duration = 0.0
    cover_url = None

    try:
        audio = mutagen.File(file_path)
        if audio:
            if hasattr(audio, 'info') and hasattr(audio.info, 'length'):
                duration = audio.info.length

            if hasattr(audio, 'tags') and audio.tags:
                tags = audio.tags
                if isinstance(audio, MP3) or hasattr(audio, 'id3'):
                     if 'TIT2' in tags: title = str(tags['TIT2'])
                     if 'TPE1' in tags: artist = str(tags['TPE1'])
                     if 'TALB' in tags: album = str(tags['TALB'])
                     for tag in tags.values():
                        if isinstance(tag, APIC):
                            cover_url = save_cover_file(tag.data)
                            break

    except Exception as e:
        print(f"Error extracting metadata: {e}")

    if not cover_url:
        cover_url = "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=300&h=300&fit=crop"
        
    return title, artist, album, duration, cover_url


# --- TRACK ENDPOINTS ---
@app.get("/downladed_tracks_search")
async def search_tracks_in_library(q: str = "", db: Session = Depends(get_db)):
    if not q:
        return []

    query = f"%{q}%"
    return db.query(Track).filter((Track.title.ilike(query)) | (Track.artist.ilike(query))).all()


@app.get("/tracks_search")
async def search_tracks(q: str = "", page: int = 0):
    if not q:
        return []
    
    print(f'{q=} | {page=}')
    
    async with aiohttp.ClientSession() as session:
        try:
            async with session.get('http://host.docker.internal:6012/search', params={"q": q, "page": page}) as response:
                if response.status == 200:
                    data = await response.json()
                    return data

                else:
                    print(f"Ошибка API: статус {response.status}")
                    return []

        except aiohttp.ClientError as e:
            print(f'Ошибка соединения: {e}')
            return []
        

@app.get("/proxy_stream")
async def proxy_stream(url: str):
    if not url:
        raise HTTPException(400, "URL is required")

    session = aiohttp.ClientSession()
    
    headers_req = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
        "Referer": "https://rus.hitmotop.com/"
    }

    try:
        resp = await session.get(url, headers=headers_req)
        
        if resp.status != 200:
            await session.close()
            raise HTTPException(404, "Remote file not found")

        response_headers = {
            "Accept-Ranges": "bytes",
        }

        if "Content-Length" in resp.headers:
            response_headers["Content-Length"] = resp.headers["Content-Length"]
        
        if "Content-Type" in resp.headers:
            media_type = resp.headers["Content-Type"]
        else:
            media_type = "audio/mpeg"

        async def iterfile():
            try:
                async for chunk in resp.content.iter_chunked(64 * 1024):
                    yield chunk
            except Exception as e:
                print(f"Stream interrupted: {e}")
            finally:
                resp.close()
                await session.close()

        return StreamingResponse(
            iterfile(), 
            media_type=media_type, 
            headers=response_headers
        )

    except Exception as e:
        await session.close()
        print(f"Proxy error: {e}")
        raise HTTPException(500, "Stream error")
        

@app.post("/import_track")
async def import_track(data: ImportTrackSchema, db: Session = Depends(get_db)):
    ext = "mp3"
    filename = f"{uuid.uuid4()}.{ext}"
    audio_path = os.path.join(MUSIC_DIR, filename)

    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(data.url) as resp:
                if resp.status != 200:
                    raise HTTPException(400, "Could not download audio file")
                with open(audio_path, 'wb') as f:
                    f.write(await resp.read())
            
            # 2. Download Cover
            final_cover_url = None
            if data.cover_url and data.cover_url.startswith("http"):
                async with session.get(data.cover_url) as resp:
                    if resp.status == 200:
                        cover_data = await resp.read()
                        final_cover_url = save_cover_file(cover_data)
            
            if not final_cover_url:
                final_cover_url = "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=300&h=300&fit=crop"

    except Exception as e:
        if os.path.exists(audio_path):
            os.remove(audio_path)
        print(e)
        raise HTTPException(500, f"Import failed: {str(e)}")

    duration = 0.0
    try:
        parts = data.duration_str.split(':')
        if len(parts) == 2:
            duration = float(int(parts[0]) * 60 + int(parts[1]))
        elif len(parts) == 3:
            duration = float(int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2]))

    except Exception:
        pass

    new_track = Track(
        title=data.title,
        artist=data.artist,
        album="Imported",
        filename=filename,
        cover_url=final_cover_url,
        duration=duration
    )
    db.add(new_track)
    db.commit()
    db.refresh(new_track)
    return new_track


@app.get("/home_audio")
async def get_home_audio(db: Session = Depends(get_db)):
    week_ago = datetime.utcnow() - timedelta(days=7)
    top_stats = db.query(Track, func.count(PlayHistory.id).label("cnt"))\
        .join(PlayHistory, PlayHistory.track_id == Track.id)\
        .filter(PlayHistory.timestamp >= week_ago)\
        .group_by(Track.id).order_by(text("cnt DESC")).limit(10).all()
    
    tracks = [t[0] for t in top_stats]
    if len(tracks) < 10:
        existing = [t.id for t in tracks]
        fresh = db.query(Track).filter(Track.id.not_in(existing) if existing else True).order_by(Track.created_at.desc()).limit(10).all()
        tracks.extend(fresh)

    return tracks[:12]


@app.get("/library")
async def get_all_tracks(db: Session = Depends(get_db)):
    return db.query(Track).order_by(Track.created_at.desc()).all()


@app.post("/load_audio")
async def load_audio(file: UploadFile = File(...), db: Session = Depends(get_db)):
    ext = file.filename.split(".")[-1]
    name = f"{uuid.uuid4()}.{ext}"
    path = os.path.join(MUSIC_DIR, name)

    with open(path, "wb") as b:
        shutil.copyfileobj(file.file, b)
    
    title, artist, album, dur, cover = extract_metadata(path, file.filename)
    new_track = Track(title=title, artist=artist, album=album, filename=name, cover_url=cover, duration=dur)
    db.add(new_track)
    db.commit()
    db.refresh(new_track)
    return new_track


@app.put("/tracks/{track_id}")
async def update_track(
    track_id: int, 
    title: str = Form(...), 
    artist: str = Form(...),
    cover_file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db)
):
    track = db.query(Track).filter(Track.id == track_id).first()
    if not track:
        raise HTTPException(404, "Track not found")
    
    track.title = title
    track.artist = artist
    
    if cover_file:
        file_content = await cover_file.read()
        new_cover_url = save_cover_file(file_content)
        track.cover_url = new_cover_url
    
    db.commit()
    db.refresh(track)
    return track


@app.delete("/tracks/{track_id}")
async def delete_track(track_id: int, db: Session = Depends(get_db)):
    track = db.query(Track).filter(Track.id == track_id).first()
    if not track:
        raise HTTPException(404)
    
    try:
        os.remove(os.path.join(MUSIC_DIR, track.filename))

    except OSError:
        pass

    db.delete(track)
    db.commit()
    return {"status": "deleted"}


@app.get("/audio/{track_id}")
async def get_audio(track_id: int, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    track = db.query(Track).filter(Track.id == track_id).first()
    if not track:
        raise HTTPException(404, "Not found")
    
    def log_history(tid):
        with SessionLocal() as s:
            s.add(PlayHistory(track_id=tid))
            s.commit()
            
    background_tasks.add_task(log_history, track_id)
    return FileResponse(os.path.join(MUSIC_DIR, track.filename), media_type="audio/mpeg")


# --- PLAYLISTS ENDPOINTS ---
@app.get("/playlists")
async def get_playlists(db: Session = Depends(get_db)):
    return db.query(Playlist).all()


@app.post("/playlists")
async def create_playlist(name: str = Form(...), db: Session = Depends(get_db)):
    cover_url = None

    # 1. Проверяем наличие картинок в локальной папке 'defaults'
    if os.path.exists(DEFAULTS_DIR):
        files = [f for f in os.listdir(DEFAULTS_DIR) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.gif', '.webp'))]
        if files:
            selected_file = random.choice(files)
            src_path = os.path.join(DEFAULTS_DIR, selected_file)
            
            # Копируем в covers, чтобы файл был доступен по URL
            ext = selected_file.split('.')[-1]
            new_filename = f"{uuid.uuid4()}.{ext}"
            dst_path = os.path.join(COVERS_DIR, new_filename)
            shutil.copy(src_path, dst_path)
            
            cover_url = f"/covers/{new_filename}"

    # 2. Если локальных картинок нет, используем заглушку
    if not cover_url:
        cover_url = "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=400&h=400&fit=crop"

    pl = Playlist(name=name, cover_url=cover_url)
    db.add(pl)
    db.commit()
    db.refresh(pl)
    return pl


@app.put("/playlists/{playlist_id}")
async def update_playlist(
    playlist_id: int,
    name: str = Form(...),
    cover_file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db)
):
    pl = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    if not pl:
        raise HTTPException(404)
    
    pl.name = name
    if cover_file:
        content = await cover_file.read()
        pl.cover_url = save_cover_file(content)
        
    db.commit()
    db.refresh(pl)
    return pl


@app.delete("/playlists/{playlist_id}")
async def delete_playlist(playlist_id: int, db: Session = Depends(get_db)):
    pl = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    if not pl:
        raise HTTPException(404)

    db.delete(pl)
    db.commit()
    return {"status": "deleted"}


@app.get("/playlists/{playlist_id}")
async def get_playlist_details(playlist_id: int, db: Session = Depends(get_db)):
    pl = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    if not pl:
        raise HTTPException(404)

    return {
        "id": pl.id,
        "name": pl.name,
        "cover_url": pl.cover_url,
        "tracks": pl.tracks
    }


@app.post("/playlists/{playlist_id}/add_track")
async def add_track_to_playlist(playlist_id: int, track_id: int = Form(...), db: Session = Depends(get_db)):
    pl = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    track = db.query(Track).filter(Track.id == track_id).first()
    if not pl or not track:
        raise HTTPException(404, "Playlist or Track not found")
    
    if track not in pl.tracks:
        pl.tracks.append(track)
        db.commit()
    return {"status": "ok"}


@app.post("/playlists/{playlist_id}/remove_track")
async def remove_track_from_playlist(playlist_id: int, track_id: int = Form(...), db: Session = Depends(get_db)):
    pl = db.query(Playlist).filter(Playlist.id == playlist_id).first()
    track = db.query(Track).filter(Track.id == track_id).first()
    
    if pl and track and track in pl.tracks:
        pl.tracks.remove(track)
        db.commit()
    return {"status": "removed"}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8012)