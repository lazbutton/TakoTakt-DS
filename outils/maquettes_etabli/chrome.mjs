// Ce qu'il faut pour regarder la maquette sans l'ouvrir : un petit serveur sur la page construite, et un Chrome sans fenêtre,
// mené par son protocole. Aucun paquet : Node (22 au moins, pour WebSocket) et le Chrome du Mac. Chacun ferme ce qu'il a lancé.
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SORTES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };

/** Sert un dossier sur un port libre de cette machine. Rend son adresse, et de quoi le fermer. */
export function servir(dossier) {
  const serveur = createServer((q, r) => {
    const chemin = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = join(dossier, chemin === sep ? 'index.html' : chemin);
    if (!f.startsWith(dossier) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-type': SORTES[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); createReadStream(f).pipe(r);
  });
  return new Promise((pret) => serveur.listen(0, '127.0.0.1', () => pret({ url: `http://127.0.0.1:${serveur.address().port}/`, fermer: () => serveur.close() })));
}

/** Un Chrome sans fenêtre sur `page`. `port` : celui de son protocole (un par programme lancé en même temps). */
export async function chrome(port, page) {
  const profil = mkdtempSync(join(tmpdir(), 'etabli-')), attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const p = spawn(CHROME, ['--headless=new', '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let cible; for (let i = 0; i < 60 && !cible; i++) { await attendre(120); cible = (await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => []))?.find((t) => t.type === 'page'); }
  if (!cible) { p.kill(); throw new Error(`Chrome ne répond pas (${CHROME})`); }
  const ws = new WebSocket(cible.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const attend = new Map(), journal = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { attend.get(m.id)?.(m); attend.delete(m.id); }
    else if (m.method === 'Runtime.exceptionThrown') journal.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') journal.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
  };
  const cdp = (method, params = {}) => new Promise((r) => { const k = ++id; attend.set(k, (m) => r(m.result ?? m)); ws.send(JSON.stringify({ id: k, method, params })); });
  /** Une expression dans la page ; sans `return` ni `;`, c'est sa valeur qu'on rend. */
  const js = async (s) => { const r = await cdp('Runtime.evaluate', { expression: `(async()=>{${/return|;/.test(s) ? s : `return ${s}`}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(`${s} : ${r.exceptionDetails.exception?.description}`); return r.result?.value; };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  return {
    cdp, js, journal, attendre,
    /** Ouvre la page à cette taille, en points ; `d` : pixels par point ; `tactile` : un doigt au lieu d'une souris. `?n=` : sans le réveil de l'ouverture. */
    async ouvrir(w, h, d = 2, tactile = false) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: d, mobile: tactile }); await cdp('Emulation.setTouchEmulationEnabled', { enabled: tactile });
      await cdp('Page.navigate', { url: 'about:blank' }); await cdp('Page.navigate', { url: `${page}?n=${Date.now()}` });
      for (let i = 0; i < 100; i++) { await attendre(60); if (await js('return !!document.body?.classList.contains("pret")').catch(() => false)) break; }
      await attendre(350);
    },
    async photo(f) { const { data } = await cdp('Page.captureScreenshot', { format: 'png' }); writeFileSync(f, Buffer.from(data, 'base64')); },
    fermer() { p.kill(); try { ws.close(); } catch { /* déjà fermé */ } setTimeout(() => { try { rmSync(profil, { recursive: true, force: true }); } catch { /* il se ferme encore */ } }, 300); },
  };
}
