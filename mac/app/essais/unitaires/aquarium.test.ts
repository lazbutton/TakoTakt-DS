// Le fil entre l'Atelier et l'écran de l'iPad (principal/fil.ts, principal/aquarium.ts), et le code QR qui y mène. L'app
// entière : essais/app/aquarium.test.ts ; ce que l'iPad dessine : essais/app/aquarium-page.test.ts.
import { randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { qr, traceDuQr } from '../../src/interface/composants/qr';
import { estDIci, estNotreNom, lireReponse } from '../../src/principal/aquarium';
import { accord, Oreille, trame } from '../../src/principal/fil';

/** Ce qu'enverrait un navigateur : masqué. */
function duNavigateur(texte: string, code = 0x81): Buffer {
  const corps = Buffer.from(texte);
  const masque = randomBytes(4);
  const n = corps.length;
  const tete = n < 126 ? Buffer.from([code, 0x80 | n]) : Buffer.from([code, 0x80 | 126, n >> 8, n & 255]);
  return Buffer.concat([tete, masque, corps.map((o, i) => o ^ (masque[i % 4] ?? 0))]);
}
const textes = (l: ReturnType<Oreille['entendre']>): string[] | undefined =>
  l?.map((m) => `${m.code} ${m.octets.toString()}`);

describe('la prise WebSocket', () => {
  it('répond à la clé comme le veut la norme', () => {
    // L'exemple de la RFC 6455, paragraphe 1.3.
    expect(accord('dGhlIHNhbXBsZSBub25jZQ==')).toBe('s3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
  });
  it('écrit la longueur sur un, deux ou huit octets', () => {
    expect([...trame('é')]).toEqual([0x81, 2, 0xc3, 0xa9]);
    expect([...trame('x'.repeat(300)).subarray(0, 4)]).toEqual([0x81, 126, 1, 44]);
    expect([...trame('x'.repeat(70_000)).subarray(0, 10)]).toEqual([0x81, 127, 0, 0, 0, 0, 0, 1, 0x11, 0x70]);
  });
  it('entend des messages coupés n’importe où, ou collés', () => {
    const tout = Buffer.concat([
      duNavigateur('un'),
      duNavigateur('é'.repeat(100)),
      duNavigateur('', 0x89),
      duNavigateur('trois'),
    ]);
    const attendus = ['texte un', `texte ${'é'.repeat(100)}`, 'ping ', 'texte trois'];
    expect(textes(new Oreille().entendre(tout))).toEqual(attendus);
    const o = new Oreille();
    expect([...tout].flatMap((x) => textes(o.entendre(Buffer.from([x]))) ?? ['raccroché'])).toEqual(attendus);
  });
  it('raccroche à ce qui n’est ni masqué, ni entier, ni court', () => {
    expect(new Oreille().entendre(trame('sans masque'))).toBeNull();
    expect(new Oreille().entendre(duNavigateur('la suite', 0x01))).toBeNull();
    expect(new Oreille().entendre(duNavigateur('des octets', 0x82))).toBeNull();
    expect(new Oreille().entendre(duNavigateur('x'.repeat(5000)))).toBeNull();
    expect(new Oreille().entendre(Buffer.from([0x81, 0xff, 0, 0, 0, 0]))).toBeNull();
  });
  it('ne tombe sur rien', () => {
    for (let k = 0; k < 2000; k++) {
      const o = new Oreille();
      for (let i = 0; i < 4 && o.entendre(randomBytes(1 + (k % 40))) !== null; i++);
    }
  });
});

describe('à qui l’app répond', () => {
  it('à un réseau privé, et à elle-même', () => {
    for (const ip of [
      '192.168.1.20',
      '10.0.0.7',
      '172.20.10.3',
      '169.254.3.4',
      '127.0.0.1',
      '::1',
      '::ffff:192.168.1.20',
      'fe80::1c2:3ff:fe45:6789%en0',
      'fd12:3456::1',
    ])
      expect([ip, estDIci(ip)]).toEqual([ip, true]);
    for (const ip of [undefined, '', '8.8.8.8', '172.32.0.1', '::ffff:8.8.8.8', '2a01:cb00::1', 'fc'])
      expect([ip, estDIci(ip)]).toEqual([ip, false]);
  });
  it('à qui l’appelle par son nom', () => {
    for (const h of [
      '192.168.1.20:8420',
      'macbook-de-laz.local:8420',
      'MacBook.local',
      'localhost:8420',
      '[fe80::1%25en0]:8420',
    ])
      expect([h, estNotreNom(h)]).toEqual([h, true]);
    for (const h of [
      undefined,
      '',
      'un-site.example:8420',
      'a.b.local',
      'macbook.local.example',
      '192.168.1.20.example',
      'x@macbook.local',
    ])
      expect([h, estNotreNom(h)]).toEqual([h, false]);
  });
  it('et n’entend de l’iPad que deux choses', () => {
    expect(lireReponse('{"quoi":"suivante","et":1}')).toEqual({ quoi: 'suivante' });
    const raison = 'x'.repeat(900);
    expect(lireReponse(JSON.stringify({ quoi: 'refus', ecran: 'vue-nage', raison }))).toEqual({
      quoi: 'refus',
      ecran: 'vue-nage',
      raison: raison.slice(0, 200),
    });
    for (const t of [
      '',
      'null',
      '[]',
      '{}',
      '{"quoi":"effacer"}',
      '{"quoi":"refus","ecran":"../x","raison":""}',
      '{"quoi":"refus","ecran":3,"raison":""}',
    ])
      expect([t, lireReponse(t)]).toEqual([t, null]);
  });
});

describe('le code QR', () => {
  // Relus par le lecteur de macOS (CIDetector) le 27 décembre 2026, de 1 à 106 octets : ces empreintes-là se lisent.
  it('grandit avec l’adresse, et porte ses trois repères', () => {
    expect(
      ['A', 'http://10.0.0.2:8420', 'http://macbook-pro-de-laz.local:8420', 'x'.repeat(106)].map((t) => qr(t).length),
    ).toEqual([21, 25, 29, 41]);
    const c = qr('http://macbook.local:8420');
    const n = c.length;
    const carre = (x: number, y: number): string =>
      Array.from({ length: 7 }, (_, j) =>
        c[y + j]
          ?.slice(x, x + 7)
          .map(Number)
          .join(''),
      ).join(' ');
    const repere = '1111111 1000001 1011101 1011101 1011101 1000001 1111111';
    expect([carre(0, 0), carre(n - 7, 0), carre(0, n - 7)]).toEqual([repere, repere, repere]);
    expect(
      traceDuQr([
        [true, false],
        [false, true],
      ]),
    ).toBe('M0 0h1v1h-1zM1 1h1v1h-1z');
  });
  it('refuse ce qui ne tient pas', () => {
    expect(() => qr('x'.repeat(107))).toThrow(/107/);
  });
});
