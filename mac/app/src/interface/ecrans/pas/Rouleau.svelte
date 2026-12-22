<script lang="ts">
  // Le rouleau : quatre mesures de notes sous leurs accords, les autres pistes derrière, et les voies de
  // réglages dessous (ecran_pas de outils/maquettes_mac.py). Les notes sont dessinées sur une toile ; une
  // surface par-dessus reçoit la souris et le clavier. Ce que chaque geste change : edition.svelte.ts.
  import { deNorme, ecrireEnLigne, reglage, TRANCHES, versNorme } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { nomDeNote, nouveauGeste, Toile } from '../../composants';
  import { SEUIL } from '../../composants/gestes';
  import type { NomTeinte } from '../../composants/teintes';
  import { atelier } from '../../etat/atelier.svelte';
  import { nomDePiste } from '../../etat/vues';
  import { PAS } from '../../textes/pas';
  import { dessinerIci, dessinerRouleau, type Barre, type Voie } from './dessins';
  import { edition } from './edition.svelte';
  import {
    boites,
    cadrer,
    geometrie,
    hautDeVoie,
    instantA,
    MARGE,
    noteA,
    placeA,
    rangeesAuPlus,
    toucher,
    voieA,
    xDe,
    yDe,
    type Cadrage,
  } from './geometrie';
  import MenuCibles from './MenuCibles.svelte';
  import { MESURE, Partition, valeurDuPas } from './partition';
  import { valeurDeBase, verrouDe } from './verrous';

  let { hauteur }: { hauteur: number } = $props();

  const VELOCITE = reglage('pas.velocite');
  /** Pour choisir la hauteur de la fenêtre, on regarde au plus ces mesures. */
  const REGARDEES = 16;
  const OCTAVE = 12;

  let cadre: DOMRect | undefined = $state();
  const largeur = $derived(cadre?.width ?? 0);
  const vue = $derived(edition.vue);
  const q = $derived(edition.partition);
  const tranche = $derived(atelier.piste);
  const morceau = $derived(atelier.projet.morceau);

  // Les pistes derrière
  const autres = $derived(Array.from({ length: BATTERIE }, (_, t) => t).filter((t) => t !== tranche));
  const visibles = $derived(autres.filter((t) => vue.derriere[t] === true));
  const pistes = $derived(atelier.projet.pistes);
  const fantomes = $derived(
    visibles.flatMap((t) => {
      const p = pistes[t];
      return p === undefined ? [] : [{ t, q: new Partition(morceau, p, t) }];
    }),
  );

  // La fenêtre : les rangées qu'il faut, sauf si on les a choisies
  const auPlus = $derived(rangeesAuPlus(hauteur));
  const fin = $derived(Math.min(edition.periode, REGARDEES * MESURE));
  const siennes = $derived(q.joues(0, fin).flatMap((x) => x.notes));
  const leurs = $derived(fantomes.flatMap((f) => f.q.joues(0, fin).flatMap((x) => x.notes)));
  let dernier: { t: number; c: Cadrage } | null = null;
  const cadrage = $derived.by((): Cadrage => {
    const main = vue.cadrage;
    if (main !== null) return { ...main, nombre: Math.min(main.nombre, auPlus) };
    const c = cadrer(dernier?.t === tranche ? dernier.c : null, siennes, leurs, auPlus);
    dernier = { t: tranche, c };
    return c;
  });
  const geo = $derived(geometrie(largeur, hauteur, cadrage, vue.debut, vue.mesures));

  // Ce qu'on y voit
  const joues = $derived(q.joues(geo.debut, geo.debut + geo.duree));
  const notes = $derived(boites(geo, joues, q.d));
  const accords = $derived(q.accordsEntre(q.accordA(geo.debut).debut, geo.debut + geo.duree));
  const accordIci = $derived(edition.tete === null ? null : q.accordA(edition.tete).debut);
  const ks = $derived.by(() => {
    const premier = Math.ceil(geo.debut / q.d);
    const nombre = Math.ceil((geo.debut + geo.duree) / q.d) - premier;
    return Array.from({ length: nombre }, (_, i) => premier + i);
  });
  const bases = $derived(edition.cibles.map((c) => (c === null ? 0 : valeurDeBase(atelier.projet, tranche, c))));
  const voies = $derived.by((): Voie[] => {
    const velocites = ks
      .filter((k) => q.joue(k))
      .map((k): Barre => ({ k, part: valeurDuPas(q.pas(k), 'pas.velocite') / VELOCITE.max }));
    const verrous = edition.cibles.map((c, i): Voie => {
      if (c === null) return { barres: [], base: 0 };
      const barres = ks.map((k): Barre => {
        const v = verrouDe(q.pas(k), c.texte);
        return { k, part: v === null ? null : versNorme(c.r, v) };
      });
      return { barres, base: versNorme(c.r, bases[i] ?? 0) };
    });
    return [{ barres: velocites, base: null }, ...verrous].slice(0, geo.voies);
  });
  const choisis = $derived(new Set(vue.choisis));
  const echos = $derived(new Set(ks.filter((k) => !choisis.has(k) && edition.rangs.includes(q.rang(k)))));
  const donnees = $derived({
    geo,
    d: q.d,
    accords,
    accordIci,
    notes,
    derriere: fantomes.map((f) => ({
      teinte: (TRANCHES[f.t]?.teinte ?? 'second') as NomTeinte,
      notes: boites(geo, f.q.joues(geo.debut, geo.debut + geo.duree), f.q.d, 0.8),
    })),
    voies,
    choisis,
    echos,
  });

  // Ce que la lecture allume : change à chaque pas, pas à chaque image
  const ici = $derived(edition.joue);
  const allumees = $derived.by(() => {
    if (ici === null) return [];
    const sonnent = new Set(joues.filter((x) => x.k <= ici && ici < x.k + x.duree && !x.uneSeule).map((x) => x.k));
    return notes.filter((b) => sonnent.has(b.k));
  });
  const donneesIci = $derived({
    geo,
    d: q.d,
    notes: allumees,
    ici: ici === null ? null : (voies[0]?.barres.find((b) => b.k === ici) ?? null),
  });
  const xTete = $derived.by(() => {
    const t = edition.tete;
    return t === null || t < geo.debut || t >= geo.debut + geo.duree ? null : xDe(geo, t);
  });

  // Les textes
  const nomVoie = (i: number): string => (i === 0 ? VELOCITE.nom : (edition.cibles[i - 1]?.nom ?? ''));
  const valeurVoie = (i: number): string => {
    if (i === 0) return ecrireEnLigne(VELOCITE, valeurDuPas(edition.pas, 'pas.velocite'));
    const c = edition.cibles[i - 1];
    return c ? ecrireEnLigne(c.r, edition.valeurDe(c).valeur) : '';
  };
  const dit = $derived(
    PAS.dit(
      q.nom(vue.ici),
      edition.actif ? q.notes(vue.ici).notes.map(nomDeNote).join(', ') : '',
      vue.choisis.length - 1,
    ),
  );
  const dos = $derived(
    Array.from({ length: cadrage.nombre }, (_, i) => cadrage.bas + i).filter((n) => n % OCTAVE === 0 && n <= 127),
  );

  let menu = $state<{ voie: number; ancre: HTMLElement } | null>(null);

  // La souris

  type Prise =
    | {
        sorte: 'notes';
        geste: number;
        t0: number;
        n0: number;
        k: number;
        bout: boolean;
        copie: boolean;
        depuis: { choisis: readonly number[]; ici: number };
      }
    | { sorte: 'vide'; k: number; note: number; maj: boolean; avant: readonly number[] }
    | { sorte: 'voie'; geste: number; voie: number; k: number; place: number; groupe: boolean; efface: boolean };
  let prise: Prise | null = null;
  let depart: [number, number] = [0, 0];
  let parti = false;
  let rectangle = $state.raw<{ x: number; y: number; l: number; h: number } | null>(null);
  let survol = $state<'bout' | 'note' | 'barre' | 'vide'>('vide');
  /** La note qu'un clic vient de poser : le second clic d'un double clic ne l'efface pas. */
  let posee = -Infinity;
  const DOUBLE = 600;

  /** La note qu'on fait entendre en la touchant, à l'arrêt seulement. */
  let entendue: number | null = null;
  function entendre(note: number | null): void {
    const n = note === null || atelier.joue ? null : note;
    if (n === entendue) return;
    if (entendue !== null) atelier.jeu.relacher(entendue);
    entendue = n;
    if (n !== null) atelier.jeu.jouer(tranche, n, 100);
  }

  const place = (e: MouseEvent & { currentTarget: HTMLElement }): [number, number] => {
    const c = e.currentTarget.getBoundingClientRect();
    return [e.clientX - c.left + MARGE.gauche, e.clientY - c.top + MARGE.haut];
  };
  const kA = (x: number): number => Math.floor(instantA(geo, x) / q.d);

  function appuyer(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = place(e);
    depart = [x, y];
    parti = false;
    edition.enMain = true;
    const voie = voieA(geo, y);
    if (voie !== null) {
      const k = kA(x);
      const groupe = vue.choisis.length > 1 && choisis.has(k) && !e.altKey;
      if (!groupe) edition.choisir(k);
      else vue.ici = k;
      if (voie > 0) vue.tenue = voie - 1;
      prise = { sorte: 'voie', geste: nouveauGeste(), voie, k, place: placeA(geo, voie, y), groupe, efface: e.altKey };
      peindre(x, y);
      return;
    }
    const t = toucher(notes, x, y);
    if (t === null) {
      prise = { sorte: 'vide', k: kA(x), note: noteA(geo, y), maj: e.shiftKey, avant: vue.choisis };
      if (q.hauteur === 'note' && !e.shiftKey && vue.choisis.length === 1) entendre(prise.note);
      return;
    }
    const { k, note } = t.boite;
    if (e.shiftKey) {
      edition.ajouter(k);
      return;
    }
    if (choisis.has(k)) vue.ici = k;
    else edition.choisir(k);
    entendre(note);
    prise = {
      sorte: 'notes',
      geste: nouveauGeste(),
      t0: instantA(geo, x),
      n0: noteA(geo, y),
      k,
      bout: t.bout,
      copie: e.altKey,
      depuis: { choisis: vue.choisis, ici: k },
    };
  }

  function bouger(e: PointerEvent & { currentTarget: HTMLElement }): void {
    const [x, y] = place(e);
    if (prise === null) {
      const t = toucher(notes, x, y);
      survol = voieA(geo, y) !== null ? 'barre' : t === null ? 'vide' : t.bout ? 'bout' : 'note';
      return;
    }
    if (prise.sorte === 'voie') {
      peindre(x, y);
      return;
    }
    if (!parti && Math.max(Math.abs(x - depart[0]), Math.abs(y - depart[1])) < SEUIL) return;
    parti = true;
    if (prise.sorte === 'vide') {
      entendre(null);
      entourer(x, y, prise);
      return;
    }
    const dk = Math.round((instantA(geo, x) - prise.t0) / q.d);
    if (prise.bout) {
      edition.etirer(dk, prise.geste);
      return;
    }
    edition.mener(prise.depuis, dk, noteA(geo, y) - prise.n0, prise.geste, prise.copie);
    if (q.hauteur !== 'accord') entendre(q.notes(vue.ici).notes[0] ?? null);
  }

  function entourer(x: number, y: number, p: { maj: boolean; avant: readonly number[] }): void {
    const [xa, xb] = [Math.min(x, depart[0]), Math.max(x, depart[0])];
    const [ya, yb] = [Math.min(y, depart[1]), Math.min(Math.max(y, depart[1]), geo.y1)];
    rectangle = { x: xa, y: ya, l: xb - xa, h: yb - ya };
    const pris = notes.filter((b) => b.x < xb && b.x + b.l > xa && b.y < yb && b.y + b.h > ya).map((b) => b.k);
    edition.choisirCeux(p.maj ? [...p.avant, ...pris] : pris);
  }

  function peindre(x: number, y: number): void {
    if (prise?.sorte !== 'voie') return;
    const p = prise;
    const v = placeA(geo, p.voie, y);
    if (p.groupe) {
      // Un pas parmi d'autres choisis : ils bougent tous d'autant.
      const c = edition.cibles[p.voie - 1];
      if (p.voie === 0) edition.regler('pas.velocite', Math.round(v * VELOCITE.max), p.geste);
      else if (c) edition.verrouillerA(c, deNorme(c.r, v), p.geste);
      return;
    }
    // De la place d'avant à celle-ci : un trait rapide ne saute aucun pas.
    const k = kA(x);
    const n = Math.abs(k - p.k);
    for (let i = n === 0 ? 0 : 1; i <= n; i++) {
      const ici = p.k + Math.sign(k - p.k) * i;
      const part = n === 0 ? v : p.place + ((v - p.place) * i) / n;
      edition.peindre(p.voie, [ici], p.efface ? null : part, p.geste);
    }
    if (n > 0) edition.choisir(k);
    p.k = k;
    p.place = v;
  }

  function lever(e: PointerEvent): void {
    const p = prise;
    prise = null;
    rectangle = null;
    edition.enMain = false;
    entendre(null);
    if (p === null || parti || e.type !== 'pointerup') return;
    if (p.sorte === 'notes') {
      if (p.depuis.choisis.length > 1) edition.choisir(p.k);
    } else if (p.sorte === 'vide' && !p.maj) {
      // Plusieurs choisis : ce clic les laisse, sans rien poser.
      if (vue.choisis.length > 1) edition.choisir(vue.ici);
      else {
        edition.poser(p.k, p.note);
        posee = e.timeStamp;
      }
    }
  }

  function doubler(e: MouseEvent & { currentTarget: HTMLElement }): void {
    const neuve = e.timeStamp - posee < DOUBLE;
    posee = -Infinity;
    const [x, y] = place(e);
    if (neuve || e.shiftKey || e.altKey || voieA(geo, y) !== null || toucher(notes, x, y) === null) return;
    edition.effacer();
  }

  // La molette : monter et descendre ; de côté, tourner les pages ; pincer, montrer plus ou moins de mesures
  const reste = { note: 0, page: 0, zoom: 0 };
  const CRAN = { page: 120, zoom: 24 };
  function rouler(e: WheelEvent & { currentTarget: HTMLElement }): void {
    e.preventDefault();
    if (edition.enMain) return;
    if (e.ctrlKey) {
      reste.zoom += e.deltaY;
      const crans = Math.trunc(reste.zoom / CRAN.zoom);
      if (crans === 0) return;
      reste.zoom = 0;
      edition.elargir(Math.sign(crans), instantA(geo, place(e)[0]));
    } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      reste.page += e.deltaX;
      const pages = Math.trunc(reste.page / CRAN.page);
      reste.page -= pages * CRAN.page;
      if (pages !== 0) edition.tourner(Math.sign(pages));
    } else {
      reste.note -= e.deltaY / geo.lh;
      const n = Math.trunc(reste.note);
      reste.note -= n;
      if (n === 0) return;
      const bas = Math.min(Math.max(cadrage.bas + n, 0), 128 - cadrage.nombre);
      vue.cadrage = { bas, nombre: cadrage.nombre };
    }
  }

  // Le clavier
  let geste = 0;
  function touche(e: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if (e.metaKey || e.ctrlKey) return;
    if (!e.repeat) geste = nouveauGeste();
    const dk = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    const dn = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    const dp = { '+': 1, '=': 1, '-': -1 }[e.key];
    if (dk !== undefined) {
      if (e.altKey) edition.pousser(dk, 0, geste);
      else edition.voisin(dk, e.shiftKey);
    } else if (dn !== undefined) edition.pousser(0, dn * (e.shiftKey ? OCTAVE : 1), geste);
    else if (dp !== undefined) edition.etirerEncore(dp, geste);
    else if (e.key === 'Enter') {
      if (!e.repeat) edition.basculer();
    } else if (e.key === 'Escape') {
      if (vue.choisis.length > 1) edition.choisir(vue.ici);
      else e.currentTarget.blur();
    } else return;
    e.preventDefault();
  }

  // Le petit clavier, debout : écouter une note
  let tenue: number | null = null;
  function toucherLeClavier(e: PointerEvent & { currentTarget: HTMLElement }): void {
    if (e.type === 'pointerdown') {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (tenue === null) return;
    const n = noteA(geo, e.clientY - e.currentTarget.getBoundingClientRect().top + MARGE.haut);
    if (n === tenue) return;
    if (tenue !== null) atelier.jeu.relacher(tenue);
    atelier.jeu.jouer(tranche, (tenue = n), 100);
  }
  function lacherLeClavier(): void {
    if (tenue !== null) atelier.jeu.relacher(tenue);
    tenue = null;
  }

  // Quitter l'écran la main dessus : rien ne reste tenu.
  $effect(() => () => {
    entendre(null);
    lacherLeClavier();
    edition.enMain = false;
  });
</script>

<div class="rouleau" bind:contentRect={cadre}>
  {#if largeur > 0}
    <Toile dessin={dessinerRouleau} {donnees} />
    <Toile dessin={dessinerIci} donnees={donneesIci} />
    <svg class="textes" width={largeur} height={hauteur} aria-hidden="true">
      {#each accords as a (a.debut)}
        {const xa = $derived(Math.max(xDe(geo, a.debut), geo.x0))}
        {#if Math.min(xDe(geo, a.fin), geo.x1) - xa > 26}
          <text x={(xa + 10).toFixed(1)} y="67" class={['accord', { joue: a.debut === accordIci }]}>{a.nom}</text>
        {/if}
      {/each}
      {#each { length: vue.mesures }, i (i)}
        <text x={(xDe(geo, geo.debut + i * MESURE) + 5).toFixed(1)} y="46" class="mesure">
          {geo.debut / MESURE + i + 1}
        </text>
      {/each}
      {#each dos as n (n)}
        <text x="40" y={(yDe(geo, n) + 7.5).toFixed(1)} class="do">{nomDeNote(n)}</text>
      {/each}
    </svg>
    <div
      class="touches"
      role="presentation"
      title={PAS.clavier}
      style:height="{geo.y1 - MARGE.haut}px"
      onpointerdown={toucherLeClavier}
      onpointermove={toucherLeClavier}
      onpointerup={lacherLeClavier}
      onpointercancel={lacherLeClavier}
      ondblclick={() => (vue.cadrage = null)}
    ></div>
    {#each { length: geo.voies }, i (i)}
      {#if i === 0}
        <span class="voie" style:top="{hautDeVoie(geo, i) + 3}px">
          <span class="nom">{nomVoie(i)}</span><span class="valeur">{valeurVoie(i)}</span>
        </span>
      {:else}
        <button
          type="button"
          class={['voie', { muette: edition.coteDs }]}
          title={edition.coteDs ? PAS.coteDs : undefined}
          style:top="{hautDeVoie(geo, i) + 3}px"
          aria-label={PAS.voie(nomVoie(i))}
          aria-haspopup="listbox"
          onclick={(e) => (menu = { voie: i - 1, ancre: e.currentTarget })}
        >
          <span class="nom">{nomVoie(i)}</span><span class="valeur">{valeurVoie(i)}</span>
        </button>
      {/if}
    {/each}
    {#if xTete !== null}
      <svg class="tete" width="10" height={hauteur - 48} aria-hidden="true" style:transform="translateX({xTete - 5}px)">
        <path d="M0 0h10l-5 7z" /><rect x="4.25" y="6" width="1.5" height={hauteur - 54} />
      </svg>
    {/if}
    {#if rectangle}
      <span
        class="rectangle"
        style:left="{rectangle.x}px"
        style:top="{rectangle.y}px"
        style:width="{rectangle.l}px"
        style:height="{rectangle.h}px"
      ></span>
    {/if}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
    <div
      class={['prise', survol]}
      role="application"
      tabindex="0"
      aria-label={PAS.rouleau(nomDePiste(tranche))}
      aria-describedby="pas-comment"
      style:left="{MARGE.gauche}px"
      style:right="{MARGE.droite}px"
      style:top="{MARGE.haut}px"
      onpointerdown={appuyer}
      onpointermove={bouger}
      onpointerup={lever}
      onpointercancel={lever}
      ondblclick={doubler}
      onwheel={rouler}
      onkeydown={touche}
    ></div>
    <span class="cache" id="pas-comment">{PAS.comment}</span>
    <span class="cache" aria-live="polite">{dit}</span>
  {/if}
</div>

{#if menu}
  {const m = $derived(menu)}
  <MenuCibles
    etiquette={PAS.voie(nomVoie(m.voie + 1))}
    ancre={m.ancre}
    choisie={vue.voies[m.voie] ?? ''}
    choisir={(c) => {
      edition.montrerVoie(m.voie, c.texte);
      vue.tenue = m.voie;
    }}
    fermer={(rendre) => {
      const { ancre } = m;
      menu = null;
      if (rendre) ancre.focus();
    }}
  />
{/if}

<style>
  .rouleau {
    position: absolute;
    inset: 0;
  }
  .textes {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
  }
  .accord {
    fill: var(--texte);
    font-size: 13px;
    font-weight: 680;
  }
  .accord.joue {
    fill: var(--blanc);
  }
  .mesure {
    fill: var(--legende);
    font-size: 11px;
    font-weight: 600;
  }
  .do {
    fill: var(--legende);
    font-size: 11px;
    font-weight: 550;
    text-anchor: end;
  }
  .touches {
    position: absolute;
    left: 14px;
    top: 80px;
    width: 60px;
    touch-action: none;
  }
  .voie {
    position: absolute;
    left: 6px;
    width: 68px;
    height: 34px;
    box-sizing: border-box;
    padding: 1px 0 0 6px;
    border-radius: 6px;
    display: flex;
    flex-direction: column;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
  }
  button.voie:hover {
    background: var(--releve);
  }
  .nom {
    font-size: 11px;
    line-height: 14px;
    font-weight: 550;
    color: var(--legende);
  }
  .valeur {
    margin-top: 1px;
    font-size: 13px;
    line-height: 16px;
    font-weight: 640;
    color: var(--texte);
  }
  .muette .valeur {
    color: var(--discret);
  }
  .tete {
    position: absolute;
    left: 0;
    top: 38px;
    fill: var(--vert);
    pointer-events: none;
    will-change: transform;
  }
  .rectangle {
    position: absolute;
    border-radius: 2px;
    background: color-mix(in srgb, var(--blanc) 8%, transparent);
    box-shadow: inset 0 0 0 1px var(--second);
    pointer-events: none;
  }
  .prise {
    position: absolute;
    bottom: 0;
    border-radius: 3px;
    touch-action: none;
    cursor: crosshair;
  }
  .prise.note {
    cursor: grab;
  }
  .prise.note:active {
    cursor: grabbing;
  }
  .prise.bout {
    cursor: ew-resize;
  }
  .prise.barre {
    cursor: ns-resize;
  }
  .prise:focus-visible {
    outline: 1.5px solid var(--second);
    outline-offset: -1px;
  }
  .cache {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
