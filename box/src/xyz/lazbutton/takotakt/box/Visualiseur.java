package xyz.lazbutton.takotakt.box;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;

import java.util.Locale;

// Le visualiseur de la box, en paysage, noir et blanc : chaque élément de ce
// que joue le chef dans sa figure, à l'heure où on l'entend.
// - Rythme : une horloge de la mesure, seize places, trois anneaux (kick au
//   centre, caisse, charley dehors) ; chaque frappe s'allume à sa place et
//   s'éteint en une mesure ; une aiguille fait le tour de la mesure.
// - Harmonie : les douze notes en cercle (do en haut) ; l'accord y trace son
//   polygone (sa forme dit sa couleur) ; l'arpège y court en constellation,
//   en spirale selon l'octave.
// - Mélodie : une plume qui écrit son contour, deux mesures, qui défile.
// - Basse : une onde lourde, d'autant plus longue que la note est grave,
//   qui gonfle à chaque attaque.
// Du blanc plus ou moins opaque sur le noir, rien d'autre.
final class Visualiseur
{
    private final Paint plein = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint trait = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ecrit = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Typeface gras, demi;
    private final float[] segments = new float[4 * 400];
    private final android.graphics.Path chemin = new android.graphics.Path();

    // L'accord : ses notes (bits des douze), celles d'avant, et quand il a changé.
    private int accord, accordAvant;
    private long accordNs;
    // La mélodie : sa tessiture lissée.
    private float melBas = 60, melHaut = 84;

    Visualiseur(Typeface gras, Typeface demi)
    {
        this.gras = gras;
        this.demi = demi;
        trait.setStyle(Paint.Style.STROKE);
        trait.setStrokeCap(Paint.Cap.ROUND);
    }

    // Un gris plein : sur le noir, autant qu'un blanc à cette opacité, sans
    // que deux traits qui se croisent ne s'additionnent (pas de perles).
    private static int blanc(double opacite)
    {
        int g = (int) Math.round(255 * Math.max(0, Math.min(1, opacite)));
        return 0xff000000 | g * 0x010101;
    }

    private void legende(Canvas c, String s, float x, float y, float taille, boolean centre)
    {
        ecrit.setTypeface(demi);
        ecrit.setTextSize(taille);
        ecrit.setLetterSpacing(0.25f);
        ecrit.setColor(blanc(0.32));
        float l = ecrit.measureText(s);
        c.drawText(s, centre ? x - l / 2 : x, y, ecrit);
    }

    void dessiner(Canvas c, float w, float h, Scene.Histoire hs, Scene.Vu vu, long[] e, String projet,
                  String[] accords, long t, float dp)
    {
        c.drawColor(0xff000000);
        float d = h / 100f;
        int tempo = e[Coeur.TEMPO] > 0 ? (int) e[Coeur.TEMPO] : 120;
        double parNs = tempo * (double) Jam.PPQN / 60e9;     // impulsions par ns
        boolean joue = e[Coeur.JOUE] != 0;
        // l'impulsion entendue à une heure (la dernière position, puis le tempo)
        double imp = vu.impulsion < 0 ? -1
            : vu.impulsion + (joue ? Math.max(0, t - vu.positionNs) * parNs : 0);

        float cy = 38 * d, rayon = 24 * d;
        rythme(c, w * 0.16f, cy, rayon, hs, vu, imp, parNs, t, dp);
        harmonie(c, w * 0.43f, cy, rayon, hs, vu, accords, t, dp, d);
        melodie(c, w * 0.62f, 14 * d, w * 0.95f, 62 * d, hs, t, tempo, dp);
        basse(c, 0, w, 84 * d, 7.5f * d, hs, t, dp);

        legende(c, "RYTHME", w * 0.16f, 70 * d, 1.9f * d, true);
        legende(c, "HARMONIE", w * 0.43f, 70 * d, 1.9f * d, true);
        legende(c, "MÉLODIE", w * 0.785f, 70 * d, 1.9f * d, true);
        legende(c, "BASSE", 4 * d, 97 * d, 1.9f * d, false);

        // en haut : le projet ; le tempo et la mesure
        ecrit.setLetterSpacing(0.18f);
        ecrit.setTypeface(demi);
        ecrit.setTextSize(2.4f * d);
        ecrit.setColor(blanc(0.45));
        c.drawText((projet.isEmpty() ? "TakoTakt" : projet).toUpperCase(Locale.FRANCE), 4 * d, 7 * d, ecrit);
        String droite = tempo + "   " + (imp < 0 ? "—" : (long) (imp / Jam.MESURE) + 1 + "." + ((long) (imp % Jam.MESURE) / Jam.PPQN + 1));
        c.drawText(droite, w - 4 * d - ecrit.measureText(droite), 7 * d, ecrit);
        ecrit.setLetterSpacing(0);
    }

