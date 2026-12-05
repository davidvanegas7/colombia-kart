import { track } from '../analytics';
import { CHARACTERS, getCharacter } from '../config/characters';
import { ITEMS, ITEM_LIST, ITEM_TIPS } from '../config/items';
import { CREDIT, PROMOS, promoUrl, type Promo } from '../config/promos';
import { BOT_FILL, MAX_PLAYERS } from '../config/network';
import { getTrack, TRACKS } from '../config/tracks';
import { getVehicle, VEHICLES } from '../config/vehicles';
import type { LobbyMsg, ResultsMsg } from '../net/protocol';
import { cleanRoomCode, ROOM_CODE_LENGTH, roomIdFromCode } from '../net/room-code';
import { cityArt, pilotArt, vehicleArt } from './art';
import { formatTime } from './hud';

export function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

/**
 * Barra de una característica del vehículo. `spread` es cuánto se aparta del Kart (que vale 1) el vehículo
 * más extremo: cada característica tiene su propia escala, porque en velocidad un 2 % ya se nota
 * y en aceleración hace falta un 25 %.
 */
function statBar(label: string, value: number, spread: number): string {
  const pct = Math.round(Math.min(1, Math.max(0.08, 0.5 + ((value - 1) / spread) * 0.42)) * 100);
  return `<span class="stat"><span>${label}</span><span class="bar"><span style="width:${pct}%"></span></span></span>`;
}

function creditHtml(placement: string): string {
  return `<a class="credit" href="${esc(promoUrl(CREDIT.url, placement))}" target="_blank" rel="noopener" data-promo="credit">${esc(CREDIT.text)}</a>`;
}

/** Un proyecto en la sala o en los resultados: con enlace si tiene dirección, y con su frase si la tiene. */
function promoHtml(p: Promo, cls: string, placement: string): string {
  const inner = `<strong>${esc(p.title)}</strong>${p.tagline ? `<span>${esc(p.tagline)}</span>` : ''}`;
  const pc = p.accent ?? p.color;
  if (!p.url) return `<div class="${cls}" style="--pc:${pc}">${inner}</div>`;
  return `<a class="${cls}" href="${esc(promoUrl(p.url, placement, p.id))}" target="_blank" rel="noopener" data-promo="${esc(p.id)}" style="--pc:${pc}">${inner}</a>`;
}

function bindPromoClicks(root: HTMLElement, placement: string): void {
  root.querySelectorAll<HTMLAnchorElement>('[data-promo]').forEach((a) => {
    a.addEventListener('click', () => track('promo_click', { promo: a.dataset.promo ?? '', placement }));
  });
}

function logoHtml(small = false): string {
  return `
    <header class="logo ${small ? 'small' : ''}">
      <h1><span class="l1">Colombia</span> <span class="l2">Kart</span></h1>
      <div class="stripes" aria-hidden="true"><i></i><i></i><i></i></div>
    </header>`;
}

// ------------------------------------------------------------------ poderes

/** Abre la ventana que explica para qué sirve cada poder. */
export function openPowers(): void {
  if (document.querySelector('.modal')) return;
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Poderes');
  modal.innerHTML = `
    <div class="modal-card">
      <header class="modal-head">
        <h2>Poderes</h2>
        <button class="modal-close" aria-label="Cerrar">✕</button>
      </header>
      <div class="modal-body">
        <p class="muted">Pasa por una caja para recibir un poder. Los mejores les salen a los que van atrás.</p>
        <ul class="powers">
          ${ITEM_LIST.map((id) => {
            const item = ITEMS[id];
            return `<li class="power p-${id}">
              <span class="power-icon">${item.icon}${item.charges > 1 ? `<b>×${item.charges}</b>` : ''}</span>
              <div><strong>${esc(item.name)}</strong><p>${esc(item.description)}</p></div>
            </li>`;
          }).join('')}
        </ul>
        <h3>Trucos</h3>
        <ul class="tips">
          ${ITEM_TIPS.map((t) => `<li><strong>${esc(t.title)}:</strong> ${esc(t.text)}</li>`).join('')}
        </ul>
        <button class="btn primary" data-close>Entendido</button>
      </div>
    </div>`;
  const close = () => {
    modal.remove();
    window.removeEventListener('keydown', onKey);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  modal.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target === modal || target.closest('.modal-close') || target.closest('[data-close]')) close();
  });
  window.addEventListener('keydown', onKey);
  document.body.appendChild(modal);
  (modal.querySelector('.modal-close') as HTMLElement).focus();
  track('powers_viewed');
}

