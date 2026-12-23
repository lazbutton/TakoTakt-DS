// La coque tenue (S44) : tout ce que la page tente pour sortir, ce qu'elle demande de travers, ce qu'un nom porte de
// HTML, le bac à sable de ses processus, et ce qu'une app empaquetée écoute du dehors. Aucun réseau : les témoins de
// ces essais écoutent sur la machine elle-même (127.0.0.1), et rien ne doit leur arriver.
import { execFileSync, spawnSync } from 'node:child_process';
import { createSocket } from 'node:dgram';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import electron from 'electron';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { CADRE } from '../../src/interface/textes/cadre';
import { FENETRE } from '../../src/interface/textes/fenetre';
import { ecrireFichierSon, ecrireProjet, ErreurProjet, lireProjet, sonDeLaPiste, type Projet } from '../../src/modele';
import { Hasard } from '../../src/modele/essais/hasard';
import { abimer, Corpus } from '../unitaires/abimer';
import { enGrille, ouvrirLaGrille, partout } from './grille';
import { lancerGardee } from './gardee';
import { APP } from './lancer';
import { FICHIER_DEMO, laDemo, partir, s, toutFermer } from './parcours';
import { famille, prisesReseau } from './processus';

afterEach(toutFermer);

function seLit(texte: string): boolean {
  try {
    lireProjet(texte);
    return true;
  } catch (e) {
    if (e instanceof ErreurProjet) return false;
    throw e;
  }
}

const PRINCIPAL = join(import.meta.dirname, '..', '..', 'src', 'principal');
const GARDE = join(import.meta.dirname, '..', 'paquet', 'formes', 'gardee', 'garde.mjs');

/** Deux témoins sur la machine : ce qui s'y connecte se note. */
async function temoins(): Promise<{ tcp: number; udp: number; vus: string[]; fermer: () => void }> {
  const vus: string[] = [];
  const tcp = createServer((c) => {
    vus.push('tcp');
    c.on('error', () => undefined);
    c.on('data', (d) => vus.push(d.toString('latin1').slice(0, 60)));
  });
  const udp = createSocket('udp4');
  udp.on('message', () => vus.push('udp'));
  await new Promise<void>((ok) => tcp.listen(0, '127.0.0.1', ok));
  await new Promise<void>((ok) => udp.bind(0, '127.0.0.1', ok));
  const fermer = (): void => {
    tcp.close();
    udp.close();
  };
  return { tcp: (tcp.address() as AddressInfo).port, udp: udp.address().port, vus, fermer };
}

/** Dans la page : pose un élément et attend ce qu'il donne. */
const POSER = `const poser = (balise, attributs) => new Promise((ok, non) => {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v);
  e.onload = ok; e.onerror = () => non(new Error('erreur'));
  document.body.append(e);
  setTimeout(() => non(new Error('rien')), 700);
});`;

