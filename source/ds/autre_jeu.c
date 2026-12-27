// TakoTakt : passer d'un jeu à l'autre sur la DS (autre_jeu.h).
//
// Lancer une ROM depuis une autre, c'est refaire ce que fait le menu d'une
// carte : mettre les deux programmes de la ROM (celui de l'ARM9, celui de
// l'ARM7) à leur place, et y envoyer les deux processeurs.
//
//   1. La ROM se lit en entier dans une mémoire réservée, ses deux programmes
//      à la suite. Tant qu'on en est là, rien n'a changé : on peut renoncer.
//   2. Le pilote de la carte (DLDI) : le menu l'a mis dans la ROM qui tourne en
//      la lançant ; l'autre, lue sur la carte, n'a que l'emplacement. On lui
//      donne le nôtre, ses adresses refaites.
//   3. L'ARM7 redémarre par la voie de libnds (resetARM7, celle d'exit) sur un
//      petit programme à nous (saut7) : il fait taire ce que l'ancien laissait
//      en route, met le nouveau à sa place et y va.
//   4. L'ARM9 fait de même (saut9), d'un endroit que le nouveau ne recouvre pas.
//
// Le démarrage de la ROM (crt0) fait le reste, comme au sortir du menu : la
// mémoire rapide, les écrans, l'attente des deux processeurs l'un pour l'autre.
//
// La carte de la mémoire principale pendant le saut :
//
//   0x02000000   l'ARM9 de l'autre ROM (par-dessus celle qui tourne)
//   …            la mémoire réservée : les deux programmes lus
//   0x02380000   l'ARM7 de l'autre ROM (HAUT_LIBRE : la réserve s'arrête avant)
//   0x023E0000   les deux sauts, leur table, le chemin de la ROM (SAUT)
//   0x023F4000   de quoi revenir au menu, si le lanceur l'a mis : on n'y touche pas
//
// Rien ici ne se sert d'une adresse de l'autre ROM : elle peut être d'une autre
// version. La recherche et l'en-tête s'essaient sur le Mac (essais/carte.c).

#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>

#include <fat.h>
#include <nds.h>
#ifdef ARM9
#include <nds/arm9/dldi.h>
#endif

#include "../coeur/synthe.h"
#include "autre_jeu.h"
#ifdef ESSAI_SAUTS
#include "plateforme.h"
#endif

#define RAM_DEBUT 0x02000000u
#define HAUT_LIBRE 0x02380000u
#define SAUT 0x023E0000u

// ---------------------------------------------------------------------------
// Trouver la ROM

static bool est_un_fichier(const char *chemin)
{
    struct stat st;
    return stat(chemin, &st) == 0 && S_ISREG(st.st_mode);
}

static bool essayer(char chemin[AUTRE_CHEMIN], const char *racine, const char *dossier, const char *rom)
{
    int n = snprintf(chemin, AUTRE_CHEMIN, "%s%s%s%s", racine, dossier, dossier[0] ? "/" : "", rom);
    return n > 0 && n < AUTRE_CHEMIN && est_un_fichier(chemin);
}

// Le chemin de la ROM qui tourne (« fat:/Games/takotakt.nds ») ; NULL : son
// lanceur ne l'a pas dit.
static const char *la_mienne(void)
{
#ifdef ARM9
    const struct __argv *a = __system_argv;
    if (a->argvMagic == ARGV_MAGIC && a->argc > 0 && a->argv && a->argv[0] && strchr(a->argv[0], '/'))
        return a->argv[0];
#endif
    return NULL;
}

bool autre_jeu_trouver(const char *rom, char chemin[AUTRE_CHEMIN])
{
    const char *racine = fatGetDefaultDrive();
    const char *ici = la_mienne();
    if (ici)
    {
        int n = snprintf(chemin, AUTRE_CHEMIN, "%.*s/%s", (int)(strrchr(ici, '/') - ici), ici, rom);
        if (n > 0 && n < AUTRE_CHEMIN && est_un_fichier(chemin))
            return true;
    }
    if (!racine)
        return false;
    if (essayer(chemin, racine, "", rom))
        return true;
    DIR *d = opendir(racine);
    if (!d)
        return false;
    bool la = false;
    struct dirent *e;
    // Un « . » en tête : « . », « .. », et ce que le Mac laisse sur une carte.
    while (!la && (e = readdir(d)) != NULL)
        la = e->d_name[0] != '.' && e->d_type != DT_REG && essayer(chemin, racine, e->d_name, rom);
    closedir(d);
    return la;
}

