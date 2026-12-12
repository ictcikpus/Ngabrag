/* Ekonomi NGABRAG: hadiah aktivitas berulang punya batas harian.
 * Save versi lama tidak diubah; saldo serta barang milik pemain tetap utuh.
 */
(() => {
  'use strict';
  const dailyCaps = Object.freeze({
    study: 45000,
    boxing: 180000,
    minigame: 200000,
    fishing: 60000,
    busking: 25000,
    pickup: 12000,
    mission: 220000,
    rescue: 90000,
    monster: 190000,
    business: 120000
  });

  function earn(state, activity, requested) {
    const nominal = Math.max(0, Math.floor(Number(requested) || 0));
    if (!nominal) return 0;
    const cap = dailyCaps[activity];
    if (!cap) { state.cash += nominal; return nominal; }
    const day = new Date().toLocaleDateString('sv-SE');
    if (!state.earningsDaily || state.earningsDaily.day !== day) {
      state.earningsDaily = { day, amounts: {} };
    }
    const sums = state.earningsDaily.amounts;
    const received = Math.min(nominal, Math.max(0, cap - (Number(sums[activity]) || 0)));
    sums[activity] = (Number(sums[activity]) || 0) + received;
    state.cash += received;
    return received;
  }

  window.NgabragEconomy = Object.freeze({ earn, dailyCaps });
})();