    // --- Rythme : l'horloge de la mesure

    private void rythme(Canvas c, float cx, float cy, float r, Scene.Histoire hs, Scene.Vu vu, double imp,
                        double parNs, long t, float dp)
    {
        float[] anneau = { 0.42f * r, 0.7f * r, 0.95f * r };
        trait.setStrokeWidth(Math.max(1, 0.6f * dp));
        trait.setColor(blanc(0.1));
        for (float a : anneau)
            c.drawCircle(cx, cy, a, trait);
        // les seize places
        plein.setColor(blanc(0.18));
        for (int k = 0; k < 16; k++)
        {
            double ang = Math.PI * 2 * k / 16 - Math.PI / 2;
            for (float a : anneau)
                c.drawCircle(cx + (float) Math.cos(ang) * a, cy + (float) Math.sin(ang) * a, (k % 4 == 0 ? 1.4f : 0.9f) * dp, plein);
        }
        // l'aiguille de la mesure
        if (imp >= 0)
        {
            double ang = Math.PI * 2 * (imp % Jam.MESURE) / Jam.MESURE - Math.PI / 2;
            trait.setStrokeWidth(Math.max(1, 0.8f * dp));
            trait.setColor(blanc(0.35));
            c.drawLine(cx, cy, cx + (float) Math.cos(ang) * r * 1.04f, cy + (float) Math.sin(ang) * r * 1.04f, trait);
        }
        // les frappes de la dernière mesure, à leur place
        double mesureNs = Jam.MESURE / parNs;
        float coeur = 0;
        for (int i = hs.frappes - 1; i >= 0; i--)
        {
            double age = t - hs.frappe[i];
            if (age < 0)
                continue;
            if (age > mesureNs)
                break;
            int f = Math.min(2, hs.fut[i]);
            double v = hs.fvel[i] / 127.0, frais = 1 - age / mesureNs;
            double ang;
            if (vu.impulsion >= 0)
            {
                double ih = vu.impulsion - (vu.positionNs - hs.frappe[i]) * parNs;
                ang = Math.PI * 2 * (((ih % Jam.MESURE) + Jam.MESURE) % Jam.MESURE) / Jam.MESURE - Math.PI / 2;
            }
            else
                ang = Math.PI * 2 * ((t - hs.frappe[i]) / mesureNs) - Math.PI / 2;
            float x = cx + (float) Math.cos(ang) * anneau[f], y = cy + (float) Math.sin(ang) * anneau[f];
            double eclat = Math.max(0, 1 - age / 1.6e8);       // l'attaque, 160 ms
            plein.setColor(blanc((0.25 + 0.75 * v) * (0.25 + 0.75 * frais)));
            float taille = (f == 0 ? 4.2f : f == 1 ? 3f : 1.9f) * dp;
            c.drawCircle(x, y, taille * (1 + 0.8f * (float) eclat), plein);
            if (eclat > 0)
            {
                trait.setStrokeWidth(Math.max(1, 0.8f * dp));
                trait.setColor(blanc(0.7 * eclat));
                c.drawCircle(x, y, taille * (1.5f + 4 * (float) (1 - eclat)), trait);
            }
            if (f == 0)
                coeur = (float) Math.max(coeur, eclat * v);
        }
        // le cœur bat au kick
        plein.setColor(blanc(0.2 + 0.8 * coeur));
        c.drawCircle(cx, cy, (2.5f + 6 * coeur) * dp, plein);
    }

    // --- Harmonie : l'accord en polygone, l'arpège en constellation

    private static float angleDe(int note)
    {
        return (float) (Math.PI * 2 * (note % 12) / 12 - Math.PI / 2);
    }