// ------------------------------------------------------------------ código de sala

interface JoinDialog {
  /** Código con el que arranca el campo (el que falló, para corregirlo). */
  code?: string;
  error?: string;
  onSubmit: (roomId: string) => void;
}

/** Abre la ventana para entrar a una sala escribiendo su código. */
function openJoin(o: JoinDialog): void {
  if (document.querySelector('.modal')) return;
  const modal = document.createElement('div');
  modal.className = 'modal join';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Unirse a una sala');
  modal.innerHTML = `
    <form class="modal-card" novalidate>
      <header class="modal-head">
        <h2>Unirse a una sala</h2>
        <button type="button" class="modal-close" aria-label="Cerrar">✕</button>
      </header>
      <div class="modal-body">
        <label class="field" for="room-code">Código de la sala</label>
        <input id="room-code" class="code-input" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="characters"
          spellcheck="false" enterkeyhint="go" placeholder="${'·'.repeat(ROOM_CODE_LENGTH)}" value="${esc(cleanRoomCode(o.code ?? ''))}" />
        <p class="muted">Son ${ROOM_CODE_LENGTH} letras y números. Se ven en la pantalla de quien creó la sala.</p>
        ${o.error ? `<p class="error">${esc(o.error)}</p>` : ''}
        <button class="btn primary" type="submit">Entrar</button>
      </div>
    </form>`;
  const form = modal.querySelector('form') as HTMLFormElement;
  const input = modal.querySelector('.code-input') as HTMLInputElement;
  const submit = modal.querySelector('[type=submit]') as HTMLButtonElement;
  const close = () => {
    modal.remove();
    window.removeEventListener('keydown', onKey);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  const refresh = () => {
    // También sirve pegar el enlace entero: se queda solo con el código.
    const code = cleanRoomCode(input.value);
    if (input.value !== code) input.value = code;
    submit.disabled = code.length < ROOM_CODE_LENGTH;
  };
  input.addEventListener('input', () => {
    refresh();
    modal.querySelector('.error')?.remove();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const roomId = roomIdFromCode(input.value);
    if (!roomId) return;
    close();
    o.onSubmit(roomId);
  });
  modal.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target === modal || target.closest('.modal-close')) close();
  });
  window.addEventListener('keydown', onKey);
  document.body.appendChild(modal);
  refresh();
  input.focus();
  input.select();
}

// ------------------------------------------------------------------ portada

export interface HomeOptions {
  name: string;
  charId: string;
  kartId: string;
  /** Sala del enlace de invitación, si se entró por uno. */
  joinId: string | null;
  error?: string;
  /** Código escrito que no funcionó: la ventana del código se abre de nuevo con el error adentro. */
  retryCode?: string;
  onCreate: (name: string, charId: string, kartId: string) => void;
  /** Entra a una sala: la del enlace (`link`) o la del código que escribió (`code`). */
  onJoin: (name: string, charId: string, kartId: string, roomId: string, via: 'link' | 'code') => void;
  /** Se llama cada vez que cambia el piloto o el vehículo, para mostrarlo en 3D. */
  onSelect: (charId: string, kartId: string) => void;
}

