const messageLimit = 160;
const historyLimit = 48;
const linesPerSeat = 6;
const tokenPattern = /^[a-f0-9]{24}$/;
const messageIdPattern = /^[a-f0-9]{24}-[a-z0-9]{1,12}$/;
const timeLabel = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
export const cleanChatText = value => String(value || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, messageLimit).replace(/[\uD800-\uDBFF]$/, '').trimEnd();

export function readChatMessages(value, roomStartedAt) {
  const found = [];
  for (let seat = 0; seat < 8; seat++) {
    for (let i = 0; i < linesPerSeat; i++) {
      const item = value?.[seat]?.[i];
      if (!item || !tokenPattern.test(item.token) || !messageIdPattern.test(item.id) || !item.id.startsWith(item.token + '-') ||
          !Number.isFinite(item.at) || item.at < roomStartedAt || typeof item.name !== 'string' || typeof item.text !== 'string') continue;
      const text = cleanChatText(item.text);
      if (text) found.push({ id: item.id, token: item.token, at: item.at, name: item.name.slice(0, 18), text });
    }
  }
  return found.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

export class NgabragRoomChat {
  constructor(multiplayer) {
    this.mp = multiplayer;
    this.resetHistory();
    const id = name => document.getElementById('mp-chat-' + name);
    this.panel = id('panel');
    this.toggle = id('toggle');
    this.form = id('form');
    this.input = id('input');
    this.sendButton = id('send');
    this.log = id('log');
    this.status = id('status');
    this.toggle.addEventListener('click', () => this.panel.hidden ? this.open() : this.close());
    document.getElementById('mp-show-chat').addEventListener('click', () => {
      this.mp.dialog.close();
      this.open();
    });
    id('close').addEventListener('click', () => this.close(true));
    this.form.addEventListener('submit', event => { event.preventDefault(); void this.send(); });
    this.panel.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); this.close(true); }
    });
    this.input.addEventListener('focus', () => this.panel.classList.add('is-typing'));
    this.input.addEventListener('blur', () => this.panel.classList.remove('is-typing'));
  }

  resetHistory() {
    this.messages = new Map();
    this.loaded = false;
    this.unread = 0;
    this.sequence = 0;
    this.lastSend = -Infinity;
    this.sending = null;
    this.notice = '';
  }

  attach(room) {
    this.detach();
    this.room = room;
    this.unsubscribe = this.mp.backend.watch(room.roomPath + '/chat', data => {
      if (this.room !== room) return;
      this.receive(readChatMessages(data, room.startedAt));
    }, () => {
      if (this.room !== room) return;
      this.notice = 'Chat belum tersedia. Periksa Rules Firebase.';
      this.refresh();
    });
    this.refresh();
  }

  detach() {
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.room = null;
    this.close();
    this.resetHistory();
    this.input.value = '';
    this.log.replaceChildren();
    this.refresh();
  }

  open(focus = false) {
    if (!this.room?.ready || this.mp.dialog.open) return false;
    this.mp.app.input.resetMovement();
    this.panel.hidden = false;
    this.unread = 0;
    this.render(true);
    this.refresh();
    if (focus) this.input.focus({ preventScroll: true });
    return true;
  }

  close(restoreFocus = false) {
    this.input.blur();
    this.panel.hidden = true;
    this.panel.classList.remove('is-typing');
    this.refresh();
    if (restoreFocus && !this.toggle.hidden) this.toggle.focus({ preventScroll: true });
  }

  receive(items) {
    const unseen = items.filter(item => !this.messages.has(item.id));
    if (unseen.length) {
      const ordered = [...this.messages.values(), ...unseen].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
      const retained = new Map(ordered.slice(-historyLimit).map(item => [item.id, item]));
      if (this.loaded && this.panel.hidden) {
        this.unread += [...retained.values()].filter(item => !this.messages.has(item.id) && item.token !== this.room.token).length;
      }
      this.messages = retained;
      if (!this.panel.hidden) this.render();
    }
    this.loaded = true;
    this.refresh();
  }

  render(forceBottom = false) {
    const atBottom = this.log.scrollHeight - this.log.scrollTop - this.log.clientHeight < 30;
    const rows = document.createDocumentFragment();
    for (const item of this.messages.values()) {
      const row = document.createElement('li');
      if (item.token === this.room?.token) row.className = 'chat-own';
      const author = document.createElement('strong');
      author.textContent = item.token === this.room?.token ? `${item.name} (Anda)` : item.name;
      const time = document.createElement('time');
      time.className = 'ml-1 text-[9px] text-slate-400';
      time.textContent = timeLabel.format(item.at);
      row.append(author, document.createTextNode(item.text), time);
      rows.append(row);
    }
    this.log.replaceChildren(rows);
    if (atBottom || forceBottom) this.log.scrollTop = this.log.scrollHeight;
  }

  refresh() {
    const room = this.room;
    const ready = Boolean(room?.ready && room.connected && !room.syncing);
    this.toggle.hidden = !room?.ready;
    this.toggle.textContent = this.unread ? `Chat · ${Math.min(this.unread, 99)}` : 'Chat';
    this.toggle.setAttribute('aria-expanded', String(!this.panel.hidden));
    this.sendButton.disabled = !ready || Boolean(this.sending);
    this.status.textContent = !ready ? (room ? 'Menunggu koneksi room…' : '') :
      this.sending ? 'Mengirim…' : this.notice || (!this.messages.size ? 'Belum ada pesan.' : '');
  }

  async send() {
    const room = this.room;
    const original = this.input.value;
    const text = cleanChatText(original);
    if (!room?.connected || room.syncing || !text || this.sending) return;
    if (performance.now() - this.lastSend < 1000) {
      this.notice = 'Tunggu sebentar sebelum mengirim lagi.';
      this.refresh();
      return;
    }
    this.lastSend = performance.now();
    const seq = this.sequence++;
    const sending = this.sending = { room, seq };
    this.notice = '';
    this.refresh();
    const backend = this.mp.backend;
    const path = `${room.roomPath}/chat/${room.seat}/${seq % linesPerSeat}`;
    const name = String(this.mp.state.heroName || 'Hero').trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 18) || 'Hero';
    try {
      const result = await backend.transaction(path, () => ({ id: `${room.token}-${seq.toString(36)}`, token: room.token,
        name, text, at: backend.timestamp() }));
      if (!result.committed) throw new Error('Chat write not committed');
      if (this.room === room && this.input.value === original) this.input.value = '';
    } catch (error) {
      if (this.room === room) {
        this.notice = /permission.denied/i.test(error?.code || error?.message || '')
          ? 'Pesan ditolak. Periksa Rules Firebase atau sambungkan ulang.' : 'Pesan belum terkirim. Coba lagi.';
      }
    } finally {
      if (this.sending === sending) { this.sending = null; this.refresh(); }
    }
  }
}
