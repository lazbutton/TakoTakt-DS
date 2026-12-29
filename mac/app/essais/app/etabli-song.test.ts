// SONG sur l'établi (S442), devant le vrai moteur, à 844 × 390 : un morceau neuf joue dès qu'on l'ouvre ; le tempo changé
// s'entend et se lit en haut ; renommer un morceau renomme son fichier ; un disque s'ouvre, se double, se retire après une
// question ; l'export se partage. Les photos : mac/build/etabli-photos/, à côté des planches Song, SongNew et SongIphone.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, expect, it } from 'vitest';

import { ETABLI } from '../../src/interface/textes/etabli';
import { ETABLI_SONG as T } from '../../src/interface/textes/etabli-song';
import { appliquer, auMorceau, ecrireProjet, lireProjet, valeurDe } from '../../src/modele';
import { morceauDesFuts } from '../unitaires/futs-morceau';
import { ouvrirEtabli, TAILLES, toutFermerLesCoques, type EtabliOuvert } from './etabli';
import { BATTERIE, laDemoReprise, s } from './parcours';

afterEach(toutFermerLesCoques);

const PHOTOS = join(import.meta.dirname, '..', '..', '..', 'build', 'etabli-photos');
mkdirSync(PHOTOS, { recursive: true });
const ETAT = 'window.etabliOuvert';
const TEMPO = auMorceau('morceau.tempo');

const ouvrir = async (nom: string, taille: readonly [number, number] = TAILLES.iphone): Promise<EtabliOuvert> => {
  const e = await ouvrirEtabli(nom, taille, {
    fichiers: {
      'Night bus.atelier': ecrireProjet(morceauDesFuts()),
      'Slow tide.atelier': ecrireProjet(laDemoReprise()),
    },
  });
  await e.section('song');
  return e;
};
const photographier = async (e: EtabliOuvert, nom: string): Promise<void> =>
  copyFileSync(await e.photo(nom), join(PHOTOS, `${nom}.png`));
const dossier = (e: EtabliOuvert): string[] =>
  readdirSync(e.fichiers)
    .filter((n) => !n.startsWith('.'))
    .sort();
const fichier = (e: EtabliOuvert): Promise<string | null> => e.page(`${ETAT}.atelier.fichier?.chemin ?? null`);
const titre = (e: EtabliOuvert): Promise<string> => e.page(`${ETAT}.atelier.titre`);
const enHaut = (e: EtabliOuvert): Promise<number> =>
  e.page(`Number(document.querySelector('[data-tempo]').dataset.tempo)`);
const annoncee = (e: EtabliOuvert, dessin: string): Promise<unknown> =>
  e.attendre(`« ${dessin} »`, `${ETAT}.briques.passage?.ecran === ${s(dessin)}`, 15_000);

