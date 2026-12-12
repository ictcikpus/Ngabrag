/* NGABRAG modular core — extracted without changing game behavior. */
(function (root) {
  'use strict';
  root.NgabragShop = Object.freeze({
    create({ GameState, GameIcons, THREE, CharacterRigFactory, GameStats, clamp, showToast, formatRupiah }) {
    class ShopAndRanselController {
      constructor(app) {
        this.app = app;
        this.activeTab = 'all';
        this.catalog = [
          { id: 'food_air', name: 'Air Mineral', category: 'food', consumeType: 'drink', price: 4000, hpGain: 0, nitroGain: 18, icon: 'coffee', desc: 'Air minum hemat. +18% Stamina.' },
          {
            id: 'food_warteg',
            name: 'Nasi Rames Komplit Warteg',
            category: 'food',
            consumeType: 'food',
            price: 25000,
            hpGain: 40,
            nitroGain: 35,
            icon: 'food',
            desc: 'Pulihkan +40% Energi & +35% Stamina.'
          },
          {
            id: 'food_esteh',
            name: 'Es Teh Manis Jumbo Bekasi–Karawang',
            category: 'food',
            consumeType: 'drink',
            price: 10000,
            hpGain: 18,
            nitroGain: 45,
            icon: 'coffee',
            desc: 'Segarkan +18% Energi & +45% Stamina.'
          },
          {
            id: 'food_sate',
            name: 'Sate Maranggi Karawang',
            category: 'food',
            consumeType: 'food',
            price: 45000,
            hpGain: 60,
            nitroGain: 50,
            icon: 'food',
            desc: 'Pulihkan +60% Energi & +50% Stamina.'
          },
          {
            id: 'food_bakso', name: 'Bakso Urat Mang Ujang', category: 'food', consumeType: 'food', price: 22000, hpGain: 35, nitroGain: 30,
            statBoost: { dayaTahan: 1 }, icon: 'food', desc: 'Kuah panas gurih. +35% Energi, +30% Stamina, Daya Tahan +1.'
          },
          {
            id: 'food_cilok', name: 'Cilok Bumbu Kacang', category: 'food', consumeType: 'food', price: 8000, hpGain: 12, nitroGain: 15,
            icon: 'food', desc: 'Jajanan murah meriah. +12% Energi, +15% Stamina.'
          },
          {
            id: 'food_sate_taichan', name: 'Sate Taichan Pedas', category: 'food', consumeType: 'food', price: 30000, hpGain: 42, nitroGain: 38,
            statBoost: { kekuatan: 1 }, icon: 'food', desc: 'Dibakar langsung! +42% Energi, Kekuatan +1.'
          },
          {
            id: 'food_kelapa', name: 'Es Kelapa Muda', category: 'food', consumeType: 'drink', price: 12000, hpGain: 15, nitroGain: 50,
            icon: 'coffee', desc: 'Segar alami. +15% Energi, +50% Stamina.'
          },
          {
            id: 'food_gorengan', name: 'Gorengan Hangat (5 pcs)', category: 'food', consumeType: 'food', price: 10000, hpGain: 18, nitroGain: 20,
            icon: 'food', desc: 'Tahu isi, bakwan & pisang goreng. +18% Energi.'
          },
          {
            id: 'food_martabak', name: 'Martabak Manis Spesial', category: 'food', consumeType: 'food', price: 40000, hpGain: 50, nitroGain: 30,
            icon: 'food', desc: 'Cokelat keju melimpah. +50% Energi, +30% Stamina.'
          },
          {
            id: 'food_kopi', name: 'Kopi Tubruk Warkop', category: 'food', consumeType: 'drink', price: 8000, hpGain: 8, nitroGain: 55,
            statBoost: { kelincahan: 1 }, icon: 'coffee', desc: 'Pahit mantap. +55% Stamina, Kelincahan +1.'
          },
          {
            id: 'food_kopi_susu', name: 'Kopi Susu Gula Aren', category: 'food', consumeType: 'drink', price: 15000, hpGain: 14, nitroGain: 60,
            icon: 'coffee', desc: 'Manis & segar. +14% Energi, +60% Stamina.'
          },
          {
            id: 'food_protein', name: 'Shake Protein Gym', category: 'food', consumeType: 'drink', price: 35000, hpGain: 25, nitroGain: 40,
            statBoost: { kekuatan: 3 }, icon: 'coffee', desc: 'Bangun otot! Kekuatan +3, +40% Stamina.'
          },
          {
            id: 'med_perban', name: 'Perban & Antiseptik', category: 'medicine', consumeType: 'drink', price: 18000,
            hpGain: 25, nitroGain: 0, icon: 'heart', desc: 'Obat dari Rumah Sakit. Pulihkan +25% darah Hero.'
          },
          {
            id: 'med_obat', name: 'Obat Pemulihan', category: 'medicine', consumeType: 'drink', price: 45000,
            hpGain: 55, nitroGain: 0, icon: 'heart', desc: 'Obat dari Rumah Sakit. Pulihkan +55% darah Hero.'
          },
          {
            id: 'med_kit', name: 'Kotak P3K Lengkap', category: 'medicine', consumeType: 'drink', price: 85000,
            hpGain: 100, nitroGain: 0, icon: 'heart', desc: 'Perlengkapan medis. Pulihkan darah sampai 100%.'
          },
          {
            id: 'tool_joran', name: 'Joran Pancing Fiber', category: 'tool', price: 380000, icon: 'store',
            desc: 'Wajib untuk mancing di Empang Bekasi–Karawang. Hasil ikan bisa dijual langsung!'
          },
          {
            id: 'tool_dumbbell', name: 'Dumbbell Besi Pribadi', category: 'tool', price: 580000, icon: 'punch',
            desc: 'Latihan Kekuatan +25% lebih cepat naik level.'
          },
          {
            id: 'tool_sepatu', name: 'Sepatu Lari Pro', category: 'tool', price: 725000, icon: 'bolt',
            desc: 'Kecepatan lari Hero +6% secara permanen.'
          },
          {
            id: 'tool_tali', name: 'Tali Skipping Speed', category: 'tool', price: 250000, icon: 'bolt',
            desc: 'Latihan Kelincahan +20% lebih cepat naik level.'
          },
          {
            id: 'tool_gitar', name: 'Gitar Akustik Pengamen', category: 'tool', price: 850000, icon: 'trophy',
            desc: 'Duduk di bangku lalu tekan F untuk ngamen & dapat saweran!'
          },
          {
            id: 'gear_gloves',
            name: 'Sarung Tinju Juara Bekasi–Karawang',
            category: 'gear',
            equipKey: 'gloves',
            price: 480000,
            icon: 'punch',
            desc: 'Tingkatkan jangkauan & daya pukul tinju.'
          },
          {
            id: 'gear_backpack',
            name: 'Ransel Taktis Touring',
            category: 'gear',
            equipKey: 'backpack',
            price: 390000,
            icon: 'backpack',
            desc: 'Ransel petualang keren di punggung Hero.'
          },
          {
            id: 'gear_glasses',
            name: 'Kacamata Hitam Bekasi–Karawang',
            category: 'gear',
            equipKey: 'glasses',
            price: 260000,
            icon: 'glasses',
            desc: 'Tampil makin berkarisma di jalanan.'
          },
          {
            id: 'gear_mask',
            name: 'Masker Touring Anti Debu',
            category: 'gear',
            equipKey: 'mask',
            price: 175000,
            icon: 'shield',
            desc: 'Pelindung wajah saat geber motor Bekasi–Karawang.'
          },
          {
            id: 'gear_blaster',
            name: 'Blaster Energi Cikarang',
            category: 'gear',
            equipKey: 'blaster',
            price: 1500000,
            icon: 'blaster',
            desc: 'Tembakan energi jarak jauh saat bertarung.'
          },
          {
            id: 'veh_superbike',
            name: 'Superbike Bekasi–Karawang 1000RR',
            category: 'vehicle',
            price: 3900000,
            icon: 'bike',
            vehSpec: { name: 'Superbike 1000RR', type: 'motorbike', color: 0x38bdf8, maxSpeed: 33, accel: 25, turnRate: 3.1 },
            desc: 'Motor balap tercepat. Aset permanen, ambil di garasi atau bengkel.'
          },
          {
            id: 'veh_sportcar',
            name: 'Coupe Sport Karawang V8',
            category: 'vehicle',
            price: 6400000,
            icon: 'car',
            vehSpec: { name: 'Coupe Karawang V8', type: 'coupe', color: 0xf43f5e, maxSpeed: 30, accel: 20, turnRate: 2.5 },
            desc: 'Mobil sport mewah. Aset permanen, ambil di garasi atau bengkel.'
          }
        ];
        this.catalog.push(...(root.NgabragArsenal?.items || []));
        this.catalog.push(...(window.NgabragHeroCatalog?.outfits || []));
        this.catalog.push(...(window.NgabragRobot?.forms || []).map(robot => ({
          ...robot, category: 'robot', icon: 'shield'
        })));

        this._bindModals();
        this._initCustomizerPreview();
      }

      _bindModals() {
        document.getElementById('btn-close-shop')?.addEventListener('click', () => {
          document.getElementById('modal-shop')?.classList.add('hidden');
          GameState.paused = false;
        });
        document.getElementById('btn-shop-open-ransel')?.addEventListener('click', () => {
          document.getElementById('modal-shop')?.classList.add('hidden');
          this.openRansel();
        });
        document.getElementById('btn-close-ransel')?.addEventListener('click', () => {
          document.getElementById('modal-ransel')?.classList.add('hidden');
          GameState.paused = false;
        });
        document.getElementById('btn-ransel-open-shop')?.addEventListener('click', () => {
          document.getElementById('modal-ransel')?.classList.add('hidden');
          this.openShop('all');
        });
        document.getElementById('btn-ransel-unequip-all')?.addEventListener('click', () => {
          Object.keys(GameState.equipped).forEach(k => { GameState.equipped[k] = false; });
          this.app.arsenal?.equip(null);
          CharacterRigFactory.applyAppearance(this.app.hero.rig);
          this.app.updateGearBadge();
          this.renderRansel();
          showToast('Semua perlengkapan dilepas ke Ransel', 'archive');
        });

        const finishCustomizer = () => {
          document.getElementById('modal-customize')?.classList.add('hidden');
          GameState.paused = false;
          const onClose = this.onCustomizerClosed;
          this.onCustomizerClosed = null;
          onClose?.();
        };
        document.getElementById('btn-close-customize')?.addEventListener('click', finishCustomizer);
        document.getElementById('btn-save-customize')?.addEventListener('click', () => {
          const nameInp = document.getElementById('custom-hero-name');
          if (nameInp && nameInp.value.trim()) {
            GameState.heroName = nameInp.value.trim();
            const startName = document.getElementById('start-hero-name');
            if (startName) startName.value = GameState.heroName;
          }
          const appearanceChanged = Object.keys(this.customAppearance).some(key =>
            this.customAppearance[key] !== GameState.appearance[key]);
          Object.assign(GameState.appearance, this.customAppearance);
          if (appearanceChanged) GameState.activeOutfit = null; // Racikan sendiri, bukan lagi satu skin paket.
          Object.assign(GameState.equipped, this.customEquipment);
          if (window.NgabragHeroCatalog?.styles?.some(style => style.id === this.customCombatStyle)) {
            GameState.combatStyle = this.customCombatStyle;
          }
          CharacterRigFactory.applyAppearance(this.app.hero.rig);
          this.app.extras?.applyPhysique(this.app.hero.rig);
          this.app.updateGearBadge();
          this.app.updateHUD();
          this.app.progress?.save();
          finishCustomizer();
          showToast('Gaya & Kostum Hero diterapkan!', 'check');
        });
      }

      _equipOutfit(id) {
        if (!window.NgabragHeroCatalog?.equipOutfit(GameState, id)) return false;
        CharacterRigFactory.applyAppearance(this.app.hero.rig);
        this.app.extras?.applyPhysique(this.app.hero.rig, true);
        this.app.progress?.save();
        this.app.updateHUD();
        return true;
      }

      openShop(tab = 'all', filterIds = null) {
        GameState.paused = true;
        this.activeTab = tab;
        this.filterIds = filterIds;
        document.getElementById('modal-shop')?.classList.remove('hidden');
        this.renderShop();
      }

      renderShop() {
        const cashEl = document.getElementById('shop-cash-display');
        if (cashEl) cashEl.textContent = formatRupiah(GameState.cash);

        const tabs = [
          { id: 'all', label: 'Semua' },
          { id: 'food', label: 'Kuliner & Minuman' },
          { id: 'outfit', label: 'Skin & Kostum' },
          { id: 'robot', label: 'Robot Transformasi' },
          { id: 'gear', label: 'Perlengkapan' },
          { id: 'arsenal', label: 'Senjata & Alat' },
          { id: 'tool', label: 'Alat & Perkakas' },
          { id: 'vehicle', label: 'Showroom Kendaraan' }
        ];
        const tabWrap = document.getElementById('shop-tabs');
        if (tabWrap) {
          tabWrap.innerHTML = this.filterIds ? '' : tabs.map(t => `
            <button type="button" data-stab="${t.id}" class="px-3.5 py-1.5 rounded-xl transition whitespace-nowrap ${
              this.activeTab === t.id
                ? 'bg-amber-500 text-slate-950 font-black'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }">${t.label}</button>
          `).join('');
          tabWrap.querySelectorAll('button').forEach(b => {
            b.addEventListener('click', () => {
              this.activeTab = b.getAttribute('data-stab');
              this.renderShop();
            });
          });
        }

        const grid = document.getElementById('shop-items-grid');
        if (!grid) return;
        const filtered = this.filterIds
          ? this.catalog.filter(it => this.filterIds.includes(it.id))
          : (this.activeTab === 'all' ? this.catalog.filter(it => it.category !== 'medicine') : this.catalog.filter(it => it.category === this.activeTab));

        grid.innerHTML = filtered.map(item => {
          const vehicleOwned = item.category === 'vehicle' && GameState.business?.vehicles.some(v => v.item === item.id);
          const isOwned = vehicleOwned || (item.category === 'arsenal' && item.kind === 'weapon' && GameState.ownedItems.has(item.id)) || (item.equipKey || item.category === 'tool' || item.category === 'outfit' || item.category === 'robot') && GameState.ownedItems.has(item.id);
          const outfitActive = item.category === 'outfit' && GameState.activeOutfit === item.id;
          const robotActive = item.category === 'robot' && GameState.activeRobot === item.id;
          return `
            <div class="bg-slate-900/85 border border-white/10 rounded-2xl p-3.5 flex flex-col justify-between gap-3">
              <div>
                <div class="flex items-start justify-between gap-2 mb-2">
                  <div class="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
                    ${GameIcons.svg(item.icon, 'w-5 h-5')}
                  </div>
                  <span class="text-xs font-black text-emerald-400 bg-emerald-500/10 border border-emerald-400/25 px-2.5 py-1 rounded-lg">
                    ${formatRupiah(item.price)}
                  </span>
                </div>
                <div class="font-black text-sm text-white">${item.name}</div>
                <div class="text-[11px] text-slate-400 mt-1">${item.desc}${item.category === 'arsenal' && item.kind !== 'weapon' ? ' · Stok: ' + root.NgabragArsenal.count(GameState,item.id) : ''}${root.NgabragSurvival?.description(item) ? ' · ' + root.NgabragSurvival.description(item) : ''}</div>
              </div>
              <div class="flex gap-1.5 pt-1">
                ${item.category === 'food' || item.category === 'medicine' ? `
                  <button type="button" data-buy-eat="${item.id}" class="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition">
                    ${item.category === 'medicine' ? 'Gunakan Sekarang' : 'Santap Langsung'}
                  </button>
                  <button type="button" data-buy-store="${item.id}" class="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/15 text-emerald-300 font-bold text-xs transition">
                    + Ransel
                  </button>
                ` : `
                  <button type="button" data-buy-item="${item.id}" class="w-full py-2 rounded-xl font-black text-xs transition ${
                    isOwned
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  }">
                    ${vehicleOwned ? 'Dimiliki · Cek Aset & Usaha' : outfitActive ? 'Sedang Dipakai' : robotActive ? 'Robot Dipilih' : (isOwned && item.category === 'outfit' ? 'Pakai Kostum' : (isOwned && item.category === 'robot' ? 'Pilih Robot' : (isOwned ? 'Sudah Dimiliki (Cek Ransel)' : 'Beli Sekarang')))}
                  </button>
                `}
              </div>
            </div>
          `;
        }).join('');

        grid.querySelectorAll('[data-buy-eat]').forEach(btn => {
          btn.addEventListener('click', () => {
            const it = this.catalog.find(x => x.id === btn.getAttribute('data-buy-eat'));
            if (!it) return;
            if (GameState.cash < it.price) {
              showToast('Saldo Rupiah tidak cukup!', 'wallet');
              return;
            }
            GameState.cash -= it.price;
            if (this.app.life) this.app.life.onPurchase(it);
            this.consumeFoodItem(it);
            document.getElementById('modal-shop')?.classList.add('hidden');
            GameState.paused = false;
            this.app.updateHUD();
          });
        });

        grid.querySelectorAll('[data-buy-store]').forEach(btn => {
          btn.addEventListener('click', () => {
            const it = this.catalog.find(x => x.id === btn.getAttribute('data-buy-store'));
            if (!it) return;
            if (GameState.cash < it.price) {
              showToast('Saldo Rupiah tidak cukup!', 'wallet');
              return;
            }
            GameState.cash -= it.price;
            GameState.foodInventory[it.id] = (GameState.foodInventory[it.id] || 0) + 1;
            if (this.app.life) this.app.life.onPurchase(it);
            this.app.sound.playPickup();
            showToast(`${it.name} disimpan ke Ransel!`, 'backpack');
            this.renderShop();
            this.app.updateHUD();
          });
        });

        grid.querySelectorAll('[data-buy-item]').forEach(btn => {
          btn.addEventListener('click', () => {
            const it = this.catalog.find(x => x.id === btn.getAttribute('data-buy-item'));
            if (!it) return;
            if (it.category === 'arsenal') {
              const err = this.app.arsenal.buy(it.id);
              if (err) { showToast(err, 'alert'); return; }
              this.app.sound.playPickup();
              showToast(`${it.name} masuk Ransel.`, 'backpack');
              this.renderShop(); this.app.updateHUD(); return;
            }
            if (it.category === 'outfit') {
              const result = window.NgabragHeroCatalog.buyOutfit(GameState, it.id);
              if (!result.ok) { showToast(result.reason, 'wallet'); return; }
              this._equipOutfit(it.id);
              if (!result.alreadyOwned) this.app.sound.playPickup();
              showToast(result.alreadyOwned ? `${it.name} dipakai kembali!` : `${it.name} dibeli & dipakai!`, 'shirt');
              this.renderShop();
              return;
            }
            if (it.category === 'robot') {
              if (!GameState.ownedItems.has(it.id)) {
                if (GameState.cash < it.price) { showToast('Saldo belum cukup untuk membeli robot!', 'wallet'); return; }
                GameState.cash -= it.price;
                GameState.ownedItems.add(it.id);
                this.app.sound.playPickup();
                this.app.story?.record('robot-purchased');
              }
              this.app.robot?.select(it.id);
              this.app.updateHUD();
              this.renderShop();
              showToast(`${it.name} dipilih. Tutup Toko lalu tekan ROBOT atau tombol T untuk berubah.`, 'shield');
              return;
            }
            if (it.category === 'vehicle' && it.vehSpec) {
              if (!this.app.business?.buyVehicle(it)) { showToast('Saldo kurang atau kendaraan sudah dimiliki. Cek Aset & Usaha.', 'wallet'); return; }
              this.app.sound.playPickup();
              showToast(`${it.name} masuk Garasi. Ambil di Bengkel Cikarang atau rumah milikmu.`, it.icon);
              this.renderShop();
              return;
            }
            if (it.category === 'tool' && GameState.ownedItems.has(it.id)) {
              showToast('Alat ini sudah kamu miliki!', it.icon);
              return;
            }
            if (it.equipKey && GameState.ownedItems.has(it.id)) {
              document.getElementById('modal-shop')?.classList.add('hidden');
              this.openRansel();
              return;
            }
            if (GameState.cash < it.price) {
              showToast('Saldo Rupiah tidak cukup!', 'wallet');
              return;
            }
            GameState.cash -= it.price;
            this.app.sound.playPickup();

            if (it.category === 'tool') {
              GameState.ownedItems.add(it.id);
              if (this.app.life) this.app.life.onPurchase(it);
              showToast(`${it.name} dibeli! ${it.desc}`, it.icon);
              this.renderShop();
            } else if (it.equipKey) {
              GameState.ownedItems.add(it.id);
              GameState.equipped[it.equipKey] = true;
              CharacterRigFactory.applyAppearance(this.app.hero.rig);
              this.app.updateGearBadge();
              showToast(`${it.name} dibeli & dipasang!`, it.icon);
              this.renderShop();
            }
            this.app.updateHUD();
          });
        });
      }

      consumeFoodItem(item) {
        const before = GameState.health;
        this.app.survival && root.NgabragSurvival.consume(GameState, item);
        GameState.health = Math.min(100, GameState.health + item.hpGain);
        GameState.nitro = Math.min(100, GameState.nitro + (item.nitroGain || 0));
        if (this.app.extras && item.category === 'food') this.app.extras.onEat(item);
        if (item.category === 'medicine') {
          this.app.sound.playPickup();
        } else if (item.consumeType === 'drink') {
          this.app.sound.playDrinkSip();
        } else {
          this.app.sound.playEatCrunch();
        }
        this.app.hero.startConsumeAnimation(item.consumeType);
        if (item.statBoost) Object.keys(item.statBoost).forEach(k => GameStats.add(k, item.statBoost[k] * 2));
        this.app.progress?.save();
        const restored = Math.round(GameState.health - before);
        if (restored > 0 && this.app.playerHints) this.app.playerHints.noteHeal(restored);
        else if (!this.app.playerHints) {
          showToast(`${item.category === 'medicine' ? 'Menggunakan' : 'Menikmati'} ${item.name}! Darah +${restored}%`, item.icon);
        }
      }

      openRansel() {
        GameState.paused = true;
        document.getElementById('modal-ransel')?.classList.remove('hidden');
        this.renderRansel();
      }

      renderRansel() {
        const status = document.getElementById('ransel-survival-status');
        if (status && GameState.survival) {
          const needs = [['Kenyang','satiety'],['Hidrasi','hydration'],['Istirahat','rest']];
          status.innerHTML = needs.map(([label,key]) => {
            const n = Math.round(GameState.survival[key]);
            return `<div class="min-w-0"><div class="text-[10px] text-slate-300">${label}</div><div class="text-sm font-black ${n<35?'text-amber-300':'text-emerald-300'}">${n}%</div><div class="h-1 rounded bg-slate-700 overflow-hidden"><div class="h-full ${n<35?'bg-amber-400':'bg-emerald-400'}" style="width:${n}%"></div></div></div>`;
          }).join('');
        }
        const eqNames = [];
        if (GameState.equipped.gloves) eqNames.push('Sarung Tinju');
        if (GameState.equipped.backpack) eqNames.push('Ransel Touring');
        if (GameState.equipped.glasses) eqNames.push('Kacamata Hitam');
        if (GameState.equipped.mask) eqNames.push('Masker Touring');
        if (GameState.equipped.blaster) eqNames.push('Blaster Energi');
        const sumEl = document.getElementById('ransel-equipped-summary');
        if (sumEl) sumEl.textContent = eqNames.length ? eqNames.join(', ') : 'Tangan Kosong';

        const foodGrid = document.getElementById('ransel-food-grid');
        if (foodGrid) {
          const foods = this.catalog.filter(c => (c.category === 'food' || c.category === 'medicine') && (GameState.foodInventory[c.id] || 0) > 0);
          if (!foods.length) {
            foodGrid.innerHTML = `<div class="col-span-full text-xs text-slate-400 bg-slate-900/60 rounded-2xl p-4 border border-white/10">Belum ada bekal atau obat. Beli makanan di Warteg/Indomart atau obat di RS Bekasi Sehat.</div>`;
          } else {
            foodGrid.innerHTML = foods.map(f => `
              <div class="bg-slate-900/85 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-black text-white truncate">${f.name} (x${GameState.foodInventory[f.id]})</div>
                  <div class="text-[11px] text-slate-400">+${f.hpGain}% Darah • +${f.nitroGain || 0}% Stamina</div>
                  <div class="text-[10px] text-emerald-300">${root.NgabragSurvival?.description(f) || ''}</div>
                </div>
                <button type="button" data-use-food="${f.id}" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0">
                  ${f.category === 'medicine' ? 'Gunakan' : 'Santap'}
                </button>
              </div>
            `).join('');
            foodGrid.querySelectorAll('[data-use-food]').forEach(b => {
              b.addEventListener('click', () => {
                const id = b.getAttribute('data-use-food');
                const item = this.catalog.find(x => x.id === id);
                if (!item || !GameState.foodInventory[id]) return;
                GameState.foodInventory[id]--;
                this.consumeFoodItem(item);
                document.getElementById('modal-ransel')?.classList.add('hidden');
                GameState.paused = false;
                this.app.updateHUD();
              });
            });
          }
        }

        const arsenalGrid = document.getElementById('ransel-arsenal-grid');
        if (arsenalGrid && root.NgabragArsenal && this.app.arsenal) {
          const A = root.NgabragArsenal;
          const available = A.items.filter(it => it.kind === 'weapon' ? GameState.ownedItems.has(it.id) : A.count(GameState,it.id)>0 || GameState.arsenal.selected===it.id);
          arsenalGrid.innerHTML = available.length ? available.map(it => {
            const active = GameState.arsenal.selected === it.id;
            const qty = it.kind === 'weapon' ? '' : ` · x${A.count(GameState,it.id)}`;
            const action = it.label ? `<button type="button" data-ars-equip="${it.id}" class="px-3 py-2 rounded-lg font-bold text-xs ${active?'bg-slate-700 text-white':'bg-amber-400 text-slate-950'}">${active?'Simpan':'Pilih'}</button>` : it.kind === 'utility' ? `<button type="button" data-ars-use="${it.id}" class="px-3 py-2 rounded-lg bg-emerald-400 text-slate-950 text-xs font-bold">Pakai</button>` : '';
            return `<div class="rounded-xl bg-slate-800/75 border border-white/10 p-2.5 flex justify-between items-center gap-2"><div class="min-w-0"><div class="text-xs font-bold text-white">${it.name}${qty}</div><div class="text-[10px] text-slate-300">${it.desc}</div></div>${action}</div>`;
          }).join('') : '<p class="text-xs text-slate-400">Belum memiliki senjata atau alat baru. Buka Toko → Senjata & Alat.</p>';
          arsenalGrid.querySelectorAll('[data-ars-equip]').forEach(b=>b.addEventListener('click',()=>{
            const id=b.getAttribute('data-ars-equip');
            if(!this.app.arsenal.equip(GameState.arsenal.selected===id?null:id)) showToast('Item tidak tersedia atau gagal disimpan.','alert');
            this.renderRansel(); this.app.updateHUD();
          }));
          arsenalGrid.querySelectorAll('[data-ars-use]').forEach(b=>b.addEventListener('click',()=>{
            const id=b.getAttribute('data-ars-use');const err=this.app.arsenal.useUtility(id);
            showToast(err||'Alat berhasil digunakan.',err?'alert':'check');this.renderRansel();
          }));
        }

        const gearGrid = document.getElementById('ransel-items-grid');
        if (gearGrid) {
          const gears = this.catalog.filter(c => c.category === 'gear' && GameState.ownedItems.has(c.id));
          const outfits = this.catalog.filter(c => c.category === 'outfit' && GameState.ownedItems.has(c.id));
          const tools = this.catalog.filter(c => c.category === 'tool' && GameState.ownedItems.has(c.id));
          const robots = this.catalog.filter(c => c.category === 'robot' && GameState.ownedItems.has(c.id));
          if (!gears.length && !outfits.length && !tools.length && !robots.length) {
            gearGrid.innerHTML = `<div class="col-span-full text-xs text-slate-400 bg-slate-900/60 rounded-2xl p-4 border border-white/10">Belum ada perlengkapan tambahan. Kunjungi Toko Bekasi–Karawang!</div>`;
          } else {
            gearGrid.innerHTML = gears.map(g => {
              const active = Boolean(GameState.equipped[g.equipKey]);
              return `
                <div class="bg-slate-900/85 border ${active ? 'border-emerald-400/50' : 'border-white/10'} rounded-2xl p-3 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-xs font-black text-white truncate">${g.name}</div>
                    <div class="text-[11px] text-slate-400 truncate">${g.desc}</div>
                  </div>
                  <button type="button" data-toggle-gear="${g.equipKey}" class="px-3 py-1.5 rounded-xl font-black text-xs shrink-0 ${
                    active ? 'bg-rose-500/25 text-rose-300 border border-rose-400/40' : 'bg-emerald-500 text-slate-950'
                  }">
                    ${active ? 'Lepas' : 'Pasang'}
                  </button>
                </div>
              `;
            }).concat(outfits.map(item => `
              <div class="bg-slate-900/85 border ${GameState.activeOutfit === item.id ? 'border-emerald-400/50' : 'border-white/10'} rounded-2xl p-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-black text-white truncate">${window.NgabragUIIcons?.svg('palette') || ''} ${item.name}</div>
                  <div class="text-[11px] text-slate-400 truncate">Kostum tersimpan · Bisa dipakai kapan saja</div>
                </div>
                <button type="button" data-equip-outfit="${item.id}" class="px-3 py-1.5 rounded-xl font-black text-xs shrink-0 ${GameState.activeOutfit === item.id ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500 text-slate-950'}">
                  ${GameState.activeOutfit === item.id ? 'Dipakai' : 'Pakai'}
                </button>
              </div>
            `)).concat(robots.map(item => `
              <div class="bg-slate-900/85 border ${GameState.activeRobot === item.id ? 'border-cyan-400/50' : 'border-white/10'} rounded-2xl p-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-black text-white truncate">${GameIcons.svg('shield', 'w-4 h-4 inline-block')} ${item.name}</div>
                  <div class="text-[11px] text-slate-400">Robot terkoleksi · Aktifkan dari tombol ROBOT (T)</div>
                </div>
                <button type="button" data-equip-robot="${item.id}" class="px-3 py-1.5 rounded-xl text-xs font-black ${GameState.activeRobot === item.id ? 'bg-cyan-500/25 text-cyan-200' : 'bg-amber-500 text-slate-950'}">${GameState.activeRobot === item.id ? 'Dipilih' : 'Pilih'}</button>
              </div>
            `)).concat(tools.map(item => `
              <div class="bg-slate-900/85 border border-white/10 rounded-2xl p-3 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-xs font-black text-white truncate">${window.NgabragUIIcons?.svg('toolbox') || ''} ${item.name}</div>
                  <div class="text-[11px] text-slate-400">${item.desc}${root.NgabragSurvival?.description(item) ? ' · ' + root.NgabragSurvival.description(item) : ''}</div>
                </div>
                <span class="px-3 py-1.5 text-[11px] font-bold text-emerald-300">Dimiliki</span>
              </div>
            `)).join('');
            gearGrid.querySelectorAll('[data-toggle-gear]').forEach(b => {
              b.addEventListener('click', () => {
                const key = b.getAttribute('data-toggle-gear');
                GameState.equipped[key] = !GameState.equipped[key];
                CharacterRigFactory.applyAppearance(this.app.hero.rig);
                this.app.updateGearBadge();
                this.renderRansel();
              });
            });
            gearGrid.querySelectorAll('[data-equip-outfit]').forEach(b => {
              b.addEventListener('click', () => {
                const item = this.catalog.find(c => c.id === b.getAttribute('data-equip-outfit'));
                if (!item || !this._equipOutfit(item.id)) return;
                showToast(`${item.name} dipakai!`, 'shirt');
                this.renderRansel();
              });
            });
            gearGrid.querySelectorAll('[data-equip-robot]').forEach(b => {
              b.addEventListener('click', () => {
                const id = b.getAttribute('data-equip-robot');
                if (!GameState.ownedItems.has(id)) return;
                this.app.robot?.select(id);
                showToast('Robot dipilih. Tekan ROBOT atau T saat bermain.', 'shield');
                this.renderRansel();
              });
            });
          }
        }
      }

      _initCustomizerPreview() {
        const canvas = document.getElementById('preview-canvas');
        if (!canvas || !window.THREE) return;
        this.prevScene = new THREE.Scene();
        this.prevScene.background = new THREE.Color(0x0f172a);
        this.prevCamera = new THREE.PerspectiveCamera(42, canvas.width / canvas.height, 0.1, 20);
        this.prevCamera.position.set(0, 1.35, 3.1);
        this.prevCamera.lookAt(0, 1.0, 0);

        this.prevRenderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.prevRenderer.setSize(canvas.width, canvas.height, false);

        const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.2);
        const dir = new THREE.DirectionalLight(0xfef3c7, 1.2);
        dir.position.set(2, 4, 3);
        this.prevScene.add(hemi, dir);

        const stage = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.95, 0.12, 24),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.4 })
        );
        stage.position.y = -0.06;
        this.prevScene.add(stage);

        this.prevRig = CharacterRigFactory.createRig(GameState.appearance, GameState.equipped);
        this.prevScene.add(this.prevRig.root);
        this.prevYaw = 0.25;

        let dragging = false;
        let lx = 0;
        canvas.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; });
        window.addEventListener('pointermove', e => {
          if (!dragging) return;
          this.prevYaw += (e.clientX - lx) * 0.015;
          lx = e.clientX;
          this.renderPreview();
        });
        window.addEventListener('pointerup', () => { dragging = false; });

        document.getElementById('btn-prev-front')?.addEventListener('click', () => { this.prevYaw = 0; this.renderPreview(); });
        document.getElementById('btn-prev-side')?.addEventListener('click', () => { this.prevYaw = Math.PI * 0.5; this.renderPreview(); });
        document.getElementById('btn-prev-back')?.addEventListener('click', () => { this.prevYaw = Math.PI; this.renderPreview(); });
      }

      renderPreview() {
        if (!this.prevRenderer || !this.prevRig) return;
        CharacterRigFactory.applyAppearance(this.prevRig, this.customAppearance, this.customEquipment);
        if (this.app.extras) {
          this.app.extras.applyPhysique(this.prevRig, true, {
            muscle: this.app.extras.m,
            fat: this.app.extras.f,
            tier: this.app.extras.tier ?? 0,
            appearance: this.customAppearance
          });
        }
        this.prevRig.root.rotation.y = this.prevYaw;
        this.prevRenderer.render(this.prevScene, this.prevCamera);
      }

      openCustomizer(heroName = GameState.heroName) {
        this.customAppearance = { ...GameState.appearance };
        this.customEquipment = { ...GameState.equipped };
        this.customCombatStyle = GameState.combatStyle || 'tinju';
        GameState.paused = true;
        document.getElementById('modal-customize')?.classList.remove('hidden');
        const nameInp = document.getElementById('custom-hero-name');
        if (nameInp) nameInp.value = heroName;
        this._renderCustomizerControls();
      }

      _renderCustomizerControls() {
        const appearance = this.customAppearance;
        const equipped = this.customEquipment;
        const renderChoiceGroup = (elId, list, currentVal, onPick) => {
          const wrap = document.getElementById(elId);
          if (!wrap) return;
          wrap.innerHTML = list.map(opt => `
            <button type="button" data-val="${opt.id}" class="py-2 px-2.5 rounded-xl text-[11px] font-bold border transition ${
              currentVal === opt.id
                ? 'bg-purple-500/25 border-purple-400 text-purple-200'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }">${opt.icon ? window.NgabragUIIcons?.svg(opt.icon) || '' : ''} ${opt.label}</button>
          `).join('');
          wrap.querySelectorAll('button').forEach(b => {
            b.addEventListener('click', () => {
              onPick(b.getAttribute('data-val'));
              this._renderCustomizerControls();
            });
          });
        };

        renderChoiceGroup('hair-options', [
          { id: 'hair_short', label: 'Pendek Rapi' },
          { id: 'hair_spiky', label: 'Spiky Gaul' },
          { id: 'hair_cap', label: 'Topi Bekasi–Karawang' },
          { id: 'hair_helmet', label: 'Helm Fullface' }
        ], appearance.hair, v => { appearance.hair = v; });

        renderChoiceGroup('top-options', [
          { id: 'top_kaos', label: 'Kaos Santai' },
          { id: 'top_jaket', label: 'Jaket Touring' },
          { id: 'top_batik', label: 'Batik Karawang' },
          { id: 'top_hoodie', label: 'Hoodie Bekasi' }
        ], appearance.top, v => { appearance.top = v; });

        renderChoiceGroup('pants-options', [
          { id: 'pants_jeans', label: 'Jeans Slim' },
          { id: 'pants_cargo', label: 'Cargo Bekasi–Karawang' },
          { id: 'pants_shorts', label: 'Celana Pendek' },
          { id: 'pants_training', label: 'Training Sport' }
        ], appearance.pants, v => { appearance.pants = v; });

        renderChoiceGroup('custom-combat-styles',
          (window.NgabragHeroCatalog?.styles || []).map(s => ({ id: s.id, label: s.name, icon: s.icon })),
          this.customCombatStyle, v => { this.customCombatStyle = v; });

        const accWrap = document.getElementById('acc-options');
        if (accWrap) {
          const accList = [
            { key: 'gloves', label: 'Sarung Tinju' },
            { key: 'backpack', label: 'Ransel' },
            { key: 'glasses', label: 'Kacamata' },
            { key: 'mask', label: 'Masker' },
            { key: 'blaster', label: 'Blaster' }
          ];
          accWrap.innerHTML = accList.map(a => `
            <button type="button" data-akey="${a.key}" ${GameState.ownedItems.has('gear_' + a.key) ? '' : 'disabled'} class="py-2 px-2.5 rounded-xl text-[11px] font-bold border transition ${
              !GameState.ownedItems.has('gear_' + a.key) ? 'bg-slate-950 border-slate-800 text-slate-500 cursor-not-allowed' :
              equipped[a.key]
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }">${a.label}: ${!GameState.ownedItems.has('gear_' + a.key) ? (window.NgabragUIIcons?.svg('lock') || '') + ' Beli di Toko' : (equipped[a.key] ? 'ON' : 'OFF')}</button>
          `).join('');
          accWrap.querySelectorAll('button').forEach(b => {
            b.addEventListener('click', () => {
              const k = b.getAttribute('data-akey');
              equipped[k] = !equipped[k];
              this._renderCustomizerControls();
            });
          });
        }

        const bindColor = (id, key) => {
          const inp = document.getElementById(id);
          if (!inp) return;
          inp.value = appearance[key];
          inp.oninput = () => {
            appearance[key] = inp.value;
            this.renderPreview();
          };
        };
        bindColor('color-shirt', 'shirtColor');
        bindColor('color-pants', 'pantsColor');
        bindColor('color-shoes', 'shoesColor');
        bindColor('color-skin', 'skinColor');

        const physique = document.getElementById('custom-physique-summary');
        if (physique) {
          const muscle = clamp((Number(GameState.physique?.muscleXP) || 0) / 48, 0, 1);
          const fat = clamp(GameState.fat || 0, 0, 1);
          physique.textContent = `Massa otot ${Math.round(muscle * 100)}% · Lemak ${Math.round(fat * 100)}%. Otot berkembang lewat latihan; makanan dan kardio memengaruhi bentuk tubuh. Kostum dan postur terlihat oleh pemain lain.`;
        }

        this.renderPreview();
      }
    }


      return ShopAndRanselController;
    }
  });
})(window);
