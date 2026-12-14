/* Smart Society: local NPC memory and social reactions. No network writes. */
(function (root) {
  'use strict';
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const int = (n, lo, hi) => clamp(Math.round(Number(n) || 0), lo, hi);
  const ID = /^cit-\d{1,4}$/;
  const range = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  const near = (a,b,r) => a && b && Math.abs(a.y-b.y) < 2.5 && range(a,b) < r;
  const FRIEND = 12;
  function restore(raw, now = Date.now()) {
    const s = { reputation: int(raw?.reputation,-100,100), helped: int(raw?.helped,0,99999), incidents: int(raw?.incidents,0,99999), contacts: {} };
    for (const [id,v] of Object.entries(raw?.contacts || {}).slice(0,512)) {
      if (!ID.test(id) || !v || typeof v !== 'object') continue;
      s.contacts[id] = { trust:int(v.trust,-30,30), greetedAt:int(v.greetedAt,0,now), met:v.met === true };
    }
    return s;
  }
  function label(trust) { return trust >= FRIEND ? 'Teman' : trust >= 3 ? 'Kenalan' : trust <= -15 ? 'Takut' : trust < 0 ? 'Waspada' : 'Netral'; }
  function reputation(n) { return n >= 40 ? 'Teladan warga' : n >= 15 ? 'Dipercaya' : n <= -40 ? 'Dihindari' : n <= -15 ? 'Diragukan' : 'Netral'; }
  function civilian(c) { return c && !c.enforcer && !c.mission && !c.thief && !['preman','polisi','satpol'].includes(c.tier); }
  function protectedFight(c, fromVehicle, m) {
    return Boolean(c && (c.mission || (m?.type === 'copet' && m.thief === c) || (m?.type === 'bounty' && m.target === c) || (c.tier === 'preman' && !fromVehicle && (c.hostile > 0 || c.atk))));
  }
  function available(c) { return civilian(c) && !c.atHome && !c.offShift && !c.grakhorCaptured && !c.grakhorPanic && !c.cityDefender && c.rig?.root?.visible !== false && !(c.downTimer>0) && !(c.downBlend>0.05) && !(c.staggerTimer>0) && !(c.hostile>0) && !c.atk; }
  function role(c) {
    const t = c.act?.type;
    if (['cook','owner','vendor','market'].includes(t)) return 'Jualan';
    if (['treadmill','bench','curl','squat','stretch','rope','bagpunch','jog'].includes(t)) return 'Olahraga';
    if (t === 'fish') return 'Memancing';
    if (t === 'shift' || t === 'sweep' || t === 'garden') return 'Kegiatan harian';
    return 'Warga';
  }
  const personalities=['Ramah','Tenang','Pemalu','Tegas'];
  function personality(c) {
    const key=String(c?.societyId || c?.name || '');
    let hash=0; for(const char of key) hash=(hash*31+char.charCodeAt(0))>>>0;
    return personalities[hash%personalities.length];
  }
  function mood(c, trust, rt, elapsed) {
    if(c?.downTimer>0 || c?.staggerTimer>0) return 'Terluka';
    if(rt?.alarmUntil>elapsed || c?.flee>0 || trust<=-15) return 'Takut';
    if(c?.hostile>0 || c?.angryTimer>0) return 'Marah';
    if(trust<0) return 'Waspada';
    return trust>=FRIEND?'Senang':'Tenang';
  }
  class Society {
    constructor(app, state, notify, now = () => Date.now()) {
      this.app=app; this.state=state; this.notify=notify; this.now=now;
      this.record=state.society=restore(state.society,now());
      this.elapsed=0; this.scan=0; this.nextReaction=0;
      this.runtime=new WeakMap();
      this.nextRumor=0; this.nextAlarm=0;
      // Only the initial, deterministic roster is persisted; transient police,
      // mission actors and remote heroes never acquire a saved identity.
      app.citizens.list.forEach((c,i)=>{ if (civilian(c)) c.societyId=`cit-${i}`; });
    }
    entry(c, create=false) {
      if (!c?.societyId || !ID.test(c.societyId)) return null;
      const r=this.record.contacts;
      if (!r[c.societyId] && create) r[c.societyId]={trust:0,greetedAt:0,met:false};
      return r[c.societyId] || null;
    }
    trust(c) { return this.entry(c)?.trust || 0; }
    adjust(c, amount) { const e=this.entry(c,true); if(e) e.trust=int(e.trust+amount,-30,30); }
    runtimeFor(c) { if (!this.runtime.has(c)) this.runtime.set(c,{}); return this.runtime.get(c); }
    status(c) { return c?.societyId ? label(this.trust(c)) : ''; }
    summary() {
      const contacts=Object.values(this.record.contacts);
      return `${reputation(this.record.reputation)} (${this.record.reputation}/100) · ${contacts.filter(e=>e.met || e.trust>0).length} dikenal · ${contacts.filter(e=>e.trust>=FRIEND).length} teman · ${this.record.helped} bantuan`;
    }
    canTalk(c) { return available(c) && this.app.missions?.active?.target!==c && !this.state.inVehicle && !this.state.vehicleTransition && !this.state.roomTransition && !this.app.power?.flying && !this.app.life?.busy && near(c.pos,this.app.hero.pos,3.4); }
    prompt(c) {
      if (!c?.societyId) return `Sapa ${c.name}`;
      if (!available(c)) return `${c.name} sedang tidak bisa diajak bicara`;
      return `Bicara dengan ${c.name} · ${this.mood(c)}`;
    }
    mood(c) { return mood(c,this.trust(c),this.runtimeFor(c),this.elapsed); }
    conversation(c, choice) {
      if(!this.canTalk(c) || this.mood(c)==='Takut' && this.runtimeFor(c).alarmUntil>this.elapsed) return null;
      const trust=this.trust(c), style=personality(c);
      if(choice==='work') return trust>=FRIEND && this.record.reputation>-15 && !this.app.missions?.stars
        ? 'Ada titipan untuk teman. Coba lihat Papan Misi saat saya masih di dekatmu.'
        : 'Coba Papan Misi untuk pekerjaan kurir dan bantuan warga.';
      if(choice==='area') return this.state.clock>=18 || this.state.clock<6
        ? 'Hari sudah gelap. Gunakan peta untuk mencari tujuan dan hati-hati di jalan.'
        : 'Buka peta untuk mencari SPBU, terminal, taman, sekolah atau rumah sakit.';
      if(choice==='news') return this.app.missions?.stars>0?'Petugas sedang mencari kamu. Selesaikan masalah dulu.'
        : this.record.reputation>=15?'Warga menghargai bantuanmu. Terima kasih!'
        : this.record.reputation<=-15?'Warga masih khawatir. Semoga keadaan membaik.'
        : style==='Pemalu'?'Maaf, saya tidak banyak tahu.':'Kota ramai hari ini. Semoga semua baik-baik saja.';
      return null;
    }
    // Short, local reactions. No trust/heat change merely for witnessing a hazard.
    alarm(pos, radius=16) {
      if(!pos || this.elapsed<this.nextAlarm) return 0;
      this.nextAlarm=this.elapsed+2;
      const actors=this.app.citizens.list.filter(c=>available(c) && near(c.pos,pos,radius))
        .sort((a,b)=>range(a.pos,pos)-range(b.pos,pos)).slice(0,8);
      for(const c of actors) {
        const rt=this.runtimeFor(c); rt.alarmUntil=this.elapsed+7;
        rt.nextReaction=this.elapsed+8;
        if(!c.fixed) { c.flee=Math.max(c.flee||0,4); c.greetTimer=0; c.societyAlarmOrigin={x:pos.x,z:pos.z}; }
      }
      if(actors[0]) this.app.life?.say(actors[0],'Awas! Menjauh dari bahaya!',2.5);
      return actors.length;
    }
    closeConversation() {
      if (!this.activeConversation) return false;
      const popup=this.activeConversation.popup;
      popup.hidden=true;
      this.activeConversation=null;
      return true;
    }
    conversationValid(c) {
      return this.state.started !== false && this.canTalk(c) && !(c.flee>0) && !this.state.paused && !this.app.manualPause && !this.app.missions?.stars && !this.app.recovery?.active && !this.app.forest?.chapterScene && !this.app.learningArena?.active && !this.app.sky?.carrying && !(this.app.hero?.attackTimer>0) && !(this.app.hero?.rollTimer>0) && !(this.runtimeFor(c).alarmUntil>this.elapsed) && !this.app.multiplayer?.chat?.panel?.matches?.(':not([hidden])') && !document.querySelector('dialog[open]');
    }
    updateConversation(now = performance.now()) {
      const active=this.activeConversation;
      if (active && (!this.conversationValid(active.c) || now>=active.until)) this.closeConversation();
    }
    openConversation(c) {
      if(typeof document==='undefined' || !c?.societyId || !this.conversationValid(c)) return false;
      if(this.activeConversation?.c===c) { this.closeConversation(); return true; }
      this.closeConversation();
      const popup=document.getElementById('society-dialog');
      if(!popup) return false;
      const by=id=>document.getElementById(id);
      const text=by('society-line'), choices=by('society-choice');
      const refresh=()=>{by('society-name').textContent=c.name;by('society-status').textContent=`${role(c)} · ${this.mood(c)} · ${this.status(c)}`;by('society-greet').textContent=this.trust(c)<0?'Minta maaf':'Sapa warga';};
      refresh();text.textContent=this.trust(c)<0?'Saya masih butuh waktu.':'Ada yang bisa saya bantu?';
      choices.value='';
      this.activeConversation={c,popup,until:performance.now()+18000};
      choices.onchange=()=>{
        const choice=choices.value; choices.value=''; choices.blur?.();
        if(!this.activeConversation || this.activeConversation.c!==c || !this.conversationValid(c)) {this.closeConversation();return;}
        this.activeConversation.until=performance.now()+18000;
        if(choice==='missions'){this.closeConversation();this.app.missions?.openBoard();return;}
        if(choice==='greet'){
          const result=this.greet(c);
          if(!result || result.blocked){text.textContent='Beri saya waktu sebentar.';return;}
          text.textContent=result.line;refresh();
          if(result.changed) this.app.progress?.save();
        } else if(['work','area','news'].includes(choice)) text.textContent=this.conversation(c,choice)||'Percakapan tidak tersedia.';
        root.NgabragEdgePopups?.layout();
      };
      by('society-close').onclick=()=>this.closeConversation();
      popup.hidden=false;
      root.NgabragEdgePopups?.layout();
      return true;
    }
    greet(c) {
      if (!c?.societyId) return null;
      if (!this.canTalk(c) || this.runtimeFor(c).alarmUntil>this.elapsed) return {blocked:true};
      const rt=this.runtimeFor(c);
      if (this.elapsed < (rt.nextTalk || 0)) return {blocked:true};
      rt.nextTalk=this.elapsed+4;
      const e=this.entry(c,true), before=e.trust, now=this.now();
      const changed=(!e.met && !e.greetedAt) || now-e.greetedAt>=90000;
      if(changed) { e.met=true; e.greetedAt=now; e.trust=int(e.trust+(before<0?4:3),-30,30); }
      let line;
      if (before<0) line=changed ? (e.trust>=0?'Baik, kita mulai dari awal.':'Saya butuh waktu untuk percaya lagi.') : 'Tolong beri saya waktu.';
      else if (e.trust>=FRIEND) line=before<FRIEND?'Kamu sudah seperti teman. Cek titipan di Papan Misi.':'Halo, teman! Cek Papan Misi kalau mau membantu.';
      else if (before===0) line='Halo! Senang berkenalan denganmu.';
      else if (role(c)==='Jualan') line='Semoga dagangan hari ini lancar, ya.';
      else if (role(c)==='Olahraga') line='Jangan lupa olahraga dan istirahat, ya.';
      else line=this.state.clock<12?'Selamat pagi! Hati-hati di jalan.':this.state.clock<18?'Selamat siang! Semoga harimu lancar.':'Selamat malam! Hati-hati pulang.';
      return {line, changed, status:label(e.trust)};
    }
    rumor(c) {
      if (!c?.societyId || !available(c) || this.elapsed<this.nextRumor || Math.abs(this.record.reputation)<15 || Math.random()>0.4) return null;
      this.nextRumor=this.elapsed+45;
      return this.record.reputation>=15?'Kabar baik, makin banyak warga yang dibantu.':'Akhir-akhir ini warga lebih berhati-hati.';
    }
    hit(c, dmg, fromVehicle, mission) {
      if (!(dmg>0) || protectedFight(c,fromVehicle,mission)) return false;
      const rt=this.runtimeFor(c);
      if (this.elapsed < (rt.nextIncident || 0)) return false;
      rt.nextIncident=this.elapsed+3;
      rt.alarmUntil=this.elapsed+5;
      this.record.incidents=Math.min(99999,this.record.incidents+1);
      this.record.reputation=int(this.record.reputation-(fromVehicle?8:5),-100,100);
      if(c.societyId) this.adjust(c,fromVehicle?-15:-10);
      const witnesses=this.app.citizens.list.filter(o=>o!==c && o.societyId && available(o) && near(o.pos,c.pos,12))
        .sort((a,b)=>range(a.pos,c.pos)-range(b.pos,c.pos)).slice(0,4);
      for(const w of witnesses) { this.adjust(w,-4); this.runtimeFor(w).alarmUntil=this.elapsed+5; }
      const w=witnesses[0];
      if(w && this.elapsed>=this.nextReaction) {
        this.nextReaction=this.elapsed+5;
        this.app.life?.say(w,fromVehicle?'Hati-hati! Ada warga tertabrak!':'Jangan sakiti warga!',2.5);
        this.runtimeFor(w).nextReaction=this.elapsed+20;
        if(!w.fixed && !w.tier) w.flee=Math.max(w.flee||0,2.5);
      }
      return true;
    }
    complete(m) {
      if(!m || m.socialSettled || !(m.type==='paket' || m.type==='copet' || m.type==='bounty' || m.type==='crisis')) return false;
      m.socialSettled=true;
      if(m.courier && m.cargo<60) return false;
      this.record.helped=Math.min(99999,this.record.helped+1);
      this.record.reputation=int(this.record.reputation+(m.event || m.type==='copet' || m.type==='bounty'?4:2),-100,100);
      const owner=this.app.citizens.list.find(c=>c.societyId && c.societyId===m.socialOwner);
      if(owner) this.adjust(owner,6);
      const local=this.app.citizens.list.filter(c=>c!==owner && c.societyId && available(c) && near(c.pos,this.app.hero.pos,14))
        .sort((a,b)=>range(a.pos,this.app.hero.pos)-range(b.pos,this.app.hero.pos)).slice(0,3);
      for(const c of local) this.adjust(c,4);
      return true;
    }
    offer(spots, livingCity) {
      if (this.record.reputation<=-15 || this.app.missions?.stars>0) return null;
      const friends=this.app.citizens.list.filter(c=>c.societyId && this.trust(c)>=FRIEND && available(c) && near(c.pos,this.app.hero.pos,18));
      friends.sort((a,b)=>range(a.pos,this.app.hero.pos)-range(b.pos,this.app.hero.pos));
      const c=friends[0]; if(!c || !spots.length) return null;
      const a=spots.reduce((best,s)=>range(s,c.pos)<range(best,c.pos)?s:best);
      const destinations=spots.filter(s=>range(a,s)>=45);
      if(!destinations.length) return null;
      const b=destinations[Math.floor(Math.random()*destinations.length)];
      const m=livingCity.offer(a,b);
      return {...m,socialOwner:c.societyId,title:`Titipan ${c.name}`,desc:`${c.name} mempercayaimu. ${m.desc} Selesaikan dengan baik untuk mempererat pertemanan.`};
    }
    validOffer(m) {
      if(!m?.socialOwner) return true;
      const c=this.app.citizens.list.find(c=>c.societyId===m.socialOwner);
      return Boolean(c && available(c) && this.trust(c)>=FRIEND && this.record.reputation>-15 && !(this.app.missions?.stars>0) && near(c.pos,this.app.hero.pos,18));
    }
    update(dt) {
      this.elapsed+=dt; this.scan-=dt;
      if(this.scan>0) return; this.scan=0.5;
      if(this.elapsed<this.nextReaction || this.state.inVehicle || this.state.vehicleTransition || this.state.roomTransition || this.state.currentBuilding || this.app.life?.busy || this.app.power?.flying || this.app.missions?.stars>0 || this.app.forest?.isBossActive?.() || this.app.recovery?.active) return;
      const hero=this.app.hero;
      let chosen=null, dist=8;
      for(const c of this.app.citizens.list) {
        if(!c.societyId || !available(c) || c.flee>0 || c.angryTimer>0 || c.greetTimer>0 || c.bubble?.t>0 || !near(c.pos,hero.pos,dist) || this.app.missions?.active?.target===c) continue;
        const trust=this.trust(c); if(trust<FRIEND && trust>-15) continue;
        const rt=this.runtimeFor(c); if(this.elapsed<(rt.nextReaction||0) || this.elapsed<(rt.nextTalk||0)) continue;
        chosen=c; dist=range(c.pos,hero.pos);
      }
      if(!chosen) return;
      this.nextReaction=this.elapsed+6; this.runtimeFor(chosen).nextReaction=this.elapsed+35;
      if(this.trust(chosen)<=-15) {
        this.app.life?.say(chosen,'Saya jaga jarak dulu.',2.5);
        if(!chosen.fixed) chosen.flee=2.2;
      } else {
        this.app.life?.say(chosen,'Halo, teman! Semoga harimu baik.',2.5);
        if(!chosen.fixed && !chosen.routineMoving) chosen.greetTimer=1.4;
      }
    }
  }
  root.NgabragSmartSociety=Object.freeze({Society,restore,label,reputation,protectedFight,available,personality,mood,FRIEND});
})(window);
