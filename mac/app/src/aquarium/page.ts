// La page de l'iPad. L'Atelier la sert lui-même sur le Wi-Fi ; l'app de l'iPad l'embarque aussi, pour avoir quelque chose
// à montrer quand le Mac n'est pas là. Un seul fichier, fabriqué par outils/aquarium.mjs.
import './secours';
import { Demo } from './demo';
import { Ecran } from './ecran';
import { Lien } from './lien';

/** Vrai dans la page d'exemple, qui joue toute seule (outils/aquarium.mjs --demo). */
declare const DEMO: boolean;
/** L'app de l'iPad écrit au journal de l'appareil ce que la page lui dit ; dans Safari, personne n'écoute. */
interface AppDeLIPad {
  readonly webkit?: { readonly messageHandlers?: { readonly journal?: { postMessage(texte: string): void } } };
}
const noter = (texte: string): void =>
  (window as unknown as AppDeLIPad).webkit?.messageHandlers?.journal?.postMessage(texte);
window.addEventListener('error', (e) => noter(`erreur : ${e.message} (${e.lineno}:${e.colno})`));

/** Les finesses de l'image, en points de l'écran par point de la page : la plus fine qui tient la cadence. */
const FINESSES = [2, 1.6, 1.3, 1] as const;
/** On juge la cadence sur ce temps, en millisecondes ; au-dessous de tant d'images par seconde, on descend d'une finesse. Mais
 * seulement si le calcul, lui, tient dans l'image : une image moins fine soulage la carte graphique, pas le processeur. */
const JUGER = 2500;
const CADENCE = 48;
const CALCUL = 13;

const canvas = document.querySelector('canvas');
if (canvas === null) throw new Error('canvas');
const ecran = new Ecran(canvas);
let finesse = 0;
const tailler = (): void => {
  const f = Math.min(FINESSES[finesse] ?? 1, window.devicePixelRatio || 1);
  ecran.toile.tailler(window.innerWidth * f, window.innerHeight * f);
};
tailler();
window.addEventListener('resize', tailler);
window.addEventListener('orientationchange', () => setTimeout(tailler, 350));

// L'app passée derrière une autre, iOS peut reprendre sa carte graphique à la page : elle repart de rien.
canvas.addEventListener('webglcontextlost', () => setTimeout(() => location.reload(), 300));

const demo = DEMO ? new Demo() : null;
if (demo === null) {
  // La page vient d'un Mac ; embarquée dans l'app, elle attend qu'on lui en trouve un.
  const lien = new Lien(
    location.protocol === 'http:' ? location.host : '',
    (n, ms) => ecran.recevoir(n, ms),
    () => ecran.perdre(),
    noter,
  );
  ecran.repondre = (r) => lien.dire(r);
} else ecran.repondre = (r) => r.quoi === 'suivante' && demo.suivante(performance.now() / 1000);

// --- Le doigt ---------------------------------------------------------------------------------------

/** Un doigt : la vue suivante, ou la pieuvre qui rit ; quand rien ne joue, elle le suit des yeux. Deux : le grand dessin seul, ou les trois. Trois : la cadence, écrite en petit. */
let releve: HTMLElement | null = null;
const refuser = (e: Event): void => e.preventDefault();
for (const quoi of ['touchmove', 'gesturestart', 'contextmenu'])
  document.addEventListener(quoi, refuser, { passive: false });
let doigts = 0;
const viser = (x: number, y: number): void =>
  ecran.viser((x / window.innerWidth) * canvas.width, (y / window.innerHeight) * canvas.height);
const suivre = (e: TouchEvent): void => {
  const doigt = e.touches[0];
  if (doigt !== undefined) viser(doigt.clientX, doigt.clientY);
};
document.addEventListener('touchmove', suivre);
document.addEventListener('mousemove', (e) => viser(e.clientX, e.clientY));
document.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    doigts = Math.max(doigts, e.touches.length);
    suivre(e);
  },
  { passive: false },
);
document.addEventListener('touchend', (e) => {
  if (e.touches.length > 0) return;
  if (doigts >= 3) relever();
  else if (doigts === 2) ecran.seul = !ecran.seul;
  else ecran.toucher();
  doigts = 0;
});
document.addEventListener('mouseup', (e) => (e.altKey ? (ecran.seul = !ecran.seul) : ecran.toucher()));
function relever(): void {
  if (releve !== null) {
    releve.remove();
    releve = null;
    return;
  }
  releve = document.createElement('div');
  releve.style.cssText =
    'position:fixed;left:50%;top:6px;transform:translateX(-50%);font:11px Menlo,monospace;color:#889';
  document.body.appendChild(releve);
}

// --- Les images -------------------------------------------------------------------------------------

let [images, depuis, travail, vue] = [0, 0, 0, 0];
const battre = (ms: number): void => {
  requestAnimationFrame(battre);
  const n = performance.now();
  if (demo !== null) ecran.recevoir(demo.nouvelle(n / 1000), n);
  ecran.image(n);
  travail += performance.now() - n;
  images++;
  // Revenue d'une pause : ce temps-là ne compte pas.
  if (ms - vue > 400) [images, depuis, travail] = [0, ms, 0];
  vue = ms;
  if (ms - depuis < JUGER) return;
  const cadence = (images * 1000) / (ms - depuis);
  const mesure = `${cadence.toFixed(0)} i/s · ${(travail / images).toFixed(1)} ms · ${ecran.toile.capsules} · ${canvas.width}×${canvas.height}`;
  if (releve !== null) releve.textContent = mesure;
  noter(mesure);
  if (cadence < CADENCE && travail / images < CALCUL && finesse < FINESSES.length - 1) {
    finesse++;
    tailler();
  }
  [images, depuis, travail] = [0, ms, 0];
};
requestAnimationFrame(battre);
