// La page : la structure d'abord (des questions à une réponse, qui redessinent le même écran), puis les finitions
// (des lignes à cocher, par famille). Ce qu'on coche reste dans le navigateur à chaque geste ; la base de l'artifact ne
// reçoit qu'un document, au bouton.
"use strict";

const CLE = "atelier-choix-ecran-v1";
const DOC = "choix/atelier-ecran";
const $ = (id) => document.getElementById(id);
const h = (tag, cls, txt) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== undefined && txt !== null) e.textContent = txt;
  return e;
};

// Toutes les lignes par leur id. Un groupe : ses ids, le premier étant « comme aujourd'hui », qui ne se compte pas.
const TOUS = new Map();
const GROUPES = new Map();
STRUCTURE.forEach((q) => {
  GROUPES.set(q.id, q.choix.map((c) => c.id));
  q.choix.forEach((c, i) => TOUS.set(c.id, { ...c, question: q.id, groupe: q.id, auj: i === 0 }));
});
VITE.choix.forEach((c) => TOUS.set(c.id, { ...c, famille: VITE.id }));
FAMILLES.forEach((f) => {
  if (f.un) {
    GROUPES.set(f.un.id, f.un.choix.map((c) => c.id));
    f.un.choix.forEach((c, i) => TOUS.set(c.id, { ...c, famille: f.id, groupe: f.un.id, auj: i === 0 }));
  }
  f.choix.forEach((c) => TOUS.set(c.id, { ...c, famille: f.id }));
});
const COMPTES = [...TOUS.values()].filter((c) => !c.auj);
/** Ce que je propose pour la structure : une réponse par question, et les gestes conseillés. */
const PROPOSITION = STRUCTURE.map((q) => q.choix.find((c) => c.conseil)).filter(Boolean).concat(VITE.choix.filter((c) => c.conseil)).map((c) => c.id);
const DEFAUTS = { cap: "cap-rempli", langue: "lg-en", ou: "ou-mac", rythme: "ry-lots" };
const AMPLEURS = ["", "petit", "moyen", "gros", "très gros"];

let etat = { choix: [], regles: { ...DEFAUTS }, note: "", v2: false, ac: false, quand: "" }; // quand : sa dernière coche, dans ce navigateur
let touche = false, filtre = "tout", queMesChoix = false, voirAuj = false;

const pris = (id) => etat.choix.includes(id);
const regle = (id) => Object.values(etat.regles).includes(id);
function cocher(id, oui) {
  const c = TOUS.get(id);
  if (!c) return;
  if (c.groupe) {
    const du = GROUPES.get(c.groupe);
    etat.choix = etat.choix.filter((x) => !du.includes(x));
    if (oui && !c.auj) etat.choix.push(id);
  } else if (oui) { if (!pris(id)) etat.choix.push(id); }
  else etat.choix = etat.choix.filter((x) => x !== id);
}
/** Ma proposition, là où rien n'est encore choisi. */
function proposer() {
  PROPOSITION.forEach((id) => {
    const c = TOUS.get(id);
    if (!c.groupe || !GROUPES.get(c.groupe).some(pris)) cocher(id, true);
  });
  etat.v2 = true;
}
/** Les accords par section : sa demande du 2 janvier. Un choix gardé avant que la question n'existe la reçoit cochée, sans
 *  que rien d'autre ne bouge. Rend vrai si elle vient d'y entrer. */
function saDemande() {
  if (etat.ac) return false;
  cocher("ac-section", true);
  etat.ac = true;
  return true;
}
function idsDuLot(lot) {
  if (lot.choix) return lot.choix;
  if (lot.id === "structure") return PROPOSITION;
  if (lot.id === "conseil") return COMPTES.filter((c) => c.conseil).map((c) => c.id);
  const familles = FAMILLES.filter((f) => (lot.familles ? lot.familles.includes(f.id) : !(lot.sauf || []).includes(f.id)));
  const ids = [];
  familles.forEach((f) => {
    if (f.un) ids.push((f.un.choix.find((c) => c.conseil) || f.un.choix[1]).id);
    f.choix.forEach((c) => ids.push(c.id));
  });
  return ids.filter((id) => !(lot.moins || []).includes(id));
}
function garder() {
  if (touche) etat.quand = new Date().toISOString();
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* sans stockage, la page marche quand même */ }
}
function instantane() {
  try { if (window.claude && window.claude.hot) window.claude.hot.snapshot(() => etat); } catch (e) { /* hors de claude.ai */ }
}

