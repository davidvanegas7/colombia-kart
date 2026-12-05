#!/usr/bin/env node
/**
 * Genera con ElevenLabs la música de cada pista y los efectos de sonido del juego.
 *
 *   npm run audio                 genera lo que falte
 *   npm run audio -- cali hit     vuelve a generar solo esos (aunque ya existan)
 *   npm run audio -- --sfx        solo efectos      (--music: solo música)
 *
 * Necesita la clave en ELEVENLABS_API_KEY (en el entorno o en .env.local). Cada archivo generado
 * gasta créditos de la cuenta, por eso lo que ya existe no se vuelve a pedir.
 *
 * Para cambiar cómo suena algo, se edita su descripción aquí abajo (en inglés, que es como mejor
 * entiende) y se vuelve a generar ese nombre.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'audio');
const API = 'https://api.elevenlabs.io/v1';

/**
 * Música: una por pista. El nombre es el id de la pista (src/config/tracks.ts).
 * Bogotá y Medellín quedaron intercambiadas respecto a la primera idea (la andina sonaba mejor en Medellín
 * y la de parranda en Bogotá), así que cada descripción ya está con la pista donde suena.
 */
const MUSIC_MS = 80_000;
const MUSIC = {
  bogota:
    'Energetic instrumental kart racing video game theme with festive Colombian parranda flavor: fast strummed guitars, bright brass stabs, modern latin pop beat, punchy synth bass, joyful, catchy, 150 bpm, clean loopable ending',
  cartagena:
    'Upbeat instrumental kart racing video game theme with Caribbean Colombian flavor: cumbia and champeta fusion, accordion, gaita flutes, tambora and alegre drums, bright picked electric guitar riffs, sunny, tropical, energetic, 140 bpm, clean loopable ending',
  medellin:
    'Upbeat instrumental kart racing video game theme with Colombian Andean flavor: fast bambuco and carranga feel, bright tiple and requinto guitars, pan flute melody, driving drums and bass, playful, energetic, catchy, 150 bpm, clean loopable ending',
  cali:
    'High-energy instrumental salsa kart racing video game theme: blazing trumpets and trombones, piano montuno, timbales, congas, cowbell, walking bass, very fast and festive, 200 bpm salsa, catchy brass hook, clean loopable ending',
};

/** Efectos: [descripción, segundos]. Los nombres son los de src/audio/sound.ts. */
const SFX = {
  countdown: ['Single short arcade racing countdown beep, clean sine tone, no reverb', 0.5],
  go: ['Arcade racing start signal: one long bright high-pitched beep with a sparkle, energetic', 1.0],
  item_get: ['Arcade game power-up roulette: quick ascending blips ending in a bright ding', 1.1],
  throw: ['Cartoon whoosh of a rubber tire thrown fast through the air', 0.7],
  turbo: ['Kart turbo boost: short rising engine rev with a rocket whoosh burst', 1.2],
  oil: ['Cartoon wet splat of thick oil spilling on asphalt', 0.8],
  coin: ['Retro arcade coin pickup, single bright metallic ding', 0.5],
  coin_toss: ['A coin flipped into the air, metallic ringing spin sound rising then falling', 0.9],
  hit: ['Cartoon impact: rubbery bonk thud followed by a quick comic spin whirl', 1.0],
  crash: ['Wooden roadwork barrier being smashed by a car, planks cracking and clattering', 1.0],
  bolt: ['Loud lightning strike with a sharp thunder crack, short', 1.4],
  protect: ['Magical power-up activation: rising shimmering synth sweep with a marimba flourish, heroic', 1.4],
  block: ['Metallic shield clang deflecting an object, short', 0.6],
  boost_pad: ['Short futuristic speed boost zip, quickly rising pitch', 0.6],
  slow_pad: ['Descending cartoon slowdown sound, pitch dropping like a deflating tire', 0.8],
  alert: ['Urgent arcade warning alarm, three quick high beeps', 0.8],
  explosion: ['Cartoon shockwave explosion, deep boom with a sparkling tail', 1.3],
  section: ['Short positive checkpoint chime, two bright bell notes ascending', 0.8],
  last_lap: ['Exciting final lap fanfare jingle for an arcade racing game, fast latin brass and snare roll', 2.4],
  finish: ['Victory fanfare for finishing a race, celebratory latin brass, timbales and crowd cheer', 4.0],
};

function apiKey() {
  if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
  for (const file of ['.env.local', '.env']) {
    const path = join(ROOT, file);
    if (!existsSync(path)) continue;
    const line = readFileSync(path, 'utf8').split('\n').find((l) => l.trim().startsWith('ELEVENLABS_API_KEY='));
    if (line) return line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
  }
  return '';
}

async function request(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${text.slice(0, 300)}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith('--'));
const wantSfx = !args.includes('--music');
const wantMusic = !args.includes('--sfx');
const KEY = apiKey();
if (!KEY) {
  console.error('Falta la clave: pon ELEVENLABS_API_KEY=tu_clave en el archivo .env.local de esta carpeta.');
  process.exit(1);
}

const jobs = [];
if (wantSfx) {
  for (const [name, [text, seconds]] of Object.entries(SFX)) {
    jobs.push({ name, file: join(OUT, 'sfx', `${name}.mp3`), run: () => request('/sound-generation', { text, duration_seconds: seconds, prompt_influence: 0.5 }) });
  }
}
if (wantMusic) {
  for (const [name, prompt] of Object.entries(MUSIC)) {
    jobs.push({ name, file: join(OUT, 'music', `${name}.mp3`), run: () => request('/music', { prompt, music_length_ms: MUSIC_MS, force_instrumental: true }) });
  }
}

let made = 0;
let failed = 0;
for (const job of jobs) {
  const forced = only.includes(job.name);
  if (only.length > 0 && !forced) continue;
  if (existsSync(job.file) && !forced) {
    console.log(`ya existe   ${job.name}`);
    continue;
  }
  process.stdout.write(`generando   ${job.name} ... `);
  try {
    const audio = await job.run();
    mkdirSync(dirname(job.file), { recursive: true });
    writeFileSync(job.file, audio);
    made++;
    console.log(`${Math.round(audio.length / 1024)} KB`);
  } catch (err) {
    failed++;
    console.log(`falló: ${err.message}`);
  }
}
console.log(`\nListo: ${made} generados, ${failed} con error.`);
process.exit(failed > 0 ? 1 : 0);
