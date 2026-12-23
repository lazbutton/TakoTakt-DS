// TakoTakt DS : les captures de l'essai d'interface, en vecteurs.
//
// Prend la place de dessin.c et de png.c dans l'essai d'interface
// (outils/maquettes_iphone.py le compile ainsi, à part). Le dessin est celui
// de l'app iPhone (ios/TakoTaktDS/liste.c, qui garde ce que l'interface
// demande au dessin et le publie pour la coque) ; à chaque capture, la liste
// publiée de chaque écran est écrite dans captures/<nom>.json, en pixels de
// la DS : ce que l'app reçoit pour redessiner cet écran.

#include <stdio.h>
#include <string.h>

#include "../ios/TakoTaktDS/liste.c"

// png.c de même : son png_ecrire écrit l'image, le nôtre y ajoute les listes.
#define png_ecrire png_ecrire_px
#include "png.c"
#undef png_ecrire

#include "../source/ds/ui.h"
#include "../source/ds/ui_ids.h"

static const char *teinte(couleur_t c)
{
    static char t[4][8];
    static int k;
    k = (k + 1) & 3;
    int r = c & 31, v = (c >> 5) & 31, b = (c >> 10) & 31;
    snprintf(t[k], sizeof(t[k]), "#%02X%02X%02X", r << 3 | r >> 2, v << 3 | v >> 2, b << 3 | b >> 2);
    return t[k];
}

static void texte_json(FILE *f, const char *t)
{
    fputc('"', f);
    for (; *t; t++)
    {
        if (*t == '"' || *t == '\\')
            fputc('\\', f);
        fputc((unsigned char)*t < 32 ? ' ' : *t, f);
    }
    fputc('"', f);
}

// La liste publiée d'un écran : une ligne par élément, sa découpe devant lui
// quand elle change.
static void ecran_json(FILE *f, int e)
{
    static tako_element_t el[TAKO_ELEMENTS_MAX];
    static char textes[TAKO_TEXTES_MAX];
    uint32_t numero = 0;
    tako_etat_t etat;
    int n = tako_liste(e, &numero, el, TAKO_ELEMENTS_MAX, textes, TAKO_TEXTES_MAX, &etat);
    int cx0 = 0, cy0 = 0, cx1 = LARGEUR, cy1 = HAUTEUR;
    for (int i = 0; i < n; i++)
    {
        const tako_element_t *p = &el[i];
        if (p->cx0 != cx0 || p->cy0 != cy0 || p->cx1 != cx1 || p->cy1 != cy1)
        {
            cx0 = p->cx0;
            cy0 = p->cy0;
            cx1 = p->cx1;
            cy1 = p->cy1;
            fprintf(f, "[\"C\",%d,%d,%d,%d],\n", cx0, cy0, cx1, cy1);
        }
        // le rayon, comme le dessin le borne
        int r = p->rayon > 8 ? 8 : p->rayon;
        if (r * 2 > p->h)
            r = p->h / 2;
        if (r * 2 > p->l && p->op != TAKO_E_CADRE)
            r = p->l / 2;
        switch (p->op)
        {
            case TAKO_E_RECT:
                fprintf(f, "[\"r\",%d,%d,%d,%d,\"%s\"]", p->x, p->y, p->l, p->h, teinte(p->c));
                break;
            case TAKO_E_ARRONDI:
                fprintf(f, "[\"a\",%d,%d,%d,%d,%d,\"%s\"]", p->x, p->y, p->l, p->h, r, teinte(p->c));
                break;
            case TAKO_E_CADRE:
                fprintf(f, "[\"c\",%d,%d,%d,%d,%d,\"%s\"]", p->x, p->y, p->l, p->h, r, teinte(p->c));
                break;
            case TAKO_E_PANNEAU:
                fprintf(f, "[\"p\",%d,%d,%d,%d,%d,\"%s\",", p->x, p->y, p->l, p->h, r, teinte(p->c));
                if (p->c2)
                    fprintf(f, "\"%s\"]", teinte(p->c2));
                else
                    fprintf(f, "null]");
                break;
            case TAKO_E_POINTILLES:
                fprintf(f, "[\"d\",%d,%d,%d,%d,\"%s\"]", p->x, p->y, p->l, p->h, teinte(p->c));
                break;
            case TAKO_E_LIGNE:
                fprintf(f, "[\"l\",%d,%d,%d,%d,\"%s\"]", p->x, p->y, p->l, p->h, teinte(p->c));
                break;
            case TAKO_E_ICONE:
                fprintf(f, "[\"i\",%d,%d,%d,%d,\"%s\"]", p->x, p->y, p->a, p->l, teinte(p->c));
                break;
            case TAKO_E_POTARD:
                fprintf(f, "[\"k\",%d,%d,%d,%d,\"%s\",\"%s\"]", p->x, p->y, p->a, p->b, teinte(p->c), teinte(p->c2));
                break;
            default:
                fprintf(f, "[\"t\",%d,%d,%d,\"%s\",", p->x, p->y, p->police, teinte(p->c));
                texte_json(f, textes + (uint16_t)p->a);
                fprintf(f, ",%d,%d,0]", p->l, p->pose);
                break;
        }
        fprintf(f, i + 1 < n ? ",\n" : "\n");
    }
}

