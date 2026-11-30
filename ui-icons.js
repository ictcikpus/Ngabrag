/* Ikon SVG ringan untuk seluruh menu game dan gambar pelajaran.
   Tidak ada emoji/font ikon eksternal; gambar tetap konsisten di Android dan PC. */
(() => {
  'use strict';
  const paths = Object.freeze({
    school: '<path d="M3 21V8l9-5 9 5v13"/><path d="M2 21h20M9 21v-7h6v7M8 10h.01M16 10h.01"/><path d="M12 3v5m-2-3h4"/>',
    users: '<path d="M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 20v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    city: '<path d="M2 21h20M4 21V8l6-3v16m4 0V3l7 3v15M6 11h2m-2 4h2m8-8h2m-2 4h2m-2 4h2"/>',
    backpack: '<rect x="4" y="6" width="16" height="16" rx="3"/><path d="M9 6V4a3 3 0 0 1 6 0v2M8 13h8v6H8z"/>',
    play: '<path d="m8 5 11 7-11 7V5Z"/>',
    book: '<path d="M12 6c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v15"/>',
    alphabet: '<path d="m2 20 6-16 6 16M4 15h8M17 4v16M17 4h3a3 3 0 0 1 0 6h-3m0 0h3a4 4 0 0 1 0 8h-3"/>',
    syllables: '<rect x="2" y="5" width="9" height="14" rx="2"/><rect x="13" y="5" width="9" height="14" rx="2"/><path d="M5 10h3m-3 4h3m8-4h3m-3 4h3"/>',
    sentence: '<path d="M4 5h16M4 10h16M4 15h12M4 20h8"/>',
    calculator: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8v4H8zM8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    volume: '<path d="M3 9h4l5-4v14l-5-4H3V9Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
    home: '<path d="m2 11 10-8 10 8v10H2V11Zm7 10v-7h6v7"/>',
    rotate: '<path d="M3 11a9 9 0 1 1 3 7M3 3v8h8"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8 5.8 21.1 7 14.2 2 9.3l6.9-1z"/>',
    question: '<circle cx="12" cy="12" r="10"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2l-1.5 1.2V14m0 4h.01"/>',
    shield: '<path d="M12 2 4 6v6c0 5 3.3 8.2 8 10 4.7-1.8 8-5 8-10V6l-8-4Z"/>',
    fist: '<path d="M5 11V6a2 2 0 0 1 4 0v2-4a2 2 0 0 1 4 0v4-3a2 2 0 0 1 4 0v4a2 2 0 0 1 4 0v5c0 5-3 8-8 8h-2c-4 0-7-3-7-7v-4a2 2 0 0 1 1-2"/>',
    karate: '<circle cx="12" cy="4" r="2"/><path d="m11 7-3 5 4 3 5-4m-6 0 6 5 5-1M9 13l-4 7M12 15l-1 7"/>',
    foot: '<path d="M8 10c-2-1-4 1-4 4v4c0 3 3 4 6 4h5c4 0 6-2 6-5a4 4 0 0 0-4-4H9l-1-3Z"/><circle cx="5" cy="7" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="13" cy="5" r="1"/><circle cx="16" cy="7" r="1"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
    flame: '<path d="M12 22c-5 0-8-3.8-8-8 0-3 1-5.5 4-8 .2 3 1 4 2.5 5.5C11 7 13 4 14 2c3.5 4 6 7.8 6 12 0 4.2-3 8-8 8Z"/><path d="M12 22c-2.3 0-3.5-1.5-3.5-3.5 0-2 1.5-3.5 3.5-5 2 1.5 3.5 3.3 3.5 5S14.3 22 12 22Z"/>',
    wind: '<path d="M3 8h12a3 3 0 1 0-3-3M2 12h18a2 2 0 1 1-2 2M4 17h9a3 3 0 1 1-3 3"/>',
    sword: '<path d="m4 20 4-4m0 0 10-12 2-2-2 7-8 9m-2-2 4 4m-7-7 6 6"/>',
    palette: '<path d="M12 2a10 10 0 0 0-10 10c0 5.5 4.5 10 10 10 2 0 3.1-2 1.8-3.3-.8-.8-.2-2.7 1.5-2.7H18a4 4 0 0 0 4-4A10 10 0 0 0 12 2Z"/><circle cx="7" cy="11" r="1"/><circle cx="10" cy="6" r="1"/><circle cx="16" cy="7" r="1"/><circle cx="18" cy="12" r="1"/>',
    toolbox: '<rect x="2" y="8" width="20" height="13" rx="2"/><path d="M8 8V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3M2 13h20m-12 0v3h4v-3"/>',
    muscle: '<path d="M13 12c3-3 8-1 8 4s-4 6-10 6S2 19 2 16c0-4 2-10 7-13a3 3 0 0 1 4 3c0 2-2 3-4 3"/>',
    apple: '<path d="M12 7c-3-3-9-2-9 5 0 5 4 10 8 9 1-.2 1-.2 2 0 4 1 8-4 8-9 0-7-6-8-9-5Z"/><path d="M12 7c0-3 1-5 4-6m-4 6c-2-3-4-4-7-3"/>',
    orange: '<circle cx="12" cy="13" r="9"/><path d="M12 4c1-2 3-3 6-2-1 3-3 4-6 4"/>',
    fish: '<path d="M3 12c4-8 12-8 16 0-4 8-12 8-16 0Zm16 0 4-6v12l-4-6Z"/><circle cx="9" cy="11" r="1"/><path d="m12 8 2 4-2 4"/>',
    snake: '<path d="M4 20c0-5 10-3 10-8s-10-4-10-8 8-4 8 0v2"/><path d="M12 6h6a3 3 0 0 1 0 6h-1"/><circle cx="18" cy="7" r=".7"/>',
    bird: '<path d="M3 19 11 5l3 6 7 1-8 4-3 5-7-2Z"/><path d="m11 5 2-3m-3 11 8-1"/>',
    ball: '<circle cx="12" cy="12" r="10"/><path d="m8 5 5 1 3 5-4 5-6-2-1-5m11 2 5 3M12 16l1 6M8 5 6 2"/>',
    eyes: '<path d="M2 12c5-7 15-7 20 0-5 7-15 7-20 0Z"/><circle cx="12" cy="12" r="3"/>',
    cow: '<path d="M5 8 2 5m17 3 3-3M6 5l3 2 6 0 3-2v10c0 4-3 6-6 6s-6-2-6-6V5Z"/><path d="M7 11h2m6 0h2"/><ellipse cx="12" cy="16" rx="4" ry="2"/><path d="M10 16h.01m4 0h.01"/>',
    rice: '<path d="M12 22V5m0 10-5-3m5-2 5-3m-5 8 5-3"/><path d="M12 4C9 2 7 2 7 5s2 4 5 4M12 7c3-3 5-4 5-6m-5 11c-4-2-6-2-6-5m6 9c4-2 6-4 6-7"/>',
    candle: '<path d="M8 11h8v10H8V11Zm4-2c-2-2-2-4 0-7 2 3 2 5 0 7Z"/>',
    cap: '<path d="M3 12c0-6 3-9 9-9s9 3 9 9H3Zm0 0c-2 2-1 5 3 5h9c4 0 6-2 6-5"/>',
    milk: '<path d="M8 2h8v4l3 4v12H5V10l3-4V2Zm0 4h8M5 13h14"/>',
    bread: '<path d="M4 8c-2-5 3-8 8-5 5-3 10 0 8 5v13H4V8Z"/><path d="M8 10v8m8-8v8"/>',
    ribbon: '<path d="M12 10C9 5 3 4 3 9s5 5 9 1Zm0 0c3-5 9-6 9-1s-5 5-9 1ZM10 13 7 22l5-3 5 3-3-9"/>',
    table: '<path d="M3 10h18v4H3v-4Zm3 4v8m12-8v8M4 10V6h16v4"/>',
    woman: '<circle cx="12" cy="8" r="4"/><path d="M5 22v-4a7 7 0 0 1 14 0v4M8 5c-1-3 3-5 6-4 4 1 5 3 4 7"/>'
  });
  const colors = Object.freeze({ apple: '#dc2626', orange: '#ea580c', star: '#d97706', fish: '#0284c7',
    snake: '#15803d', bird: '#0f766e', ball: '#2563eb', eyes: '#7c3aed', cow: '#475569',
    rice: '#65a30d', foot: '#a16207', candle: '#d97706', cap: '#1d4ed8', book: '#0f766e',
    milk: '#0284c7', bread: '#b45309', ribbon: '#db2777', table: '#92400e', woman: '#475569' });
  function svg(name, className = 'nui-icon') {
    const path = paths[name] || paths.book;
    const color = colors[name] || 'currentColor';
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }
  function picture(code) {
    const [name, rawCount] = String(code).split(':');
    const names = name === 'blue-ball' ? ['ball'] : name === 'woman-book' ? ['woman', 'book'] : [name];
    const count = Math.max(1, Math.min(10, Number(rawCount) || 1));
    const images = count > 1 ? Array.from({ length: count }, () => svg(names[0], 'nui-picture-item')).join('')
      : names.map(iconName => svg(iconName, 'nui-picture-item')).join('');
    return `<span class="nui-picture-grid${count > 5 ? ' many' : ''}" aria-hidden="true">${images}</span>`;
  }
  window.NgabragUIIcons = Object.freeze({ svg, picture, paths });
})();
