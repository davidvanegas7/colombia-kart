# Colombia Kart — prototipo

[English](README.md) · **Español**

**▶ Juega aquí: [colombiakart.davidvanegasdev.com](https://colombiakart.davidvanegasdev.com)**

Juego de karts en el navegador, multijugador P2P y con invitación por QR. Sirve para dar a conocer tus proyectos.

- **Juego:** TypeScript + Babylon.js.
- **Multijugador:** WebRTC con PeerJS. El celular del anfitrión corre la sala; la carrera no pasa por ningún servidor.
- **Servidor:** solo el de señalización de PeerJS, que pone en contacto a los celulares al inicio.
- **Carreras:** de 10 corredores. Los bots completan los puestos que no ocupen jugadores (`BOT_FILL` en `src/config/network.ts`).

## Correrlo

```bash
npm install
npm run dev
```

Vite muestra dos direcciones:

- `Local` (`http://localhost:5199`): para jugar en el computador.
- `Network` (por ejemplo `http://192.168.1.20:5199`): **usa esta** para que los celulares de la misma red Wi-Fi puedan escanear el QR.

## Controles

| Acción | Computador | Celular |
|---|---|---|
| Manejar | Flechas o WASD | ◀ ▶ (acelera solo) |
| Frenar | Flecha abajo o S | Botón **Freno** |
| Derrapar | Mantener **Shift** (o Z) mientras giras | Mantener **Derrape** mientras giras |
| Usar poder | Espacio (o X) | Botón amarillo |
| Llanta como escudo | Mantener Espacio; al soltar, se lanza | Mantener el botón amarillo; al soltar, se lanza |
| Lanzar llanta hacia atrás | Soltar Espacio con flecha abajo presionada | Soltar el botón amarillo con **Freno** presionado |
| Mirar atrás | Mantener **C** (o B) | Mantener el botón **Atrás** |

En desarrollo, la tecla **P** activa un piloto automático, útil para probar.
Para ver cómo se ve el juego con una conexión mala, escribe esto en la consola del navegador durante una carrera (solo en desarrollo):
`__ckLag = { base: 60, jitter: 50, stallEvery: 3000, stallMs: 300 }`.

### Derrape

Mantén el botón de derrape mientras giras: el kart toma la curva más cerrada.
El giro entra poco a poco, y con contravolante se abre.
Si lo sostienes un rato, las chispas cambian de color y al soltar recibes un miniturbo:

- chispas **azules** (1 s): miniturbo corto;
- chispas **naranjas** (2,2 s): miniturbo largo.

### Choques

Dos vehículos no pueden ocupar el mismo espacio: se empujan, y el que llega de frente pierde velocidad.

Con el **chontaduro** activo es distinto: tu vehículo sigue derecho y el otro sale golpeado, igual que si le hubiera pegado una llanta (gira y pierde 3 monedas).

### Flechas de la carretera

En algunos tramos hay flechas pintadas sobre el asfalto. Se distinguen por el color y por hacia dónde apuntan:

- **Verdes, apuntan hacia adelante:** dan un impulso, como una batería corta.
- **Rojas, apuntan al revés:** te frenan a menos de la mitad de la velocidad.

A veces van lado a lado y hay que escoger el carril bueno. Los bots esquivan las rojas (casi siempre).
Con el chontaduro activo, las rojas no te frenan.

Dónde van, su tamaño y qué tanto impulsan o frenan se ajusta en `PAD_LAYOUT` y `PAD`, en `src/game/track.ts`.

### Monedas

- En la pista hay monedas (como la de mil pesos). Cada una que recoges suma **1**; el máximo es **10**.
- Cada moneda sube la velocidad máxima un 1,2 %: con 10 vas un 12 % más rápido.
- Si te golpean (llanta, aceite u onda expansiva) pierdes **3**.
- El poder **Monedas** da **2** al usarlo.
- Todo esto se ajusta al comienzo de `src/config/items.ts`.

### Mapa, posiciones y avisos

- El **mapa** del circuito muestra dónde va cada corredor con la cara de su piloto; el tuyo tiene borde amarillo.
- La **lista de posiciones** muestra quién va en cada puesto.
- Si te persigue una **llanta roja** o te va a caer la **dorada**, aparece una alerta mientras venga.

## Pilotos y vehículos

Se eligen por separado en la portada:

- **Piloto** (6): solo cambia el aspecto y los colores con los que se pinta el vehículo.
- **Vehículo** (4): cambia la forma y cómo maneja.

| Vehículo | Cómo maneja |
|---|---|
| Kart | Equilibrado |
| Chiva | La más rápida en recta, lenta para arrancar |
| Yipao | El que mejor arranca |
| Motocarro | El que mejor gira |

En la portada, el fondo en 3D muestra el piloto y el vehículo que tienes elegidos.

## Poderes

Cada jugador puede guardar **2 poderes**. Se usa primero el del círculo grande.

- **Cajas amarillas:** dan 1 poder. Son lo normal: van en filas de cuatro.
- **Caja azul doble:** da 2 poderes (si tienes los dos espacios libres). Es una rareza: hay una sola por pista, apartada y pegada al borde de la carretera.
- Si ya tienes 2 poderes, las cajas no se gastan al pasar.
- Las filas y la caja doble se ajustan en `BOX_ROWS` y `DOUBLE_BOXES`, en `src/game/track.ts`.

| Poder | Qué hace |
|---|---|
| 🔋 Batería / Batería x3 | Empujón de velocidad. Funciona igual dentro y fuera de la carretera |
| 🛢️ Aceite | Mancha que hace girar a quien la pise |
| 🛞 Llanta / Llanta x3 | Sale derecho. No rebota: si se sale de la pista, salta la barrera y se pierde |
| 🎯 Llanta roja | Persigue al kart que va justo delante |
| 👑 Llanta dorada | Recorre la pista golpeando a quien se cruce; al llegar al líder se eleva, le da dos vueltas, le cae encima y suelta una onda expansiva que golpea a los que estén cerca |

| ⚡ Rayo | Les cae a todos los demás: pierden los poderes guardados y andan al 60 % durante 4 segundos |
| Chontaduro | Protección durante 7 segundos: ningún poder te afecta (ni el rayo, ni la dorada, ni su onda); el pasto y las flechas rojas no te frenan, y al chocar con otro vehículo tú sigues derecho y el otro sale golpeado. El vehículo se ve amarillo, azul y rojo |
| Monedas | Da 2 monedas |

- **Protección y rayo:** el rayo solo afecta a quien no esté protegido. Con el chontaduro activo conservas los poderes y la velocidad.
- **Fruta de la protección:** hoy es el chontaduro. Para cambiarla por borojó se cambian el nombre y el dibujo en `src/config/items.ts` (`ITEMS.fruit` y `FRUIT_ICON`).
- **Escudo:** una llanta sostenida detrás detiene otra llanta (normal o roja) y se gasta. No detiene la dorada ni su onda.
- **Ver poderes:** en la portada y en la sala hay un botón que abre esta misma explicación dentro del juego.

El reparto depende de la posición y se ajusta en la tabla `ITEM_WEIGHTS` de `src/config/items.ts`.
Por ejemplo, quien va primero solo recibe aceite, llanta o un turbo sencillo.

## Probar con celulares

1. En el computador, abre la dirección `Network` y crea una sala.
2. Escanea el QR con la cámara del celular, conectado a la misma Wi-Fi.
3. Para probar fuera de tu red, publica el juego (ver abajo).

## Dónde cambiar cosas

| Qué | Archivo |
|---|---|
| Tus proyectos (vallas, pórtico de salida, resultados, sala) | `src/config/promos.ts` |
| Pilotos: ropa, sombrero, peinado y colores | `src/config/characters.ts` |
| Vehículos y cómo maneja cada uno | `src/config/vehicles.ts` |
| Forma en 3D de vehículos y pilotos | `src/game/karts3d.ts` |
| Dibujos del menú (pilotos, vehículos, ciudades) | `src/ui/art.ts` |
| Pistas: trazado, subidas y bajadas, montañas, mar y colores | `src/config/tracks.ts` |
| Poderes y reparto según la posición | `src/config/items.ts` |
| Cajas de poderes, monedas y flechas de la carretera: dónde van | `src/game/track.ts` |
| Edificios y lugares de cada ciudad | `src/game/scenery/` |
| Manejo: velocidad, giro, derrape, miniturbos, choques | `KART` en `src/game/kart.ts` |
| Servidor de señalización y TURN, máximo de jugadores, bots | `src/config/network.ts` y `.env` |
| Analítica (Plausible, Umami, GA) | `src/analytics.ts` |

En `src/config/promos.ts` cada proyecto tiene su nombre, sus colores y su logo, y la valla se pinta con ellos:

- **Logo:** una imagen PNG con fondo transparente dentro de `public/promos/`. Si la imagen ya trae el nombre escrito se marca `logoHasName: true`; si es solo el símbolo, el nombre se escribe al lado.
- **Colores:** `color` es el fondo de la valla (con `color2`, un degradado), `textColor` el del nombre y `accent` el de los detalles.
- **Sin logo:** se escribe el nombre con el tipo de letra indicado en `font`.
- **Frase (`tagline`) y dirección (`url`):** son opcionales. Sin frase, el logo ocupa toda la valla; sin dirección, el proyecto aparece en la sala y en los resultados sin enlace.

Hay un grupo de tres vallas por cada curva cerrada (4 curvas por pista), en el orden de la lista, y el primer proyecto es el que sale en el arco de salida. El tamaño de las vallas se ajusta en `buildBoards`, en `src/game/world.ts` (`BW` y `BH`).

Los enlaces a tus proyectos llevan parámetros UTM (`utm_source=colombiakart`, `utm_campaign=<lugar>`, `utm_content=<proyecto>`), así sabes qué ubicación trae visitas.

### Lo que se ve en cada ciudad

Los lugares emblemáticos se ubican pensando en lo que alcanza a mostrar la cámara del piloto:

- **En el exterior de las curvas más cerradas** (hacia donde mira el piloto al llegar), grandes, cerca de la pista y con el frente despejado.
- **Cruzando sobre la pista**, al final de una recta, para verlos de frente desde lejos (la Torre del Reloj, el puente peatonal).
- **En un cerro**, en el punto donde caben completos en la pantalla y ninguna loma los tapa (Monserrate).

Al acercarse a cada uno, su nombre aparece arriba en la pantalla (📍) y hay un letrero café junto a la pista.

| Ciudad | Junto a la pista | Al fondo |
|---|---|---|
| Bogotá | Catedral con la estatua en la plaza, plaza de toros de ladrillo, puente peatonal rojo sobre la pista, casas de La Candelaria, buses rojos, letras “BOGOTÁ” | Iglesia de Monserrate en el cerro, de frente en la recta de salida, con su teleférico; torre con luces |
| Cartagena | Torre del Reloj (los karts pasan por su arco), los Zapatos Viejos, la India Catalina, murallas con garitas, vendedoras de fruta, letras “CARTAGENA” | Castillo en el cerro, galeón y veleros, edificios al otro lado de la bahía |
| Medellín | Plaza de las Esculturas (gato y caballo), Pueblito Paisa, silletas de flores, letras “MEDELLÍN” | Metrocable (cruza por encima de la pista), viaducto del metro con tren, torre en punta, casas en las laderas |

En las tres hay además cosas de cualquier barrio: una estación de gasolina **Torpel**, supermercados **Aros** y **C2**, tiendas, taxis amarillos y vendedores con sombrilla.
Son nombres inventados; se cambian en `cityProps` dentro de `src/game/scenery/common.ts`.

### Dónde aparecen tus proyectos

- **Vallas sobre postes, detrás de la barrera**, en el exterior de las curvas más cerradas (hacia donde mira el piloto al llegar a la curva), con el logo y los colores de cada marca.
- **Pórtico de salida:** una línea pequeña de “presentado por…”, con el primer proyecto de la lista.
- **Sala de espera y resultados:** tarjetas con enlace.

## Cómo está armado

```
src/
  config/          datos editables (pistas, personajes, poderes, proyectos, red)
  game/
    track.ts         curva de la pista, relieve, posición en la carrera, cajas de poderes
    kart.ts          física arcade (derrape, turbo, choques) y piloto automático de los bots
    karts3d.ts       forma en 3D de cada vehículo y de los pilotos
    world.ts         escena 3D: terreno, cielo, carretera, barreras, vallas, karts, efectos
    materials.ts     materiales y texturas, dibujados por código
    kit.ts           piezas para armar el escenario y sombras pintadas en el suelo
    scenery/         lugares de cada ciudad (Bogotá, Cartagena, Medellín)
    race-client.ts   carrera en un celular: física propia + dibujo de lo que manda el anfitrión
    netsmooth.ts     movimiento fluido de los karts y llantas cuyas posiciones llegan por la red
    showcase.ts      fondo animado de los menús
    input.ts         teclado y botones táctiles
  net/
    host-room.ts     la sala, que corre en el celular del anfitrión: poderes, golpes, bots, posiciones
    link.ts          canal de mensajes (WebRTC o local) con detección de desconexión
    peer.ts          conexión con PeerJS
    protocol.ts      mensajes entre celulares
  app/
    stage.ts         escenario 3D compartido entre los menús y la carrera
    session.ts       flujo de una partida (sala → carrera → resultados)
  ui/                pantallas y HUD
```

Así se reparte el trabajo:

- **Cada celular** mueve su propio kart y le manda su posición al anfitrión 20 veces por segundo.
- **El anfitrión** decide todo lo demás: qué poder le toca a cada uno, por dónde van las llantas, quién recibe un golpe y quién va primero.
- **Los demás karts se ven fluidos entre una actualización y otra.** Cada posición viaja con su hora y su velocidad, así que entre una y otra cada kart sigue avanzando solo, y las correcciones se hacen poco a poco (`src/game/netsmooth.ts`). Los tropiezos de la red ya no se ven como frenazos y saltos.

El anfitrión también es jugador: se conecta a su propia sala por un enlace en memoria, así que el código es el mismo para todos. Si algún día quieres un servidor dedicado, `HostRoom` puede correr allí casi sin cambios.

### Sobre los gráficos

- Todo el escenario se arma por código con figuras simples y texturas dibujadas en el momento: no hay archivos de modelos, y las únicas imágenes son los logos de las vallas. Así el juego pesa poco.
- La física es plana. Las subidas y bajadas solo afectan lo que se ve, no la velocidad.
- Las sombras de edificios y árboles están pintadas en el suelo, y los karts llevan una sombra suave debajo. No se usan sombras en tiempo real porque en celulares cuestan mucho.

## Publicarlo

```bash
npm run build
```

Sube la carpeta `dist/` a un hosting estático, por ejemplo Cloudflare Pages, Netlify o Vercel. Debe servirse con **HTTPS**.

### Antes de abrirlo al público

- **Servidor de señalización propio.** El servidor público de PeerJS sirve para probar, pero no tiene garantías. Monta el tuyo:

  ```bash
  npx -p peer peerjs --port 9000
  ```

  Ponlo detrás de HTTPS y configura `VITE_PEER_HOST` en `.env`.

- **Servidor TURN.** En datos móviles muchos celulares no logran conectarse directo. Usa un servicio administrado (Cloudflare, Twilio, Metered) o monta `coturn`, y configura `VITE_TURN_*` en `.env`. Solo pagas el tráfico de quienes lo necesitan.

## Limitaciones conocidas del prototipo

- **El anfitrión no puede salir.** Si cierra la app o bloquea el celular, la sala se cae para todos: no hay migración de anfitrión.
- **Pestañas en segundo plano:** el navegador pausa el juego cuando la pestaña no está visible.
- **Trampas:** cada celular reporta su propia posición, así que se podría hacer trampa. Como el juego es publicitario, se aceptó.
- **Peso del juego:** el paquete pesa ~1,6 MB comprimido, casi todo Babylon.js. Se puede bajar importando solo los módulos que se usan.
- **Gráficos:** siguen hechos con figuras simples. El siguiente salto visual es usar modelos `.glb` hechos en Blender para karts y edificios emblemáticos.
- **Los bots no derrapan**, no usan el escudo y usan los poderes al azar (el que va primero lanza las llantas hacia atrás).
- **Choques con retraso:** cada celular calcula los choques de su propio kart con la posición que conoce de los demás, que llega con unas décimas de segundo de retraso. Entre jugadores con mala conexión puede verse impreciso.