    private void polygone(Canvas c, float cx, float cy, float r, int bits, double opacite, float dp)
    {
        int n = 0;
        float px = 0, py = 0, x0 = 0, y0 = 0;
        trait.setStrokeWidth(1.8f * dp);
        trait.setColor(blanc(opacite));
        plein.setColor(blanc(opacite));
        for (int k = 0; k < 12; k++)
        {
            if ((bits >> k & 1) == 0)
                continue;
            float x = cx + (float) Math.cos(angleDe(k)) * r, y = cy + (float) Math.sin(angleDe(k)) * r;
            if (n == 0)
            {
                x0 = x;
                y0 = y;
            }
            else
                c.drawLine(px, py, x, y, trait);
            c.drawCircle(x, y, 3.2f * dp, plein);
            px = x;
            py = y;
            n++;
        }
        if (n > 2)
            c.drawLine(px, py, x0, y0, trait);
    }

    private void harmonie(Canvas c, float cx, float cy, float r, Scene.Histoire hs, Scene.Vu vu, String[] accords,
                          long t, float dp, float d)
    {
        // les douze notes
        plein.setColor(blanc(0.22));
        for (int k = 0; k < 12; k++)
            c.drawCircle(cx + (float) Math.cos(angleDe(k)) * r, cy + (float) Math.sin(angleDe(k)) * r,
                         (k == 0 ? 1.8f : 1.1f) * dp, plein);
        // l'accord tenu : ses notes, son polygone (l'ancien s'efface en 0,4 s)
        int bits = 0;
        for (int n : vu.tenues[0])
            bits |= 1 << (n % 12);
        if (bits != 0 && bits != accord)
        {
            accordAvant = accord;
            accord = bits;
            accordNs = t;
        }
        double change = Math.min(1, (t - accordNs) / 4e8);
        if (accordAvant != 0 && change < 1)
            polygone(c, cx, cy, r, accordAvant, 0.6 * (1 - change), dp);
        if (accord != 0)
            polygone(c, cx, cy, r, accord, (vu.tenues[0].length > 0 ? 0.95 : 0.35) * (0.4 + 0.6 * change), dp);
        // son nom, au centre
        if (accords.length > 0 && vu.impulsion >= 0)
        {
            String nom = accords[Math.max(0, Math.min(accords.length - 1, vu.accord))];
            ecrit.setTypeface(gras);
            ecrit.setLetterSpacing(0.05f);
            ecrit.setTextSize(3.6f * d);
            ecrit.setColor(blanc(0.85));
            c.drawText(nom, cx - ecrit.measureText(nom) / 2, cy + 1.3f * d, ecrit);
            ecrit.setLetterSpacing(0);
        }
        // l'arpège : ses dernières notes reliées, en spirale (l'octave rapproche ou éloigne du centre)
        int n = 0;
        float px = 0, py = 0;
        for (int i = 0; i < hs.notes && n < 24; i++)
        {
            int j = hs.notes - 1 - i;
            if (hs.piste[j] != 2)
                continue;
            double age = (t - hs.debut[j]) / 1e6;
            if (age < 0)
                continue;
            if (age > 1400)
                break;
            float ra = r * Math.max(0.22f, Math.min(0.88f, 0.3f + 0.1f * (hs.note[j] / 12 - 3)));
            float x = cx + (float) Math.cos(angleDe(hs.note[j])) * ra, y = cy + (float) Math.sin(angleDe(hs.note[j])) * ra;
            double f = 1 - age / 1400;
            if (n > 0)
            {
                trait.setStrokeWidth(Math.max(1, 0.9f * dp));
                trait.setColor(blanc(0.5 * f));
                c.drawLine(x, y, px, py, trait);
            }
            plein.setColor(blanc(f * (0.5 + 0.5 * hs.vel[j] / 127.0)));
            c.drawCircle(x, y, (1.4f + (n == 0 ? 2.2f * (float) Math.max(0, 1 - age / 200) : 0)) * dp + dp, plein);
            px = x;
            py = y;
            n++;
        }
    }

    // --- Mélodie : la plume

