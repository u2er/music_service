import requests
from bs4 import BeautifulSoup

from fastapi import FastAPI, Query
import uvicorn

app = FastAPI(title="HitmoTop Music API")


def search_hitmotop(query, page=0):
    base_url = f"https://rus.hitmotop.com/search/start/{page * 48}"
    params = {'q': query}

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
    }

    try:
        response = requests.get(base_url, params=params, headers=headers)
        response.raise_for_status()
    except requests.RequestException as e:
        print(f"Ошибка при запросе: {e}")
        return []

    soup = BeautifulSoup(response.text, 'html.parser')
    tracks_data = []

    track_elements = soup.select('.tracks__item') 

    for track in track_elements:
        try:
            name_el = track.select_one('.track__title')
            name = name_el.get_text(strip=True) if name_el else "Unknown"

            artist_el = track.select_one('.track__desc')
            artist = artist_el.get_text(strip=True) if artist_el else "Unknown"

            duration_el = track.select_one('.track__fulltime')
            duration = duration_el.get_text(strip=True) if duration_el else "00:00"
            duration = duration if duration[0] != '0' else duration[1:]

            link_el = track.select_one('a.track__download-btn')
            link = link_el['href'] if link_el else None
            
            if link and link.startswith('/'):
                link = "https://rus.hitmotop.com" + link

            img_link = None
            img_el = track.select_one('.track__img')
            
            if img_el:
                style_attr = img_el.get('style', '')
                
                if "url('" in style_attr:
                    img_link = style_attr.split("url('")[1].split("')")[0]

                elif 'url("' in style_attr:
                    img_link = style_attr.split('url("')[1].split('")')[0]

            track_info = {
                "name": name,
                "artist": artist,
                "duration": duration,
                "img": img_link,
                "link": link
            }
            tracks_data.append(track_info)

        except Exception:
            continue

    return tracks_data


@app.get("/")
def read_root():
    return {"message": "Music API is running. Use /search"}

@app.get("/search")
def search_tracks(
    q: str = Query(..., description="Поисковый запрос"),
    page: int = Query(0, description="Страница пагинации")
):
    results = search_hitmotop(q, page)
    return results


if __name__ == "__main__":
    uvicorn.run(app, host="localhost", port=6012)