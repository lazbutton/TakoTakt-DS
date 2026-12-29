// Ce qui ne se voit que dans la main (S450), dans le simulateur (iphone.sh --marges) : le corps d'une fonction
// asynchrone lancée dans la page (Atelier/Essai.swift). La page se tient dans les marges sûres : sur un iPhone, les
// bras debout puis le spectacle couché ; sur un iPad (SIMULATEUR), l'établi ; l'encoche à gauche puis à droite. Le
// clavier du téléphone s'ouvre pour un nom, et la page ne bouge pas. « photographier » attend la capture.
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quand = async (quoi, fait) => {
  for (let i = 0; i < 400; i++) {
    const r = await fait();
    if (r) return r;
    await attendre(50);
  }
  throw new Error(`jamais : ${quoi}`);
};
// Une sonde qui prend les marges sûres pour marges à elle : ce que iOS en dit.
const sonde = document.createElement('div');
sonde.style.cssText =
  'position:fixed;left:0;top:0;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.append(sonde);
const marges = () => {
  const c = getComputedStyle(sonde);
  return Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].map((x) => [x, parseFloat(c[`padding${x}`]) || 0]));
};
// Ce qui est allumé sur une toile dans ce rectangle de l'écran, en points : les marges ne doivent rien montrer.
const allumes = (canvas, x, y, l, h) => {
  if (l < 1 || h < 1) return 0;
  const f = canvas.width / canvas.getBoundingClientRect().width;
  const { data } = canvas.getContext('2d').getImageData(Math.ceil(x * f), Math.ceil(y * f), Math.floor(l * f), Math.floor(h * f));
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 60 && data[i + 3] > 20) n++;
  return n;
};

// Le clavier du téléphone : le champ est en haut, la page ne doit pas remonter. « ouvrir » touche le mot qui le fait venir.
const leClavier = async (ouvrir) => {
  await ouvrir();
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
};

