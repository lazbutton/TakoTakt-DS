// La troisième toile des dessins du Pupitre : la même que celle de la mini-fenêtre (ToileCanvas, ecrans/toile-hd.js), au
// même trait, tracée par la carte graphique (WebGL). Un iPad de 2013 a un écran de trois millions de points et un petit
// processeur : dessiner trois dessins à la fois, soixante fois par seconde, c'est le travail de sa puce graphique.
//
// Chaque bout de trait est une capsule : quatre coins, et la carte graphique calcule la distance de chaque point à la
// ligne. Deux traits qui se croisent gardent le plus clair des deux (MAX, « lighten » sur l'autre toile) : ni nœud ni
// raccord ne se voit. essais/app/aquarium-page.test.ts compare les deux toiles, dessin par dessin.
//
// Les dessins cachent sans cesse ce qui est derrière (« cacher »), et s'arrêter à chaque fois coûterait plus que tracer. Une
// image part donc d'un coup, à sa fin : les photos, les caches, chacun à son rang dans la profondeur, puis tous les traits. Un
// trait d'avant un cache a un rang plus petit que lui : il ne se voit pas là où il passe dessous.
//
// Rien ne se peint à côté pendant une image : la puce de cet iPad peint l'écran d'un trait, et la faire aller et venir entre deux
// toiles, ou lui envoyer une image en route, la fait attendre d'avoir tout fini. Dans un passage d'un dessin à l'autre, seul
// celui qui s'en va est donc une photo, prise une fois ; celui qui vient se trace à sa place, caché là où le geste n'est pas
// encore passé. L'écran de l'iPad ne montre plus de passage (ecran.ts) ; la toile, elle, les sait tous, comme l'autre.
//
// « placer » dit où va la dalle de 128 × 64 d'un dessin, en points de l'écran, et à quelle taille.
import { Fine, lumiere, type Trait } from '../interface/pupitre/ecrans/toile-hd.js';

type Zone = readonly [x0: number, y0: number, x1: number, y1: number];
type Gris = NonNullable<Parameters<Fine['trait']>[1]>;
type Options = NonNullable<Parameters<Fine['trait']>[2]>;
type Garde = (x: number, y: number) => number;
const LARGE = 128;
const HAUT = 64;

/** Une capsule : ses deux bouts, son rayon, sa lumière, ce qu'elle est (0 : un trait ; moins : un anneau, et la moitié de son
 * trait ; un et plus : un pavé, et ses coins), et son rang : combien de caches avant elle. */
const PAR_CAPSULE = 8;
const CAPSULES = 16384;
/** Un sommet d'un cache : sa place et son rang. */
const PAR_SOMMET = 3;
/** Combien de caches avant de remettre la profondeur à zéro. */
const RANGS = 2048;
/** Comment un cache se remplit : une forme quelconque, par le pochoir ; en étoile autour de son milieu, d'un éventail ; le long
 * d'une ligne, d'un ruban. */
const QUELCONQUE = 0;
const ETOILE = 1;
const RUBAN = 2;
/** Des pavés, qui cachent les traits d'avant sans rien noircir : ce qui est dessous n'est pas à eux. */
const VOLET = 3;
/** Ce qu'on garde d'une photo se demande par pavés de tant de points. */
const PAVE = 4;
/** Un cercle plus petit que cela, en points de l'écran, est un seul anneau ; un plus grand coûterait plus que ses traits. */
const ANNEAU = 90;

const SOMMETS = `
attribute vec2 coin;
attribute vec4 bouts;
attribute vec4 trait;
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
  vTrait = trait.xyz;
  vec2 p = bouts.xy + u * x + vec2(-u.y, u.x) * y;
  gl_Position = vec4(p.x / taille.x * 2.0 - 1.0, 1.0 - p.y / taille.y * 2.0, 1.0 - (trait.w + 0.5) / ${RANGS / 2}.0, 1.0);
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
attribute vec3 place;
uniform vec2 taille;
void main() {
  gl_Position = vec4(place.x / taille.x * 2.0 - 1.0, 1.0 - place.y / taille.y * 2.0, 1.0 - place.z / ${RANGS / 2}.0, 1.0);
}`;
const POINTS_PLATS = `
precision mediump float;
uniform vec4 couleur;
void main() { gl_FragColor = couleur; }`;
/** Une photo posée, et sa force. */
const SOMMETS_IMAGES = `
attribute vec2 place;
attribute vec2 vers;
uniform vec2 taille;
varying vec2 vImage;
void main() {
  vImage = vers;
  gl_Position = vec4(place.x / taille.x * 2.0 - 1.0, 1.0 - place.y / taille.y * 2.0, 0.0, 1.0);
}`;
const POINTS_IMAGES = `
precision highp float;
uniform sampler2D image;
uniform float force;
varying vec2 vImage;
void main() {
  vec2 d = step(vec2(0.0), vImage) * step(vImage, vec2(1.0));
  gl_FragColor = vec4(texture2D(image, vec2(vImage.x, 1.0 - vImage.y)).rgb * d.x * d.y, 1.0) * force;
}`;

