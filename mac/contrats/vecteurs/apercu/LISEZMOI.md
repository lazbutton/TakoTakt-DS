# apercu : les deux écrans de la DS pour la démo

L'interface est celle que porte la DS, `pieuvre/` (depuis le 29 décembre 2026 ; avant, `source/ds/ui.c`).

- `pas.sha256` : l'empreinte de `pieuvre/essais/captures/interface/captures/pas.png`, la capture de l'essai d'interface de la DS. `atelier-apercu` doit écrire la même image, octet pour octet (`moteur/essais/outils/apercu.cpp`).
- `pas.png` : cette même capture, compressée. L'app compare son aperçu à elle, pixel par pixel (`app/essais/unitaires/apercu.test.ts`), et la galerie la montre dans Importer.

Si l'interface de la DS ou la démo change, les refaire de la vraie capture, jamais de l'aperçu. Depuis la racine du dépôt :

```bash
make -C pieuvre/essais interface && (cd pieuvre/essais && mkdir -p captures/interface && cd captures/interface && ../../interface)
```

```bash
(cd pieuvre/essais/captures/interface/captures && shasum -a 256 pas.png) > mac/contrats/vecteurs/apercu/pas.sha256
```

```bash
cd mac/app && node -e 'const { PNG } = require("pngjs"), f = require("fs"); f.writeFileSync("../contrats/vecteurs/apercu/pas.png", PNG.sync.write(PNG.sync.read(f.readFileSync("../../pieuvre/essais/captures/interface/captures/pas.png")), { colorType: 2 }))'
```