// ---------------------------------------------------------------------------
// L'en-tête

static uint32_t lire32(const uint8_t *o)
{
    return (uint32_t)o[0] | (uint32_t)o[1] << 8 | (uint32_t)o[2] << 16 | (uint32_t)o[3] << 24;
}

// Celle du BIOS (swiCRC16) : une ROM dit en 0x15E celle de ce qui précède.
static uint16_t crc16(const uint8_t *o, int n)
{
    uint32_t c = 0xFFFF;
    while (n-- > 0)
    {
        c ^= *o++;
        for (int k = 0; k < 8; k++)
            c = c & 1 ? c >> 1 ^ 0xA001 : c >> 1;
    }
    return (uint16_t)c;
}

static bool programme(const uint8_t *o, uint32_t taille, uint32_t debut, uint32_t fin, rom_programme_t *p)
{
    *p = (rom_programme_t){ .place = lire32(o), .entree = lire32(o + 4), .vers = lire32(o + 8), .octets = lire32(o + 12) };
    return p->place >= ROM_ENTETE && p->octets && p->octets <= taille && p->place <= taille - p->octets
           && !(p->vers & 3) && p->vers >= debut && p->vers < fin && p->octets <= fin - p->vers
           && p->entree >= p->vers && p->entree - p->vers < p->octets;
}

bool autre_jeu_entete(const uint8_t entete[ROM_ENTETE], uint32_t taille, rom_programme_t *arm9, rom_programme_t *arm7)
{
    if (taille < ROM_ENTETE || (entete[0x15E] | entete[0x15F] << 8) != crc16(entete, 0x15E))
        return false;
    return programme(entete + 0x20, taille, RAM_DEBUT, HAUT_LIBRE, arm9)
           && programme(entete + 0x30, taille, HAUT_LIBRE, SAUT, arm7);
}

// ---------------------------------------------------------------------------
// Partir : la DS

#ifdef ARM9

// Un petit programme par processeur, copié à SAUT : du code qui ne dépend pas de
// l'endroit où il est, sans pile ni mémoire à lui. Les instructions de l'ARM7
// seulement, pour les deux.
//
// saut9(r0 : { de, vers, octets, entrée }) : la mémoire rapide et le cache
// éteints (les valeurs du BIOS à la mise en marche), par paquets de 32 octets.
// La copie monte et va vers le bas : la source peut recouvrir la fin de la
// destination.
//
// saut7 : pas d'argument, sa table est derrière lui (SAUT7_TABLE). Il coupe les
// interruptions, les DMA, les compteurs, les seize voies du son et ses deux
// captures, et la radio (le Lab n'a pas de Wi-Fi ; TakoTakt DS la rallume).
__asm__(
    ".pushsection .rodata.sauts, \"a\", %progbits\n"
    ".balign 4\n"
    ".arm\n"
    "saut9:\n"
    "    mov   r1, #0x2000\n"
    "    orr   r1, r1, #0x78\n"
    "    mcr   p15, 0, r1, c1, c0, 0\n"
    "    mov   r1, #0\n"
    "    mcr   p15, 0, r1, c7, c5, 0\n"
    "    mcr   p15, 0, r1, c7, c6, 0\n"
    "    mcr   p15, 0, r1, c7, c10, 4\n"
    "    ldmia r0, {r0-r3}\n"
    "1:  ldmia r0!, {r4-r11}\n"
    "    stmia r1!, {r4-r11}\n"
    "    subs  r2, r2, #32\n"
    "    bgt   1b\n"
    "    bx    r3\n"
    "saut9_fin:\n"
    "saut7:\n"
    "    mov   r12, #0x04000000\n"
    "    mov   r0, #0\n"
    "    str   r0, [r12, #0x208]\n"         // IME
    "    str   r0, [r12, #0x210]\n"         // IE
    "    mvn   r1, #0\n"
    "    str   r1, [r12, #0x214]\n"         // IF
    "    str   r0, [r12, #0xB8]\n"          // les quatre DMA
    "    str   r0, [r12, #0xC4]\n"
    "    str   r0, [r12, #0xD0]\n"
    "    str   r0, [r12, #0xDC]\n"
    "    str   r0, [r12, #0x100]\n"         // les quatre compteurs
    "    str   r0, [r12, #0x104]\n"
    "    str   r0, [r12, #0x108]\n"
    "    str   r0, [r12, #0x10C]\n"
    "    add   r1, r12, #0x400\n"           // les voies du son
    "    mov   r2, #16\n"
    "1:  str   r0, [r1], #16\n"
    "    subs  r2, r2, #1\n"
    "    bne   1b\n"
    "    strh  r0, [r1, #8]\n"              // 0x04000508 : les captures
    "    add   r1, r12, #0x300\n"
    "    mov   r2, #1\n"
    "    strh  r2, [r1, #4]\n"              // 0x04000304 : le son, pas la radio
    "    adr   r0, saut7_table\n"
    "    ldmia r0, {r0-r3}\n"
    "1:  ldmia r0!, {r4-r11}\n"
    "    stmia r1!, {r4-r11}\n"
    "    subs  r2, r2, #32\n"
    "    bgt   1b\n"
    "    bx    r3\n"
    "saut7_table:\n"
    "    .word 0, 0, 0, 0\n"
    "saut7_fin:\n"
    ".popsection\n");