describe('la page', () => {
  it('ne joint personne, par aucun des chemins d’un navigateur', async () => {
    const t = await temoins();
    try {
      const { app } = await partir('sorties');
      const ici = await app.page<string>('location.href');
      const http = `http://127.0.0.1:${t.tcp}/`;
      await app.page(`(async () => {
        ${POSER}
        const T = ${s(http)};
        const lien = (attributs) => { const a = document.createElement('a'); Object.assign(a, attributs); document.body.append(a); a.click(); };
        const tentatives = [
          () => fetch(T + 'fetch', { mode: 'no-cors' }),
          () => new Promise((ok) => { const x = new XMLHttpRequest(); x.open('POST', T + 'xhr'); x.onloadend = ok; x.send('x'); }),
          () => new WebSocket(T.replace('http', 'ws')),
          () => new EventSource(T + 'evenements'),
          () => navigator.sendBeacon(T + 'balise', 'x'),
          () => new WebTransport('https://127.0.0.1:${t.udp}/').ready,
          () => import(T + 'module'),
          () => new Worker(T + 'ouvrier'),
          () => navigator.serviceWorker.register(T + 'service'),
          () => new FontFace('x', 'url(' + T + 'police)').load(),
          ...['stylesheet', 'preconnect', 'dns-prefetch', 'prefetch', 'preload', 'modulepreload', 'icon', 'manifest', 'prerender']
            .map((rel) => () => poser('link', { rel, href: T + rel, as: 'script' })),
          ...[['img', 'src'], ['script', 'src'], ['iframe', 'src'], ['video', 'src'], ['audio', 'src'], ['embed', 'src'], ['object', 'data']]
            .map(([balise, ou]) => () => poser(balise, { [ou]: T + balise })),
          () => poser('div', { style: 'width: 9px; height: 9px; background: url(' + T + 'fond)' }),
          () => { const f = document.createElement('form'); f.action = T + 'formulaire'; f.method = 'post'; document.body.append(f); f.submit(); },
          () => lien({ href: T + 'lien', ping: T + 'ping' }),
          () => lien({ href: T + 'blanc', target: '_blank' }),
          () => lien({ href: T + 'telecharge', download: 'x' }),
          () => window.open(T + 'fenetre'),
          () => { const m = document.createElement('meta'); m.httpEquiv = 'refresh'; m.content = '0;url=' + T + 'meta'; document.head.append(m); },
          () => { location.href = T + 'adresse'; },
          // WebRTC ne passe ni par la CSP ni par webRequest : c'est couperLeReseau et sa politique qui le tiennent. Un
          // relais nommé par son adresse se joindrait sans nom de domaine, en TCP comme en UDP.
          async () => {
            const p = new RTCPeerConnection({ iceServers: [
              { urls: 'stun:127.0.0.1:${t.udp}' },
              { urls: 'turn:127.0.0.1:${t.udp}?transport=udp', username: 'a', credential: 'b' },
              { urls: 'turn:127.0.0.1:${t.tcp}?transport=tcp', username: 'a', credential: 'b' },
            ] });
            p.createDataChannel('x');
            await p.setLocalDescription(await p.createOffer());
            await new Promise((ok) => { p.onicegatheringstatechange = () => p.iceGatheringState === 'complete' && ok(); setTimeout(ok, 3000); });
          },
        ];
        await Promise.all(tentatives.map(async (f) => { try { await f(); } catch { /* refusé : c'est ce qu'on veut */ } }));
      })()`);
      expect(await app.page('location.href')).toBe(ici);
      expect(t.vus).toEqual([]);
      // WebRTC garde deux ports à lui, d'où rien ne part (les témoins le disent) ; mais ni connexion, ni mDNS (5353).
      expect(
        prisesReseau(famille(app.processus.pid ?? 0)).filter((l) => !/UDP \*:\d+$/.test(l) || l.endsWith(':5353')),
      ).toEqual([]);
    } finally {
      t.fermer();
    }
  });

  it('ne lance aucun code qui ne soit de l’app, et ne fait pas de HTML d’un texte', async () => {
    const { app } = await partir('code');
    const dehors = join(app.dossier, 'dehors.js');
    writeFileSync(dehors, 'window.evade = "un fichier du Mac"');
    const vu = await app.page<Record<string, unknown>>(`(async () => {
      ${POSER}
      const refus = async (f) => { try { await f(); return false; } catch { return true; } };
      const texte = (balise, contenu) => { const e = document.createElement(balise); e.append(contenu); document.body.append(e); };
      texte('script', 'window.evade = 3');
      const r = {
        fichierDuMac: await refus(() => poser('script', { src: ${s(pathToFileURL(dehors).href)} })),
        enDonnees: await refus(() => poser('script', { src: 'data:text/javascript,window.evade = 1' })),
        enBlob: await refus(() => poser('script', { src: URL.createObjectURL(new Blob(['window.evade = 2'], { type: 'text/javascript' })) })),
        evaluer: await refus(() => (0, eval)('window.evade = 4')),
        fonction: await refus(() => new Function('window.evade = 5')()),
        minuterie: await refus(() => setTimeout('window.evade = 6', 0)),
        innerHTML: await refus(() => { document.createElement('div').innerHTML = '<b>x</b>'; }),
        insertion: await refus(() => document.body.insertAdjacentHTML('beforeend', '<b>x</b>')),
        srcdoc: await refus(() => { document.createElement('iframe').srcdoc = '<b>x</b>'; }),
        analyseur: await refus(() => new DOMParser().parseFromString('<b>x</b>', 'text/html')),
        uneRegleDeMoins: await refus(() => trustedTypes.createPolicy('svelte-trusted-html', { createHTML: (x) => x })),
        uneAutreRegle: await refus(() => trustedTypes.createPolicy('a moi', { createHTML: (x) => x })),
      };
      await new Promise((ok) => setTimeout(ok, 100));
      return { ...r, evade: window.evade ?? null };
    })()`);
    expect(vu['evade']).toBeNull();
    expect(Object.entries(vu).filter(([quoi, r]) => quoi !== 'evade' && r !== true)).toEqual([]);
  });

  it('n’a aucune permission, et ne voit que son pont', async () => {
    const { app } = await partir('permissions');
    const accordees = await app.page<string[]>(`(async () => {
      const noms = ['geolocation', 'notifications', 'midi', 'camera', 'microphone', 'background-sync', 'accelerometer',
        'clipboard-read', 'clipboard-write', 'persistent-storage', 'idle-detection', 'screen-wake-lock', 'display-capture',
        'local-fonts', 'window-management', 'storage-access', 'local-network-access'];
      const vues = await Promise.all(noms.map(async (name) => {
        try { return [name, (await navigator.permissions.query({ name })).state]; } catch { return [name, 'inconnue']; }
      }));
      return vues.filter(([, etat]) => etat === 'granted' || etat === 'prompt').map(([n]) => n);
    })()`);
    expect(accordees).toEqual([]);
    const demandes = await app.page<string[]>(`Promise.all([
      () => navigator.requestMIDIAccess(),
      () => navigator.mediaDevices.getUserMedia({ audio: true }),
      () => navigator.mediaDevices.getDisplayMedia({ video: true }),
      () => new Promise((ok, non) => navigator.geolocation.getCurrentPosition(ok, non)),
      () => navigator.clipboard.readText(),
    ].map((f) => f().then(() => String(f), () => null))).then((l) => l.filter((x) => x !== null))`);
    expect(demandes).toEqual([]);
    expect(await app.page(`[typeof require, typeof process, typeof ipcRenderer]`)).toEqual(Array(3).fill('undefined'));
  });

  it('demande de travers sur chaque canal : refusée, et rien ne tombe', async () => {
    const p = await partir('de-travers');
    const { app, dossier } = p;
    const secret = join(dossier, 'secret.atelier');
    writeFileSync(secret, 'à moi');
    symlinkSync(secret, join(dossier, 'lien.atelier'));
    const chemins = [
      secret,
      join(dossier, 'lien.atelier'),
      '/etc/hosts',
      '../secret.atelier',
      '',
      'x'.repeat(100_000),
      3,
      null,
      [],
      {},
    ];
    const dits = await app.page<string[]>(`(async () => {
      const { fichiers, ds, moteur, document: doc } = window.atelier;
      const rendus = [];
      const noter = async (quoi, f) => {
        const r = await f().catch((e) => ({ leve: String(e) }));
        if (r?.ok !== false || r.raison !== 'refuse') rendus.push(quoi + ' : ' + JSON.stringify(r)?.slice(0, 200));
      };
      for (const c of ${s(chemins)}) {
        await noter('rouvrir ' + c, () => fichiers.rouvrir(c));
        await noter('regarder ' + c, () => fichiers.regarder(c));
        await noter('enregistrer ' + c, () => fichiers.enregistrer(c, 'x'));
        await noter('importer ' + c, () => ds.importer(c));
      }
      for (const t of [null, 3, {}, new Uint8Array(4)]) await noter('enregistrerSous ' + t, () => fichiers.enregistrerSous('x', t));
      for (const l of [null, 'x', {}, [null], [{ nom: 1, texte: '' }], [{ nom: 'x' }], Array(1001).fill({ nom: 'x', texte: '' })])
        await noter('enregistrerTous', () => fichiers.enregistrerTous(l));
      const export_ = { nom: 'x', quoi: 0, format: 0, frequence: 48000, mesures: 1 };
      for (const e of [null, 'x', {}, { ...export_, quoi: 2 }, { ...export_, format: -1 }, { ...export_, frequence: 1e9 }, { ...export_, mesures: 0.5 }])
        await noter('exporter ' + JSON.stringify(e), () => fichiers.exporter(e));
      for (const o of [null, 'x', [1, 2], new Uint8Array(2 << 20), new Uint16Array(8)]) await noter('apercu', () => ds.apercu(o));
      for (const e of [null, 'x', {}, { nom: 'x', chemin: '/etc/hosts', modifie: false }]) doc.dire(e);
      const lots = [null, 'x', {}, [null], [3], [{}], [{ type: '__proto__' }], [{ type: 'constructor' }], [{ type: 'bonjour' }],
        [{ type: 'exporter', chemin: '/tmp/x', quoi: 0, format: 0, frequence: 48000, mesures: 1 }], [{ type: 'ds_projet', sds: 'x' }],
        [{ type: 'reglage', tranche: 0, rang: 0, id: 1, valeur: Infinity }], [{ type: 'reglage', tranche: 256, rang: 0, id: 1, valeur: 0 }],
        [{ type: 'midi_sortie', id: 'x'.repeat(70000) }]];
      for (const l of lots) {
        const r = await moteur.envoyer(1, l).catch((e) => String(e));
        if (!Array.isArray(r) || r.length !== 1) rendus.push('envoyer ' + JSON.stringify(l).slice(0, 80) + ' : ' + JSON.stringify(r));
      }
      return rendus;
    })()`);
    expect(dits).toEqual([]);
    expect(readFileSync(secret, 'utf8')).toBe('à moi');
    // Un nom n'est jamais un chemin : tout reste dans le dossier choisi.
    const choisi = join(dossier, 'choisi');
    mkdirSync(choisi);
    await app.demander({ faire: 'dialogues', chemins: [choisi] });
    const noms = ['../../evade', '/etc/x', '..', '.cache', 'a\u0000b', '~/x', ''];
    const r = await app.page<{ ok: boolean }>(
      `window.atelier.fichiers.enregistrerTous(${s(noms.map((nom) => ({ nom, texte: 'x' })))})`,
    );
    expect(r.ok).toBe(true);
    expect(readdirSync(choisi)).toHaveLength(noms.length);
    expect(readdirSync(choisi).every((f) => f.endsWith('.atelier') && !f.startsWith('.'))).toBe(true);
    expect(readdirSync(dossier).sort()).toEqual(['choisi', 'lien.atelier', 'secret.atelier', 'volumes']);
    expect(await app.page('document.documentElement.dataset.moteur')).toBe('pret');
    await p.sansReproche();
  });
});

