// Où passe le temps : make MESURE=2 PAGE=… PROFIL=1, ou make -C banc PROFIL=1 ; puis outils/profil.sh, qui le fait. Un compteur de la DS
// (TIMER3, libre : le Wi-Fi est éteint) relève trois mille fois par seconde l'adresse où en est le processeur, et celle où il reviendra ; à la
// fin, tout part au journal de l'émulateur. PROFIL=2 : avec PAGE=9, seulement les images qui suivent un changement de page. Le son compte aussi.
#ifdef MESURE_PROFIL
#include <nds.h>
#include <stdio.h>
#include <stdlib.h>
#define PROFIL_MAX 60000
extern uint8_t __sp_irq[];              // le haut de la pile des interruptions : le BIOS y pose d'abord l'adresse de retour
extern uint16_t ecrans_bandes[2][24];   // (ecrans.c) combien de fois chaque bande est partie
static uint32_t (*profil_releves)[2];
static volatile uint32_t profil_n;
static volatile bool profil_vu;         // ce qui suit compte

__attribute__((target("arm"), noinline)) static void profil_top(void)
{
    if (!profil_vu || profil_n >= PROFIL_MAX)
        return;
    // le registre de retour du programme interrompu : celui du mode système
    register uint32_t avant __asm__("r2"), retour __asm__("r3");
    __asm__ volatile("mrs r2, cpsr\n msr cpsr_c, #0x9f\n mov r3, lr\n msr cpsr_c, r2" : "=r"(avant), "=r"(retour));
    (void)avant;
    profil_releves[profil_n][1] = retour;
    profil_releves[profil_n][0] = *(const volatile uint32_t *)((uint32_t)__sp_irq - 4) - 4;
    profil_n++;
}

static void profil_debut(void)
{
    profil_releves = malloc(PROFIL_MAX * sizeof(*profil_releves));
    if (profil_releves)
        timerStart(3, ClockDivider_64, TIMER_FREQ_64(3001), profil_top);
}

static void profil_fin(void)
{
    profil_vu = false;
    timerStop(3);
    for (int e = 0; e < 2; e++)
    {
        fprintf(stderr, "Envoye, %s :", e ? "bas" : "haut");
        for (int b = 0; b < 24; b++)
            fprintf(stderr, " %u", (unsigned)ecrans_bandes[e][b]);
        fprintf(stderr, "\n");
    }
    for (uint32_t i = 0; i < profil_n; i++)
        fprintf(stderr, "P %x %x\n", (unsigned)profil_releves[i][0], (unsigned)profil_releves[i][1]);
    fprintf(stderr, "Fini.\n");
}

// Dans la ROM, à chaque image (`vu` : ce qui suit compte) : cinq secondes pour se poser, puis dix-huit.
static inline void profil_image(uint32_t ms, bool vu)
{
    static uint32_t depart;
    static bool fini;
    if (!depart)
    {
        depart = ms + 5000;
        profil_debut();
    }
    profil_vu = !fini && (int32_t)(ms - depart) > 0 && vu;
    if (fini || (int32_t)(ms - depart) < 18000)
        return;
    fini = true;
    profil_fin();
}
#endif
