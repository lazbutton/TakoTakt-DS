<script lang="ts">
  // Le rouleau : les accords, les notes sous eux, les pistes de derrière, le clavier (ou les huit fûts), la voie de la
  // force et celle d'un réglage verrouillé, les temps. Les notes sont dessinées sur une toile ; une surface par-dessus
  // reçoit la souris et le clavier. Ce que chaque geste change : editeur.ts. D'après ecrans/pas/Rouleau.svelte, dont
  // les gestes sont recopiés ; l'outil décide de ce que fait un clic.
  import { deNorme, ecrireEnLigne, NOMBRES, TRANCHES, versNorme } from '../../../gen/registre';
  import { BATTERIE } from '../../../modele';
  import { BoutonNu, Icone, nomDeNote, nouveauGeste, Toile } from '../../composants/grille';
  import { SEUIL } from '../../composants/gestes';
  import type { NomTeinte } from '../../composants/teintes';
  import { nomDuFut } from '../../ecrans/batterie/fut';
  import type { Cadrage } from '../../ecrans/pas/geometrie';
  import { MESURE, NOIRE, SENS } from '../../ecrans/pas/partition';
  import { valeurDeBase } from '../../ecrans/pas/verrous';
  import { atelier } from '../../etat/atelier.svelte';
  import { gammeDe } from '../../fenetre/gamme';
  import { ROULEAU } from '../../textes/composer-complet';
  import { dessinerForce, dessinerNotes, dessinerVerrou } from './dessins';
  import type { Depuis, NoteVue } from './editeur';
  import {
    boites,
    cadrer,
    forceA,
    instantA,
    noteA,
    partA,
    pasVus,
    rangeesAuPlus,
    rangeesDe,
    rangeesDesFuts,
    replier,
    tempsDe,
    toucher,
    xDe,
    yDe,
  } from './geometrie';
  import MenuVerrous from './MenuVerrous.svelte';
  import { partitionDe } from './partitions';
  import { rouleau } from './rouleau.svelte';
  import Voie from './Voie.svelte';

  /** « hauteur » : celle des rangées. */
  let { hauteur }: { hauteur: number } = $props();

  const T = ROULEAU;
  const OCTAVE = 12;
  const QUINTE = 7;
  const NOIRES = [1, 3, 6, 8, 10];
  /** Pour choisir les rangées, on regarde au plus ces mesures. */
  const REGARDEES = 16;

  let largeur = $state(0);
  const e = $derived(rouleau.e);
  const pistes = $derived(atelier.projet.pistes);
  const q = $derived.by(() => {
    const p = pistes[tranche];
    return p === undefined ? rouleau.pas.partition : partitionDe(morceau, p, tranche);
  });
  const vue = $derived(rouleau.pas.vue);
  const tranche = $derived(atelier.piste);
  const morceau = $derived(atelier.projet.morceau);
  const temps = $derived(tempsDe(largeur, rouleau.debut, rouleau.mesures));
  const fin = $derived(temps.debut + temps.duree);

  // Les rangées : celles qu'il faut, sauf si on les a choisies
  const auPlus = $derived(rangeesAuPlus(hauteur));
  // Tant que ce sont les mêmes hauteurs, c'est le même ensemble : les rangées ne se recalculent pas.
  let avant: ReadonlySet<number> = new Set();
  const hauteurs = $derived.by((): ReadonlySet<number> => {
    const l = e.futs ? [] : q.joues(0, Math.min(e.periode, REGARDEES * MESURE));
    const neuves = new Set(l.flatMap((x) => x.notes));
    if (neuves.size !== avant.size || [...neuves].some((n) => !avant.has(n))) avant = neuves;
    return avant;
  });
  let dernier: { t: number; c: Cadrage } | null = null;
  const cadrage = $derived.by((): Cadrage => {
    const avant = dernier?.t === tranche ? dernier.c : null;
    const juste = cadrer(avant, [...hauteurs], auPlus);
    dernier = { t: tranche, c: juste };
    const main = vue.cadrage;
    if (main === null) return juste;
    const nombre = Math.min(juste.nombre, auPlus);
    return { bas: Math.min(main.bas, 128 - nombre), nombre };
  });
  const rangees = $derived(
    e.futs ? rangeesDesFuts(NOMBRES.futs, hauteur) : rangeesDe(cadrage, hauteur, rouleau.gamme, hauteurs),
  );

  // Ce qu'on y voit
  const joues = $derived(e.notesEntre(temps.debut, fin));
  const notes = $derived(boites(temps, rangees, e.d, joues, (n) => (n >= rangees.bas && n <= rangees.haut ? n : null)));
  const dehors = $derived(
    joues.flatMap((n) => {
      if (n.note >= rangees.bas && n.note <= rangees.haut) return [];
      const x = Math.max(xDe(temps, n.k * e.d), 0);
      const l = Math.min(xDe(temps, (n.k + n.duree) * e.d), temps.l) - x;
      return [{ x, l, haut: n.note > rangees.haut }];
    }),
  );
  const accords = $derived(q.accordsEntre(q.accordA(temps.debut).debut, fin));
  const gamme = $derived(gammeDe(atelier.projet));
  const classes = $derived(new Set(gamme.demiTons.map((x) => (x + gamme.tonique) % OCTAVE)));

  // Derrière : à leur hauteur si on la voit, sinon à l'octave la plus proche
  const derriere = $derived.by(() => {
    if (e.futs) return [];
    const l = Array.from({ length: BATTERIE }, (_, t) => t).filter((t) => t !== tranche && vue.derriere[t] === true);
    // La dernière d'abord : les accords par-dessus la basse, comme sur la planche.
    return l.reverse().flatMap((t) => {
      const p = pistes[t];
      if (p === undefined) return [];
      const a = partitionDe(morceau, p, t);
      const siennes = a
        .joues(temps.debut, fin)
        .flatMap(({ k, duree, velocite, notes, uneSeule }): NoteVue[] =>
          notes.map((note) => ({ id: k, k, note, duree, velocite, faible: uneSeule })),
        );
      return {
        teinte: (TRANCHES[t]?.teinte ?? 'second') as NomTeinte,
        plaque: a.sens === SENS.accord,
        notes: boites(temps, rangees, a.d, siennes, (n) => replier(n, rangees.bas, rangees.haut)),
      };
    });
  });

  const choisis = $derived(new Set(e.choisis));
  const rangs = $derived(new Set(e.choisis.map((id) => e.rang(id))));
  const echos = $derived.by(() => {
    const ids = e.futs ? joues.map((n) => n.id) : q.joues(temps.debut, fin).map((x) => x.k);
    return new Set(ids.filter((id) => !choisis.has(id) && rangs.has(e.rang(id))));
  });
  const donnees = $derived({
    temps,
    rangees,
    hauteur,
    d: e.d,
    gamme: e.futs ? null : classes,
    tonique: gamme.tonique,
    accords: e.futs ? [] : accords,
    derriere,
    notes,
    dehors: e.futs ? [] : dehors,
    choisis,
    echos,
  });

  // Les voies
  const forces = $derived({
    temps,
    d: e.d,
    notes: e.forces(joues).map(({ id, k, duree, velocite }) => ({ k, duree, velocite, choisie: choisis.has(id) })),
  });
  const cible = $derived(e.cibles[e.tenue] ?? null);
  const verrous = $derived({
    temps,
    d: e.d,
    barres: cible === null ? [] : e.barres(pasVus(temps, e.d), cible),
    base: cible === null ? 0 : versNorme(cible.r, valeurDeBase(atelier.projet, tranche, cible)),
  });
  /** À la batterie, les voies sont celles du fût choisi. */
  const dansLaVoie = (k: number): number => e.idA(k, e.futs ? e.ici % NOMBRES.futs : 0);
  function prendre(k: number, efface: boolean): boolean {
    const id = dansLaVoie(k);
    const groupe = e.choisis.length > 1 && choisis.has(id) && !efface;
    if (groupe) e.prendre(id);
    else choisir(id);
    return groupe;
  }
  function tracerLaForce(points: readonly { k: number; y: number }[], geste: number, efface: boolean): void {
    for (const { k, y } of points) e.peindreForce([dansLaVoie(k)], efface ? null : forceA(y), geste);
  }
  function tracerLeVerrou(points: readonly { k: number; y: number }[], geste: number, efface: boolean): void {
    if (cible === null) return;
    for (const { k, y } of points) e.peindreVerrou([dansLaVoie(k)], cible, efface ? null : partA(y), geste);
  }

  const xTete = $derived.by(() => {
    const t = rouleau.tete;
    return t === null || t < temps.debut || t >= fin ? null : xDe(temps, t);
  });
  const lesTemps = $derived(Array.from({ length: rouleau.mesures * 4 }, (_, i) => temps.debut + i * NOIRE));
  const nomDuTemps = (t: number): string => {
    const [m, b] = [Math.floor(t / MESURE) + 1, Math.floor((t % MESURE) / NOIRE) + 1];
    return b === 1 ? `${m}` : `${m}.${b}`;
  };
  const sansOctave = (n: number): string => nomDeNote(n).replace(/-?\d+$/, '');
  const surLaGamme = (n: number): number => (((n - gamme.tonique) % OCTAVE) + OCTAVE) % OCTAVE;
  const dit = $derived(T.dit(e.place(e.ici), e.nom(e.ici), e.choisis.length - 1));

  let menu = $state<HTMLElement | null>(null);

  // La souris

  type Prise =
    | {
        sorte: 'notes';
        geste: number;
        t0: number;
        n0: number;
        id: number;
        bout: boolean;
        copie: boolean;
        depuis: Depuis;
      }
    | { sorte: 'vide'; k: number; note: number; maj: boolean; avant: readonly number[] }
    | { sorte: 'ecrire'; geste: number; k: number; note: number; vers: number }
    | { sorte: 'gomme'; geste: number };
  let prise: Prise | null = null;
  let depart: [number, number] = [0, 0];
  let parti = false;
  let rectangle = $state.raw<{ x: number; y: number; l: number; h: number } | null>(null);
  let survol = $state<'bout' | 'note' | 'vide'>('vide');

  /** La note qu'on fait entendre en la touchant, à l'arrêt seulement. */
  let entendue: number | null = null;
  function entendre(note: number | null): void {
    const n = note === null || atelier.joue ? null : note;
    if (n === entendue) return;
    if (entendue !== null) (e.futs ? atelier.jeu.lever : atelier.jeu.relacher).call(atelier.jeu, entendue);
    entendue = n;
    if (n === null) return;
    if (e.futs) atelier.jeu.frapper(tranche, n, 100);
    else atelier.jeu.jouer(tranche, n, 100);
  }

  /** Choisit ce pas, et le dit aux contrôleurs. */
  function choisir(id: number): void {
    e.choisir(id);
    tenir();
  }
  function tenir(): void {
    const note = joues.find((n) => n.id === e.ici)?.note ?? (e.futs ? e.ici % NOMBRES.futs : -1);
    rouleau.tenir(e.ici, Math.max(rangees.notes.indexOf(note), 0));
  }

  const place = (ev: MouseEvent & { currentTarget: HTMLElement }): [number, number] => {
    const c = ev.currentTarget.getBoundingClientRect();
    return [ev.clientX - c.left, ev.clientY - c.top];
  };
  const kA = (x: number): number => Math.floor(instantA(temps, x) / e.d);

  function appuyer(ev: PointerEvent & { currentTarget: HTMLElement }): void {
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.currentTarget.focus();
    // Un geste rejoué par une page (la vue de la galerie) n'a pas de pointeur à retenir.
    if (ev.isTrusted) ev.currentTarget.setPointerCapture(ev.pointerId);
    const [x, y] = place(ev);
    depart = [x, y];
    parti = false;
    rouleau.pas.enMain = true;
    const t = toucher(notes, x, y);
    const { outil } = rouleau;
    if (outil === 'effacer' || (outil === 'ecrire' && e.futs && t !== null)) {
      prise = { sorte: 'gomme', geste: nouveauGeste() };
      gommer(x, y);
      return;
    }
    if (t === null) {
      const [k, note] = [kA(x), noteA(rangees, y)];
      if (outil === 'choisir') {
        prise = { sorte: 'vide', k, note, maj: ev.shiftKey, avant: e.choisis };
        return;
      }
      prise = { sorte: 'ecrire', geste: nouveauGeste(), k, note, vers: k };
      ecrire(k);
      return;
    }
    const { id, note } = t.boite;
    if (ev.shiftKey) {
      e.ajouter(id);
      tenir();
      return;
    }
    if (choisis.has(id)) e.prendre(id);
    else choisir(id);
    entendre(note);
    prise = {
      sorte: 'notes',
      geste: nouveauGeste(),
      t0: instantA(temps, x),
      n0: noteA(rangees, y),
      id,
      bout: t.bout && !e.futs,
      copie: ev.altKey,
      depuis: { choisis: e.choisis, ici: id },
    };
  }

  function bouger(ev: PointerEvent & { currentTarget: HTMLElement }): void {
    const [x, y] = place(ev);
    if (prise === null) {
      const t = toucher(notes, x, y);
      survol = t === null ? 'vide' : t.bout && !e.futs ? 'bout' : 'note';
      return;
    }
    if (prise.sorte === 'gomme') {
      gommer(x, y);
      return;
    }
    if (prise.sorte === 'ecrire') {
      ecrire(kA(x));
      return;
    }
    if (!parti && Math.max(Math.abs(x - depart[0]), Math.abs(y - depart[1])) < SEUIL) return;
    parti = true;
    if (prise.sorte === 'vide') {
      entourer(x, y, prise);
      return;
    }
    const dk = Math.round((instantA(temps, x) - prise.t0) / e.d);
    if (prise.bout) {
      e.etirer(dk, prise.geste);
      return;
    }
    const a = noteA(rangees, y);
    e.mener(prise.depuis, dk, a === prise.n0 ? null : { de: prise.n0, a }, prise.geste, prise.copie);
    if (e.futs) entendre(e.ici % NOMBRES.futs);
    else if (q.hauteur !== 'accord') entendre(q.notes(e.ici).notes[0] ?? null);
  }

  function gommer(x: number, y: number): void {
    const t = toucher(notes, x, y);
    if (prise?.sorte === 'gomme' && t !== null) e.gommer([t.boite.id], prise.geste);
  }
  /** Une note s'allonge sous le trait ; des frappes se posent l'une après l'autre. */
  function ecrire(k: number): void {
    if (prise?.sorte !== 'ecrire') return;
    const p = prise;
    if (!e.futs) {
      e.poser(p.k, p.note, p.geste, Math.max(k - p.k + 1, 1));
      entendre(q.hauteur === 'accord' ? p.note : (q.notes(p.k).notes[0] ?? null));
      return;
    }
    const n = Math.abs(k - p.vers);
    for (let i = 0; i <= n; i++) e.poser(p.vers + Math.sign(k - p.vers) * i, p.note, p.geste);
    p.vers = k;
    entendre(p.note);
  }

  function entourer(x: number, y: number, p: { maj: boolean; avant: readonly number[] }): void {
    const [bx, by] = [Math.min(Math.max(x, 0), temps.l), Math.min(Math.max(y, 0), hauteur)];
    const [xa, xb] = [Math.min(bx, depart[0]), Math.max(bx, depart[0])];
    const [ya, yb] = [Math.min(by, depart[1]), Math.max(by, depart[1])];
    rectangle = { x: xa, y: ya, l: xb - xa, h: yb - ya };
    const pris = notes.filter((b) => b.x < xb && b.x + b.l > xa && b.y < yb && b.y + b.h > ya).map((b) => b.id);
    e.choisirCeux(p.maj ? [...p.avant, ...pris] : pris);
  }

  function lever(ev: PointerEvent): void {
    const p = prise;
    prise = null;
    rectangle = null;
    rouleau.pas.enMain = false;
    entendre(null);
    if (p === null || ev.type !== 'pointerup') return;
    if (p.sorte === 'vide' && !parti && !p.maj) e.choisir(e.idA(p.k, p.note));
    else if (p.sorte === 'notes' && !parti && p.depuis.choisis.length > 1) e.choisir(p.id);
    tenir();
  }

  /** Avec l'outil Choisir : dans le vide, pose une note ; sur une note, l'efface. */
  function deuxFois(ev: MouseEvent & { currentTarget: HTMLElement }): void {
    if (rouleau.outil !== 'choisir' || ev.shiftKey || ev.altKey) return;
    const [x, y] = place(ev);
    if (toucher(notes, x, y) !== null) e.effacer();
    else {
      e.poser(kA(x), noteA(rangees, y), nouveauGeste());
      tenir();
    }
  }

  // La molette : monter et descendre ; de côté, tourner les pages ; pincer, montrer plus ou moins de mesures
  const reste = { note: 0, page: 0, zoom: 0 };
  const CRAN = { page: 120, zoom: 24 };
  function rouler(ev: WheelEvent & { currentTarget: HTMLElement }): void {
    ev.preventDefault();
    if (rouleau.pas.enMain) return;
    if (ev.ctrlKey) {
      reste.zoom += ev.deltaY;
      const crans = Math.trunc(reste.zoom / CRAN.zoom);
      if (crans === 0) return;
      reste.zoom = 0;
      rouleau.elargir(Math.sign(crans), instantA(temps, place(ev)[0]));
    } else if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) {
      reste.page += ev.deltaX;
      const pages = Math.trunc(reste.page / CRAN.page);
      reste.page -= pages * CRAN.page;
      if (pages !== 0) rouleau.tourner(Math.sign(pages));
    } else if (!e.futs) {
      reste.note -= ev.deltaY / rangees.h;
      const n = Math.trunc(reste.note);
      reste.note -= n;
      if (n === 0) return;
      vue.cadrage = { bas: Math.min(Math.max(cadrage.bas + n, 0), 128 - cadrage.nombre), nombre: cadrage.nombre };
    }
  }

  // Le clavier
  let geste = 0;
  function touche(ev: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if (ev.metaKey || ev.ctrlKey) return;
    if (!ev.repeat) geste = nouveauGeste();
    const dk = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    const dn = { ArrowUp: 1, ArrowDown: -1 }[ev.key];
    const dp = { '+': 1, '=': 1, '-': -1 }[ev.key];
    if (dk !== undefined) {
      if (ev.altKey) e.pousser(dk, 0, geste);
      else e.voisin(dk, ev.shiftKey);
    } else if (dn !== undefined) {
      const octave = rouleau.gamme === null ? OCTAVE : gamme.demiTons.length;
      e.pousser(0, dn * (ev.shiftKey && !e.futs ? octave : 1), geste);
      // Montée hors de ce qu'on a choisi de voir : la fenêtre revient sur elle.
      const [note] = e.futs ? [] : q.notes(e.ici).notes;
      if (note !== undefined && (note < rangees.bas || note > rangees.haut)) vue.cadrage = null;
    } else if (dp !== undefined) e.etirerEncore(dp, geste);
    else if (ev.key === 'Enter') {
      if (!ev.repeat) e.basculer();
    } else if (ev.key === 'Escape') {
      if (e.choisis.length > 1) e.choisir(e.ici);
      else ev.currentTarget.blur();
    } else return;
    ev.preventDefault();
    rouleau.montrer(e.ici);
    tenir();
  }

  // Le petit clavier, debout : écouter une note
  let tenue: number | null = null;
  function toucherLeClavier(ev: PointerEvent & { currentTarget: HTMLElement }): void {
    if (ev.type === 'pointerdown') {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } else if (tenue === null) return;
    const n = noteA(rangees, ev.clientY - ev.currentTarget.getBoundingClientRect().top);
    if (n === tenue) return;
    if (tenue !== null) atelier.jeu.relacher(tenue);
    atelier.jeu.jouer(tranche, (tenue = n), 100);
  }
  function lacherLeClavier(): void {
    if (tenue !== null) atelier.jeu.relacher(tenue);
    tenue = null;
  }
  function ecouterLeFut(f: number): void {
    choisir(e.idA(e.k(e.ici), f));
    if (atelier.joue) return;
    atelier.jeu.frapper(tranche, f, 100);
    atelier.jeu.lever(f);
  }

  // Quitter le lieu la main dessus : rien ne reste tenu.
  $effect(() => () => {
    entendre(null);
    lacherLeClavier();
    rouleau.pas.enMain = false;
  });