extern const uint32_t saut9[], saut9_fin[], saut7[], saut7_table[], saut7_fin[];

#define SAUT9 ((uint32_t *)SAUT)                    // la table de saut9, puis son code
#define SAUT7 ((uint32_t *)(SAUT + 0x200))
#define SAUT_CHEMIN ((char *)(SAUT + 0x400))
#define PAQUET 32u
#define MORCEAU 8192u           // ce qui se lit entre deux remplissages du son

static struct
{
    uint8_t *lu;                // l'ARM9 puis l'ARM7, chacun arrondi à 32 octets ; NULL : rien de prêt
    rom_programme_t p9, p7;
    uint8_t entete[ROM_ENTETE];
    char chemin[AUTRE_CHEMIN];
} A;

static uint32_t arrondi(uint32_t n)
{
    return (n + PAQUET - 1) & ~(PAQUET - 1);
}

bool autre_jeu_ici(void)
{
    return !isDSiMode();
}

static bool lire(FILE *f, uint32_t place, uint8_t *vers, uint32_t octets)
{
    if (fseek(f, (long)place, SEEK_SET) != 0)
        return false;
    while (octets)
    {
        uint32_t n = octets < MORCEAU ? octets : MORCEAU;
        if (fread(vers, 1, n, f) != n)
            return false;
        vers += n;
        octets -= n;
        if (synthe_attente)
            synthe_attente();
    }
    return true;
}

// Notre pilote dans l'emplacement que l'autre ROM lui garde. Le pilote d'une
// carte dit la place qu'il prend, la ROM celle qu'elle a (2 à la puissance…).
static bool donner_pilote(uint8_t *arm9, const rom_programme_t *p)
{
    const DLDI_INTERFACE *nous = io_dldi_data;
    if (!dldiIsValid(nous))
        return false;
    for (uint32_t i = 0; i + sizeof(DLDI_INTERFACE) <= p->octets; i += 4)
    {
        DLDI_INTERFACE *la = (DLDI_INTERFACE *)(arm9 + i);
        if (!dldiIsValid(la))
            continue;
        const uint8_t place = la->allocatedSize;
        const uint32_t octets = 1u << nous->driverSize;
        if (nous->driverSize > place || i + octets > p->octets)
            return false;
        memcpy(la, nous, octets);
        la->allocatedSize = place;
        dldiRelocate(la, (void *)(p->vers + i));
        return true;
    }
    return false;
}

void autre_jeu_oublier(void)
{
    free(A.lu);
    A.lu = NULL;
}