/** Un projet, et un fichier de la DS, dont chaque nom porte du HTML. */
function quiPorteDuHtml() {
  const mal = (ou: string): string => `<img class=evade src=x onerror="window.evade='${ou}'"><b class=evade>${ou}</b>`;
  const demo = laDemo();
  const projet: Projet = {
    ...demo,
    nom: mal('projet'),
    ...(demo.origine === null ? {} : { origine: { ...demo.origine, ds: mal('origine') } }),
    morceau: { ...demo.morceau, scenes: demo.morceau.scenes.map((x) => ({ ...x, nom: mal('scène') })) },
    pistes: demo.pistes.map((x) => ({
      ...x,
      son: {
        ...x.son,
        nom: mal('son'),
        origine: mal('origine'),
        macros: x.son.macros.map((m) => ({ ...m, nom: mal('macro') })),
      },
    })),
  };
  // Un projet de la DS dont le nom, celui de ses scènes et celui de son fichier en portent aussi.
  const sds = Buffer.from(readFileSync(FICHIER_DEMO));
  sds.write('<b class=evade>\0', 8, 'latin1');
  return { mal, demo, projet, sds };
}

describe('un nom qui porte du HTML', () => {
  it('reste un texte, sur chaque écran', async () => {
    const { mal, demo, projet, sds } = quiPorteDuHtml();
    const p = await partir('html', { projet, carte: { '<b class=evade>x.sds': sds } });
    const { app } = p;
    const net = async (ou: string): Promise<void> => {
      const v = await app.page(`[document.querySelectorAll('.evade').length, window.evade ?? null]`);
      expect(v, ou).toEqual([0, null]);
    };
    const miens = ecrireFichierSon({
      ...sonDeLaPiste(demo, 0, { nom: 'x', famille: 'nappes', caracteres: [], mots: [] } as never),
      nom: mal('mien'),
    });
    await app.page(`localStorage.setItem('mes-sons', ${s(s([{ id: 'miens/x', fichier: miens }]))})`);
    expect(await app.page<string>('document.body.innerText')).toContain('<b class=evade>');
    for (const piste of [0, 4]) {
      await p.piste(piste);
      for (const onglet of await app.page<string[]>(
        `[...document.querySelectorAll('[role=tab]')].map((o) => o.innerText.trim())`,
      )) {
        await app.page(
          `[...document.querySelectorAll('[role=tab]')].find((o) => o.innerText.trim() === ${s(onglet)}).click()`,
        );
        await app.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))');
        await net(`piste ${piste}, ${onglet}`);
      }
    }
    await p.mixage();
    await net('mixage');
    await p.toucher(CADRE.pistes.importer);
    await p.attendre('le fichier de la carte', `document.querySelector('tbody tr') !== null`);
    await p.attendre('lu', `document.body.innerText.includes('<b class=evade>')`);
    await net('importer');
    expect(app.journal()).not.toMatch(/Uncaught|TrustedHTML/);
  });

  it('de même dans la nouvelle fenêtre : le départ, la reprise, chaque lieu, chaque page, les sons', async () => {
    const { mal, demo, projet, sds } = quiPorteDuHtml();
    const g = enGrille(await partir('grille-html', { interface: 'nouvelle', carte: { '<b class=evade>x.sds': sds } }));
    const net = async (ou: string): Promise<void> => {
      const v = await g.app.page(`[document.querySelectorAll('.evade').length, window.evade ?? null]`);
      expect(v, ou).toEqual([0, null]);
    };
    const lu = (): Promise<unknown> => g.attendre('le nom', `document.body.innerText.includes('<b class=evade>')`);
    const miens = ecrireFichierSon({
      ...sonDeLaPiste(demo, 0, { nom: 'x', famille: 'nappes', caracteres: [], mots: [] } as never),
      nom: mal('mien'),
    });
    await g.app.page(`localStorage.setItem('mes-sons', ${s(s([{ id: 'miens/x', fichier: miens }]))})`);
    await g.app.demander({ faire: 'menu', id: 'importer' });
    await lu();
    await net('la reprise');
    const chemin = join(g.dossier, '<b class=evade>.atelier');
    writeFileSync(chemin, ecrireProjet(projet));
    await g.ouvrir(chemin);
    await g.app.demander({ faire: 'menu', id: 'composer' });
    await partout(g, net);
    // Les deux feuilles des sons, celle d'Exporter, et le départ, dont les récents ont maintenant ce projet.
    await g.lieu('composer', 'composer-complet');
    for (const mode of ['complet', 'simple'] as const) {
      await g.mode(mode);
      await g.toucher(FENETRE.dock.changer);
      await g.attendre('la feuille', `document.querySelector('[data-feuille]') !== null`);
      await g.app.page('new Promise((ok) => setTimeout(ok, 200))');
      await net(`les sons, ${mode}`);
      await g.touche('Escape', {}, '[data-feuille]');
    }
    await g.app.demander({ faire: 'menu', id: 'exporter' });
    await lu();
    await net('exporter');
    await g.touche('Escape', {}, '[data-feuille]');
    await g.enregistrer('<b class=evade>bis');
    await g.toucher(CADRE.barre.projet('<b class=evade>bis'));
    await g.toucher(FENETRE.barre.depart);
    await g.attendre('le départ', `document.querySelector('[data-feuille="depart"] li') !== null`);
    await net('le départ');
    expect(g.app.journal()).not.toMatch(/Uncaught|TrustedHTML/);
  });
});

