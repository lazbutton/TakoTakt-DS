// Le pont d'une coque (S402), devant le vrai moteur : la page de mac/build/app/coque/, ouverte par la coque d'essai
// (coque-essai.ts) sans le pont d'Electron. La fenêtre d'aujourd'hui s'y ouvre sur un morceau et le joue ; le moteur
// arrêté, puis figé, revient avec son projet et l'interface le dit ; dix secondes de télémétrie pleine passent sans
// retard qui grandit, et leur débit s'écrit dans mac/build/pont-coque-debit.txt.
//
// (coque.test.ts, à côté, est d'avant : c'est la coque d'Electron, S02.)
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { coder, decoder, Decoupeur } from '../../src/gen/protocole';
import { CADRE } from '../../src/interface/textes/cadre';
import { COQUE } from '../../src/interface/textes/coque';
import { RECUS } from '../../src/interface/textes/recus';
import { auMorceau, ecrireProjet, lireProjet, type Operation, type Projet } from '../../src/modele';
import type { EtatMoteur, MessageDuMoteur } from '../../src/pont/api';
import { tirage } from '../tirage';
import { ouvrirCoque, toutFermerLesCoques, type CoqueDEssai } from './coque-essai';
import { ouvrirEtabli } from './etabli';
import { ACCORDS, BASSE, BATTERIE, laDemoReprise, OUTILS, partir, projetFait, s, SONNE, toutFermer } from './parcours';
import { attendreLaFin, vivant } from './processus';
import { ETALON, lenteur } from './vitesse';

afterEach(async () => {
  await toutFermerLesCoques();
  await toutFermer();
});

const BUILD = join(import.meta.dirname, '..', '..', '..', 'build');
/** Où s'écrit le débit mesuré. */
const DEBIT = join(BUILD, 'pont-coque-debit.txt');
const RACINE = 'document.documentElement.dataset.moteur';
/** Note chaque état du moteur et chaque texte que la page montre, à partir de maintenant. */
const NOTER = `(() => {
  window.finDeNote?.();
  window.vus = { etats: [], textes: [] };
  const finEtats = window.atelier.moteur.suivre((e) => window.vus.etats.push(e));
  const yeux = new MutationObserver(() => window.vus.textes.push(document.body.innerText));
  yeux.observe(document.body, { subtree: true, childList: true, characterData: true });
  window.finDeNote = () => { finEtats(); yeux.disconnect(); };
})()`;

/** La démo, telle que l'app la reprend de la DS : jouée par le moteur de l'Atelier. */
const laDemo = (): string => ecrireProjet(laDemoReprise());

/** La coque ouverte sur la démo posée dans le dossier de l'app, la page outillée comme dans les parcours. */
async function surLaDemo(nom: string): Promise<CoqueDEssai> {
  const c = await ouvrirCoque(nom, { fichiers: { 'Demo.atelier': laDemo() } });
  await c.page(OUTILS);
  await c.attendre('la fenêtre', `document.querySelector('.fenetre.grille') !== null`);
  await c.attendre('le moteur prêt', `${RACINE} === 'pret'`);
  await c.attendre('le morceau ouvert', `window.bouton(${s(CADRE.barre.projet('Demo'))}) !== undefined`);
  return c;
}

const toucher = async (c: CoqueDEssai, nom: string): Promise<void> => {
  await c.attendre(`« ${nom} », à toucher`, `window.bouton(${s(nom)}) !== undefined`);
  await c.page(`window.bouton(${s(nom)}).click()`);
};
async function lire(c: CoqueDEssai): Promise<void> {
  await toucher(c, CADRE.barre.lire);
  await c.attendre('la lecture', 'window.ici?.lecture === 1');
}
async function arreter(c: CoqueDEssai): Promise<void> {
  await toucher(c, CADRE.barre.arreter);
  await c.attendre("l'arrêt", 'window.ici?.lecture === 0');
}
/** La lecture avance, et ces tranches s'entendent : le moteur a le morceau. */
async function ilJoue(c: CoqueDEssai): Promise<void> {
  await c.page('window.oublier()');
  const depart = await c.attendre<number>('une place', 'window.ici?.lecture === 1 && window.ici.pas_morceau + 1');
  await c.attendre('la lecture qui avance', `window.ici.pas_morceau + 1 > ${depart + 8}`);
  for (const t of [ACCORDS, BASSE, BATTERIE]) {
    await c.attendre(`la tranche ${t} s'entend`, `window.haut(${t}, 10) > ${SONNE}`);
  }
}

