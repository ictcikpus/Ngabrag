/* NGABRAG modular core — extracted without changing game behavior. */
(function (root) {
  'use strict';
  root.NgabragCoreState = Object.freeze({
    create(isMobileDevice) {
    const GameState = {
      started: false,
      paused: false,
      heroName: 'Kang Raka',
      qualityPreference: 'auto',
      audioEnabled: true,
      timePresetIndex: 0, // 0: Golden Afternoon, 1: Bright Noon, 2: Night Neon
      clock: 16.5, dark: 0, bossKills: 0, cityDamage: {}, invasionChapter: 'forest', cityVictories: 0, brokenRoads: [], groundScars: [],
      storyLog: [], epilogue: { missions: 0, games: 0, repaired: false },
      hospitalPending: false,
      jurus: { training: 0, ibadah: 0, doa: 0, pills: 0, forest: false, selected: null, element: 'listrik', playedDays: 0, lastPlayDay: null, flightEarned: false },
      cameraMode: 0,      // 0: Standard, 1: Wide, 2: Close, 3: First-Person/Hood
      cameraSensitivity: 1.0,
      cameraDistanceMult: 1.0,
      cameraHeightMult: 1.0,
      cameraFov: 60,
      cameraAutoAlign: true,
      cameraInvertY: false,
      touchPreference: 'auto',
      touchUIEnabled: Boolean(isMobileDevice),
      inVehicle: false,
      activeVehicle: null,
      vehicleRole: 'driver', // local seat, never loaded from another Hero's save
      vehicleTransition: null,
      roomTransition: null,
      currentBuilding: null,
      nearestVehicle: null,
      nearestDoor: null,
      nearestServiceZone: null,
      nearestCitizen: null,
      health: 100,
      nitro: 100,
      cash: 300000, // Modal pemain baru; saldo pemain lama dipulihkan dari save.
      activeOutfit: null,
      activeRobot: null, // ID robot yang dimiliki dan dipilih; boleh kosong.
      robotForm: 0, // Wujud saat ini (0=Hero, 1..3=Robot); tidak dipulihkan saat reload.
      earningsDaily: null, // Buku hadiah aktivitas berulang, terpisah dari saldo pemain lama.
      combatStyle: 'tinju',
      radioIndex: 0,
      ownedItems: new Set(['top_kaos']),
      foodInventory: {
        food_warteg: 1,
        food_esteh: 1
      },
      boxingStage: 0,
      stats: { kekuatan: 0, dayaTahan: 0, kelincahan: 0 },
      // Body growth is earned only by actual exercise, not missions, food,
      // purchased stat bonuses or other sources of combat XP.
      physique: { muscleXP: 0 },
      fat: 0,
      gymPassUntil: 0,
      fishCaught: 0,
      boxingWins: 0,
      eduSolved: new Set(),
      appearance: {
        hair: 'hair_short',
        top: 'top_kaos',
        pants: 'pants_jeans',
        shirtColor: '#f59e0b',
        pantsColor: '#1e293b',
        shoesColor: '#f8fafc',
        skinColor: '#c68642'
      },
      equipped: {
        backpack: false,
        gloves: false,
        blaster: false,
        glasses: false,
        mask: false
      }
    };


      return GameState;
    }
  });
})(window);