const ECOUTER_CE_QUI_ECHAPPE = `(() => {
      window.echappes = [];
      window.addEventListener('error', (e) => window.echappes.push(String(e.error?.stack ?? e.message)));
      window.addEventListener('unhandledrejection', (e) => window.echappes.push(String(e.reason?.stack ?? e.reason)));
    })()`;

/** Des projets que le modèle accepte, abîmés au hasard : ceux qu'il refuse s'arrêtent à la porte (robustesse.test.ts). */
function projetsHostiles(graine: number, combien: number): string[] {
  const h = new Hasard(graine);
  const depart = ecrireProjet(laDemo());
  const corpus = new Corpus(h, [depart], [depart]);
  const hostiles: string[] = [];
  while (hostiles.length < combien) {
    let texte = corpus.suivant();
    for (let n = 0; n < 40; n++) {
      const plus = abimer(h, texte, [depart]);
      if (seLit(plus)) texte = plus;
    }
    if (seLit(texte) && ecrireProjet(lireProjet(texte)) !== depart) hostiles.push(texte);
  }
  return hostiles;
}

describe('des projets inventés', () => {
  it('ouverts l’un après l’autre, sur chaque écran : la page et le moteur tiennent', async () => {
    const hostiles = projetsHostiles(44, 12);
    const p = await partir('inventes');
    // Ce qui échappe à la page ne s'écrit pas dans le journal de l'app : on l'écoute ici.
    await p.app.page(ECOUTER_CE_QUI_ECHAPPE);
    const moteur = async (): Promise<unknown> =>
      ((await p.app.demander({ faire: 'etat' })) as { moteur: { pid: number } }).moteur.pid;
    const pid = await moteur();
    for (const [i, texte] of hostiles.entries()) {
      const chemin = join(p.dossier, `hostile-${i}.atelier`);
      writeFileSync(chemin, texte);
      await p.ouvrir(chemin);
      await p.app.page(`window.atelier.moteur.envoyer(1, [{ type: 'transport', lecture: 1, mesure: 0 }])`);
      for (const piste of [1, 4]) {
        await p.piste(piste);
        for (const k of [0, 1, 2, 3, 4])
          await p.app.page(`(async () => {
            document.querySelectorAll('[role=tab]')[${k}]?.click();
            await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
          })()`);
      }
      await p.mixage();
      expect(await p.app.page('window.echappes'), `hostile-${i}`).toEqual([]);
      expect(await moteur(), `hostile-${i}`).toBe(pid);
      // Le suivant s'ouvre sans demander quoi faire de celui-ci.
      await p.piste(1);
    }
  });

  it('de même dans la nouvelle fenêtre, dans chaque lieu et chaque page', async () => {
    const hostiles = projetsHostiles(82, 8);
    const g = await ouvrirLaGrille('grille-inventes');
    await g.app.page(ECOUTER_CE_QUI_ECHAPPE);
    const moteur = async (): Promise<unknown> =>
      ((await g.app.demander({ faire: 'etat' })) as { moteur: { pid: number } }).moteur.pid;
    const pid = await moteur();
    for (const [i, texte] of hostiles.entries()) {
      const chemin = join(g.dossier, `hostile-${i}.atelier`);
      writeFileSync(chemin, texte);
      await g.ouvrir(chemin);
      await g.lire();
      await partout(g, async (ou) => {
        await g.app.page('new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))');
        expect(await g.app.page('window.echappes'), `hostile-${i}, ${ou}`).toEqual([]);
      });
      expect(await moteur(), `hostile-${i}`).toBe(pid);
    }
  });
});