// --- Construire ------------------------------------------------------------------------------------------------------

function puces(c) {
  const p = h("span", "puces");
  if (c.conseil) p.appendChild(h("span", "puce conseil", "je le conseille"));
  if (c.pret) p.appendChild(h("span", "puce pret", c.pret));
  if (c.garde) p.appendChild(h("span", "puce garde", c.garde));
  if (c.hors) p.appendChild(h("span", "puce", "pas dans le croquis"));
  if (c.ampleur) {
    const a = h("span", "puce ampleur");
    a.title = "Ampleur du travail : " + AMPLEURS[c.ampleur];
    a.setAttribute("aria-label", a.title);
    for (let i = 1; i <= 4; i++) a.appendChild(h("i", i <= c.ampleur ? "on" : ""));
    p.appendChild(a);
  }
  return p;
}
function ligne(c, sorte, nom, changer) {
  const l = h("label", "choix");
  l.dataset.id = c.id;
  const b = document.createElement("input");
  b.type = sorte;
  b.id = "c-" + c.id;
  if (nom) b.name = nom;
  b.addEventListener("change", () => { touche = true; changer(b.checked); maj(); });
  l.appendChild(b);
  l.appendChild(h("span", "titre", c.t));
  if (c.q) l.appendChild(h("span", "quoi", c.q));
  const p = puces(c);
  if (p.childNodes.length) l.appendChild(p);
  return l;
}
function figure(id, titre, label, zone) {
  const fig = h("figure");
  fig.id = "fig-" + id;
  fig.appendChild(h("figcaption", "", titre));
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "ecran" + (zone ? " zone" : ""));
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", label);
  svg.id = id;
  fig.appendChild(svg);
  return fig;
}
function tete(titre, lieu, idCompte, niveau) {
  const t = h("div", "tete");
  t.appendChild(h(niveau || "h2", "", titre));
  if (lieu) t.appendChild(h("span", "lieu", lieu));
  const n = h("small");
  if (idCompte) n.id = idCompte;
  t.appendChild(n);
  return t;
}
function aujourdhui(texte) {
  const vu = h("p", "vu");
  vu.appendChild(h("b", "", "Aujourd'hui. "));
  vu.appendChild(document.createTextNode(texte));
  return vu;
}
/** La part de l'écran qu'une question montre. Les lettres se lisent sur la carte quand elle est là, sinon dans la ligne. */
const zoneDe = (q, on) => (q.id === "motifs" ? (on("fo-carte") ? "haut" : "grille") : q.zone);

