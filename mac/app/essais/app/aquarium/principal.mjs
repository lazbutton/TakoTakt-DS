// Ouvre une page dans une fenêtre cachée, attend son « bilan », et l'écrit en JSON (aquarium-page.test.ts).
import { app, BrowserWindow } from 'electron';

const [page, attente = 'window.bilan'] = process.argv.slice(-2);
app.dock?.hide();
void app.whenReady().then(async () => {
  const f = new BrowserWindow({
    show: false,
    width: 1024,
    height: 768,
    webPreferences: { backgroundThrottling: false },
  });
  const reproches = [];
  f.webContents.on('console-message', (e) => e.level === 'error' && reproches.push(e.message));
  await f.loadFile(page);
  let bilan;
  for (let k = 0; bilan === undefined && k < 600; k++) {
    bilan = await f.webContents.executeJavaScript(attente);
    if (bilan === undefined) await new Promise((ok) => setTimeout(ok, 50));
  }
  process.stdout.write(`\nBILAN ${JSON.stringify({ bilan, reproches })}\n`, () => app.exit(0));
});
