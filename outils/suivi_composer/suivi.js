// Le suivi du plan. Ce que dit chaque fiche vient de fiches.js, fabriqué depuis mac/PLAN-COMPOSER.md (fabriquer.py) ; où
// elle en est vient de la base de l'artifact, un document par fiche (fiches/s804) que sa session écrit, puis le pilote.
//   { etat: 'route' | 'contrat' | 'reunir' | 'reunie' | 'bloquee', mot, debut, maj, commits, cout }     toi/<id> : { dit, fait }
"use strict";
{
  const $ = (id) => document.getElementById(id);
  const h = (tag, o = {}, ...dedans) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(o)) if (k === "texte") e.textContent = v; else if (k === "data") Object.assign(e.dataset, v); else if (k in e && k !== "style") e[k] = v; else e.setAttribute(k, v);
    e.append(...dedans.filter((x) => x !== null));
    return e;
  };
  const MOTS = { attend: "Attend", prete: "À lancer", route: "En route", contrat: "Contrat posé", reunir: "À réunir", reunie: "Réunie", bloquee: "Bloquée" };
  const TAILLES = { S: 1, M: 2, L: 3 };
  const PAR_NUMERO = new Map(FICHES.map((f) => [f.n, f]));
  let dits = new Map(), toi = [], branche = false;

  const ditDe = (n) => dits.get(n.toLowerCase()) || {};
  const reunie = (n) => ditDe(n).etat === "reunie";
  const contratPose = (n) => ["contrat", "reunir", "reunie"].includes(ditDe(n).etat);
  const manque = (f) => [...f.apres.filter((n) => !reunie(n)), ...f.contrats.filter((n) => !contratPose(n)).map((n) => n + " (contrat)")];
  /** Où en est une fiche : ce qu'en dit la base ; sinon, prête si tout ce qu'elle attend est réuni. */
  const etatDe = (f) => (MOTS[ditDe(f.n).etat] ? ditDe(f.n).etat : manque(f).length ? "attend" : "prete");
  const quand = (iso) => {
    const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
    return !Number.isFinite(m) ? "" : m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `il y a ${Math.floor(m / 1440)} j`;
  };

  const nomme = (n) => `${n} (${(PAR_NUMERO.get(n) || {}).titre || n})`;

  // --- Construire, une fois ---------------------------------------------------------------------------------------------
  const lignes = new Map(), parts = new Map();
  const poids = (les) => les.reduce((s, f) => s + (TAILLES[f.taille] || 1), 0);
  function construire() {
    const large = Math.max(...GROUPES.map((g) => poids(FICHES.filter((f) => f.groupe === g.id))));
    for (const g of GROUPES) {
      const les = FICHES.filter((f) => f.groupe === g.id);
      const barre = h("div", { className: "barre", role: "group", "aria-label": g.titre });
      for (const f of les) {
        const b = h("button", { type: "button", className: "part", title: `${f.n} · ${f.titre}`, style: `flex:0 0 calc(${((TAILLES[f.taille] || 1) / large * 100).toFixed(3)}% - 3px)` }, h("i", { texte: f.n.slice(1, 2) }), f.n.slice(2));
        b.addEventListener("click", () => { const d = lignes.get(f.n).ligne; d.open = true; d.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
        parts.set(f.n, b);
        barre.append(b);
      }
      $("tout").append(barre);
      const s = h("section", { className: "groupe" }, h("h2", { texte: g.titre }), h("p", { texte: g.mot }));
      for (const f of les) s.append(ligneDe(f));
      $("groupes").append(s);
    }
    const cle = h("div", { className: "cle" });
    for (const [mot, c, b] of [["réunie", "var(--faite)"], ["à réunir", "var(--reunir)"], ["en route", "var(--route)"], ["à lancer", "", "var(--texte)"], ["attend", "", "var(--pale)"]]) cle.append(h("span", { texte: mot, style: `--c:${c || "transparent"};--b:${b || "transparent"}` }));
    $("tout").append(cle);
  }
  function ligneDe(f) {
    const etat = h("span", { className: "etat" }), mot = h("p"), commits = h("p");
    const copier = h("button", { type: "button", className: "copier", texte: "Copier l'ordre" });
    copier.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(f.ordre); copier.textContent = "Copié"; } catch (e) { copier.textContent = "Sélectionne-le"; }
      setTimeout(() => { copier.textContent = "Copier l'ordre"; }, 1800);
    });
    const ligne = h("details", {},
      h("summary", {},
        h("span", { className: "num", texte: f.n }),
        h("span", { className: "nom" }, f.titre, h("small", { texte: f.quoi })),
        h("span", { className: "avec", texte: `${f.modele} · ${f.effort}` }), etat),
      h("div", { className: "dedans" }, mot,
        f.apres.length + f.contrats.length ? h("p", {}, h("b", { texte: "Attend : " }), [...f.apres.map((n) => nomme(n)), ...f.contrats.map((n) => "le contrat de " + nomme(n))].join(", ")) : h("p", {}, h("b", { texte: "N'attend rien." })),
        h("p", {}, h("b", { texte: "Écrit dans : " }), f.fichiers),
        h("p", {}, h("b", { texte: "Fini quand : " }), f.fini), commits,
        h("div", { className: "ordre" }, h("code", { texte: f.ordre }), copier)));
    lignes.set(f.n, { ligne, etat, mot, commits });
    return ligne;
  }

  // --- Mettre à jour ------------------------------------------------------------------------------------------------------
  function maj() {
    const compte = { attend: 0, prete: 0, route: 0, contrat: 0, reunir: 0, reunie: 0, bloquee: 0 };
    let cout = 0;
    for (const f of FICHES) {
      const d = ditDe(f.n), e = etatDe(f), l = lignes.get(f.n);
      compte[e]++;
      cout += Number(d.cout) || 0;
      l.ligne.dataset.etat = e; parts.get(f.n).dataset.etat = e;
      parts.get(f.n).setAttribute("aria-label", `${f.n}, ${f.titre} : ${MOTS[e]}`);
      const plus = e === "attend" ? manque(f).join(", ") : d.maj ? quand(d.maj) : "";
      l.etat.replaceChildren(MOTS[e], ...(plus ? [h("small", { texte: plus })] : []));
      l.mot.replaceChildren(...(d.mot ? [h("b", { texte: "Dernières nouvelles : " }), String(d.mot)] : []));
      l.mot.hidden = !d.mot;
      const fin = [d.commits && `commits ${d.commits}`, d.cout && `${String(d.cout).replace(".", ",")} $`].filter(Boolean).join(" · ");
      l.commits.textContent = fin; l.commits.hidden = !fin;
    }
    const mots = [[compte.reunie, `réunie${compte.reunie > 1 ? "s" : ""} sur ${FICHES.length}`], [compte.reunir, "à réunir"], [compte.route + compte.contrat, "en route"], [compte.prete, "à lancer"], [compte.bloquee, compte.bloquee > 1 ? "bloquées" : "bloquée"]].filter(([k], i) => k || i === 0);
    $("resume").replaceChildren(...mots.flatMap(([k, m], i) => [i ? " · " : "", h("b", { texte: k }), " " + m]), cout ? ` · ${cout.toFixed(0)} $` : "", branche ? "" : " · suivi pas encore branché");
    const quoi = toi.filter((x) => x.dit && !x.fait);
    $("toi").hidden = quoi.length === 0;
    $("toi").querySelector("ul").replaceChildren(...quoi.map((x) => h("li", { texte: x.dit })));
    elle(compte.route + compte.contrat);
  }
  /** Elle tient d'un bras chaque session au travail, huit au plus. Sa tête et ses yeux : le contour du logo de l'app. */
  function elle(n) {
    const q = 11 * 0.5523, p = (u, v) => `${(32 + u * 1.5).toFixed(1)},${(44 - v * 1.5).toFixed(1)}`, c = (a, b, d) => `C${p(...a)} ${p(...b)} ${p(...d)}`;
    const bras = Math.min(8, n), svg = [];
    for (let i = 0; i < bras; i++) { const u = bras === 1 ? 0 : (i / (bras - 1)) * 2 - 1, x = 32 + u * 27; svg.push(`<path d="M${32 + u * 3},44 C${32 + u * 5},58 ${x},54 ${x},72" stroke="#84bdff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`); }
    svg.push(`<path d="M${p(-3, 0)} ${c([-3, 4.5], [-11, 8], [-11, 16])} ${c([-11, 16 + q], [-q, 27], [0, 27])} ${c([q, 27], [11, 16 + q], [11, 16])} ${c([11, 8], [3, 4.5], [3, 0])}" fill="#000" stroke="#fff" stroke-width="1.8"/>`);
    const dort = n === 0;
    for (const s of [-1, 1]) { const [x, y] = [32 + s * 4.5 * 1.5, 44 - 14.5 * 1.5]; svg.push(dort ? `<path d="M${x - 2.4},${y} q2.4,2 4.8,0" stroke="#fff" stroke-width="1.4" fill="none"/>` : `<rect x="${x - 1.6}" y="${y - 1.6}" width="3.2" height="3.2" fill="#fff"/>`); }
    $("elle").innerHTML = svg.join("");
  }

  // --- La base ------------------------------------------------------------------------------------------------------------
  async function brancher() {
    let db = null;
    try { db = await (window.claude && window.claude.use ? window.claude.use("db") : null); } catch (e) { db = null; }
    if (!db) return;
    db.collection("fiches").onSnapshot((s) => { branche = true; dits = new Map(s.docs.map((d) => [d.id, d.data()])); maj(); }, () => { branche = false; maj(); });
    db.collection("toi").onSnapshot((s) => { toi = s.docs.map((d) => d.data()); maj(); }, () => {});
  }
  construire();
  maj();
  brancher();
  setInterval(maj, 60000);
}
