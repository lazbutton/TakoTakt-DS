'use strict';
// La démonstration : les molettes tournent toutes seules, avec le vrai synthé. Un geste de la main, et elle s'arrête.
const ARRET = Symbol('arrêt'); let jeton = 0; const boutonMontre = document.getElementById('montre');
interrompre = () => { if (texte === null) return; jeton++; texte = null; D.seul = D.general = 0; boutonMontre.textContent = 'Montre-moi'; for (const b of document.querySelectorAll('#gestes .montre')) b.classList.remove('montre'); for (const i of Object.keys(S.enfonce)) main.relever(+i); };
/** De quoi jouer : attendre, tourner vers une valeur, cliquer, tenir. `j` : son jeton ; s'il n'est plus le bon, tout s'arrête. */
function joueur(j) {
  const dormir = (s) => new Promise((ok, non) => { setTimeout(() => (j === jeton ? ok() : non(ARRET)), s * 1000); });
  const crans = async (i, n, duree) => { const pas = Math.abs(n), s = Math.sign(n); for (let k = 0; k < pas; k++) { main.tourner(i, s); await dormir(duree / pas); } };
  return {
    dormir, crans, dire(t) { texte = t; },
    /** Tourne la molette i jusqu'à ce que son réglage vaille x. */
    async vers(i, x, duree = 1.2) { const la = () => lire(ici())[i], sens = Math.sign(x - la()); for (let k = 0; k < 400 && Math.abs(la() - x) > 0.5 && Math.sign(x - la()) === sens; k++) { const d = x - la(), v = la(); main.tourner(i, sens); if (la() === v) break; await dormir(duree / Math.min(60, Math.max(4, Math.abs(d) + k))); } },
    async clic(i) { main.cliquer(i); await dormir(0.2); }, async derriere() { main.cliquer(TAKO); await dormir(0.5); }, async deux() { main.cliquer(TAKO); await dormir(0.13); main.cliquer(TAKO); await dormir(0.5); },
    async tenu(i, n, duree) { main.presser(i); await dormir(0.15); await crans(i, n, duree); await dormir(0.45); main.relever(i); },
    async piste(n, duree) { main.presser(TAKO); await dormir(0.1); await crans(TAKO, n, duree); await dormir(0.5); main.relever(TAKO); await dormir(0.7); },
    /** Une commande : Tako tenue, puis le signe k, cliqué ou tenu. */
    async commande(k, tenue = false) { main.presser(TAKO); await dormir(0.9); main.presser(k); await dormir(tenue ? 0.6 : 0.08); main.relever(k); await dormir(0.25); main.relever(TAKO); await dormir(1.1); },
    async page(nom, duree = 1) { const l = famillesDe(), a = rang(), b = l.findIndex((p) => p.nom === nom); if (b >= 0 && b !== a) await crans(TAKO, b - a, duree); else S.etage = 0; }, async lieu(l) { if (S.ligne === l) return; main.presser(TAKO); await dormir(0.7); await crans(0, l - S.ligne, 0.4 * Math.abs(l - S.ligne)); await dormir(0.5); main.relever(TAKO); await dormir(0.3); },
  };
}
const HISTOIRE = [
  ['Une basse. Ses quatre réglages sont sous tes quatre molettes.', async (o) => { await o.vers(0, 8, 0.9); await o.dormir(0.4); await o.vers(0, 72, 2.2); await o.vers(1, 58, 0.9); await o.dormir(0.8); }],
  ['Un clic sur Tako : ce qu’il y a derrière.', async (o) => { await o.derriere(); await o.dormir(0.5); await o.vers(1, 10, 1); await o.dormir(0.4); await o.vers(1, 62, 1.4); await o.dormir(0.8); }],
  ['Tenir et tourner : il bouge tout seul.', async (o) => { await o.derriere(); await o.derriere(); await o.vers(0, 38, 0.7); await o.tenu(0, 38, 1.4); await o.dormir(2.6); }],
  ['Un clic : avant. Un autre : après.', async (o) => { await o.clic(0); await o.dormir(1.3); await o.clic(0); await o.dormir(1.3); await o.clic(0); await o.dormir(0.5); }],
  ['Tako tourne, l’écran change. Ici, la forme du son.', async (o) => { await o.page('ENV', 1.1); await o.vers(2, 0, 1); await o.dormir(0.4); await o.vers(1, 170, 1.3); await o.dormir(1.2); }],
  ['La pieuvre mime quatre sons gardés : tout change d’un coup.', async (o) => { await o.page('PICK', 1); await o.derriere(); await o.vers(1, 80, 1.5); await o.dormir(0.8); await o.vers(3, 70, 1.3); await o.dormir(1); }],
  ['Un effet, et derrière lui tous ses réglages.', async (o) => { await o.page('FX', 1); await o.dormir(0.7); await o.derriere(); await o.vers(1, 30, 1.1); await o.dormir(0.6); await o.derriere(); await o.dormir(1); }],
  ['Tako enfoncée et tournée : une autre piste, puis chaque fût du kit.', async (o) => { D.seul = D.general = 0; await o.page('TONE', 0.9); await o.piste(3, 1.2); await o.piste(1, 0.3); await o.vers(0, 9, 0.9); await o.dormir(0.8); await o.clic(0); await o.dormir(0.5); }],
  ['COMPO. Une idée par cran, et la tienne n’est jamais perdue.', async (o) => { await o.piste(-3, 0.9); await o.lieu(COMPO); await o.page('IDEA', 0.5); await o.crans(0, 1, 0.3); await o.dormir(1.5); await o.crans(0, 1, 0.3); await o.dormir(1.5); await o.crans(0, 1, 0.3); await o.dormir(1.6); await o.clic(0); await o.dormir(0.9); }],
  ['Tout te plaît ? Plante un drapeau.', async (o) => { await o.commande(3, true); await o.dormir(0.4); }],
  ['Le live : un bras par piste, et sa variation. Elle part à la mesure.', async (o) => { await o.lieu(LIVE); await o.page('ARMS', 0.3); await o.dormir(0.5); await o.crans(1, 1, 0.3); await o.crans(2, 1, 0.3); await o.dormir(2.4); await o.clic(0); await o.dormir(1); await o.clic(0); await o.dormir(0.6); }],
  ['Un réglage sur tous les bras à la fois.', async (o) => { await o.page('KNOBS', 0.5); await o.vers(0, 12, 1.6); await o.dormir(0.5); await o.vers(0, 70, 1.5); await o.dormir(0.6); }],
  ['On tient un effet, il lâche avec la main.', async (o) => { await o.page('HOLD', 0.5); await o.tenu(0, 12, 1.1); await o.dormir(0.5); await o.tenu(3, 12, 1.1); await o.dormir(0.6); }],
  ['Et la scène part quand tu veux.', async (o) => { await o.page('SCENES', 0.8); await o.vers(0, 6, 0.6); await o.clic(0); await o.dormir(3.6); }],
  ['Trop loin ? Tout revient au drapeau.', async (o) => { await o.commande(2, true); await o.dormir(1); }],
  ['Et ce que tu touches dans l’app vient sous tes doigts.', async (o) => { await o.deux(); souris('accord.voicing'); await o.dormir(0.8); await o.crans(0, 2, 0.8); await o.dormir(0.9); souris('lfo3.vitesse'); await o.dormir(1.2); }],
];
function departNeuf() { plan(false); D = documentNeuf(); REPERES = copie(D); Object.assign(S, { defaire: [], refaire: [], autre: {}, ligne: SOUND, avantLui: LIVE, page: MODES.map((m) => ({ i: m.pages[0].nom, k: (m.kit ?? m.pages)[0].nom })), etage: 0, libre: null, annonce: null, allume: null, demande: null, lettres: {}, piste: 1, fut: -1, osc: 0, lfo: 0, pas: 1, accord: 0, place: 0, drapeau: null, rec: false, capture: null, yoyo: 0 }); S.page[SOUND] = { i: 'TONE', k: 'TONE' }; if (!S.joue) S.joue = true; }
async function raconter() {
  const j = ++jeton, o = joueur(j); boutonMontre.textContent = 'Arrêter'; texte = ''; departNeuf(); D.seul = 1; D.general = 6;
  try { for (const [t, faire] of HISTOIRE) { o.dire(t); await faire(o); } o.dire('À toi.'); await o.dormir(2.2); } catch (x) { if (x !== ARRET) throw x; } finally { if (j === jeton) { D.seul = D.general = 0; interrompre(); } }
}
boutonMontre.addEventListener('click', () => { if (texte !== null) { interrompre(); return; } document.getElementById('pupitre').scrollIntoView({ block: 'start' }); ouvrirSon(); raconter(); });
/** Un geste à la fois : on touche sa ligne, l'appareil le fait. */
const GESTES = {
  compo: ['COMPO : un clic pose une note ; tenue et tournée, toutes montent', async (o) => { choisirPiste(3); montrer({ f: 'oiseaux' }); await o.dormir(0.6); await o.crans(0, 2, 0.5); await o.clic(0); await o.dormir(0.5); await o.crans(1, 3, 0.6); await o.dormir(0.7); await o.tenu(1, 3, 0.9); await o.dormir(1.2); await o.tenu(1, -3, 0.7); await o.clic(0); }],
  son: ['SOUND : un clic, avant, après ; tenue et tournée, il bouge tout seul', async (o) => { choisirPiste(1); montrer({ f: 'iris' }); await o.dormir(0.4); await o.crans(0, 24, 1); await o.dormir(0.4); await o.clic(0); await o.dormir(0.9); await o.clic(0); await o.dormir(0.7); await o.tenu(0, 26, 1.2); await o.dormir(3); await o.clic(0); }],
  mix: ['MIX : un clic coupe ; tenue et tournée, toutes ; tenue seule, elle seule', async (o) => { montrer({ f: 'bougies', de: 0 }); await o.dormir(0.5); await o.crans(1, -6, 0.7); await o.clic(2); await o.dormir(1.1); await o.clic(2); await o.dormir(0.4); await o.tenu(1, -8, 0.9); await o.tenu(1, 8, 0.8); main.presser(1); await o.dormir(1.8); main.relever(1); await o.dormir(0.4); }],
  live: ['LIVE : tourner demande une variation ; un clic sort le bras ; tenue, le temps du geste', async (o) => { montrer({ f: 'variations', de: 0 }); await o.dormir(0.5); await o.crans(2, 1, 0.3); await o.dormir(2.2); await o.clic(1); await o.dormir(1.1); await o.clic(1); await o.dormir(0.4); await o.tenu(1, 2, 0.8); await o.dormir(0.8); await o.crans(2, -1, 0.3); await o.dormir(0.6); }],
  page: ['Tourner Tako : l’écran d’après', async (o) => { await o.crans(TAKO, 4, 2); }], derriere: ['Cliquer Tako : ce qu’il y a derrière', async (o) => { choisirPiste(1); montrer({ f: 'iris' }); await o.dormir(0.7); await o.derriere(); await o.dormir(0.9); await o.derriere(); await o.dormir(0.9); await o.derriere(); }], lieu: ['Deux clics : l’autre lieu', async (o) => { await o.deux(); await o.dormir(1.2); await o.deux(); }],
  piste: ['Tako enfoncée et tournée : la piste, puis chaque fût', async (o) => { await o.piste(1, 0.4); await o.piste(1, 0.4); await o.piste(3, 1.4); }], plan: ['Tenir Tako : le plan ; les molettes y changent le lieu, l’écran, la piste, le tempo', async (o) => { main.presser(TAKO); await o.dormir(1.3); await o.crans(0, 1, 0.5); await o.dormir(0.5); await o.crans(1, 2, 0.8); await o.dormir(0.6); await o.crans(0, -1, 0.5); await o.dormir(0.8); main.relever(TAKO); }],
  mien: ['Une molette tenue, un clic sur Tako : elle est à toi', async (o) => { choisirPiste(1); montrer({ f: 'iris' }); await o.dormir(0.5); main.presser(0); await o.dormir(0.25); main.presser(TAKO); await o.dormir(0.15); main.relever(TAKO); main.relever(0); await o.dormir(1.3); montrer({ nom: 'MINE', lieu: LIVE }); await o.dormir(0.7); await o.crans(0, 16, 1); await o.crans(0, -16, 0.9); }],
  temps: ['Annuler, puis tourner la même molette : le fil du temps', async (o) => { choisirPiste(1); montrer({ f: 'iris' }); await o.dormir(0.3); await o.crans(0, 20, 0.6); await o.dormir(0.9); await o.crans(1, 20, 0.6); await o.dormir(0.9); await o.crans(2, 20, 0.6); await o.dormir(0.3); await o.commande(2); await o.crans(2, -2, 1); await o.dormir(0.5); await o.crans(2, 3, 1.4); await o.dormir(0.8); }],
};
for (const b of document.querySelectorAll('[data-geste]')) b.addEventListener('click', async () => {
  interrompre(); const j = ++jeton, o = joueur(j), [mot, faire] = GESTES[b.dataset.geste]; texte = mot; b.closest('tr, li').classList.add('montre'); boutonMontre.textContent = 'Arrêter';
  document.getElementById('pupitre').scrollIntoView({ block: 'start' }); try { await o.dormir(0.35); await faire(o); await o.dormir(0.9); } catch (x) { if (x !== ARRET) throw x; } finally { if (j === jeton) interrompre(); }
});
