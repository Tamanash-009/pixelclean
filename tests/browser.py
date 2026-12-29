import os
from playwright.sync_api import sync_playwright, expect
from pathlib import Path
from PIL import Image
import contextlib, http.server, threading, tempfile, io, sys
from functools import partial
root=Path(__file__).resolve().parent.parent
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
screens=root/'docs/previews';screens.mkdir(exist_ok=True)
count=0
def check(yes,label):
 global count
 assert yes,label
 count+=1;print('PASS',label,flush=True)
def loaded(page):
 expect(page.locator('#sourceView')).to_be_visible(timeout=5000)
def export(page):
 page.locator('#convertBtn').click();expect(page.locator('#outputView')).to_be_visible(timeout=5000)
 with page.expect_download() as d: page.locator('#downloadBtn').click()
 path=d.value.path()
 return Path(path).read_bytes()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
  context=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True,reduced_motion='reduce')
  page=context.new_page();errors=[];requests=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda req:requests.append(req.url))
  page.goto(url);expect(page.locator('h1')).to_contain_text('Keep the image.')
  check(page.locator('#convertBtn').is_disabled(),'initial disabled output')
  page.screenshot(path=screens/'desktop-workspace.png',full_page=True)
  page.locator('#menuBtn').click();page.locator('#aboutBtn').click();expect(page.locator('#about')).to_be_visible();check(True,'overview menu')
  page.locator('#closeAbout2').click()
  page.locator('#sampleBtn').click();loaded(page)
  check(page.locator('#sourceTags').inner_text().find('tEXt')>=0,'synthetic source marker detected')
  raw=export(page);im=Image.open(io.BytesIO(raw));im.load()
  check(im.format=='PNG' and im.size==(960,640),'actual PNG file and dimensions')
  check('Description' not in im.info and b'Demo marker' not in raw,'actual output lacks synthetic metadata')
  check(page.locator('#outputCount').inner_text()=='0','UI output markers cleared')
  page.screenshot(path=screens/'desktop-result.png',full_page=True)
  page.locator('#file').set_input_files(str(root/'tests/fixtures/alpha.png'));loaded(page)
  png=export(page);im=Image.open(io.BytesIO(png)).convert('RGBA')
  check(im.getpixel((0,0))[3]==0 and im.getpixel((40,20))[3]==255,'PNG alpha retained')
  page.locator('input[value=jpeg]').check()
  check(page.locator('#flattenInfo').is_visible(),'JPEG transparency disclosure')
  jpeg=export(page);im=Image.open(io.BytesIO(jpeg)).convert('RGB')
  check(all(x>240 for x in im.getpixel((0,0))),'JPEG alpha flattened to white')
  check(Image.open(io.BytesIO(jpeg)).format=='JPEG','actual JPEG output')
  page.locator('input[value=webp]').check();webp=export(page);im=Image.open(io.BytesIO(webp)).convert('RGBA')
  check(im.getpixel((0,0))[3]==0,'WebP alpha retained')
  check(Image.open(io.BytesIO(webp)).format=='WEBP','actual WebP output')
  page.locator('#file').set_input_files(str(root/'tests/fixtures/oriented.jpg'));loaded(page)
  expect(page.locator('#sourceDetails')).to_contain_text('60 × 120')
  page.locator('input[value=png]').check();oriented=export(page);im=Image.open(io.BytesIO(oriented))
  check(im.size==(60,120) and not im.getexif(),'JPEG orientation applied and EXIF absent')
  page.locator('#file').set_input_files(str(root/'tests/fixtures/hostile.svg'));expect(page.locator('#error')).to_be_visible()
  check('Unsupported image' in page.locator('#error').inner_text() and page.locator('#convertBtn').is_disabled(),'hostile SVG rejected before decode')
  page.locator('#file').set_input_files(str(root/'tests/fixtures/animated.png'));expect(page.locator('#error')).to_contain_text('Animated')
  check(True,'animated image rejected')
  page.locator('#sampleBtn').click();loaded(page);page.locator('#resize').select_option('640')
  raw=export(page);check(Image.open(io.BytesIO(raw)).size==(640,427),'resize retains aspect')
  page.locator('#menuBtn').click();page.locator('#resetBtn').click()
  check(page.locator('#drop').is_visible() and page.locator('#empty').is_visible(),'clear removes UI image state')
  page.wait_for_function('navigator.serviceWorker.controller !== null',timeout=8000)
  context.set_offline(True);page.reload();expect(page.locator('h1')).to_be_visible();page.locator('#sampleBtn').click();loaded(page);offline=export(page)
  check(Image.open(io.BytesIO(offline)).size==(960,640),'actual offline cold reload and export')
  check(all(x.startswith(url) or x.startswith('blob:') for x in requests),'only same-origin requests')
  check(not errors,'no uncaught browser errors')
  context.set_offline(False)
  for width in (320,390,768):
   page.set_viewport_size({'width':width,'height':850});page.reload()
   check(page.evaluate('document.documentElement.scrollWidth <= innerWidth'),f'no horizontal overflow {width}px')
   if width==390:
    page.screenshot(path=screens/'mobile-workspace.png',full_page=True)
    page.locator('#sampleBtn').click();loaded(page);export(page);page.screenshot(path=screens/'mobile-result.png',full_page=True)
  browser.close()
finally: server.shutdown()
print(f'{count} browser assertions passed')
