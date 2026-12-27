// La troisième toile des dessins du Pupitre : la même que celle de la mini-fenêtre (ToileCanvas, ecrans/toile-hd.js), au
// même trait, tracée par la carte graphique (WebGL). Un iPad de 2013 a un écran de trois millions de points et un petit
// processeur : dessiner trois dessins à la fois, soixante fois par seconde, c'est le travail de sa puce graphique.
//
// Chaque bout de trait est une capsule : quatre coins, et la carte graphique calcule la distance de chaque point à la
// ligne. Deux traits qui se croisent gardent le plus clair des deux (MAX, « lighten » sur l'autre toile) : ni nœud ni
// raccord ne se voit. essais/app/aquarium-page.test.ts compare les deux toiles, dessin par dessin.
//
// « placer » dit où va la dalle de 128 × 64 d'un dessin, en points de l'écran, et à quelle taille.
import { Fine, lumiere, type Trait } from '../interface/pupitre/ecrans/toile-hd.js';

type Zone = readonly [x0: number, y0: number, x1: number, y1: number];
const LARGE = 128;
const HAUT = 64;

/** Une capsule : ses deux bouts, son rayon, sa lumière, et ce qu'elle est. 0 : un trait ; moins : un anneau, et la moitié de
 * son trait ; un et plus : un pavé, et ses coins. */
const PAR_CAPSULE = 7;
const CAPSULES = 4096;
/** Un cercle plus petit que cela, en points de l'écran, est un seul anneau ; un plus grand coûterait plus que ses traits. */
const ANNEAU = 90;

const SOMMETS = `
attribute vec2 coin;
attribute vec4 bouts;
attribute vec3 trait;
uniform vec2 taille;
varying highp vec2 vP;
varying highp vec3 vTrait;
varying highp float vLong;
void main() {
  vec2 d = bouts.zw - bouts.xy;
  float l = length(d);
  vec2 u = l > 0.001 ? d / l : vec2(1.0, 0.0);
  float R = trait.x + max(0.0, -trait.z) + 1.0;
  float x = mix(-R, l + R, coin.x), y = R * coin.y;
  vP = vec2(x, y);
  vLong = l;
  vTrait = trait;
  vec2 p = bouts.xy + u * x + vec2(-u.y, u.x) * y;
  gl_Position = vec4(p.x / taille.x * 2.0 - 1.0, 1.0 - p.y / taille.y * 2.0, 0.0, 1.0);
}`;
const POINTS = `
precision highp float;
varying highp vec2 vP;
varying highp vec3 vTrait;
varying highp float vLong;
void main() {
  float d;
  if (vTrait.z > 0.0) {
    float c = vTrait.z - 1.0;
    vec2 q = abs(vec2(vP.x - vLong * 0.5, vP.y)) - vec2(vLong * 0.5, vTrait.x) + c;
    d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - c;
  } else if (vTrait.z < 0.0) {
    d = abs(length(vP) - vTrait.x) + vTrait.z;
  } else {
    d = length(vec2(vP.x - clamp(vP.x, 0.0, vLong), vP.y)) - vTrait.x;
  }
  gl_FragColor = vec4(vec3(0.975, 0.985, 1.0) * vTrait.y * clamp(0.5 - d, 0.0, 1.0), 1.0);
}`;
const SOMMETS_PLATS = `
attribute vec2 place;
uniform vec2 taille;
void main() { gl_Position = vec4(place.x / taille.x * 2.0 - 1.0, 1.0 - place.y / taille.y * 2.0, 0.0, 1.0); }`;
const POINTS_PLATS = `
precision mediump float;
uniform vec4 couleur;
void main() { gl_FragColor = couleur; }`;
/** Une image posée : ce qu'en garde le masque, et sa force. */
const SOMMETS_IMAGES = `
attribute vec2 place;
attribute vec4 vers;
uniform vec2 taille;
varying vec2 vImage;
varying vec2 vMasque;
void main() {
  vImage = vers.xy;
  vMasque = vers.zw;
  gl_Position = vec4(place.x / taille.x * 2.0 - 1.0, 1.0 - place.y / taille.y * 2.0, 0.0, 1.0);
}`;
const POINTS_IMAGES = `
precision highp float;
uniform sampler2D image;
uniform sampler2D masque;
uniform float force;
varying vec2 vImage;
varying vec2 vMasque;
void main() {
  vec2 d = step(vec2(0.0), vImage) * step(vImage, vec2(1.0));
  float g = texture2D(masque, vMasque).r;
  gl_FragColor = vec4(texture2D(image, vec2(vImage.x, 1.0 - vImage.y)).rgb * d.x * d.y * g * force, g);
}`;