/** Un dessin gardé tel quel : l'image de l'un, pendant que la pieuvre passe à l'autre. */
export interface Photo {
  readonly image: WebGLTexture;
  readonly cadre: WebGLFramebuffer;
  readonly l: number;
  readonly h: number;
}

/** Un dessin qui se trace en direct, décalé de tant de points de la dalle : il se place lui-même (« placer »). */
export interface Page {
  readonly tracer: (dx: number, dy: number) => void;
}

/** Une photo qui attend d'être posée. */
interface Pose {
  readonly photo: Photo;
  readonly force: number;
  /** Le contour où elle se voit, sur du noir ; null : partout où elle est posée. */
  readonly feuille: Float32Array | null;
  /** Des triangles : de chaque sommet, sa place sur l'écran et dans la photo. */
  readonly places: Float32Array;
  readonly fenetre: Zone | null;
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
  private readonly t = new Float32Array(CAPSULES * PAR_CAPSULE);
  private readonly gardes = new Uint8Array(LARGE * HAUT);
  private readonly coinsGardes = new Uint8Array((LARGE / PAVE + 1) * (HAUT / PAVE + 1));
  private readonly u: Readonly<
    Record<'traits' | 'plats' | 'images' | 'couleur' | 'force', WebGLUniformLocation | null>
  >;
  private n = 0;
  /** Les caches qui attendent : leurs sommets, puis de chacun son premier sommet, combien il en a, et comment il se remplit. */
  private sommets = new Float32Array(3 * 2048);
  private nSommets = 0;
  private readonly caches: number[] = [];
  private rang = 0;
  /** Les plages : ce qui attend, fenêtre par fenêtre. De chacune, sa première capsule, son premier cache, et sa fenêtre. */
  private readonly plages: number[] = [];
  private readonly fenetres: (Zone | null)[] = [];
  /** Les photos à poser, avant tout le reste ; et ce qui attendait déjà quand on est arrivé dans cette case. */
  private readonly poses: Pose[] = [];
  private dejaN = 0;
  private dejaC = 0;
  private x = 0;
  private y = 0;
  private z = 1;
  private coupe: Zone | null = null;
  private dedans: Zone | null = null;
  /** Ce qu'on peint : l'écran, ou une photo. */
  private l = 1;
  private h = 1;
  /** La ligne qu'on suit, en points de la dalle : x, y, x, y… et combien il y en a. */
  private ligne = new Float64Array(4096);
  private nLigne = 0;
  /** Les points d'une ligne dont le gris change, pendant qu'on la suit par morceaux. */
  private nuances = new Float64Array(1024);
  /** Où en est la plume, en points de l'écran ; la lumière et le rayon de son trait ; ses tirets, et où elle en est d'eux. */
  private px = 0;
  private py = 0;
  private rayon = 1;
  private lueur = 1;
  private tirets: readonly number[] | null = null;
  private fait = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    super();
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: true, stencil: true });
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
    gl.bindBuffer(gl.ARRAY_BUFFER, this.coins);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.useProgram(this.images);
    gl.uniform1i(gl.getUniformLocation(this.images, 'image'), 0);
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
    this.dejaN = this.n;
    this.dejaC = this.caches.length;
    return this;
  }
  /** Pose tout : à la fin de l'image. */
  montrer(): void {
    this._vider();
    this.pousser();
  }
  /** Garde ce que « faire » dessine, dans la même photo si elle a cette taille. Avant l'image, jamais au milieu : cette puce peint
   * tout l'écran d'un trait, et la faire aller et venir entre deux toiles le lui ferait relire et réécrire en entier. */
  photographier(photo: Photo | null, l: number, h: number, faire: () => void): Photo {
    const p = photo !== null && photo.l === l && photo.h === h ? photo : this.tirer(photo, l, h);
    this.peindre(p);
    faire();
    this.montrer();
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
  private peindre(photo: Photo | null): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, photo?.cadre ?? null);
    [this.l, this.h] = photo === null ? [this.canvas.width, this.canvas.height] : [photo.l, photo.h];
    this.coupe = this.dedans = null;
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, this.l, this.h);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    this.rang = 0;
    this.plage();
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
    const { coupe: c, x, y, z } = this;
    let d = c;
    if (r !== null) {
      const f: Zone = [x + r[0] * z, y + r[1] * z, x + r[2] * z, y + r[3] * z];
      d = c === null ? f : [Math.max(f[0], c[0]), Math.max(f[1], c[1]), Math.min(f[2], c[2]), Math.min(f[3], c[3])];
    }
    const { dedans: a } = this;
    if (a === d || (a !== null && d !== null && a[0] === d[0] && a[1] === d[1] && a[2] === d[2] && a[3] === d[3]))
      return;
    this.dedans = d;
    this.plage();
  }
  /** Ce qui vient va dans la fenêtre du moment. */
  private plage(): void {
    const { plages: p, fenetres: f } = this;
    const i = p.length - 2;
    // La précédente n'a rien reçu : celle-ci prend sa place.
    if (i >= 0 && p[i] === this.n && p[i + 1] === this.caches.length) f[f.length - 1] = this.dedans;
    else {
      p.push(this.n, this.caches.length);
      f.push(this.dedans);
    }
  }
  private ouvrir(d: Zone | null): void {
    const { gl } = this;
    if (d === null) return gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.SCISSOR_TEST);
    const g = Math.round(d[0]);
    const h = Math.round(d[1]);
    gl.scissor(g, this.h - Math.round(d[3]), Math.max(0, Math.round(d[2]) - g), Math.max(0, Math.round(d[3]) - h));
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
    t[i++] = sorte;
    t[i] = this.rang;
  }
  /** Un petit cercle est un seul anneau, et un vrai rond. */
  override rond(x: number, y: number, r: number, gris: Gris = 15, o: Options = {}): this {
    if (typeof gris === 'function' || (o.tirets ?? null) !== null || r * this.z > ANNEAU)
      return super.rond(x, y, r, gris, o);
    this._vider();
    const v = gris * (o.a ?? 1) * this.k;
    if (!(v > 0.5) || !(r > 0) || !Number.isFinite(x + y)) return this;
    const [X, Y] = [this.x + (x + 0.5) * this.z, this.y + (y + 0.5) * this.z];
    this.capsule(X, Y, X, Y, r * this.z, lumiere(v), -Math.max((this.epaisseur(v, o.e) * this.z) / 2, 0.5));
    return this;
  }
  /** Un point de plus à la ligne, là où les dessins le placent : le milieu du point (0, 0) de la dalle est en (½, ½). */
  private ajouter(x: number, y: number): void {
    const i = 2 * this.nLigne++;
    if (i + 2 > this.ligne.length) {
      const plus = new Float64Array(this.ligne.length * 2);
      plus.set(this.ligne);
      this.ligne = plus;
    }
    this.ligne[i] = x;
    this.ligne[i + 1] = y;
  }
  /** Le même trait que « Fine », sans un tableau de plus par point : c'est ici que passe presque tout ce qu'ils dessinent. */
  override trait(pts: Trait, gris: Gris = 15, o: Options = {}): this {
    this._vider();
    if (typeof gris === 'function') return this.nuancer(pts, gris, o);
    const v = gris * (o.a ?? 1) * this.k;
    if (!(v > 0.5)) return this;
    this.nLigne = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i] as readonly [number, number];
      const x = p[0];
      const y = p[1];
      if (Number.isFinite(x + y)) this.ajouter(x + 0.5, y + 0.5);
    }
    if (this.nLigne > 0) this.suivre(v, this.epaisseur(v, o.e), o.tirets ?? null);
    return this;
  }
  /** Un gris qui change le long du trait : des morceaux courts, réunis tant qu'ils se ressemblent (comme « Fine »). */
  private nuancer(pts: Trait, gris: Exclude<Gris, number>, { e = 1, a = 1, tirets = null }: Options): this {
    this.nLigne = 0;
    let long = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i] as readonly [number, number];
      if (!Number.isFinite(p[0] + p[1])) continue;
      this.ajouter(p[0] + 0.5, p[1] + 0.5);
      const { ligne: l, nLigne: n } = this;
      if (n > 1) long += distance(l[2 * n - 4] ?? 0, l[2 * n - 3] ?? 0, l[2 * n - 2] ?? 0, l[2 * n - 1] ?? 0);
    }
    const n = this.nLigne;
    if (n === 0) return this;
    // La ligne reçoit maintenant chaque morceau : ses points d'origine se lisent à part.
    if (this.nuances.length < 2 * n) this.nuances = new Float64Array(4 * n);
    const { nuances: P, k: tout } = this;
    P.set(this.ligne.subarray(0, 2 * n));
    let ax = P[0] as number;
    let ay = P[1] as number;
    if (n === 1) {
      const v = gris(0, ax - 0.5, ay - 0.5) * a * tout;
      if (v > 0.5) this.suivre(v, this.epaisseur(v, e), null);
      return this;
    }
    const pas = tirets === null ? 0.9 : 0.25;
    const [plein = 1, vide = 1, depart = 0] = tirets ?? [];
    const tour = plein + vide;
    let niveau = -1;
    let s = 0;
    this.nLigne = 0;
    for (let i = 2; i < 2 * n; i += 2) {
      const bx = P[i] as number;
      const by = P[i + 1] as number;
      const d = distance(ax, ay, bx, by);
      const m = Math.max(1, Math.ceil(d / pas));
      for (let j = 0; j < m; j++) {
        const u = (j + 0.5) / m;
        const z = s + u * d;
        let v = gris(long > 0 ? z / long : 0, ax + (bx - ax) * u - 0.5, ay + (by - ay) * u - 0.5) * a * tout;
        if (tirets !== null && (((z - depart) % tour) + tour) % tour > plein) v = 0;
        const r = Number.isFinite(v) ? Math.round(v * 2) / 2 : 0;
        if (r !== niveau || this.nLigne === 0) {
          if (this.nLigne > 0 && niveau > 0.5) this.suivre(niveau, this.epaisseur(niveau, e), null);
          niveau = r;
          this.nLigne = 0;
          this.ajouter(ax + ((bx - ax) * j) / m, ay + ((by - ay) * j) / m);
        }
        this.ajouter(ax + ((bx - ax) * (j + 1)) / m, ay + ((by - ay) * (j + 1)) / m);
      }
      s += d;
      ax = bx;
      ay = by;
    }
    if (niveau > 0.5) this.suivre(niveau, this.epaisseur(niveau, e), null);
    return this;
  }
  protected override _ligne(P: Trait, gris: number, w: number, tirets: readonly number[] | null): void {
    this.nLigne = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i] as readonly [number, number];
      this.ajouter(p[0], p[1]);
    }
    this.suivre(gris, w, tirets);
  }
  /** Suivre la ligne en courbe : on garde les vrais angles, on arrondit le reste (comme ToileCanvas). */
  private suivre(gris: number, w: number, tirets: readonly number[] | null): void {
    const { ligne: l, nLigne: n, x: X, y: Y, z } = this;
    const lum = lumiere(gris);
    const r = (w * z) / 2;
    // Plus fin qu'un point de l'écran, un trait ne maigrit plus : il pâlit.
    this.rayon = r < 0.5 ? 0.5 : r;
    this.lueur = r < 0.5 ? lum * r * 2 : lum;
    if (this.lueur < 0.012) return;
    this.tirets = tirets;
    this.fait = -(tirets?.[2] ?? 0) * z;
    let a = l[0] as number;
    let b = l[1] as number;
    this.px = X + a * z;
    this.py = Y + b * z;
    if (n === 1) {
      this.boucher(this.px, this.py, this.px, this.py, 0);
      return;
    }
    let x = l[2] as number;
    let y = l[3] as number;
    let ex = x - a;
    let ey = y - b;
    let d1 = Math.sqrt(ex * ex + ey * ey);
    for (let i = 4; i < 2 * n; i += 2) {
      const u = l[i] as number;
      const v = l[i + 1] as number;
      const fx = u - x;
      const fy = v - y;
      const d2 = Math.sqrt(fx * fx + fy * fy);
      if (d1 < 9 && d2 < 9 && (d1 === 0 || d2 === 0 || ex * fx + ey * fy > 0.72 * d1 * d2)) {
        const mx = (x + u) / 2;
        const my = (y + v) / 2;
        const hx = a - 2 * x + mx;
        const hy = b - 2 * y + my;
        // Assez de morceaux pour qu'aucun ne s'écarte de la courbe : presque toujours un seul.
        const c = Math.sqrt(hx * hx + hy * hy) * z;
        if (c > 0.8) {
          const m = Math.min(Math.ceil(Math.sqrt(c / 0.8)), 10);
          for (let j = 1; j < m; j++) {
            const k = j / m;
            const q = 1 - k;
            this.aller(
              X + (q * q * a + 2 * q * k * x + k * k * mx) * z,
              Y + (q * q * b + 2 * q * k * y + k * k * my) * z,
            );
          }
        }
        this.aller(X + mx * z, Y + my * z);
        a = mx;
        b = my;
      } else {
        this.aller(X + x * z, Y + y * z);
        a = x;
        b = y;
      }
      x = u;
      y = v;
      ex = fx;
      ey = fy;
      d1 = d2;
    }
    this.aller(X + x * z, Y + y * z);
  }
  /** La plume va là, en points de l'écran. */
  private aller(bx: number, by: number): void {
    const { px: ax, py: ay, tirets } = this;
    this.px = bx;
    this.py = by;
    const x = bx - ax;
    const y = by - ay;
    const d = Math.sqrt(x * x + y * y);
    if (d < 0.05) return;
    if (tirets === null) {
      this.boucher(ax, ay, bx, by, 0);
      return;
    }
    const [plein = 1, vide = 1] = tirets;
    const tour = (plein + vide) * this.z;
    const s = this.fait;
    for (let k = Math.floor(s / tour); k * tour < s + d; k++) {
      const de = Math.max(k * tour - s, 0) / d;
      const a = Math.min(k * tour + plein * this.z - s, d) / d;
      // Un tiret est coupé net : un pavé, sans coins ronds.
      if (a > de) this.boucher(ax + x * de, ay + y * de, ax + x * a, ay + y * a, 1);
    }
    this.fait = s + d;
  }
  /** Un bout du trait qu'on suit. */
  private boucher(ax: number, ay: number, bx: number, by: number, sorte: number): void {
    if (this.n === CAPSULES) this.pousser();
    const { t } = this;
    const i = this.n++ * PAR_CAPSULE;
    t[i] = ax;
    t[i + 1] = ay;
    t[i + 2] = bx;
    t[i + 3] = by;
    t[i + 4] = this.rayon;
    t[i + 5] = this.lueur;
    t[i + 6] = sorte;
    t[i + 7] = this.rang;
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
  /** Du noir dans un contour quelconque, sur tout ce qui est déjà là. */
  override cacher(pts: Trait): this {
    this._vider();
    this.nLigne = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i] as readonly [number, number];
      const x = p[0];
      const y = p[1];
      if (Number.isFinite(x + y)) this.ajouter(x + 0.5, y + 0.5);
    }
    if (this.nLigne > 2) this.masquer();
    return this;
  }
  protected override _cache(P: Trait): void {
    this.nLigne = 0;
    for (let i = 0; i < P.length; i++) {
      const p = P[i] as readonly [number, number];
      this.ajouter(p[0], p[1]);
    }
    this.masquer();
  }
  /** Un seul ruban le long de la ligne, au lieu d'un cache par morceau. */
  override ourler(pts: Trait, w = 1.3): this {
    this._vider();
    this.nLigne = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i] as readonly [number, number];
      const { ligne: l, nLigne: n } = this;
      if (!Number.isFinite(p[0] + p[1])) continue;
      const seul = n === 0 || distance(l[2 * n - 2] ?? 0, l[2 * n - 1] ?? 0, p[0] + 0.5, p[1] + 0.5) > 1e-6;
      if (seul) this.ajouter(p[0] + 0.5, p[1] + 0.5);
    }
    const { ligne: l, nLigne: n, x: X, y: Y, z } = this;
    if (n < 2) return this;
    const rang = this.rangSuivant();
    const premier = this.reserver(2 * n, RUBAN);
    let ux = 0;
    let uy = 0;
    for (let i = 0; i < n; i++) {
      const x = l[2 * i] as number;
      const y = l[2 * i + 1] as number;
      let vx = ux;
      let vy = uy;
      if (i + 1 < n) {
        vx = (l[2 * i + 2] as number) - x;
        vy = (l[2 * i + 3] as number) - y;
        const d = Math.sqrt(vx * vx + vy * vy);
        vx /= d;
        vy /= d;
      }
      if (i === 0) {
        ux = vx;
        uy = vy;
      }
      // Entre deux morceaux, le ruban passe par la bissectrice ; à un angle vif, il s'arrête à deux fois sa largeur.
      let nx = -(uy + vy);
      let ny = ux + vx;
      const q = Math.sqrt(nx * nx + ny * ny);
      const large = q > 1 ? (2 * w) / q / q : w;
      if (q > 1e-6) {
        nx *= large;
        ny *= large;
      }
      const bout = i === 0 ? -0.4 : i === n - 1 ? 0.4 : 0;
      const [cx, cy] = [x + vx * bout, y + vy * bout];
      this.sommet(premier + 2 * i, X + (cx + nx) * z, Y + (cy + ny) * z, rang);
      this.sommet(premier + 2 * i + 1, X + (cx - nx) * z, Y + (cy - ny) * z, rang);
      ux = vx;
      uy = vy;
    }
    return this;
  }
  private rangSuivant(): number {
    if (this.rang + 2 >= RANGS) {
      this.pousser();
      this.gl.depthMask(true);
      this.gl.disable(this.gl.SCISSOR_TEST);
      this.gl.clear(this.gl.DEPTH_BUFFER_BIT);
      this.rang = 0;
    }
    return ++this.rang;
  }
  /** De la place pour un cache de plus ; rend son premier sommet. */
  private reserver(combien: number, sorte: number): number {
    const premier = this.nSommets;
    if (PAR_SOMMET * (premier + combien) > this.sommets.length) {
      const plus = new Float32Array(2 * PAR_SOMMET * (premier + combien));
      plus.set(this.sommets);
      this.sommets = plus;
    }
    this.nSommets += combien;
    this.caches.push(premier, combien, sorte);
    return premier;
  }
  /** Le contour qu'on vient de lire devient un cache, au rang suivant. */
  private masquer(): void {
    const { ligne: l, nLigne: n, x: X, y: Y, z } = this;
    const rang = this.rangSuivant();
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < 2 * n; i += 2) {
      cx += l[i] as number;
      cy += l[i + 1] as number;
    }
    cx /= n;
    cy /= n;
    // Vu de son milieu, son contour tourne toujours dans le même sens, et fait un seul tour : un éventail le remplit.
    let sens = 0;
    let passages = 0;
    let etoile = true;
    let ax = (l[2 * n - 2] as number) - cx;
    let ay = (l[2 * n - 1] as number) - cy;
    for (let i = 0; i < 2 * n; i += 2) {
      const bx = (l[i] as number) - cx;
      const by = (l[i + 1] as number) - cy;
      const c = ax * by - ay * bx;
      if (c > 1e-9 || c < -1e-9) {
        const q = c > 0 ? 1 : -1;
        if (sens === 0) sens = q;
        else if (sens !== q) etoile = false;
      }
      if (ay < 0 !== by < 0) passages++;
      ax = bx;
      ay = by;
    }
    if (passages !== 2) etoile = false;
    const premier = this.reserver(etoile ? n + 2 : n + 4, etoile ? ETOILE : QUELCONQUE);
    if (etoile) {
      this.sommet(premier, X + cx * z, Y + cy * z, rang);
      for (let i = 0; i < n; i++)
        this.sommet(premier + 1 + i, X + (l[2 * i] as number) * z, Y + (l[2 * i + 1] as number) * z, rang);
      this.sommet(premier + 1 + n, X + (l[0] as number) * z, Y + (l[1] as number) * z, rang);
      return;
    }
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = X + (l[2 * i] as number) * z;
      const y = Y + (l[2 * i + 1] as number) * z;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      this.sommet(premier + i, x, y, rang);
    }
    // Le rectangle qui l'entoure, à la suite.
    this.sommet(premier + n, x0 - 1, y0 - 1, rang);
    this.sommet(premier + n + 1, x1 + 1, y0 - 1, rang);
    this.sommet(premier + n + 2, x0 - 1, y1 + 1, rang);
    this.sommet(premier + n + 3, x1 + 1, y1 + 1, rang);
  }
  private sommet(i: number, x: number, y: number, rang: number): void {
    const { sommets: s } = this;
    s[3 * i] = x;
    s[3 * i + 1] = y;
    s[3 * i + 2] = rang;
  }
  protected override _voile(k: number): void {
    this.pousser();
    const { gl, l, h } = this;
    this.ouvrir(this.dedans);
    this.plat(new Float32Array([0, 0, 0, l, 0, 0, 0, h, 0, l, h, 0]), Math.min(Math.max(1 - k, 0), 1));
    this.melanger(gl.FUNC_ADD, gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }

  // --- Les photos : ce que font les passages d'un dessin à l'autre --------------------------------------

  /** Poser une photo ou un dessin, décalé ; « garde(x, y) » : ce qu'on en garde, à chaque point. Elle dit une seule force, là où
   * l'on garde quelque chose ; son bord va de point en point, et un ruban noir le couvre toujours (« ourler »). */
  coller(image: Photo | Page, garde: Garde | null | undefined, dx = 0, dy = 0): void {
    if (garde === null || garde === undefined) this.gardes.fill(255);
    else this.demander(garde);
    if ('tracer' in image) return this.devoiler(image, dx, dy);
    const force = this.gardes.reduce((a, b) => (b > a ? b : a), 0);
    if (force === 0) return;
    const coins = this.bandes((v) => 2 * v > force).map(([x, y]) => [x, y, (x - dx) / LARGE, (y - dy) / HAUT]);
    this.poser(image, force / 255, null, coins);
  }
  /** Poser une photo retournée comme une feuille, sur du noir : « m » dit d'où vient chaque point, « F » la feuille, « k » sa
   * force. */
  refleter(photo: Photo, m: (x: number, y: number) => readonly [number, number], F: Trait, k: number): void {
    const coin = (x: number, y: number): number[] => {
      const [a, b] = m(x - 0.5, y - 0.5);
      return [a + 0.5, b + 0.5, x / LARGE, y / HAUT];
    };
    const feuille = F.flatMap(([x, y]) => [this.x + (x + 0.5) * this.z, this.y + (y + 0.5) * this.z, 0]);
    const [a, b, c, d] = [coin(0, 0), coin(LARGE, 0), coin(0, HAUT), coin(LARGE, HAUT)];
    this.poser(photo, lumiere(k * 15), new Float32Array(feuille), [a, b, c, c, b, d]);
  }
  /** Une photo attend elle aussi la fin de l'image : elle part la première. Ce qui est déjà tracé dans cette case part donc avant
   * elle ; les autres cases sont ailleurs sur l'écran. « coins » : des triangles, de chaque sommet sa place sur la dalle, puis
   * dans la photo. */
  private poser(
    photo: Photo,
    force: number,
    feuille: Float32Array | null,
    coins: readonly (readonly number[])[],
  ): void {
    this._vider();
    if (this.n > this.dejaN || this.caches.length > this.dejaC) this.pousser();
    const places = coins.flatMap(([x = 0, y = 0, u = 0, v = 0]) => [this.x + x * this.z, this.y + y * this.z, u, v]);
    this.poses.push({ photo, force, feuille, places: new Float32Array(places), fenetre: this.dedans });
  }
  /** Tracer un dessin, puis cacher ce qu'on n'en garde pas. */
  private devoiler(page: Page, dx: number, dy: number): void {
    const { x: X, y: Y, z, coupe } = this;
    this._vider();
    page.tracer(dx, dy);
    this.placer(X, Y, z, coupe as Zone);
    const cachees = this.bandes((v) => v < 128);
    if (cachees.length === 0) return;
    const rang = this.rangSuivant();
    let i = this.reserver(cachees.length, VOLET);
    for (const [x, y] of cachees) this.sommet(i++, X + x * z, Y + y * z, rang);
  }
  /** Les points dont la garde est « bonne », en triangles : ligne par ligne, et deux lignes pareilles font une seule bande. */
  private bandes(bonne: (v: number) => boolean): [number, number][] {
    const { gardes: m } = this;
    const l: [number, number][] = [];
    let ici: number[] = [];
    let haut = 0;
    for (let y = 0; y <= HAUT; y++) {
      const bords: number[] = [];
      if (y < HAUT)
        for (let x = 0, dedans = false; x <= LARGE; x++) {
          const oui = x < LARGE && bonne(m[y * LARGE + x] as number);
          if (oui !== dedans) bords.push(x);
          dedans = oui;
        }
      if (y < HAUT && bords.length === ici.length && bords.every((v, i) => v === ici[i])) continue;
      for (let i = 0; i < ici.length; i += 2) {
        const [a, b] = [ici[i] ?? 0, ici[i + 1] ?? 0];
        l.push([a, haut], [b, haut], [a, y], [a, y], [b, haut], [b, y]);
      }
      ici = bords;
      haut = y;
    }
    return l;
  }
  /** Un pavé dont les quatre coins disent pareil dit pareil partout : seul le bord entre deux pages se demande point par point. */
  private demander(garde: Garde): void {
    const { gardes: m, coinsGardes: c } = this;
    const dire = (x: number, y: number): number => (255 * Math.min(Math.max(garde(x, y) || 0, 0), 1)) | 0;
    const [l, h] = [LARGE / PAVE, HAUT / PAVE];
    for (let j = 0, i = 0; j <= h; j++)
      for (let k = 0; k <= l; k++) c[i++] = dire(Math.min(k * PAVE, LARGE - 1), Math.min(j * PAVE, HAUT - 1));
    for (let j = 0; j < h; j++)
      for (let k = 0; k < l; k++) {
        const i = j * (l + 1) + k;
        const v = c[i] as number;
        const pareil = v === c[i + 1] && v === c[i + l + 1] && v === c[i + l + 2];
        for (let y = j * PAVE; y < (j + 1) * PAVE; y++)
          for (let x = k * PAVE; x < (k + 1) * PAVE; x++) m[y * LARGE + x] = pareil ? v : dire(x, y);
      }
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
    gl.vertexAttribPointer(0, PAR_SOMMET, gl.FLOAT, false, 0, 0);
  }
  /** Tout ce qui attend, à l'écran : les photos, les caches, puis les traits. */
  private pousser(): void {
    const { gl, plages: p, fenetres: f, caches, n } = this;
    if (this.poses.length > 0) this.poserLesPhotos();
    if (n === 0 && caches.length === 0) return;
    p.push(n, caches.length);
    gl.enable(gl.DEPTH_TEST);
    if (caches.length > 0) this.poserLesCaches();
    if (n > 0) this.poserLesTraits();
    gl.disable(gl.DEPTH_TEST);
    this.capsules += n;
    this.n = this.nSommets = caches.length = p.length = f.length = this.dejaN = this.dejaC = 0;
    this.plage();
  }
  private poserLesPhotos(): void {
    const { gl } = this;
    for (const { photo, force, feuille, places, fenetre } of this.poses) {
      this.ouvrir(fenetre);
      if (feuille !== null) {
        // Le pochoir retient la feuille ; elle est noire, puis la photo s'y pose.
        this.plat(feuille, 1);
        gl.enable(gl.STENCIL_TEST);
        gl.colorMask(false, false, false, false);
        gl.stencilFunc(gl.ALWAYS, 0, 1);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
        gl.drawArrays(gl.TRIANGLE_FAN, 0, feuille.length / PAR_SOMMET);
        gl.colorMask(true, true, true, true);
        gl.stencilFunc(gl.NOTEQUAL, 0, 1);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
        gl.drawArrays(gl.TRIANGLE_FAN, 0, feuille.length / PAR_SOMMET);
      }
      gl.useProgram(this.images);
      gl.uniform1f(this.u.force, force);
      gl.bindTexture(gl.TEXTURE_2D, photo.image);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.places);
      gl.bufferData(gl.ARRAY_BUFFER, places, gl.STREAM_DRAW);
      this.attributs(2);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
      if (feuille === null) this.melanger(gl.FUNC_ADD, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      else this.melanger(this.max, gl.ONE, gl.ONE);
      gl.drawArrays(gl.TRIANGLES, 0, places.length / 4);
      gl.disable(gl.BLEND);
      if (feuille === null) continue;
      gl.disable(gl.STENCIL_TEST);
      gl.clear(gl.STENCIL_BUFFER_BIT);
    }
    this.poses.length = 0;
  }
  /** Du noir, et le rang de chacun. Du dernier au premier : là où deux se recouvrent, seul le dernier se peint. */
  private poserLesCaches(): void {
    const { gl, plages: p, fenetres: f, caches } = this;
    this.plat(this.sommets.subarray(0, PAR_SOMMET * this.nSommets), 1);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    for (let k = f.length - 1; k >= 0; k--) {
      const [de, a] = [p[2 * k + 1] ?? 0, p[2 * k + 3] ?? 0];
      if (de === a) continue;
      this.ouvrir(f[k] ?? null);
      for (let i = a - 3; i >= de; i -= 3) {
        const premier = caches[i] ?? 0;
        const combien = caches[i + 1] ?? 0;
        const sorte = caches[i + 2];
        if (sorte === VOLET) {
          gl.colorMask(false, false, false, false);
          gl.drawArrays(gl.TRIANGLES, premier, combien);
          gl.colorMask(true, true, true, true);
          continue;
        }
        if (sorte !== QUELCONQUE) {
          gl.drawArrays(sorte === ETOILE ? gl.TRIANGLE_FAN : gl.TRIANGLE_STRIP, premier, combien);
          continue;
        }
        // Une forme quelconque : le pochoir retient ce qui est dedans, et le rectangle qui l'entoure s'y peint.
        gl.enable(gl.STENCIL_TEST);
        gl.colorMask(false, false, false, false);
        gl.depthMask(false);
        gl.stencilFunc(gl.ALWAYS, 0, 1);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
        gl.drawArrays(gl.TRIANGLE_FAN, premier, combien - 4);
        gl.colorMask(true, true, true, true);
        gl.depthMask(true);
        gl.stencilFunc(gl.NOTEQUAL, 0, 1);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO);
        gl.drawArrays(gl.TRIANGLE_STRIP, premier + combien - 4, 4);
        gl.disable(gl.STENCIL_TEST);
      }
    }
  }
  private poserLesTraits(): void {
    const { gl, instances: q, plages: p, fenetres: f } = this;
    gl.useProgram(this.traits);
    this.attributs(3);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.coins);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tampon);
    // Un tampon neuf à chaque fois : la carte graphique lit peut-être encore l'autre.
    gl.bufferData(gl.ARRAY_BUFFER, this.t.subarray(0, this.n * PAR_CAPSULE), gl.STREAM_DRAW);
    q.vertexAttribDivisorANGLE(1, 1);
    q.vertexAttribDivisorANGLE(2, 1);
    gl.depthMask(false);
    gl.depthFunc(gl.LEQUAL);
    this.melanger(this.max, gl.ONE, gl.ONE);
    const pas = PAR_CAPSULE * 4;
    for (let k = 0; k < f.length; k++) {
      const [de, a] = [p[2 * k] ?? 0, p[2 * k + 2] ?? 0];
      if (de === a) continue;
      this.ouvrir(f[k] ?? null);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, pas, de * pas);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, pas, de * pas + 16);
      q.drawArraysInstancedANGLE(gl.TRIANGLE_STRIP, 0, 4, a - de);
    }
    gl.disable(gl.BLEND);
  }
}

const distance = (ax: number, ay: number, bx: number, by: number): number =>
  Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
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
