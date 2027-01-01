'use strict';
// La démonstration : les molettes tournent toutes seules, avec le vrai synthé. Un geste de la main, et elle s'arrête.
const ARRET = Symbol('arrêt'); let jeton = 0; const boutonMontre = document.getElementById('montre');
interrompre = () => { if (texte === null) return; jeton++; texte = null; D.seul = D.general = 0; boutonMontre.textContent = 'Montre-moi'; for (const b of document.querySelectorAll('.gestes .montre')) b.classList.remove('montre'); for (let i = 0; i < 5; i++) if (boutons[i].classList.contains('tenue')) main.lacher(i); };
/** De quoi jouer : attendre, tourner vers une valeur, cliquer, tenir. `j` : son jeton ; s'il n'est plus le bon, tout s'arrête. */
function joueur(j) {
  const dormir = (s) => new Promise((ok, non) => { setTimeout(() => (j === jeton ? ok() : non(ARRET)), s * 1000); });
  const crans = async (i, n, duree, tenue = false) => { const pas = Math.abs(n), s = Math.sign(n); for (let k = 0; k < pas; k++) { main.tourner(i, s, tenue); await dormir(duree / pas); } };
  return {
    dormir, crans, dire(t) { texte = t; },
    /** Tourne la molette i jusqu'à ce que son réglage vaille x. */
    async vers(i, x, duree = 1.2) { const la = () => lire(ici())[i]; const sens = Math.sign(x - la()); for (let k = 0; k < 400 && Math.abs(la() - x) > 0.5 && Math.sign(x - la()) === sens; k++) { const d = x - la(), v = la(); main.tourner(i, sens); if (la() === v) break; await dormir(duree / Math.min(60, Math.max(4, Math.abs(d) + k))); } },
    async clic(i) { main.cliquer(i); await dormir(0.2); },
    async tenu(i, n, duree) { main.tenir(i); await dormir(0.35); await crans(i, n, duree, true); await dormir(0.5); main.lacher(i); },
    async page(f, duree = 1) { const l = pagesDe(), a = rang(), b = l.findIndex((p) => p.f === f); if (b >= 0 && b !== a) await crans(TAKO, b - a, duree); },
  };
}
const HISTOIRE = [
  ['Une basse. Chaque cran de la molette Tako est un écran du son.', async (o) => { await o.page('ciel', 1.4); await o.dormir(0.7); }],
  ['On choisit un son : une étoile.', async (o) => { await o.crans(1, 1, 0.8); await o.dormir(1); await o.crans(1, 1, 0.8); await o.dormir(1.5); }],
  ['Quatre crans plus loin : le filtre. On l’ouvre.', async (o) => { await o.page('iris', 1.1); await o.dormir(0.4); await o.vers(0, 8, 1); await o.dormir(0.5); await o.vers(0, 74, 2.4); await o.vers(1, 60, 0.9); await o.dormir(0.6); }],
  ['Tenir et tourner : il s’ouvre et se ferme tout seul.', async (o) => { await o.vers(0, 38, 0.8); await o.tenu(0, 38, 1.5); await o.dormir(3); }],
  ['Un clic : comme avant. Un autre : comme tu l’as fait.', async (o) => { await o.vers(3, 45, 0.9); await o.dormir(0.8); await o.clic(3); await o.dormir(1.4); await o.clic(3); await o.dormir(1); await o.clic(3); await o.dormir(0.4); }],
  ['Un cran encore : la forme du son dans le temps.', async (o) => { await o.page('montagnes', 0.4); await o.dormir(0.4); await o.vers(2, 0, 1.2); await o.dormir(0.5); await o.vers(1, 170, 1.4); await o.dormir(1.3); }],
  ['La pieuvre mime quatre sons gardés. Tous les réglages bougent d’un coup.', async (o) => { await o.page('mime', 1.4); await o.dormir(0.4); await o.vers(1, 80, 1.6); await o.dormir(0.9); await o.vers(3, 70, 1.4); await o.dormir(1.1); }],
  ['Il te plaît ? Tako tenue, dernière molette : gardé.', async (o) => { main.tenir(TAKO); await o.dormir(1.3); await o.clic(3); main.lacher(TAKO); await o.dormir(1.4); }],
  ['Au bout de la ligne, un écran par effet de la piste.', async (o) => { await o.page('herisson', 1.5); await o.dormir(0.4); await o.vers(1, 30, 1.2); await o.dormir(0.7); await o.page('ricochets', 0.4); await o.dormir(0.5); await o.vers(3, 60, 1.2); await o.dormir(1); }],
  ['Tako tenue et tournée : une autre piste, sans lâcher l’écran.', async (o) => { main.tenir(TAKO); await o.dormir(0.3); await o.crans(TAKO, 1, 0.9); await o.crans(TAKO, 1, 0.9); await o.dormir(0.5); await o.crans(TAKO, -2, 1.2); await o.dormir(0.5); main.lacher(TAKO); await o.dormir(0.7); }],
  ['Un clic sur Tako : le live, tout le morceau.', async (o) => { D.seul = D.general = 0; await o.clic(TAKO); await o.dormir(1.3); await o.tenu(0, 70, 1.6); await o.dormir(0.5); await o.vers(1, 45, 1); await o.dormir(1); await o.clic(1); }],
  ['On tient un effet, il lâche avec la main.', async (o) => { await o.page('ruban', 0.4); await o.dormir(0.4); await o.tenu(0, 75, 1.4); await o.dormir(0.5); await o.tenu(3, 85, 1.4); await o.dormir(0.8); }],
  ['Et ta scène part à la mesure.', async (o) => { await o.page('roue', 1.2); await o.vers(0, 6, 0.8); await o.clic(0); await o.dormir(3.4); }],
];
async function raconter() {
  const j = ++jeton, o = joueur(j); boutonMontre.textContent = 'Arrêter'; texte = ''; plan(false); D = documentNeuf(); REPERES = { patches: copie(D.patches), chaines: copie(D.chaines) }; S.defaire = []; S.autre = {}; S.ligne = LIGNE_SOUND; S.page[0] = 'iris'; S.libre = S.annonce = S.allume = S.demande = null; S.piste = 1; D.seul = 1; D.general = 8; if (!S.joue) S.joue = true;
  try { for (const [t, faire] of HISTOIRE) { o.dire(t); await faire(o); } o.dire('À toi.'); await o.dormir(2.2); } catch (x) { if (x !== ARRET) throw x; } finally { if (j === jeton) { D.seul = D.general = 0; interrompre(); } }
}
boutonMontre.addEventListener('click', () => { if (texte !== null) { interrompre(); return; } document.getElementById('pupitre').scrollIntoView({ block: 'start' }); ouvrirSon(); raconter(); });
/** Les six gestes : on touche la ligne, l'appareil le fait. */
const GESTES = {
  page: async (o) => { await o.crans(TAKO, 3, 1.5); }, live: async (o) => { await o.clic(TAKO); await o.dormir(1.4); await o.clic(TAKO); }, plan: async (o) => { main.tenir(TAKO); await o.dormir(1.6); await o.crans(TAKO, 1, 0.8); await o.dormir(0.9); await o.crans(TAKO, -1, 0.8); await o.dormir(0.6); main.lacher(TAKO); },
  valeur: async (o) => { await o.crans(0, 22, 1); await o.crans(0, -14, 0.8); }, avant: async (o) => { if (lire(ici())[0] === depart(ici(), 0)) await o.crans(0, 24, 1); await o.dormir(0.5); await o.clic(0); await o.dormir(1.1); await o.clic(0); await o.dormir(0.6); }, bouge: async (o) => { await o.tenu(0, 28, 1.3); await o.dormir(3.4); },
};
for (const b of document.querySelectorAll('[data-geste]')) b.addEventListener('click', async () => {
  interrompre(); const j = ++jeton, o = joueur(j), g = b.dataset.geste; texte = b.textContent.trim().replace(/\s+/g, ' ').replace(/^(Tenir et tourner|\S+) (.)/, (_, x, y) => `${x} : ${y}`); b.classList.add('montre'); boutonMontre.textContent = 'Arrêter'; if (g !== 'live' && (S.ligne !== LIGNE_SOUND || (g !== 'page' && !LIENS[ici().f]))) montrer({ f: estKit() ? 'goutte' : 'iris' });
  document.getElementById('pupitre').scrollIntoView({ block: 'start' }); try { await o.dormir(0.25); await GESTES[g](o); await o.dormir(0.8); } catch (x) { if (x !== ARRET) throw x; } finally { if (j === jeton) interrompre(); }
});
