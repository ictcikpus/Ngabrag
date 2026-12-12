/* Full-screen, responsive overview of the actual game world. No Firebase writes. */
(function(root){
  'use strict';
  const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
  function projection(w,h,area){const scale=Math.max(.01,Math.min(w-32,h-32)/(2*area.r));return {scale,x:p=>w/2+(p.x-area.x)*scale,y:p=>h/2+(p.z-area.z)*scale};}
  function areas(app){const w=app.world;const list=[{id:'city',name:'Bekasi–Karawang',x:0,z:0,r:w.worldLimit}];if(w.arena)list.push({id:'forest',name:'Hutan Terlarang',...w.arena});if(w.educationArena)list.push({id:'school',name:'Arena Sekolah',...w.educationArena});return list;}
  function markers(app,area){const out=[];const add=(p,label,color,kind='poi')=>{if(finite(p)&&Math.abs(p.x-area.x)<=area.r&&Math.abs(p.z-area.z)<=area.r)out.push({x:p.x,z:p.z,label,color,kind});};const w=app.world;
    if(area.id==='city'){
      add(w.school,'Sekolah','#86efac');add(w.prayerSpot,'Musala','#86efac');add(root.NgabragBusiness?.HOME,'Rumah Hero','#6ee7b7');
      add({x:app.forest?.EX,z:app.forest?.EZ},'Gerbang Hutan','#c4b5fd');
      for(const b of w.buildings||[])add(b,b.title||b.id,'#cbd5e1');
      for(const b of w.destructionTargets||[])if(b.id&&!out.some(o=>o.label===b.id)&&!String(b.id).startsWith('stall'))add(b,b.title||b.id,'#cbd5e1');
      const m=app.missions?.active;add(m?.cur||(finite(m?.target)?m.target:null),'Tujuan misi','#fbbf24','mission');
      if(app.crisis?.available)add(app.crisis.event?.a,'Insiden darurat','#fb923c','mission');
      if(app.multiplayer?.alliance?.marker)add(app.multiplayer.alliance.marker.position,'Tugas Alliance','#34d399','mission');
      add(app.power?._guideDestination?.(),'Petunjuk jurus','#c084fc','mission');
    }else if(area.id==='forest'){
      add({x:app.forest?.exitX,z:app.forest?.exitZ},'Pintu keluar','#34d399','mission');add(app.forest?.boss?.pos,'Grakhor','#f87171','mission');
    }
    for(const {data} of app.multiplayer?.peers?.values?.()||[]){if(data.area===area.id)add(data,data.name||'Pemain','#22d3ee','peer');}
    return out.filter(p=>p.label);
  }
  function draw(canvas,app,area){const ctx=canvas.getContext('2d');if(!ctx)return;const w=canvas.width,h=canvas.height,p=projection(w,h,area),s=p.scale;
    const rect=(x,z,ww,hh,color)=>{ctx.fillStyle=color;ctx.fillRect(p.x({x})-ww*s/2,p.y({z})-hh*s/2,ww*s,hh*s);};
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#08121e';ctx.fillRect(0,0,w,h);
    if(area.id==='city'){
      rect(0,0,area.r*2,area.r*2,'#233b36');
      for(const d of app.world.districts||[]){ctx.globalAlpha=.23;rect(d.x,d.z,d.w,d.d,d.accent);ctx.globalAlpha=1;}
      for(const r of app.world.roadCoords||[]){rect(r,0,14,area.r*2,'#516071');rect(0,r,area.r*2,14,'#516071');}
      for(const b of [...(app.world.buildings||[]),...(app.world.destructionTargets||[])])if(finite(b)&&b.w>0&&b.d>0)rect(b.x,b.z,b.w,b.d,b.collapsed?'#9b5549':'#8293a1');
      for(const home of app.life?.homes||[])rect(home.x,home.z-3.55,6.7,5.4,'#a7a095');
      for(const r of app.world.brokenRoads||[])rect(r.x,r.z,7,7,'#ef4444');
      for(const d of app.world.districts||[]){ctx.fillStyle='#dbeafe';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(d.name,p.x(d),p.y(d));}
    }else{ctx.beginPath();ctx.arc(w/2,h/2,area.r*s,0,Math.PI*2);ctx.fillStyle=area.id==='forest'?'#263b2d':'#233b52';ctx.fill();ctx.strokeStyle='#64748b';ctx.stroke();}
    const labels=[];
    const label=(text,x,y,color)=>{ctx.font='600 11px sans-serif';ctx.textAlign='center';const t=String(text).slice(0,27),tw=ctx.measureText(t).width+8;const left=Math.max(2,Math.min(w-tw-2,x-tw/2));let top=Math.max(2,Math.min(h-16,y-19));for(let i=0;i<4;i++){if(!labels.some(b=>left<b.x+b.w&&left+tw>b.x&&top<b.y+14&&top+14>b.y))break;top+=16;}if(top>h-15||labels.some(b=>left<b.x+b.w&&left+tw>b.x&&top<b.y+14&&top+14>b.y))return;labels.push({x:left,y:top,w:tw});ctx.fillStyle='#071321df';ctx.fillRect(left,top,tw,14);ctx.fillStyle=color;ctx.fillText(t,left+tw/2,top+10.5);};
    const dot=(a,r)=>{const x=p.x(a),y=p.y(a);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=a.color;ctx.fill();ctx.strokeStyle='#08121e';ctx.lineWidth=1.5;ctx.stroke();return [x,y];};
    const v=app.hero?.pos;const active=app.currentMapFocus?.()||v;
    const ms=markers(app,area);for(const m of ms.sort((a,b)=>Number(b.kind!=='poi')-Number(a.kind!=='poi'))){const [x,y]=dot(m,m.kind==='poi'?3:5);label(m.label,x,y,m.color);}
    if(finite(active)&&Math.abs(active.x-area.x)<=area.r&&Math.abs(active.z-area.z)<=area.r){const x=p.x(active),y=p.y(active);ctx.save();ctx.translate(x,y);ctx.rotate(-(app.hero?.yaw||0)+Math.PI);ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,6);ctx.lineTo(0,3);ctx.lineTo(-6,6);ctx.closePath();ctx.fillStyle='#fde047';ctx.fill();ctx.strokeStyle='#020617';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();label('Hero',x,y,'#fde047');}
    ctx.textAlign='left';ctx.font='bold 12px sans-serif';ctx.fillStyle='#e2e8f0';ctx.fillText('N ↑',10,18);
  }
  class FullMap{
    constructor(app,state){this.app=app;this.state=state;this.dialog=document.getElementById('full-map-dialog');this.canvas=document.getElementById('full-map-canvas');this.trigger=document.getElementById('btn-full-map');this.select=document.getElementById('full-map-area');this.closeBtn=document.getElementById('btn-full-map-close');this.trigger.addEventListener('click',()=>this.open());this.closeBtn.addEventListener('click',()=>this.dialog.close());this.select.addEventListener('change',()=>this.render());this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.dialog.close();});this.dialog.addEventListener('close',()=>{if(this.dialog.open)return;this.app.manualPause=false;this.app.input.resetMovement();this.app.lastTime=performance.now();if(this.state.inVehicle&&!this.state.activeVehicle?.noEngine)this.app.sound.syncRadio(true);this.trigger.setAttribute('aria-expanded','false');this.trigger.focus();});window.addEventListener('resize',()=>{if(this.dialog.open)this.render();});window.addEventListener('keydown',e=>{if(e.repeat||e.code!=='KeyL'||e.target?.closest?.('input,textarea,select,[contenteditable]'))return;if(this.dialog.open){e.preventDefault();this.dialog.close();}else if(this.open())e.preventDefault();});}
    open(){const a=this.app;if(this.dialog.open||!this.state.started||this.state.paused||a.manualPause||a.recovery?.active||a.forest?.chapterScene||a.learningArena?.active||document.querySelector('dialog[open]'))return false;this.select.replaceChildren(...areas(a).map(o=>{const el=document.createElement('option');el.value=o.id;el.textContent=o.name;return el;}));this.select.value=a.forest?.active?'forest':'city';a.manualPause=true;a.input.resetMovement();a.sound.stopVehicleEngine();a.sound.syncRadio(false);this.dialog.showModal();this.trigger.setAttribute('aria-expanded','true');this.render();this.closeBtn.focus();return true;}
    render(){if(!this.dialog.open)return;const a=areas(this.app).find(o=>o.id===this.select.value)||areas(this.app)[0];const box=this.canvas.getBoundingClientRect();const w=Math.max(1,Math.round(box.width)),h=Math.max(1,Math.round(box.height));if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;draw(this.canvas,this.app,a);}
    update(now){if(!this.dialog.open||now<(this.next||0))return;this.next=now+250;this.render();}
  }
  root.NgabragFullMap=Object.freeze({projection,areas,markers,draw,FullMap});
})(window);