let fautes = 0;
await quand('une interface', () => window.brasOuverts ?? window.etabliOuvert);
if (window.brasOuverts !== undefined) {
  // Debout, comme l'app s'ouvre (S541) : les bras. Tout ce qui se touche entre l'encoche et la barre du bas ; rien d'allumé dessous.
  const { atelier, bras, ecran } = window.brasOuverts;
  await quand('le morceau ouvert', () => atelier.places.length > 0);
  await quand('les marges', () => marges().Top > 0 && marges().Bottom > 0);
  {
    const m = marges();
    dire(`debout : page ${innerWidth} × ${innerHeight}, marges haut ${m.Top}, bas ${m.Bottom}`);
    const toile = document.querySelector('#bras canvas');
    // Le nom du morceau est écrit sous la marge du haut ; sa cible y monte de dix unités, pour faire ses 44 points (cadre.ts).
    const monte = (q) => (q.nom === 'le morceau' ? 10 : 0);
    const juger = async (ou) => {
      await attendre(700);
      const p = ecran.place;
      const hors = ecran.cibles
        .filter((q) => {
          const [x, y] = [(q.x + p.x0) * p.s, (q.y + p.y0) * p.s];
          return (
            x < m.Left - 0.5 ||
            x + q.l * p.s > innerWidth - m.Right + 0.5 ||
            y + monte(q) * p.s < m.Top - 0.5 ||
            y + q.h * p.s > innerHeight - m.Bottom + 0.5
          );
        })
        .map((q) => q.nom);
      const [haut, bas] = [
        allumes(toile, 0, 0, innerWidth, m.Top - 1),
        allumes(toile, 0, innerHeight - m.Bottom + 1, innerWidth, m.Bottom - 1),
      ];
      if (ecran.cibles.length === 0) hors.push('aucune cible');
      if (hors.length > 0 || haut + bas > 0) {
        fautes++;
        dire(`  ${ou} : hors des marges : ${hors.join(', ')} ; ${haut} points allumés en haut, ${bas} en bas`);
      }
    };
    for (const onglet of ['tracks', 'steps', 'sound', 'chords', 'scenes', 'touch', 'mix', 'view']) {
      bras.aller(onglet);
      if (bras.onglet !== onglet) throw new Error(`pas d'onglet ${onglet}`);
      await juger(onglet);
      if (onglet === 'steps' || onglet === 'touch') await photographier(`debout-${onglet}`);
    }
    bras.aller('tracks');
    for (const feuille of ['type', 'neuf', 'sons', 'effets', 'plus', 'song', 'general']) {
      bras.ouvrir(feuille);
      await juger(`feuille ${feuille}`);
      if (feuille === 'sons') await photographier('debout-sons');
      bras.fermer();
    }
    dire(`  huit pages et sept feuilles : ${fautes === 0 ? 'dans les marges' : `${fautes} hors`}`);
    await leClavier(async () => {
      bras.ouvrir('song');
      const nom = await quand('le mot NAME', () => ecran.cibles.find((q) => q.nom === 'NAME'));
      ecran.doigts.poser(1, nom.x + nom.l / 2, nom.y + nom.h / 2);
      ecran.doigts.lever(1);
    });
    bras.fermer();
  }

  // Couché : le spectacle, l'encoche d'un côté puis de l'autre. Le dessin tient entre les deux, et rien ne passe sous l'encoche.
  for (const cote of ['gauche', 'droite']) {
    orienter(cote);
    const { spectacle } = await quand('le spectacle', () => window.spectacleOuvert);
    await attendre(2500);
    const m = marges();
    // La place du dessin, comme la calcule spectacle/vue.svelte.ts.
    const { l, h, gauche, droite } = spectacle.mesure;
    const z = Math.min((l - gauche - droite) / 128, (h - 8) / 64);
    const x = gauche + (l - gauche - droite - 128 * z) / 2;
    dire(
      `spectacle, encoche à ${cote} : page ${innerWidth} × ${innerHeight}, dessin de ${x.toFixed(0)} à ${(x + 128 * z).toFixed(0)}, marges ${m.Left} et ${m.Right}`,
    );
    if (!(m.Left > 0 && l === innerWidth && h === innerHeight && x >= m.Left - 0.5 && x + 128 * z <= innerWidth - m.Right + 0.5)) {
      fautes++;
      dire('  le dessin sort des marges');
    }
    // L'encoche d'un 14 Pro prend de 11 à 48 points depuis son bord. Chaque vue passe, le dessin peut y déborder un peu.
    const toile = document.querySelector('#spectacle canvas');
    for (let i = 0; i < 12; i++) {
      const vue = window.brasCouche.vue;
      await attendre(300);
      const dessous = allumes(toile, cote === 'gauche' ? 0 : innerWidth - 48, 0, 48, innerHeight);
      if (dessous > 0) {
        fautes++;
        dire(`  ${vue} : ${dessous} points allumés sous l'encoche`);
      }
      window.brasCouche.suivante();
    }
    await photographier(`spectacle-${cote}`);
  }
} else {
  // Un iPad : l'établi. Sans encoche, ses marges de côté sont nulles. iPadOS refuse qu'une app se tourne elle-même : debout, il
  // le reste, et l'établi couché n'y est pas jugé.
  const { atelier, etabli } = window.etabliOuvert;
  await quand('le morceau ouvert', () => atelier.places.length > 0);

  const quoi = (e) => e.getAttribute('aria-label') ?? e.dataset.ecran ?? e.className;
  const dehors = () => {
    const m = marges();
    return [...document.querySelectorAll('.etabli-page button, .etabli-page canvas[data-ecran], .etabli-page .bande')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && (r.left < m.Left - 0.5 || r.right > innerWidth - m.Right + 0.5 || r.bottom > innerHeight - m.Bottom + 0.5);
      })
      .map(quoi);
  };

  for (const cote of ['gauche', 'droite']) {
    const avant = window.orientation;
    orienter(cote);
    await attendre(2500);
    const m = marges();
    dire(
      `encoche à ${cote} : page ${innerWidth} × ${innerHeight}, marges gauche ${m.Left}, droite ${m.Right}, bas ${m.Bottom} (orientation ${avant} → ${window.orientation})`,
    );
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

  await leClavier(async () => {
    etabli.aller('song');
    etabli.amener('song', 1);
    await attendre(900);
    (await quand('le mot TYPE', () => document.querySelector('[aria-label="Type the name with the keyboard"]'))).click();
  });
}
if (fautes > 0) throw new Error(`${fautes} écrans hors des marges`);
