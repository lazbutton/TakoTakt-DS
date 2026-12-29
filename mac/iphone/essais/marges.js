// Ce qui ne se voit que dans la main (S450), dans le simulateur (iphone.sh --marges) : le corps d'une fonction
// asynchrone lancée dans la page (Atelier/Essai.swift). La page se tient dans les marges sûres, l'encoche à gauche puis à
// droite ; le clavier du téléphone s'ouvre pour un nom, et la page ne bouge pas. « photographier » attend la capture.
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quand = async (quoi, fait) => {
  for (let i = 0; i < 400; i++) {
    const r = await fait();
    if (r) return r;
    await attendre(50);
  }
  throw new Error(`jamais : ${quoi}`);
};
// L'app s'ouvre debout ; ces marges-ci sont celles de l'établi, couché, qu'on choisit d'abord. (Celles des bras : S541.)
for (let i = 0; i < 200 && window.brasCouche === undefined; i++) await new Promise((ok) => setTimeout(ok, 50));
window.brasCouche.montrer('etabli');
orienter('gauche');
for (let i = 0; i < 200 && window.etabliOuvert === undefined; i++) await new Promise((ok) => setTimeout(ok, 50));
const { atelier, etabli } = window.etabliOuvert;
await quand('le morceau ouvert', () => atelier.places.length > 0);

// Une sonde qui prend les marges sûres pour marges à elle : ce que iOS en dit.
const sonde = document.createElement('div');
sonde.style.cssText =
  'position:fixed;left:0;top:0;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.append(sonde);
const marges = () => {
  const c = getComputedStyle(sonde);
  return Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].map((x) => [x, parseFloat(c[`padding${x}`]) || 0]));
};
const quoi = (e) => e.getAttribute('aria-label') ?? e.dataset.ecran ?? e.className;
const dehors = () => {
  const m = marges();
  return [...document.querySelectorAll('.etabli-page button, .etabli-page canvas[data-ecran], .etabli-page .bande')]
    .filter((e) => {
      const r = e.getBoundingClientRect();
      return (
        r.width > 0 &&
        (r.left < m.Left - 0.5 || r.right > innerWidth - m.Right + 0.5 || r.bottom > innerHeight - m.Bottom + 0.5)
      );
    })
    .map(quoi);
};

let fautes = 0;
for (const cote of ['gauche', 'droite']) {
  const avant = window.orientation;
  orienter(cote);
  await attendre(2500);
  const m = marges();
  dire(`encoche à ${cote} : page ${innerWidth} × ${innerHeight}, marges gauche ${m.Left}, droite ${m.Right}, bas ${m.Bottom} (orientation ${avant} → ${window.orientation})`);
  if (!(m.Left > 0 && m.Right > 0 && m.Bottom > 0)) throw new Error('pas de marges sûres');
  for (const section of ['song', 'compose', 'sound', 'mix', 'live']) {
    etabli.fermer();
    etabli.aller(section);
    await attendre(900);
    const hors = dehors();
    if (hors.length > 0) {
      fautes++;
      dire(`  ${section} : hors des marges : ${hors.join(', ')}`);
    }
    if (section === 'song' || section === 'sound') {
      await photographier(`${cote}-${section}`);
    }
  }
  dire(`  les cinq sections : ${fautes === 0 ? 'dans les marges' : `${fautes} hors`}`);
}

// Le clavier du téléphone : sur SONG · NAME, le mot TYPE ; le champ est en haut, la page ne doit pas remonter.
etabli.aller('song');
etabli.amener('song', 1);
await attendre(900);
const taper = await quand('le mot TYPE', () => document.querySelector('[aria-label="Type the name with the keyboard"]'));
taper.click();
await attendre(2500);
const champ = document.activeElement;
const r = champ?.getBoundingClientRect();
dire(
  `clavier : ${champ?.tagName}, champ de ${Math.round(r?.top)} à ${Math.round(r?.bottom)}, ` +
    `la page voit ${Math.round(visualViewport.height)} sur ${innerHeight}, remontée de ${Math.round(visualViewport.offsetTop)}`,
);
if (champ?.tagName !== 'INPUT') throw new Error('le champ n’a pas pris la main');
await photographier('clavier');
champ.blur();
await attendre(1500);
dire(`clavier parti : la page voit ${Math.round(visualViewport.height)}, remontée de ${Math.round(visualViewport.offsetTop)}`);
if (visualViewport.offsetTop > 0.5) throw new Error('la page est restée remontée');
await photographier('apres');
if (fautes > 0) throw new Error(`${fautes} sections hors des marges`);
