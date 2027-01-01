// La maquette et un faux Pupitre, dans un Chrome à part, sans fenêtre : node page.mjs [secondes]. Tout ce que la page envoie au
// Pupitre est relu par le code de la carte (./essais --relire), et ce qu'elle reçoit de lui doit la faire bouger.
import { execFileSync, spawn } from 'node:child_process'; import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os';
const ICI = import.meta.dirname, page = `file://${ICI}/../../sortie/index.html#muet`, profil = mkdtempSync(`${tmpdir()}/pupitre-`), S = Number(process.argv[2] ?? 14);
const c = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=9334', `--user-data-dir=${profil}`, '--no-first-run', '--window-size=1280,900', page], { stdio: 'ignore' });
const dors = (s) => new Promise((r) => setTimeout(r, s * 1000)); let cible, rate = 0; const dit = (ok, quoi) => { console.log(ok ? '  oui' : '  ÉCHEC', quoi); if (!ok) rate++; };
for (let k = 0; k < 60 && !cible; k++) { await dors(0.25); try { cible = (await (await fetch('http://127.0.0.1:9334/json')).json()).find((t) => t.type === 'page' && t.url.startsWith('file')); } catch { /* pas encore */ } }
try {
  const ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; }); let n = 0; const att = {}, erreurs = [];
  ws.onmessage = ({ data }) => { const d = JSON.parse(data); if (att[d.id]) att[d.id](d.result); if (d.method === 'Runtime.exceptionThrown') erreurs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
  const dire = (m, p = {}) => new Promise((r) => { att[++n] = r; ws.send(JSON.stringify({ id: n, method: m, params: p })); }), js = async (e) => { const r = await dire('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) erreurs.push(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result?.value; };
  await dire('Runtime.enable'); await dors(1.2);
  await js(`globalThis.partis = []; globalThis.bonjours = 0; const moi = [0xf0,0x7d,0x54,0x4b,0x41,1,0,100,5,16,8,0,0,0,0,0,0,0,0,0,0,0,0,0xf7];
    const entree = { manufacturer: 'TakoTakt', name: 'Pupitre', state: 'connected', onmidimessage: null }; globalThis.recoit = (...d) => entree.onmidimessage({ data: Uint8Array.from(d) });
    const sortie = { manufacturer: 'TakoTakt', name: 'Pupitre', state: 'connected', send(m) { if (m[4] === 1) { bonjours++; setTimeout(() => recoit(...moi), 2); } else if (m[4] === 2) partis.push({ m: Array.from(m), g: Array.from(globalThis.dernier_g) }); } };
    const vieux = window.auVrai; window.auVrai = (g) => { globalThis.dernier_g = Uint8Array.from(g); vieux(g); };
    navigator.requestMIDIAccess = async (o) => { globalThis.sysex = o?.sysex; return { inputs: new Map([['a', entree]]), outputs: new Map([['b', sortie]]) }; }; document.getElementById('vrai').click();`);
  await dors(1); dit(await js("document.getElementById('vrai').textContent") === 'Le vrai est branché' && await js('sysex === true'), 'la page reconnaît le Pupitre');
  const a = await js("lire({ f: 'iris' })[0]"); for (let i = 0; i < 5; i++) { await js('recoit(0xb0, 16, 65)'); await dors(0.12); } dit(await js("lire({ f: 'iris' })[0]") === a + 5, 'cinq crans lents : cinq de plus');
  const b = await js("lire({ f: 'iris' })[0]"); await js('for (let i = 0; i < 5; i++) recoit(0xb0, 16, 63)'); dit(await js("lire({ f: 'iris' })[0]") < b - 12, 'cinq crans vifs : bien plus loin');
  const clic = async (i) => { await js(`recoit(0x90, ${i}, 127)`); await dors(0.05); await js(`recoit(0x90, ${i}, 0)`); }; await clic(4); await dors(0.5); dit(await js('ici().nom') === 'FILTER', 'un clic sur Tako : derrière');
  await clic(4); await dors(0.06); await clic(4); await dors(0.4); dit(await js('S.ligne === LIVE'), 'deux clics : le live'); await clic(4); await dors(0.06); await clic(4); await dors(0.4); dit(await js('S.ligne === SOUND'), 'deux encore : le son');
  await js("recoit(0x90, 4, 127)"); await dors(0.5); dit(await js('S.tako'), 'Tako tenue : le plan'); await js('recoit(0xb0, 18, 65)'); await dors(0.1); dit(await js('S.piste') === 2, 'la troisième molette y change de piste'); await js("recoit(0x90, 4, 0)"); await dors(0.1); dit(!(await js('S.tako')), 'lâchée, il se ferme'); await js('choisirPiste(1)');
  await js("recoit(0x90, 0, 127); recoit(0x90, 4, 127)"); await dors(0.05); await js("recoit(0x90, 4, 0); recoit(0x90, 0, 0)"); await dors(0.1); dit(await js('!!D.epingles[0]'), 'une molette tenue et un clic sur Tako : elle est dans MINE');
  // tout ce que la page dessine, une fois : chaque carte, chaque réglage de l'app
  const nb = await js('cartes.length'); await js('for (const c of cartes) c.montrer(1.3)'); dit(nb > 150, `${nb} cartes dessinées`); await js("for (const id of ['env_filtre.declin', 'osc3.fin', 'echo.croise', 'lfo3.vitesse', 'sample.boucle', 'multibande.quantite']) { champ.value = REGLAGES[id].n; lister(); S.ligne = SOUND; souris(id); composer(toile); dire(); }"); dit(await js("trouves.querySelectorAll('button').length > 0"), 'la recherche trouve'); await js("for (const b of document.querySelectorAll('.visuel')) { b.click(); composer(toile); dire(); }"); await dors(0.3); dit((await js('S.libre === null || !!S.libre.f')) === true, 'chaque carte mène à son écran');
  await js("document.getElementById('montre').click()"); await dors(S); const T = JSON.parse(await js('JSON.stringify(partis)'));
  writeFileSync(`${ICI}/page.bin`, Buffer.concat(T.flatMap(({ m, g }) => [Buffer.from(g), Buffer.from([m.length >> 8, m.length & 255]), Buffer.from(m)])));
  const o = T.reduce((s, t) => s + t.m.length, 0); console.log(`  ${T.length} images en ${S} s environ, ${Math.round(o / T.length)} octets en moyenne, ${Math.max(...T.map((t) => t.m.length))} au plus`); dit(erreurs.length === 0, erreurs.length ? [...new Set(erreurs.map((e) => String(e).slice(0, 160)))].slice(0, 4).join(' | ') : 'aucune erreur dans la page');
} finally { c.kill(); await dors(0.6); rmSync(profil, { recursive: true, force: true }); }
try { console.log(execFileSync(`${ICI}/essais`, ['--relire', `${ICI}/page.bin`], { cwd: ICI }).toString().trimEnd()); } catch (x) { console.log(x.stdout?.toString()); rate++; }
rmSync(`${ICI}/page.bin`, { force: true }); process.exit(rate ? 1 : 0);
