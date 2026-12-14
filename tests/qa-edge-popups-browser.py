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
        if self.start is None and id in {'hud-root','society-dialog'}: self.start=id; self.depth=0;self.parts=[]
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
p=Extract();p.feed(html);assert len(p.result)==2,p.result.keys()
css=(root/'src/ui/hero-phone.css').read_text()+'\n'+(root/'src/ui/edge-popups.css').read_text()+ '\n'+ '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>',html,re.S))
js=(root/'src/ui/hero-phone.js').read_text();tailwind=(root/'vendor/tailwind.min.js').read_text()
a=html.index('      _tidyHud() {');b=html.index('      updateGearBadge() {',a);tidy='class Harness { '+html[a:b]+' updateGearBadge() {} }; new Harness()._tidyHud();'
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,args=['--no-sandbox'],executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    for w,h in [(320,568),(390,844),(768,346),(844,390),(1280,720)]:
        page=browser.new_page(viewport={'width':w,'height':h},has_touch=w<1000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style></head><body>'+''.join(p.result.values())+'</body></html>')
        page.add_script_tag(content=tailwind);page.add_script_tag(content=js)
        page.evaluate("""()=>{window.GameState={started:true,paused:false,touchUIEnabled:true,health:100,cash:500000,clock:10,nitro:70};window.GameIcons={svg:()=>'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>'};for(const node of document.querySelectorAll('[data-icon]'))node.innerHTML=GameIcons.svg();document.querySelector('#hud-root').classList.remove('hidden');window.app={manualPause:false,citizens:{list:[{name:'Pak Rahmat',pos:{x:2,y:0,z:0},rig:{root:{visible:true}}}]},hero:{pos:{x:0,y:0,z:0}},life:{},missions:{stars:0},progress:{save(){}},input:{resetMovement(){}},sound:{stopVehicleEngine(){},syncRadio(){}},multiplayer:{room:{ready:false}}};for(const e of NgabragPhone.entries){if(!document.getElementById(e.target)){const b=document.createElement('button');b.id=e.target;document.querySelector('#hud-features-panel').append(b)}}}""")
        page.add_script_tag(content=tidy)
        page.evaluate('window.phone=new NgabragPhone.Phone(app,GameState,GameIcons,()=>{})')
        page.add_script_tag(content=(root/'src/ui/edge-popups.js').read_text());page.add_script_tag(content=(root/'src/world/smart-society.js').read_text())
        page.wait_for_timeout(400)
        page.evaluate("""()=>{window.society=new NgabragSmartSociety.Society(app,GameState,()=>{});society.openConversation(app.citizens.list[0]);document.querySelector('#toast-text').textContent='Kendaraan rusak. Perbaiki di bengkel.';document.querySelector('#toast-banner').classList.remove('hidden');NgabragEdgePopups.layout()}""")
        for compact in [False,True]:
            page.evaluate('(v)=>{document.body.classList.toggle("hud-min",v);NgabragEdgePopups.layout()}',compact)
            page.wait_for_timeout(100)
            r=page.evaluate("""()=>{const r=id=>{let e=document.querySelector(id),b=e.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,w:b.width,h:b.height,vis:getComputedStyle(e).visibility}};return {popup:r('#society-dialog'),toast:r('#toast-banner'),stick:r('#joystick-zone'),dock:r('.gamepad-dock'),quick:r('#hud-quick-actions')}}""")
            print(w,h,compact,r)
            assert r['popup']['vis']=='visible',r
            for k in ['popup','toast']:
                q=r[k]
                if q['vis']!='visible':continue
                assert q['x']>=0 and q['right']<=w and q['bottom']<=h and (q['right']<w/2 or q['x']>w/2),r
                for control in ['quick','stick','dock']:
                    t=r[control];assert q['right']<=t['x'] or t['right']<=q['x'] or q['bottom']<=t['y'] or t['bottom']<=q['y'],(k,control,r)
            assert not page.evaluate('GameState.paused')
            page.locator('#society-choice').select_option('area');assert 'SPBU' in page.locator('#society-line').inner_text()
        page.evaluate('app.hero.pos.x=20;society.updateConversation()');assert not page.locator('#society-dialog').is_visible()
        assert not errors,errors
        page.close()
    browser.close()