export function renderHome(root: HTMLElement, o: HomeOptions): void {
  let charId = getCharacter(o.charId).id;
  let kartId = getVehicle(o.kartId).id;
  const first = getCharacter(charId);
  root.innerHTML = `
    <main class="screen home">
      ${logoHtml()}
      <p class="tagline">Carreras por las ciudades de Colombia. Crea una sala o únete a la de tus amigos.</p>
      <div class="hero-gap" aria-hidden="true"></div>
      <section class="panel">
        <label class="field">Tu nombre
          <input id="name" maxlength="16" autocomplete="nickname" placeholder="Ej. Juana" value="${esc(o.name)}" />
        </label>

        <h2><span class="step">1</span> Elige tu piloto</h2>
        <div class="pilots">
          ${CHARACTERS.map(
            (c) => `
            <button class="pilot ${c.id === charId ? 'selected' : ''}" data-char="${c.id}" style="--c:${c.color};--a:${c.accent}">
              ${pilotArt(c)}
              <strong>${esc(c.name)}</strong>
              <small>${esc(c.city)}</small>
            </button>`,
          ).join('')}
        </div>

        <h2><span class="step">2</span> Elige tu vehículo</h2>
        <div class="vehicles" style="--c:${first.color};--a:${first.accent}">
          ${VEHICLES.map(
            (v) => `
            <button class="vehicle ${v.id === kartId ? 'selected' : ''}" data-kart="${v.id}">
              ${vehicleArt(v.id)}
              <strong>${esc(v.name)}</strong>
              <small>${esc(v.description)}</small>
              <span class="stats">
                ${statBar('Velocidad', v.stats.speed, 0.02)}
                ${statBar('Aceleración', v.stats.accel, 0.28)}
                ${statBar('Giro', v.stats.handling, 0.15)}
              </span>
            </button>`,
          ).join('')}
        </div>

        ${o.error && !o.retryCode ? `<p class="error">${esc(o.error)}</p>` : ''}
        <div class="actions">
          ${
            o.joinId
              ? `<button class="btn primary" id="join">Unirse a la sala</button>
                 <button class="btn ghost" id="code">Tengo otro código</button>
                 <button class="btn ghost" id="create">Crear mi propia sala</button>`
              : `<button class="btn primary" id="create">Crear sala</button>
                 <button class="btn second" id="code">Unirse a sala</button>`
          }
          <button class="btn" id="powers">Ver poderes</button>
        </div>
      </section>
      <footer>${creditHtml('home')}</footer>
    </main>`;

  const nameInput = root.querySelector('#name') as HTMLInputElement;
  const vehicles = root.querySelector('.vehicles') as HTMLElement;
  root.querySelectorAll<HTMLButtonElement>('[data-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      charId = btn.dataset.char as string;
      root.querySelectorAll('.pilot').forEach((el) => el.classList.toggle('selected', el === btn));
      // Los vehículos se pintan con los colores del piloto elegido.
      const c = getCharacter(charId);
      vehicles.style.setProperty('--c', c.color);
      vehicles.style.setProperty('--a', c.accent);
      o.onSelect(charId, kartId);
    });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-kart]').forEach((btn) => {
    btn.addEventListener('click', () => {
      kartId = btn.dataset.kart as string;
      root.querySelectorAll('.vehicle').forEach((el) => el.classList.toggle('selected', el === btn));
      o.onSelect(charId, kartId);
    });
  });
  const name = () => nameInput.value.trim() || 'Jugador';
  const askCode = (code?: string, error?: string) =>
    openJoin({ code, error, onSubmit: (roomId) => o.onJoin(name(), charId, kartId, roomId, 'code') });
  root.querySelector('#create')?.addEventListener('click', () => o.onCreate(name(), charId, kartId));
  root.querySelector('#join')?.addEventListener('click', () => o.joinId && o.onJoin(name(), charId, kartId, o.joinId, 'link'));
  root.querySelector('#code')?.addEventListener('click', () => askCode());
  root.querySelector('#powers')?.addEventListener('click', openPowers);
  bindPromoClicks(root, 'home');
  o.onSelect(charId, kartId);
  if (o.retryCode) askCode(o.retryCode, o.error);
}

export function renderLoading(root: HTMLElement, text: string): void {
  root.innerHTML = `<main class="screen center"><div class="panel center"><div class="spinner"></div><p>${esc(text)}</p></div></main>`;
}

// ------------------------------------------------------------------ sala

/** Un proyecto al azar por visita, para el pie de la sala. */
const LOBBY_PROMO = PROMOS[Math.floor(Math.random() * PROMOS.length)];

