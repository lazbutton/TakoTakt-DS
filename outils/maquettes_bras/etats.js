// Les états des planches : où l'on est, ce qui joue.
import * as Mo from './morceau.js';
import { A, demarrer } from './app.js';
const joue = (S, t = 37.3) => { S.joue = true; S.t = t; S.mesure0 = 0; S.horloge = t; S.niveaux = [0.3, 0.2, 0.16, 0.08, 0.12, 0.1, 0.03, 0]; };
const onde = Array.from({ length: 64 }, (_, k) => Math.min(1, 0.25 + 0.75 * Math.exp(-(k % 8) / 2.6) * (k % 16 < 8 ? 1 : 0.75) + 0.1 * Math.sin(k * 2.3)));
export const ETATS = {
  bras: (S) => { joue(S); S.i = 2; }, 'bras-arret': (S) => { S.i = 5; Mo.M.pistes[3].coupe = true; },
  type: (S) => { joue(S); S.i = 4; S.feuille = 'bras'; }, neuf: (S) => { S.i = 7; S.feuille = 'neuf'; },
  accords: (S) => { joue(S, 37.3); S.page.compo = 1; S.i = 2; S.pas = 6; }, basse: (S) => { joue(S, 41.2); S.page.compo = 1; S.i = 1; S.k[1] = Mo.M.joue[1] = 0; S.pas = 4; S.doigts = { n0: { i: 1 } }; },
  verrou: (S) => { S.page.compo = 1; S.i = 1; S.k[1] = Mo.M.joue[1] = 0; S.pas = 8; S.tient = 8; Mo.M.pistes[1].clips[0].pas[8].verr = { 9: 104, 10: 90 }; Mo.M.pistes[1].clips[0].pas[3].verr = { 9: 60 }; S.croix = 9; },
  arpege: (S) => { joue(S, 38.2); S.page.compo = 1; S.i = 4; S.croix = 'piste.ordre'; }, melodie: (S) => { joue(S, 37.6); S.page.compo = 1; S.i = 5; S.pas = 4; }, idee: (S) => { S.page.compo = 1; S.i = 5; S.pas = 4; S.graine = 5; A.idee(S); },
  kit: (S) => { joue(S, 44.2); S.page.compo = 1; S.i = 0; S.fut = 2; S.pas = 6; }, boucle: (S) => { S.i = 7; Mo.ajouter('LOOP', 7); Mo.M.pistes[7].sons.LOOP = { nom: 'DROP LOOP', forme: onde }; joue(S, 41.2); S.page.compo = 1; S.pas = 4; },
  filtre: (S) => { joue(S); S.page.compo = 2; S.i = 1; S.groupe = 'FILTER'; S.croix = 9; }, env: (S) => { S.page.compo = 2; S.i = 3; S.groupe = 'ENV'; S.croix = 20; }, fx: (S) => { joue(S, 34); S.page.compo = 2; S.i = 5; S.groupe = 'FX'; S.croix = 'fx.1'; }, effets: (S) => { S.page.compo = 2; S.i = 2; S.groupe = 'FX'; S.feuille = 'effets'; }, sons: (S) => { S.page.compo = 2; S.i = 4; S.feuille = 'sons'; }, 'son-kit': (S) => { joue(S); S.page.compo = 2; S.i = 0; S.groupe = 'KIT'; },
  suite: (S) => { S.page.compo = 3; S.accord = 1; S.degre = true; S.i = 2; }, 'suite-joue': (S) => { joue(S, 37.3); S.page.compo = 3; S.accord = 2; S.i = 2; },
  scenes: (S) => { joue(S, 75.3); S.mode = 'live'; S.scene = 1; S.attente = 3; S.attenteClips = {}; Mo.M.joue = [0, 2, 0, 0, -1, -1, 0, -1]; }, touch: (S) => { joue(S, 75.3); S.mode = 'live'; S.page.live = 1; S.scene = 3; S.xy = [0.27, 0.7]; }, echo: (S) => { joue(S, 75.3); S.mode = 'live'; S.page.live = 1; S.geste = 'ECHO'; S.xy = [0.66, 0.6]; S.tenus = { WASH: true }; }, mix: (S) => { joue(S, 75.3); S.mode = 'live'; S.page.live = 2; S.scene = 3; S.i = 1; Mo.M.pistes[4].coupe = true; }, vue: (S) => { joue(S, 75.3); S.mode = 'live'; S.page.live = 3; S.scene = 3; S.visuel = 2; }, scene: (S) => { joue(S, 75.3); S.mode = 'live'; S.scene = 3; S.visuel = 0; },
  morceau: (S) => { joue(S); S.feuille = 'morceau'; S.croix = 'm.tempo'; },
};
export const poser = (S, nom) => { demarrer(S); ETATS[nom](S); };
