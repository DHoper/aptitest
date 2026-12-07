"""手機版面檢查（只看往右超出：往右超出會讓手機瀏覽器縮小整頁；收在左側外的選單不受影響）
：完整模擬 Android 手機（含自動縮放整頁的行為），
逐頁檢查有沒有元素超出螢幕寬度。有元素超出時，手機瀏覽器會把整頁縮小，字會變得很小。

用法：先 npm run build && npx vite preview --port 4173，再執行
    python3 scripts/check-mobile.py
"""
import asyncio, sys
from playwright.async_api import async_playwright

PAGES = ['/', '/dashboard', '/tests/mock', '/tests/practice', '/tests/practice/verbal', '/tests/practice/numeric', '/tests/practice/spatial', '/tests/practice/speed',
         '/tests/practice/logic', '/tests/practice/memory', '/tests/practice/judgment', '/tests/practice/care', '/tests/practice/logic/2', '/tests/practice/judgment/3',
         '/tests/mock/general', '/tests/mock/general?exam=fab-common', '/tests/aptitude', '/tests/history', '/tests/result', '/interview', '/answers', '/answers/self-intro', '/resume', '/worksim', '/about', '/not-found']
WIDTHS = [360, 390, 412, 768]

async def main() -> int:
    bad = 0
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--no-sandbox'], executable_path=sys.argv[1] if len(sys.argv) > 1 else None)
        for w in WIDTHS:
            ctx = await browser.new_context(viewport={'width': w, 'height': 900}, device_scale_factor=2.6, is_mobile=True, has_touch=True)
            page = await ctx.new_page()
            for path in PAGES:
                await page.goto(f'http://localhost:4173/#{path}')
                await page.wait_for_timeout(500)
                wide = await page.evaluate('''() => {
                  const vw = document.documentElement.clientWidth;
                  return [...document.querySelectorAll('body *')]
                    .filter(e => { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.right > vw + 1)) return false;
                      // 在可左右滑動（或會裁切）的容器裡，不會撐寬整頁
                      for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { if (getComputedStyle(a).overflowX !== 'visible') return false; }
                      return true; })
                    .slice(0, 3).map(e => e.tagName + '.' + String(e.className.baseVal ?? e.className).slice(0, 50));
                }''')
                if not wide and await page.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth + 1'):
                    wide = ['整頁寬度超出螢幕']
                if wide:
                    bad += 1
                    print(f'✗ {w}px {path} 超出螢幕：{wide}')
            await ctx.close()
        await browser.close()
    print('全部通過' if not bad else f'共 {bad} 頁有問題')
    return 1 if bad else 0

sys.exit(asyncio.run(main()))
