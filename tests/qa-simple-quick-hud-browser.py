"""Isolated browser test of actual HTML/CSS/Tailwind; controller stubs, no game WebGL or Firebase."""
from pathlib import Path
from html.parser import HTMLParser
import os,re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
# Extract complete real UI elements, not a redesigned mockup.
class Extract(HTMLParser):
    def __init__(self): super().__init__(convert_charrefs=False); self.start=None;self.depth=0;self.parts=[];self.result={};self.void={'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
    def handle_starttag(self,tag,attrs):
        id=dict(attrs).get('id');
        if self.start is None and id in {'hud-root','modal-ransel','modal-jurus','modal-customize'}: self.start=id; self.depth=0;self.parts=[]
        if self.start is not None:
            self.parts.append(self.get_starttag_text());self.depth+=tag not in self.void
    def handle_startendtag(self,tag,attrs):
        if self.start is not None:self.parts.append(self.get_starttag_text())
    def handle_endtag(self,tag):
        if self.start is not None:
            self.parts.append(f'</{tag}>');self.depth-=tag not in self.void
            if self.depth==0:self.result[self.start]=''.join(self.parts);self.start=None
    def handle_data(self,d):
        if self.start:self.parts.append(d)
    def handle_entityref(self,d): self.handle_data('&'+d+';')
    def handle_charref(self,d): self.handle_data('&#'+d+';')
p=Extract();p.feed(html);assert len(p.result)==4,p.result.keys()
css=(root/'src/ui/hero-phone.css').read_text()+ '\n'+ '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>',html,re.S))
js=(root/'src/ui/hero-phone.js').read_text();tailwind=(root/'vendor/tailwind.min.js').read_text()
a=html.index('      _tidyHud() {');b=html.index('      updateGearBadge() {',a);tidy='class Harness { '+html[a:b]+' updateGearBadge() {} }; new Harness()._tidyHud();'
with sync_playwright() as pw:
    args={'headless':True,'args':['--no-sandbox']}
    if os.getenv('CHROMIUM_PATH'):args['executable_path']=os.environ['CHROMIUM_PATH']
    browser=pw.chromium.launch(**args)
    for w,h in [(320,568),(390,844),(768,346),(844,390),(1280,720)]:
        page=browser.new_page(viewport={'width':w,'height':h},has_touch=w<1000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style></head><body>'+''.join(p.result.values())+'</body></html>')
        page.add_script_tag(content=tailwind);page.add_script_tag(content=js)
        page.evaluate('''()=>{window.calls=[];window.GameState={started:true,paused:false,touchUIEnabled:true,health:100,cash:500000,clock:10,nitro:70};window.GameIcons={svg:()=>'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>'};window.app={manualPause:false,input:{resetMovement(){calls.push('reset')}},sound:{stopVehicleEngine(){},syncRadio(){}},multiplayer:{room:{ready:false}}};for(const node of document.querySelectorAll('[data-icon]'))node.innerHTML=GameIcons.svg();document.querySelector('#hud-root').classList.remove('hidden');for(const e of NgabragPhone.entries){if(!document.getElementById(e.target)){const b=document.createElement('button');b.id=e.target;document.querySelector('#hud-features-panel').append(b)}}for(const [id,m,close] of [['btn-hud-ransel','modal-ransel','btn-close-ransel'],['btn-hud-jurus','modal-jurus','btn-close-jurus'],['btn-hud-customize','modal-customize','btn-close-customize']]){document.getElementById(id).addEventListener('click',()=>{calls.push(m);GameState.paused=true;document.getElementById(m).classList.remove('hidden')});document.getElementById(close).addEventListener('click',()=>{GameState.paused=false;document.getElementById(m).classList.add('hidden')})} }''')
        page.add_script_tag(content=tidy)
        page.evaluate('window.phone=new NgabragPhone.Phone(app,GameState,GameIcons,()=>{})')
        page.wait_for_timeout(350)
        for compact in [False,True]:
            page.evaluate('(v)=>document.body.classList.toggle("hud-min",v)',compact)
            assert page.evaluate('''()=>{let r=document.querySelector('#hud-quick-actions').getBoundingClientRect(),j=document.querySelector('#joystick-zone').getBoundingClientRect(),dock=document.querySelector('.gamepad-dock').getBoundingClientRect(),right=document.querySelector('#hud-tr-row').getBoundingClientRect();return r.left>=0&&r.right<=right.left+1&&r.bottom<j.top&&r.bottom<dock.top&&[...document.querySelectorAll('#hud-quick-actions button')].every(b=>{let x=b.getBoundingClientRect();return x.width>=44&&x.height>=44&&x.right<=r.right+1})}'''),(w,h,compact)
            for id,m,close in [('btn-hud-ransel','modal-ransel','btn-close-ransel'),('btn-hud-jurus','modal-jurus','btn-close-jurus'),('btn-hud-customize','modal-customize','btn-close-customize')]:
                page.locator('#'+id).click();assert page.locator('#'+m).is_visible() and not page.evaluate('phone.dialog.open')
                if m=='modal-ransel':
                    for name in ['senjata','alat','bekal']:
                        page.locator('#ransel-tab-'+name).click();assert page.locator('#ransel-panel-'+name).is_visible();assert page.locator('#ransel-scroll [role=tabpanel]:visible').count()==1
                    page.locator('#ransel-tab-bekal').focus();page.keyboard.press('ArrowRight');assert page.locator('#ransel-panel-senjata').is_visible()
                assert page.locator('#'+close).is_visible();page.locator('#'+close).click();assert not page.evaluate('GameState.paused')
            page.locator('#btn-hud-menu').click();assert page.locator('.hp-app:visible').count()==10
            page.locator('#hp-search').fill('ransel');assert page.locator('[data-app=bag]').is_visible();page.locator('[data-app=bag]').click();assert page.locator('#modal-ransel').is_visible() and not page.evaluate('phone.dialog.open');page.locator('#btn-close-ransel').click()
        page.evaluate('GameState.vehicleTransition=true;document.querySelector("#btn-hud-ransel").click()');assert not page.locator('#modal-ransel').is_visible()
        assert not errors,errors
        print(f'PASS {w}x{h}: actual HUD layout, compact mode, direct menu clicks, inventory tabs, keyboard and launcher')
        page.close()
    browser.close()
