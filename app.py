import webview
import os

# Настройки
WINDOW_TITLE = "Music App"
URL = "http://localhost:3000"
WIDTH = 1300
HEIGHT = 700

class WindowApi:
    def __init__(self):
        self.window = None

    def close(self):
        self.window.destroy()
        os._exit(0)

    def minimize(self):
        self.window.minimize()

    def toggle_maximize(self):
        self.window.toggle_fullscreen()

def start_app():
    api = WindowApi()

    window = webview.create_window(
        title=WINDOW_TITLE,
        url=URL,
        width=WIDTH,
        height=HEIGHT,
        min_size=(800, 600),
        frameless=True,
        text_select=False,
        js_api=api,
        easy_drag=False
    )
    api.window = window

    webview.start(debug=True, private_mode=False)


if __name__ == '__main__':
    start_app()