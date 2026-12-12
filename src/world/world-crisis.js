/* World Crisis: bounded, local emergency missions. No shared-world writes. */
(function(root){
  'use strict';
  const TYPES=Object.freeze({
    flood:Object.freeze({title:'Siaga Banjir',reward:32000,first:'Ambil paket bantuan di perimeter genangan',second:'Serahkan bantuan di Pos Aman',desc:'Genangan menghambat jalan. Ambil bantuan di perimeter dan antar ke pos aman.',color:0x38bdf8}),
    fire:Object.freeze({title:'Siaga Kebakaran',reward:38000,first:'Laporkan kondisi dari perimeter aman',second:'Serahkan laporan di Pos Aman',desc:'Asap terlihat di kawasan kota. Laporkan kondisi dari luar perimeter lalu menuju pos aman.',color:0xf97316}),
    traffic:Object.freeze({title:'Pertolongan Lalu Lintas',reward:26000,first:'Periksa titik bantuan di tepi insiden',second:'Antar laporan ke Pos Aman',desc:'Kendaraan mengalami gangguan. Bantu dari titik aman dan laporkan ke pos.',color:0xfacc15})
  });
  const keys=Object.keys(TYPES),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const count=n=>Number.isFinite(n)?clamp(Math.floor(n),0,99999):0;
  function restore(raw){const r={completed:0,failed:0,byType:{flood:0,fire:0,traffic:0}};for(const k of keys)r.byType[k]=count(raw?.byType?.[k]);r.completed=count(raw?.completed);r.failed=count(raw?.failed);return r;}
  function chooseType(weather,previous,rng=Math.random){let choices=weather>=.58?['flood','flood','traffic']:['fire','traffic'];const other=choices.filter(k=>k!==previous);if(other.length)choices=other;return choices[Math.min(choices.length-1,Math.floor(rng()*choices.length))];}
  function settle(record,m,ok){if(m?.type!=='crisis'||m.crisisSettled||!keys.includes(m.crisisKind))return false;m.crisisSettled=true;if(ok){record.completed=count(record.completed+1);record.byType[m.crisisKind]=count(record.byType[m.crisisKind]+1);}else record.failed=count(record.failed+1);return true;}
  function groundReady(g,app,target,r=4){if(!target||!g.started||g.paused||g.inVehicle||g.vehicleTransition||g.roomTransition||g.currentBuilding||app.power?.flying||app.life?.busy||app.recovery?.active||app.learningArena?.active||app.missions?.stars||app.forest?.isBossActive?.()||app.sky?.inArena||app.sky?.carrying||app.multiplayer?.room?.ready)return false;const p=app.hero.pos;return dist(p,target)<=r&&Math.abs(p.y-app.world.getGroundHeight(p.x,p.z))<.85;}
  function findPair(world,spots,hero,rng=Math.random){
    const clear=(p,r)=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<world.worldLimit-12&&Math.abs(p.z)<world.worldLimit-12&&!world.isCircleBlocked(p.x,p.z,r)&&!world.getBuildingAt(p.x,p.z)&&Math.abs(world.getGroundHeight(p.x,p.z))<.65;
    const all=[];for(const spot of spots){for(const [dx,dz] of [[0,0],[8,0],[-8,0],[0,8],[0,-8]]){const p={x:spot.x+dx,z:spot.z+dz,name:spot.name};if(clear(p,4.8))all.push(p);}}
    const candidates=all.filter(p=>dist(p,hero)>=24&&dist(p,hero)<=150);
    const start=Math.floor(rng()*candidates.length);for(let i=0;i<candidates.length;i++){const a=candidates[(start+i)%candidates.length];for(const [dx,dz] of [[28,0],[-28,0],[0,28],[0,-28],[24,24],[-24,24],[24,-24],[-24,-24]]){const b={x:a.x+dx,z:a.z+dz,name:'Pos Aman'};if(!clear(b,2.3))continue;const steps=Math.ceil(dist(a,b)/2);let ok=true;for(let j=1;j<steps;j++){if(world.isCircleBlocked(a.x+(b.x-a.x)*j/steps,a.z+(b.z-a.z)*j/steps,.9)){ok=false;break;}}if(ok)return {a,b};}}
    return null;
  }
  class Crisis {
    constructor(app,g,THREE,toast,rng=Math.random){this.app=app;this.g=g;this.THREE=THREE;this.toast=toast;this.rng=rng;this.record=g.crisis=restore(g.crisis);this.wait=80;this.event=null;this.lastKind=null;this.serial=0;this.visual=null;this.age=0;}
    get available(){return Boolean(this.event&&!this.event.accepted&&!this.app.multiplayer?.room?.ready);}
    blocked(){const a=this.app;return Boolean(a.multiplayer?.room?.ready||a.forest?.isBossActive?.()||a.forest?.chapterScene||a.sky?.inArena||a.sky?.carrying||a.recovery?.active||a.learningArena?.active||a.missions?.stars);}
    spawn(){const pair=findPair(this.app.world,this.app.missions._spots(),this.app.hero.pos,this.rng);if(!pair){this.wait=35;return false;}const kind=chooseType(this.app.weather?.level||0,this.lastKind,this.rng);this.event={...pair,kind,id:++this.serial,left:150,accepted:false};this.lastKind=kind;this.age=0;this.makeVisual();this.toast(`${TYPES[kind].title} di sekitar ${pair.a.name}. Cek menu MISI.`, 'flag');return true;}
    offer(){if(!this.available||this.blocked())return null;const e=this.event,d=TYPES[e.kind];return {type:'crisis',event:'worldCrisis',crisisId:e.id,crisisKind:e.kind,title:d.title,desc:`${d.desc} Lokasi: ${e.a.name}.`,reward:d.reward,time:160+Math.ceil(dist(this.app.hero.pos,e.a)/4),a:e.a,b:e.b};}
    valid(o){return this.available&&!this.blocked()&&o?.crisisId===this.event.id&&o.crisisKind===this.event.kind;}
    begin(m){if(!this.valid(m))return false;this.event.accepted=true;const {a,b}=this.event,len=dist(a,b);m.target={x:a.x+(b.x-a.x)*4.2/len,z:a.z+(b.z-a.z)*4.2/len,r:2.2,label:'Perimeter aman'};this.setPost(false);return true;}
    summary(){const e=this.event;return `${this.record.completed} berhasil · ${this.record.failed} gagal/dibatalkan. ${e?(e.accepted?'Operasi berlangsung':`${TYPES[e.kind].title} · ${Math.ceil(e.left)} dtk untuk menerima`):'Tidak ada insiden aktif.'} Khusus mode solo.`;}
    objective(m){return TYPES[m.crisisKind]?.[m.stage===0?'first':'second']||'Menuju titik bantuan';}
    prompt(){const m=this.app.missions?.active;return m?.type==='crisis'&&m.crisisId===this.event?.id&&groundReady(this.g,this.app,m.target,m.target?.r)&& (m.stage!==0||dist(this.app.hero.pos,this.event.a)>=3.5)?`${this.objective(m)} · ${this.g.touchUIEnabled?'Ketuk':'E'}`:null;}
    interact(){if(!this.prompt())return false;const m=this.app.missions.active;if(m.stage===0){m.stage=1;m.target={...this.event.b,r:4,label:'Pos Aman'};this.setPost(true);this.toast('Tahap pertama selesai. Ikuti penanda hijau ke Pos Aman.', 'flag');this.app.sound.playPickup?.();}else{this.app.missions._complete(' · Operasi bantuan selesai');}return true;}
    endMission(m,ok){if(!settle(this.record,m,ok))return false;if(m.crisisId===this.event?.id)this.clear();if(!ok)this.app.progress?.save();return true;}
    clear(){if(this.visual){this.app.scene.remove(this.visual);this.visual.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}this.visual=null;this.post=null;this.pulse=null;this.smoke=[];this.event=null;this.wait=150+this.rng()*90;}
    update(dt){if(!this.g.started||this.g.paused||this.app.manualPause||!Number.isFinite(dt)||dt<=0)return;const a=this.app;if(this.blocked()){if(this.event&&a.multiplayer?.room?.ready){if(a.missions.active?.type==='crisis')a.missions._fail('Operasi lokal dihentikan saat masuk multiplayer');else this.clear();}return;}
      dt=Math.min(dt,.25);if(!this.event){if(!a.missions.active&&!this.g.currentBuilding&& !this.g.roomTransition){this.wait-=dt;if(this.wait<=0)this.spawn();}return;}
      const e=this.event;this.age+=dt;if(!e.accepted){e.left-=dt;if(e.left<=0){this.clear();return;}}
      if(this.visual){for(const o of this.smoke||[]){const phase=(this.age*.55+o.userData.offset)%1;o.position.y=.7+phase*3.8;o.scale.setScalar(.5+phase*1.6);o.material.opacity=(1-phase)*.37;}if(this.pulse)this.pulse.material.opacity=.45+Math.sin(this.age*4)*.17;}
    }
    speedFactor(pos){const e=this.event;if(!e||this.app.multiplayer?.room?.ready||dist(pos,e.a)>9)return 1;return e.kind==='flood'?.52:e.kind==='traffic'?.68:1;}
    makeVisual(){const T=this.THREE,e=this.event;this.visual=new T.Group();this.smoke=[];this.pulse=null;const base=new T.Group();base.position.set(e.a.x,this.app.world.getGroundHeight(e.a.x,e.a.z)+.04,e.a.z);this.visual.add(base);const mesh=(geo,color,x,y,z,opacity=1)=>{const m=new T.Mesh(geo,new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1,side:T.DoubleSide}));m.position.set(x,y,z);base.add(m);return m;};
      const ring=mesh(new T.RingGeometry(3.6,3.9,32),TYPES[e.kind].color,0,.055,0,.65);ring.rotation.x=-Math.PI/2;this.pulse=ring;
      for(const [x,z] of [[3.3,0],[-3.3,0],[0,3.3],[0,-3.3]]){mesh(new T.ConeGeometry(.23,.55,8),0xff8020,x,.28,z);mesh(new T.BoxGeometry(.46,.08,.46),0xf1f5f9,x,.04,z);}
      if(e.kind==='flood'){const water=mesh(new T.CircleGeometry(3.3,32),0x38a5c9,0,.025,0,.55);water.rotation.x=-Math.PI/2;}
      else if(e.kind==='fire'){for(let i=0;i<5;i++){const o=mesh(new T.SphereGeometry(.58,8,6),0x64748b,(i%2)*.7-.35,1+i*.4,0,.3);o.userData.offset=i/5;this.smoke.push(o);}mesh(new T.BoxGeometry(1.6,.9,1.5),0x9a3412,0,.45,0);}
      else{mesh(new T.BoxGeometry(2.7,.56,1.35),0x475569,0,.48,0);mesh(new T.BoxGeometry(1.35,.45,1.15),0x94a3b8,-.2,.94,0);for(const x of [-.85,.85])for(const z of [-.68,.68]){const w=mesh(new T.CylinderGeometry(.28,.28,.18,10),0x1e293b,x,.28,z);w.rotation.x=Math.PI/2;}}
      this.post=new T.Group();this.post.position.set(e.b.x,this.app.world.getGroundHeight(e.b.x,e.b.z)+.04,e.b.z);const p=new T.Mesh(new T.RingGeometry(1.9,2.2,24),new T.MeshBasicMaterial({color:0x34d399,side:T.DoubleSide,transparent:true,opacity:.8,depthWrite:false}));p.rotation.x=-Math.PI/2;p.position.y=.04;this.post.add(p);const kit=new T.Mesh(new T.BoxGeometry(.8,.42,.6),new T.MeshBasicMaterial({color:0x16a34a}));kit.position.set(1.15,.21,0);this.post.add(kit);this.post.visible=false;this.visual.add(this.post);this.app.scene.add(this.visual);
    }
    setPost(on){if(this.post)this.post.visible=on;}
    drawMinimap(canvas,p){if(!this.available||this.blocked()||!canvas)return;const e=this.event,ctx=canvas.getContext('2d');if(!ctx)return;const x=clamp(canvas.width/2+(e.a.x-p.x)*.58,8,canvas.width-8),y=clamp(canvas.height/2+(e.a.z-p.z)*.58,8,canvas.height-8);ctx.save();ctx.fillStyle='#fb923c';ctx.strokeStyle='#0f172a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y-6);ctx.lineTo(x+6,y);ctx.lineTo(x,y+6);ctx.lineTo(x-6,y);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
  }
  root.NgabragCrisis=Object.freeze({TYPES,restore,chooseType,settle,groundReady,findPair,Crisis});
})(window);