function construire() {
  // la structure : une question, deux dessins, ses réponses
  STRUCTURE.forEach((q) => {
    const s = h("section", "famille question");
    s.id = "q-" + q.id;
    s.appendChild(tete(q.titre, "", "nb-" + q.id, "h3"));
    s.appendChild(aujourdhui(q.vu));
    const ecrans = h("div", "ecrans" + (q.mode === "pile" ? " pile" : ""));
    ecrans.appendChild(figure("qa-" + q.id, "Aujourd'hui", "Aujourd'hui : " + q.titre, true));
    ecrans.appendChild(figure("qb-" + q.id, "Avec tes choix", "Avec tes choix : " + q.titre, true));
    s.appendChild(ecrans);
    const liste = h("div", "liste");
    q.choix.forEach((c) => liste.appendChild(ligne(c, "radio", "g-" + q.id, () => cocher(c.id, true))));
    s.appendChild(liste);
    $("structure").appendChild(s);
  });
  const sv = $("vite");
  sv.appendChild(tete(VITE.titre, "", "nb-vite", "h3"));
  sv.appendChild(aujourdhui(VITE.vu));
  const lv = h("div", "liste");
  VITE.choix.forEach((c) => lv.appendChild(ligne(c, "checkbox", "", (oui) => cocher(c.id, oui))));
  sv.appendChild(lv);
  $("voir-auj").addEventListener("click", () => { voirAuj = true; maj(); });
  $("voir-choix").addEventListener("click", () => { voirAuj = false; maj(); });

  // les règles d'ensemble
  REGLES.forEach((r) => {
    const s = h("div", "un");
    s.appendChild(h("h3", "", r.titre));
    if (r.mot) s.appendChild(h("p", "vu", r.mot));
    const liste = h("div", "liste");
    r.choix.forEach((c) => liste.appendChild(ligne(c, "radio", "r-" + r.id, () => { etat.regles[r.id] = c.id; })));
    s.appendChild(liste);
    $("regles").appendChild(s);
  });

  // les lots
  LOTS.forEach((lot) => {
    const b = h("button", "lot");
    b.type = "button";
    b.dataset.lot = lot.id;
    b.appendChild(h("b", "", lot.t));
    b.appendChild(h("span", "", lot.q));
    b.addEventListener("click", () => {
      touche = true;
      const ids = idsDuLot(lot), tout = ids.every(pris);
      ids.forEach((id) => { const c = TOUS.get(id); if (tout && c.groupe) cocher(GROUPES.get(c.groupe)[0], true); else cocher(id, !tout); });
      maj();
    });
    $("lots").appendChild(b);
  });

  // le sommaire, les filtres
  const puce = (titre, versId, cle) => {
    const b = h("button");
    b.type = "button";
    b.dataset.vers = cle;
    b.appendChild(document.createTextNode(titre));
    b.appendChild(h("small", "", ""));
    b.addEventListener("click", () => $(versId).scrollIntoView({ behavior: CALME ? "auto" : "smooth", block: "start" }));
    $("sommaire").appendChild(b);
  };
  puce("La structure", "la-structure", "structure");
  puce("Aller vite", "vite", "vite");
  FAMILLES.forEach((f) => puce(f.titre, "f-" + f.id, f.id));
  [["tout", "Tout"], ["conseil", "Mes conseils"], ["petit", "Les petits travaux"]].forEach(([id, t]) => {
    const b = h("button", "", t);
    b.type = "button";
    b.dataset.filtre = id;
    b.addEventListener("click", () => { filtre = id; maj(); });
    $("filtres").appendChild(b);
  });
  $("que-mes-choix").addEventListener("click", () => { queMesChoix = !queMesChoix; maj(); });

  // les finitions, par famille
  FAMILLES.forEach((f) => {
    const s = h("section", "famille");
    s.id = "f-" + f.id;
    s.appendChild(tete(f.titre, f.lieu, "nb-" + f.id));
    s.appendChild(aujourdhui(f.vu));
    const ecrans = h("div", "ecrans" + (f.mode === "pile" ? " pile" : ""));
    ecrans.appendChild(figure("a-" + f.id, "Aujourd'hui", "Aujourd'hui : " + f.titre));
    ecrans.appendChild(figure("b-" + f.id, "Avec tes choix", "Avec tes choix : " + f.titre));
    s.appendChild(ecrans);
    if (f.un) {
      const u = h("div", "un");
      u.appendChild(h("h3", "", f.un.titre + " · une seule"));
      const liste = h("div", "liste");
      f.un.choix.forEach((c) => liste.appendChild(ligne(c, "radio", "g-" + f.un.id, () => cocher(c.id, true))));
      u.appendChild(liste);
      s.appendChild(u);
    }
    if (f.choix.length) {
      const u = h("div", "un");
      if (f.un) u.appendChild(h("h3", "", "Et aussi"));
      const liste = h("div", "liste");
      f.choix.forEach((c) => liste.appendChild(ligne(c, "checkbox", "", (oui) => cocher(c.id, oui))));
      u.appendChild(liste);
      s.appendChild(u);
    }
    $("familles").appendChild(s);
    croquer($("a-" + f.id), APERCUS[f.id], () => false, f.mode === "pile" ? 720 : 350, () => false);
  });

  $("note").addEventListener("input", (e) => { touche = true; etat.note = e.target.value; garder(); instantane(); });
  $("effacer").addEventListener("click", () => { touche = true; etat.choix = []; maj(); });
  $("copier").addEventListener("click", copier);
  $("enregistrer").addEventListener("click", enregistrer);
}