export interface LobbyOptions {
  lobby: LobbyMsg;
  myId: string;
  isHost: boolean;
  /** Código para entrar escribiéndolo, sin QR ni enlace. */
  roomCode: string;
  inviteUrl: string;
  qrDataUrl: string;
  onTrack: (id: string) => void;
  onBots: (on: boolean) => void;
  onStart: () => void;
  onExit: () => void;
}

export function renderLobby(root: HTMLElement, o: LobbyOptions): void {
  const { lobby, isHost } = o;
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const promo = LOBBY_PROMO;
  const canShare = typeof navigator.share === 'function';
  // Dirección que se le dicta a alguien para que abra el juego y escriba el código.
  const site = location.host + (location.pathname === '/' ? '' : location.pathname);
  const scroll = root.scrollTop;
  root.innerHTML = `
    <main class="screen lobby">
      ${logoHtml(true)}
      <section class="panel invite">
        <img src="${o.qrDataUrl}" alt="Código QR para unirse a la sala" width="200" height="200" />
        <div>
          <h2>Invita a tus amigos</h2>
          <p>Que escaneen el QR con la cámara del celular, o que abran <b>${esc(site)}</b>, toquen <b>Unirse a sala</b> y escriban este código:</p>
          <button class="room-code" id="copy-code" aria-label="Código de la sala: ${esc(o.roomCode.split('').join(' '))}. Toca para copiarlo.">
            <strong>${esc(o.roomCode)}</strong>
            <small>Toca para copiar</small>
          </button>
          <input class="link" readonly value="${esc(o.inviteUrl)}" />
          <div class="row">
            <button class="btn small" id="copy">Copiar enlace</button>
            ${canShare ? `<button class="btn small" id="share">Compartir</button>` : ''}
          </div>
          ${
            isLocal
              ? `<p class="warn">Estás en <b>localhost</b>: los celulares no podrán abrir este enlace. Abre el juego con la IP de tu red (la que muestra <code>npm run dev</code> como “Network”).</p>`
              : ''
          }
        </div>
      </section>

      <section class="panel">
        <h2>Pista ${isHost ? '' : '<small>(la elige el anfitrión)</small>'}</h2>
        <div class="tracks">
          ${TRACKS.map(
            (t) => `
            <button class="track ${t.id === lobby.trackId ? 'selected' : ''}" data-track="${t.id}" ${isHost ? '' : 'disabled'}
              style="--sky:${t.palette.skyTop};--horizon:${t.palette.skyHorizon};--ground:${(t.terrain.sea && t.palette.water) || t.palette.groundA}">
              ${cityArt(t.id)}
              <span class="track-label"><strong>${esc(t.city)}</strong><small>${esc(t.name)}</small></span>
            </button>`,
          ).join('')}
        </div>
        <p class="muted">${esc(getTrack(lobby.trackId).description)}</p>
        ${
          isHost
            ? `<label class="check"><input type="checkbox" id="bots" ${lobby.bots ? 'checked' : ''} /> Completar con bots hasta ${BOT_FILL} corredores</label>`
            : lobby.bots
              ? `<p class="muted">Con bots</p>`
              : ''
        }
      </section>

      <section class="panel">
        <h2>Jugadores <small>${lobby.players.length}/${MAX_PLAYERS}</small></h2>
        <ul class="players">
          ${lobby.players
            .map((p) => {
              const c = getCharacter(p.charId);
              return `<li><span class="dot" style="background:${c.color};box-shadow:inset 0 0 0 3px ${c.accent}"></span>${esc(p.name)}
                <small>${esc(c.name)} · ${esc(getVehicle(p.kartId).name)}</small>
                ${p.id === lobby.hostId ? '<em>anfitrión</em>' : ''}${p.id === o.myId ? '<em>tú</em>' : ''}</li>`;
            })
            .join('')}
        </ul>
        <div class="actions">
          ${isHost ? `<button class="btn primary" id="start">Iniciar carrera</button>` : `<p class="waiting">Esperando a que el anfitrión inicie la carrera…</p>`}
          <button class="btn" id="powers">Ver poderes</button>
          <button class="btn ghost" id="exit">Salir</button>
        </div>
      </section>

      <footer>
        ${promoHtml(promo, 'promo-strip', 'lobby')}
      </footer>
    </main>`;
  root.scrollTop = scroll;

  const linkInput = root.querySelector('.link') as HTMLInputElement;
  root.querySelector('#copy-code')?.addEventListener('click', async (e) => {
    const hint = (e.currentTarget as HTMLElement).querySelector('small') as HTMLElement;
    try {
      await navigator.clipboard.writeText(o.roomCode);
      hint.textContent = '¡Copiado!';
    } catch {
      hint.textContent = 'Díctalo o escríbelo tal cual';
    }
    track('invite_shared', { method: 'code' });
  });
  root.querySelector('#copy')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    try {
      await navigator.clipboard.writeText(o.inviteUrl);
      btn.textContent = '¡Copiado!';
    } catch {
      linkInput.select();
      btn.textContent = 'Selecciona y copia';
    }
    track('invite_shared', { method: 'copy' });
  });
  root.querySelector('#share')?.addEventListener('click', async () => {
    try {
      await navigator.share({ title: 'Colombia Kart', text: `¡Échate una carrera conmigo en Colombia Kart! Código de la sala: ${o.roomCode}`, url: o.inviteUrl });
      track('invite_shared', { method: 'share' });
    } catch {
      /* el usuario canceló */
    }
  });
  root.querySelectorAll<HTMLButtonElement>('[data-track]').forEach((btn) => {
    btn.addEventListener('click', () => o.onTrack(btn.dataset.track as string));
  });
  root.querySelector('#bots')?.addEventListener('change', (e) => o.onBots((e.target as HTMLInputElement).checked));
  root.querySelector('#start')?.addEventListener('click', () => o.onStart());
  root.querySelector('#powers')?.addEventListener('click', openPowers);
  root.querySelector('#exit')?.addEventListener('click', () => o.onExit());
  bindPromoClicks(root, 'lobby');
}

