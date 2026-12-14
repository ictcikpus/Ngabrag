"""Optional isolated browser UI test: pip install playwright; playwright install chromium.
Uses the production phone module and CSS, but stubbed game controllers; no live Firebase/WebGL.
Set CHROMIUM_PATH to a system browser if desired.
"""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
js=(root/'src/ui/hero-phone.js').read_text();css=(root/'src/ui/hero-phone.css').read_text()
with sync_playwright() as p:
    args={'headless':True,'args':['--no-sandbox']}
    if os.getenv('CHROMIUM_PATH'): args['executable_path']=os.environ['CHROMIUM_PATH']
    browser=p.chromium.launch(**args)
    for w,h in [(320,568),(390,844),(768,346),(844,390),(1280,720)]:
        page=browser.new_page(viewport={'width':w,'height':h},has_touch=w<1000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<!doctype html><html lang="id"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style></head><body><button id="btn-hud-menu">Menu</button><dialog id="pause-screen"><button id="btn-pause-settings">Settings</button></dialog></body></html>')
        page.add_script_tag(content=js)
        page.evaluate('''() => {
          window.calls=[];window.state={started:true,paused:false,heroName:'<Hero>',cash:300000,health:100,nitro:75,clock:8.5,survival:{satiety:63,hydration:52,rest:80}};
          window.app={manualPause:false,input:{resetMovement(){calls.push('reset')}},sound:{stopVehicleEngine(){},syncRadio(){}},multiplayer:{room:{ready:false}}};
          for(const e of NgabragPhone.entries){let b=document.createElement('button');b.id=e.target;document.body.append(b);b.addEventListener('click',()=>{if(app.manualPause)throw Error('pause not released');calls.push(e.id);if(e.id==='settings'){app.manualPause=true;document.querySelector('#pause-screen').showModal()}})}
          document.querySelector('#btn-pause-settings').addEventListener('click',()=>calls.push('settings-panel'));
          document.querySelector('#btn-hud-menu').addEventListener('click',()=>calls.push('legacy'));
          window.phone=new NgabragPhone.Phone(app,state,{svg:()=>'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>'},()=>{});
        }''')
        page.locator('#btn-hud-menu').click();assert page.evaluate('phone.dialog.open && app.manualPause && !calls.includes("legacy")')
        assert page.locator('#hp-name').inner_text()=='<Hero>'
        assert page.locator('#hp-resume').is_visible()
        assert page.evaluate('''()=>{const d=phone.dialog.getBoundingClientRect(),f=document.querySelector('#hp-resume').getBoundingClientRect(),s=document.querySelector('#hp-scroll');return d.left>=0&&d.top>=0&&d.right<=innerWidth+1&&d.bottom<=innerHeight+1&&f.bottom<=d.bottom+1&&s.clientHeight>30&&s.scrollWidth<=s.clientWidth+1}'''),(w,h)
        page.locator('#hp-status-toggle').click();assert page.locator('#hp-status progress').count()==4
        page.locator('#hp-search').fill('garasi');assert page.locator('.hp-app:visible').count()==1
        page.locator('#hp-search').fill('xyznotfound');assert page.locator('#hp-empty').is_visible()
        page.locator('#hp-search').fill('chat');page.locator('[data-app=chat]').evaluate('(b)=>b.click()');assert page.locator('#hp-message').is_visible();assert page.evaluate('phone.dialog.open')
        page.locator('#hp-search').fill('peta');page.locator('[data-app=map]').click();assert page.evaluate('!phone.dialog.open&&!app.manualPause&&calls.includes("map")')
        page.keyboard.press('o');assert page.evaluate('phone.dialog.open');page.keyboard.press('Escape');assert page.evaluate('!phone.dialog.open&&!app.manualPause')
        page.evaluate('state.inVehicle=true');page.locator('#btn-hud-menu').click();assert page.locator('[data-app=assets]').get_attribute('aria-disabled')=='true';page.locator('#hp-close').click();page.evaluate('state.inVehicle=false;app.multiplayer.room.ready=true')
        page.locator('#btn-hud-menu').click();assert page.locator('[data-app=chat]').get_attribute('aria-disabled')=='false'
        page.locator('#hp-search').fill('pengaturan');page.locator('[data-app=settings]').click();page.wait_for_timeout(80)
        assert page.evaluate('app.manualPause&&document.querySelector("#pause-screen").open&&calls.includes("settings-panel")')
        assert not errors,errors
        print(f'PASS {w}x{h}: responsive viewport, search, status, keyboard, blocked actions, solo/online, modal pause handoff')
        page.close()
    browser.close()
