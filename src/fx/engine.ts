import { dishImage } from '../data/dishImages';
import { DishEffect, Liquid, MOZZARELLA, Point, Pour } from '../data/dishEffects';
import { pointer } from '../lib/pointer';
import { COMPOSITE, LIQUID, STEAM, VERT } from './shaders';

/**
 * One WebGL2 canvas serves the whole site. A plate claims it, the canvas moves into that plate, and
 * goes back to the previous owner when the claim is released. Nothing runs while the picture is
 * still: the loop stops as soon as the liquid has set and there is no steam.
 */

export interface FxClaim {
  /** The chef's finishing touch. */
  finish(): void;
  /** The guest's hand in plate coordinates. `down` pours or pulls. */
  hand(x: number, y: number, down: boolean): void;
  leave(): void;
  release(): void;
}

interface Claim {
  host: HTMLElement;
  slug: string;
  effect: DishEffect;
  hiRes: boolean;
  arrival: boolean;
  delay: number;
}

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

interface Program {
  handle: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

interface PourRun {
  pour: Pour;
  t: number;
  duration: number;
  seed: number;
  strength: number;
  last: Point | null;
  dropsDone: number;
  /** Rivulets that already left the edge. */
  drips: { x: number; y: number; start: number; run: number; last: Point }[];
}

interface CheeseRun {
  t: number;
  grab: Point;
  hand: [number, number];
  held: boolean;
  /** Seconds since the strands broke, or -1. */
  snapped: number;
  strands: { a: Point; b: Point; phase: number; weight: number }[];
}

/** The canvas reaches past the plate so that steam can rise over the headline. */
const RECT = [-0.12, -0.42, 1.24, 1.42] as const;
const FULL = [0, 0, 1, 1] as const;
const FILM = 576;
const STEAM_W = 248;
const STEAM_H = 284;
const STEP = 1 / 60;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const rand = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function pourPoint(pour: Pour, u: number, seed: number): Point {
  let x: number;
  let y: number;
  if (pour.shape === 'spiral') {
    const r = 1 - 0.9 * u;
    const a = Math.PI * 2 * pour.turns * u + seed;
    x = Math.cos(a) * r;
    y = Math.sin(a) * r;
  } else {
    x = 2 * u - 1;
    // The hand slows down in the turns, so the ribbon beads there as it does in life.
    const wave = Math.cos(Math.PI * pour.turns * u + seed * 0.2);
    y = wave * Math.sqrt(Math.max(0, 1.08 - x * x)) + 0.05 * Math.sin(u * 31 + seed);
  }
  x *= pour.size[0];
  y *= pour.size[1];
  const a = (pour.angle ?? 0) + (seed > 0 ? 0.5 : 0);
  return [
    pour.center[0] + x * Math.cos(a) - y * Math.sin(a),
    pour.center[1] + x * Math.sin(a) + y * Math.cos(a),
  ];
}

class FxEngine {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private liquidProgram: Program;
  private steamProgram: Program;
  private compositeProgram: Program;
  private film: [Target, Target];
  private steam: [Target, Target];
  private textures = new Map<string, WebGLTexture>();
  private claims: Claim[] = [];
  /** Whose plate the canvas is on. It lags behind the claims by one short fade. */
  private shown: Claim | null = null;
  private handover = 0;
  private dish: WebGLTexture | null = null;
  private pour: PourRun | null = null;
  private cheese: CheeseRun | null = null;
  private settle = 0;
  private hasFilm = false;
  private liquid: Liquid | null = null;
  private streamTo: Point = [0.5, 0.5];
  private streamOn = 0;
  private burst = 0;
  private puff = 0;
  private drinkPour = 0;
  private dust = 0;
  private handAt: [number, number, number, number] = [-9, -9, 0, 0];
  private handPour = false;
  private handLast: Point | null = null;
  private time = 0;
  private steamClock = 0;
  private lastFrame = 0;
  private raf = 0;
  private arrivalTimer = 0;
  private quality = 1;
  private slowFrames = 0;
  /** Average frame time now and before the last cut in resolution, seconds. */
  private pace = STEP;
  private paceBefore = 0;
  private capped = false;
  private resizer: ResizeObserver;
  private stopPointer: () => void;
  private onVisibility = () => this.wake();
  private runs = 0;
  lost = false;