// ------------------------------------------------------------------ resultados

export interface ResultsOptions {
  results: ResultsMsg;
  myId: string;
  isHost: boolean;
  onLobby: () => void;
  onExit: () => void;
}

export function renderResults(root: HTMLElement, o: ResultsOptions): void {
  const medals = ['🥇', '🥈', '🥉'];
  root.innerHTML = `
    <main class="screen results">
      ${logoHtml(true)}
      <section class="panel">
        <h2>Resultados</h2>
        <ol class="podium">
          ${o.results.rows
            .map((r, i) => {
              const c = getCharacter(r.charId);
              return `<li class="${r.id === o.myId ? 'me' : ''}">
                <span class="pos">${medals[i] ?? i + 1}</span>
                <span class="dot" style="background:${c.color};box-shadow:inset 0 0 0 3px ${c.accent}"></span>
                <span class="name">${esc(r.name)} <small>${r.isBot ? 'bot · ' : ''}${esc(getVehicle(r.kartId).name)}</small></span>
                <span class="time">${r.time !== null ? formatTime(r.time) : '—'}</span>
              </li>`;
            })
            .join('')}
        </ol>
        <div class="actions">
          ${o.isHost ? `<button class="btn primary" id="lobby">Volver a la sala</button>` : `<p class="waiting">Esperando al anfitrión para la revancha…</p>`}
          <button class="btn ghost" id="exit">Salir</button>
        </div>
      </section>
      <section class="panel promos">
        <h2>Conoce también</h2>
        ${PROMOS.map((p) => promoHtml(p, 'promo', 'results')).join('')}
      </section>
      <footer>${creditHtml('results')}</footer>
    </main>`;
  root.querySelector('#lobby')?.addEventListener('click', () => o.onLobby());
  root.querySelector('#exit')?.addEventListener('click', () => o.onExit());
  bindPromoClicks(root, 'results');
}

export function renderWait(root: HTMLElement, onExit: () => void): void {
  root.innerHTML = `
    <main class="screen center">
      <div class="panel center">
        <div class="spinner"></div>
        <h2>Hay una carrera en curso</h2>
        <p>Entrarás en la siguiente. ¡Ya casi!</p>
        <button class="btn ghost" id="exit">Salir</button>
      </div>
    </main>`;
  root.querySelector('#exit')?.addEventListener('click', onExit);
}