int autre_jeu_charger(const char *chemin)
{
#ifdef ESSAI_SAUTS
    const uint32_t t0 = horloge_ms();
#endif
    autre_jeu_oublier();
    FILE *f = fopen(chemin, "rb");
    if (!f)
        return AUTRE_ILLISIBLE;
    int r = AUTRE_ILLISIBLE;
    if (fread(A.entete, 1, ROM_ENTETE, f) == ROM_ENTETE && fseek(f, 0, SEEK_END) == 0
        && autre_jeu_entete(A.entete, (uint32_t)ftell(f), &A.p9, &A.p7))
    {
        const uint32_t n9 = arrondi(A.p9.octets), n7 = arrondi(A.p7.octets);
        A.lu = aligned_alloc(PAQUET, n9 + n7);
        // La réserve doit finir avant l'ARM7 de l'autre ROM : le tas monte jusque-là
        // quand il est presque plein.
        if (!A.lu || (uint32_t)A.lu + n9 + n7 > HAUT_LIBRE)
            r = AUTRE_MEMOIRE;
        else if (lire(f, A.p9.place, A.lu, A.p9.octets) && lire(f, A.p7.place, A.lu + n9, A.p7.octets)
                 && donner_pilote(A.lu, &A.p9))
            r = AUTRE_PRET;
    }
    fclose(f);
#ifdef ESSAI_SAUTS
    fprintf(stderr, "  lue en %u ms (%d), a %08X ; le tas : %08X a %08X\n", (unsigned)(horloge_ms() - t0), r,
            (unsigned)A.lu, (unsigned)getHeapStart(), (unsigned)getHeapEnd());
#endif
    if (r != AUTRE_PRET)
        autre_jeu_oublier();
    snprintf(A.chemin, sizeof(A.chemin), "%s", chemin);
    return r;
}

void autre_jeu_partir(void)
{
    if (!A.lu)
        return;
    // Ce que l'ARM7 a encore à lire dans la file part d'abord : resetARM7 y écrit
    // sans regarder s'il reste de la place.
    for (int i = 0; i < 1000000 && !(REG_IPC_FIFO_CR & IPC_FIFO_SEND_EMPTY); i++)
        ;
    REG_IME = 0;
    REG_IE = 0;
    for (int i = 0; i < 4; i++)
    {
        DMA_CR(i) = 0;
        TIMER_CR(i) = 0;
    }

    // Ce qu'un lanceur laisse à la ROM : son en-tête, et son chemin (argv). Le
    // démarrage recopie le chemin chez lui avant de s'en servir.
    memcpy((void *)__NDSHeader, A.entete, 0x170);
    strcpy(SAUT_CHEMIN, A.chemin);
    memset(__system_argv, 0, sizeof(*__system_argv));
    __system_argv->argvMagic = ARGV_MAGIC;
    __system_argv->commandLine = SAUT_CHEMIN;
    __system_argv->length = (int)strlen(A.chemin) + 1;

    const uint32_t n9 = arrondi(A.p9.octets), n7 = arrondi(A.p7.octets);
    uint32_t *code9 = SAUT9 + 4;
    memcpy(SAUT9, (const uint32_t[4]){ (uint32_t)A.lu, A.p9.vers, n9, A.p9.entree }, 16);
    memcpy(code9, saut9, (size_t)((const uint8_t *)saut9_fin - (const uint8_t *)saut9));
    memcpy(SAUT7, saut7, (size_t)((const uint8_t *)saut7_fin - (const uint8_t *)saut7));
    memcpy(SAUT7 + (saut7_table - saut7), (const uint32_t[4]){ (uint32_t)A.lu + n9, A.p7.vers, n7, A.p7.entree }, 16);
    DC_FlushAll();
    IC_InvalidateAll();

    resetARM7((uint32_t)SAUT7);
    REG_IF = ~0u;
    register uint32_t *table __asm__("r0") = SAUT9;
    __asm__ volatile("bx %1" : : "r"(table), "r"(code9));
    __builtin_unreachable();
}

#else

// Ailleurs (l'iPhone, la 3DS, le Mac des essais) : une seule ROM, ou deux jeux
// que la coque échange.
bool autre_jeu_ici(void)
{
    return false;
}

int autre_jeu_charger(const char *chemin)
{
    (void)chemin;
    return AUTRE_ILLISIBLE;
}

void autre_jeu_oublier(void)
{
}

void autre_jeu_partir(void)
{
}

#endif
