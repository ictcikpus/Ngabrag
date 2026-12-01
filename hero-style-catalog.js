/* Modul mandiri untuk katalog kostum dan aliran bela diri NGABRAG.
 * Kombinasi memakai komponen rig yang sudah didukung sinkronisasi multiplayer.
 */
(function (root) {
  'use strict';

  const outfits = [
    ['pantura_senja', 'Anak Senja Cikarang', 240000, 'hair_cap', 'top_hoodie', 'pants_cargo', '#f97316', '#334155', '#f8fafc'],
    ['biru_laut', 'Penjelajah Laut Biru', 270000, 'hair_short', 'top_jaket', 'pants_jeans', '#0284c7', '#0f172a', '#e2e8f0'],
    ['batik_karang', 'Batik Karawang Emas', 310000, 'hair_short', 'top_batik', 'pants_cargo', '#eab308', '#422006', '#fef3c7'],
    ['hoodie_ninja', 'Hoodie Ninja Malam', 390000, 'hair_spiky', 'top_hoodie', 'pants_training', '#18181b', '#09090b', '#a1a1aa'],
    ['pejuang_merah', 'Pejuang Merah Putih', 440000, 'hair_short', 'top_jaket', 'pants_cargo', '#dc2626', '#f8fafc', '#dc2626'],
    ['petualang_hijau', 'Petualang Hutan Hijau', 365000, 'hair_cap', 'top_jaket', 'pants_cargo', '#166534', '#3f3f46', '#a3e635'],
    ['atlet_ungu', 'Atlet Ungu Kilat', 295000, 'hair_spiky', 'top_kaos', 'pants_training', '#7c3aed', '#1e1b4b', '#f5d0fe'],
    ['skater_mint', 'Skater Mint Bekasi', 335000, 'hair_cap', 'top_hoodie', 'pants_shorts', '#2dd4bf', '#134e4a', '#f1f5f9'],
    ['mekanik_baja', 'Mekanik Baja', 420000, 'hair_helmet', 'top_jaket', 'pants_cargo', '#64748b', '#292524', '#f59e0b'],
    ['pembalap_oranye', 'Pembalap Oranye', 475000, 'hair_helmet', 'top_jaket', 'pants_training', '#ea580c', '#171717', '#fff7ed'],
    ['batik_biru', 'Batik Biru Nusantara', 385000, 'hair_short', 'top_batik', 'pants_jeans', '#2563eb', '#1e293b', '#93c5fd'],
    ['kaos_pelangi', 'Kaos Pelangi Ceria', 255000, 'hair_spiky', 'top_kaos', 'pants_shorts', '#e879f9', '#0891b2', '#fde047'],
    ['penjaga_bumi', 'Penjaga Bumi', 590000, 'hair_cap', 'top_hoodie', 'pants_cargo', '#65a30d', '#365314', '#d9f99d'],
    ['api_bara', 'Kesatria Bara Api', 750000, 'hair_spiky', 'top_jaket', 'pants_cargo', '#b91c1c', '#7c2d12', '#fb923c'],
    ['angin_putih', 'Pengendali Angin', 690000, 'hair_short', 'top_hoodie', 'pants_training', '#e0f2fe', '#7dd3fc', '#38bdf8'],
    ['petir_neon', 'Penjaga Petir Neon', 850000, 'hair_helmet', 'top_jaket', 'pants_training', '#22d3ee', '#1e1b4b', '#facc15'],
    ['urban_emas', 'Raja Urban Emas', 975000, 'hair_spiky', 'top_hoodie', 'pants_jeans', '#facc15', '#0f172a', '#ffffff'],
    ['malam_perak', 'Pendekar Malam Perak', 1050000, 'hair_helmet', 'top_batik', 'pants_cargo', '#d4d4d8', '#27272a', '#e4e4e7'],
    ['batik_royal', 'Batik Royal Ungu', 1200000, 'hair_short', 'top_batik', 'pants_jeans', '#a855f7', '#312e81', '#f5d0fe'],
    ['ksatria_samudra', 'Kesatria Samudra', 1400000, 'hair_helmet', 'top_jaket', 'pants_cargo', '#0ea5e9', '#082f49', '#a5f3fc'],
    ['legenda_pantura', 'Legenda Bekasi–Karawang', 1800000, 'hair_cap', 'top_batik', 'pants_training', '#fbbf24', '#7f1d1d', '#fef08a'],
    ['galaksi_ungu', 'Penjelajah Galaksi', 2300000, 'hair_helmet', 'top_hoodie', 'pants_cargo', '#6d28d9', '#0f172a', '#67e8f9'],
    ['relawan_medis', 'Relawan Garis Depan', 620000, 'hair_cap', 'top_jaket', 'pants_cargo', '#f8fafc', '#0e7490', '#ef4444'],
    ['penyelamat_oranye', 'Tim Penyelamat Karawang', 780000, 'hair_helmet', 'top_jaket', 'pants_cargo', '#f97316', '#1e293b', '#fef08a'],
    ['ranger_hujan', 'Ranger Musim Hujan', 1120000, 'hair_helmet', 'top_hoodie', 'pants_training', '#0f766e', '#164e63', '#5eead4'],
    ['ksatria_sekolah', 'Pendekar Generasi Pintar', 890000, 'hair_short', 'top_batik', 'pants_training', '#38bdf8', '#1e3a8a', '#f8fafc'],
    ['pelindung_bintang', 'Pelindung Bintang', 1550000, 'hair_helmet', 'top_jaket', 'pants_cargo', '#facc15', '#334155', '#f1f5f9'],
    ['senja_kebaikan', 'Cahaya Harapan', 1320000, 'hair_spiky', 'top_hoodie', 'pants_jeans', '#fb7185', '#7c2d12', '#fda4af'],
    ['garuda_merdeka', 'Penjaga Merah Putih', 1950000, 'hair_helmet', 'top_batik', 'pants_cargo', '#e11d48', '#f8fafc', '#fbbf24'],
    ['robotika_sipil', 'Insinyur Robotika', 1750000, 'hair_cap', 'top_jaket', 'pants_cargo', '#0284c7', '#374151', '#22d3ee']
  ].map(([code, name, price, hair, top, pants, shirtColor, pantsColor, shoesColor]) => ({
    id: 'skin_' + code,
    name,
    category: 'outfit',
    price: price * 3,
    icon: 'shirt',
    desc: 'Paket kostum lengkap: rambut/topi, baju, celana & sepatu. Bisa dipakai ulang.',
    look: { hair, top, pants, shirtColor, pantsColor, shoesColor }
  }));

  const styles = [
    { id: 'tinju', name: 'Tinju', icon: 'fist', note: 'Kombinasi pukulan seimbang, cepat dan akurat.', speed: 1, reach: 0, damage: 1, lunge: 1 },
    { id: 'silat', name: 'Pencak Silat', icon: 'karate', note: 'Gerak lincah dan mengalir, jangkauan sedikit lebih jauh.', speed: 1.1, reach: 0.14, damage: 0.92, lunge: 1.12 },
    { id: 'karate', name: 'Karate', icon: 'fist', note: 'Hantaman kuat, tempo lebih terukur.', speed: 0.91, reach: 0.08, damage: 1.13, lunge: 0.96 },
    { id: 'taekwondo', name: 'Taekwondo', icon: 'foot', note: 'Tendangan memutar dengan jangkauan terjauh.', speed: 0.97, reach: 0.34, damage: 0.96, lunge: 1.15 },
    { id: 'muaythai', name: 'Muay Thai', icon: 'muscle', note: 'Serangan dekat bertenaga, butuh tempo sedikit lebih lama.', speed: 0.95, reach: 0.04, damage: 1.09, lunge: 1.03 }
  ];

  // Tiap aliran memakai empat gerakan, bukan sekadar mengubah damage animasi tinju.
  // Format: [jenis gerak, nama, tambahan jangkauan, pengali kekuatan, variasi].
  const styleMoves = {
    tinju: [
      ['punch', 'JAB!', 0, 1, 'jab'], ['punch', 'CROSS!', 0, 1, 'cross'],
      ['punch', 'HOOK!', 0, 1, 'hook'], ['punch', 'UPPERCUT!', 0, 1, 'uppercut']
    ],
    silat: [
      ['palm', 'TEPAK SILAT!', 0.05, 0.94, 'straight'], ['palm', 'TEPIS BALIK!', 0.10, 0.97, 'reverse'],
      ['kick', 'SAPUAN KAKI!', 0.24, 0.92, 'sweep'], ['elbow', 'SIKUT SILAT!', 0, 1.13, 'spin']
    ],
    karate: [
      ['karate', 'OI-ZUKI!', 0.05, 0.98, 'straight'], ['karate', 'GYAKU-ZUKI!', 0.08, 1.04, 'reverse'],
      ['kick', 'MAE-GERI!', 0.28, 1.08, 'front'], ['kick', 'MAWASHI-GERI!', 0.3, 1.15, 'round']
    ],
    taekwondo: [
      ['kick', 'AP-CHAGI!', 0.27, 0.94, 'front'], ['kick', 'DOLLYO-CHAGI!', 0.36, 1.04, 'round'],
      ['kick', 'YEOP-CHAGI!', 0.44, 1.08, 'side'], ['kick', 'DWIT-CHAGI!', 0.46, 1.15, 'spin']
    ],
    muaythai: [
      ['kick', 'TEEP!', 0.23, 0.92, 'front'], ['elbow', 'SIKUT!', -0.14, 1.2, 'reverse'],
      ['knee', 'LUTUT!', -0.05, 1.17, 'straight'], ['kick', 'ROUND KICK!', 0.27, 1.14, 'round']
    ]
  };

  function moveByStyle(styleId, combo = 1) {
    const moves = styleMoves[styleId] || styleMoves.tinju;
    const [kind, label, reach, power, variant] = moves[Math.max(0, Math.min(3, Math.floor(combo) - 1))];
    return { kind, label, reach, power, variant };
  }

  function outfitById(id) { return outfits.find(item => item.id === id) || null; }
  function styleById(id) { return styles.find(style => style.id === id) || styles[0]; }

  function buyOutfit(state, id) {
    const item = outfitById(id);
    if (!item) return { ok: false, reason: 'Kostum tidak ditemukan.' };
    if (state.ownedItems.has(id)) return { ok: true, alreadyOwned: true, item };
    if (!Number.isFinite(state.cash) || state.cash < item.price) {
      return { ok: false, reason: 'Saldo Rupiah tidak cukup!' };
    }
    state.cash -= item.price;
    state.ownedItems.add(id);
    return { ok: true, alreadyOwned: false, item };
  }

  function equipOutfit(state, id) {
    const item = outfitById(id);
    if (!item || !state.ownedItems.has(id)) return false;
    Object.assign(state.appearance, item.look);
    state.activeOutfit = id;
    return true;
  }

  root.NgabragHeroCatalog = Object.freeze({ outfits, styles, moveByStyle, outfitById, styleById, buyOutfit, equipOutfit });
})(typeof window !== 'undefined' ? window : globalThis);