  constructor() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL2 unavailable');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) {
      throw new Error('Half float targets unavailable');
    }
    this.canvas = canvas;
    this.gl = gl;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.className = 'fx-canvas';
    canvas.addEventListener('webglcontextlost', () => {
      this.lost = true;
      this.dispose();
    });

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.liquidProgram = this.program(LIQUID);
    this.steamProgram = this.program(STEAM);
    this.compositeProgram = this.program(COMPOSITE);
    this.film = [this.target(FILM, FILM), this.target(FILM, FILM)];
    this.steam = [this.target(STEAM_W, STEAM_H), this.target(STEAM_W, STEAM_H)];

    this.resizer = new ResizeObserver(() => this.resize());
    this.stopPointer = pointer.subscribe(() => {
      if (this.hasFilm) this.wake();
    });
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private program(fragment: string): Program {
    const gl = this.gl;
    const handle = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('Shader allocation failed');
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(handle, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(handle, 0, 'aPos');
    gl.linkProgram(handle);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      const shaders = gl.getAttachedShaders(handle) ?? [];
      throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join('\n') || 'Program link failed');
    }
    const u: Program['u'] = {};
    const count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(handle, i);
      if (info) u[info.name.replace('[0]', '')] = gl.getUniformLocation(handle, info.name);
    }
    return { handle, u };
  }

  private target(w: number, h: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Half float target incomplete');
    }
    return { tex, fbo, w, h };
  }

  claim(claim: Claim): FxClaim {
    this.claims.push(claim);
    this.passOn();
    const mine = () => this.shown === claim;
    return {
      finish: () => mine() && this.finish(),
      hand: (x, y, down) => mine() && this.hand(x, y, down),
      leave: () => mine() && this.leave(),
      release: () => {
        this.claims = this.claims.filter((c) => c !== claim);
        this.passOn();
      },
    };
  }

  /** Let the last plate's steam and gloss fade before the canvas moves to the next one. */
  private passOn(): void {
    window.clearTimeout(this.handover);
    window.clearTimeout(this.arrivalTimer);
    this.canvas.style.opacity = '0';
    this.handover = window.setTimeout(() => this.activate(), this.shown ? 240 : 0);
  }

  private activate(): void {
    const claim = this.claims[this.claims.length - 1];
    const run = ++this.runs;
    this.resizer.disconnect();
    this.reset();
    this.shown = claim ?? null;
    if (!claim) {
      this.canvas.remove();
      this.stop();
      return;
    }
    claim.host.appendChild(this.canvas);
    this.resizer.observe(claim.host);
    this.load(claim)
      .then((texture) => {
        if (run !== this.runs || this.lost) return;
        this.dish = texture;
        this.resize();
        this.arrivalTimer = window.setTimeout(() => {
          this.canvas.style.opacity = '1';
          const pour = claim.effect.pour;
          if (claim.arrival && pour?.onArrival) this.startPour(pour, 0.86, 0);
          this.wake();
        }, claim.delay);
      })
      .catch(() => {
        // Without the photograph there is nothing to refract. The still plate is a fine fallback.
      });
  }

  private reset(): void {
    const gl = this.gl;
    this.dish = null;
    this.pour = null;
    this.cheese = null;
    this.settle = 0;
    this.hasFilm = false;
    this.streamOn = 0;
    this.burst = 0;
    this.puff = 0;
    this.drinkPour = 0;
    this.dust = 0;
    this.handPour = false;
    this.handLast = null;
    this.handAt = [-9, -9, 0, 0];
    gl.clearColor(0, 0, 0, 0);
    for (const t of [...this.film, ...this.steam]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  private async load(claim: Claim): Promise<WebGLTexture> {
    const url = dishImage(claim.slug, claim.hiRes ? 1024 : 640);
    const cached = this.textures.get(url);
    if (cached) return cached;
    const image = new Image();
    image.src = url;
    await image.decode();
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.textures.set(url, tex);
    if (this.textures.size > 6) {
      const oldest = this.textures.entries().next().value;
      if (oldest && oldest[1] !== this.dish) {
        gl.deleteTexture(oldest[1]);
        this.textures.delete(oldest[0]);
      }
    }
    return tex;
  }

  private resize(): void {
    const claim = this.shown;
    if (!claim) return;
    const size = claim.host.offsetWidth;
    if (!size) return;
    const dpr = Math.min(window.devicePixelRatio || 1, claim.hiRes ? 2 : 1.5) * this.quality;
    const w = Math.round(Math.min(size * RECT[2] * dpr, 1500));
    const h = Math.round((w * RECT[3]) / RECT[2]);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.wake();
  }

  private startPour(pour: Pour, strength: number, seed: number): void {
    this.liquid = pour.liquid;
    this.pour = {
      pour,
      strength,
      seed,
      t: 0,
      duration: { drops: 2.4, dust: 2.6, drip: 3.4, zigzag: 0.9 + pour.turns * 0.24, spiral: 1.1 + pour.turns * 0.34 }[pour.shape],
      last: null,
      dropsDone: 0,
      drips: [],
    };
    this.wake();
  }

  private finish(): void {
    const effect = this.shown?.effect;
    if (!effect || !this.dish) return;
    this.puff = 1;
    if (effect.cheese) this.startCheese(effect.cheese.grab, false);
    else if (effect.drink) {
      this.liquid = effect.drink.stream;
      this.drinkPour = 1.9;
    } else if (effect.pour) this.startPour(effect.pour, 1.05, 1 + Math.random() * 5);
    this.wake();
  }

  private startCheese(grab: Point, held: boolean): void {
    this.liquid = MOZZARELLA;
    const strands = Array.from({ length: 6 }, (_, i) => {
      const spread = (i - 2.5) * 0.026;
      return {
        a: [grab[0] + spread + (rand(i + 1) - 0.5) * 0.014, grab[1] + (rand(i + 9) - 0.5) * 0.05] as Point,
        b: [spread * 0.3 + (rand(i + 4) - 0.5) * 0.01, (rand(i + 7) - 0.5) * 0.02] as Point,
        phase: rand(i + 20) * 6.28,
        weight: 0.6 + rand(i + 31) * 0.75,
      };
    });
    this.cheese = { t: 0, grab, hand: [grab[0], grab[1]], held, snapped: -1, strands };
    this.wake();
  }

  private hand(x: number, y: number, down: boolean): void {
    const effect = this.shown?.effect;
    if (!effect || !this.dish) return;
    const [px, py] = this.handAt;
    if (px > -5) {
      this.handAt[2] = clamp(this.handAt[2] + (x - px) * 4.5, -0.9, 0.9);
      this.handAt[3] = clamp(this.handAt[3] + (y - py) * 4.5, -0.9, 0.9);
    }
    this.handAt[0] = x;
    this.handAt[1] = y;
    const onFood = Math.hypot(x - 0.5, y - 0.5) < 0.42;

    if (effect.cheese) {
      if (down && onFood && !this.cheese) this.startCheese([x, y], true);
      if (this.cheese?.held && this.cheese.snapped < 0) {
        this.cheese.hand = [x, y];
        const pull = Math.hypot(x - this.cheese.grab[0], y - this.cheese.grab[1]);
        if (!down || pull > 0.62) this.cheese.snapped = 0;
      }
    } else if (effect.pour && effect.pour.shape !== 'dust') {
      if (down && !this.handPour) {
        this.liquid = effect.pour.liquid;
        this.pour = null;
        this.handLast = null;
      }
      this.handPour = down && onFood;
    } else if (effect.drink && down) {
      this.burst = Math.min(1, this.burst + 0.05);
    }
    this.wake();
  }

  private leave(): void {
    this.handPour = false;
    this.handLast = null;
    if (this.cheese?.held && this.cheese.snapped < 0) this.cheese.snapped = 0;
    this.handAt = [-9, -9, 0, 0];
  }

  private busy(): boolean {
    const e = this.shown?.effect;
    return Boolean(
      this.dish &&
        e &&
        (e.steam || e.drink || this.pour || this.cheese || this.handPour || this.settle > 0 || this.streamOn > 0.01)
    );
  }

  private wake(): void {
    if (this.raf || this.lost || !this.dish || document.hidden) return;
    this.lastFrame = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  private stop(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private frame = (now: number): void => {
    this.raf = 0;
    if (this.lost || !this.dish || document.hidden) return;
    const raw = this.lastFrame ? (now - this.lastFrame) / 1000 : STEP;
    this.lastFrame = now;
    const dt = Math.min(raw, 0.034);
    this.govern(raw);
    this.time += dt;
    this.simulate(dt);
    this.draw();
    if (this.busy()) this.raf = requestAnimationFrame(this.frame);
  };

  /**
   * Give up resolution, never frame rate. A battery saver caps the whole browser at 30 fps, and no
   * loss of detail can change that: when a smaller picture is not faster, the sharp one returns.
   */
  private govern(raw: number): void {
    if (raw > 0.1 || this.capped) return;
    this.pace += (raw - this.pace) * 0.06;
    this.slowFrames = clamp(this.slowFrames + (raw > 0.0215 ? 1 : -0.6), 0, 60);
    if (this.slowFrames < 45 || this.quality <= 0.5) return;
    this.slowFrames = 0;
    if (this.quality < 1 && this.pace > this.paceBefore * 0.93) {
      this.capped = true;
      this.quality = 1;
    } else {
      this.paceBefore = this.pace;
      this.quality = Math.max(0.5, this.quality * 0.8);
    }
    this.resize();
  }

  private simulate(dt: number): void {
    const effect = this.shown?.effect;
    if (!effect) return;
    const fade = Math.exp(-dt * 7);
    this.handAt[2] *= fade;
    this.handAt[3] *= fade;
    this.puff *= Math.exp(-dt * 0.9);

    let pouring = false;
    if (this.pour) pouring = this.stepPour(this.pour, dt);
    else if (this.handPour && effect.pour) pouring = this.stepHandPour(effect.pour);
    if (this.cheese) this.stepCheese(this.cheese, dt);

    if (this.drinkPour > 0 && effect.drink) {
      this.drinkPour -= dt;
      const [gx, gy, , gh] = effect.drink.glass;
      this.streamTo = [gx, gy - gh * 0.6];
      pouring = this.drinkPour > 0.25;
      this.burst += (1 - this.burst) * (1 - Math.exp(-dt * 3));
    } else {
      this.burst *= Math.exp(-dt * 0.85);
    }
    this.streamOn += ((pouring ? 1 : 0) - this.streamOn) * (1 - Math.exp(-dt * (pouring ? 16 : 11)));

    if (!pouring && !this.cheese && this.settle > 0) {
      this.settle = Math.max(0, this.settle - dt);
      this.filmPass(null, 0, 0, 0.16 * smooth(0, 1.4, this.settle), 1);
    }

    if (effect.steam) {
      this.steamClock = Math.min(this.steamClock + dt, STEP * 2);
      while (this.steamClock >= STEP) {
        this.steamClock -= STEP;
        this.steamPass(effect.steam.source, effect.steam.rate);
      }
    }
  }

  private stepPour(run: PourRun, dt: number): boolean {
    const { pour } = run;
    run.t += dt;
    const u = clamp(run.t / run.duration, 0, 1);
    this.hasFilm = true;
    this.settle = 1.8;
    if (pour.shape === 'drops') {
      const due = Math.floor(u * pour.turns);
      let painted = false;
      while (run.dropsDone < due) {
        const i = run.dropsDone++;
        const a = i * 2.39996 + run.seed;
        const r = 0.72 + 0.32 * rand(i + run.seed);
        const p: Point = [
          pour.center[0] + Math.cos(a) * pour.size[0] * r,
          pour.center[1] + Math.sin(a) * pour.size[1] * r,
        ];
        this.filmPass([p, p], pour.width * (0.7 + 0.9 * rand(i * 3 + 2)), run.strength * 1.35, 0.015, 1);
        this.streamTo = p;
        painted = true;
      }
      if (!painted) this.filmPass(null, 0, 0, 0.015, 1);
      if (u >= 1) this.pour = null;
      return false;
    }
    if (pour.shape === 'drip') return this.stepDrip(run, u);
    if (pour.shape === 'dust') {
      this.dust = 1 - smooth(0.7, 1, u);
      this.filmPass(null, 0, 0, 0, 1, undefined, pour, u * run.strength);
      this.settle = 0;
      if (u >= 1) this.pour = null;
      return false;
    }
    const steps = 4;
    for (let i = 1; i <= steps; i++) {
      const v = clamp((run.t - dt + (dt * i) / steps) / run.duration, 0, 1);
      const eased = v + 0.035 * Math.sin(v * Math.PI * 2 * pour.turns);
      const p = pourPoint(pour, clamp(eased, 0, 1), run.seed);
      // Fast in the middle of a stroke, slow in the turns: the ribbon thins, beads and breaks.
      const speed = Math.abs(Math.sin(Math.PI * pour.turns * v));
      const uneven = 0.5 + 0.28 * Math.sin(v * 47 + run.seed) + 0.22 * Math.sin(v * 113 + 2);
      this.ribbon(
        run.last ?? p,
        p,
        pour.width * (1.24 - 0.36 * speed + 0.24 * uneven),
        run.strength * (0.62 + 0.42 * uneven + 0.2 * (1 - speed))
      );
      run.last = p;
      this.streamTo = p;
    }
    if (u >= 1) this.pour = null;
    return u < 0.985;
  }

  /** Glaze over an edge: the stream walks along it and rivulets run down behind it. */
  private stepDrip(run: PourRun, u: number): boolean {
    const { pour } = run;
    const [x0, y0, x1, y1] = pour.edge ?? [0.3, 0.4, 0.7, 0.4];
    const [least, most] = pour.run ?? [0.06, 0.18];
    const walk = 0.52;
    const at = (v: number): Point => [
      x0 + (x1 - x0) * v,
      y0 + (y1 - y0) * v + 0.006 * Math.sin(v * 23 + run.seed) + 0.004 * Math.sin(v * 61),
    ];
    if (u < walk) {
      const p = at(u / walk);
      this.ribbon(run.last ?? p, p, pour.width * 1.15, run.strength * 0.85);
      run.last = p;
      this.streamTo = p;
      if (run.drips.length < pour.turns && u / walk >= (run.drips.length + 0.35) / pour.turns) {
        const i = run.drips.length;
        const x = p[0] + (rand(i + run.seed) - 0.5) * 0.02;
        run.drips.push({ x, y: p[1], start: run.t, run: least + (most - least) * rand(i * 5 + 3 + run.seed) ** 1.4, last: [x, p[1]] });
      }
    }
    run.drips.forEach((d, i) => {
      const age = run.t - d.start;
      const k = 1 - Math.exp(-age * (1.5 + rand(i + 8)));
      if (k > 0.985) return;
      const y = d.y + d.run * k;
      const to: Point = [d.x + 0.004 * Math.sin(k * 7 + i), y];
      const radius = pour.width * (0.72 + 0.42 * k + 0.25 * rand(i + 40));
      this.ribbon(d.last, to, radius, run.strength * (0.8 + 0.3 * k), 0.012);
      d.last = to;
    });
    if (u >= 1) this.pour = null;
    return u < walk;
  }

  private stepHandPour(pour: Pour): boolean {
    const to: Point = [this.handAt[0], this.handAt[1]];
    const from = this.handLast ?? to;
    this.hasFilm = true;
    this.settle = 1.8;
    const steps = clamp(Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.03), 1, 6);
    let prev = from;
    for (let i = 1; i <= steps; i++) {
      const p: Point = [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps];
      this.ribbon(prev, p, pour.width, 1);
      prev = p;
    }
    this.handLast = to;
    this.streamTo = to;
    return true;
  }

  /** The same thickness per centimeter whatever the speed of the hand or the frame rate. */
  private ribbon(a: Point, b: Point, radius: number, strength: number, spread = 0.05): void {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const amount = strength * clamp(length / (1.77 * radius), 0.045, 1);
    this.filmPass([a, b], radius, amount, spread, 1);
  }

  private stepCheese(run: CheeseRun, dt: number): void {
    run.t += dt;
    this.hasFilm = true;
    if (!run.held) {
      const lift = ease(run.t / 1.7);
      run.hand = [run.grab[0] + 0.1 * lift, run.grab[1] - 0.58 * lift];
      if (run.snapped < 0 && run.t > 2.35) run.snapped = 0;
    }
    if (run.snapped >= 0) run.snapped += dt;
    const ends = new Float32Array(24);
    const shape = new Float32Array(24);
    run.strands.forEach((s, i) => {
      const cut = run.snapped < 0 ? 0 : ease((run.snapped - 0.07 * i) / 0.75);
      const bx = run.hand[0] + s.b[0];
      const by = run.hand[1] + s.b[1];
      const length = Math.hypot(bx - s.a[0], by - s.a[1]);
      const sway = Math.sin(run.t * 5.2 + s.phase) * 0.012 * (1 + cut * 2.5);
      const sag = 0.05 * (1 - smooth(0.1, 0.5, length));
      ends.set([s.a[0], s.a[1], bx, by], i * 4);
      const width = 0.0135 * s.weight * (1 - 0.62 * smooth(0.05, 0.62, length));
      shape.set([sway, sag + cut * 0.05, width * smooth(0, 0.12, length + 0.05), cut], i * 4);
    });
    const done = run.snapped > 1.35;
    this.filmPass(null, 0, 0, 0.12, Math.pow(0.62, dt * 60), done ? undefined : { ends, shape });
    if (done && run.snapped > 1.9) {
      this.cheese = null;
      this.hasFilm = false;
    }
  }

  private pass(program: Program, into: Target, from: WebGLTexture, rect: readonly number[]): Program['u'] {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fbo);
    gl.viewport(0, 0, into.w, into.h);
    gl.useProgram(program.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from);
    gl.uniform1i(program.u.uPrev, 0);
    gl.uniform4f(program.u.uRect, rect[0], rect[1], rect[2], rect[3]);
    return program.u;
  }

  private filmPass(
    seg: [Point, Point] | null,
    radius: number,
    amount: number,
    spread: number,
    keep: number,
    cheese?: { ends: Float32Array; shape: Float32Array },
    powder?: Pour,
    settled = 0
  ): void {
    const gl = this.gl;
    const [read, write] = this.film;
    const u = this.pass(this.liquidProgram, write, read.tex, FULL);
    gl.uniform2f(u.uPx, 1 / FILM, 1 / FILM);
    gl.uniform4f(u.uSeg, seg?.[0][0] ?? 0, seg?.[0][1] ?? 0, seg?.[1][0] ?? 0, seg?.[1][1] ?? 0);
    gl.uniform1f(u.uRadius, Math.max(radius, 0.001));
    gl.uniform1f(u.uAmount, seg ? amount : 0);
    gl.uniform1f(u.uSpread, spread);
    gl.uniform1f(u.uKeep, keep);
    gl.uniform1i(u.uStrands, cheese ? 6 : 0);
    gl.uniform1f(u.uDust, settled);
    if (powder) {
      gl.uniform4f(u.uDustAt, powder.center[0], powder.center[1], powder.size[0], powder.size[1]);
      gl.uniform1f(u.uDustTurn, powder.angle ?? 0);
    }
    if (cheese) {
      gl.uniform4fv(u.uEnds, cheese.ends);
      gl.uniform4fv(u.uShape, cheese.shape);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.film = [write, read];
  }

  private steamPass(source: readonly [number, number, number], rate: number): void {
    const gl = this.gl;
    const [read, write] = this.steam;
    const u = this.pass(this.steamProgram, write, read.tex, RECT);
    gl.uniform3f(u.uSource, source[0], source[1], source[2]);
    gl.uniform4f(u.uHand, this.handAt[0], this.handAt[1], this.handAt[2], this.handAt[3]);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uDt, STEP);
    gl.uniform1f(u.uRate, rate);
    gl.uniform1f(u.uPuff, this.puff);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.steam = [write, read];
  }

  private draw(): void {
    const gl = this.gl;
    const claim = this.shown;
    if (!claim || !this.dish) return;
    const { steam, drink } = claim.effect;
    const { handle, u } = this.compositeProgram;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(handle);
    [this.dish, this.film[0].tex, this.steam[0].tex].forEach((tex, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    });
    gl.uniform1i(u.uDish, 0);
    gl.uniform1i(u.uLiquid, 1);
    gl.uniform1i(u.uSteam, 2);
    gl.uniform4f(u.uRect, RECT[0], RECT[1], RECT[2], RECT[3]);
    gl.uniform2f(u.uLight, pointer.x, pointer.y);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1i(u.uHasLiquid, this.hasFilm ? 1 : 0);
    gl.uniform1i(u.uHasSteam, steam ? 1 : 0);
    gl.uniform1i(u.uHasDrink, drink ? 1 : 0);
    gl.uniform1i(u.uHasCheese, this.cheese ? 1 : 0);
    const l = this.liquid;
    if (l) {
      gl.uniform3f(u.uTint, l.tint[0], l.tint[1], l.tint[2]);
      gl.uniform3f(u.uAlbedo, l.albedo[0], l.albedo[1], l.albedo[2]);
      gl.uniform1f(u.uBody, l.body);
      gl.uniform1f(u.uGloss, l.gloss);
    }
    const [x, y] = this.streamTo;
    gl.uniform4f(u.uStream, x, y, 0.5 + (x - 0.5) * 0.7 + 0.13, y - 0.78);
    gl.uniform1f(u.uStreamW, this.streamOn > 0.03 && l ? (drink ? 0.0062 : 0.0036 + 0.16 * (claim.effect.pour?.width ?? 0)) * this.streamOn : 0);
    gl.uniform1f(u.uFalling, this.dust);
    if (this.dust > 0 && claim.effect.pour) {
      const { center, size, angle } = claim.effect.pour;
      gl.uniform4f(u.uDustAt, center[0], center[1], size[0], size[1]);
      gl.uniform1f(u.uDustTurn, angle ?? 0);
    }
    gl.uniform1f(u.uPixel, RECT[2] / this.canvas.width);
    if (drink) {
      gl.uniform4f(u.uGlass, drink.glass[0], drink.glass[1], drink.glass[2], drink.glass[3]);
      gl.uniform4f(u.uDrink, this.burst, drink.sway, drink.bubbles, drink.caustics);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private dispose(): void {
    this.stop();
    window.clearTimeout(this.arrivalTimer);
    window.clearTimeout(this.handover);
    this.resizer.disconnect();
    this.stopPointer();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.canvas.remove();
    this.textures.clear();
    this.claims = [];
  }
}

let engine: FxEngine | null = null;
let unavailable = false;

export function claimFx(claim: Claim): FxClaim | null {
  if (unavailable) return null;
  if (engine?.lost) engine = null;
  if (!engine) {
    try {
      engine = new FxEngine();
    } catch (error) {
      unavailable = true;
      if (import.meta.env.DEV) console.error(error);
      return null;
    }
  }
  return engine.claim(claim);
}
