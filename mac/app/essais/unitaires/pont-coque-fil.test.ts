// Le fil d'une coque native (pont-coque/fil.ts) : des demandes numérotées en JSON, leurs réponses, les octets en
// base64. La coque d'en face est jouée par l'essai : il lit ce que la page poste, et répond par « dire ».
import { describe, expect, it, vi } from 'vitest';

import { deBase64, versBase64 } from '../../src/pont-coque/base64';
import type { Demande, MomentDeVie } from '../../src/pont-coque/coque';
import { coqueParFil, posteDeLaPage, type CoqueParFil } from '../../src/pont-coque/fil';

function monter(): CoqueParFil & { postes: Demande[]; derniere: () => Demande & { n: number } } {
  const postes: Demande[] = [];
  const fil = coqueParFil((texte) => void postes.push(JSON.parse(texte) as Demande));
  return { ...fil, postes, derniere: () => postes.at(-1) as Demande & { n: number } };
}

describe('les octets en base64', () => {
  it('vont et reviennent, vides, courts, et par méga-octets', () => {
    for (const taille of [0, 1, 2, 3, 4, 255, 0x8000 - 1, 0x8000, 0x8000 + 1, 3_000_000]) {
      const octets = Uint8Array.from({ length: taille }, (_, i) => (i * 131 + (i >> 8)) & 0xff);
      const texte = versBase64(octets);
      expect(texte, `${taille} octets`).toBe(Buffer.from(octets).toString('base64'));
      expect(deBase64(texte)).toEqual(octets);
    }
  });
  it('refusent ce qui n’en est pas', () => {
    expect(() => deBase64('pas du base64 !')).toThrow();
  });
});

