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
    let registration;
    let updatePending = false;
    let reloading = false;
    let lastCheck = 0;

    function reloadAtTitle() {
      if (!updatePending || reloading || document.hidden || startScreen.classList.contains('hidden') ||
          document.querySelector('dialog[open], #modal-customize:not(.hidden)') ||
          document.activeElement?.matches('input, textarea')) return;
      reloading = true;
      location.reload();
    }

    function checkControllerRelease() {
      const controller = serviceWorker.controller;
      if (!controller || !pageRelease) return;
      const channel = new MessageChannel();
      const stop = () => channel.port1.close();
      const timeout = setTimeout(stop, 1800);
      channel.port1.onmessage = event => {
        clearTimeout(timeout);
        stop();
        if (controller !== serviceWorker.controller || typeof event.data !== 'string' || event.data === pageRelease) return;
        updatePending = true;
        offlineStatus.textContent = 'Pembaruan siap. Versi baru dibuka dari halaman awal.';
        reloadAtTitle();
      };
      controller.postMessage('ngabrag-release', [channel.port2]);
    }

    function checkForUpdate() {
      reloadAtTitle();
      if (!registration || !navigator.onLine || document.hidden || Date.now() - lastCheck < 15000) return;
      lastCheck = Date.now();
      registration.update().catch(() => {});
    }

    serviceWorker.addEventListener('controllerchange', checkControllerRelease);
    document.addEventListener('visibilitychange', checkForUpdate);
    document.addEventListener('close', reloadAtTitle, true);
    document.addEventListener('focusout', () => { if (updatePending) setTimeout(reloadAtTitle, 0); });
    window.addEventListener('focus', checkForUpdate);
    window.addEventListener('pageshow', checkForUpdate);
    window.addEventListener('online', checkForUpdate);
    setInterval(checkForUpdate, 60000);

    serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(result => {
        registration = result;
        checkControllerRelease();
        checkForUpdate();
        return serviceWorker.ready;
      })
      .then(() => {
        if (!updatePending) offlineStatus.textContent = 'File game siap dimainkan offline.';
        checkControllerRelease();
      })
      .catch(error => {
        offlineStatus.textContent = 'File offline belum siap. Muat ulang saat terhubung.';
        console.warn('Cache offline NGABRAG:', error);
      });
  }
})();
