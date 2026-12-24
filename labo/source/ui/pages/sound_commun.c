// TakoTakt Lab : ce que se partagent les pages de SOUND de la fiche L14
// (sound_commun.h). Pas de page ici.

#include <stdio.h>
#include <string.h>

#include "modele/phrase.h"
#include "moteur/moteur.h"
#include "ui/pages.h"
#include "ui/pages/sound_commun.h"

// Les familles des sons d'usine

const char *const FAMILLES_USINE[NB_FAMILLES_USINE] = { "PADS", "BASS", "KEYS", "LEADS", "BELLS", "PERC", "FX" };

static const char *const PREMIERS[NB_FAMILLES_USINE] =
{
    "Pad chaud", "Basse ronde", "Pluck", "Lead carré", "Verre", "Kick", "Souffle",
};

int usine_debut(int famille)
{
    return prereglage_nomme(PREMIERS[famille]);
}

int usine_nb(int famille)
{
    int fin = famille + 1 < NB_FAMILLES_USINE ? usine_debut(famille + 1) : NB_PREREGLAGES;
    return fin - usine_debut(famille);
}

int usine_famille(int prereglage)
{
    int f = 0;
    while (f + 1 < NB_FAMILLES_USINE && usine_debut(f + 1) <= prereglage)
        f++;
    return f;
}

// Le son qu'on vient de charger se fait entendre

#define APERCU_IMAGES 45
#define NB_NOTES 3
// L'accord d'essai (modele/phrase.c) : la mineur.
static const uint8_t NOTES[NB_NOTES] = { 57, 60, 64 };
static int reste;       // les images avant de lâcher, 0 : rien ne joue

static void lacher(void)
{
    // La note que la phrase tient ne se lâche pas avec l'aperçu.
    for (int i = 0; i < NB_NOTES; i++)
        if (!(phrase_joue() && NOTES[i] == NOTES[0]))
            labo_note_off(NOTES[i]);
}

void apercu_jouer(void)
{
    apercu_fin();
    if (phrase_joue() || phrase_essai_tenu())
        return;
    for (int i = 0; i < NB_NOTES; i++)
        labo_note_on(NOTES[i], son_valeur(R_PLAY_VELOCITY));
    reste = APERCU_IMAGES;
}

void apercu_tache(void)
{
    if (!reste)
        return;
    // Y vient d'être tenu : les mêmes notes sont à lui, il les lâchera.
    if (phrase_essai_tenu())
        reste = 0;
    else if (--reste == 0)
        lacher();
}

void apercu_fin(void)
{
    if (reste && !phrase_essai_tenu())
        lacher();
    reste = 0;
}

// Charger, après la question

static son_t attendu;
static char attendue_ligne[NOM_MAX + 16];

static void suite(void)
{
    son_garder_play(&attendu);
    son_charger(&attendu, attendue_ligne);
    apercu_jouer();
}

void charger_demande(const son_t *s, const char *quoi, const char *ligne)
{
    attendu = *s;
    snprintf(attendue_ligne, sizeof(attendue_ligne), "%s", ligne);
    sound_perdre(quoi, suite);
}

// En capitales

void en_capitales(char *dest, size_t n, const char *src)
{
    size_t k = 0;
    for (const unsigned char *t = (const unsigned char *)src; *t; )
    {
        unsigned char car[4] = { 0 };
        int l = *t < 0x80 ? 1 : *t < 0xE0 ? 2 : *t < 0xF0 ? 3 : 4;
        for (int i = 0; i < l; i++)
        {
            if (!t[i])
                l = i;          // un caractère coupé : on s'arrête à sa place
            else
                car[i] = t[i];
        }
        if (l == 1 && car[0] >= 'a' && car[0] <= 'z')
            car[0] -= 32;
        else if (l == 2 && car[0] == 0xC3 && car[1] >= 0xA0 && car[1] <= 0xBE && car[1] != 0xB7)
            car[1] -= 32;       // é, è, à, ç…
        else if (l == 2 && car[0] == 0xC5 && car[1] == 0x93)
            car[1] = 0x92;      // œ
        if (l < 1 || k + (size_t)l >= n)
            break;
        memcpy(dest + k, car, (size_t)l);
        k += (size_t)l;
        t += l;
    }
    dest[k] = 0;
}