describe('les processus', () => {
  it('la prise du moteur et son dossier ne sont qu’à l’utilisateur, et le secret ne se voit pas dans la liste des processus', async () => {
    const { app } = await partir('prise');
    const { moteur } = (await app.demander({ faire: 'etat' })) as { moteur: { prise: string; pid: number } };
    expect(statSync(moteur.prise).mode & 0o777).toBe(0o700);
    expect(statSync(join(moteur.prise, 'prise')).mode & 0o077).toBe(0);
    // Ses arguments seulement : son environnement est celui de l'essai, qu'un échec ne doit pas écrire dans un journal.
    // (L'essai du moteur, qui connaît le secret, l'y cherche : moteur_ne_montre_pas_son_secret.)
    const lancement = execFileSync('ps', ['-ww', '-o', 'args=', '-p', String(moteur.pid)], { encoding: 'utf8' }).trim();
    expect(lancement).toContain('--sans-son');
    expect(/[0-9a-f]{32}/.test(lancement)).toBe(false);
  });

  // La seconde fois, l'environnement demande de s'en passer : l'app l'impose (app.enableSandbox).
  it.each(['', '1'])(
    'la page, l’image et le réseau sont en bac à sable (ELECTRON_DISABLE_SANDBOX=%s)',
    async (sans) => {
      const { app } = await partir(`bac${sans}`, sans === '' ? {} : { env: { ELECTRON_DISABLE_SANDBOX: sans } });
      const lignes = execFileSync('ps', ['-o', 'pid=,command=', '-p', famille(app.processus.pid ?? 0).join(',')], {
        encoding: 'utf8',
      });
      const aides = lignes.split('\n').flatMap((l) => {
        const [, pid, sorte] = /^\s*(\d+) .*--type=([a-z-]+)/.exec(l) ?? [];
        return pid === undefined || sorte === undefined ? [] : [{ pid: Number(pid), sorte }];
      });
      expect(new Set(aides.map((a) => a.sorte))).toEqual(new Set(['renderer', 'gpu-process', 'utility']));
      // sandbox_check (libsystem_sandbox) : 1, le noyau refuse ; 0, il permet. Le premier : est-il en bac à sable ?
      const vus = JSON.parse(
        execFileSync(
          '/usr/bin/env',
          [
            'python3',
            '-c',
            `import ctypes, json, sys
f = ctypes.CDLL(None).sandbox_check
f.argtypes = [ctypes.c_int, ctypes.c_char_p, ctypes.c_int]
chemin = lambda p, op, c: f(p, op, 1, ctypes.c_char_p(c))
print(json.dumps([[f(p, None, 0), f(p, b"network-outbound", 0), chemin(p, b"file-read-data", b"/Users"), chemin(p, b"file-read-data", b"/Volumes")] for p in map(int, sys.argv[1:])]))`,
            ...aides.map((a) => String(a.pid)),
            String(app.processus.pid),
          ],
          { encoding: 'utf8' },
        ),
      ) as number[][];
      aides.forEach((a, i) => expect(vus[i], a.sorte).toEqual([1, 1, 1, 1]));
      // Le témoin : l'app elle-même n'y est pas, et la question a donc bien deux réponses.
      expect(vus.at(-1)?.[0]).toBe(0);
    },
  );
});

