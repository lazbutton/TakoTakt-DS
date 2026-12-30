// L'écran de l'iPad (src/aquarium/), l'app entière, avec le vrai moteur ; l'iPad est une prise WebSocket de Node, à la
// boucle locale. L'app n'écoute rien tant qu'on ne l'a pas allumé ; alors elle sert sa page, dit où en est le morceau et
// ce qu'on touche, et n'entend de l'iPad que « la vue suivante ». Ce que l'iPad en dessine : aquarium-page.test.ts.
import { request } from 'node:http';
import { setTimeout as attendre } from 'node:timers/promises';

import { afterEach, describe, expect, it } from 'vitest';

import type { Nouvelle } from '../../src/aquarium/nouvelle';
import { AQUARIUM as T } from '../../src/interface/textes/aquarium';
import { morceauCompo } from '../unitaires/compo-morceau';
import { partir, toutFermer, type Parcours } from './parcours';
import { famille, prisesReseau } from './processus';

afterEach(toutFermer);

const prises = (p: Parcours): string[] => prisesReseau(famille(p.app.processus.pid ?? 0));

/** Une demande, telle qu'on veut : l'en-tête Host compris. */
const demander = (
  adresse: string,
  chemin: string,
  hote = adresse,
): Promise<{ code: number; tetes: Record<string, unknown>; corps: Buffer }> =>
  new Promise((ok, non) => {
    const [nom, port] = adresse.split(':');
    request({ host: nom, port, path: chemin, headers: { host: hote } }, (r) => {
      const l: Buffer[] = [];
      r.on('data', (x: Buffer) => l.push(x));
      r.on('end', () => ok({ code: r.statusCode ?? 0, tetes: r.headers, corps: Buffer.concat(l) }));
    })
      .on('error', non)
      .end();
  });

/** Le dessin de chaque case ; null : ce qui passe. */
const ecransDe = (n: Nouvelle): (string | null)[] => n.cases.map((c) => c?.ecran ?? null);

/** Un iPad : ce qu'il a reçu, dans l'ordre. */
class IPad {
  readonly recues: Nouvelle[] = [];
  code = 0;
  private readonly prise: WebSocket;
  constructor(adresse: string, origine = `http://${adresse}`) {
    // Node sait dire d'où il vient ; le type du navigateur ne le connaît pas.
    const options = { headers: { origin: origine } } as unknown as string[];
    this.prise = new WebSocket(`ws://${adresse}/fil?langue=1`, options);
    this.prise.onmessage = (e) => this.recues.push(JSON.parse(String(e.data)) as Nouvelle);
    this.prise.onclose = (e) => (this.code = e.code);
  }
  /** La première nouvelle d'après qui est comme on veut. */
  async quand(quoi: string, bonne: (n: Nouvelle) => boolean): Promise<Nouvelle> {
    const de = this.recues.length;
    for (let k = 0; k < 400; k++) {
      const n = this.recues.slice(de).find(bonne);
      if (n !== undefined) return n;
      await attendre(25);
    }
    throw new Error(`l’iPad n’a pas reçu ${quoi} ; la dernière : ${JSON.stringify(this.recues.at(-1))?.slice(0, 600)}`);
  }
  dire(x: unknown): void {
    this.prise.send(JSON.stringify(x));
  }
  fermer(): void {
    this.prise.close();
  }
}

/** Réglages › iPad, puis « Turn on » ; rend l'adresse qu'elle montre. */
async function allumer(p: Parcours): Promise<string> {
  await p.app.demander({ faire: 'menu', id: 'ipad' });
  await p.toucher(T.allumer);
  return p.attendre<string>(
    'son adresse',
    `/http:\\/\\/([\\d.]+:\\d+)/.exec(document.querySelector('.adresses')?.innerText)?.[1]`,
  );
}