it('un neuf joue, le tempo s’entend et se lit, le nom renomme le fichier', async () => {
  const e = await ouvrir('song');
  expect(await e.ecrans()).toEqual(['disques', 'metronome']);
  await e.attendre('le dossier lu', `document.querySelectorAll('canvas[data-ecran=disques]').length === 1`);
  await photographier(e, 'iphone-song');
  expect(await e.debordements()).toEqual([]);
  expect(await e.cibles()).toEqual([]);

  // NEW › TEKNO : il joue aussitôt, à son tempo.
  await e.nom(T.dire.neuf);
  await photographier(e, 'iphone-song-new');
  expect(await e.debordements()).toEqual([]);
  expect(await e.cibles()).toEqual([]);
  await e.nom(T.dire.depart('Tekno', 170));
  await e.attendre('la lecture', 'window.ici?.lecture === 1');
  await annoncee(e, 'annonce-oeuf');
  await e.page('window.oublier()');
  expect(
    await e.attendre<number>('cinquante relevés', `window.releves.length >= 50 && window.haut(${BATTERIE}, 50)`),
  ).toBeGreaterThan(-40);
  expect(await enHaut(e)).toBe(170);
  expect(await e.page(`${ETAT}.etabli.section`)).toBe('song');

  // TEMPO, un par cran : le moteur bat au nouveau tempo, la ligne du haut l'écrit, une annulation le rend.
  await e.glisser('metronome', 0, -40);
  const tempo = await e.valeur(TEMPO);
  expect(tempo).toBeLessThan(135);
  expect(await enHaut(e)).toBe(tempo);
  await e.attendre('le moteur au nouveau tempo', `Math.abs(window.ici.tempo - ${tempo}) < 0.01`);
  await e.annuler();
  expect(await e.valeur(TEMPO)).toBe(170);
  // TAP : deux coups font un tempo, une seule annulation.
  for (let i = 0; i < 3; i++) await e.nom(T.dire.taper);
  expect(await e.valeur(TEMPO)).not.toBe(170);
  await e.annuler();
  expect(await e.valeur(TEMPO)).toBe(170);
  await e.nom(ETABLI.dire.arreter);

  // Enregistré, il a son fichier ; une lettre tournée le renomme.
  await e.page(`${ETAT}.atelier.enregistrer()`);
  expect(await fichier(e)).toBe('Untitled.atelier');
  await e.nom(T.nom);
  expect(await e.ecrans()).toEqual(['plume', 'coucou']);
  // La première lettre du nom, sous le doigt : U, cinq crans en arrière, P.
  const p = await e.brique('plume');
  const [px, py] = [p.x + (p.l * 9) / 128, p.y + (p.h * 45) / 64];
  await e.commande('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: px, y: py }] });
  for (let i = 1; i <= 12; i++)
    await e.commande('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: px, y: py + i * 10 }] });
  await e.commande('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await e.attendre('le fichier renommé', `${ETAT}.atelier.fichier.chemin === 'Pntitled.atelier'`);
  expect(await titre(e)).toBe('Pntitled');
  expect(dossier(e)).toEqual(['Demo.atelier', 'Night bus.atelier', 'Pntitled.atelier', 'Slow tide.atelier']);
  await photographier(e, 'iphone-song-name');
  // SCENE : le nom de la scène, lui, est au morceau, et s'annule.
  const enBas = (molette: number): Promise<void> => e.doigt(p.x + (p.l * (molette + 0.5)) / 4, p.y + (p.h * 61) / 64);
  await enBas(3);
  await enBas(2);
  expect(await e.page(`${ETAT}.atelier.aAnnuler?.op`)).toBe('nommer');
  await e.annuler();
  // SCREEN, à la place de CLOCK.
  await e.nom(T.ecran);
  expect(await e.ecrans()).toEqual(['plume', 'reverbere']);
  await e.glisser('reverbere', 0, -40);
  expect(await e.page(`getComputedStyle(document.querySelector('.etabli-page')).filter`)).toMatch(/^brightness\(0\./);
  await photographier(e, 'iphone-song-screen');
  await e.toucher('reverbere', 0, 2);
  expect(await e.page(`getComputedStyle(document.querySelector('.etabli-page')).filter`)).toBe('none');
});

it('un disque s’ouvre, se double, se retire après une question ; l’export se partage', async () => {
  const e = await ouvrir('song-dossier');
  // Le disque d'après, amené devant : OPEN paraît, et l'ouvre.
  await e.glisser('disques', 0, 1, 22);
  await e.nom(T.dire.ouvrir);
  await e.attendre('un autre morceau', `${ETAT}.atelier.fichier.chemin !== 'Demo.atelier'`);
  const ouvert = (await fichier(e)) ?? '';
  expect(['Night bus.atelier', 'Slow tide.atelier']).toContain(ouvert);
  const nom = ouvert.replace('.atelier', '');
  await e.section('song');

  await e.nom(T.dire.neuf);
  await e.nom(T.dire.doubler(nom.toUpperCase()));
  await e.attendre('la feuille refermée', `${ETAT}.etabli.choix === null`);
  expect(dossier(e)).toContain(`${nom} 2.atelier`);
  // La copie est devant ; REMOVE demande, KEEP la garde, puis oui.
  await e.nom(T.dire.neuf);
  await e.nom(T.dire.retirer(`${nom} 2`.toUpperCase()));
  await photographier(e, 'iphone-song-remove');
  await e.nom(T.dire.retirerNon);
  expect(dossier(e)).toContain(`${nom} 2.atelier`);
  await e.nom(T.dire.retirer(`${nom} 2`.toUpperCase()));
  await e.nom(T.dire.retirerOui(`${nom} 2`.toUpperCase()));
  await e.attendre('le disque parti', `window.bouton(${s(T.dire.retirer(nom.toUpperCase()))}) !== undefined`);
  expect(dossier(e)).toEqual(['Demo.atelier', 'Night bus.atelier', 'Slow tide.atelier']);
  expect(await fichier(e)).toBe(ouvert);
  // Le morceau ouvert aussi : un autre s'ouvre à sa place, et rien ne le récrit.
  await e.nom(T.dire.retirer(nom.toUpperCase()));
  await e.nom(T.dire.retirerOui(nom.toUpperCase()));
  await e.attendre('un autre ouvert', `${ETAT}.atelier.fichier?.chemin !== ${s(ouvert)}`);
  await e.attendre('retiré', `window.atelier.morceaux.lister().then((l) => !l.some((r) => r.chemin === ${s(ouvert)}))`);
  await e.vie('derriere');
  expect(dossier(e)).not.toContain(ouvert);

  // EXPORT : la bouteille, puis c'est fait, et la feuille de partage s'ouvre sur le WAV.
  await e.nom(T.dire.exporter);
  await annoncee(e, 'bouteille');
  await annoncee(e, 'annonce-bravo');
  expect(e.systeme.partages().at(-1)).toMatch(/\.wav$/);
  expect(dossier(e).some((n) => n.endsWith('.wav'))).toBe(true);
});

it('le dossier partagé avec le Mac : choisi une fois, son morceau s’ouvre, se change et revient', async () => {
  const e = await ouvrir('song-commun');
  const la = (): string[] => readdirSync(e.commun.dossier).sort();
  const duMac = (nom: string, tempo: number): void => {
    const p = appliquer(laDemoReprise(), { op: 'regler', adresse: TEMPO, valeur: tempo }).projet;
    writeFileSync(join(e.commun.dossier, `${nom}.atelier`), ecrireProjet(p));
  };
  const tempoDe = (nom: string): number =>
    valeurDe(lireProjet(readFileSync(join(e.commun.dossier, `${nom}.atelier`), 'utf8')), TEMPO);
  duMac('Low tide', 101);
  // Tant qu'on n'a rien choisi, rien n'en paraît.
  expect(await e.page(`window.atelier.morceaux.lister().then((l) => l.length)`)).toBe(3);
  await e.nom(T.dire.neuf);
  await photographier(e, 'iphone-song-partager');
  await e.nom(T.dire.partager);
  await e.attendre('la feuille refermée', `${ETAT}.etabli.choix === null`);
  await e.page(`${ETAT}.atelier.rouvrir('commun/Low tide.atelier')`);
  expect([await titre(e), await e.valeur(TEMPO)]).toEqual(['Low tide', 101]);
  await e.section('song');
  await photographier(e, 'iphone-song-commun');

  // Changé ici, il est changé pour le Mac ; changé par le Mac, il se relit seul, et la musique ne s'arrête pas.
  await e.glisser('metronome', 0, 9);
  const ici = await e.valeur(TEMPO);
  await e.vie('derriere');
  await e.attendre('enregistré', `!${ETAT}.atelier.modifie`);
  expect([la(), tempoDe('Low tide')]).toEqual([['Low tide.atelier'], ici]);
  await e.vie('devant');
  await e.nom(ETABLI.dire.lire);
  await e.attendre('la lecture', 'window.ici?.lecture === 1');
  duMac('Low tide', 140);
  await e.attendre('relu', `${ETAT}.atelier.valeur(${s(TEMPO)}) === 140`);
  await e.attendre('le moteur au tempo du Mac', 'Math.abs(window.ici.tempo - 140) < 0.01');
  expect([await e.page('window.ici.lecture'), await e.page(`${ETAT}.etabli.section`)]).toEqual([1, 'song']);
  await e.nom(ETABLI.dire.arreter);

  // Changé des deux côtés sans se voir : les deux restent.
  e.commun.fermer();
  await e.glisser('metronome', 0, -11);
  const encore = await e.valeur(TEMPO);
  duMac('Low tide', 90);
  await e.page(`${ETAT}.atelier.enregistrer()`);
  expect([la(), tempoDe('Low tide'), tempoDe('Low tide (iPhone)')]).toEqual([['Low tide (iPhone).atelier', 'Low tide.atelier'], 90, encore]); // prettier-ignore
  expect(await titre(e)).toBe('Low tide (iPhone)');
  await annoncee(e, 'annonce-copie');
  await e.page('new Promise((ok) => setTimeout(ok, 1000))');
  await photographier(e, 'iphone-song-deux');

  // Laissé après une question : ses morceaux y restent, et ceux de l'app n'ont pas bougé.
  await e.nom(T.dire.neuf);
  await e.nom(T.dire.partage('TakoTakt'));
  await photographier(e, 'iphone-song-laisser');
  expect(await e.debordements()).toEqual([]);
  expect(await e.cibles()).toEqual([]);
  // KEEP, puis en changer : le sélecteur rend le même dossier, rien n'a bougé.
  await e.nom(T.dire.partageOui);
  await e.nom(T.dire.partage('TakoTakt'));
  await e.nom(T.dire.partageAutre);
  await e.attendre('la feuille refermée', `${ETAT}.etabli.choix === null`);
  expect(await titre(e)).toBe('Low tide (iPhone)');

  // Un morceau du même nom de chaque côté : on voit lequel est lequel. Et retirer celui du dossier dit que le Mac le perd.
  duMac('Night bus', 100);
  await e.attendre('arrivé', `window.atelier.morceaux.lister().then((l) => l.length === 6)`);
  await e.section('compose');
  await e.section('song');
  await e.glisser('disques', 0, 1, 22);
  // La pieuvre partie, on voit les disques.
  await e.page('new Promise((ok) => setTimeout(ok, 2500))');
  await photographier(e, 'iphone-song-homonymes');
  await e.nom(T.dire.neuf);
  await e.nom(T.dire.retirer('SHARED/NIGHT BUS'));
  await photographier(e, 'iphone-song-retirer-partout');
  expect(await e.debordements()).toEqual([]);
  await e.nom(T.dire.retirerOui('SHARED/NIGHT BUS'));
  await e.attendre('retiré', `window.atelier.morceaux.lister().then((l) => l.length === 5)`);
  expect([la(), dossier(e)]).toEqual([['Low tide (iPhone).atelier', 'Low tide.atelier'], ['Demo.atelier', 'Night bus.atelier', 'Slow tide.atelier']]); // prettier-ignore
  await e.page(`${ETAT}.etabli.fermer()`);

  // Le dossier s'en va (déplacé, effacé) : cela se dit, et le morceau ouvert continue dans l'app ; revenu, il sert encore.
  renameSync(e.commun.dossier, `${e.commun.dossier} ailleurs`);
  await e.glisser('metronome', 0, 6);
  const seul = await e.valeur(TEMPO);
  expect(await e.page(`${ETAT}.atelier.enregistrer()`)).toBe(true);
  expect([await titre(e), dossier(e).includes('Low tide (iPhone).atelier'), await e.valeur(TEMPO)]).toEqual(['Low tide (iPhone)', true, seul]); // prettier-ignore
  await annoncee(e, 'annonce-oups');
  await photographier(e, 'iphone-song-replie');
  await e.nom(T.dire.neuf);
  await e.attendre('perdu', `window.bouton(${s(T.dire.partagePerdu('TakoTakt'))}) !== undefined`);
  await photographier(e, 'iphone-song-perdu');
  expect(await e.debordements()).toEqual([]);
  await e.page(`${ETAT}.etabli.fermer()`);
  renameSync(`${e.commun.dossier} ailleurs`, e.commun.dossier);
  await e.nom(T.dire.neuf);
  await e.nom(T.dire.partage('TakoTakt'));
  await e.nom(T.dire.partageNon('TakoTakt'));
  await e.attendre('laissé', `window.bouton(${s(T.dire.partager)}) !== undefined`);
  expect([la().length, dossier(e).length]).toEqual([2, 4]);
});

it('SONG tient sur l’iPad et sur le Mac', async () => {
  for (const nom of ['ipad', 'mac'] as const) {
    const e = await ouvrir(`song-${nom}`, TAILLES[nom]);
    expect(await e.ecrans()).toEqual(['disques', 'metronome', 'plume', 'coucou']);
    expect(await e.debordements()).toEqual([]);
    if (nom === 'ipad') expect(await e.cibles()).toEqual([]);
    await photographier(e, `${nom}-song`);
    await e.nom(T.dire.neuf);
    expect(await e.debordements()).toEqual([]);
    await photographier(e, `${nom}-song-new`);
  }
});