describe('la page d’une coque, devant le vrai moteur', () => {
  it('la fenêtre d’aujourd’hui s’ouvre sur un morceau et le joue, sans Electron entre la page et le moteur', async () => {
    const c = await surLaDemo('joue');
    // Rien d'Electron dans la page : ni preload, ni ce qu'il y poserait. Le pont est celui de la page.
    expect(
      await c.page(`({
        require: typeof window.require, process: typeof window.process, electron: typeof window.electron,
        coque: typeof window.coque?.dire, poste: typeof window.coquePoste, menu: typeof window.atelier.menu,
      })`),
    ).toEqual({
      require: 'undefined',
      process: 'undefined',
      electron: 'undefined',
      coque: 'function',
      poste: 'function',
      menu: 'undefined',
    });
    const etat = await c.page<EtatMoteur>('window.atelier.moteur.etat()');
    expect(etat).toMatchObject({ etat: 'pret', lancement: 1, apres: null });
    expect(c.moteur().lances).toBe(1);

    await lire(c);
    await ilJoue(c);
    await c.photo('joue');
    await arreter(c);

    // Rien n'a été refusé, ni par la page, ni par le moteur.
    const dits = await c.page<MessageDuMoteur[]>(
      `window.recus.filter((m) => /^(erreur|ignore|son_ecarte)$/.test(m.type))`,
    );
    expect(dits).toEqual([]);
    expect(c.journal()).not.toMatch(/message refusé|Uncaught|TypeError|ReferenceError|Refused to/);

    // Fermée : ni fenêtre ni moteur ne restent.
    const pid = c.moteur().pid ?? 0;
    expect(vivant(pid)).toBe(true);
    await c.fermer();
    expect(await attendreLaFin(pid)).toBe(true);
  });

  it('le moteur arrêté puis relancé retrouve son projet, et l’interface le dit ; figé, il est remplacé', async () => {
    const c = await surLaDemo('relance');
    await lire(c);
    await ilJoue(c);

    // Arrêté : le tuyau se ferme, la page demande un moteur neuf, et lui redonne le projet entier.
    const premier = c.moteur().pid ?? 0;
    await c.page(NOTER);
    process.kill(premier, 'SIGKILL');
    await c.attendre('le moteur reparti', `window.vus.etats.some((e) => e.etat === 'pret') && ${RACINE} === 'pret'`);
    const { etats, textes } = await c.page<{ etats: EtatMoteur[]; textes: string[] }>('window.vus');
    expect(etats[0]).toEqual({ etat: 'relance', raison: 'arrete', essai: 1 });
    expect(etats.find((e) => e.etat === 'pret')).toMatchObject({ etat: 'pret', lancement: 2, apres: 'arrete' });
    expect(textes.some((t) => t.includes(COQUE.moteur.tombe.arrete) && t.includes(COQUE.moteur.relance))).toBe(true);
    expect(textes.at(-1)).toContain(COQUE.moteur.reparti);
    await c.photo('reparti');
    const second = c.moteur().pid ?? 0;
    expect(second).not.toBe(premier);
    expect(c.moteur().lances).toBe(2);
    expect(await attendreLaFin(premier)).toBe(true);
    // Le moteur neuf est parti vide : s'il joue le morceau, c'est qu'on le lui a redonné.
    await c.attendre('sa place au début', `window.ici?.lecture === 0`);
    await lire(c);
    await ilJoue(c);

    // Figé : « muet » au bout de quatre pings, puis, à vingt, un moteur neuf ; la coque arrête celui d'avant.
    await c.page(NOTER);
    process.kill(second, 'SIGSTOP');
    await c.attendre('le moteur dit muet', `${RACINE} === 'muet'`);
    expect(await c.page('document.body.innerText')).toContain(COQUE.moteur.muet);
    await c.photo('muet');
    await c.attendre(
      'un moteur neuf à la place du muet',
      `window.vus.etats.some((e) => e.etat === 'pret' && e.lancement === 3)`,
    );
    const suite = await c.page<{ etats: EtatMoteur[] }>('window.vus');
    expect(suite.etats.map((e) => e.etat)).toEqual(['muet', 'relance', 'pret']);
    // Son rang dépend du temps que le deuxième a tenu : le compte ne repart de zéro qu'après vingt pings répondus.
    expect(suite.etats[1]).toMatchObject({ etat: 'relance', raison: 'muet' });
    expect(suite.etats[2]).toMatchObject({ lancement: 3, apres: 'muet' });
    expect(await attendreLaFin(second)).toBe(true);
    expect(c.moteur().lances).toBe(3);
    await c.attendre('sa place au début', `window.ici?.lecture === 0`);
    await lire(c);
    await ilJoue(c);
  });

  it('dix secondes de télémétrie pleine passent sans retard qui grandit ; une note part aussitôt', async () => {
    const c = await surLaDemo('debit');
    // Ce que le moteur écrit, compté ici, trame par trame, avant que la page ne le regroupe.
    const bruts = new Map<string, { n: number; octets: number }>();
    const decoupeur = new Decoupeur();
    c.espionner((octets) => {
      for (const corps of decoupeur.ajouter(Uint8Array.from(octets))) {
        const type = decoder(corps).type;
        const b = bruts.get(type) ?? { n: 0, octets: 0 };
        bruts.set(type, { n: b.n + 1, octets: b.octets + corps.length + 4 });
      }
    });
    await lire(c);
    await ilJoue(c);

    // La télémétrie pleine : l'onde à chaque étage du fil d'une piste, ses modulations, les spectres de toutes les
    // tranches, en plus de ce qui vient toujours (la position, les niveaux, les voix, la charge).
    await c.page(`window.atelier.moteur.etat().then((e) =>
      window.atelier.moteur.envoyer(e.lancement, [{ type: 'ecoute', sondes: ${ACCORDS}, spectres: 1 }]))`);
    await c.attendre(
      'les sondes et les spectres',
      `['sondes', 'spectres'].every((t) => window.recus.some((m) => m.type === t))`,
    );

    // Dans la page : le travail de chaque paquet, ce que l'interface reçoit, et un aller-retour par le moteur deux fois
    // par seconde. Sa réponse fait la queue derrière la télémétrie : si le retard grandissait, il grandirait avec.
    await c.page(`(() => {
      const m = window.mesure = { debut: performance.now(), paquets: 0, travail: 0, pire: 0, lots: 0, types: {},
        allers: [], parti: null };
      const dire = window.coque.dire;
      window.coque.dire = (x) => {
        const t = performance.now();
        dire(x);
        const d = performance.now() - t;
        m.paquets++; m.travail += d; m.pire = Math.max(m.pire, d);
      };
      window.atelier.moteur.recevoir((lot) => {
        m.lots++;
        for (const x of lot) {
          m.types[x.type] = (m.types[x.type] ?? 0) + 1;
          if (x.type === 'sorties' && m.parti !== null) { m.allers.push(performance.now() - m.parti); m.parti = null; }
        }
      });
      const demander = async () => {
        if (m.parti === null) {
          const e = await window.atelier.moteur.etat();
          m.parti = performance.now();
          void window.atelier.moteur.envoyer(e.lancement, [{ type: 'sorties_lire' }]);
        }
      };
      m.minuterie = setInterval(demander, 500);
    })()`);
    bruts.clear();
    c.oublierLeDebit();
    await c.attendre('dix secondes de télémétrie', 'performance.now() - window.mesure.debut >= 10000', 60_000);
    const debit = c.debit();
    const comptes = new Map(bruts);
    const mesure = await c.page<{
      debut: number;
      fin: number;
      paquets: number;
      travail: number;
      pire: number;
      lots: number;
      types: Record<string, number>;
      allers: number[];
    }>(`(clearInterval(window.mesure.minuterie), { ...window.mesure, fin: performance.now() })`);
    const duree = (mesure.fin - mesure.debut) / 1000;

    // Elle était pleine, et la page l'a toute prise.
    for (const t of ['position', 'niveaux', 'voix', 'sondes', 'modulations', 'spectres']) {
      expect(comptes.get(t)?.n ?? 0, `des « ${t} » du moteur`).toBeGreaterThan(10);
      expect(mesure.types[t] ?? 0, `des « ${t} » à l'interface`).toBeGreaterThan(10);
    }
    // Sans retard qui grandit : les derniers allers-retours ne sont pas plus longs que les premiers. (La médiane : une
    // machine chargée en retarde un ou deux, pas la moitié.)
    const mediane = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? NaN;
    expect(mesure.allers.length).toBeGreaterThanOrEqual(12);
    const moitie = Math.floor(mesure.allers.length / 2);
    const [avant, apres] = [mediane(mesure.allers.slice(0, moitie)), mediane(mesure.allers.slice(moitie))];
    expect(apres, `aller-retour : ${avant.toFixed(1)} ms au début, ${apres.toFixed(1)} à la fin`).toBeLessThan(
      avant + 50,
    );

    // Une note touchée : elle arrive à la coque seule, dans sa propre écriture, sans attendre un lot.
    const note = { type: 'note', tranche: ACCORDS, note: 60, velocite: 100 } as const;
    const taille = coder(note).length;
    c.oublierLeDebit();
    const parties = await c.page<number[]>(`(async () => {
      const e = await window.atelier.moteur.etat();
      const parties = [];
      for (let i = 0; i < 20; i++) {
        parties.push(performance.timeOrigin + performance.now());
        void window.atelier.moteur.envoyer(e.lancement, [{ ...${s(note)}, velocite: i % 2 === 0 ? 100 : 0 }]);
        await new Promise((ok) => setTimeout(ok, 37));
      }
      return parties;
    })()`);
    await c.attendre('la dernière note arrivée', 'true');
    const arrivees = c.debit().arrivees.filter((a) => a.octets === taille);
    expect(arrivees).toHaveLength(parties.length);
    const delais = arrivees.map((a, i) => a.heure - (parties[i] ?? 0));
    await arreter(c);

    const octetsParS = debit.octets / duree;
    const vols = [...debit.vols].sort((a, b) => a - b);
    const centile = (l: readonly number[], p: number): number =>
      l[Math.min(l.length - 1, Math.floor(l.length * p))] ?? NaN;
    const lignes = [
      'TakoTakt Atelier : le débit du tuyau d’une coque, télémétrie pleine (essais/app/pont-coque.test.ts)',
      `La démo en lecture, écoute des sondes d'une piste et des spectres ; ${duree.toFixed(1)} s ; sur le Mac, coque d'essai`,
      '(Chromium, protocole de débogage). Les octets sont ceux du moteur ; en base64, le texte qui passe le fil en fait 4/3.',
      '',
      `Du moteur vers la page : ${Math.round(octetsParS)} octets/s (${Math.round((octetsParS * 4) / 3)} caractères/s en base64)`,
      `  ${(debit.paquets / duree).toFixed(0)} paquets/s, ${Math.round(debit.octets / debit.paquets)} octets en moyenne, ${debit.plusGros} au plus`,
      `  un paquet en vol (lu sur la prise → « dire » rendu) : médiane ${centile(vols, 0.5).toFixed(2)} ms, 99 % sous ${centile(vols, 0.99).toFixed(2)} ms, pire ${centile(vols, 1).toFixed(2)} ms`,
      `  le travail de la page par paquet (base64, trames, regroupement) : ${(mesure.travail / mesure.paquets).toFixed(3)} ms en moyenne, pire ${mesure.pire.toFixed(2)} ms, soit ${((mesure.travail / (duree * 1000)) * 100).toFixed(2)} % du temps`,
      `De la page vers le moteur : ${Math.round(debit.ecrits / duree)} octets/s en ${(debit.ecritures / duree).toFixed(1)} écritures/s`,
      `L'interface a reçu ${(mesure.lots / duree).toFixed(0)} lots/s.`,
      `Aller-retour par le moteur (sorties_lire → sorties, toutes les 500 ms, ${mesure.allers.length} fois) : médiane ${avant.toFixed(1)} ms sur la première moitié, ${apres.toFixed(1)} ms sur la seconde, pire ${Math.max(...mesure.allers).toFixed(1)} ms`,
      `Une note (20 fois) : de l'appel dans la page à son arrivée dans la coque, médiane ${mediane(delais).toFixed(2)} ms, pire ${Math.max(...delais).toFixed(2)} ms`,
      '',
      'Par message, ce que le moteur écrit (par seconde : messages, octets) et ce qui en reste pour l’interface après regroupement :',
      ...[...comptes]
        .sort((a, b) => b[1].octets - a[1].octets)
        .map(
          ([type, b]) =>
            `  ${type.padEnd(16)} ${(b.n / duree).toFixed(1).padStart(7)} /s ${Math.round(b.octets / duree)
              .toString()
              .padStart(8)} o/s   →  ${((mesure.types[type] ?? 0) / duree).toFixed(1).padStart(6)} /s`,
        ),
      '',
    ];
    writeFileSync(DEBIT, lignes.join('\n'));
    console.log(lignes.join('\n'));
  });
});