/** Un dessin gardé tel quel : l'image de l'un, pendant que la pieuvre passe à l'autre. */
export interface Photo {
  readonly image: WebGLTexture;
  readonly cadre: WebGLFramebuffer;
  readonly l: number;
  readonly h: number;
}

export class ToileLumiere extends Fine {
  /** Combien de capsules dans la dernière image : pour mesurer. */
  capsules = 0;
  private readonly gl: WebGLRenderingContext;
  private readonly instances: ANGLE_instanced_arrays;
  private readonly max: number;
  private readonly traits: WebGLProgram;
  private readonly plats: WebGLProgram;
  private readonly images: WebGLProgram;
  private readonly coins: WebGLBuffer;
  private readonly tampon: WebGLBuffer;
  private readonly places: WebGLBuffer;
  private readonly grains: WebGLTexture;
  private readonly t = new Float32Array(CAPSULES * PAR_CAPSULE);
  private readonly gardes = new Uint8Array(LARGE * HAUT);
  private readonly u: Readonly<
    Record<'traits' | 'plats' | 'images' | 'couleur' | 'force', WebGLUniformLocation | null>
  >;
  private n = 0;
  private x = 0;
  private y = 0;
  private z = 1;
  private coupe: Zone | null = null;
  private dedans: Zone | null = null;
  /** Ce qu'on peint : l'écran, ou une photo. */
  private l = 1;
  private h = 1;
  /** Un chemin lissé, en points de l'écran : x, y, x, y… */
  private chemin = new Float32Array(4096);
  private long = 0;
  private masque = new Float32Array(1024);

