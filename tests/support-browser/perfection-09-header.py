# Local header geometry fixture; uses exact repository CSS. No API calls.
# Run with Python Playwright and local Chromium: python tests/support-browser/perfection-09-header.py
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
css=(root/"src/site-studio/intelligent-support/customer-help.css").read_text()
markup="""<section class="bmw-help-guide bmw-assist"><header class="bmw-assist-header"><div class="bmw-assist-brand"><span class="bmw-assist-logo" aria-hidden="true">✦</span><div><strong>BringMyWeb Assist</strong><small>Website support</small></div></div><button type="button" class="bmw-assist-link">New chat</button></header></section>"""
with sync_playwright() as p:
    options={"headless":True}
    if os.environ.get("CHROMIUM_PATH"):
        options["executable_path"]=os.environ["CHROMIUM_PATH"]
    browser=p.chromium.launch(**options)
    try:
        for width in (320,360,1280):
            page=browser.new_page(viewport={"width":width,"height":700})
            page.set_content("<style>"+css+"</style>"+markup)
            result=page.evaluate("""()=>{const button=document.querySelector('button');const range=document.createRange();range.selectNodeContents(button);const h=document.querySelector('header').getBoundingClientRect(),brand=document.querySelector('.bmw-assist-brand').getBoundingClientRect(),bb=button.getBoundingClientRect();return {lines:range.getClientRects().length,buttonHeight:bb.height,withinHeader:bb.right<=h.right&&bb.left>=brand.right,overflow:document.documentElement.scrollWidth>innerWidth}}""")
            assert result["lines"]==1 and result["buttonHeight"]>=44 and result["withinHeader"] and not result["overflow"], (width,result)
            print(width,result)
            page.close()
    finally:
        browser.close()
