// Ajoute au PDF la préférence « sans mise à l'échelle », par une mise à jour à la fin du fichier : node echelle.mjs entrée.pdf sortie.pdf
import { readFileSync, writeFileSync } from 'node:fs';
const [, , entree, sortie] = process.argv;
const brut = readFileSync(entree), t = brut.toString('latin1');
const racine = /\/Root\s+(\d+)\s+0\s+R/.exec(t), taille = /\/Size\s+(\d+)/.exec(t), avant = t.lastIndexOf('startxref');
if (!racine || !taille || avant < 0) throw new Error('catalogue introuvable');
const xref = parseInt(t.slice(avant + 9)), info = /\/Info\s+(\d+)\s+0\s+R/.exec(t);
const m = new RegExp(`(?:^|\\n)${racine[1]} 0 obj\\s*([\\s\\S]*?)\\s*endobj`).exec(t);
if (!m) throw new Error('catalogue illisible');
const neuf = m[1].replace(/\/ViewerPreferences\s*<<[\s\S]*?>>/, '').replace(/>>\s*$/, '/ViewerPreferences <</PrintScaling /None>>>>');
const debut = brut.length + 1, objet = `\n${racine[1]} 0 obj\n${neuf}\nendobj\n`, ou = debut + objet.length - 1;
const table = `xref\n${racine[1]} 1\n${String(debut).padStart(10, '0')} 00000 n \ntrailer\n<</Size ${taille[1]} /Root ${racine[1]} 0 R${info ? ` /Info ${info[1]} 0 R` : ''} /Prev ${xref}>>\nstartxref\n${ou}\n%%EOF\n`;
writeFileSync(sortie, Buffer.concat([brut, Buffer.from(objet + table, 'latin1')]));
console.log('PDF écrit', sortie);
