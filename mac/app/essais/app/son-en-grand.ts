// Ce que les essais du son en grand regardent dans son tiroir, en Expert (compo-son-en-grand.test.ts) et hors Expert
// (simple-sculpter.test.ts) : rien n'est coupé, tout s'atteint, de combien la page défile.
import { s } from './parcours';

export const TIROIR = 'section[data-tiroir="son"]';
export const dans = (selecteur: string): string => `${TIROIR} ${selecteur}`;

/** Ce qui se coupe dans les pages : ce qui sort de sa rangée, de sa carte ou de la page, une valeur qui ne tient pas,
 * un mot écrit par-dessus un autre.
 * Une liste qui défile, et les dessins, ne comptent pas. */
export const COUPES = `(() => {
  const pose = document.querySelector(${s(dans('.pose'))});
  const coupes = [];
  const nom = (e) => e.getAttribute('aria-label') ?? ((e.innerText || '').trim().slice(0, 30) || e.className);
  const large = pose.getBoundingClientRect();
  for (const e of pose.querySelectorAll('*')) {
    if (e.closest('svg, .liste, .course') !== null) continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cadre = e.parentElement.closest('.rangee, .carte, .frappe, .chaine');
    if (cadre !== null && cadre !== pose) {
      const c = cadre.getBoundingClientRect();
      if (r.bottom > c.bottom + 0.5 || r.top < c.top - 0.5) coupes.push('hors de sa carte : ' + nom(e));
    }
    if (r.bottom > large.bottom + 0.5 || r.right > large.right + 0.5) coupes.push('hors de la page : ' + nom(e));
  }
  // La note d'une rangée et son « ⋯ n de plus » : jusqu'à six points de boîtes en commun, les lettres ne se touchent
  // pas (l'interligne de la note, la marge du bouton). Une rangée de moins de 85 de haut n'a plus cette marge : la
  // note et le bouton y sont l'un sous l'autre, sans rien en commun.
  for (const b of pose.querySelectorAll('.rangee .suite')) {
    const n = b.parentElement.querySelector('.note');
    const permis = b.parentElement.getBoundingClientRect().height < 85 ? 0 : 6;
    if (n !== null && n.getBoundingClientRect().bottom - b.getBoundingClientRect().top > permis)
      coupes.push('écrit par-dessus sa note : ' + nom(b));
  }
  for (const e of pose.querySelectorAll('.valeur, .nom, .note')) {
    if (e.closest('.liste') === null && e.scrollWidth > e.clientWidth + 1) coupes.push('mot coupé : ' + nom(e));
  }
  return [...new Set(coupes)];
})()`;

/** Chaque chose qui se touche s'atteint, en défilant s'il le faut ; ce qui a sa propre liste (les fils) ne compte pas,
 * ni ce qui, dans un dessin, recouvre une de ses poignées (ses lettres, sa poignée voisine). */
export const INATTEIGNABLES = `(() => {
  const tiroir = document.querySelector(${s(TIROIR)});
  const page = tiroir.querySelector('.page');
  const bas = page.scrollTop;
  const dehors = [...tiroir.querySelectorAll('button, [role=button], [role=slider], [role=switch], [role=radio]')]
    .filter((e) => e.checkVisibility({ opacityProperty: true }))
    .filter((e) => e.closest('[data-fil], svg, .liste') === null)
    .filter((e) => {
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = e.getBoundingClientRect();
      if (r.width < 8 || r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) return true;
      const vu = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const dessin = e.closest('div:has(> svg)');
      return !(e.contains(vu) || vu?.contains(e) || dessin?.contains(vu));
    })
    .map((e) => e.getAttribute('aria-label') ?? e.innerText);
  page.scrollTop = bas;
  return dehors;
})()`;

/** De combien la page défile, en points ; 0 : elle tient. */
export const DEFILE = `(() => { const v = document.querySelector(${s(dans('.page'))}); return v.scrollHeight - v.clientHeight; })()`;
