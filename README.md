# Colombia Kart

**English** · [Español](README.es.md)

**▶ Play it: [colombiakart.davidvanegasdev.com](https://colombiakart.davidvanegasdev.com)**

A kart racing game that runs in the browser, set in Colombian cities. Multiplayer is peer-to-peer: the host's phone runs the room and friends join by scanning a QR code, opening a link or typing the room code. It was built as an advergame, so the billboards along the track show your own projects.

- **Game:** TypeScript + Babylon.js.
- **Multiplayer:** WebRTC through PeerJS. The race never goes through a game server.
- **Server:** only the PeerJS signaling server, which introduces the phones to each other at the start.
- **Races:** 10 racers. Bots fill the seats that players leave empty (`BOT_FILL` in `src/config/network.ts`).

This is a prototype. The in-game text is in Spanish.

| | |
|---|---|
| ![Bogotá: cathedral corner with billboards](docs/screenshots/bogota-cathedral.jpg) | ![Bogotá: bullring corner](docs/screenshots/bogota-bullring.jpg) |
| ![Cartagena: clock tower gate and arrow pads](docs/screenshots/cartagena-clock-tower.jpg) | ![Bogotá: Monserrate church on the hill](docs/screenshots/bogota-monserrate.jpg) |

## Running it

```bash
npm install
npm run dev
```

Vite prints two addresses:

- `Local` (`http://localhost:5199`): to play on the computer.
- `Network` (for example `http://192.168.1.20:5199`): **use this one** so phones on the same Wi-Fi can scan the QR code.

## Controls

| Action | Computer | Phone |
|---|---|---|
| Steer | Arrow keys or WASD | ◀ ▶ (accelerates on its own) |
| Brake | Down arrow or S | **Freno** button |
| Drift | Hold **Shift** (or Z) while turning | Hold **Derrape** while turning |
| Use power-up | Space (or X) | Yellow button |
| Tire as a shield | Hold Space; it is thrown on release | Hold the yellow button; it is thrown on release |
| Throw a tire backward | Release Space while holding the down arrow | Release the yellow button while holding **Freno** |
| Look behind | Hold **C** (or B) | Hold the **Atrás** button |

In development, the **P** key turns on an autopilot, which is handy for testing.
To see how the game looks on a bad connection, type this in the browser console during a race (development only):
`__ckLag = { base: 60, jitter: 50, stallEvery: 3000, stallMs: 300 }`.

### Drifting

Hold the drift button while turning and the kart takes the corner tighter.
The turn builds up gradually, and counter-steering opens it.
If you hold it for a while the sparks change color and you get a mini-turbo on release:

- **blue** sparks (1 s): short mini-turbo;
- **orange** sparks (2.2 s): long mini-turbo.

### Collisions

Two vehicles cannot occupy the same space: they push each other, and the one that hits head-on loses speed.

Where a street passes over a tunnel (Cali), whoever is on the street does not touch whoever is in the tunnel below: karts, tires, oil, item boxes and coins only affect what is on their own level.

While the **chontaduro** is active it works differently: your vehicle keeps going straight and the other one is hit, just as if a tire had struck it (it spins and loses 3 coins).

### Arrow pads on the road

Some stretches have arrows painted on the asphalt. You can tell them apart by color and by where they point:

- **Green, pointing forward:** they give a boost, like a short battery.
- **Red, pointing backward:** they slow you down to less than half speed.

Sometimes they sit side by side and you have to pick the right lane. Bots avoid the red ones (most of the time).
While the chontaduro is active, the red ones do not slow you down.

Where they go, their size, and how much they boost or slow is set in `PAD_LAYOUT` and `PAD`, in `src/game/track.ts`.

### Roadworks

Some stretches have roadwork barriers across the road (orange, with an "OBRA" sign and blinking lights). Touching one is like being hit by a tire: you spin and lose 3 coins. The barrier falls over and stands back up after 7 seconds.

- They come in rows that close part of the road: you have to go through the gap. Cali, which is wider, has more of them.
- With the chontaduro active you knock them down without slowing.
- Bots steer around them.
- Where they go is set in `works`, in each track's entry in `src/config/tracks.ts` (`[part of the race, lane]`). Each row moves itself to the nearest straight stretch.

### Coins

- There are coins on the track (styled after the Colombian 1,000-peso coin). Each one you pick up adds **1**; the maximum is **10**.
- Each coin raises top speed by 1.2%: with 10 you go 12% faster.
- If you get hit (tire, oil, shockwave or roadworks barrier), or lightning strikes you, you lose **3**.
- The **Monedas** power-up gives **2**: when you use it, a coin jumps over your kart and they are added when it lands on you.
- All of this is tuned at the top of `src/config/items.ts`.

### Map, positions and warnings

- The circuit **map** shows where each racer is, using their driver's face; yours has a yellow border.
- The **position list** shows who is in each place.
- If a **red tire** is chasing you or the **golden** one is about to drop on you, a warning stays on screen while it is coming.
- When you get hit, the game says **what hit you and who did it** ("Cóndor's tire hit you", "You drove over …'s oil", "You crashed into the roadworks"), and whatever hit you is seen bouncing off your kart: the tire flies up, the oil splashes, the barrier breaks into planks. Everyone else sees it too.

### Sound

Every track has its own music and everything has its effect: the countdown, power-ups when you get and use them, hits, coins, warnings and the finish. On the **last lap** (or last section) a fanfare plays and the music speeds up to 1.35× without changing pitch.

- The 🔊 button (next to the clock during a race, top right in the menus) turns it off and on; the game remembers it.
- Browsers do not allow any sound until the first tap or key press, so everything starts there.
- The files live in `public/audio` and are generated with ElevenLabs:

```bash
npm run audio
```

  It needs the key in `.env.local` (`ELEVENLABS_API_KEY=...`). It only generates what is missing; to redo something, pass its name (`npm run audio -- cali hit`). The description of each piece of music and each effect is at the top of `scripts/generate-audio.mjs`.
- If a file is missing, that sound simply does not play.

## Drivers and vehicles

They are chosen separately on the home screen:

- **Driver** (6): only changes the look and the colors the vehicle is painted with.
- **Vehicle** (4): changes the shape and the handling.

| Vehicle | Handling |
|---|---|
| Kart | Balanced |
| Chiva | Fastest on straights, slow off the line |
| Yipao | Best acceleration |
| Motocarro | Best turning |

The four are balanced: a clean 3-lap race ends less than 2 seconds apart between the fastest and the slowest, and almost tied when there are hits along the way (the Chiva is a little faster flat out and loses the most each time it has to speed up again). Top speed weighs far more than anything else: 1 % more takes almost a second off a race, so change it in small steps.

On the home screen, the 3D background shows the driver and vehicle you have selected.

## Power-ups

Each player can hold **2 power-ups**. The one in the large circle is used first.

- **Yellow boxes:** give 1 power-up. They are the norm and come in rows of four.
- **Blue double box:** gives 2 power-ups (if both slots are free). It is a rarity: there is only one per track, off to the side, next to the edge of the road.
- If you already hold 2 power-ups, boxes are not used up when you drive through them.
- Rows and the double box are set in `BOX_ROWS` and `DOUBLE_BOXES`, in `src/game/track.ts`.

| Power-up | What it does |
|---|---|
| 🔋 Battery / Battery x3 | A burst of speed. Works the same on and off the road |
| 🛢️ Oil | A slick that spins whoever drives over it |
| 🛞 Tire / Tire x3 | Goes straight. It does not bounce: if it leaves the track it jumps the barrier and is lost |
| 🎯 Red tire | Chases the kart right in front of you |
| 👑 Golden tire | Covered in red spikes. Travels the track hitting anyone in its way; when it reaches the leader it rises, circles them twice, drops on them and releases a shockwave that hits anyone nearby |
| ⚡ Lightning | Strikes everyone else: they lose their stored power-ups and 3 coins, and drive at 60% for 4 seconds |
| Chontaduro | Protection for 7 seconds: no power-up affects you (not lightning, not the golden tire, not its shockwave); grass and red arrows do not slow you down, and when you collide with another vehicle you keep going and the other one is hit. The vehicle flashes through every color inside an energy bubble, which flickers when it is about to run out |
| Coins | A coin jumps over your kart and, when it lands, gives you 2 coins |

- **Protection and lightning:** lightning only affects racers who are not protected. With the chontaduro active you keep your power-ups, your coins and your speed.
- **Protection fruit:** today it is the chontaduro. To swap it for borojó, change the name and the drawing in `src/config/items.ts` (`ITEMS.fruit` and `FRUIT_ICON`).
- **Shield:** a tire held behind the kart stops another tire (plain or red) and is used up. It does not stop the golden tire or its shockwave.
- **Ver poderes:** the home screen and the lobby have a button that opens this same explanation inside the game.

The draw depends on your position and is tuned in the `ITEM_WEIGHTS` table in `src/config/items.ts`.
For example, the racer in first place only gets oil, a tire, a single battery or coins.

## Testing with phones

1. On the computer, open the `Network` address and create a room.
2. Scan the QR code with the phone's camera, connected to the same Wi-Fi. It also works without the QR code: open that same address on the phone, tap **Unirse a sala** (join room) and type the 6-character code shown in the room.
3. To test outside your network, publish the game (see below).

## Where to change things

| What | File |
|---|---|
| Your projects (billboards, start gantry, results, lobby) | `src/config/promos.ts` |
| Drivers: clothes, hat, hairstyle and colors | `src/config/characters.ts` |
| Vehicles and how each one handles | `src/config/vehicles.ts` |
| 3D shape of vehicles and drivers | `src/game/karts3d.ts` |
| Menu drawings (drivers, vehicles, cities) | `src/ui/art.ts` |
| Tracks: layout, climbs and descents, mountains, sea and colors | `src/config/tracks.ts` |
| Power-ups and the draw by position | `src/config/items.ts` |
| Item boxes, coins and arrow pads: where they go | `src/game/track.ts` |
| Buildings and landmarks of each city | `src/game/scenery/` |
| Handling: speed, turning, drift, mini-turbos, collisions | `KART` in `src/game/kart.ts` |
| Signaling and TURN servers, player limit, bots | `src/config/network.ts` and `.env` |
| Analytics (Google Analytics 4) | `src/analytics.ts` and `VITE_GA_ID` in `.env.local` |

In `src/config/promos.ts` each project has its name, colors and logo, and its billboard is painted with them:

- **Logo:** a PNG image with a transparent background inside `public/promos/`. If the image already includes the name, set `logoHasName: true`; if it is only the symbol, the name is written next to it.
- **Colors:** `color` is the billboard background (with `color2`, a gradient), `textColor` is the name and `accent` is used for details.
- **No logo:** the name is written with the typeface given in `font`.
- **Tagline (`tagline`) and address (`url`):** both optional. Without a tagline the logo fills the billboard; without an address the project is listed in the lobby and the results without a link.

There is a group of three billboards at each tight corner (4 corners per track), in the order of the list, and the first project is the one named on the start gantry. Billboard size is set in `buildBoards`, in `src/game/world.ts` (`BW` and `BH`).

Links to your projects carry UTM parameters (`utm_source=colombiakart`, `utm_campaign=<placement>`, `utm_content=<project>`), so you can tell which placement brings visits.

### What you see in each city

Landmarks are placed with the driver's camera in mind:

- **On the outside of the tightest corners** (where the driver is looking on the way in): large, close to the track and with a clear view in front.
- **Spanning the track**, at the end of a straight, so they are seen head-on from far away (the Clock Tower, the footbridge).
- **On a hill**, at the spot where they fit on screen and no ridge hides them (Monserrate, Cristo Rey, the Three Crosses).

As you approach each one, its name shows at the top of the screen (📍) and there is a brown sign next to the track.

| City | Next to the track | In the background |
|---|---|---|
| Bogotá | Cathedral with the statue in the square, brick bullring, red footbridge over the track, La Candelaria houses, red buses, “BOGOTÁ” letters | Monserrate church on the hill, straight ahead on the start straight, with its cable car; tower with lights |
| Cartagena | Clock Tower (karts drive through its arch), the Old Shoes, India Catalina, city walls with sentry boxes, fruit sellers, “CARTAGENA” letters | Castle on the hill, galleon and sailboats, buildings across the bay |
| Medellín | Sculpture square (cat and horse), Pueblito Paisa, flower silletas, “MEDELLÍN” letters | Metrocable (crosses over the track), metro viaduct with a train, needle tower, houses on the hillsides |
| Cali | Belalcázar statue at the lookout, San Antonio chapel, the River Cat and its colorful girlfriends by the river, the Mundialista Tunnel under the River Boulevard, La Ermita, brick bridges, the salsa trumpets, Cayzedo Square with its tall palms and cathedral, Loma de la Cruz, Parque del Perro, blue articulated buses, and the Pascual Guerrero stadium as it is: a closed oval with blue seats, the blue athletics track, the ring of white roof vaults on slanted white columns and the pools next door. You drive in under the stands and finish on the track's straight | Cristo Rey and the Three Crosses on the hills, the tallest tower in the city, houses on the hillsides, the Farallones |

### A one-way route in sections (Cali)

Cali is not a loop: it is a one-way route from the Belalcázar lookout, zigzagging down the hill, along the river and through the Mundialista Tunnel, then along Calle Quinta to the Pascual Guerrero stadium. It is about 3,000 units long, a little over a minute and a half per race. It is split into 3 sections that count as laps: the screen shows "Tramo 2/3" instead of "Vuelta 2/3", a gantry marks the start of each section and the finish line is at the end. Both ends of the road are closed, and whoever has finished brakes on their own inside the stadium.

Everything is set in the track's entry in `src/config/tracks.ts`. Positions along the route are given as control-point numbers (the index in `points`, decimals allowed):

| Setting | What it does |
|---|---|
| `route` | Makes the track a one-way route: the section names and where each one ends (`marks`) |
| `profile` | Extra road height along the route (`[point, height]`), for long climbs and descents such as the hill |
| `tunnels` | Where the road goes underground (`from`, `to`) and how deep; the ramps, walls, roof and portals are built automatically |
| `bridges` | Where the road crosses the river |
| `river` | The river's path, width and depth. It may only cross the track at the bridges |
| `lanes` | Lanes painted on the road (4 in Cali, 2 elsewhere) |
| `narrows` | Stretches with no run-off, barriers right next to the road (inside the stadium) |
| `terrain.flat` | Areas where the ground stays flat, with no hills, to build something large on (the stadium) |

A street may pass over a tunnel (in Cali, near the end, you cross above the tunnel you drove through earlier). Whoever is on the street does not touch whoever is in the tunnel. In tunnels and on bridges the barriers sit right next to the road, and a tire that touches the wall breaks up. The structures are built in `src/game/scenery/structures.ts`.

All four also have everyday neighborhood things: a **Torpel** gas station, **Aros** and **C2** supermarkets, corner shops, yellow taxis and street vendors with umbrellas.
These are made-up names; they are changed in `cityProps` inside `src/game/scenery/common.ts`.

### Where your projects show up

- **Billboards on posts behind the barrier**, on the outside of the tightest corners, with each brand's logo and colors.
- **Start gantry:** a small “presentado por…” line with the first project in the list.
- **Lobby and results:** cards with a link.

## How it is built

```
src/
  config/          editable data (tracks, drivers, power-ups, projects, network)
  game/
    track.ts         track curve, terrain, race position, item boxes, arrow pads
    kart.ts          arcade physics (drift, turbo, collisions) and the bots' autopilot
    karts3d.ts       3D shape of each vehicle and of the drivers
    world.ts         3D scene: terrain, sky, road, barriers, billboards, karts, effects
    materials.ts     materials and textures, drawn in code
    kit.ts           pieces for building the scenery and shadows painted on the ground
    scenery/         landmarks of each city (Bogotá, Cartagena, Medellín, Cali), plus tunnels and bridges
    race-client.ts   a race on one phone: its own physics + drawing what the host sends
    netsmooth.ts     smooth movement for karts and tires whose positions arrive over the network
    showcase.ts      animated background of the menus
    input.ts         keyboard and touch buttons
  net/
    host-room.ts     the room, which runs on the host's phone: power-ups, hits, bots, positions
    link.ts          message channel (WebRTC or local) with disconnect detection
    peer.ts          PeerJS connection
    protocol.ts      messages between phones
    room-code.ts     room code: how it is created and how typed input is cleaned up
  app/
    stage.ts         3D stage shared by the menus and the race
    session.ts       flow of a match (lobby → race → results)
  ui/                screens and HUD
```

The work is split like this:

- **Each phone** moves its own kart and sends its position to the host 20 times per second.
- **The host** decides everything else: which power-up each racer gets, where the tires go, who gets hit and who is in first place.
- **Other karts stay smooth between updates.** Every position travels with its timestamp and speed, so between one update and the next each kart keeps moving on its own, and corrections are blended in gradually (`src/game/netsmooth.ts`). Network hiccups no longer show up as stop-and-go movement.

The host is also a player: it connects to its own room through an in-memory link, so the code is the same for everyone. If you ever want a dedicated server, `HostRoom` can run there almost unchanged.

### About the graphics

- The whole scenery is built in code from simple shapes and textures drawn on the fly: there are no model files, and the only images are the billboard logos. That keeps the game light.
- Physics is flat. Climbs and descents only affect what you see, not the speed.
- Shadows of buildings and trees are painted on the ground, and karts carry a soft shadow underneath. Real-time shadows are not used because they are expensive on phones.

## Publishing it

```bash
npm run build
```

Upload the `dist/` folder to a static host such as Cloudflare Pages, Netlify or Vercel. It must be served over **HTTPS**.

### Measuring visits

The game comes wired to Google Analytics 4. It turns on when the build carries the site's measurement ID:

1. At [analytics.google.com](https://analytics.google.com): **Admin → Create → Property**, and inside it a **web data stream** with the game's address.
2. Copy the **Measurement ID** (it looks like `G-XXXXXXXXXX`) into `.env.local`: `VITE_GA_ID=G-XXXXXXXXXX`.
3. Build and publish again.

With that, Analytics counts visits and shows which **country**, city and device they come from (Reports → Realtime, and User → User attributes). It also receives these moments of the game: room created, room joined (and whether by link or by code), invite shared, race started (with the track and how many are racing), race finished (with the position), click on a project and "view power-ups".

- It is not used for advertising (those features are denied) and the room code is never sent.
- Analytics stores a cookie to tell visitors apart. If the game is promoted in Europe, consent has to be asked before loading it.
- Without `VITE_GA_ID` nothing is loaded or sent.

### Before opening it to the public

- **Your own signaling server.** The public PeerJS server is fine for testing but comes with no guarantees. Run your own:

  ```bash
  npx -p peer peerjs --port 9000
  ```

  Put it behind HTTPS and set `VITE_PEER_HOST` in `.env`.

- **TURN server.** On mobile data many phones cannot connect directly. Use a managed service (Cloudflare, Twilio, Metered) or run `coturn`, and set `VITE_TURN_*` in `.env`. You only pay for the traffic of the players who need it.

## Known limitations of the prototype

- **The host cannot leave.** If they close the app or lock the phone, the room drops for everyone: there is no host migration.
- **Background tabs:** the browser pauses the game when the tab is not visible.
- **Cheating:** each phone reports its own position, so cheating is possible. Since this is an advergame, that was accepted.
- **Bundle size:** about 1.6 MB compressed, almost all of it Babylon.js. It can be reduced by importing only the modules in use.
- **Graphics:** still made of simple shapes. The next visual step is using `.glb` models made in Blender for karts and landmark buildings.
- **Bots do not drift**, do not use the shield and use power-ups at random (the one in first place throws tires backward).
- **Delayed collisions:** each phone computes its own kart's collisions using the position it knows for the others, which arrives a few tenths of a second late. Between players with poor connections it can look imprecise.
