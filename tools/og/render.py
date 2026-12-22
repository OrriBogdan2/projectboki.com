import os,sys
from playwright.sync_api import sync_playwright
D=os.path.dirname(os.path.abspath(__file__))
J={'og':(1200,630,'s=.4688&x=0&y=38&big=236&tx=52&ty=36&tag=0'),
'og-16x9':(1920,1080,'s=.75&x=0&y=14&big=400&tx=84&ty=70&tag=0'),
'og-4x3':(1600,1200,'s=.8197&x=370&y=0&big=345&tx=64&ty=64&tag=0'),
'og-1x1':(1200,1200,'s=.8197&x=610&y=0&big=235&tx=48&ty=48&tag=0')}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.path.expanduser('~/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell'))
    for n in (sys.argv[1:] or J):
        w,h,q=J[n]; pg=b.new_page(viewport={'width':w,'height':h}); pg.goto(f'file://{D}/og.html?w={w}&h={h}&{q}'); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(900)
        pg.screenshot(path=f'{D}/{n}.png'); print(n,[f for f in pg.evaluate("[...document.fonts].filter(f=>f.status=='loaded').map(f=>f.family)")])