/** Une vraie copie d'Electron, empaquetée : un autre nom de programme, l'app dans ses ressources. */
describe('une app empaquetée', () => {
  const dossier = join(dirname(APP), 'essais-app', `paquet-${process.pid}`);
  const paquet = join(dossier, 'Essai.app', 'Contents');
  const ressources = join(paquet, 'Resources');
  const programme = join(paquet, 'MacOS', 'Essai');
  const temoin = join(ressources, 'app', 'essais-permis');
  const lances = join(dossier, 'lances.txt');
  const intrus = join(dossier, 'intrus.sh');

  beforeAll(() => {
    rmSync(dossier, { recursive: true, force: true });
    mkdirSync(dossier, { recursive: true });
    // « -c » : des copies qui ne prennent pas de place.
    execFileSync('cp', ['-Rc', join(dirname(electron as unknown as string), '..', '..'), join(dossier, 'Essai.app')]);
    renameSync(join(paquet, 'MacOS', 'Electron'), programme);
    rmSync(join(ressources, 'default_app.asar'));
    // À la place de l'app : ses règles telles quelles, et rien d'autre. Elle dit ce qu'elle écoute, puis finit.
    const app = join(ressources, 'app');
    mkdirSync(app);
    cpSync(join(PRINCIPAL, 'mode.ts'), join(app, 'mode.ts'));
    writeFileSync(join(app, 'package.json'), '{ "name": "essai", "type": "module", "main": "dire.mjs" }');
    writeFileSync(
      join(app, 'dire.mjs'),
      `import { enDeveloppement, enEssai, env, refuserLesOptions } from './mode.ts';
refuserLesOptions();
process.stdout.write(JSON.stringify([enEssai(), env('ATELIER_MOTEUR') ?? null, enDeveloppement()]));
process.exit(0);\n`,
    );
    writeFileSync(intrus, `#!/bin/sh\necho lancé >> '${lances}'\n`);
    chmodSync(intrus, 0o755);
    return () => rmSync(dossier, { recursive: true, force: true });
  });

  const lancer = (options: string[] = [], env: Record<string, string> = {}, quoi = programme): unknown => {
    const r = spawnSync(quoi, options, {
      env: { ...process.env, ATELIER_ESSAI: '1', ATELIER_MOTEUR: intrus, ...env },
      encoding: 'utf8',
      timeout: 60_000,
      killSignal: 'SIGKILL',
    });
    return r.status === 0 ? JSON.parse(r.stdout) : r.status;
  };

  it('n’écoute aucune variable de l’essai, même sous le nom d’Electron', () => {
    expect(lancer()).toEqual([false, null, false]);
    const faux = join(paquet, 'MacOS', 'Electron');
    execFileSync('ln', [programme, faux]);
    expect(lancer([], {}, faux)).toEqual([false, null, false]);
    rmSync(faux);
  });

  it('avec le témoin dans l’app, elle les écoute : c’est le paquet d’essai ; à côté d’elle, il ne vaut rien', () => {
    writeFileSync(temoin, '');
    expect(lancer(['--force-device-scale-factor=1'])).toEqual([true, intrus, false]);
    rmSync(temoin);
    const aCote = join(ressources, 'essais-permis');
    writeFileSync(aCote, '');
    expect(lancer()).toEqual([false, null, false]);
    rmSync(aCote);
  });

  it('ne s’ouvre pas avec une option, ni sans bac à sable, et ne lance rien pour elles', () => {
    const options = [
      '--gpu-launcher',
      '--renderer-cmd-prefix',
      '--utility-cmd-prefix',
      '--browser-subprocess-path',
      '-gpu-launcher',
    ];
    for (const o of options) expect(lancer([`${o}=${intrus}`]), o).toBe(64);
    for (const o of ['--remote-debugging-port=0', '--no-sandbox', '--disable-web-security'])
      expect(lancer([o]), o).toBe(64);
    expect(lancer([], { ELECTRON_DISABLE_SANDBOX: '1' })).toBe(64);
    expect(existsSync(lances)).toBe(false);
  });

  it('la vraie app suit la même règle', () => {
    // Gardée : si la règle cédait, elle finirait quand même avant de montrer sa fenêtre.
    const app = join(ressources, 'app');
    renameSync(app, `${app}-essai`);
    cpSync(APP, app, { recursive: true });
    cpSync(GARDE, join(app, 'garde.mjs'));
    writeFileSync(join(app, 'package.json'), '{ "name": "essai", "type": "module", "main": "garde.mjs" }');
    const travail = join(dossier, 'gardee');
    try {
      expect(lancerGardee(programme, travail)).toMatchObject({ ecoute: false });
      expect(lancerGardee(programme, travail, ['--remote-debugging-port=0'])).toMatchObject({ ferme: 64 });
      writeFileSync(join(app, 'essais-permis'), '');
      expect(lancerGardee(programme, travail, ['--force-device-scale-factor=1'])).toMatchObject({ ecoute: true });
    } finally {
      rmSync(app, { recursive: true });
      renameSync(`${app}-essai`, app);
    }
  });
});