  constructor(readonly canvas: HTMLCanvasElement) {
    super();
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: true });
    if (gl === null) throw new Error('WebGL');
    const instances = gl.getExtension('ANGLE_instanced_arrays');
    if (instances === null) throw new Error('ANGLE_instanced_arrays');
    this.gl = gl;
    this.instances = instances;
    this.max = gl.getExtension('EXT_blend_minmax')?.MAX_EXT ?? gl.FUNC_ADD;
    this.traits = programme(gl, SOMMETS, POINTS, ['coin', 'bouts', 'trait']);
    this.plats = programme(gl, SOMMETS_PLATS, POINTS_PLATS, ['place']);
    this.images = programme(gl, SOMMETS_IMAGES, POINTS_IMAGES, ['place', 'vers']);
    this.u = {
      traits: gl.getUniformLocation(this.traits, 'taille'),
      plats: gl.getUniformLocation(this.plats, 'taille'),
      images: gl.getUniformLocation(this.images, 'taille'),
      couleur: gl.getUniformLocation(this.plats, 'couleur'),
      force: gl.getUniformLocation(this.images, 'force'),
    };
    this.coins = tamponDe(gl);
    this.tampon = tamponDe(gl);
    this.places = tamponDe(gl);
    this.grains = textureDe(gl);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.coins);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.useProgram(this.images);
    gl.uniform1i(gl.getUniformLocation(this.images, 'image'), 0);
    gl.uniform1i(gl.getUniformLocation(this.images, 'masque'), 1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.clearColor(0, 0, 0, 1);
    gl.disable(gl.DITHER);
  }

  /** La taille de l'écran, en points de l'appareil. */
  tailler(l: number, h: number): void {
    this.canvas.width = Math.max(1, Math.round(l));
    this.canvas.height = Math.max(1, Math.round(h));
  }
  /** Une image neuve. */
  commencer(): void {
    this.capsules = 0;
    this.peindre(null);
  }
  /** Où va le dessin qui suit : le coin de sa dalle, la taille d'un de ses points, et ce qui s'en voit. Son trait a
   * l'épaisseur qu'il aurait sur la toile de la mini-fenêtre, à cette taille. */
  placer(x: number, y: number, z: number, coupe: Zone): this {
    this._vider();
    [this.x, this.y, this.z, this.coupe] = [x, y, z, coupe];
    this.gras = 1.12 - 0.32 * Math.min(Math.max((z - 2) / 12, 0), 1);
    this._fenetre(null);
    return this;
  }
  /** Pose tout : à la fin de l'image. */
  montrer(): void {
    this._vider();
    this.pousser();
  }
  /** Garde ce que « dessiner » dessine, dans la même photo si elle a cette taille. */
  photographier(photo: Photo | null, l: number, h: number, faire: () => void): Photo {
    this.montrer();
    const p = photo !== null && photo.l === l && photo.h === h ? photo : this.tirer(photo, l, h);
    this.peindre(p);
    faire();
    this.montrer();
    this.peindre(null, false);
    return p;
  }

  private tirer(ancienne: Photo | null, l: number, h: number): Photo {
    const { gl } = this;
    if (ancienne !== null) {
      gl.deleteTexture(ancienne.image);
      gl.deleteFramebuffer(ancienne.cadre);
    }
    const image = textureDe(gl);
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, l, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const cadre = gl.createFramebuffer();
    const pochoir = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, cadre);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, pochoir);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_STENCIL, l, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, pochoir);
    return { image, cadre, l, h };
  }
  /** Sur l'écran, ou dans une photo. */
  private peindre(photo: Photo | null, neuve = true): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, photo?.cadre ?? null);
    [this.l, this.h] = photo === null ? [this.canvas.width, this.canvas.height] : [photo.l, photo.h];
    this.coupe = this.dedans = null;
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, this.l, this.h);
    if (neuve) gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    for (const quoi of ['traits', 'plats', 'images'] as const) {
      gl.useProgram(this[quoi]);
      gl.uniform2f(this.u[quoi], this.l, this.h);
    }
  }

  // --- Les gestes ---------------------------------------------------------------------------------

  protected override _effacer(): void {
    // Au premier appel, la toile n'est pas encore faite.
    if ((this.gl as WebGLRenderingContext | undefined) !== undefined) this._fenetre(null);
  }
  protected override _fenetre(r: Zone | null): void {
    const { gl, coupe: c, x, y, z } = this;
    let d = c;
    if (r !== null) {
      const f: Zone = [x + r[0] * z, y + r[1] * z, x + r[2] * z, y + r[3] * z];
      d = c === null ? f : [Math.max(f[0], c[0]), Math.max(f[1], c[1]), Math.min(f[2], c[2]), Math.min(f[3], c[3])];
    }
    const { dedans: a } = this;
    if (a === d || (a !== null && d !== null && a.every((v, i) => v === d[i]))) return;
    this.pousser();
    this.dedans = d;
    if (d === null) gl.disable(gl.SCISSOR_TEST);
    else {
      gl.enable(gl.SCISSOR_TEST);
      const [g, h] = [Math.round(d[0]), Math.round(d[1])];
      gl.scissor(g, this.h - Math.round(d[3]), Math.max(0, Math.round(d[2]) - g), Math.max(0, Math.round(d[3]) - h));
    }
  }
  /** Une capsule, en points de l'écran. */
  private capsule(ax: number, ay: number, bx: number, by: number, r: number, lum: number, sorte = 0): void {
    if (lum < 0.012) return;
    if (this.n === CAPSULES) this.pousser();
    const { t } = this;
    let i = this.n++ * PAR_CAPSULE;
    t[i++] = ax;
    t[i++] = ay;
    t[i++] = bx;
    t[i++] = by;
    // Plus fin qu'un point de l'écran, un trait ne maigrit plus : il pâlit.
    t[i++] = Math.max(r, 0.5);
    t[i++] = r < 0.5 ? lum * r * 2 : lum;
    t[i] = sorte;
  }
  /** Un petit cercle est un seul anneau, et un vrai rond. */
  override rond(...[x, y, r, gris = 15, o = {}]: Parameters<Fine['rond']>): this {
    if (typeof gris === 'function' || (o.tirets ?? null) !== null || r * this.z > ANNEAU)
      return super.rond(x, y, r, gris, o);
    this._vider();
    const v = gris * (o.a ?? 1);
    if (!(v > 0.5) || !(r > 0) || !Number.isFinite(x + y)) return this;
    const [X, Y] = [this.x + (x + 0.5) * this.z, this.y + (y + 0.5) * this.z];
    this.capsule(X, Y, X, Y, r * this.z, lumiere(v), -Math.max((this.epaisseur(v, o.e) * this.z) / 2, 0.5));
    return this;
  }
  private poser(x: number, y: number): void {
    if (this.long + 2 > this.chemin.length) {
      const plus = new Float32Array(this.chemin.length * 2);
      plus.set(this.chemin);
      this.chemin = plus;
    }
    this.chemin[this.long++] = this.x + x * this.z;
    this.chemin[this.long++] = this.y + y * this.z;
  }
  /** Une suite de points en courbe : on garde les vrais angles, on arrondit le reste (comme ToileCanvas). */
  private lisser(P: Trait): void {
    this.long = 0;
    const N = P.length - 1;
    const p = (i: number): readonly [number, number] => P[i] ?? [0, 0];
    let [px, py] = p(0);
    this.poser(px, py);
    for (let i = 1; i < N; i++) {
      const [a, b] = p(i - 1);
      const [x, y] = p(i);
      const [u, v] = p(i + 1);
      const d1 = Math.hypot(x - a, y - b);
      const d2 = Math.hypot(u - x, v - y);
      const cos = d1 > 0 && d2 > 0 ? ((x - a) * (u - x) + (y - b) * (v - y)) / (d1 * d2) : 1;
      if (cos > 0.72 && d1 < 9 && d2 < 9) {
        const [mx, my] = [(x + u) / 2, (y + v) / 2];
        const m = Math.min(Math.ceil(Math.sqrt((Math.hypot(px - 2 * x + mx, py - 2 * y + my) * this.z) / 0.8)), 10);
        for (let j = 1; j < m; j++) {
          const k = j / m;
          const q = 1 - k;
          this.poser(q * q * px + 2 * q * k * x + k * k * mx, q * q * py + 2 * q * k * y + k * k * my);
        }
        this.poser(mx, my);
        [px, py] = [mx, my];
      } else {
        this.poser(x, y);
        [px, py] = [x, y];
      }
    }
    if (N > 0) this.poser(...p(N));
  }
  protected override _ligne(P: Trait, gris: number, w: number, tirets: readonly number[] | null): void {
    const lum = lumiere(gris);
    const r = (w * this.z) / 2;
    this.lisser(P);
    const c = this.chemin;
    const at = (i: number): number => c[i] ?? 0;
    if (this.long === 2) return this.capsule(at(0), at(1), at(0), at(1), r, lum);
    const [plein = 1, vide = 1, depart = 0] = tirets ?? [];
    const tour = (plein + vide) * this.z;
    let s = -depart * this.z;
    for (let i = 2; i < this.long; i += 2) {
      const [ax, ay, bx, by] = [at(i - 2), at(i - 1), at(i), at(i + 1)];
      const d = Math.hypot(bx - ax, by - ay);
      if (d < 0.05) continue;
      if (tirets === null) this.capsule(ax, ay, bx, by, r, lum);
      else
        for (let k = Math.floor(s / tour); k * tour < s + d; k++) {
          const de = Math.max(k * tour - s, 0) / d;
          const a = Math.min(k * tour + plein * this.z - s, d) / d;
          // Un tiret est coupé net : un pavé, sans coins ronds.
          const [x, y] = [bx - ax, by - ay];
          if (a > de) this.capsule(ax + x * de, ay + y * de, ax + x * a, ay + y * a, r, lum, 1);
        }
      s += d;
    }
  }
  protected override _grain(x: number, y: number, r: number, gris: number): void {
    const [X, Y] = [this.x + x * this.z, this.y + y * this.z];
    this.capsule(X, Y, X, Y, r * this.gras * this.z, lumiere(gris));
  }
  protected override _pave(x: number, y: number, l: number, h: number, r: number, gris: number): void {
    const { z } = this;
    const Y = this.y + (y + h / 2) * z;
    const coins = Math.min(r, l / 2, h / 2) * z;
    this.capsule(this.x + x * z, Y, this.x + (x + l) * z, Y, (h * z) / 2, lumiere(gris), 1 + coins);
  }
  /** Du noir dans un contour quelconque : le pochoir retient ce qui est dedans, un rectangle l'efface. */
  protected override _cache(P: Trait): void {
    this.pousser();
    this.decouper(P);
    const { gl } = this;
    gl.colorMask(true, true, true, true);
    gl.stencilFunc(gl.NOTEQUAL, 0, 1);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO);
    gl.drawArrays(gl.TRIANGLE_STRIP, P.length, 4);
    gl.disable(gl.STENCIL_TEST);
  }
  /** Met au pochoir l'intérieur d'un contour ; le rectangle qui l'entoure le suit, prêt à être peint. */
  private decouper(P: Trait): void {
    const { gl } = this;
    if (this.masque.length < 2 * P.length + 8) this.masque = new Float32Array(2 * P.length + 512);
    const f = this.masque;
    let [x0, y0, x1, y1, i] = [Infinity, Infinity, -Infinity, -Infinity, 0];
    for (const [a, b] of P) {
      const [x, y] = [this.x + a * this.z, this.y + b * this.z];
      f[i++] = x;
      f[i++] = y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    for (const v of [x0 - 1, y0 - 1, x1 + 1, y0 - 1, x0 - 1, y1 + 1, x1 + 1, y1 + 1]) f[i++] = v;
    this.plat(f.subarray(0, i), 1);
    gl.enable(gl.STENCIL_TEST);
    gl.colorMask(false, false, false, false);
    gl.stencilFunc(gl.ALWAYS, 0, 1);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
    gl.drawArrays(gl.TRIANGLE_FAN, 0, P.length);
  }
  protected override _voile(k: number): void {
    this.pousser();
    const { gl, l, h } = this;
    this.plat(new Float32Array([0, 0, l, 0, 0, h, l, h]), Math.min(Math.max(1 - k, 0), 1));
    this.melanger(gl.FUNC_ADD, gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }

  // --- Les photos : ce que font les passages d'un dessin à l'autre --------------------------------------

  /** Poser une photo, décalée ; « garde(x, y) » : ce qu'on en garde, de 0 à 1. */
  coller(photo: Photo, garde: ((x: number, y: number) => number) | null | undefined, dx = 0, dy = 0): void {
    const m = this.gardes;
    if (garde === null || garde === undefined) m.fill(255);
    else
      for (let j = 0, i = 0; j < HAUT; j++)
        for (let k = 0; k < LARGE; k++) m[i++] = 255 * Math.min(Math.max(garde(k, j) || 0, 0), 1);
    const [a, b] = [-dx / LARGE, -dy / HAUT];
    const { gl } = this;
    this.appliquer(photo, 1, [
      [0, 0, a, b, 0, 0],
      [LARGE, 0, 1 + a, b, 1, 0],
      [0, HAUT, a, 1 + b, 0, 1],
      [LARGE, HAUT, 1 + a, 1 + b, 1, 1],
    ]);
    this.melanger(gl.FUNC_ADD, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }
  /** Poser une photo retournée comme une feuille : « m » dit d'où vient chaque point, « F » la feuille, « k » sa force. */
  refleter(photo: Photo, m: (x: number, y: number) => readonly [number, number], F: Trait, k: number): void {
    const { gl } = this;
    this._vider();
    this.pousser();
    this.decouper(F.map(([x, y]) => [x + 0.5, y + 0.5] as const));
    gl.colorMask(true, true, true, true);
    gl.stencilFunc(gl.NOTEQUAL, 0, 1);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    this.gardes.fill(255);
    const coin = (x: number, y: number): number[] => {
      const [a, b] = m(x - 0.5, y - 0.5);
      return [a + 0.5, b + 0.5, x / LARGE, y / HAUT, 0, 0];
    };
    this.appliquer(photo, lumiere(k * 15), [coin(0, 0), coin(LARGE, 0), coin(0, HAUT), coin(LARGE, HAUT)]);
    this.melanger(this.max, gl.ONE, gl.ONE);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    gl.disable(gl.STENCIL_TEST);
    gl.clear(gl.STENCIL_BUFFER_BIT);
  }
  /** Prépare une photo : quatre coins, chacun sa place sur la dalle, dans la photo et dans le masque. */
  private appliquer(photo: Photo, force: number, coins: readonly (readonly number[])[]): void {
    this._vider();
    this.pousser();
    const { gl } = this;
    gl.useProgram(this.images);
    gl.uniform1f(this.u.force, force);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.grains);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, LARGE, HAUT, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, this.gardes);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, photo.image);
    const f = new Float32Array(
      coins.flatMap(([x = 0, y = 0, ...r]) => [this.x + x * this.z, this.y + y * this.z, ...r]),
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, this.places);
    gl.bufferData(gl.ARRAY_BUFFER, f, gl.STREAM_DRAW);
    this.attributs(2);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
  }

  // --- La carte graphique ---------------------------------------------------------------------------

  private melanger(comment: number, source: number, dessous: number): void {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendEquation(comment);
    gl.blendFunc(source, dessous);
  }
  /** Les « combien » premiers attributs, un par sommet. */
  private attributs(combien: number): void {
    const { gl } = this;
    for (let i = 0; i < 3; i++) {
      this.instances.vertexAttribDivisorANGLE(i, 0);
      if (i < combien) gl.enableVertexAttribArray(i);
      else gl.disableVertexAttribArray(i);
    }
  }
  private plat(f: Float32Array, noir: number): void {
    const { gl } = this;
    gl.useProgram(this.plats);
    gl.uniform4f(this.u.couleur, 0, 0, 0, noir);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.places);
    gl.bufferData(gl.ARRAY_BUFFER, f, gl.STREAM_DRAW);
    this.attributs(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  private pousser(): void {
    const { gl, instances: q, n } = this;
    if (n === 0) return;
    this.n = 0;
    this.capsules += n;
    gl.useProgram(this.traits);
    this.attributs(3);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.coins);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tampon);
    // Un tampon neuf à chaque fois : la carte graphique lit peut-être encore l'autre.
    gl.bufferData(gl.ARRAY_BUFFER, this.t.subarray(0, n * PAR_CAPSULE), gl.STREAM_DRAW);
    const pas = PAR_CAPSULE * 4;
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, pas, 0);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, pas, 16);
    q.vertexAttribDivisorANGLE(1, 1);
    q.vertexAttribDivisorANGLE(2, 1);
    this.melanger(this.max, gl.ONE, gl.ONE);
    q.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.disable(gl.BLEND);
  }
}

