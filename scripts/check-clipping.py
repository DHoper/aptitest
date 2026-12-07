"""被裁切檢查：找出畫面上被父層裁掉的元素（例如題目圖形的步驟編號被題幹外框切掉）。
逐一打開每個分項練習，點過每一種題型範例，在手機與筆電寬度檢查。
用法：先 npm run build && npx vite preview --port 4173，再執行 python3 scripts/check-clipping.py
"""
import sys
from playwright.sync_api import sync_playwright

KEYS = ['verbal', 'numeric', 'spatial', 'speed', 'logic', 'memory', 'judgment', 'vocab', 'reading', 'prodmath', 'care', 'terms']
JS = '''() => {
  const out = [];
  for (const el of document.querySelectorAll('main *')) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const b = a.getBoundingClientRect();
      const vScroll = a.scrollHeight > a.clientHeight + 1, hScroll = a.scrollWidth > a.clientWidth + 1;
      const cut = (r.top < b.top - 1 && a.scrollTop === 0) || (!vScroll && r.bottom > b.bottom + 1) || (!hScroll && (r.left < b.left - 1 || r.right > b.right + 1));
      if (cut) out.push(el.tagName + '.' + String(el.className.baseVal ?? el.className).slice(0, 40) + ' ← ' + a.tagName + '.' + String(a.className.baseVal ?? a.className).slice(0, 30));
      break;
    }
  }
  return [...new Set(out)].slice(0, 4);
}'''

bad = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in [(360, 760), (390, 844), (1366, 768)]:
        pg = b.new_page(viewport={'width': w, 'height': h})
        for k in KEYS:
            pg.goto(f'http://localhost:4173/#/tests/practice/{k}'); pg.wait_for_timeout(400)
            chips = pg.locator('[role=tablist][aria-label=題型範例] button')
            n = max(1, chips.count())
            for i in range(n):
                if chips.count(): chips.nth(i).click(); pg.wait_for_timeout(250)
                found = pg.evaluate(JS)
                if found:
                    bad += 1; print(f'✗ {w}px {k} 範例 {i + 1}：{found}')
        pg.close()
    b.close()
print('全部通過' if not bad else f'共 {bad} 處被裁切')
sys.exit(1 if bad else 0)