    private void melodie(Canvas c, float x0, float y0, float x1, float y1, Scene.Histoire hs, long t, int tempo,
                         float dp)
    {
        double fenetre = 8 * 60e9 / tempo;          // deux mesures
        float l = x1 - x0;
        // la tessiture des notes à l'écran, lissée
        int bas = 128, haut = -1;
        for (int i = 0; i < hs.notes; i++)
            if (hs.piste[i] == 3 && (hs.fin[i] == Scene.TENUE || t - hs.fin[i] < fenetre))
            {
                bas = Math.min(bas, hs.note[i]);
                haut = Math.max(haut, hs.note[i]);
            }
        if (haut >= 0)
        {
            float centre = (bas + haut) / 2f, demiEcart = Math.max(6, (haut - bas) / 2f + 2);
            melBas += (centre - demiEcart - melBas) * 0.05f;
            melHaut += (centre + demiEcart - melHaut) * 0.05f;
        }
        float etendue = Math.max(1, melHaut - melBas);
        // la ligne de base, à peine
        trait.setStrokeWidth(Math.max(1, 0.6f * dp));
        trait.setColor(blanc(0.08));
        c.drawLine(x0, y1, x1, y1, trait);
        // le contour : chaque note un palier, relié à la suivante (un silence
        // coupe le trait)
        chemin.rewind();
        float px = Float.NaN, py = 0;
        long finAvant = 0;
        for (int i = 0; i < hs.notes; i++)
        {
            if (hs.piste[i] != 3)
                continue;
            boolean tenue = hs.fin[i] == Scene.TENUE;
            long fin = tenue ? t : Math.min(t, hs.fin[i]);
            if (t - fin > fenetre || hs.debut[i] > t)
                continue;
            float xa = (float) Math.max(x0, x1 - (t - hs.debut[i]) / fenetre * l);
            float xb = (float) (x1 - (t - fin) / fenetre * l);
            float y = y1 - (hs.note[i] - melBas) / etendue * (y1 - y0);
            if (!Float.isNaN(px) && hs.debut[i] - finAvant < 6e7)
                chemin.lineTo(xa, y);
            else
                chemin.moveTo(xa, y);
            chemin.lineTo(Math.max(xb, xa + 0.5f), y);
            double age = (t - hs.debut[i]) / 1e6;
            if (age < 400)
            {
                plein.setColor(blanc(0.9 * (1 - age / 400)));
                c.drawCircle(xa, y, (2 + 4 * (float) (1 - age / 400)) * dp, plein);
            }
            if (tenue)
            {
                plein.setColor(blanc(1));
                c.drawCircle(x1, y, 3 * dp, plein);
            }
            px = Math.max(xb, xa);
            py = y;
            finAvant = fin;
        }
        trait.setStrokeWidth(2.4f * dp);
        trait.setStrokeJoin(Paint.Join.ROUND);
        trait.setColor(blanc(0.9));
        c.drawPath(chemin, trait);
        trait.setStrokeJoin(Paint.Join.MITER);
    }

    // --- Basse : l'onde

    private void basse(Canvas c, float x0, float x1, float yc, float ampl, Scene.Histoire hs, long t, float dp)
    {
        // la dernière note de basse : sa hauteur, son enveloppe
        int note = -1;
        double env = 0, age = 0;
        for (int i = hs.notes - 1; i >= 0; i--)
        {
            if (hs.piste[i] != 1 || hs.debut[i] > t)
                continue;
            note = hs.note[i];
            age = (t - hs.debut[i]) / 1e6;
            boolean tenue = hs.fin[i] == Scene.TENUE || hs.fin[i] > t;
            double apres = tenue ? 0 : (t - hs.fin[i]) / 1e6;
            env = (0.55 + 0.45 * Math.exp(-age / 180)) * Math.max(0, 1 - apres / 350) * (0.4 + 0.6 * hs.vel[i] / 127.0);
            break;
        }
        int pts = 160;
        // la longueur d'onde : un do grave (36) fait deux ondes sur la largeur, chaque octave en double
        double ondes = note < 0 ? 1 : 2 * Math.pow(2, (note - 36) / 12.0);
        double phase = t / 1e9 * 2.4;
        chemin.rewind();
        for (int k = 0; k < pts; k++)
        {
            float x = x0 + (x1 - x0) * k / (pts - 1);
            double u = (double) k / (pts - 1);
            // l'onde s'apaise vers les bords
            double bord = Math.sin(Math.PI * u);
            float y = yc - (float) (ampl * env * bord * Math.sin(2 * Math.PI * ondes * u - phase));
            if (k == 0)
                chemin.moveTo(x, y);
            else
                chemin.lineTo(x, y);
        }
        trait.setStrokeWidth((1.2f + 3.2f * (float) env) * dp);
        trait.setStrokeJoin(Paint.Join.ROUND);
        trait.setColor(blanc(0.25 + 0.7 * env));
        c.drawPath(chemin, trait);
        trait.setStrokeJoin(Paint.Join.MITER);
    }
}
