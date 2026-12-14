/* Ngabrag Phone: one accessible launcher for existing controllers. No save/schema changes. */
(function(root){
  'use strict';
  const groups = [
    ['Dunia & kegiatan', [
      ['map','Peta dunia','Lokasi, misi dan navigasi','route','btn-full-map','peta maps lokasi'],
      ['missions','Misi','Pekerjaan dan pertolongan','flag','btn-hud-missions','karier darurat crisis'],
      ['progress','Prestasi','Tantangan dan simpan progres','star','btn-hud-progress','prestasi progres save'],
      ['education','Edukasi','Belajar dan latihan','graduation','btn-hud-edu','sekolah belajar'],
      ['games','Lomba','Mini-game dan kompetisi','trophy','btn-hud-minigames','game balapan']]],
    ['Hero & perlengkapan', [
      ['shop','Toko','Belanja item dan perlengkapan','store','btn-hud-shop','belanja senjata kendaraan'],
      ['bag','Ransel','Inventaris dan kebutuhan hidup','backpack','btn-hud-ransel','makanan minum senjata arsenal'],
      ['assets','Aset & usaha','Rumah, bisnis dan garasi','wallet','btn-hud-business','rumah bisnis garasi kendaraan keuangan'],
      ['costume','Kostum','Penampilan dan bela diri','shirt','btn-hud-customize','skin karakter'],
      ['power','Jurus','Kekuatan dan panduan hero','bolt','btn-hud-jurus','kemampuan super'],
      ['robot','Robot','Aktifkan atau nonaktifkan robot','shield','btn-hud-robot','transformasi']]],
    ['Sosial & pengaturan', [
      ['online','Multiplayer','Ruang online dan Alliance','users','btn-hud-mp','teman tim room'],
      ['chat','Chat ruang','Pesan kepada pemain online','radio','mp-chat-toggle','komunikasi pesan'],
      ['settings','Pengaturan','Grafis, audio dan kontrol','sliders','btn-hud-pause','fps kamera suara getar setting']]]
  ];
  const entries = groups.flatMap(([group,items])=>items.map(([id,title,description,icon,target,keywords])=>({id,title,description,icon,target,keywords,group})));
  const quickIds = new Set(['map','bag','power','costume']);
  const visibleEntry = (entry,query) => normalize(query) ? matches(entry,query) : !quickIds.has(entry.id);
  const normalize = v => String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const matches = (entry,query) => normalize(query).split(/\s+/).every(term=>normalize([entry.title,entry.description,entry.keywords,entry.group].join(' ')).includes(term));
  const percent = v => Number.isFinite(v) ? Math.round(Math.max(0,Math.min(100,v))) : null;
  const gameTime = v => { const minutes=Math.floor(((Number.isFinite(v)?v:0)%24+24)%24*60); return `${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`; };
  function unavailable(id,app,g){
    if(id==='chat'&&!app.multiplayer?.room?.ready) return 'Gabung ke ruang multiplayer terlebih dahulu.';
    if(['missions','assets','robot'].includes(id)&&g.inVehicle) return 'Turun dari kendaraan terlebih dahulu.';
    if(id==='assets'&&(app.life?.busy||app.power?.flying||app.sky?.carrying)) return 'Selesaikan aktivitas hero terlebih dahulu.';
    return '';
  }
  function bindBagTabs(nav,scroll){
    if(!nav||!scroll)return;
    const tabs=[...nav.querySelectorAll('[role="tab"]')];
    const select=(tab,focus=false)=>{
      for(const b of tabs){const active=b===tab;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;const panel=document.getElementById(b.getAttribute('aria-controls'));if(panel)panel.hidden=!active;}
      scroll.scrollTop=0;if(focus)tab.focus();
    };
    for(const [i,b] of tabs.entries()){
      b.addEventListener('click',()=>select(b));
      b.addEventListener('keydown',e=>{let n;if(e.key==='ArrowRight')n=(i+1)%tabs.length;else if(e.key==='ArrowLeft')n=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=tabs.length-1;else return;e.preventDefault();e.stopPropagation();select(tabs[n],true);});
    }
  }
  class Phone {
    constructor(app,state,icons,notify){
      this.app=app;this.g=state;this.icons=icons;this.notify=notify;this.ownsPause=false;
      this.trigger=document.getElementById('btn-hud-menu');
      if(!this.trigger) return;
      this.dialog=document.createElement('dialog');this.dialog.id='hero-phone';this.dialog.setAttribute('aria-labelledby','hero-phone-title');
      this.dialog.innerHTML=`<div class="hp-shell"><header class="hp-header"><div><p class="hp-kicker">NGABRAG</p><h2 id="hero-phone-title">Menu lainnya</h2><p id="hp-context" class="hp-muted"></p></div><button type="button" id="hp-close" class="hp-close" aria-label="Tutup dan lanjut bermain" autofocus>×</button></header><div class="hp-scroll" id="hp-scroll"><section class="hp-summary" aria-label="Ringkasan hero"><div><p class="hp-muted" id="hp-name"></p><strong id="hp-money"></strong></div><div><p class="hp-muted">Kesehatan</p><strong id="hp-health"></strong></div><button type="button" id="hp-status-toggle" class="hp-status-toggle" aria-expanded="false" aria-controls="hp-status">Detail kondisi</button><div id="hp-status" class="hp-status" hidden></div></section><label class="hp-search-label" for="hp-search">Cari fitur</label><input id="hp-search" type="search" autocomplete="off" placeholder="Contoh: peta, garasi, misi"><div id="hp-groups"></div><p id="hp-empty" class="hp-muted" hidden role="status">Tidak ada fitur yang cocok. Coba kata lain.</p><p id="hp-message" role="status" aria-live="polite" class="hp-message" hidden></p></div><footer class="hp-footer"><span>Esc / O untuk menutup</span><button type="button" id="hp-resume">Lanjut bermain</button></footer></div>`;
      document.body.append(this.dialog);
      this.q=id=>this.dialog.querySelector('#'+id);
      this.search=this.q('hp-search');this.grid=this.q('hp-groups');this.buttons=new Map();
      for(const [name] of groups){
        const section=document.createElement('section');section.className='hp-group';
        const heading=document.createElement('h3');heading.textContent=name;section.append(heading);
        const grid=document.createElement('div');grid.className='hp-grid';section.append(grid);this.grid.append(section);
        for(const entry of entries.filter(e=>e.group===name)){
          const b=document.createElement('button');b.type='button';b.className='hp-app';b.dataset.app=entry.id;
          // Icons and markup are from static internal definitions. User data always uses textContent.
          b.innerHTML=`<span class="hp-icon">${icons.svg(entry.icon,'hp-svg')}</span><span class="hp-app-copy"><strong></strong><small></small></span>`;
          b.querySelector('strong').textContent=entry.title;b.querySelector('small').textContent=entry.description;
          b.addEventListener('click',()=>this.launch(entry.id));grid.append(b);this.buttons.set(entry.id,b);
        }
      }
      this.trigger.setAttribute('aria-controls','hero-phone');this.trigger.setAttribute('aria-haspopup','dialog');this.trigger.setAttribute('aria-label','Buka menu lainnya (O)');this.trigger.setAttribute('aria-keyshortcuts','O');this.trigger.title='Menu lainnya (O)';
      this.trigger.innerHTML='<span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span><span>Menu</span>';
      document.body.classList.add('hero-phone-ready');
      // Reuse the real HUD buttons (no duplicate IDs or duplicate controller listeners).
      for(const id of ['btn-hud-ransel','btn-hud-jurus','btn-hud-customize']){
        const b=document.getElementById(id);if(!b)continue;
        b.addEventListener('click',e=>{
          if(this.blocked()){e.preventDefault();e.stopImmediatePropagation();return;}
          this.app.input.resetMovement();
          document.getElementById('hud-more-panel')?.classList.remove('open');
          document.getElementById('btn-hud-more')?.setAttribute('aria-expanded','false');
        },true);
      }
      bindBagTabs(document.getElementById('ransel-tabs'),document.getElementById('ransel-scroll'));

      // Capture prevents the old feature-pill handler; its buttons remain as controller targets.
      this.trigger.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();this.open();},true);
      for(const id of ['hp-close','hp-resume']) this.q(id).addEventListener('click',()=>this.close());
      this.search.addEventListener('input',()=>this.filter());
      this.q('hp-status-toggle').addEventListener('click',()=>{const panel=this.q('hp-status');panel.hidden=!panel.hidden;this.q('hp-status-toggle').setAttribute('aria-expanded',String(!panel.hidden));});
      this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.close();});
      this.dialog.addEventListener('close',()=>{if(!this.dialog.open)this.release();});
      window.addEventListener('keydown',e=>{
        if(e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
        if(this.dialog.open&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();this.close();return;}
        if(e.code!=='KeyO'||e.target?.closest?.('input,textarea,select,[contenteditable],#mp-chat-panel'))return;
        if(this.dialog.open){e.preventDefault();e.stopImmediatePropagation();this.close();}
        else if(this.open(false)){e.preventDefault();e.stopImmediatePropagation();}
      },true);
    }
    blocked(){const a=this.app,g=this.g;return !g.started||g.paused||a.manualPause||a.recovery?.active||a.forest?.chapterScene||a.learningArena?.active||g.vehicleTransition||g.roomTransition||a._vehicleClaiming||a.physics?.held||!!document.querySelector('dialog[open]');}
    open(showReason=true){
      if(!this.dialog||this.dialog.open)return false;
      if(this.blocked()){if(showReason&&this.g.started&&!this.g.paused&&!this.app.manualPause)this.notify?.('Selesaikan aktivitas sebelum membuka Hero Phone.','alert');return false;}
      document.getElementById('hud-more-panel')?.classList.remove('open');document.getElementById('btn-hud-more')?.setAttribute('aria-expanded','false');
      this.search.value='';this.q('hp-status').hidden=true;this.q('hp-status-toggle').setAttribute('aria-expanded','false');this.message('');this.refresh();this.filter();
      this.app.manualPause=true;this.ownsPause=true;this.app.input.resetMovement();this.app.sound.stopVehicleEngine();this.app.sound.syncRadio(false);
      try{this.dialog.showModal();}catch(e){this.release();return false;}
      this.q('hp-scroll').scrollTop=0;this.trigger.setAttribute('aria-expanded','true');this.q('hp-close').focus();return true;
    }
    release(){if(!this.ownsPause)return;this.ownsPause=false;this.app.manualPause=false;this.app.input.resetMovement();this.app.lastTime=performance.now();this.trigger.setAttribute('aria-expanded','false');if(this.g.inVehicle&&!this.g.activeVehicle?.noEngine)this.app.sound.syncRadio(true);}
    close(focus=true){if(!this.dialog?.open)return;this.dialog.close();this.release();if(focus)this.trigger.focus();}
    message(text){const p=this.q('hp-message');p.textContent=text;p.hidden=!text;if(text)p.scrollIntoView({block:'nearest'});}
    refresh(){
      const g=this.g;this.q('hp-context').textContent=`${gameTime(g.clock)} · ${this.app.multiplayer?.room?.ready?'Multiplayer':'Solo'} · ${g.inVehicle?'Di kendaraan':'Berjalan kaki'}`;
      this.q('hp-name').textContent=g.heroName||'Hero';this.q('hp-money').textContent='Rp'+Math.max(0,Number(g.cash)||0).toLocaleString('id-ID');this.q('hp-health').textContent=`${percent(g.health)??'—'}%`;
      const panel=this.q('hp-status');panel.replaceChildren();
      for(const [name,value] of [['Stamina',g.nitro],['Kenyang',g.survival?.satiety],['Hidrasi',g.survival?.hydration],['Istirahat',g.survival?.rest]]){
        const n=percent(value);if(n===null)continue;const row=document.createElement('div');row.className='hp-meter';const label=document.createElement('span');label.textContent=`${name} · ${n}%`;const bar=document.createElement('progress');bar.max=100;bar.value=n;bar.setAttribute('aria-label',name);row.append(label,bar);panel.append(row);
      }
      for(const e of entries){const b=this.buttons.get(e.id),reason=unavailable(e.id,this.app,g)||(!document.getElementById(e.target)?'Fitur belum tersedia.':'');b.setAttribute('aria-disabled',String(!!reason));b.querySelector('small').textContent=reason||e.description;}
    }
    filter(){let count=0;for(const e of entries){const b=this.buttons.get(e.id);b.hidden=!visibleEntry(e,this.search.value);if(!b.hidden)count++;}for(const section of this.grid.children)section.hidden=![...section.querySelectorAll('button')].some(b=>!b.hidden);this.q('hp-empty').hidden=count!==0;this.message('');}
    launch(id){
      if(!this.dialog?.open)return false;const e=entries.find(v=>v.id===id);if(!e)return false;
      const reason=unavailable(id,this.app,this.g),target=document.getElementById(e.target);
      if(reason||!target||target.disabled){this.message(reason||'Fitur belum tersedia saat ini.');return false;}
      // Release only our own pause BEFORE opening the original controller. The queued native close event is a no-op.
      this.close(false);target.click();
      if(id==='settings'&&document.getElementById('pause-screen')?.open)document.getElementById('btn-pause-settings')?.click();
      return true;
    }
  }
  root.NgabragPhone=Object.freeze({Phone,entries,matches,visibleEntry,unavailable,gameTime,percent,bindBagTabs});
})(window);