function tamponDe(gl: WebGLRenderingContext): WebGLBuffer {
  const b = gl.createBuffer() as WebGLBuffer | null;
  if (b === null) throw new Error('WebGL : tampon');
  return b;
}
function textureDe(gl: WebGLRenderingContext): WebGLTexture {
  const t = gl.createTexture() as WebGLTexture | null;
  if (t === null) throw new Error('WebGL : image');
  gl.bindTexture(gl.TEXTURE_2D, t);
  for (const quoi of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, quoi, gl.LINEAR);
  for (const quoi of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, quoi, gl.CLAMP_TO_EDGE);
  return t;
}
function programme(
  gl: WebGLRenderingContext,
  sommets: string,
  points: string,
  attributs: readonly string[],
): WebGLProgram {
  const p = gl.createProgram();
  for (const [sorte, code] of [
    [gl.VERTEX_SHADER, sommets],
    [gl.FRAGMENT_SHADER, points],
  ] as const) {
    const s = gl.createShader(sorte);
    if (s === null) throw new Error('WebGL : programme');
    gl.shaderSource(s, code);
    gl.compileShader(s);
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS) !== true) throw new Error(gl.getShaderInfoLog(s) ?? 'WebGL');
    gl.attachShader(p, s);
  }
  attributs.forEach((nom, i) => gl.bindAttribLocation(p, i, nom));
  gl.linkProgram(p);
  if (gl.getProgramParameter(p, gl.LINK_STATUS) !== true) throw new Error(gl.getProgramInfoLog(p) ?? 'WebGL');
  return p;
}
