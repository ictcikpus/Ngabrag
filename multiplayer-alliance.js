/* Multiplayer Alliance: opt-in two-player operations, one atomic state per room.
 * Firebase rules fragment is required. The existing game is client-authoritative.
 */
export const ROUTES = Object.freeze([
  {title:'Bantuan RS Bekasi',kind:'rescue',a:{x:36,z:-86.3},b:{x:64,z:-86.3},first:'Ambil bantuan medis',second:'Terima bantuan di pos aman',reward:18000},
  {title:'Logistik Bengkel Cikarang',kind:'mission',a:{x:38,z:-23.3},b:{x:62,z:-47.3},first:'Siapkan paket logistik',second:'Terima paket di titik tujuan',reward:18000},
  {title:'Bantuan Kampung Barat',kind:'rescue',a:{x:-190,z:63.2},b:{x:-162,z:63.2},first:'Siapkan bantuan warga',second:'Terima bantuan di pos aman',reward:18000},
  {title:'Distribusi Alun-alun',kind:'mission',a:{x:0,z:61},b:{x:28,z:61},first:'Siapkan paket warga',second:'Terima paket di titik tujuan',reward:18000}
].map(r=>Object.freeze({...r,a:Object.freeze(r.a),b:Object.freeze(r.b)})));
export const LOBBY_MS=90000, ACTIVE_MS=180000, RESULT_MS=60000;
const validUid=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const validToken=v=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const validId=v=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const time=v=>Number.isSafeInteger(v)&&v>0;
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export function validOperation(s){
  return !!s&&s.version===1&&validId(s.id)&&Number.isInteger(s.route)&&!!ROUTES[s.route]&&validUid(s.leader)&&
    typeof s.partner==='string'&&(s.partner===''||validUid(s.partner)&&s.partner!==s.leader)&&
    Number.isInteger(s.stage)&&s.stage>=0&&s.stage<=3&&time(s.created)&&time(s.until)&&
    validUid(s.actor)&&validToken(s.token)&&Number.isInteger(s.seat)&&s.seat>=0&&s.seat<8&&
    (s.stage===0?s.partner===''&&s.until===s.created+LOBBY_MS:s.partner!==''&&s.until>s.created&&s.until<=s.created+LOBBY_MS+ACTIVE_MS+RESULT_MS);
}
// Stages: 0 recruit, 1 leader pickup, 2 partner drop-off, 3 completed.
export function transition(current,action,actor,now){
  if(!validUid(actor.uid)||!validToken(actor.token)||!Number.isInteger(actor.seat)||actor.seat<0||actor.seat>7||!time(now))return;
  const s=validOperation(current)?current:null;
  const who={actor:actor.uid,token:actor.token,seat:actor.seat};
  if(action.type==='create'){
    if(current!==null&&current!==undefined&&(!s||now<s.until))return;
    if(!validId(action.id)||!Number.isInteger(action.route)||!ROUTES[action.route])return;
    return {version:1,id:action.id,route:action.route,leader:actor.uid,partner:'',stage:0,created:now,until:now+LOBBY_MS,...who};
  }
  if(!s||now>=s.until||action.id!==s.id)return;
  if(action.type==='join'&&s.stage===0&&actor.uid!==s.leader)return {...s,partner:actor.uid,stage:1,until:now+ACTIVE_MS,...who};
  if(action.type==='work'&&s.stage===1&&actor.uid===s.leader&&action.stage===1)return {...s,stage:2,...who};
  if(action.type==='work'&&s.stage===2&&actor.uid===s.partner&&action.stage===2)return {...s,stage:3,until:now+RESULT_MS,...who};
}
export function restoreAlliance(raw,now=Date.now()){
  const receipts={};
  for(const [k,v] of Object.entries(raw?.receipts||{}).slice(-512))if(/^[A-HJ-NP-Z2-9]{8}:[a-f0-9]{24}$/.test(k)&&time(v)&&v>now-86400000&&v<now+300000)receipts[k]=v;
  return {completed:Math.max(0,Math.min(999999,Math.floor(Number(raw?.completed)||0))),receipts};
}
export function objective(s,uid){if(!validOperation(s))return null;const r=ROUTES[s.route];if(s.stage===1)return {point:r.a,label:r.first,own:s.leader===uid};if(s.stage===2)return {point:r.b,label:r.second,own:s.partner===uid};return null;}
export function eligible(mp,target){const g=mp.state,a=mp.app,p=a.hero.pos;return !!target&&g.started&&!g.paused&&!a.manualPause&&g.health>0&&!g.inVehicle&&!g.vehicleTransition&&!g.roomTransition&&!g.currentBuilding&&!a.power?.flying&&!a.life?.busy&&!a.recovery?.active&&!a.forest?.active&&!a.sky?.inArena&&!a.learningArena?.active&&distance(p,target)<=3.5&&Math.abs(p.y-a.world.getGroundHeight(p.x,p.z))<.85;}
export class Alliance {
  constructor(mp){this.mp=mp;mp.state.alliance=restoreAlliance(mp.state.alliance);this.data=null;this.pending=false;this.enabled=false;this.generation=0;this.nextUI=0;
    this.panel=document.getElementById('mp-alliance');this.label=document.getElementById('mp-alliance-status');this.createBtn=document.getElementById('mp-alliance-create');this.joinBtn=document.getElementById('mp-alliance-join');this.select=document.getElementById('mp-alliance-route');
    this.createBtn.addEventListener('click',()=>{const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');void this.act({type:'create',id,route:Number(this.select.value)});});
    this.joinBtn.addEventListener('click',()=>void this.act({type:'join',id:this.data?.id}));
  }
  now(){return Math.round(Date.now()+(this.mp.backend?.offset||0));}
  attach(room){this.detach();this.room=room;this.panel.hidden=false;const gen=this.generation;this.path=room.roomPath+'/shared/alliance';this.label.textContent='Menghubungkan misi tim…';
    this.unsub=this.mp.backend.watch(this.path,data=>{if(gen!==this.generation||this.mp.room!==room)return;const prev=this.data;this.enabled=data===null||validOperation(data);this.data=validOperation(data)?data:null;this.refresh();this.claim();if(this.enabled&&this.data&&this.data.stage!==prev?.stage&&[this.data.leader,this.data.partner].includes(this.mp.backend.uid)&&this.data.stage>0)this.mp.app.showMultiplayerNotice?.(this.data.stage===3?'Operasi tim selesai!':this.data.stage===1?'Tim siap. Ikuti titik misi di minimap.':'Paket siap. Giliran rekan menuju titik tujuan.');},()=>{if(gen!==this.generation)return;this.enabled=false;this.data=null;this.clearMarker();this.refresh('Rules Alliance belum aktif atau akses ditolak.');});
  }
  detach(){this.generation++;this.unsub?.();this.unsub=null;this.room=null;this.data=null;this.pending=false;this.enabled=false;this.nextUI=0;this.clearMarker();if(this.panel)this.panel.hidden=true;}
  connected(){const r=this.room;return !!r&&this.mp.room===r&&r.ready&&r.connected&&!r.syncing&&this.enabled;}
  active(){return this.connected()&&this.data&&this.now()<this.data.until?this.data:null;}
  uid(){return this.mp.backend?.uid;}
  async act(action){if(!this.connected()||this.pending)return;const room=this.room,gen=this.generation;this.pending=true;this.refresh();try{
    if(action.type==='work'){
      const o=objective(this.active(),this.uid());if(!o?.own||!eligible(this.mp,o.point))return;
      // Publish the fresh player position first so Rules can check the reported checkpoint.
      await this.mp.backend.write(room.mine+'/state',{...this.mp.snapshot(),seen:this.mp.backend.timestamp()});
      if(gen!==this.generation||!this.connected()||!eligible(this.mp,o.point))return;
    }
    const actor={uid:this.uid(),seat:room.seat,token:room.token};
    const result=await this.mp.backend.transaction(this.path,current=>transition(current,action,actor,this.now()));
    if(gen!==this.generation)return;
    if(!result.committed)this.mp.app.showMultiplayerNotice?.('Status tim berubah. Periksa menu Multiplayer.');
  }catch(e){if(gen===this.generation)this.mp.app.showMultiplayerNotice?.(/permission.denied/i.test(e?.code||e?.message||'')?'Akses Alliance ditolak. Periksa Rules atau posisi hero.':'Koneksi misi tim terganggu. Coba lagi.');}
  finally{if(gen===this.generation){this.pending=false;this.refresh();}}}
  teammate(uid){const s=this.active(),me=this.uid();return !!s&&(s.stage===1||s.stage===2)&&!!uid&&uid!==me&&[s.leader,s.partner].includes(me)&&[s.leader,s.partner].includes(uid);}
  prompt(){const o=objective(this.active(),this.uid());return o?.own&&!this.pending&&eligible(this.mp,o.point)?`${o.label} · ${this.mp.state.touchUIEnabled?'Ketuk':'E'}`:null;}
  interact(){if(!this.prompt())return false;const s=this.active();void this.act({type:'work',id:s.id,stage:s.stage});return true;}
  claim(){const s=this.active(),uid=this.uid();if(s?.stage!==3||![s.leader,s.partner].includes(uid))return false;
    const g=this.mp.state,record=g.alliance ||= restoreAlliance(null,this.now()),key=this.room.code+':'+s.id;
    if(record.receipts[key])return false;
    const economy=globalThis.window?.NgabragEconomy;if(!economy||!this.mp.app.progress?.save)return false;
    const cash=g.cash,daily=g.earningsDaily?JSON.parse(JSON.stringify(g.earningsDaily)):undefined,old=record.completed;
    const value=economy.earn(g,ROUTES[s.route].kind,ROUTES[s.route].reward);
    record.receipts[key]=this.now();record.completed=Math.min(999999,old+1);
    if(this.mp.app.progress.save()!==true){delete record.receipts[key];record.completed=old;g.cash=cash;g.earningsDaily=daily;return false;}
    this.mp.app.showMultiplayerNotice?.(`Kontribusi tim: +Rp${value.toLocaleString('id-ID')}${value<18000?' (batas harian)':''}`);return true;
  }
  refresh(message){if(!this.panel)return;const s=this.active(),uid=this.uid(),on=this.connected();this.createBtn.disabled=!on||!!s||this.pending;this.select.disabled=this.createBtn.disabled;this.joinBtn.hidden=!(s?.stage===0&&uid!==s.leader);this.joinBtn.disabled=!on||this.pending;
    const record=this.mp.state.alliance;const suffix=` · ${record?.completed||0} operasi selesai`;
    if(message)this.label.textContent=message;
    else if(!on)this.label.textContent='Alliance belum tersambung. Periksa koneksi / Rules.';
    else if(!s)this.label.textContent='Buat operasi berpasangan (2 pemain).'+suffix;
    else{const r=ROUTES[s.route],o=objective(s,uid),member=[s.leader,s.partner].includes(uid),seconds=Math.max(0,Math.ceil((s.until-this.now())/1000));this.label.textContent=`${r.title} · ${s.stage===0?(uid===s.leader?'Menunggu rekan':'1/2 anggota, silakan gabung'):s.stage===3?'Selesai':member?(o.own?o.label:'Menunggu kontribusi rekan'):'Tim sedang bekerja'} · ${seconds} dtk`+suffix;}
  }
  clearMarker(){if(this.marker){this.mp.app.scene.remove(this.marker);this.marker.geometry.dispose();this.marker.material.dispose();this.marker=null;}this.markerKey=null;}
  syncMarker(){const s=this.active(),o=objective(s,this.uid());const member=s&&!this.mp.app.forest?.active&&[s.leader,s.partner].includes(this.uid());const key=o&&member?`${s.id}:${s.stage}:${o.own}`:null;if(key===this.markerKey)return;this.clearMarker();if(!key)return;const T=this.mp.THREE;const m=this.marker=new T.Mesh(new T.RingGeometry(1.9,2.2,32),new T.MeshBasicMaterial({color:o.own?0x34d399:0xfbbf24,side:T.DoubleSide,transparent:true,opacity:.85,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(o.point.x,this.mp.app.world.getGroundHeight(o.point.x,o.point.z)+.07,o.point.z);this.mp.app.scene.add(m);this.markerKey=key;}
  update(now){if(now<this.nextUI)return;this.nextUI=now+500;if(!this.room)return;this.refresh();this.claim();this.syncMarker();}
  drawMinimap(canvas,p){const s=this.active(),o=objective(s,this.uid());if(!o||this.mp.app.forest?.active||![s.leader,s.partner].includes(this.uid()))return;const c=canvas.getContext('2d'),clamp=(v,min,max)=>Math.max(min,Math.min(max,v));if(!c)return;const x=clamp(canvas.width/2+(o.point.x-p.x)*.58,8,canvas.width-8),y=clamp(canvas.height/2+(o.point.z-p.z)*.58,8,canvas.height-8);c.save();c.fillStyle=o.own?'#34d399':'#fbbf24';c.strokeStyle='#0f172a';c.lineWidth=2;c.fillRect(x-5,y-5,10,10);c.strokeRect(x-5,y-5,10,10);c.restore();}
}