// --- Mettre à jour ---------------------------------------------------------------------------------------------------

function visible(c) {
  if (queMesChoix) return pris(c.id);
  if (c.auj) return filtre === "tout";
  if (filtre === "conseil") return !!c.conseil;
  if (filtre === "petit") return c.ampleur === 1;
  return true;
}
/** Met une liste de lignes à l'heure ; rend combien se voient et combien sont prises. */
function lignesAJour(lignes, filtrer) {
  let vus = 0, coches = 0;
  lignes.forEach((c) => {
    const l = document.querySelector('label.choix[data-id="' + c.id + '"]');
    const p = c.auj ? !GROUPES.get(c.groupe).some(pris) : pris(c.id), v = !filtrer || visible(c);
    l.classList.toggle("pris", p);
    l.classList.toggle("cache", !v);
    l.querySelector("input").checked = p;
    if (v) vus++;
    if (p && !c.auj) coches++;
  });
  return [vus, coches];
}
function maj() {
  document.querySelectorAll("#filtres button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.filtre === filtre ? "true" : "false"));
  $("que-mes-choix").setAttribute("aria-pressed", queMesChoix ? "true" : "false");
  $("voir-auj").setAttribute("aria-pressed", voirAuj ? "true" : "false");
  $("voir-choix").setAttribute("aria-pressed", voirAuj ? "false" : "true");

  // la structure
  croquer($("grand"), APERCUS.ecran, voirAuj ? () => false : pris, 1200, regle);
  let structure = 0;
  STRUCTURE.forEach((q) => {
    const [, coches] = lignesAJour(q.choix.map((c) => TOUS.get(c.id)), false);
    structure += coches;
    $("nb-" + q.id).textContent = coches ? "changé" : "comme aujourd'hui";
    $("fig-qb-" + q.id).classList.toggle("choisi", coches > 0);
    croquer($("qa-" + q.id), APERCUS.ecran, () => false, 1200, () => false, zoneDe(q, () => false));
    croquer($("qb-" + q.id), APERCUS.ecran, pris, 1200, regle, zoneDe(q, pris));
  });
  const [vusVite, cochesVite] = lignesAJour(VITE.choix.map((c) => TOUS.get(c.id)), true);
  $("nb-vite").textContent = cochesVite + " sur " + VITE.choix.length;
  $("vite").classList.toggle("cache", vusVite === 0);
  const som = (cle, n, sur) => {
    const b = document.querySelector('#sommaire [data-vers="' + cle + '"]');
    b.classList.toggle("a", n > 0);
    b.querySelector("small").textContent = n + "/" + sur;
  };
  som("structure", structure, STRUCTURE.length);
  som("vite", cochesVite, VITE.choix.length);

  REGLES.forEach((r) => r.choix.forEach((c) => {
    const b = $("c-" + c.id);
    b.checked = etat.regles[r.id] === c.id;
    b.closest("label").classList.toggle("pris", b.checked);
  }));

  // les finitions
  FAMILLES.forEach((f) => {
    const lignes = (f.un ? f.un.choix : []).concat(f.choix).map((c) => TOUS.get(c.id));
    const [vus, coches] = lignesAJour(lignes, true);
    const total = lignes.filter((c) => !c.auj).length;
    $("nb-" + f.id).textContent = coches + " sur " + total;
    const s = $("f-" + f.id);
    s.classList.toggle("cache", vus === 0);
    s.querySelectorAll(".un").forEach((u) => u.classList.toggle("cache", !u.querySelector("label.choix:not(.cache)")));
    $("fig-b-" + f.id).classList.toggle("choisi", coches > 0);
    $("fig-b-" + f.id).querySelector("figcaption").textContent = coches ? "Avec tes choix" : "Avec tes choix : coche une ligne, ce dessin change";
    som(f.id, coches, total);
    croquer($("b-" + f.id), APERCUS[f.id], pris, f.mode === "pile" ? 720 : 350, regle);
  });

  LOTS.forEach((lot) => document.querySelector('[data-lot="' + lot.id + '"]').setAttribute("aria-pressed", idsDuLot(lot).every(pris) ? "true" : "false"));
  if ($("note").value !== etat.note) $("note").value = etat.note;

  const n = etat.choix.length, par = [0, 0, 0, 0, 0];
  etat.choix.forEach((id) => { par[TOUS.get(id).ampleur || 0]++; });
  $("compte").textContent = n + " choix sur " + COMPTES.length;
  const mots = [];
  if (par[1]) mots.push(par[1] + (par[1] > 1 ? " petits" : " petit"));
  if (par[2]) mots.push(par[2] + (par[2] > 1 ? " moyens" : " moyen"));
  if (par[3]) mots.push(par[3] + " gros");
  if (par[4]) mots.push(par[4] + " très gros");
  $("detail").textContent = n ? structure + " de structure sur " + STRUCTURE.length + ". " + mots.join(", ") + "." : "Tout est comme aujourd'hui.";
  garder();
  instantane();
}

// Le choix en clair : ce que je lis, et ce qui se copie.
function texte() {
  const lignes = ["Mes choix pour l'écran de TakoTakt Atelier (" + etat.choix.length + " sur " + COMPTES.length + ")", "", "La structure :"];
  STRUCTURE.forEach((q) => {
    const c = q.choix.find((x) => pris(x.id)) || q.choix[0];
    lignes.push("- " + q.titre + " : " + c.t + " [" + c.id + "]");
  });
  const vite = VITE.choix.filter((c) => pris(c.id));
  if (vite.length) {
    lignes.push("", VITE.titre + " :");
    vite.forEach((c) => lignes.push("- " + c.t + " [" + c.id + "]"));
  }
  lignes.push("");
  REGLES.forEach((r) => {
    const c = r.choix.find((x) => x.id === etat.regles[r.id]);
    if (c) lignes.push(r.titre + " : " + c.t + " [" + c.id + "]");
  });
  FAMILLES.forEach((f) => {
    const les = (f.un ? f.un.choix : []).concat(f.choix).filter((c) => pris(c.id));
    if (!les.length) return;
    lignes.push("", f.titre + " :");
    les.forEach((c) => lignes.push("- " + c.t + " [" + c.id + "]"));
  });
  if (etat.note.trim()) lignes.push("", "Autre chose : " + etat.note.trim());
  return lignes.join("\n");
}
function dire(message, sorte) {
  const e = $("etat");
  e.textContent = message;
  e.className = sorte || "";
}
async function copier() {
  try {
    await navigator.clipboard.writeText(texte());
    dire("Liste copiée : colle-la dans la session.", "ok");
  } catch (e) {
    dire("La copie est refusée ici. Enregistre ton choix, ou dis-moi les noms des lignes.", "souci");
  }
}

// La base de l'artifact : un seul document, écrit seulement au bouton.
let db = null, dbCherchee = false, dejaVenu = false, ajout = "";
async function ouvrirBase() {
  try { db = await (window.claude && window.claude.use ? window.claude.use("db") : null); } catch (e) { db = null; }
  dbCherchee = true;
  if (!db) return;
  try {
    const vu = await db.doc(DOC).get();
    if (!vu.exists || touche) return;
    const d = vu.data(), le = d.date ? " le " + new Date(d.date).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "";
    if (pareil(d)) return dire(ajout + "Ton choix est enregistré" + le + ".", "ok");
    // ce navigateur garde un choix en cours : il passe devant celui de la base, sauf si celui-ci est plus récent
    if (dejaVenu && !(etat.quand && d.date && d.date > etat.quand)) {
      dire(ajout + "Voici ton choix en cours. Celui que tu as enregistré" + le + " est différent. ", "");
      const b = h("button", "", "Reprendre l'enregistré");
      b.type = "button";
      b.addEventListener("click", () => { appliquer(d); saDemande(); touche = true; maj(); dire("Ton choix enregistré" + le + " est repris.", "ok"); });
      $("etat").appendChild(b);
      return;
    }
    appliquer(d);
    saDemande();
    maj();
    dire("Ton dernier choix enregistré est rechargé (" + le.trim() + ").", "");
  } catch (e) { /* la page marche sans elle */ }
}
/** Le choix de la base et celui de l'écran disent-ils la même chose ? */
function pareil(d) {
  const rang = (l) => JSON.stringify([...new Set(l || [])].filter((id) => TOUS.has(id) && !TOUS.get(id).auj).sort());
  return rang(d.choix) === rang(etat.choix) && REGLES.every((r) => (d.regles || {})[r.id] === etat.regles[r.id]) && (d.note || "") === etat.note;
}
/** Reprend un choix gardé. Un choix d'avant la structure la reçoit telle que je la propose. */
function appliquer(d) {
  if (!d || typeof d !== "object") return;
  if (Array.isArray(d.choix)) {
    etat.choix = [];
    d.choix.forEach((id) => { const c = TOUS.get(id); if (c && !c.auj) cocher(id, true); });
    etat.ac = d.ac === true;
    if (d.v2 === true) etat.v2 = true;
    else proposer();
  }
  if (d.regles && typeof d.regles === "object") REGLES.forEach((r) => { if (r.choix.some((c) => c.id === d.regles[r.id])) etat.regles[r.id] = d.regles[r.id]; });
  if (typeof d.note === "string") etat.note = d.note.slice(0, 4000);
  etat.quand = typeof d.quand === "string" ? d.quand : typeof d.date === "string" ? d.date : "";
}
async function enregistrer() {
  const bouton = $("enregistrer");
  if (!dbCherchee) { dire("Un instant, la page se branche…", ""); return; }
  if (!db) { dire("Cette vue ne peut pas enregistrer. Copie la liste et colle-la dans la session.", "souci"); return; }
  bouton.disabled = true;
  dire("Enregistrement…", "");
  try {
    const structure = {};
    STRUCTURE.forEach((q) => { structure[q.id] = (q.choix.find((x) => pris(x.id)) || q.choix[0]).id; });
    await db.doc(DOC).set({
      choix: etat.choix, titres: etat.choix.map((id) => TOUS.get(id).t), structure, regles: etat.regles,
      note: etat.note, texte: texte(), v2: true, ac: true, date: new Date().toISOString(),
    });
    dire("Choix enregistré. Dis « c'est choisi » dans la session : je le lis et j'en fais le plan.", "ok");
  } catch (e) {
    dire("L'enregistrement n'a pas marché. Copie la liste et colle-la dans la session.", "souci");
  }
  bouton.disabled = false;
}

function demarrer(repris) {
  let local = null;
  try { local = JSON.parse(localStorage.getItem(CLE) || "null"); } catch (e) { /* rien de gardé */ }
  appliquer(local);
  if (repris && repris.choix) appliquer(repris);
  dejaVenu = etat.v2;
  if (!etat.v2) proposer();
  const neuve = saDemande();
  construire();
  maj();
  if (dejaVenu && neuve) { ajout = "Ajouté à ta demande : « Chaque section a ses accords ». "; dire(ajout + "Le reste n'a pas bougé.", "ok"); }
  ouvrirBase();
}
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(demarrer);
else demarrer(window.claude && window.claude.hot ? window.claude.hot.data : null);