describe('l’écran de l’iPad', () => {
  it('s’allume dans les réglages, sert sa page, et suit le morceau et les gestes', async () => {
    const p = await partir('aquarium', { projet: morceauCompo() });
    expect(prises(p)).toEqual([]);
    const adresse = await allumer(p);
    expect(prises(p)).toEqual([
      expect.stringMatching(new RegExp(`TCP ${adresse.replaceAll('.', '\\.')} \\(LISTEN\\)$`)),
    ]);
    await p.photo('allume');

    // La page, et rien d'autre ; à qui nous appelle par notre nom.
    const page = await demander(adresse, '/');
    expect(page.code).toBe(200);
    expect(page.corps.toString()).toContain('<title>TakoTakt Aquarium</title>');
    expect(page.tetes['content-security-policy']).toMatch(/^default-src 'none'; script-src 'sha256-/);
    expect((await demander(adresse, '/icone.png')).corps.subarray(1, 4).toString()).toBe('PNG');
    expect((await demander(adresse, '/../principal/principal.js')).code).toBe(404);
    expect((await demander(adresse, '/', 'un-site.example')).code).toBe(404);

    // Un autre site ouvert sur ce réseau n'écoute pas.
    const intrus = new IPad(adresse, 'http://un-site.example');
    for (let k = 0; intrus.code === 0 && k < 100; k++) await attendre(20);
    expect(intrus.code).toBe(1006);

    // L'iPad arrive : on lui dit tout, puis seulement ce qui change.
    const i = new IPad(adresse);
    const premiere = await i.quand('le morceau', (n) => n.lu !== undefined);
    // On compose : la phrase en grand, ce qui passe et le son dessous.
    expect(premiere).toMatchObject({ joue: false, sujet: { nature: 'annonce' } });
    expect(premiere).toMatchObject({ forme: 'haut', motif: { nom: premiere.lu?.noms[0], de: 0 } });
    expect(ecransDe(premiere)).toEqual(['tablette-notes', null, 'tablette-son']);
    expect(premiere.lu?.noms).toHaveLength(morceauCompo().places.length);
    expect(premiere.lu?.scenes.length).toBeGreaterThan(0);
    await p.attendre(
      '« One screen »',
      `document.querySelector('[data-ipad]').innerText === ${JSON.stringify(T.etat.regarde(1))}`,
    );
    await p.photo('regarde');
    expect((await i.quand('une autre', () => true)).lu).toBeUndefined();

    // Ça joue : la place avance, les pistes s'entendent.
    await p.app.demander({ faire: 'menu', id: 'composer' });
    await p.lire();
    const a = await i.quand('la lecture', (n) => n.joue && n.niveaux.some((x) => x > 0.05));
    // La place et la montre disent le même tempo. Sur une machine trop chargée, le moteur prend du retard et le morceau ralentit
    // un instant : on cherche un passage de quatre pas où il ne l'est pas.
    let [debut, part] = [a, 0];
    for (let k = 0; k < 12 && Math.abs(part - 1) >= 0.05; k++) {
      const suite = await i.quand('la suite', (n) => n.pas > debut.pas + 4);
      part = ((suite.pas - debut.pas) * 15) / (suite.h - debut.h) / a.tempo;
      debut = suite;
    }
    expect(part).toBeCloseTo(1, 1);

    // Un réglage qu'on tourne : son dessin, sa vraie valeur ; l'annuler le dit.
    await p.regler('macro.valeur', 'ArrowUp', 'ArrowUp', 'ArrowUp');
    const geste = await i.quand('l’iris', (n) => n.sujet.ecran === 'iris');
    expect(geste.sujet).toMatchObject({ nature: 'geste', etat: { actif: 0 } });
    expect(geste.sujet.v).toBeCloseTo(a.tempo / 140, 3);
    await p.annuler();
    await i.quand('le yo-yo', (n) => n.sujet.ecran === 'yoyo');

    // On touche l'iPad : la vue d'après. Autre chose ne fait rien.
    await i.quand('sa vue à lui', (n) => n.sujet.nature === 'vue');
    const ici = i.recues.at(-1)?.sujet.ecran;
    i.dire({ quoi: 'effacer', piste: 0 });
    i.dire({ quoi: 'suivante' });
    await i.quand('une autre vue', (n) => n.sujet.nature === 'vue' && n.sujet.ecran !== ici);
    // Un dessin qui échoue chez lui ne revient pas.
    const rate = i.recues.at(-1)?.sujet.ecran ?? '';
    if (rate !== 'monde') {
      i.dire({ quoi: 'refus', ecran: rate, raison: 'essai' });
      await i.quand('une autre encore', (n) => n.sujet.ecran !== rate);
    }
    await p.arreter();
    await i.quand('l’arrêt', (n) => !n.joue);

    // Éteint : plus rien n'écoute, et l'iPad le voit.
    await p.app.demander({ faire: 'menu', id: 'ipad' });
    await p.toucher(T.eteindre);
    await p.attendre('éteint', `document.querySelector('[data-ipad]').dataset.ipad === 'non'`);
    for (let k = 0; i.code === 0 && k < 100; k++) await attendre(20);
    expect(i.code).not.toBe(0);
    expect(prises(p)).toEqual([]);
  });

  it('montre ce qu’on y a rangé dans l’Atelier, un écran pour Compo et un pour Live', async () => {
    const p = await partir('aquarium-ranger', { projet: morceauCompo() });
    const adresse = await allumer(p);
    const i = new IPad(adresse);
    await i.quand('le morceau', (n) => n.lu !== undefined);
    const O = T.organiser;
    const sur = (selecteur: string): Promise<unknown> =>
      p.app.page(`document.querySelector(${JSON.stringify(selecteur)}).click()`);
    const places = `[...document.querySelectorAll('[data-sur-ipad]')].map((b) => b.dataset.contenu)`;
    await p.app.demander({ faire: 'menu', id: 'ipad' });
    await p.attendre('les trois places', `${places}.length === 3`);
    expect(await p.app.page(places)).toEqual(['notes', 'suit', 'son']);
    // L'image de l'iPad, dans la page : dessinée, pas noire. Une toile de la carte graphique ne se lit que dans l'image où elle
    // vient d'être peinte.
    const vivant = `new Promise((ok) => {
      const t = Object.assign(document.createElement('canvas'), { width: 200, height: 150 }).getContext('2d');
      let reste = 600;
      const voir = () => {
        t.drawImage(document.querySelector('.ipad canvas'), 0, 0, 200, 150);
        if (t.getImageData(0, 0, 200, 150).data.some((v, k) => k % 4 === 0 && v > 90)) ok(true);
        else if (reste-- > 0) requestAnimationFrame(voir);
        else ok(false);
      };
      requestAnimationFrame(voir);
    })`;
    expect(await p.app.page(vivant)).toBe(true);
    await p.photo('ranger');

    // Une place, puis ce qui y va ; ce qui est déjà ailleurs s'échange.
    await sur('[data-sur-ipad="1"]');
    await sur('[data-choix="accords"]');
    expect(await p.app.page(places)).toEqual(['notes', 'accords', 'son']);
    await i.quand('les accords', (n) => ecransDe(n)[1] === 'tablette-accords');
    await sur('[data-choix="notes"]');
    await i.quand('l’échange', (n) => ecransDe(n).join() === 'tablette-accords,tablette-notes,tablette-son');
    await sur('[data-forme="six"]');
    const six = await i.quand('six', (n) => n.forme === 'six');
    expect(six.cases).toHaveLength(6);

    // Live a le sien : le changer ne touche pas à Compo ; l'iPad y va quand on y va.
    await p.toucher(O.ecrans.live);
    await p.attendre('celui de Live', `${places}.join() === 'suit,joue,chemin'`);
    await sur('[data-forme="un"]');
    expect((await i.quand('Compo, inchangé', () => true)).forme).toBe('six');
    await p.app.demander({ faire: 'menu', id: 'jouer' });
    const live = await i.quand('Live', (n) => n.forme === 'un');
    expect(ecransDe(live)).toEqual([null]);

    // L'app s'en souvient, et l'écran d'office revient d'un clic.
    const garde = `JSON.parse(localStorage.getItem('aquarium.ecrans'))`;
    expect(await p.app.page(`${garde}.compo.forme + ${garde}.live.forme`)).toBe('sixun');
    await p.app.demander({ faire: 'menu', id: 'ipad' });
    await p.toucher(O.remettre);
    await i.quand('d’office', (n) => ecransDe(n).join() === ',tablette-joue,tablette-chemin');
  });
});