// ---- S411 : les morceaux dans une coque ----

const ALLUMES = `document.querySelectorAll('.pads .pad.allume').length`;
/** Pose une note de plus dans la grille (dans une piste d'accords, tout l'accord s'allume) ; rend combien de pads le sont. */
async function poserUneNote(c: CoqueDEssai): Promise<number> {
  const avant = await c.page<number>(ALLUMES);
  // Un clic sans place, celui d'un lecteur d'écran : la grille le prend sans passer par le pointeur.
  await c.page(`document.querySelector('.pads .pad:not(.allume)').click()`);
  return c.attendre<number>('une note de plus', `${ALLUMES} > ${avant} && ${ALLUMES}`);
}
const enregistrer = (c: CoqueDEssai): Promise<unknown> => c.page(`window.touche(window, 's', { metaKey: true })`);
const morceaux = (c: CoqueDEssai): string[] => readdirSync(c.fichiers).filter((f) => f.endsWith('.atelier'));
const texteDe = (c: CoqueDEssai, fichier: string): string => readFileSync(join(c.fichiers, fichier), 'utf8');
/** La coque ouverte sur le dernier morceau de son dossier, la page outillée. */
async function ouverte(c: CoqueDEssai, nom: string): Promise<void> {
  await c.page(OUTILS);
  await c.attendre('le moteur prêt', `${RACINE} === 'pret'`);
  await c.attendre(`« ${nom} » ouvert`, `window.bouton(${s(CADRE.barre.projet(nom))}) !== undefined`);
}