// Une capture : l'image, puis ce que l'app a publié des deux écrans.
void png_ecrire(const char *chemin, const uint16_t *haut, const uint16_t *bas, int e)
{
    png_ecrire_px(chemin, haut, bas, e);
    size_t n = strlen(chemin);
    if (haut != tampon[HAUT] || bas != tampon[BAS] || n < 5 || n > 150 || strstr(chemin, "ECHEC"))
        return;
    char nom[160];
    snprintf(nom, sizeof(nom), "%.*s.json", (int)(n - 4), chemin);
    FILE *f = fopen(nom, "w");
    if (!f)
        return;
    fprintf(f, "{\"mode\":%d,\"page\":%d,\"piste\":%d,\"section\":%d,\"groupe\":%d,\n", ui_essai_mode(),
            ui_essai_page(), ui_essai_piste(), ui_essai_section(), ui_essai_groupe());
    fprintf(f, "\"teintes\":{");
    const struct { const char *nom; couleur_t c; } T[] = {
        { "ecran", PAL.ecran }, { "facade", PAL.facade }, { "panneau", PAL.panneau }, { "case", PAL.case_ },
        { "releve", PAL.releve }, { "creux", PAL.creux }, { "eteint", PAL.eteint }, { "discret", PAL.discret },
        { "legende", PAL.legende }, { "second", PAL.second }, { "texte", PAL.texte }, { "blanc", PAL.blanc },
        { "ivoire", PAL.ivoire }, { "ivoire_ombre", PAL.ivoire_ombre }, { "accent", PAL.accent },
        { "ok", PAL.ok }, { "attente", PAL.attente }, { "alerte", PAL.alerte }, { "bleu", PAL.bleu },
        { "lilas", PAL.lilas }, { "rouge", PAL.rouge }, { "piste0", PAL.piste[0] }, { "piste1", PAL.piste[1] },
        { "piste2", PAL.piste[2] }, { "piste3", PAL.piste[3] }, { "piste4", PAL.piste[4] },
    };
    for (size_t i = 0; i < sizeof(T) / sizeof(T[0]); i++)
        fprintf(f, "%s\"%s\":\"%s\"", i ? "," : "", T[i].nom, teinte(T[i].c));
    fprintf(f, "},\n\"cibles\":[");
    for (int i = 0; i < ui_essai_nb_elements(); i++)
    {
        int genre, id, x, y, l, h;
        ui_essai_element_n(i, &genre, &id, &x, &y, &l, &h);
        fprintf(f, "%s[%d,%d,%d,%d,%d,%d]", i ? "," : "", genre, id, x, y, l, h);
    }
    fprintf(f, "],\n\"haut\":[\n");
    ecran_json(f, HAUT);
    fprintf(f, "],\n\"bas\":[\n");
    ecran_json(f, BAS);
    fprintf(f, "]}\n");
    fclose(f);
}
