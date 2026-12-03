import { Color3, DynamicTexture, StandardMaterial, Texture, type Scene } from '@babylonjs/core';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function lcg(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * Materiales y texturas del juego. Todo se dibuja por código (sin archivos de imagen),
 * así el juego pesa poco y carga rápido.
 *
 * Las claves de material tienen la forma `[tipo:]#color[@transparencia][!brillo]`:
 *   '#ce1126'           color plano
 *   '#ffffff!0.8'       color que brilla (no depende de la luz)
 *   '#111111@0.85'      color semitransparente
 *   'win:#b5523b'       pared con ventanas, teñida de ese color
 *   'blocks:#d8c49a'    muro de bloques de piedra o ladrillo
 *   'crowd' / 'flag' / 'flowers'   texturas especiales
 *   'shade' / 'blob'               sombras pintadas en el suelo
 */
export class Mats {
  private readonly cache = new Map<string, StandardMaterial>();
  private readonly textures = new Map<string, DynamicTexture>();

  constructor(readonly scene: Scene) {}

  texture(name: string, w: number, h: number, draw: Draw, mip = true): DynamicTexture {
    let t = this.textures.get(name);
    if (!t) {
      t = new DynamicTexture(name, { width: w, height: h }, this.scene, mip);
      draw(t.getContext() as unknown as CanvasRenderingContext2D, w, h);
      t.update();
      t.wrapU = Texture.WRAP_ADDRESSMODE;
      t.wrapV = Texture.WRAP_ADDRESSMODE;
      t.anisotropicFilteringLevel = 4;
      this.textures.set(name, t);
    }
    return t;
  }

  /**
   * Letrero con texto. Devuelve la clave del material, para usarla en las piezas del escenario.
   * @param o.ratio ancho dividido por alto del letrero
   * @param o.bg color de fondo; sin fondo, el letrero es transparente y solo se ven las letras
   * @param o.rainbow cada letra de un color (para los letreros gigantes con el nombre de la ciudad)
   */
  sign(o: { text: string; ratio: number; bg?: string; fg?: string; sub?: string; rainbow?: boolean }): string {
    const key = `sign:${o.text}|${o.sub ?? ''}|${o.bg ?? ''}|${o.fg ?? ''}|${o.ratio}|${o.rainbow ? 1 : 0}`;
    if (this.cache.has(key)) return key;
    const W = 512;
    const H = Math.max(32, Math.round(W / o.ratio));
    const tex = new DynamicTexture(key, { width: W, height: H }, this.scene, true);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
    if (o.bg) {
      ctx.fillStyle = o.bg;
      ctx.fillRect(0, 0, W, H);
    } else {
      ctx.clearRect(0, 0, W, H);
    }
    const font = (px: number, weight = 900) => `${weight} ${px}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
    let px = Math.round(o.sub ? H * 0.5 : H * 0.7);
    ctx.font = font(px);
    const width = ctx.measureText(o.text).width;
    if (width > W * 0.9) {
      px = Math.floor((px * W * 0.9) / width);
      ctx.font = font(px);
    }
    ctx.textBaseline = 'middle';
    const cy = o.sub ? H * 0.38 : H * 0.54;
    if (o.rainbow) {
      const colors = ['#fcd116', '#1d5fd1', '#ce1126', '#2f9e44', '#f97316', '#d6336c'];
      ctx.textAlign = 'left';
      ctx.lineJoin = 'round';
      let x = (W - ctx.measureText(o.text).width) / 2;
      [...o.text].forEach((ch, i) => {
        ctx.lineWidth = px * 0.16;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(ch, x, cy);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillText(ch, x, cy);
        x += ctx.measureText(ch).width;
      });
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = o.fg ?? '#ffffff';
      ctx.fillText(o.text, W / 2, cy);
    }
    if (o.sub) {
      ctx.textAlign = 'center';
      ctx.font = font(Math.round(H * 0.2), 600);
      ctx.fillStyle = o.fg ?? '#ffffff';
      ctx.fillText(o.sub, W / 2, H * 0.78, W * 0.92);
    }
    tex.update();
    const m = new StandardMaterial(`m:${key}`, this.scene);
    m.diffuseTexture = tex;
    m.emissiveColor = new Color3(0.42, 0.42, 0.42);
    m.specularColor = Color3.Black();
    if (!o.bg) {
      tex.hasAlpha = true;
      m.useAlphaFromDiffuseTexture = true;
    }
    this.cache.set(key, m);
    return key;
  }

  register(key: string, mat: StandardMaterial): StandardMaterial {
    this.cache.set(key, mat);
    return mat;
  }

  get(key: string): StandardMaterial {
    const cached = this.cache.get(key);
    if (cached) return cached;

    let rest = key;
    let kind = 'flat';
    const colon = rest.indexOf(':');
    if (colon > 0) {
      kind = rest.slice(0, colon);
      rest = rest.slice(colon + 1);
    } else if (!rest.startsWith('#')) {
      kind = rest;
      rest = '';
    }
    let emissive = 0;
    let alpha = 1;
    const bang = rest.indexOf('!');
    if (bang >= 0) {
      emissive = Number(rest.slice(bang + 1)) || 1;
      rest = rest.slice(0, bang);
    }
    const at = rest.indexOf('@');
    if (at >= 0) {
      alpha = Number(rest.slice(at + 1));
      rest = rest.slice(0, at);
    }
    const color = Color3.FromHexString(rest.startsWith('#') ? rest : '#ffffff');

    const m = new StandardMaterial(`m:${key}`, this.scene);
    m.diffuseColor = color;
    m.specularColor = new Color3(0.06, 0.06, 0.06);
    if (emissive > 0) m.emissiveColor = color.scale(Math.min(1, emissive));
    if (alpha < 1) m.alpha = alpha;

    switch (kind) {
      case 'win':
        m.diffuseTexture = this.windows();
        break;
      case 'blocks':
        m.diffuseTexture = this.blocks();
        break;
      case 'crowd':
        m.diffuseTexture = this.crowd();
        m.backFaceCulling = false;
        m.emissiveColor = new Color3(0.25, 0.25, 0.25);
        break;
      case 'flag':
        m.diffuseTexture = this.flag();
        m.backFaceCulling = false;
        m.emissiveColor = new Color3(0.3, 0.3, 0.3);
        break;
      case 'flowers':
        m.diffuseTexture = this.flowers();
        m.emissiveColor = new Color3(0.2, 0.2, 0.2);
        break;
      case 'shade':
        // Sombra pintada en el suelo.
        m.diffuseColor = Color3.Black();
        m.specularColor = Color3.Black();
        m.disableLighting = true;
        m.alpha = 0.3;
        m.backFaceCulling = false;
        m.zOffset = -3;
        break;
      case 'blob': {
        // Sombra suave bajo los karts y las llantas.
        const tex = this.texture(
          'tex-blob',
          64,
          64,
          (ctx, w, h) => {
            ctx.clearRect(0, 0, w, h);
            const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
            g.addColorStop(0, 'rgba(0,0,0,0.62)');
            g.addColorStop(0.55, 'rgba(0,0,0,0.42)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
          },
          false,
        );
        tex.hasAlpha = true;
        m.diffuseTexture = tex;
        m.useAlphaFromDiffuseTexture = true;
        m.diffuseColor = Color3.Black();
        m.specularColor = Color3.Black();
        m.disableLighting = true;
        m.backFaceCulling = false;
        m.zOffset = -4;
        break;
      }
    }
    this.cache.set(key, m);
    return m;
  }

  /** Pared clara con una cuadrícula de 4 x 4 ventanas. Se tiñe con el color del material. */
  private windows(): DynamicTexture {
    return this.texture('tex-windows', 256, 256, (ctx, w) => {
      const rnd = lcg(11);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, w);
      const cell = w / 4;
      for (let cy = 0; cy < 4; cy++) {
        for (let cx = 0; cx < 4; cx++) {
          const x = cx * cell + 15;
          const y = cy * cell + 12;
          ctx.fillStyle = '#c9cfd8';
          ctx.fillRect(x - 3, y - 3, 40, 46);
          ctx.fillStyle = rnd() < 0.18 ? '#f6e3a1' : '#34425a';
          ctx.fillRect(x, y, 34, 40);
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(x, y, 34, 12);
          ctx.fillStyle = '#c9cfd8';
          ctx.fillRect(x + 16, y, 2, 40);
        }
      }
      // Líneas suaves entre pisos.
      ctx.fillStyle = 'rgba(0,0,0,0.07)';
      for (let cy = 0; cy < 4; cy++) ctx.fillRect(0, cy * cell + cell - 3, w, 3);
    });
  }

  /** Muro de bloques. Se tiñe con el color del material. */
  private blocks(): DynamicTexture {
    return this.texture('tex-blocks', 128, 128, (ctx, w) => {
      const rnd = lcg(5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, w);
      const rowH = 32;
      for (let row = 0; row < 4; row++) {
        const shift = row % 2 === 0 ? 0 : 32;
        for (let col = -1; col < 3; col++) {
          const x = col * 64 + shift;
          ctx.fillStyle = `rgba(0,0,0,${(0.02 + rnd() * 0.1).toFixed(3)})`;
          ctx.fillRect(x, row * rowH, 64, rowH);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(x, row * rowH, 2, rowH);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(0, row * rowH, w, 2);
      }
    });
  }

  private crowd(): DynamicTexture {
    return this.texture('tex-crowd', 256, 128, (ctx, w, h) => {
      const rnd = lcg(23);
      ctx.fillStyle = '#39404d';
      ctx.fillRect(0, 0, w, h);
      const shirts = ['#fcd116', '#fcd116', '#003893', '#ce1126', '#ffffff', '#f6ad55', '#68d391', '#fcd116'];
      const skins = ['#f1c9a5', '#d9a47a', '#a8734c', '#7a4f33'];
      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 22; col++) {
          const x = col * 12 + 6 + (row % 2) * 5;
          const y = row * 21 + 13;
          ctx.fillStyle = shirts[Math.floor(rnd() * shirts.length)];
          ctx.fillRect(x - 4, y, 8, 9);
          ctx.fillStyle = skins[Math.floor(rnd() * skins.length)];
          ctx.beginPath();
          ctx.arc(x, y - 3, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  private flag(): DynamicTexture {
    return this.texture('tex-flag', 96, 64, (ctx, w, h) => {
      ctx.fillStyle = '#fcd116';
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#003893';
      ctx.fillRect(0, h / 2, w, h / 4);
      ctx.fillStyle = '#ce1126';
      ctx.fillRect(0, (h * 3) / 4, w, h / 4);
    });
  }

  private flowers(): DynamicTexture {
    return this.texture('tex-flowers', 128, 128, (ctx, w, h) => {
      const rnd = lcg(41);
      ctx.fillStyle = '#2f7d3a';
      ctx.fillRect(0, 0, w, h);
      const colors = ['#f6c90e', '#e53e3e', '#ed64a6', '#ffffff', '#f6ad55', '#9f7aea'];
      for (let i = 0; i < 150; i++) {
        ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
        ctx.beginPath();
        ctx.arc(rnd() * w, rnd() * h, 3 + rnd() * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}