describe('le fil', () => {
  it('numérote ses demandes, et rend à chacune sa réponse, dans n’importe quel ordre', async () => {
    const f = monter();
    const un = f.coque.dossier.lire('A.atelier');
    const deux = f.coque.dossier.lire('B.atelier');
    expect(f.postes).toEqual([
      { n: 1, quoi: 'dossier.lire', nom: 'A.atelier' },
      { n: 2, quoi: 'dossier.lire', nom: 'B.atelier' },
    ]);
    f.dire({ n: 2, ok: true, octets: versBase64(Uint8Array.of(2, 2)) });
    // En texte aussi : du JSON est une nouvelle.
    f.dire(JSON.stringify({ n: 1, ok: true, octets: versBase64(Uint8Array.of(1)) }));
    expect(await un).toEqual({ ok: true, octets: Uint8Array.of(1) });
    expect(await deux).toEqual({ ok: true, octets: Uint8Array.of(2, 2) });
    // Une réponse redite, ou à une demande que personne n'a faite : laissée.
    f.dire({ n: 2, ok: true, octets: '' });
    f.dire({ n: 99, ok: true });
  });

  it('un échec garde sa raison ; une raison inconnue, ou une réponse de travers, devient « refuse »', async () => {
    const f = monter();
    const absent = f.coque.dossier.lire('x');
    f.dire({ n: 1, ok: false, raison: 'absent', detail: 'no such file' });
    expect(await absent).toEqual({ ok: false, raison: 'absent', detail: 'no such file' });
    const drole = f.coque.dossier.retirer('x');
    f.dire({ n: 2, ok: false, raison: 'nimporte', detail: 'x' });
    expect(await drole).toEqual({ ok: false, raison: 'refuse', detail: 'x' });
    const sansOctets = f.coque.dossier.lire('x');
    f.dire({ n: 3, ok: true, octets: '***' });
    expect(await sansOctets).toMatchObject({ ok: false, raison: 'refuse' });
    const sansRien = f.coque.dossier.lister('');
    f.dire({ n: 4 } as never);
    expect(await sansRien).toMatchObject({ ok: false, raison: 'refuse' });
  });

  it('le dossier : lister, lire, écrire, retirer', async () => {
    const f = monter();
    const liste = f.coque.dossier.lister('exports');
    expect(f.derniere()).toEqual({ n: 1, quoi: 'dossier.lister', ou: 'exports' });
    f.dire({
      n: 1,
      ok: true,
      entrees: [
        { nom: 'a.wav', dossier: false, taille: 12, modifie: 34 },
        { nom: 'pistes', dossier: true },
      ],
    });
    expect(await liste).toEqual({
      ok: true,
      entrees: [
        { nom: 'a.wav', dossier: false, taille: 12, modifie: 34 },
        { nom: 'pistes', dossier: true, taille: 0, modifie: 0 },
      ],
    });
    // Un Mac et un iPhone écrivent « é » en deux caractères : ici, les noms sont en lettres composées.
    const decompose = f.coque.dossier.lister('');
    f.dire({ n: 2, ok: true, entrees: [{ nom: 'De\u0301mo.atelier', taille: 1, modifie: 2 }] });
    expect(await decompose).toMatchObject({ entrees: [{ nom: 'D\u00e9mo.atelier' }] });
    // Une entrée qui porterait un chemin : toute la liste est refusée.
    const piege = f.coque.dossier.lister('');
    f.dire({ n: 3, ok: true, entrees: [{ nom: '../ailleurs' }] });
    expect(await piege).toMatchObject({ ok: false, raison: 'refuse' });

    const ecrit = f.coque.dossier.ecrire('Song.atelier', Uint8Array.of(123, 125));
    expect(f.derniere()).toEqual({ n: 4, quoi: 'dossier.ecrire', nom: 'Song.atelier', octets: 'e30=' });
    f.dire({ n: 4, ok: true });
    expect(await ecrit).toEqual({ ok: true });
    const retire = f.coque.dossier.retirer('Song.atelier');
    expect(f.derniere()).toEqual({ n: 5, quoi: 'dossier.retirer', nom: 'Song.atelier' });
    f.dire({ n: 5, ok: true });
    expect(await retire).toEqual({ ok: true });
    const deplace = f.coque.dossier.deplacer('Song.atelier', 'Tune.atelier');
    expect(f.derniere()).toEqual({ n: 6, quoi: 'dossier.deplacer', de: 'Song.atelier', vers: 'Tune.atelier' });
    f.dire({ n: 6, ok: false, raison: 'refuse', detail: 'taken' });
    expect(await deplace).toEqual({ ok: false, raison: 'refuse', detail: 'taken' });
    const fait = f.coque.dossier.faire('Song stems');
    expect(f.derniere()).toEqual({ n: 7, quoi: 'dossier.faire', nom: 'Song stems' });
    f.dire({ n: 7, ok: true });
    expect(await fait).toEqual({ ok: true });
    const entier = f.coque.dossier.chemin('Song.wav');
    expect(f.derniere()).toEqual({ n: 8, quoi: 'dossier.chemin', nom: 'Song.wav' });
    f.dire({ n: 8, ok: true, chemin: '/ailleurs/Documents/Song.wav' });
    expect(await entier).toEqual({ ok: true, chemin: '/ailleurs/Documents/Song.wav' });
  });

  it('« Ouvrir avec » : suivi une fois, puis chaque fichier qui attend ; le prendre en donne le nom et les octets', async () => {
    const f = monter();
    let prevenus = 0;
    // Avant qu'on ne suive, ce que la coque dirait n'est pas entendu.
    f.dire({ quoi: 'systeme.recu' });
    const fin = f.coque.systeme.suivreRecus(() => void prevenus++);
    f.coque.systeme.suivreRecus(() => void prevenus++);
    expect(f.postes).toEqual([{ quoi: 'systeme.suivre' }]);
    f.dire({ quoi: 'systeme.recu' });
    expect(prevenus).toBe(2);
    fin();
    f.dire({ quoi: 'systeme.recu' });
    expect(prevenus).toBe(3);
    const pris = f.coque.systeme.prendreRecu();
    expect(f.derniere()).toEqual({ n: 1, quoi: 'systeme.prendre' });
    f.dire({ n: 1, ok: true, fichier: { nom: 'Inbox/Song.atelier', octets: 'e30=' } });
    expect(await pris).toEqual({ ok: true, fichier: { nom: 'Song.atelier', octets: Uint8Array.of(123, 125) } });
    const rien = f.coque.systeme.prendreRecu();
    f.dire({ n: 2, ok: false, raison: 'absent', detail: '' });
    expect(await rien).toEqual({ ok: false, raison: 'absent', detail: '' });
    const travers = f.coque.systeme.prendreRecu();
    f.dire({ n: 3, ok: true, fichier: { nom: '' } });
    expect(await travers).toMatchObject({ ok: false, raison: 'refuse' });
  });

  it('le dossier commun : la marque et la pose ne se devinent pas, un changement se dit à tous ceux qui suivent', async () => {
    const f = monter();
    const marque = 'a'.repeat(64);
    const ou = f.coque.commun.ou();
    expect(f.derniere()).toEqual({ n: 1, quoi: 'commun.ou' });
    f.dire({ n: 1, ok: true, nom: null, appareil: 'iPhone' });
    expect(await ou).toEqual({ ok: true, nom: null, perdu: false, appareil: 'iPhone' });
    const lu = f.coque.commun.lire('Kelp.atelier');
    f.dire({ n: 2, ok: true, octets: versBase64(Uint8Array.of(1, 2)), marque });
    expect(await lu).toEqual({ ok: true, octets: Uint8Array.of(1, 2), marque });
    // Des octets sans leur marque : on ne saurait plus ce qu'on remplace.
    const sans = f.coque.commun.lire('Kelp.atelier');
    f.dire({ n: 3, ok: true, octets: versBase64(Uint8Array.of(1)) });
    expect(await sans).toMatchObject({ ok: false, raison: 'refuse' });
    const pose = f.coque.commun.poser('Kelp.atelier', Uint8Array.of(9), marque);
    expect(f.derniere()).toEqual({ n: 4, quoi: 'commun.poser', nom: 'Kelp.atelier', octets: 'CQ==', marque });
    f.dire({ n: 4, ok: true, pose: 'change', marque });
    expect(await pose).toEqual({ ok: true, pose: 'change', marque });
    const drole = f.coque.commun.poser('Kelp.atelier', Uint8Array.of(9), null);
    f.dire({ n: 5, ok: true, pose: 'peut-être', marque });
    expect(await drole).toMatchObject({ ok: false, raison: 'refuse' });
    const liste = f.coque.commun.lister();
    f.dire({ n: 6, ok: true, entrees: [{ nom: 'A.atelier', taille: 3, modifie: 5, la: false }, { nom: 'B.atelier', taille: 1, modifie: 2 }] }); // prettier-ignore
    expect(await liste).toEqual({ ok: true, entrees: [{ nom: 'A.atelier', taille: 3, modifie: 5, la: false }, { nom: 'B.atelier', taille: 1, modifie: 2, la: true }] }); // prettier-ignore
    let avis = 0;
    const fins = [f.coque.commun.suivre(() => avis++), f.coque.commun.suivre(() => avis++)];
    expect(f.postes.filter((d) => d.quoi === 'commun.suivre')).toHaveLength(1);
    f.dire({ quoi: 'commun.change' });
    for (const fin of fins) fin();
    f.dire({ quoi: 'commun.change' });
    expect(avis).toBe(2);
    void f.coque.systeme.partager('Kelp.atelier', true);
    expect(f.derniere()).toMatchObject({ quoi: 'systeme.partager', nom: 'Kelp.atelier', commun: true });
  });

  it('le moteur, hors du tuyau : relire un projet de la DS', async () => {
    const f = monter();
    const relu = f.coque.moteur.importer(Uint8Array.of(1, 2, 3), 'demo.sds');
    expect(f.derniere()).toEqual({ n: 1, quoi: 'moteur.importer', octets: 'AQID', fichier: 'demo.sds' });
    f.dire({ n: 1, ok: true, json: '{"nom":"demo"}' });
    expect(await relu).toEqual({ ok: true, json: '{"nom":"demo"}' });
    const refuse = f.coque.moteur.importer(Uint8Array.of(1), 'x.sds');
    f.dire({ n: 2, ok: false, raison: 'illisible', detail: 'not a DS song' });
    expect(await refuse).toEqual({ ok: false, raison: 'illisible', detail: 'not a DS song' });
    const vide = f.coque.moteur.importer(Uint8Array.of(1), 'x.sds');
    f.dire({ n: 3, ok: true });
    expect(await vide).toMatchObject({ ok: false, raison: 'refuse' });
  });

  it('le tuyau : un moteur neuf et son secret, les octets dans les deux sens, la fermeture', async () => {
    const f = monter();
    const recus: Uint8Array[] = [];
    const fermes: string[] = [];
    const fin = f.coque.tuyau.suivre({ recu: (o) => recus.push(o), ferme: (d) => fermes.push(d) });
    const ouvert = f.coque.tuyau.ouvrir();
    expect(f.derniere()).toEqual({ n: 1, quoi: 'tuyau.ouvrir' });
    f.dire({ n: 1, ok: true, secret: '' });
    expect(await ouvert).toEqual({ ok: true, secret: '' });

    f.coque.tuyau.ecrire(Uint8Array.of(1, 2, 3));
    // Sans numéro : rien n'est attendu en retour.
    expect(f.postes.at(-1)).toEqual({ quoi: 'tuyau.ecrire', octets: 'AQID' });
    f.dire({ quoi: 'tuyau.recu', octets: 'BAUG' });
    expect(recus).toEqual([Uint8Array.of(4, 5, 6)]);
    f.dire({ quoi: 'tuyau.ferme', detail: 'stopped' });
    expect(fermes).toEqual(['stopped']);
    // Un paquet illisible : la suite ne se recolle plus, le tuyau est tenu pour fermé.
    f.dire({ quoi: 'tuyau.recu', octets: '!!!' });
    expect(fermes).toHaveLength(2);
    fin();
    f.dire({ quoi: 'tuyau.recu', octets: 'BAUG' });
    expect(recus).toHaveLength(1);

    const refuse = f.coque.tuyau.ouvrir();
    f.dire({ n: 2, ok: false, raison: 'moteur', detail: 'no engine' });
    expect(await refuse).toEqual({ ok: false, detail: 'no engine' });
    const sansSecret = f.coque.tuyau.ouvrir();
    f.dire({ n: 3, ok: true });
    expect(await sansSecret).toMatchObject({ ok: false });
  });

  it('le système : un fichier demandé arrive en octets, sous son nom seul', async () => {
    const f = monter();
    const demande = f.coque.systeme.demanderFichier({ extensions: ['wav'], plusieurs: true });
    expect(f.derniere()).toEqual({ n: 1, quoi: 'systeme.demander', extensions: ['wav'], plusieurs: true });
    f.dire({ n: 1, ok: true, fichiers: [{ nom: '/private/var/x/Kick.wav', octets: 'AQID' }] });
    expect(await demande).toEqual({ ok: true, fichiers: [{ nom: 'Kick.wav', octets: Uint8Array.of(1, 2, 3) }] });
    const annule = f.coque.systeme.partager('Song.wav');
    f.dire({ n: 2, ok: false, raison: 'annule', detail: '' });
    expect(await annule).toEqual({ ok: false, raison: 'annule', detail: '' });
    const propose = f.coque.systeme.proposerFichier('Song.wav');
    expect(f.derniere()).toEqual({ n: 3, quoi: 'systeme.proposer', nom: 'Song.wav' });
    f.dire({ n: 3, ok: true });
    expect(await propose).toEqual({ ok: true });
    f.coque.systeme.vibrer();
    expect(f.postes.at(-1)).toEqual({ quoi: 'systeme.vibrer' });
  });

  it('la vie : demandée une fois, puis chaque moment à tous ceux qui suivent', () => {
    const f = monter();
    const vus: string[] = [];
    // Avant qu'on ne suive, la coque n'a rien à dire, et ce qu'elle dirait n'est pas entendu.
    f.dire({ quoi: 'vie', moment: 'derriere' });
    const fin = f.coque.vie.suivre((m: MomentDeVie) => vus.push(`a ${m}`));
    f.coque.vie.suivre((m: MomentDeVie) => vus.push(`b ${m}`));
    expect(f.postes).toEqual([{ quoi: 'vie.suivre' }]);
    f.dire({ quoi: 'vie', moment: 'derriere' });
    fin();
    f.dire({ quoi: 'vie', moment: 'devant' });
    f.dire({ quoi: 'vie', moment: 'ailleurs' } as never);
    expect(vus).toEqual(['a derriere', 'b derriere', 'b devant']);
    f.coque.vie.prete();
    expect(f.postes.at(-1)).toEqual({ quoi: 'vie.prete' });
  });

  it('ne lève jamais, quoi que dise la coque ; et une coque partie est un refus', async () => {
    const f = monter();
    const cris = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const n of ['{', 'null', '12', '"x"', '[]', '{"quoi":"inconnu"}', '{"n":"un"}']) f.dire(n);
    f.dire(null as never);
    f.dire(undefined as never);
    expect(cris).toHaveBeenCalledTimes(1);
    cris.mockRestore();

    const avertis = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const partie = coqueParFil(() => {
      throw new Error('gone');
    });
    expect(await partie.coque.dossier.lire('x')).toMatchObject({ ok: false, raison: 'refuse' });
    expect(await partie.coque.tuyau.ouvrir()).toMatchObject({ ok: false });
    partie.coque.tuyau.ecrire(Uint8Array.of(1));
    partie.coque.vie.prete();
    expect(avertis).toHaveBeenCalled();
    avertis.mockRestore();
  });
});

describe('comment la page poste', () => {
  it('par le gestionnaire « coque » d’une vue web d’Apple, sinon par coquePoste, sinon pas', () => {
    const apple: string[] = [];
    const autre: string[] = [];
    const webkit = { messageHandlers: { coque: { postMessage: (t: string) => void apple.push(t) } } };
    const coquePoste = (t: string): void => void autre.push(t);
    posteDeLaPage({ webkit, coquePoste } as unknown as Window)?.('a');
    posteDeLaPage({ coquePoste } as unknown as Window)?.('b');
    posteDeLaPage({ webkit: { messageHandlers: {} }, coquePoste } as unknown as Window)?.('c');
    expect(apple).toEqual(['a']);
    expect(autre).toEqual(['b', 'c']);
    expect(posteDeLaPage({} as unknown as Window)).toBeNull();
  });
});
