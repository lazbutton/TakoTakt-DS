// Où passe le temps : make MESURE=2 PAGE=… PROFIL=1, puis outils/profil.sh. Un compteur de la DS (TIMER3, libre : le Wi-Fi est éteint)
// relève trois mille fois par seconde l'adresse où en est le processeur ; à la fin, tout part au journal de l'émulateur. PROFIL=2 : avec
// PAGE=9, seulement pendant les images qui suivent un changement de page. Le son compte aussi ; l'attente n'est pas du travail.
#ifdef MESURE_PROFIL
#define PROFIL_GRAIN 4                  // seize octets de code par case
#define PROFIL_CASES (640 * 1024 >> PROFIL_GRAIN)
extern uint8_t __sp_irq[];              // le haut de la pile des interruptions : le BIOS y pose d'abord l'adresse de retour
static uint16_t PROFIL_N[PROFIL_CASES], PROFIL_R[32768 >> PROFIL_GRAIN];
static volatile bool profil_vu;
static uint32_t profil_tout;

static void profil_top(void)
{
    if (!profil_vu)
        return;
    const uint32_t pc = *(const volatile uint32_t *)((uint32_t)__sp_irq - 4) - 4, a = pc - 0x02000000u, r = pc & 0x7fff;
    profil_tout++;
    if (a >> PROFIL_GRAIN < PROFIL_CASES)
        PROFIL_N[a >> PROFIL_GRAIN]++;
    else if (pc >= 0x01000000u && pc < 0x02000000u)
        PROFIL_R[r >> PROFIL_GRAIN]++;
}

static void profil_image(bool vu)       // à chaque image ; `vu` : ce qui suit compte
{
    static uint32_t depart;
    static bool fini;
    const uint32_t ms = horloge_ms();
    if (!depart)
    {
        depart = ms + 5000;
        timerStart(3, ClockDivider_64, TIMER_FREQ_64(3001), profil_top);
    }
    profil_vu = !fini && (int32_t)(ms - depart) > 0 && vu;
    if (fini || (int32_t)(ms - depart) < 18000)
        return;
    fini = true;
    profil_vu = false;
    timerStop(3);
    fprintf(stderr, "Profil : %u\n", (unsigned)profil_tout);
    extern uint16_t ecrans_bandes[2][24];
    for (int e = 0; e < 2; e++)
    {
        fprintf(stderr, "Envoye, %s :", e == HAUT ? "haut" : "bas");
        for (int b = 0; b < 24; b++)
            fprintf(stderr, " %u", (unsigned)ecrans_bandes[e][b]);
        fprintf(stderr, "\n");
    }
    for (int i = 0; i < PROFIL_CASES; i++)
        if (PROFIL_N[i])
            fprintf(stderr, "P %x %u\n", (unsigned)(0x02000000u + ((unsigned)i << PROFIL_GRAIN)), PROFIL_N[i]);
    for (int i = 0; i < (int)(sizeof(PROFIL_R) / 2); i++)
        if (PROFIL_R[i])
            fprintf(stderr, "P %x %u\n", (unsigned)(0x01ff0000u + ((unsigned)i << PROFIL_GRAIN)), PROFIL_R[i]);
    fprintf(stderr, "Fini.\n");
}
#endif
