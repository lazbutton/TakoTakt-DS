// TakoTakt avec la pieuvre. Ce qui joue vraiment (musique_t, dessins/dessins.h), relevé une fois par image : les dessins n'ont rien
// d'autre pour vivre. Chez un miroir aussi : son séquenceur montre les pas du chef, et son synthé joue ses notes.
//
// Une note commence quand le synthé en tient une neuve (jouée par un pas, à la main, au clavier). Le pas allumé qui passe dit sa force
// et sa durée ; il n'arrive pas tout à fait à la même image. La même note rejouée ne se voit pas chez le synthé : si elle tient encore
// trois images après son pas, c'est elle. Un pas que sa chance a fait taire ne fait rien. Un coup de batterie : le fût sonne.

static musique_t MUSIQUE;

// La progression entière, en temps.
static int duree_du_morceau(void)
{
    int temps = 0;
    for (int i = 0; i < nb_accords(); i++)
        temps += les_accords()[i].duree;
    return temps;
}

static struct
{
    uint32_t ms, reste;             // l'horloge, et ce que sa division a laissé
    int pas[NB_PISTES + 1];         // le dernier pas vu de chaque piste
    uint32_t tenues[NB_PISTES];     // ses notes tenues, en une empreinte
    uint8_t nb[NB_PISTES];
    uint8_t arme[NB_PISTES];        // un pas allumé vient de passer : les images qu'on laisse encore à sa note
    uint8_t force[NB_PISTES], longueur[NB_PISTES];
    bool frappe[NB_FUTS];
} MV;

// L'horloge avance au tempo du morceau, mais jamais plus vite qu'à 150 : un moment change d'image à chaque pas, et dix par seconde
// est tout ce qu'un dessin peut prendre. En 1/256 de pas.
#define TEMPO_HORLOGE_MAX 150

static void vieillir(int32_t *age, uint32_t de)
{
    *age = *age >= JAMAIS - (int32_t)de ? JAMAIS : *age + (int32_t)de;
}

static bool sonne_encore(int cible)
{
    return !est_coupe(cible) || seq_solo_cible() == cible;
}