describe('les morceaux dans une coque (S411)', () => {
  it('créer, enregistrer, fermer, rouvrir et renommer un morceau', async () => {
    // Un dossier vide : l'app s'ouvre sur le départ.
    const c = await ouvrirCoque('creer');
    await c.page(OUTILS);
    await c.attendre('le départ', `document.querySelector('[data-depart="tekno"]') !== null`);
    expect(morceaux(c)).toEqual([]);
    // Créer : un style, qui joue aussitôt.
    await c.page(`document.querySelector('[data-depart="tekno"]').click()`);
    await c.attendre('le morceau qui joue', 'window.ici?.lecture === 1');
    // Enregistrer : dans le dossier de l'app, sous son nom, sans feuille du système.
    await enregistrer(c);
    const [fichier] = await (async () => {
      for (let i = 0; i < 400 && morceaux(c).length === 0; i++) await new Promise((ok) => setTimeout(ok, 25));
      return morceaux(c);
    })();
    if (fichier === undefined) throw new Error('rien ne s’est écrit dans le dossier');
    const nom = fichier.slice(0, -'.atelier'.length);
    await c.attendre('l’annonce', `document.body.innerText.includes(${s(CADRE.annonces.enregistre(nom))})`);
    const ecrit = texteDe(c, fichier);
    expect(lireProjet(ecrit).places.length).toBeGreaterThan(0);
    await c.photo('enregistre');
    // Fermer, rouvrir : l'app relancée s'ouvre sur lui.
    await c.fermer();
    const c2 = await ouvrirCoque('rouvrir', { reprendre: c });
    await ouverte(c2, nom);
    expect(await c2.page(`window.atelier.fichiers.recents()`)).toMatchObject([{ chemin: fichier, nom, present: true }]);
    // Rouvert et enregistré sans y toucher : les mêmes octets.
    await enregistrer(c2);
    await c2.attendre('l’annonce', `document.body.innerText.includes(${s(CADRE.annonces.enregistre(nom))})`);
    expect(texteDe(c2, fichier)).toBe(ecrit);
    // Renommer : le fichier change de nom dans le dossier, et c'est sous ce nom que l'app le rouvre.
    expect(await c2.page(`window.atelier.morceaux.renommer(${s(fichier)}, 'First take')`)).toEqual({
      ok: true,
      chemin: 'First take.atelier',
      nom: 'First take',
    });
    expect(morceaux(c2)).toEqual(['First take.atelier']);
    expect(texteDe(c2, 'First take.atelier')).toBe(ecrit);
    // Une copie, puis on la jette.
    expect(await c2.page(`window.atelier.morceaux.dupliquer('First take.atelier')`)).toMatchObject({
      chemin: 'First take 2.atelier',
    });
    expect(morceaux(c2).sort()).toEqual(['First take 2.atelier', 'First take.atelier']);
    expect(await c2.page(`window.atelier.morceaux.retirer('First take 2.atelier')`)).toEqual({ ok: true });
    await c2.fermer();
    const c3 = await ouvrirCoque('renomme', { reprendre: c2 });
    await ouverte(c3, 'First take');
    expect(morceaux(c3)).toEqual(['First take.atelier']);
    expect(c3.journal()).not.toMatch(/message refusé|Uncaught|TypeError|ReferenceError|Refused to/);
  });

  it('un morceau fait par l’app Mac s’ouvre et se réécrit aux mêmes octets', async () => {
    // Écrit par l'app du Mac elle-même, par sa boîte d'enregistrement.
    const mac = await partir('pont-coque-mac', { projet: laDemoReprise() });
    const duMac = await mac.enregistrer('Du Mac');
    await mac.fermer();
    const octets = readFileSync(duMac.chemin);

    const c = await ouvrirCoque('du-mac', { fichiers: { 'Du Mac.atelier': octets } });
    await ouverte(c, 'Du Mac');
    const avant = statSync(join(c.fichiers, 'Du Mac.atelier')).mtimeMs;
    await enregistrer(c);
    await c.attendre('l’annonce', `document.body.innerText.includes(${s(CADRE.annonces.enregistre('Du Mac'))})`);
    expect(statSync(join(c.fichiers, 'Du Mac.atelier')).mtimeMs).toBeGreaterThan(avant);
    expect(readFileSync(join(c.fichiers, 'Du Mac.atelier')).equals(octets)).toBe(true);
    // Choisi dans le sélecteur du système : c'est celui du dossier qui s'ouvre, sans copie.
    c.systeme.choisir({ nom: 'Du Mac.atelier', contenu: octets });
    expect(await c.page(`window.atelier.fichiers.ouvrir()`)).toMatchObject({ ok: true, chemin: 'Du Mac.atelier' });
    expect(morceaux(c)).toEqual(['Du Mac.atelier']);
    // Donné par une autre app, sous un autre nom : il entre dans le dossier et s'ouvre à la place du premier.
    await c.systeme.donner('Reçu.atelier', octets);
    await c.attendre('« Reçu » ouvert', `window.bouton(${s(CADRE.barre.projet('Reçu'))}) !== undefined`);
    expect(readFileSync(join(c.fichiers, 'Reçu.atelier')).equals(octets)).toBe(true);
  });

  it('une app tuée en plein geste retrouve son morceau à trente secondes près', async () => {
    const c = await surLaDemo('tuee');
    const depart = texteDe(c, 'Demo.atelier');
    // Derrière : ce qui a changé s'écrit aussitôt, sans attendre l'heure.
    const une = await poserUneNote(c);
    await c.vie('derriere');
    await c.attendre('rien', 'true');
    for (let i = 0; i < 200 && texteDe(c, 'Demo.atelier') === depart; i++)
      await new Promise((ok) => setTimeout(ok, 25));
    const derriere = texteDe(c, 'Demo.atelier');
    expect(derriere).not.toBe(depart);
    await c.vie('devant');

    // Devant : au plus tard trente secondes après le geste.
    const deux = await poserUneNote(c);
    const geste = Date.now();
    for (let i = 0; i < 1400 && texteDe(c, 'Demo.atelier') === derriere; i++)
      await new Promise((ok) => setTimeout(ok, 25));
    const attendu = Date.now() - geste;
    expect(texteDe(c, 'Demo.atelier')).not.toBe(derriere);
    expect(attendu).toBeLessThan(31_000);
    console.log(`enregistré tout seul ${(attendu / 1000).toFixed(1)} s après le geste`);

    // Un geste de plus, et l'app est tuée : la page et le moteur, d'un coup.
    await poserUneNote(c);
    await c.tuer();
    const c2 = await ouvrirCoque('retrouvee', { reprendre: c });
    await ouverte(c2, 'Demo');
    // Le morceau est là, avec ce qui avait trente secondes ; seul le dernier geste manque.
    expect(deux).toBeGreaterThan(une);
    await c2.attendre('la grille', `${ALLUMES} > 0`);
    expect(await c2.page<number>(ALLUMES)).toBe(deux);
    // Il joue : le moteur neuf a reçu le morceau retrouvé.
    await lire(c2);
    await ilJoue(c2);
  });

  it('un projet de la DS s’importe sans carte ; un export arrive dans le dossier, et se partage', async () => {
    const c = await surLaDemo('import-export');
    // Le moteur relit le .sds hors du tuyau (ici le programme du Mac, dans une app atelier_importer).
    const sds = readFileSync(join(import.meta.dirname, '../../../contrats/vecteurs/import/demo.sds'));
    c.systeme.choisir({ nom: 'demo.sds', contenu: sds });
    const importe = await c.page<{ ok: boolean; nom: string; pistes: number; octets: number }>(`(async () => {
      const d = await window.atelier.ds.choisirDossier();
      if (!d.ok) return d;
      const r = await window.atelier.ds.importer(d.dossier.fichiers[0].chemin);
      return r.ok ? { ok: true, nom: d.dossier.fichiers[0].nom, pistes: r.projet.pistes?.length ?? -1, octets: r.sds.length } : r;
    })()`);
    expect(importe).toMatchObject({ ok: true, nom: 'demo', octets: sds.length });

    // L'export : le moteur écrit dans le dossier de l'app, sous un nom que la page lui donne sans connaître de chemin.
    await c.page(
      `window.exports = []; window.atelier.moteur.recevoir((lot) => window.exports.push(...lot.filter((m) => m.type === 'export_fini')))`,
    );
    expect(
      await c.page(
        `window.atelier.fichiers.exporter({ nom: 'Demo', quoi: 0, format: 0, frequence: 48000, mesures: 1 })`,
      ),
    ).toEqual({ ok: true, chemin: 'Demo.wav' });
    const [fini] = await c.attendre<{ ok: number; chemin: string; texte: string }[]>(
      'la fin de l’export',
      'window.exports.length > 0 && window.exports',
    );
    expect(fini, fini?.texte).toMatchObject({ ok: 1, chemin: 'Demo.wav' });
    const wav = readFileSync(join(c.fichiers, 'Demo.wav'));
    expect(wav.subarray(0, 4).toString('latin1')).toBe('RIFF');
    expect(wav.length).toBeGreaterThan(100_000);
    expect(c.systeme.partages()).toEqual(['Demo.wav']);
    // Les pistes, chacune sous le nom que l'app lui donne.
    const noms = [
      { tranche: ACCORDS, nom: '1 Chords' },
      { tranche: BASSE, nom: '2 Bass' },
    ];
    await c.page('window.exports.length = 0');
    expect(
      await c.page(
        `window.atelier.fichiers.exporter({ nom: 'Demo', quoi: 1, format: 2, frequence: 44100, mesures: 1, noms: ${s(noms)} })`,
      ),
    ).toEqual({ ok: true, chemin: 'Demo' });
    await c.attendre('la fin des pistes', 'window.exports.length > 0');
    expect(existsSync(join(c.fichiers, 'Demo', '1 Chords.wav'))).toBe(true);
    expect(existsSync(join(c.fichiers, 'Demo', '2 Bass.wav'))).toBe(true);
    expect(readdirSync(join(c.fichiers, 'Demo'), { withFileTypes: true }).filter((e) => e.isDirectory())).toEqual([]);
    expect(c.systeme.partages()).toEqual(['Demo.wav', 'Demo']);
  });

  it('l’établi prend le fichier que le système lui donne : un morceau s’ouvre, un projet de la DS s’importe', async () => {
    // La page de l'iPhone, pas la fenêtre du Mac : c'est elle qui doit suivre « Ouvrir avec ».
    const e = await ouvrirEtabli('etabli-recus');
    const titre = `window.etabliOuvert.atelier.titre`;
    expect(await e.page(titre)).toBe('Demo');
    const recu = ecrireProjet(
      projetFait(laDemoReprise(), [{ op: 'regler', adresse: auMorceau('morceau.tempo'), valeur: 97 }]),
    );
    await e.systeme.donner('Reçu.atelier', recu);
    await e.attendre('« Reçu » ouvert', `${titre} === 'Reçu'`);
    expect(readFileSync(join(e.fichiers, 'Reçu.atelier'), 'utf8')).toBe(recu);
    // Le moteur a reçu ce morceau-là.
    await e.attendre('le tempo du morceau reçu', `window.ici?.tempo === 97`);
    // Un projet de la DS : relu par le moteur, ouvert comme un morceau neuf, sans feuille d'import.
    const sds = readFileSync(join(import.meta.dirname, '../../../contrats/vecteurs/import/demo.sds'));
    await e.systeme.donner('demo.sds', sds);
    await e.attendre(
      'le projet de la DS ouvert',
      `window.etabliOuvert.atelier.fichier === null && ${titre} !== 'Reçu'`,
    );
    expect(await e.page<number>(`window.etabliOuvert.atelier.places.length`)).toBe(5);
    // Autre chose n'ouvre rien, et la page le dit.
    await e.systeme.donner('photo.png', 'x');
    await e.attendre('le refus annoncé', `window.etabliOuvert.atelier.annonce?.texte === ${s(RECUS.autre)}`);
    expect(e.journal()).not.toMatch(/Uncaught|TypeError|ReferenceError|Refused to/);
  });

  it('un morceau de plusieurs méga-octets passe le fil : mesuré', async () => {
    // Cinq fûts qui portent chacun douze secondes en stéréo, que rien n'a serrées : un morceau plein, à un mégaoctet près (S731).
    const au = tirage(12345);
    const bruit = Buffer.alloc(12 * 48_000 * 2 * 2);
    for (let i = 0; i < bruit.length; i++) bruit[i] = Math.floor(au() * 256);
    const demo: Projet = laDemoReprise();
    const operations: Operation[] = (demo.pistes[BATTERIE]?.futs ?? []).slice(0, 5).map((f, i) => ({
      op: 'poser_fut',
      tranche: BATTERIE,
      fut: i,
      reglages: { ...f.reglages, 'fut_echantillon.actif': 1 },
      son: null,
      echantillon: { nom: `noise ${i}`, frequence: 48_000, canaux: 2, octets: bruit.toString('base64') },
    }));
    const texte = ecrireProjet(projetFait(demo, operations));
    const c = await ouvrirCoque('lourd', { fichiers: { 'Lourd.atelier': texte } });
    await ouverte(c, 'Lourd');
    await c.attendre('sa place au début', `window.recus.some((m) => m.type === 'position')`);
    // Le projet entier est parti au moteur en un lot, une écriture.
    const lot = Math.max(...c.debit().arrivees.map((a) => a.octets));
    // Lu, puis écrit : le temps que prend le dossier, fil compris, vu de la page.
    const mesure = await c.page<{ lire: number; ecrire: number; octets: number; etalons: number[] }>(`(async () => {
      const etalons = Array.from({ length: 9 }, ${ETALON});
      let t = performance.now();
      const lu = await window.atelier.fichiers.regarder('Lourd.atelier');
      const lire = performance.now() - t;
      t = performance.now();
      const ecrit = await window.atelier.fichiers.enregistrer('Lourd.atelier', lu.texte);
      return { lire, ecrire: performance.now() - t, octets: ecrit.ok ? lu.texte.length : -1, etalons };
    })()`);
    expect(mesure.octets).toBe(texte.length);
    expect(texteDe(c, 'Lourd.atelier')).toBe(texte);
    expect(lot).toBeGreaterThan(9_000_000);
    // Deux secondes sur le Mac ; une machine plus lente en a d'autant plus.
    expect(mesure.ecrire).toBeLessThan(2000 * lenteur(mesure.etalons));
    await lire(c);
    await c.attendre('la lecture qui avance', 'window.ici.pas_morceau > 4');
    const lignes = [
      '',
      `Un morceau de ${(texte.length / 1e6).toFixed(1)} Mo (cinq samples de douze secondes, non serrés), sur le Mac, coque d'essai :`,
      `  redonné au moteur en un lot de ${(lot / 1e6).toFixed(1)} Mo, soit ${((lot * 4) / 3 / 1e6).toFixed(1)} Mo de texte en un message`,
      `  lu du dossier en ${mesure.lire.toFixed(0)} ms, récrit en ${mesure.ecrire.toFixed(0)} ms (le fil et le base64 compris)`,
      '',
    ];
    writeFileSync(join(BUILD, 'pont-coque-lourd.txt'), lignes.join('\n'));
    console.log(lignes.join('\n'));
  });
});
