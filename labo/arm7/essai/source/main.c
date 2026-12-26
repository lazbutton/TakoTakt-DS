// La ROM d'essai du micro : un écran de texte, pas une page du Lab. Elle sert
// à entendre le vrai micro et à lire les chiffres dont dépendent les seuils de
// prise.c (le souffle, le zéro du convertisseur, le temps de chaque étape).
//
//   A ou le stylet, tenus   enregistrer (Hold), ou armer (Sound) ; micro fermé
//                           (après une prise) : le rouvrir, puis recommencer
//   B                       écouter ce qui est gardé ; Y : la boucle ; X : se taire
//   L, R                    le gain            SELECT   Hold / Sound
//   haut, bas               2, 4 ou 8 s

#include <nds.h>
#include <stdio.h>
#include "../../../source/ds/micro.h"

static int16_t pcm[PRISE_TRAMES_MAX] __attribute__((aligned(32)));
static int16_t queue[PRISE_TRAMES_MAX / 4];
static prise_t prise;
static int secondes = 4;
static depart_t depart = DEPART_TENU;
static bool prete;                  // une prise est traitée
static uint32_t etape_max, total;   // µs

static void traiter(void)
{
    const capture_t *c = micro_capture();
    prise_commencer(&prise, pcm, c->nb, depart);
    etape_max = total = 0;
    for (bool encore = true; encore;)
    {
        cpuStartTiming(0);
        encore = prise_avancer(&prise);
        uint32_t us = timerTicks2usec(cpuEndTiming());
        if (us > etape_max)
            etape_max = us;
        total += us;
    }
    prete = true;
}

// La boucle, fondu compris, jouée par le canal de la DS (un multiple de
// quatre octets : deux trames).
static void jouer(bool boucle)
{
    if (!prete || prise.fin <= prise.debut)
        return;
    soundKill(0);
    const prise_boucle_t *b = &prise.boucle;
    uint32_t a = prise.fin;
    if (boucle && prise.bouclable && b->fondu <= sizeof queue / sizeof *queue)
    {
        prise_fondre(pcm, b, queue);
        for (uint32_t i = 0; i < b->fondu; i++)
            pcm[b->fin - b->fondu + i] = queue[i];
        prise.bouclable = false;    // la prise est changée : une seule fois
        a = b->fin;
    }
    else
    {
        boucle = false;
    }
    uint32_t de = boucle ? b->debut & ~1u : prise.debut & ~1u;
    DC_FlushRange(pcm, sizeof pcm);
    soundPlaySample(pcm + de, SoundFormat_16Bit, ((a - de) & ~1u) * 2, PRISE_FREQ, 100, 64, boucle, 0);
}

static void afficher(void)
{
    static const char *const etats[] = { "ecoute", "attend un son", "PREND", "finie" };
    static const char *const notes[] = {
        "Do", "Do#", "Re", "Re#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"
    };
    const capture_t *c = micro_capture();
    printf("\x1b[2J");
    printf("MICRO  %s\n", !micro_ouvert() ? "ferme (A : l'ouvrir)" : etats[c->etat]);
    if (micro_gain_reglable())
        printf("gain %d (L, R)  ", micro_gain() + 1);
    else
        printf("gain fixe  ");
    printf("%s  %d s\n\n", depart == DEPART_SON ? "Sound" : "Hold", secondes);
    printf("niveau  %3d dB%s\n", prise_db(c->crete), c->ecrete ? "  ECRETE" : "");
    for (int i = 0; i < 30; i++)
        putchar(i * 1100 < c->crete ? '=' : '.');
    printf("\nsouffle %3d dB  zero %ld\n", prise_db(c->souffle), (long)(c->continu >> 14));
    printf("pris %lu  perdues %lu\n\n", (unsigned long)c->nb, (unsigned long)micro_perdues());
    if (prete)
    {
        printf("garde %lu a %lu ms\n", (unsigned long)(prise.debut * 1000ull / PRISE_FREQ),
               (unsigned long)(prise.fin * 1000ull / PRISE_FREQ));
        printf("crete %d dB%s\n", prise_db(prise.crete), prise.vide ? "  VIDE" : "");
        printf("ecretees %lu%s\n", (unsigned long)prise.nb_ecretees, prise.trop_forte ? "  TROP FORT" : "");
        if (prise.note >= 0)
            printf("note %s%d  %+d c\n", notes[prise.note % 12], prise.note / 12 - 2, prise.centiemes);
        else
            printf("pas de note\n");
        printf("boucle %lu a %lu ms, %d %%\n", (unsigned long)(prise.boucle.debut * 1000ull / PRISE_FREQ),
               (unsigned long)(prise.boucle.fin * 1000ull / PRISE_FREQ), prise.boucle.couture);
        printf("calcul %lu ms, au pire %lu\n\n", (unsigned long)(total / 1000), (unsigned long)(etape_max / 1000));
    }
    printf("A, stylet : prendre\nB ecouter  Y boucle  X silence\nSELECT Hold/Sound  haut, bas : s");
}

int main(void)
{
    consoleDemoInit();
    soundEnable();
    micro_ouvrir();
    while (1)
    {
        swiWaitForVBlank();
        micro_avancer();
        scanKeys();
        uint32_t presse = keysDown(), lache = keysUp();

        if (presse & KEY_L)
            micro_regler_gain(micro_gain() - 1);
        if (presse & KEY_R)
            micro_regler_gain(micro_gain() + 1);
        if (presse & KEY_SELECT)
            depart = depart == DEPART_SON ? DEPART_TENU : DEPART_SON;
        if ((presse & KEY_UP) && secondes < 8)
            secondes *= 2;
        if ((presse & KEY_DOWN) && secondes > 2)
            secondes /= 2;
        if (presse & KEY_B)
        {
            micro_fermer();
            jouer(false);
        }
        if (presse & KEY_Y)
        {
            micro_fermer();
            jouer(true);
        }
        if (presse & KEY_X)
        {
            soundKill(0);
            micro_ouvrir();
        }

        capture_etat_t etat = micro_capture()->etat;
        if (presse & (KEY_A | KEY_TOUCH))
        {
            soundKill(0);
            if (etat == CAPTURE_PREND || etat == CAPTURE_ATTEND)
            {
                micro_arreter();
            }
            else if (!micro_ouvert())
            {
                micro_ouvrir();
            }
            else
            {
                prete = false;
                micro_prendre(pcm, secondes * PRISE_FREQ, depart);
            }
        }
        if ((lache & (KEY_A | KEY_TOUCH)) && depart == DEPART_TENU)
            micro_arreter();
        if (micro_capture()->etat == CAPTURE_FINIE && !prete)
        {
            micro_fermer();
            traiter();
        }
        afficher();
    }
}
