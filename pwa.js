'use strict';

(() => {
  if (!window.isSecureContext || !/^https?:$/.test(location.protocol) || window.top !== window) return;

  const installButton = document.getElementById('pwa-install');
  const installRow = document.getElementById('pwa-install-row');
  const offlineStatus = document.getElementById('pwa-status');
  const installHelp = document.getElementById('pwa-help');
  const helpText = document.getElementById('pwa-help-text');
  const closeButton = document.getElementById('pwa-help-close');
  const startScreen = document.getElementById('start-screen');
  const appleTouch = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const phoneOrTablet = appleTouch || /Android|Mobile/i.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)');
  const isInstalledWindow = () => standalone.matches || navigator.standalone === true;
  const preference = 'ngabrag-pwa-install:' + new URL('./', location.href).pathname;
  const manualInstructions = appleTouch
    ? 'Di Safari, ketuk Bagikan, pilih Tambah ke Layar Utama, aktifkan Buka sebagai App Web jika tersedia, lalu ketuk Tambah.'
    : 'Buka menu browser, lalu pilih Instal aplikasi atau Tambahkan ke layar utama.';

  let saved = null;
  let pendingInstall = null;
  let busy = false;
  let offerTimer;
  try { saved = localStorage.getItem(preference); } catch {}

  function remember(value) {
    if (saved === 'installed' && value !== 'installed' && !pendingInstall) return;
    saved = value;
    try { localStorage.setItem(preference, value); } catch {}
  }

  const promptButton = document.createElement('button');
  promptButton.type = 'button';
  promptButton.className = closeButton.className;
  promptButton.textContent = 'Instal Sekarang';
  closeButton.className = 'rounded-xl border border-slate-600 px-4 py-2 text-sm font-bold text-slate-200';
  const actions = document.createElement('div');
  actions.className = 'flex flex-wrap justify-end gap-2';
  closeButton.before(actions);
  actions.append(closeButton, promptButton);

  const title = installHelp.querySelector('h2');
  title.id = 'pwa-help-title';
  installHelp.setAttribute('aria-labelledby', title.id);
  installHelp.setAttribute('aria-describedby', helpText.id);
  installRow.classList.remove('hidden');

  function syncButton() {
    const available = !isInstalledWindow() && (saved !== 'installed' || Boolean(pendingInstall));
    installButton.classList.toggle('hidden', !available);
  }

  function openOffer(canPrompt) {
    helpText.textContent = canPrompt
      ? 'Tambahkan NGABRAG ke layar utama HP agar bisa dibuka langsung dari ikonnya.'
      : manualInstructions;
    promptButton.hidden = !canPrompt;
    closeButton.textContent = canPrompt || appleTouch ? 'Nanti' : 'Tutup';
    if (!installHelp.open) installHelp.showModal();
  }

  function showFirstVisitOffer() {
    clearTimeout(offerTimer);
    if (!phoneOrTablet || saved || isInstalledWindow() || !navigator.onLine ||
        new URLSearchParams(location.search).has('room') || (!appleTouch && !pendingInstall)) return;

    offerTimer = setTimeout(() => {
      if (saved || isInstalledWindow() || !navigator.onLine || startScreen.classList.contains('hidden') ||
          document.querySelector('dialog[open], #modal-customize:not(.hidden)') ||
          document.activeElement?.matches('input, textarea')) return;
      remember('seen');
      openOffer(Boolean(pendingInstall));
    }, 850);
  }

  async function requestInstall() {
    if (busy || isInstalledWindow()) return;
    const event = pendingInstall;
    if (!event) {
      remember('seen');
      openOffer(false);
      return;
    }
    remember('seen');
    pendingInstall = null;
    if (installHelp.open) installHelp.close();
    busy = true;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice?.outcome === 'accepted') remember('installed');
    } catch (error) {
      console.warn('Dialog instalasi tidak tersedia:', error);
      if (!startScreen.classList.contains('hidden')) openOffer(false);
    } finally {
      busy = false;
      syncButton();
    }
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    if (isInstalledWindow()) return;
    pendingInstall = event;
    syncButton();
    showFirstVisitOffer();
  });

  function onInstalled() {
    clearTimeout(offerTimer);
    pendingInstall = null;
    remember('installed');
    if (installHelp.open) installHelp.close();
    syncButton();
  }
  window.addEventListener('appinstalled', onInstalled);
  standalone.addEventListener?.('change', () => {
    if (isInstalledWindow()) onInstalled();
    else syncButton();
  });
  if (isInstalledWindow()) onInstalled();
  else syncButton();

  installButton.addEventListener('click', requestInstall);
  promptButton.addEventListener('click', requestInstall);
  closeButton.addEventListener('click', () => installHelp.close());
  if (document.readyState === 'complete') showFirstVisitOffer();
  else window.addEventListener('load', showFirstVisitOffer, { once: true });

  if ('serviceWorker' in navigator) {
    const serviceWorker = navigator.serviceWorker;
    const pageRelease = document.querySelector('meta[name="ngabrag-release"]')?.content;
    const reloadMarker = 'ngabrag-pwa-reload:' + new URL('./', location.href).pathname;
    let registration;
    let updatePending = false;
    let reloading = false;
    let activating = false;
    let targetRelease = null;
    let lastCheck = 0;

    function safeToApply() {
      // Assets are prefetched while Hero is playing, but a live 3D/multiplayer
      // session must not suddenly reload or run mixed JS releases.
      return !document.hidden && !startScreen.classList.contains('hidden') &&
        !document.querySelector('dialog[open], #modal-customize:not(.hidden)') &&
        !document.activeElement?.matches('input, textarea');
    }

    function reloadSavedGame() {
      if (!updatePending || reloading || !safeToApply() || registration?.waiting) return;
      const progress = window.ngabragApp?.progress;
      if (progress && !progress.save()) {
        offlineStatus.textContent = 'Pembaruan tersedia, tetapi progres gagal disimpan. Periksa ruang penyimpanan HP.';
        return;
      }
      // A half-deployed release (new sw.js but stale index.html) must never
      // cause an infinite PWA reload loop on every device.
      try {
        if (targetRelease && sessionStorage.getItem(reloadMarker) === targetRelease) {
          offlineStatus.textContent = 'Versi index.html dan sw.js belum cocok. Periksa file yang diunggah ke hosting.';
          return;
        }
        if (targetRelease) sessionStorage.setItem(reloadMarker, targetRelease);
      } catch {}
      reloading = true;
      offlineStatus.textContent = 'Memuat versi game terbaru tanpa menghapus progres…';
      // Keep ngabrag_save_v1 intact. Only program files are replaced.
      location.reload();
    }

    function activateWhenSafe() {
      if (!updatePending || reloading || !safeToApply()) return;
      const waiting = registration?.waiting;
      if (waiting) {
        if (activating) return;
        const progress = window.ngabragApp?.progress;
        if (progress && !progress.save()) {
          offlineStatus.textContent = 'Pembaruan siap, tetapi progres belum berhasil disimpan.';
          return;
        }
        activating = true;
        offlineStatus.textContent = 'Memasang versi terbaru. Progres Hero tetap tersimpan…';
        waiting.postMessage('ngabrag-activate');
      } else reloadSavedGame();
    }

    function markUpdateReady() {
      updatePending = true;
      offlineStatus.textContent = 'Versi game baru telah diunduh. Berlaku otomatis di halaman awal atau saat dibuka lagi.';
      activateWhenSafe();
    }

    function workerRelease(worker) {
      return new Promise(resolve => {
        if (!worker || !pageRelease || typeof MessageChannel === 'undefined') { resolve(null); return; }
        const channel = new MessageChannel();
        let settled = false;
        const finish = value => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          channel.port1.close();
          resolve(value);
        };
        const timeout = setTimeout(() => finish(null), 1800);
        channel.port1.onmessage = event => finish(typeof event.data === 'string' ? event.data : null);
        try { worker.postMessage('ngabrag-release', [channel.port2]); }
        catch { finish(null); }
      });
    }

    async function checkControllerRelease() {
      const controller = serviceWorker.controller;
      if (!controller || !pageRelease) return;
      const current = await workerRelease(controller);
      if (controller !== serviceWorker.controller) return;
      if (current && current !== pageRelease) {
        targetRelease = current;
        markUpdateReady();
      } else if (current && current === pageRelease) {
        try { sessionStorage.removeItem(reloadMarker); } catch {}
        if (activating) markUpdateReady();
      } else if (activating) markUpdateReady();
    }

    function checkForUpdate() {
      activateWhenSafe();
      if (!registration || !navigator.onLine || Date.now() - lastCheck < 15000) return;
      lastCheck = Date.now();
      registration.update().then(() => {
        if (registration.waiting && serviceWorker.controller) markUpdateReady();
      }).catch(() => {});
    }

    function trackInstalling() {
      const installing = registration?.installing;
      if (!installing) return;
      const onState = () => {
        if (installing.state === 'installed' && serviceWorker.controller) markUpdateReady();
        if (installing.state === 'redundant' && !registration?.waiting) {
          offlineStatus.textContent = 'Pembaruan belum lengkap. Versi sebelumnya tetap bisa dimainkan; periksa koneksi.';
        }
      };
      installing.addEventListener('statechange', onState);
      onState();
    }

    serviceWorker.addEventListener('controllerchange', () => {
      void checkControllerRelease();
    });
    document.addEventListener('visibilitychange', checkForUpdate);
    document.addEventListener('close', activateWhenSafe, true);
    document.addEventListener('focusout', () => { if (updatePending) setTimeout(activateWhenSafe, 0); });
    window.addEventListener('focus', checkForUpdate);
    window.addEventListener('pageshow', checkForUpdate);
    window.addEventListener('online', checkForUpdate);
    // Browser/OS may throttle closed apps. When a PWA wakes up, check again.
    setInterval(checkForUpdate, 45000);

    serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(result => {
        registration = result;
        registration.addEventListener('updatefound', trackInstalling);
        trackInstalling();
        if (registration.waiting && serviceWorker.controller) markUpdateReady();
        void checkControllerRelease();
        checkForUpdate();
        return serviceWorker.ready;
      })
      .then(() => {
        if (!updatePending) offlineStatus.textContent = 'File game siap dimainkan offline.';
        void checkControllerRelease();
      })
      .catch(error => {
        offlineStatus.textContent = 'File offline belum siap. Muat ulang saat terhubung.';
        console.warn('Cache offline NGABRAG:', error);
      });
  }
})();