static void relever_musique(void)
{
    musique_t *M = &MUSIQUE;
    const bool joue = seq_joue();
    const uint32_t ms = horloge_ms(), ecoule = MV.ms ? borner((int)(ms - MV.ms), 0, 200) : 0;
    MV.ms = ms;
    // tempo / 60 × 4 pas par seconde, × 256 : le dixième de tempo × 256 / 150000 par milliseconde
    const uint32_t t = (uint32_t)borner(seq_tempo_x10(), 400, 2400), l = ecoule * 256 * (uint32_t)borner((int)t, 0, TEMPO_HORLOGE_MAX * 10) + MV.reste;
    const uint32_t vieux = ecoule * 256 * t / 150000;
    M->horloge += l / 150000;
    MV.reste = l % 150000;
    M->position = seq_impulsion() * 256 / TICKS_PAS;

    // Les notes tenues, piste par piste : la plus grave, combien, une empreinte
    uint32_t tenues[NB_PISTES] = { 0 };
    uint8_t grave[NB_PISTES] = { 0 }, nb[NB_PISTES] = { 0 };
    for (int n = 0; n < 128; n++)
    {
        while (!(n & 3) && n < 128 && !quatre_notes(n))     // (presque toutes se taisent : quatre par quatre)
            n += 4;
        const int p = n < 128 ? U.notes[n] - 1 : -1;
        if (p < 0 || p >= NB_PISTES)
            continue;
        if (!nb[p]++)
            grave[p] = (uint8_t)n;
        tenues[p] = sig(tenues[p], (uint32_t)n);
    }
    for (int p = 0; p < NB_PISTES; p++)
    {
        note_jouee_t *N = &M->note[p];
        const int i = seq_pas(p);
        const pas_t *s = joue && i >= 0 && i != MV.pas[p] && P->pistes[p].pas[i].on ? &P->pistes[p].pas[i] : NULL;
        const bool neuve = nb[p] && tenues[p] != MV.tenues[p] && nb[p] >= MV.nb[p];
        vieillir(&N->age, vieux);
        if (s)
        {
            MV.force[p] = s->vel;
            MV.longueur[p] = s->duree;
            MV.arme[p] = N->age < PAS(0.4) ? 0 : 4;
            if (!MV.arme[p])            // sa note est déjà là : il ne manquait que sa force
            {
                N->force = s->vel;
                N->longueur = s->duree;
            }
        }
        if (MV.arme[p])
            MV.arme[p]--;
        const bool la_meme = MV.arme[p] == 1 && nb[p] && !neuve;
        if (la_meme || (neuve && N->age >= PAS(0.4)))
        {
            N->age = 0;
            N->force = MV.arme[p] ? MV.force[p] : 100;
            N->longueur = MV.arme[p] ? MV.longueur[p] : 1;
            MV.arme[p] = 0;
        }
        if (nb[p])
            N->note = grave[p];
        N->tenue = nb[p] > 0;
        MV.pas[p] = i;
        MV.tenues[p] = tenues[p];
        MV.nb[p] = nb[p];
        // Son niveau : la force de sa note, à son volume, tant qu'elle est tenue ; puis elle s'éteint en deux pas.
        const int fort = N->force * 2 * P->pistes[p].patch.p[P_VOLUME] / 127;
        M->niveau[p] = (uint8_t)borner(N->tenue ? fort : N->age >= JAMAIS ? 0 : fort * decroit(N->age / 2) / 256 * 3 / 4, 0, 255);
    }

    // La batterie : le dernier coup de chaque fût, et dans combien de temps vient le suivant
    const batterie_t *b = &P->batterie;
    const int i = seq_pas(PISTE_BATTERIE);
    int haut = 0;
    for (int f = 0; f < NB_FUTS; f++)
    {
        coup_t *c = &M->coup[f];
        const bool frappe = synthe_frappe_en_cours(f), nouveau = joue && i >= 0 && i != MV.pas[NB_PISTES];
        vieillir(&c->age, vieux);
        const bool son_pas = nouveau && b->pas[f][i].on, roule = nouveau && f == FUT_CAISSE && U.geste[GESTE_ROULEMENT];
        if (frappe && (son_pas || roule || !MV.frappe[f]))
        {
            c->age = 0;
            c->force = son_pas ? b->pas[f][i].vel : 100;
        }
        MV.frappe[f] = frappe;
        c->dans = JAMAIS;
        c->prochaine = 0;
        if (joue && i >= 0 && sonne_encore(COUPURE_FUT + f) && !b->muet)
            for (int k = 1; k <= b->longueur; k++)
            {
                const pas_t *s = &b->pas[f][(i + k) % b->longueur];
                if (!s->on)
                    continue;
                c->dans = k * 256 - (int32_t)(M->position & 255);
                c->prochaine = s->vel;
                break;
            }
        if (frappe && c->age < JAMAIS)
            haut = maxi(haut, c->force * 2 * decroit(c->age / 2) / 256);
    }
    MV.pas[NB_PISTES] = i;
    M->niveau[NB_PISTES] = (uint8_t)borner(haut * b->volume / 127, 0, 255);
}

// Où en est une piste dans son motif (4 : la batterie), en 1/256 de pas ; -1 à l'arrêt. Le swing retarde les pas impairs : jusqu'à ce
// qu'on l'entende, la lecture attend au bout du pas d'avant.
static int32_t place_de(int cible)
{
    const int i = seq_pas(cible), l = borner(cible == PISTE_BATTERIE ? P->batterie.longueur : P->pistes[cible].longueur, 1, PAS_MAX);
    if (i < 0)
        return -1;
    const uint32_t t = seq_impulsion() ? seq_impulsion() - 1 : 0;       // la dernière impulsion passée
    const bool attend = l > 1 && (t / TICKS_PAS) % (uint32_t)l == (uint32_t)((i + 1) % l);
    return PAS(i) + (attend ? 255 : (int32_t)(t % TICKS_PAS * 256 / TICKS_PAS));
}

static void oublier_musique(void)
{
    memset(&MUSIQUE, 0, sizeof(MUSIQUE));
    memset(&MV, 0, sizeof(MV));
    for (int p = 0; p < NB_PISTES; p++)
        MUSIQUE.note[p].age = JAMAIS;
    for (int f = 0; f < NB_FUTS; f++)
        MUSIQUE.coup[f].age = MUSIQUE.coup[f].dans = JAMAIS;
    for (int p = 0; p <= NB_PISTES; p++)
        MV.pas[p] = -1;
}
