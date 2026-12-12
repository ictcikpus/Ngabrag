/* Fictional arcade equipment. Local combat only; no new multiplayer protocol. */
(function(root){
  'use strict';
  const items = Object.freeze([
    {id:'ars_pulse',name:'Pistol Energi Pulse',kind:'weapon',price:180000,icon:'blaster',damage:32,reach:15,cooldown:.38,color:0x38bdf8,label:'TEMBAK',desc:'Senjata energi fiktif. Memakai 1 sel energi per serangan. Solo.'},
    {id:'ars_plasma',name:'Senapan Plasma',kind:'weapon',price:420000,icon:'blaster',damage:55,reach:24,cooldown:.65,color:0xa78bfa,label:'TEMBAK',desc:'Senjata energi fiktif jarak jauh. Memakai 2 sel energi. Solo.'},
    {id:'ars_blade',name:'Pedang Cahaya',kind:'weapon',price:260000,icon:'bolt',damage:48,reach:3.2,cooldown:.46,color:0x34d399,label:'TEBAS',desc:'Serangan jarak dekat tanpa amunisi atau biaya stamina. Solo.'},
    {id:'ars_bomb',name:'Bom Energi',kind:'stack',price:22000,icon:'bolt',damage:82,reach:9,radius:4.5,cooldown:1.15,color:0xfb923c,label:'LEMPAR',desc:'Bola energi fiktif sekali pakai. Efek area pada NPC dan kendaraan dalam mode Solo.'},
    {id:'ars_cell',name:'Sel Energi (20 unit)',kind:'stack',price:18000,quantity:20,icon:'bolt',desc:'Amunisi bersama Pistol Pulse dan Senapan Plasma.'},
    {id:'ars_repair',name:'Kit Perbaikan Portabel',kind:'utility',price:35000,icon:'wrench',desc:'Pulihkan 30% kondisi kendaraan mesin terdekat yang belum hancur. Solo.'},
    {id:'ars_heal',name:'Kapsul Pemulihan Hero',kind:'utility',price:28000,icon:'heart',desc:'Pulihkan 35 HP. Dapat dipakai dalam kedua mode.'}
  ].map(it=>Object.freeze({...it,category:'arsenal'})));
  const byId = id => items.find(it=>it.id===id);
  const maxStack=200;
  const count = (s,id)=>s?.arsenal?.stock?.[id]||0;
  const restore = (raw,owned) => {
    const stock={};
    for(const it of items) if(it.kind!=='weapon') {
      const n=raw?.stock?.[it.id];
      stock[it.id]=Number.isFinite(n)?Math.max(0,Math.min(maxStack,Math.floor(n))):0;
    }
    const item=byId(raw?.selected);
    const selected=item?.label && (item.kind==='weapon'?owned?.has(item.id):stock[item.id]>0)?item.id:null;
    return {stock,selected};
  };
  function selected(s){return byId(s?.arsenal?.selected)||null;}
  function buy(s,id,save){
    const it=byId(id); if(!it) return 'Item tidak tersedia.';
    if(it.kind==='weapon'&&s.ownedItems.has(id))return 'Senjata sudah dimiliki.';
    const qty=it.quantity||1;
    if(it.kind!=='weapon'&&count(s,id)+qty>maxStack)return 'Ransel item ini penuh.';
    if(!Number.isFinite(s.cash)||s.cash<it.price)return 'Saldo tidak cukup.';
    const old=s.cash;const prev=count(s,id);s.cash-=it.price;
    if(it.kind==='weapon')s.ownedItems.add(id);else s.arsenal.stock[id]=prev+qty;
    if(save?.()===false){s.cash=old;if(it.kind==='weapon')s.ownedItems.delete(id);else s.arsenal.stock[id]=prev;return 'Penyimpanan gagal. Pembelian dibatalkan.';}
    return null;
  }
  function equip(s,id,save){
    const it=byId(id);if(id!==null&&(!it?.label||(it.kind==='weapon'?!s.ownedItems.has(id):!count(s,id))))return false;
    const old=s.arsenal.selected;s.arsenal.selected=id;
    if(save?.()===false){s.arsenal.selected=old;return false;}return true;
  }
  function spend(s,id,n,save){
    const old=count(s,id);if(old<n)return false;
    s.arsenal.stock[id]=old-n;
    if(save?.()===false){s.arsenal.stock[id]=old;return false;}return true;
  }
  class Arsenal {
    constructor(app,THREE,state,toast){this.app=app;this.T=THREE;this.state=state;this.toast=toast;this.cooldown=0;this.fx=[];this.visual=null;this.lastVisual='';this.noticeCooldown=0;this.swing=null;state.arsenal=restore(state.arsenal,state.ownedItems);}
    save(){return this.app.progress?.save();}
    buy(id){return buy(this.state,id,()=>this.save());}
    equip(id){const ok=equip(this.state,id,()=>this.save());if(ok){this.app.hero.attackBuffer=0;this.app.updateGearBadge?.();this.syncVisual();}return ok;}
    notify(message){if(this.noticeCooldown<=0){this.toast(message,'alert');this.noticeCooldown=.8;}}
    restricted(){const a=this.app,s=this.state;return !s.started||s.paused||a.manualPause||a.recovery?.active||s.health<=0||s.inVehicle||s.vehicleTransition||s.roomTransition||s.currentBuilding||a.learningArena?.active||a.life?.busy||a.sky?.carrying||a.sky?.inArena||a.forest?.active||a.forest?.chapterScene||a.power?.flying||s.robotForm>0;}
    visible(){return !this.app.multiplayer?.room&&!this.restricted();}
    syncVisual(){
      const it=selected(this.state),rig=this.app.hero.rig;
      const key=it?.id||'';
      if(!rig?.rightElbowPivot)return;
      if(this.lastVisual!==key){
        if(this.visual){this.visual.parent?.remove(this.visual);this.visual.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});this.visual=null;}
        this.lastVisual=key;
        if(it){const T=this.T;const group=new T.Group();const core=new T.Mesh(new T.SphereGeometry(it.id==='ars_bomb'?.12:.07,10,8),new T.MeshBasicMaterial({color:it.color}));core.position.set(0,-.28,.13);group.add(core);
          if(it.id!=='ars_bomb'){const size=it.id==='ars_blade'?.63:it.id==='ars_plasma'?.42:.24;const beam=new T.Mesh(new T.CylinderGeometry(.035,.055,size,8),new T.MeshBasicMaterial({color:it.color}));beam.rotation.x=Math.PI/2;beam.position.set(0,-.28,.12+size*.45);group.add(beam);}
          rig.rightElbowPivot.add(group);this.visual=group;}
      }
      const active=Boolean(it&&this.visible());if(this.visual)this.visual.visible=active;
      if(rig.blasterMesh)rig.blasterMesh.visible=Boolean(this.state.equipped.blaster&&!active);
    }
    clearLine(from,to){const d=Math.hypot(to.x-from.x,to.z-from.z);const steps=Math.max(1,Math.ceil(d/.4));for(let i=1;i<steps;i++){const k=i/steps;if(this.app.world.isCircleBlocked(from.x+(to.x-from.x)*k,from.z+(to.z-from.z)*k,.12,from.y+(to.y-from.y)*k))return false;}return true;}
    targetList(){const a=this.app;const list=[];
      for(const c of a.citizens.list)if(c.pos&&!c.atHome&&!c.offShift&&!c.grakhorCaptured&&!c.downTimer&&(c.hp==null||c.hp>0))list.push({type:'npc',obj:c,pos:c.pos.clone().add(new this.T.Vector3(0,1,0))});
      for(const v of a.vehicles.list)if(v.pos&&v.mesh?.visible!==false&&!v.disabled&&v.type!=='horse'&&v.type!=='bicycle')list.push({type:'vehicle',obj:v,pos:v.pos.clone().add(new this.T.Vector3(0,.85,0))});
      const b=a.forest?.boss;if(a.forest?.cityRampage&&b?.pos&&b.state!=='dead'&&b.state!=='descend')list.push({type:'boss',obj:b,pos:b.pos.clone().add(new this.T.Vector3(0,1.5,0))});return list;
    }
    choose(origin,dir,it){let best=null,bestD=it.reach;for(const t of this.targetList()){const delta=t.pos.clone().sub(origin),dist=Math.hypot(delta.x,delta.z);if(dist<.05||dist>bestD||Math.abs(delta.y)>2.2)continue;const dot=(delta.x*dir.x+delta.z*dir.z)/dist;if(dot<(it.id==='ars_blade'?.35:.85)||!this.clearLine(origin,t.pos))continue;best=t;bestD=dist;}return best;}
    hit(t,n,origin){const a=this.app;const dir=t.pos.clone().sub(origin).setY(0);if(dir.lengthSq()<.001)dir.set(0,0,1);else dir.normalize();if(t.type==='npc')a.citizens.onHitCitizen(t.obj,n,dir,false,3);else if(t.type==='vehicle'){a.vehicles.damageVehicle(t.obj,n,{name:'Hero'});a.missions?.addHeat?.(8);}else if(t.type==='boss')a.forest.damageBoss(n,false);a.fx?.impactBurst(t.pos,dir,.85);}
    effect(from,to,it,bomb){const T=this.T;const mesh=new T.Mesh(new T.SphereGeometry(bomb?.18:.09,10,8),new T.MeshBasicMaterial({color:it.color}));mesh.position.copy(from);this.app.scene.add(mesh);this.fx.push({mesh,from:from.clone(),to:to.clone(),t:0,duration:bomb?.44:.13,bomb,it});}
    attack(){const s=this.state,a=this.app,it=selected(s);if(!it)return false;
      if(a.multiplayer?.room){this.notify('Senjata baru khusus Solo. Lepas di Ransel untuk bertarung multiplayer.');return true;}
      if(this.restricted()){this.notify('Perlengkapan hanya dapat dipakai saat Hero berada di darat di kota.');return true;}
      if(this.cooldown>0||a.hero.attackTimer>.14||a.hero.pendingHit||a.hero.rollTimer>0||a.hero.consumeTimer>0)return true;
      const ammo=it.id==='ars_pulse'?1:it.id==='ars_plasma'?2:0;
      if(ammo&&count(s,'ars_cell')<ammo){this.notify('Sel energi habis. Isi ulang di Toko.');return true;}
      if(it.id==='ars_bomb'&&!count(s,it.id)){this.notify('Bom energi habis. Pilih item lain di Ransel.');return true;}
      if((ammo&&!spend(s,'ars_cell',ammo,()=>this.save()))||(it.id==='ars_bomb'&&!spend(s,it.id,1,()=>this.save()))){this.notify('Penyimpanan gagal. Item tidak digunakan.');return true;}
      this.cooldown=it.cooldown;this.swing={id:it.id,left:Math.min(.34,it.cooldown),duration:Math.min(.34,it.cooldown)};const h=a.hero;const T=this.T;const dir=new T.Vector3(Math.sin(h.yaw),0,Math.cos(h.yaw));const from=h.pos.clone().add(new T.Vector3(0,1.15,0));
      const target=this.choose(from,dir,it);let end=target?.pos.clone()||from.clone().addScaledVector(dir,it.reach);
      if(!target){for(let n=.4;n<=it.reach;n+=.4){const p=from.clone().addScaledVector(dir,n);if(a.world.isCircleBlocked(p.x,p.z,.12,p.y)){end=from.clone().addScaledVector(dir,Math.max(.2,n-.4));break;}}}
      if(it.id==='ars_bomb'){this.effect(from,end,it,true);a.sound.playPunchSwing?.(2);}else{if(it.id==='ars_blade'){a.sound.playPunchSwing?.(3);a.fx?.trail?.(end,it.color,.65);}else{this.effect(from,end,it,false);a.sound.playBlasterShot?.();a.fx?.muzzleFlash?.(from);}
        if(target)this.hit(target,it.damage,from);}
      a.updateGearBadge?.();a.updateHUD?.();return true;
    }
    useUtility(id){const s=this.state,a=this.app;if(!count(s,id)||!['ars_heal','ars_repair'].includes(id)||!s.started||s.health<=0||a.recovery?.active||a.learningArena?.active||a.forest?.chapterScene)return 'Tidak bisa digunakan sekarang.';
      if(id==='ars_heal'){if(s.health>=100)return 'HP sudah penuh.';const old=s.health;s.health=Math.min(100,s.health+35);if(!spend(s,id,1,()=>this.save())){s.health=old;return 'Penyimpanan gagal.';}}
      else{if(a.multiplayer?.room||s.currentBuilding||a.forest?.active||a.power?.flying||s.inVehicle||s.vehicleTransition)return 'Kit bengkel hanya untuk kendaraan darat di mode Solo.';
        const v=a.vehicles.list.filter(v=>v.pos&&v.type!=='horse'&&v.type!=='bicycle'&&!v.disabled&&v.integrity<v.maxIntegrity&&Math.hypot(v.pos.x-a.hero.pos.x,v.pos.z-a.hero.pos.z)<=4&&Math.abs(v.pos.y-a.hero.pos.y)<2).sort((x,y)=>x.pos.distanceTo(a.hero.pos)-y.pos.distanceTo(a.hero.pos))[0];if(!v)return 'Dekati kendaraan rusak yang belum hancur.';const old=v.integrity;v.integrity=Math.min(v.maxIntegrity,v.integrity+v.maxIntegrity*.3);if(!spend(s,id,1,()=>this.save())){v.integrity=old;return 'Penyimpanan gagal.';}if(v.integrity/v.maxIntegrity>.35)v.conditionWarned=false;a.vehicles._updateBodyDamage(v);}
      a.sound.playPickup?.();a.updateHUD?.();return null;}
    invalidEffects(){const a=this.app;return Boolean(a.multiplayer?.room||this.state.currentBuilding||a.forest?.active||a.forest?.chapterScene||a.sky?.inArena||a.sky?.carrying||a.learningArena?.active||a.recovery?.active||!this.state.started);}
    cancelInvalidEffects(){if(!this.invalidEffects())return;for(const f of this.fx){this.app.scene.remove(f.mesh);f.mesh.geometry.dispose();f.mesh.material.dispose();}this.fx.length=0;this.swing=null;this.syncVisual();}
    animate(dt){const swing=this.swing;if(!swing)return;swing.left=Math.max(0,swing.left-dt);if(!swing.left||!this.visible()||selected(this.state)?.id!==swing.id){this.swing=null;return;}const r=this.app.hero.rig;if(!r?.rightShoulderPivot||!r?.rightElbowPivot)return;const p=1-swing.left/swing.duration;const curve=Math.sin(p*Math.PI);if(swing.id==='ars_blade'){r.rightShoulderPivot.rotation.set(-1.0*curve,(-.9+1.8*p)*curve,-.35*curve);r.rightElbowPivot.rotation.x=-.25*curve;}else if(swing.id==='ars_bomb'){r.rightShoulderPivot.rotation.x=-2.2*curve;r.rightElbowPivot.rotation.x=-.45*curve;}else{r.rightShoulderPivot.rotation.x=-1.3*curve;r.rightElbowPivot.rotation.x=-.5*curve;}}
    update(dt){this.cooldown=Math.max(0,this.cooldown-dt);this.noticeCooldown=Math.max(0,this.noticeCooldown-dt);this.syncVisual();this.animate(dt);const a=this.app;
      for(let i=this.fx.length-1;i>=0;i--){const f=this.fx[i];f.t+=dt;const cancel=this.invalidEffects();const p=Math.min(1,f.t/f.duration);f.mesh.position.copy(f.from).lerp(f.to,p);if(f.bomb)f.mesh.position.y+=Math.sin(p*Math.PI)*1.4;if(!cancel&&p<1)continue;
        a.scene.remove(f.mesh);f.mesh.geometry.dispose();f.mesh.material.dispose();this.fx.splice(i,1);if(cancel||!f.bomb)continue;
        const center=f.to;const ground=center.clone();ground.y=Math.max(.05,a.world.getGroundHeight?.(center.x,center.z)||.05);a.fx?.landRing?.(ground,1.8);a.fx?.impactBurst?.(center,new this.T.Vector3(0,1,0),2);a.fx?.screenFlash?.('251,146,60',.18,160);a.sound.playDestruction?.(false,center.distanceTo(a.hero.pos));a.camCtrl?.addShake?.(.18,.28);
        for(const t of this.targetList()){const d=t.pos.distanceTo(center);if(d<=f.it.radius&&this.clearLine(center,t.pos))this.hit(t,Math.max(1,Math.round(f.it.damage*(1-.55*d/f.it.radius))),center);}
      }
    }
  }
  root.NgabragArsenal=Object.freeze({items,byId,restore,count,selected,buy,equip,spend,Arsenal});
})(typeof window!=='undefined'?window:globalThis);
