/* Room-scoped shared public fleet. The existing driver lease is the only
 * writer. NPC traffic not yet taken remains local; never stream every NPC. */
const finite = Number.isFinite;
export const publicVehicleId = id => typeof id === 'string' && /^(f[0-4]|area[034]|t([0-3]c[0-2]|[45]c[0-3]))$/.test(id);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const round = n => Math.round(n * 100) / 100;
const cap = v => v.type === 'motorbike' ? 12 : 45;
const key = v => `vehicle_${v.sharedId}_driver`;
const wrap = n => Math.atan2(Math.sin(n), Math.cos(n));
const fields = ['x','y','z','yaw','condition','fuel'];
export function captureFleetVehicle(v, parked = false) {
  if (!publicVehicleId(v?.sharedId) || ![v.pos?.x,v.pos?.y,v.pos?.z,v.yaw,v.integrity,v.maxIntegrity].every(finite) || v.maxIntegrity<=0) return null;
  return { x:round(clamp(v.pos.x,-220,220)), y:round(clamp(v.pos.y,-10,60)), z:round(clamp(v.pos.z,-220,220)),
    yaw:round(wrap(v.yaw)), condition:v.integrity<=0?0:Math.max(.01,round(clamp(v.integrity/v.maxIntegrity*100,0,100))),
    fuel:round(clamp(finite(v.fuel)?v.fuel:cap(v),0,cap(v))), parked:Boolean(parked) };
}
export function decodeFleetVehicle(r) {
  if (!r || !fields.every(f=>finite(r[f])) || Math.abs(r.x)>220 || Math.abs(r.z)>220 || r.y < -10 || r.y >60 || Math.abs(r.yaw)>3.15 || r.condition<0 || r.condition>100 || r.fuel<0 || r.fuel>45 || typeof r.parked!=='boolean' || !finite(r.seen) || r.seen<0 || typeof r.owner!=='string' || !r.owner || r.owner.length>128 || typeof r.token!=='string' || !/^[0-9a-f]{24}$/.test(r.token)) return null;
  return Object.fromEntries([...fields,'parked','seen','owner','token'].map(f=>[f,r[f]]));
}
const bounded = (p,ms=3500) => {let t; return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(new Error('Fleet timeout')),ms);})]).finally(()=>clearTimeout(t));};
export class FleetSync {
  constructor(mp){this.mp=mp;this.records=new Map();this.baseline=new Map();this.pending=new Map();this.sent=new Map();this.used=new Set();this.followed=new Set();this.next=0;}
  get manager(){return this.mp.app.vehicles;}
  get backend(){return this.mp.backend;}
  status(text){const node=this.mp.fleetStatus;if(node&&node.textContent!==text)node.textContent=text;}
  current(room,version=room?.connectionVersion){return Boolean(room&&this.mp.room===room&&room.connected&&room.connectionVersion===version);}
  owns(v){const r=this.mp.room;return Boolean(r?.ready&&r.connected&&!r.syncing&&this.mp.claims.get(key(v))?.room===r);}
  supports(v){return publicVehicleId(v?.sharedId);}
  path(room,id){return room.roomPath+'/shared/fleet/'+id;}
  async attach(room){
    if(!this.current(room))return;
    const version=room.connectionVersion;
    this.unsubscribe?.();this.unsubscribe=null;
    if(this.room!==room){this.records.clear();this.baseline.clear();this.pending.clear();this.sent.clear();this.used.clear();this.followed.clear();this.room=room;this.next=0;
      for(const v of this.manager.list)if(this.supports(v))this.baseline.set(v,this.manager.captureLocalFleet(v));
    }
    room.fleetEnabled=false;this.status('Kendaraan umum: menyambungkan sinkronisasi…');
    try{
      // Fixed protocol marker verifies the new rules on a fresh room.
      await bounded(this.backend.transaction(this.path(room,'version'), old=>old===1?1:old==null?1:undefined));
      const data=await bounded(this.backend.read(room.roomPath+'/shared/fleet'));
      if(!this.current(room,version))return;
      if(data?.version!==1)throw new Error('Fleet version unavailable');
      room.fleetEnabled=true;
      // For untouched parked public cars, use identical spawn coordinates, not solo progress.
      for(const v of this.manager.list)if(this.supports(v)&&!v.traffic&&!data[v.sharedId]&&!this.owns(v)&&v.fleetOrigin)this.manager.applyLocalFleet(v,v.fleetOrigin);
      this.receive(room,data,true);
      this.unsubscribe=this.backend.watch(room.roomPath+'/shared/fleet',value=>{if(this.current(room,version))this.receive(room,value);},()=>{if(this.current(room,version))this.fail(room);});
      this.status('Kendaraan umum: sinkronisasi aktif.');
    }catch(e){if(this.current(room,version))this.fail(room);}
  }
  fail(room){room.fleetEnabled=false;this.status('Kendaraan umum: sinkronisasi belum tersedia. Periksa koneksi / Rules Fase 13, lalu masuk ulang.');}
  disconnect(){this.unsubscribe?.();this.unsubscribe=null;this.sent.clear();if(this.room)this.status('Kendaraan umum: koneksi terputus.');}
  receive(room,data,initial=false){
    if(!this.current(room)||!room.fleetEnabled||data?.version!==1)return;
    for(const v of this.manager.list){if(!this.supports(v))continue;const r=decodeFleetVehicle(data[v.sharedId]);if(!r)continue;
      const old=this.records.get(v.sharedId);if(old&&r.seen<old.seen)continue;
      if(old&&JSON.stringify(old)===JSON.stringify(r))continue;
      this.records.set(v.sharedId,r);
      if(!this.owns(v))this.manager.applyRoomFleet(v,r,{effect:!initial&&(!old||old.condition>0)&&r.condition===0,position:!this.mp.remoteVehicle(v)||r.parked});
    }
  }
  // After winning a lease, fetch the last committed record before boarding.
  async beforeBoard(v,room){
    if(!this.supports(v)||!room.fleetEnabled)return true;
    try{const r=decodeFleetVehicle(await bounded(this.backend.read(this.path(room,v.sharedId))));
      if(!this.current(room)||!this.owns(v))return false;
      if(r){this.records.set(v.sharedId,r);this.manager.applyRoomFleet(v,r,{position:true,effect:false});}
      this.sent.delete(v.sharedId);this.used.delete(v.sharedId);return !v.disabled;
    }catch{this.status('Kendaraan umum: data belum dapat dibaca. Coba lagi.');return false;}
  }
  update(now){
    const room=this.mp.room,v=this.mp.state.activeVehicle;
    if(room?.fleetEnabled&&!room.fleetLeaving){
      for(const car of this.manager.list){if(!this.supports(car)||this.owns(car))continue;
        const r=this.records.get(car.sharedId);if(!r)continue;
        if(this.mp.remoteVehicle(car))this.followed.add(car.sharedId);
        else if(this.followed.delete(car.sharedId))this.manager.applyRoomFleet(car,r,{position:true,effect:false});
      }
    }
    if(!room?.fleetEnabled||room.fleetLeaving||!this.mp.state.inVehicle||this.mp.state.vehicleRole==='passenger'||!this.supports(v)||!this.owns(v))return;
    this.used.add(v.sharedId);
    if(now<this.next||this.pending.has(v.sharedId))return;
    this.next=now+350;
    const data=captureFleetVehicle(v);if(!data)return;
    const sig=JSON.stringify(data);if(this.sent.get(v.sharedId)===sig)return;
    void this.send(v,room,data,sig).catch(()=>{});
  }
  send(v,room,data,sig){
    const version=room.connectionVersion,id=v.sharedId;
    // No unbounded queue: one outstanding write per car. Driver lease rules
    // also reject a late packet after a new driver takes possession.
    const p=Promise.resolve().then(()=>{
      if(!this.current(room,version)||!room.fleetEnabled)return false;
      return this.backend.write(this.path(room,id),{...data,owner:this.backend.uid,token:room.token,seen:this.backend.timestamp()}).then(()=>{if(this.current(room,version))this.sent.set(id,sig);return true;});
    }).catch(e=>{if(this.current(room,version))this.fail(room);throw e;}).finally(()=>{if(this.pending.get(id)===p)this.pending.delete(id);});
    this.pending.set(id,p);return p;
  }
  finish(v){
    const room=this.mp.room,id=v?.sharedId;
    if(!room?.fleetEnabled||!this.supports(v)||!this.owns(v)||!(this.used.has(id)||(this.mp.state.inVehicle&&this.mp.state.activeVehicle===v)))return null;
    this.used.delete(id);
    const data=captureFleetVehicle(v,true);if(!data)return null;
    // Capture final pose now, then wait for older packet before releasing lease.
    let expired=false;
    return bounded(Promise.resolve(this.pending.get(id)).catch(()=>{}).then(()=>expired?false:this.send(v,room,data,JSON.stringify(data))),3200).catch(()=>{expired=true;if(this.current(room))this.status('Posisi akhir kendaraan belum terkonfirmasi. Periksa koneksi.');});
  }
  detach(room){
    this.unsubscribe?.();this.unsubscribe=null;
    if(this.room===room){for(const [v,s] of this.baseline)if(this.manager.list.includes(v))this.manager.applyLocalFleet(v,s);
      const citizens=this.mp.app.citizens;
      if(citizens?.list){for(let i=citizens.list.length-1;i>=0;i--){const c=citizens.list[i];if(c.fleetRoomToken!==room.token)continue;
        const source=[...this.baseline].find(([v])=>v.sharedId===c.fleetDriverSource);if(!source||source[1].trafficDriverGone)continue;
        c.rig?.root?.parent?.remove(c.rig.root);c.tag?.sp?.parent?.remove(c.tag.sp);citizens.list.splice(i,1);
      }}
    }
    this.room=null;this.baseline.clear();this.records.clear();this.pending.clear();this.sent.clear();this.used.clear();this.followed.clear();this.status('');
  }
}
