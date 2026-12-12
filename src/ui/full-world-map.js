/* Smart map: CSS-pixel label layout, deterministic city geometry, no network writes. */
(function(root){
  'use strict';
  const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const K={district:['#a7d3ac','■'],poi:['#cbd5e1','●'],health:['#fda4af','+'],school:['#93c5fd','S'],home:['#6ee7b7','H'],food:['#fdba74','F'],service:['#c4b5fd','W'],sport:['#f9a8d4','A'],nature:['#86efac','N'],transport:['#fcd34d','T'],mission:['#fbbf24','!'],peer:['#22d3ee','P'],hero:['#fde047','▲']};
  function projection(w,h,area,view={}){const scale=Math.max(.01,Math.min(Math.max(1,w-24),Math.max(1,h-24))/(2*area.r))*clamp(view.zoom||1,1,4);const cx=Number.isFinite(view.x)?view.x:area.x,cz=Number.isFinite(view.z)?view.z:area.z;return {scale,x:p=>w/2+(p.x-cx)*scale,y:p=>h/2+(p.z-cz)*scale,unproject:(x,y)=>({x:cx+(x-w/2)/scale,z:cz+(y-h/2)/scale})};}
  function areas(app){const w=app.world;const list=[{id:'city',name:'Bekasi–Karawang',x:0,z:0,r:w.worldLimit}];if(w.arena)list.push({id:'forest',name:'Hutan Terlarang',...w.arena});if(w.educationArena)list.push({id:'school',name:'Arena Sekolah',...w.educationArena});return list;}
  const names={ 'WARTEG BAHARI BEKASI':['Warteg Bahari','food'], 'MINIMARKET CIKARANG 24J':['Minimarket','food'], 'SHOWROOM & BENGKEL CIKARANG':['Bengkel Cikarang','service'], 'RS BEKASI SEHAT':['RS Bekasi','health'], 'SUMMARECON MALL BEKASI':['Mall Bekasi','food'], 'KAWASAN INDUSTRI JABABEKA':['Industri Jababeka','service'], 'RESINDA PARK KARAWANG':['Resinda Park','poi'], 'GERBANG TOL KARAWANG BARAT':['Tol Karawang','transport'], 'SASANA TINJU CIKARANG':['Sasana tinju','sport'], 'RUMAH HERO KAMPUNG BARAT':['Rumah Hero','home'] };
  function markers(app,area){const out=[],w=app.world;const add=(p,label,kind='poi',priority=40,desc='',id=label)=>{if(!finite(p)||!label||Math.abs(p.x-area.x)>area.r||Math.abs(p.z-area.z)>area.r||out.some(o=>o.id===id))return;out.push({id,x:p.x,z:p.z,label,desc,kind,priority,color:K[kind][0]});};
    if(area.id==='city'){
      add(w.school,'Sekolah','school',83,'Gerbang menuju arena edukasi');add(w.prayerSpot,'Musala','poi',60,'Ibadah dan doa');add(root.NgabragBusiness?.HOME,'Rumah Hero','home',85,'Rumah dan garasi pribadi');
      add({x:app.forest?.EX,z:app.forest?.EZ},'Gerbang Hutan','nature',80,'Akses Hutan Terlarang');add({x:0,z:0},'Alun-alun','sport',82,'Lapangan pusat kota');
      for(const d of w.districts||[])add(d,d.name,d.mapKind||'district',d.mapPriority||65,d.description||'Kawasan kota');
      for(const b of [...(w.buildings||[]),...(w.destructionTargets||[])]){const title=b.title||b.id;if(!title||/^(warung:|stall)/i.test(title))continue;const [label,kind]=names[title]||[title,'poi'];if(out.some(o=>o.label===label))continue;add(b,label,kind,kind==='health'?90:kind==='service'||kind==='transport'?72:55,title+(b.collapsed?' · rusak':''));}
      for(const [i,b] of (app.life?.stalls||[]).entries()){const s=b.pos||b;add(s,b.title||b.vendor||'Warung','food',15,'Warung kecil',`stall-${i}`);}
      const m=app.missions?.active;add(m?.cur||(finite(m?.target)?m.target:null),'Tujuan misi','mission',110,m?.title||'Misi aktif');
      if(app.crisis?.available)add(app.crisis.event?.a,'Insiden darurat','mission',108,'Kejadian darurat lokal');
      if(app.multiplayer?.alliance?.marker)add(app.multiplayer.alliance.marker.position,'Tugas Alliance','mission',112,'Misi kooperatif');
      add(app.power?._guideDestination?.(),'Petunjuk jurus','mission',105);
    }else if(area.id==='forest'){
      add({x:app.forest?.exitX,z:app.forest?.exitZ},'Pintu keluar','mission',100);add(app.forest?.boss?.pos,'Grakhor','mission',105);
    }
    if(area.id!=='school')for(const [id,peer] of app.multiplayer?.peers?.entries?.()||[]){const data=peer.data;if(data?.area===area.id)add(data,data.name||'Pemain','peer',100,'Pemain online',`peer-${id}`);}
    return out;
  }
  function filtered(ms,filter){return ms.filter(m=>filter==='all'||!filter||filter==='mission'&&m.kind==='mission'||filter==='peer'&&m.kind==='peer'||filter==='places'&&!['mission','peer'].includes(m.kind));}
  function overlap(a,b,pad=3){return a.x<b.x+b.w+pad&&a.x+a.w+pad>b.x&&a.y<b.y+b.h+pad&&a.y+a.h+pad>b.y;}
  function layoutLabels(points,w,h,measure,zoom=1,selected=''){
    const visible=points.filter(m=>m.sx>=7&&m.sx<=w-7&&m.sy>=7&&m.sy<=h-7), boxes=visible.map(m=>({x:m.sx-7,y:m.sy-7,w:14,h:14})),out=[];
    const order=visible.slice().sort((a,b)=>(b.id===selected?1000:b.priority)-(a.id===selected?1000:a.priority)||String(a.id).localeCompare(String(b.id)));
    for(const m of order){if(m.id!==selected&&m.priority<(zoom>=2?15:zoom>=1.4?50:65))continue;
      const size=m.priority>=100||m.id===selected?13:12;let t=m.label;const max=Math.min(150,Math.max(32,w*.45));while(t.length>3&&measure(t,size)>max)t=t.slice(0,-1);if(t!==m.label)t=t.trim()+'…';const bw=Math.ceil(measure(t,size))+12,bh=size+9;
      const x=m.sx,y=m.sy;const candidates=[[x-bw/2,y-bh-10],[x+10,y-bh/2],[x-bw-10,y-bh/2],[x-bw/2,y+10],[x+10,y-bh-10],[x-bw-10,y+10],[x-bw/2,y-bh-25],[x-bw/2,y+25]];
      for(const [lx,ly] of candidates){const b={x:Math.round(lx),y:Math.round(ly),w:bw,h:bh};if(b.x<4||b.y<4||b.x+b.w>w-4||b.y+b.h>h-4||boxes.some(q=>overlap(b,q)))continue;boxes.push(b);out.push({...b,text:t,point:m,size});break;}
    }return out;
  }
  function draw(canvas,app,area,view={}){const ctx=canvas.getContext('2d');if(!ctx)return {points:[],labels:[]};const dpr=view.dpr||1,w=canvas.width/dpr,h=canvas.height/dpr,p=projection(w,h,area,view),s=p.scale;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle='#0b1721';ctx.fillRect(0,0,w,h);
    const rect=(x,z,ww,hh,color)=>{ctx.fillStyle=color;ctx.fillRect(p.x({x})-ww*s/2,p.y({z})-hh*s/2,ww*s,hh*s);};
    if(area.id==='city'){
      rect(0,0,area.r*2,area.r*2,'#263e36');
      // District boundaries and roads follow the same coordinates as the playable scene.
      for(const d of app.world.districts||[]){ctx.globalAlpha=.22;rect(d.x,d.z,d.w,d.d,d.accent||'#9fb3a8');ctx.globalAlpha=1;ctx.strokeStyle='#8ca79b55';ctx.lineWidth=1;ctx.strokeRect(p.x(d)-d.w*s/2,p.y(d)-d.d*s/2,d.w*s,d.d*s);}
      for(const r of app.world.roadCoords||[]){rect(r,0,14,area.r*2,'#536371');rect(0,r,area.r*2,14,'#536371');}
      rect(0,0,44,44,'#596966');rect(0,0,32,22,'#36774a');
      if(finite(app.world.school?.building))rect(app.world.school.building.x,app.world.school.building.z,32,18,'#91b6bb');
      for(const a of app.world.expansionAccess||[])rect(a.x,a.z,a.w,a.d,'#66777e');
      for(const b of [...(app.world.buildings||[]),...(app.world.destructionTargets||[]),...(app.world.expansionFootprints||[])])if(finite(b)&&b.w>0&&b.d>0)rect(b.x,b.z,b.w,b.d,b.collapsed?'#9b5549':'#9aa9ac');
      for(const home of app.life?.homes||[])rect(home.x,home.z-3.55,6.7,5.4,'#a7a095');
      for(const r of app.world.brokenRoads||[])rect(r.x,r.z,7,7,'#ef4444');
    }else{ctx.beginPath();ctx.arc(p.x(area),p.y(area),area.r*s,0,Math.PI*2);ctx.fillStyle=area.id==='forest'?'#263b2d':'#233b52';ctx.fill();ctx.strokeStyle='#64748b';ctx.stroke();}
    const v=app.currentMapFocus?.()||app.hero?.pos,ms=filtered(markers(app,area),view.filter);
    if(finite(v)&&Math.abs(v.x-area.x)<=area.r&&Math.abs(v.z-area.z)<=area.r)ms.push({id:'hero',x:v.x,z:v.z,label:'Hero',kind:'hero',priority:120,color:K.hero[0],desc:'Posisi Anda'});
    ctx.fillStyle='#cbd5e1';ctx.font='bold 11px sans-serif';ctx.textAlign='center';ctx.fillText('N ↑',18,16);
    const points=ms.map(m=>({...m,sx:p.x(m),sy:p.y(m)})).filter(m=>m.sx>=7&&m.sx<=w-7&&m.sy>=7&&m.sy<=h-7);
    // Group minor icons at overview scale; the location selector still lists all locations.
    const shown=[];for(const m of points.slice().sort((a,b)=>(b.id===view.selected?1000:b.priority)-(a.id===view.selected?1000:a.priority))){if(m.kind!=='hero'&&m.kind!=='mission'&&m.kind!=='peer'&&m.id!==view.selected&&shown.some(o=>Math.hypot(o.sx-m.sx,o.sy-m.sy)<13))continue;shown.push(m);}
    for(const m of shown.slice().reverse()){
      const x=m.sx,y=m.sy;ctx.save();ctx.translate(x,y);if(m.kind==='hero'){ctx.rotate(-(app.hero?.yaw||0)+Math.PI);ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,6);ctx.lineTo(0,3);ctx.lineTo(-6,6);ctx.closePath();ctx.fillStyle=m.color;ctx.fill();ctx.strokeStyle='#07111b';ctx.lineWidth=1.4;ctx.stroke();}else{ctx.beginPath();ctx.arc(0,0,m.id===view.selected?8:6,0,Math.PI*2);ctx.fillStyle='#101e2a';ctx.fill();ctx.strokeStyle=m.color;ctx.lineWidth=m.id===view.selected?2.5:1.4;ctx.stroke();ctx.font='bold 8px sans-serif';ctx.textAlign='center';ctx.fillStyle=m.color;ctx.fillText(K[m.kind][1],0,3);}ctx.restore();}
    const labels=layoutLabels(shown,w,h,(t,size)=>{ctx.font=`600 ${size}px sans-serif`;return ctx.measureText(t).width;},view.zoom,view.selected);
    for(const b of labels){const m=b.point;ctx.strokeStyle=m.color;ctx.globalAlpha=.65;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(m.sx,m.sy);ctx.lineTo(clamp(m.sx,b.x,b.x+b.w),clamp(m.sy,b.y,b.y+b.h));ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle='#0b1721f2';ctx.fillRect(b.x,b.y,b.w,b.h);ctx.font=`600 ${b.size}px sans-serif`;ctx.textAlign='center';ctx.fillStyle=m.color;ctx.fillText(b.text,b.x+b.w/2,b.y+b.size+3);}
    return {points:shown,labels,projection:p,w,h};
  }
  class FullMap{
    constructor(app,state){this.app=app;this.state=state;this.dialog=document.getElementById('full-map-dialog');this.canvas=document.getElementById('full-map-canvas');this.trigger=document.getElementById('btn-full-map');this.select=document.getElementById('full-map-area');this.closeBtn=document.getElementById('btn-full-map-close');this.filter=document.getElementById('full-map-filter');this.location=document.getElementById('full-map-location');this.detail=document.getElementById('full-map-detail');this.zoomText=document.getElementById('full-map-zoom');this.view={zoom:1,filter:'all',selected:''};
      this.trigger.addEventListener('click',()=>this.open());this.closeBtn.addEventListener('click',()=>this.dialog.close());this.select.addEventListener('change',()=>{this.reset();this.refreshList();this.render();});this.filter?.addEventListener('change',()=>{this.view.filter=this.filter.value;this.view.selected='';this.refreshList();this.render();});this.location?.addEventListener('change',()=>{const m=markers(this.app,this.area()).find(m=>m.id===this.location.value);if(m){this.view.selected=m.id;this.view.zoom=Math.max(2,this.view.zoom);this.view.x=m.x;this.view.z=m.z;this.bound();}else this.view.selected='';this.render();});
      document.getElementById('full-map-plus')?.addEventListener('click',()=>this.zoom(1.4));document.getElementById('full-map-minus')?.addEventListener('click',()=>this.zoom(1/1.4));document.getElementById('full-map-reset')?.addEventListener('click',()=>{this.reset();this.render();});
      this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY<0?1.2:1/1.2);},{passive:false});
      this.canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};this.canvas.setPointerCapture?.(e.pointerId);});this.canvas.addEventListener('pointermove',e=>{if(!this.drag||this.drag.id!==e.pointerId||!this.last)return;const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;if(Math.abs(dx)+Math.abs(dy)>2)this.drag.moved=true;this.drag.x=e.clientX;this.drag.y=e.clientY;this.view.x-=dx/this.last.projection.scale;this.view.z-=dy/this.last.projection.scale;this.bound();this.render();});
      this.canvas.addEventListener('pointerup',e=>{if(this.drag?.id!==e.pointerId)return;const moved=this.drag.moved;this.drag=null;if(!moved)this.pick(e);});this.canvas.addEventListener('pointercancel',()=>{this.drag=null;});
      this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.dialog.close();});this.dialog.addEventListener('close',()=>{if(this.dialog.open)return;this.drag=null;this.app.manualPause=false;this.app.input.resetMovement();this.app.lastTime=performance.now();if(this.state.inVehicle&&!this.state.activeVehicle?.noEngine)this.app.sound.syncRadio(true);this.trigger.setAttribute('aria-expanded','false');this.trigger.focus();});window.addEventListener('resize',()=>{if(this.dialog.open)this.render();});window.addEventListener('keydown',e=>{if(e.repeat||e.code!=='KeyL'||e.target?.closest?.('input,textarea,select,[contenteditable]'))return;if(this.dialog.open){e.preventDefault();this.dialog.close();}else if(this.open())e.preventDefault();});}
    area(){return areas(this.app).find(o=>o.id===this.select.value)||areas(this.app)[0];}
    reset(){const a=this.area();Object.assign(this.view,{zoom:1,x:a.x,z:a.z,selected:''});if(this.location)this.location.value='';}
    bound(){const a=this.area(),z=this.view.zoom;if(z<=1){this.view.x=a.x;this.view.z=a.z;return;}const r=a.r*(1-1/z);this.view.x=clamp(this.view.x,a.x-r,a.x+r);this.view.z=clamp(this.view.z,a.z-r,a.z+r);}
    zoom(f){this.view.zoom=clamp(this.view.zoom*f,1,4);this.bound();this.render();}
    refreshList(){if(!this.location)return;const ms=filtered(markers(this.app,this.area()),this.view.filter).sort((a,b)=>a.label.localeCompare(b.label,'id'));const key=ms.map(m=>m.id+':'+m.label).join('|');if(key===this.listKey)return;this.listKey=key;this.location.replaceChildren(...[{id:'',label:'Pilih lokasi…'},...ms].map(m=>{const el=document.createElement('option');el.value=m.id;el.textContent=m.label;return el;}));this.location.value=this.view.selected;}
    pick(e){if(!this.last)return;const box=this.canvas.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;const b=this.last.labels.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);const m=b?.point||this.last.points.slice().sort((a,b)=>Math.hypot(x-a.sx,y-a.sy)-Math.hypot(x-b.sx,y-b.sy)).find(m=>Math.hypot(x-m.sx,y-m.sy)<=13);this.view.selected=m?.id||'';if(this.location)this.location.value=this.view.selected;this.render();}
    open(){const a=this.app;if(this.dialog.open||!this.state.started||this.state.paused||a.manualPause||a.recovery?.active||a.forest?.chapterScene||a.learningArena?.active||document.querySelector('dialog[open]'))return false;this.select.replaceChildren(...areas(a).map(o=>{const el=document.createElement('option');el.value=o.id;el.textContent=o.name;return el;}));this.select.value=a.forest?.active?'forest':'city';this.reset();this.view.filter='all';if(this.filter)this.filter.value='all';this.refreshList();a.manualPause=true;a.input.resetMovement();a.sound.stopVehicleEngine();a.sound.syncRadio(false);this.dialog.showModal();this.trigger.setAttribute('aria-expanded','true');this.render();this.closeBtn.focus();return true;}
    render(){if(!this.dialog.open)return;const a=this.area(),box=this.canvas.getBoundingClientRect(),dpr=Math.min(2,Math.max(1,window.devicePixelRatio||1));const w=Math.max(1,Math.round(box.width*dpr)),h=Math.max(1,Math.round(box.height*dpr));if(this.canvas.width!==w)this.canvas.width=w;if(this.canvas.height!==h)this.canvas.height=h;this.last=draw(this.canvas,this.app,a,{...this.view,dpr});if(this.zoomText)this.zoomText.textContent=`${Math.round(this.view.zoom*100)}%`;const m=this.last.points.find(m=>m.id===this.view.selected)||markers(this.app,a).find(m=>m.id===this.view.selected);if(this.detail)this.detail.textContent=m?`${m.label} · ${m.desc||'Lokasi di peta'} · ${Math.round(m.x)}, ${Math.round(m.z)}`:'Ketuk ikon atau pilih lokasi. Geser peta saat diperbesar.';}
    update(now){if(!this.dialog.open||now<(this.next||0))return;this.next=now+250;this.refreshList();this.render();}
  }
  root.NgabragFullMap=Object.freeze({projection,areas,markers,filtered,overlap,layoutLabels,draw,FullMap});
})(window);