</script>

<div class="rouleau">
  <div class="rang accords">
    <div class="marge pages">
      {#if rouleau.peutTourner[0] || rouleau.peutTourner[1]}
        <BoutonNu
          icone="gauche"
          cote={20}
          taille={12}
          etiquette={T.avant}
          disabled={!rouleau.peutTourner[0]}
          onclick={() => rouleau.tourner(-1)}
        />
        <span>{T.pages(temps.debut / MESURE + 1, fin / MESURE)}</span>
        <BoutonNu
          icone="droite"
          cote={20}
          taille={12}
          etiquette={T.apres}
          disabled={!rouleau.peutTourner[1]}
          onclick={() => rouleau.tourner(1)}
        />
      {/if}
    </div>
    <div class="bande" bind:clientWidth={largeur}>
      {#each accords as a (a.debut)}
        {const xa = $derived(Math.max(xDe(temps, a.debut), 0))}
        <span class="accord" style:left="{xa}px" style:width="{Math.min(xDe(temps, a.fin), temps.l) - xa - 3}px">
          <span class="chiffre">{a.nom}</span><span class="notes">{a.notes.map(sansOctave).join(' ')}</span>
        </span>
      {/each}
    </div>
  </div>

  <div class="rang haut" style:height="{hauteur}px">
    {#if e.futs}
      <div class="marge futs">
        {#each rangees.notes as f (f)}
          <button
            type="button"
            class={{ ici: f === e.ici % NOMBRES.futs }}
            aria-label={T.ecouter(nomDuFut(f))}
            aria-pressed={f === e.ici % NOMBRES.futs}
            onclick={() => ecouterLeFut(f)}
          >
            {nomDuFut(f)}
          </button>
        {/each}
      </div>
    {:else}
      <div
        class="marge clavier"
        role="presentation"
        title={T.clavier}
        onpointerdown={toucherLeClavier}
        onpointermove={toucherLeClavier}
        onpointerup={lacherLeClavier}
        onpointercancel={lacherLeClavier}
        ondblclick={() => (vue.cadrage = null)}
      >
        <svg width="72" height={hauteur} aria-hidden="true">
          {#each rangees.notes as n (n)}
            {const y = $derived(yDe(rangees, n))}
            {const noire = $derived(NOIRES.includes(n % OCTAVE))}
            <rect x="30" y={y + 0.4} width={noire ? 26 : 42} height={rangees.h - 0.8} rx="2" class={{ noire }} />
            {#if surLaGamme(n) === 0}
              <text x="24" y={y + rangees.h / 2 + 3.67} class="tonique">{nomDeNote(n)}</text>
            {:else if surLaGamme(n) === QUINTE}
              <text x="24" y={y + rangees.h / 2 + 3.67}>{sansOctave(n)}</text>
            {/if}
          {/each}
        </svg>
      </div>
    {/if}
    <div class="toile">
      {#if largeur > 0}
        <Toile dessin={dessinerNotes} {donnees} />
      {/if}
      {#if rectangle}
        <svg class="rectangle" width={largeur} height={hauteur} aria-hidden="true">
          <rect x={rectangle.x} y={rectangle.y} width={rectangle.l} height={rectangle.h} rx="5" />
        </svg>
      {/if}
      {#if xTete !== null}
        <span class="tete" style:transform="translateX({xTete - 1}px)"></span>
      {/if}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
      <div
        class={['prise', rouleau.outil, survol]}
        role="application"
        tabindex="0"
        aria-label={T.rouleau(TRANCHES[tranche]?.nom ?? '')}
        aria-describedby="rouleau-comment"
        onpointerdown={appuyer}
        onpointermove={bouger}
        onpointerup={lever}
        onpointercancel={lever}
        ondblclick={deuxFois}
        onwheel={rouler}
        onkeydown={touche}
      ></div>
      <span class="cache" id="rouleau-comment">{T.comment}</span>
      <span class="cache" aria-live="polite">{dit}</span>
    </div>
  </div>

  <div class="voies">
    <Voie
      {temps}
      d={e.d}
      dessin={dessinerForce}
      donnees={forces}
      dire={T.voies.forceDire}
      {prendre}
      tracer={tracerLaForce}
      mener={(y, g) => e.regler(e.id('velocite'), forceA(y), g)}
      enMain={(oui) => (rouleau.pas.enMain = oui)}
    >
      {#snippet nom()}
        <span class="nom">{T.voies.force}</span><span class="valeur">{T.voies.forceEchelle}</span>
      {/snippet}
    </Voie>
    <Voie
      {temps}
      d={e.d}
      dessin={dessinerVerrou}
      donnees={verrous}
      dire={e.coteDs ? T.verrous.coteDs : T.voies.verrouDire(cible?.nom ?? '')}
      {prendre}
      tracer={tracerLeVerrou}
      mener={(y, g) => cible !== null && e.verrouillerA(cible, deNorme(cible.r, partA(y)), g)}
      enMain={(oui) => (rouleau.pas.enMain = oui)}
    >
      {#snippet nom()}
        <button
          type="button"
          class={['cible', { muette: e.coteDs }]}
          aria-haspopup="listbox"
          aria-label={T.voies.changer(cible?.nom ?? '')}
          onclick={(ev) => (menu = ev.currentTarget)}
        >
          <span class="nom"><Icone nom="cadenas" taille={10} />{cible?.nom}</span>
          <span class="valeur">{cible === null ? '' : ecrireEnLigne(cible.r, e.valeurDe(cible).valeur)}</span>
        </button>
      {/snippet}
    </Voie>
  </div>

  <div class="rang temps">
    <div class="marge"></div>
    <div class="bande">
      {#each lesTemps as t (t)}
        <span class={{ mesure: t % MESURE === 0 }} style:left="{xDe(temps, t) + 3}px">{nomDuTemps(t)}</span>
      {/each}
    </div>
  </div>
</div>

{#if menu}
  {const ancre = $derived(menu)}
  <MenuVerrous
    {e}
    etiquette={T.voies.changer(cible?.nom ?? '')}
    {ancre}
    choisie={cible?.texte ?? ''}
    choisir={(c) => e.montrerVoie(e.tenue, c)}
    fermer={(rendre) => {
      const appelant = ancre;
      menu = null;
      if (rendre) appelant.focus();
    }}
  />
{/if}

<style>
  .rouleau {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .rang {
    display: flex;
    gap: 6px;
    flex: none;
  }
  .marge {
    position: relative;
    width: 72px;
    flex: none;
  }
  .bande {
    position: relative;
    flex: 1;
    min-width: 0;
  }

  .accords {
    height: 20px;
    margin-bottom: 6px;
  }
  .pages {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
    color: var(--second);
  }
  .accord {
    position: absolute;
    top: 0;
    height: 20px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 0 9px;
    border-radius: 6px;
    overflow: hidden;
    white-space: nowrap;
    background: color-mix(in srgb, var(--rose) 22%, var(--facade));
  }
  .chiffre {
    font-size: 12px;
    font-weight: 700;
    color: color-mix(in srgb, var(--blanc) 50%, var(--rose));
  }
  .notes {
    font-size: 11px;
    font-weight: 500;
    color: color-mix(in srgb, var(--blanc) 20%, var(--rose));
  }

  .haut {
    margin-bottom: 4px;
  }
  .clavier {
    touch-action: none;
  }
  .clavier rect {
    fill: var(--ivoire);
  }
  .clavier .noire {
    fill: var(--nuit);
  }
  .clavier text {
    fill: var(--discret);
    font-size: 9.5px;
    font-weight: 500;
    text-anchor: end;
  }
  .clavier .tonique {
    fill: var(--second);
    font-size: 10px;
    font-weight: 650;
  }
  .futs {
    display: flex;
    flex-direction: column;
  }
  .futs button {
    flex: 1;
    min-height: 0;
    padding: 0 6px 0 0;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    font-size: 12px;
    font-weight: 620;
    color: var(--legende);
  }
  .futs button:hover,
  .futs .ici {
    color: var(--blanc);
  }
  .toile {
    position: relative;
    flex: 1;
    min-width: 0;
    border-radius: 8px;
    overflow: hidden;
  }
  .rectangle {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
  }
  .rectangle rect {
    fill: var(--blanc);
    fill-opacity: 0.05;
    stroke: var(--blanc);
    stroke-opacity: 0.7;
    stroke-dasharray: 4 4;
  }
  .tete {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 2px;
    background: var(--vert);
    pointer-events: none;
    will-change: transform;
  }
  .prise {
    position: absolute;
    inset: 0;
    border-radius: 8px;
    touch-action: none;
    cursor: default;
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
  .prise.ecrire.vide {
    cursor: crosshair;
  }
  .prise.effacer {
    cursor: pointer;
  }
  .prise:focus-visible {
    outline: 1.5px solid var(--second);
    outline-offset: -1.5px;
  }

  .voies {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .nom {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 650;
    white-space: nowrap;
    color: var(--second);
  }
  .valeur {
    font-size: 10px;
    font-weight: 550;
    white-space: nowrap;
    color: var(--legende);
  }
  .cible {
    max-width: 72px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    border-radius: 6px;
  }
  .cible .nom {
    color: var(--citron);
  }
  .cible:hover .nom {
    color: color-mix(in srgb, var(--blanc) 40%, var(--citron));
  }
  .muette {
    opacity: 0.5;
  }

  .temps {
    height: 16px;
    margin-top: 6px;
  }
  .temps span {
    position: absolute;
    top: 0;
    height: 16px;
    display: flex;
    align-items: center;
    font-size: 11px;
    font-weight: 500;
    color: var(--discret);
  }
  .temps .mesure {
    font-weight: 700;
    color: var(--second);
  }
  .cache {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
</style>
