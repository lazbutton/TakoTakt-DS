// SPDX-License-Identifier: Zlib
//
// Copyright (C) 2005 Michael Noland (joat)
// Copyright (C) 2005 Jason Rogers (Dovoto)
// Copyright (C) 2005-2015 Dave Murphy (WinterMute)
// Copyright (C) 2023 Antonio Niño Díaz
//
// Modifié pour TakoTakt Lab : l'ARM7 tout fait de BlocksDS avec maxmod
// (arm7_maxmod.elf, le modèle rom_combined du kit), et deux choses de plus.
//
// 1. Le gain du micro. libnds l'allume toujours au plus fort (160 fois) ;
//    l'ARM9 en choisit un des quatre (commandes.h).
//
// 2. Le stylet pendant que le micro est ouvert. Le micro et l'écran tactile
//    sont la même puce, au bout du même fil : libnds lit le stylet d'une
//    traite, interruptions coupées, 55 octets à 2 MHz, soit plus de 210 µs, à
//    chaque image où il est posé. Le micro prend une trame toutes les 61 µs :
//    il en perdrait trois ou quatre soixante fois par seconde (un
//    grésillement, et une prise 20 centièmes trop haute), juste quand on
//    tient le bouton d'enregistrement au stylet. (Compté dans le code de
//    libnds, pas mesuré.) Ici, la position se lit une fois, quand le stylet se
//    pose, une mesure à la fois (3 octets, 12 µs) ; ensuite on ne regarde que
//    s'il est encore là, ce qui ne prend rien au fil. Tant que le micro est
//    ouvert, un stylet qui glisse ne bouge donc pas.

#include <nds.h>
#include <nds/fifomessages.h>
#include <maxmod7.h>
#include "../commandes.h"

static volatile bool fini;

static volatile bool micro_ouvert;      // l'ARM9 l'a dit
static volatile bool notre_stylet;      // c'est nous qui lisons les touches

static void bouton_marche(void) { fini = true; }

static void commande(u32 valeur, void *donnee)
{
    (void)donnee;
    if (valeur & LABO_MICRO_OUVERT)
    {
        micSetAmp(PM_AMP_ON, valeur & 3);
        micro_ouvert = true;
    }
    else if (valeur & LABO_MICRO_FERME)
    {
        micro_ouvert = false;
    }
}

// ---------------------------------------------------------------------------
// Le stylet, micro ouvert

static touchPosition position;
static int pose;            // images depuis que le stylet est posé (0 : levé)
static int leve;            // images où il ne se voit plus, avant de le dire levé

// La mesure du milieu de cinq. tscRead ne coupe les interruptions que le
// temps d'une seule : le micro passe entre deux.
static u16 mesurer(u32 quoi)
{
    u16 m[5];
    for (int i = 0; i < 5; i++)
    {
        u16 v = tscRead(quoi);
        int k = i;
        for (; k > 0 && m[k - 1] > v; k--)
            m[k] = m[k - 1];
        m[k] = v;
    }
    return m[2];
}

// Ce que fait inputGetAndSend de libnds, dans le même message.
static void saisir(void)
{
    if (tscTouchPenDown())
    {
        leve = 0;
        // La première image, le contact tremble : on la laisse passer.
        if (pose < 3 && ++pose == 2)
        {
            position.rawx = mesurer(TSC_MEASURE_X);
            position.rawy = mesurer(TSC_MEASURE_Y);
            position.z1 = tscRead(TSC_MEASURE_Z1);
            position.z2 = tscRead(TSC_MEASURE_Z2);
            touchApplyCalibration(position.rawx, position.rawy, &position.px, &position.py);
        }
    }
    else if (pose && ++leve == 2)
    {
        pose = 0;
    }

    FifoMessage message = { 0 };
    message.type = SYS_INPUT_MESSAGE;
    message.SystemInput.keys = REG_KEYXY | KEYXY_TOUCH;     // levé, sans position, comme libnds
    if (pose >= 2)
    {
        message.SystemInput.touch = position;
        message.SystemInput.keys &= ~KEYXY_TOUCH;
    }
    fifoSendDatamsg(FIFO_SYSTEM, sizeof message, (void *)&message);
}

// Le micro ouvert, c'est nous ; fermé, libnds, mais pas avant que le stylet se
// lève : au passage, il croirait qu'il vient de se poser et toucherait une
// seconde fois. À l'aller, un stylet déjà posé le reste. Sur une DSi en mode
// DSi (une autre puce) et l'écran fermé (la veille) : libnds toujours.
static void choisir_stylet(void)
{
    bool libnds = isDSiMode() || (REG_KEYXY & KEYXY_LID);
    if (!notre_stylet && micro_ouvert && !libnds)
    {
        pose = tscTouchPenDown() ? 1 : 0;
        leve = 0;
        notre_stylet = true;
    }
    else if (notre_stylet && (libnds || (!micro_ouvert && !pose)))
    {
        notre_stylet = false;
    }
}

static void image(void)
{
    if (!notre_stylet)
        inputGetAndSend();
}

// ---------------------------------------------------------------------------

int main(void)
{
    enableSound();
    readUserSettings();         // le nom, le calibrage du stylet
    ledBlink(LED_ALWAYS_ON);
    touchInit();

    irqInit();
    fifoInit();
    installSoundFIFO();
    installSystemFIFO();        // la veille, la carte, la mémoire de la console
    if (isDSiMode())
        installCameraFIFO();
    mmInstall(FIFO_MAXMOD);     // prend TIMER0 ; le micro, TIMER1
    fifoSetValue32Handler(CANAL_LABO, commande, 0);

    setPowerButtonCB(bouton_marche);
    initClockIRQTimer(LIBNDS_DEFAULT_TIMER_RTC);
    irqSet(IRQ_VBLANK, image);
    irqEnable(IRQ_VBLANK);

    fifoSendValue32(CANAL_LABO, LABO_ARM7_LA);

    while (!fini)
    {
        const uint16_t quitter = KEY_SELECT | KEY_START | KEY_L | KEY_R;
        if ((~REG_KEYINPUT & quitter) == quitter)
            fini = true;
        swiWaitForVBlank();
        choisir_stylet();
        if (notre_stylet)
            saisir();     // hors interruption : le micro passe
    }
    return 0;
}
