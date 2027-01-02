package xyz.lazbutton.takotakt.box;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;

import java.util.Calendar;
import java.util.List;
import java.util.Locale;

// L'écran de la box, trois visages. Le réseau : une carte par appareil (la
// DS, l'iPhone, les autres : l'adresse, le ping, sa courbe sur une minute)
// et ce qu'il reste à faire. Dès qu'un chef est suivi, le visualiseur (en
// paysage, noir et blanc, chaque élément dans sa figure : Visualiseur) puis
// la scène : ce qu'il joue, à
// l'heure où on l'entend (le tempo, la mesure et ses temps, l'accord et la
// progression, chaque piste qui s'allume, les fûts, la scène du Live) et la
// boîte noire. Un toucher passe de l'un à l'autre (visualiseur, scène,
// réseau) ; toucher le réseau éteint le rallume ; un appui long ouvre la
// page du point d'accès des Réglages.
final class Vue extends View
{
    // La palette de TakoTakt (source/ds/dessin.c), en 8 bits.
    static final int ECRAN = 0xFF080810, FACADE = 0xFF101018, PANNEAU = 0xFF181821,
        CASE = 0xFF212129, RELEVE = 0xFF292931, CREUX = 0xFF393942, DISCRET = 0xFF636373,
        LEGENDE = 0xFF9494A5, SECOND = 0xFFB5B5C6, TEXTE = 0xFFE7E7EF,
        ROSE = 0xFFF773AD, VERT = 0xFF4AC68C, CITRON = 0xFFEFE75A, ROUGE = 0xFFF74A42,
        BLEU = 0xFF7BA5F7, LILAS = 0xFFAD7BFF, VIOLET = 0xFFC694EF, CYAN = 0xFF52CED6;
    // Les teintes des pistes (dessin.c) : Accords, Basse, Arpège, Mélodie, Batterie.
    static final int[] TEINTES = { ROSE, BLEU, VERT, VIOLET, CYAN };
    private static final String[] FUTS = { "Kick", "Caisse", "Charley" };

    private static final long APPUI_LONG_MS = 1500;
    private static final float CARTE = 30, HAUTE = 56;   // hauteurs d'une carte, en u
    private static final String ESP = "\u00a0";     // espace insécable

    private final Appareils appareils;
    private final Partage partage;
    private final Paint plein = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint trait = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint ecrit = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Typeface gras, demi, moyen;
    private final RectF r = new RectF();
    private final RectF zoneReseau = new RectF();
    private final Runnable appuiLong;
    private boolean appuiLongFait;
    private float u;
    int batterie = -1;
    boolean enCharge;
    // La scène (Box les donne)
    volatile Miroir miroir;
    Scene scene;
    BoiteNoire boite;
    static final int VISU = 0, SCENE = 1, RESEAU = 2;
    private int choisie = VISU;     // la vue quand un chef est suivi (un toucher : la suivante)
    private int montree = RESEAU;
    // Le visualiseur
    private final Scene.Histoire histoire = new Scene.Histoire();
    private Visualiseur visualiseur;

    Vue(Context c, Appareils appareils, Partage partage)
    {
        super(c);
        this.appareils = appareils;
        this.partage = partage;
        gras = police(c, "Inter-Bold.ttf", Typeface.DEFAULT_BOLD);
        demi = police(c, "Inter-SemiBold.ttf", Typeface.DEFAULT_BOLD);
        moyen = police(c, "Inter-Medium.ttf", Typeface.DEFAULT);
        ecrit.setFontFeatureSettings("tnum");
        trait.setStyle(Paint.Style.STROKE);
        setBackgroundColor(ECRAN);
        appuiLong = () -> {
            appuiLongFait = true;
            partage.ouvrirReglages();
        };
    }

    private static Typeface police(Context c, String fichier, Typeface sinon)
    {
        try
        {
            return Typeface.createFromAsset(c.getAssets(), fichier);
        }
        catch (RuntimeException e)
        {
            return sinon;
        }
    }

    // --- Le toucher

    @Override
    public boolean onTouchEvent(MotionEvent e)
    {
        switch (e.getActionMasked())
        {
        case MotionEvent.ACTION_DOWN:
            appuiLongFait = false;
            postDelayed(appuiLong, APPUI_LONG_MS);
            return true;
        case MotionEvent.ACTION_UP:
            removeCallbacks(appuiLong);
            if (appuiLongFait)
                return true;
            if (zoneReseau.contains(e.getX(), e.getY()) && partage.etat != Partage.ALLUME
                && partage.etat != Partage.DEMARRE)
                partage.allumer();
            else if (chefSuivi())
            {
                choisie = (choisie + 1) % 3;
                invalidate();
            }
            return true;
        case MotionEvent.ACTION_CANCEL:
            removeCallbacks(appuiLong);
            return true;
        default:
            return true;
        }
    }

    // --- Le dessin

    @Override
    protected void onDraw(Canvas c)
    {
        float w = getWidth(), h = getHeight();
        u = Math.min(w, h) / 100f;
        float m = 5 * u;
        long ms = SystemClock.elapsedRealtime();
        List<Appareils.Carte> cartes = appareils.cartes(ms);
        if (!chefSuivi())
            choisie = VISU;
        montree = chefSuivi() ? choisie : RESEAU;
        if (montree == VISU)
        {
            dessinerVisu(c, w, h);
            postInvalidateOnAnimation();    // à chaque image de l'écran
            return;
        }
        if (montree == SCENE)
        {
            dessinerScene(c, w, h, cartes);
            return;
        }
        zoneReseau.setEmpty();
        if (w <= h)
        {
            float y = m;
            entete(c, m, y, w - 2 * m, 9 * u);
            y += 13 * u;
            reseau(c, m, y, w - 2 * m, 24 * u, cartes, ms);
            y += 27 * u;
            float pied = 13 * u;
            cartes(c, cartes, m, y, w - 2 * m, h - m - pied - 3 * u - y);
            consigne(c, cartes, m, h - m - pied, w - 2 * m, pied);
        }
        else
        {
            float g = (w - 3 * m) * 0.42f;
            entete(c, m, m, g, 9 * u);
            reseau(c, m, m + 13 * u, g, 24 * u, cartes, ms);
            float pied = 17 * u;
            consigne(c, cartes, m, h - m - pied, g, pied);
            cartes(c, cartes, 2 * m + g, m, w - 3 * m - g, h - 2 * m);
        }
    }

    // Écrit s (y : la ligne de base), réduit s'il dépasse largeurMax (0 : pas
    // de limite) ; rend la largeur écrite.
    private float ecrire(Canvas c, String s, float x, float y, float taille, Typeface t,
                         int couleur, float largeurMax, boolean aDroite)
    {
        ecrit.setTypeface(t);
        ecrit.setTextSize(taille);
        ecrit.setColor(couleur);
        float l = ecrit.measureText(s);
        if (largeurMax > 0 && l > largeurMax)
        {
            ecrit.setTextSize(taille * largeurMax / l);
            l = ecrit.measureText(s);
        }
        c.drawText(s, aDroite ? x - l : x, y, ecrit);
        return l;
    }

    private void panneau(Canvas c, float x, float y, float l, float hh, int couleur)
    {
        float rr = 3 * u;
        plein.setColor(couleur);
        r.set(x, y, x + l, y + hh);
        c.drawRoundRect(r, rr, rr, plein);
        // le filet plus clair en haut, comme d_panneau
        float e = Math.max(1, u * 0.25f);
        trait.setColor(couleur == PANNEAU ? RELEVE : CASE);
        trait.setStrokeWidth(e);
        c.drawLine(x + rr, y + e / 2, x + l - rr, y + e / 2, trait);
    }

    // Le logo : un T de pastilles roses (icon.gif).
    private void logo(Canvas c, float x, float y, float s)
    {
        plein.setColor(CASE);
        r.set(x, y, x + s, y + s);
        c.drawRoundRect(r, s * 0.21f, s * 0.21f, plein);
        float pas = s * 10 / 48, rayon = s * 3.6f / 48;
        for (int l = 0; l < 4; l++)
            for (int k = 0; k < 4; k++)
            {
                plein.setColor(l == 0 || k == 1 || k == 2 ? ROSE : CREUX);
                c.drawCircle(x + s * 9 / 48 + k * pas, y + s * 9 / 48 + l * pas, rayon, plein);
            }
    }

    private void entete(Canvas c, float x, float y, float l, float hh)
    {
        logo(c, x, y, hh);
        float tx = x + hh + 2.5f * u;
        float base = y + hh * 0.74f;
        float lt = ecrire(c, "TakoTakt", tx, base, hh * 0.6f, gras, TEXTE, 0, false);
        ecrire(c, "box", tx + lt + 1.4f * u, base, hh * 0.6f, moyen, ROSE, 0, false);
        float px = pile(c, x + l, y + hh * 0.5f, hh * 0.34f);
        Calendar k = Calendar.getInstance();
        String heure = String.format(Locale.FRANCE, "%d:%02d", k.get(Calendar.HOUR_OF_DAY), k.get(Calendar.MINUTE));
        ecrire(c, heure, px - 3.5f * u, base, hh * 0.44f, demi, SECOND, 0, true);
    }

    // La pile et son pourcentage, à gauche de xd ; rend leur bord gauche.
    private float pile(Canvas c, float xd, float ym, float hp)
    {
        if (batterie < 0)
            return xd;
        float bout = hp * 0.2f, lp = hp * 2f, x0 = xd - bout - lp;
        int couleur = enCharge ? VERT : batterie <= 15 ? ROUGE : batterie <= 30 ? CITRON : SECOND;
        plein.setColor(DISCRET);
        r.set(xd - bout, ym - hp * 0.25f, xd, ym + hp * 0.25f);
        c.drawRoundRect(r, bout / 2, bout / 2, plein);
        float e = Math.max(2, hp * 0.12f);
        trait.setColor(DISCRET);
        trait.setStrokeWidth(e);
        r.set(x0 + e / 2, ym - hp / 2 + e / 2, x0 + lp - e / 2, ym + hp / 2 - e / 2);
        c.drawRoundRect(r, hp * 0.2f, hp * 0.2f, trait);
        float j = e * 1.8f;
        plein.setColor(couleur);
        r.set(x0 + j, ym - hp / 2 + j, x0 + j + (lp - 2 * j) * batterie / 100f, ym + hp / 2 - j);
        c.drawRect(r, plein);
        float ls = ecrire(c, batterie + ESP + "%", x0 - 1.5f * u, ym + hp * 0.42f, hp * 1.2f, demi, couleur, 0, true);
        return x0 - 1.5f * u - ls;
    }

    private static int compter(List<Appareils.Carte> l)
    {
        int n = 0;
        for (Appareils.Carte k : l)
            if (!k.attendu && k.present)
                n++;
        return n;
    }

    private void reseau(Canvas c, float x, float y, float l, float hh, List<Appareils.Carte> cartes, long ms)
    {
        panneau(c, x, y, l, hh, PANNEAU);
        zoneReseau.set(x, y, x + l, y + hh);
        int etat = partage.etat;
        int couleur = etat == Partage.ALLUME ? VERT : etat == Partage.DEMARRE ? CITRON : ROUGE;
        float cx = x + hh * 0.5f, cy = y + hh * 0.5f, rd = hh * 0.16f;
        if (etat == Partage.ALLUME)
        {
            float t = (ms % 2400) / 2400f;
            plein.setColor(couleur);
            plein.setAlpha((int) (80 * (1 - t)));
            c.drawCircle(cx, cy, rd * (1 + 1.2f * t), plein);
            plein.setAlpha(255);
        }
        plein.setColor(couleur);
        c.drawCircle(cx, cy, rd, plein);

        float tx = x + hh, droite = x + l - 4 * u;
        String dit, sous;
        switch (etat)
        {
        case Partage.ALLUME:
            int n = compter(cartes);
            dit = "allumé";
            sous = n == 0 ? "aucun appareil" : n == 1 ? "1 appareil" : n + " appareils";
            break;
        case Partage.DEMARRE:
            dit = "démarre…";
            sous = "";
            break;
        case Partage.ARRETE:
            dit = "s'arrête…";
            sous = "";
            break;
        default:
            dit = "éteint";
            sous = "toucher : allumer";
            break;
        }
        float le = ecrire(c, dit, droite, y + hh * 0.45f, hh * 0.15f, demi, couleur, 0, true);
        float ls = ecrire(c, sous, droite, y + hh * 0.68f, hh * 0.115f, moyen, LEGENDE, 0, true);
        float lmax = droite - Math.max(le, ls) - 3 * u - tx;
        ecrire(c, "TakoTakt", tx, y + hh * 0.5f, hh * 0.3f, gras, TEXTE, lmax, false);
        ecrire(c, "ouvert · 2,4" + ESP + "GHz", tx, y + hh * 0.73f, hh * 0.13f, moyen, LEGENDE, lmax, false);
        if (!partage.erreur.isEmpty())
            ecrire(c, partage.erreur, tx, y + hh * 0.91f, hh * 0.1f, moyen, ROUGE, droite - tx, false);
    }

    private void cartes(Canvas c, List<Appareils.Carte> l, float x, float y, float lw, float hz)
    {
        int n = l.size();
        float ecart = 2.5f * u;
        float hc = Math.min(HAUTE * u, (hz - (n - 1) * ecart) / n);
        for (int i = 0; i < n; i++)
            carte(c, l.get(i), x, y + i * (hc + ecart), lw, hc);
    }

    static int couleurRtt(int dixiemes)
    {
        return dixiemes == Appareils.PERDU ? ROUGE : dixiemes < 200 ? VERT : dixiemes < 800 ? CITRON : ROUGE;
    }

    static String duree(int dixiemes)
    {
        if (dixiemes == Appareils.PERDU)
            return "—";
        if (dixiemes < 100)
            return String.format(Locale.FRANCE, "%.1f", dixiemes / 10f) + ESP + "ms";
        return (dixiemes + 5) / 10 + ESP + "ms";
    }

    private void carte(Canvas c, Appareils.Carte k, float x, float y, float l, float hh)
    {
        int teinte = k.sorte == Appareils.DS ? ROSE : k.sorte == Appareils.IPHONE ? BLEU : LILAS;
        boolean vivant = k.present && !k.attendu;
        panneau(c, x, y, l, hh, vivant ? PANNEAU : FACADE);
        plein.setColor(vivant ? teinte : CREUX);
        r.set(x, y + hh * 0.2f, x + 0.9f * u, y + hh * 0.8f);
        c.drawRoundRect(r, 0.45f * u, 0.45f * u, plein);

        // jusqu'à CARTE tout rapetisse ; au-delà, la courbe prend la place
        float s = Math.min(1, hh / (CARTE * u));
        float px = x + 4 * u, droite = x + l - 4 * u;

        // la sorte, le nom, l'état
        float t1 = y + 7.5f * u * s;
        String sorte = k.sorte == Appareils.DS ? "DS" : k.sorte == Appareils.IPHONE ? "iPhone" : "Appareil";
        float ls = ecrire(c, sorte, px, t1, 4.6f * u * s, gras, vivant ? teinte : DISCRET, 0, false);
        String etat;
        int ce;
        if (k.attendu)
        {
            etat = "en attente";
            ce = DISCRET;
        }
        else if (!k.present)
        {
            etat = "hors ligne";
            ce = DISCRET;
        }
        else if (k.repond)
        {
            etat = "en ligne";
            ce = VERT;
        }
        else
        {
            etat = "sans réponse";
            ce = CITRON;
        }
        float le = ecrire(c, etat, droite, t1, 3.4f * u * s, demi, ce, 0, true);
        plein.setColor(ce);
        c.drawCircle(droite - le - 1.8f * u * s, t1 - 1.2f * u * s, 0.9f * u * s, plein);
        float xn = px + ls + 2 * u;
        if (!k.nom.isEmpty())
            ecrire(c, k.nom, xn, t1, 3.4f * u * s, moyen, LEGENDE, droite - le - 5 * u * s - xn, false);

        // l'adresse, ou ce qu'il faut faire pour qu'il vienne
        float t2 = y + 18.5f * u * s;
        if (k.attendu)
        {
            String aide = k.sorte == Appareils.DS ? "Réglages › MIDI › Réseaux › TakoTakt" : "Wi-Fi › TakoTakt";
            ecrire(c, aide, px, t2, 4.6f * u * s, demi, DISCRET, droite - px, false);
            return;
        }
        ecrire(c, k.ip, px, t2, 9 * u * s, gras, vivant ? TEXTE : DISCRET, droite - px, false);

        // le ping : la médiane des 10 dernières secondes, les pertes, la courbe
        float t3 = y + 26.5f * u * s;
        float lp = ecrire(c, duree(k.mediane), px, t3, 4.2f * u * s, demi,
                          k.repond ? couleurRtt(k.mediane) : DISCRET, 0, false);
        float lpe = 0;
        if (k.perte > 0)
            lpe = ecrire(c, "perdus " + k.perte + ESP + "%", droite, t3, 3.2f * u * s, moyen,
                         k.perte >= 10 ? ROUGE : LEGENDE, 0, true) + 3 * u;
        if (hh >= (CARTE + 10) * u)
            courbe(c, k.rtt, px, t3 + 3 * u, droite - px, y + hh - 4 * u - (t3 + 3 * u));
        else
        {
            float xc = px + Math.max(lp, 16 * u * s) + 3 * u;
            courbe(c, k.rtt, xc, y + 22 * u * s, droite - lpe - xc, 5 * u * s);
        }
    }

    // Une barre par seconde, sur une minute : la hauteur en racine (200 ms
    // emplit la case), la teinte du ping ; un ping perdu, une barre rouge pâle.
    // Les repères de 20 et 80 ms en filets.
    private void courbe(Canvas c, int[] v, float x, float y, float l, float hh)
    {
        if (l <= 0 || hh <= 0)
            return;
        int n = Appareils.HISTOIRE;
        float pas = l / n, b = Math.max(1, pas * 0.6f);
        plein.setColor(RELEVE);
        c.drawRect(x, y + hh - Math.max(1, u * 0.2f), x + l, y + hh, plein);
        if (hh > 10 * u)
            for (int repere : new int[] { 200, 800 })
            {
                float yr = y + hh - hh * (float) Math.sqrt(repere / 2000.0);
                c.drawRect(x, yr, x + l, yr + Math.max(1, u * 0.15f), plein);
            }
        int debut = n - v.length;
        for (int i = 0; i < v.length; i++)
        {
            float bx = x + (debut + i) * pas;
            float hb;
            if (v[i] == Appareils.PERDU)
            {
                plein.setColor(ROUGE);
                plein.setAlpha(110);
                hb = hh;
            }
            else
            {
                plein.setColor(couleurRtt(v[i]));
                hb = Math.max(u * 0.4f, hh * (float) Math.sqrt(Math.min(v[i], 2000) / 2000.0));
            }
            c.drawRect(bx, y + hh - hb, bx + b, y + hh, plein);
            plein.setAlpha(255);
        }
    }

    private static Appareils.Carte premiere(List<Appareils.Carte> l, int sorte)
    {
        for (Appareils.Carte k : l)
            if (k.sorte == sorte)
                return k;
        return null;
    }

    // Ce qu'il reste à faire, selon qui est là.
    private void consigne(Canvas c, List<Appareils.Carte> l, float x, float y, float lw, float hh)
    {
        Appareils.Carte ds = premiere(l, Appareils.DS), iphone = premiere(l, Appareils.IPHONE);
        boolean dsLa = ds != null && !ds.attendu && ds.present;
        boolean iphoneLa = iphone != null && !iphone.attendu && iphone.present;
        String a, b;
        if (partage.etat != Partage.ALLUME)
        {
            a = "Le réseau est éteint";
            b = "toucher le réseau pour l'allumer";
        }
        else if (!dsLa)
        {
            a = "Sur la DS";
            b = "Réglages › MIDI › Réseaux › TakoTakt";
        }
        else if (!iphoneLa)
        {
            a = "Sur l'iPhone";
            b = "Réglages › Wi-Fi › TakoTakt";
        }
        else
        {
            a = "DS : Ensemble › Par la box › Mener";
            b = "iPhone : Ensemble › Par la box › " + ds.ip;
        }
        float t = 3.6f * u;
        ecrire(c, a, x, y + hh * 0.4f, t, demi, LEGENDE, lw, false);
        ecrire(c, b, x, y + hh * 0.4f + t * 1.6f, t, demi, TEXTE, lw, false);
    }
    // --- La scène

    private boolean chefSuivi()
    {
        Miroir mi = miroir;
        return mi != null && !mi.chef().isEmpty() && mi.etat()[Coeur.SUIT] != 0;
    }

    // La scène est à l'écran : Box la redessine trente fois par seconde.
    boolean enScene()
    {
        return montree == SCENE;
    }

    // Le visualiseur est à l'écran : Box met le téléphone en paysage.
    boolean enVisu()
    {
        return montree == VISU;
    }

    private static String minutes(long ns)
    {
        long s = Math.max(0, ns / 1_000_000_000L);
        return s / 60 + ":" + String.format(Locale.ROOT, "%02d", s % 60);
    }

    private void dessinerScene(Canvas c, float w, float h, List<Appareils.Carte> cartes)
    {
        zoneReseau.setEmpty();
        Miroir mi = miroir;
        long[] e = mi.etat();
        Scene.Vu v = scene.vu();
        long t = System.nanoTime();
        float m = 5 * u;
        if (w <= h)
        {
            entete(c, m, m, w - 2 * m, 9 * u);
            float y = m + 13 * u;
            bandeau(c, m, y, w - 2 * m, 11 * u, cartes, mi);
            y += 14 * u;
            blocTempo(c, m, y, w - 2 * m, 44 * u, e, v, mi, t);
            y += 47 * u;
            blocAccord(c, m, y, w - 2 * m, 44 * u, v, mi);
            y += 47 * u;
            float bas = h - m - 6 * u;
            blocPistes(c, m, y, w - 2 * m, bas - 3 * u - y, v, t);
            piedBoite(c, m, bas + 4 * u, w - 2 * m);
        }
        else
        {
            float g = (w - 3 * m) * 0.42f, d = 2 * m + g, ld = w - 3 * m - g;
            entete(c, m, m, g, 9 * u);
            bandeau(c, m, m + 13 * u, g, 11 * u, cartes, mi);
            blocTempo(c, m, m + 27 * u, g, h - m - 8 * u - (m + 27 * u), e, v, mi, t);
            piedBoite(c, m, h - m - 1 * u, g);
            blocAccord(c, d, m, ld, 40 * u, v, mi);
            blocPistes(c, d, m + 43 * u, ld, h - m - (m + 43 * u), v, t);
        }
    }

    // Le réseau en une ligne : le point d'accès, le chef suivi, les pings.
    private void bandeau(Canvas c, float x, float y, float l, float hh, List<Appareils.Carte> cartes, Miroir mi)
    {
        panneau(c, x, y, l, hh, PANNEAU);
        int couleur = partage.etat == Partage.ALLUME ? VERT : ROUGE;
        plein.setColor(couleur);
        c.drawCircle(x + hh * 0.5f, y + hh * 0.5f, hh * 0.16f, plein);
        float base = y + hh * 0.62f;
        float tx = x + hh;
        tx += ecrire(c, "TakoTakt", tx, base, hh * 0.36f, gras, TEXTE, 0, false) + 2 * u;
        StringBuilder pings = new StringBuilder();
        for (Appareils.Carte k : cartes)
        {
            if (k.attendu || !k.present || k.sorte == Appareils.AUTRE)
                continue;
            if (pings.length() > 0)
                pings.append("  ");
            pings.append(k.sorte == Appareils.DS ? "DS " : "iPhone ").append(duree(k.mediane));
        }
        float lp = ecrire(c, pings.toString(), x + l - 3 * u, base, hh * 0.3f, demi, SECOND, l * 0.55f, true);
        // l'adresse du chef, si elle tient sans rapetisser (couché, la place manque)
        String chef = "chef " + mi.chef();
        float place = x + l - 3 * u - lp - 2 * u - tx;
        ecrit.setTypeface(moyen);
        ecrit.setTextSize(hh * 0.28f);
        if (ecrit.measureText(chef) <= place)
            ecrire(c, chef, tx, base, hh * 0.28f, moyen, LEGENDE, 0, false);
    }

    // L'impulsion du séquenceur qu'on entend à t (la dernière position, puis le tempo).
    private static double impulsion(Scene.Vu v, long[] e, long t)
    {
        if (v.impulsion < 0)
            return -1;
        if (e[Coeur.JOUE] == 0)
            return v.impulsion;
        return v.impulsion + Math.max(0, t - v.positionNs) * (double) e[Coeur.TEMPO] * Jam.PPQN / 60e9;
    }

    // Le projet, l'enregistrement, le tempo, la mesure et ses temps, la scène du Live.
    private void blocTempo(Canvas c, float x, float y, float l, float hh, long[] e, Scene.Vu v, Miroir mi, long t)
    {
        panneau(c, x, y, l, hh, PANNEAU);
        float px = x + 4 * u, droite = x + l - 4 * u;
        boolean joue = e[Coeur.JOUE] != 0;
        // le projet ; à droite, la boîte noire
        float lr = 0;
        if (boite.enregistre())
        {
            String rec = "REC " + minutes(t - boite.debutNs()) + " · " + boite.notes();
            lr = ecrire(c, rec, droite, y + 7 * u, 3.6f * u, demi, ROUGE, 0, true);
            plein.setColor(ROUGE);
            plein.setAlpha((t / 500_000_000L) % 2 == 0 ? 255 : 90);
            c.drawCircle(droite - lr - 2 * u, y + 5.7f * u, 1.1f * u, plein);
            plein.setAlpha(255);
            lr += 4 * u;
        }
        ecrire(c, mi.projet().isEmpty() ? "…" : mi.projet(), px, y + 7 * u, 4.2f * u, demi, TEXTE,
               droite - lr - 2 * u - px, false);

        // le tempo, la mesure et le temps
        float base = y + 23 * u;
        float lt = ecrire(c, String.valueOf(e[Coeur.TEMPO]), px, base, 14 * u, gras, TEXTE, 0, false);
        ecrire(c, "BPM", px + lt + 1.5f * u, base, 3.6f * u, demi, LEGENDE, 0, false);
        double imp = impulsion(v, e, t);
        String mesure = imp < 0 ? "—" : (long) (imp / Jam.MESURE) + 1 + "." + ((long) (imp % Jam.MESURE) / Jam.PPQN + 1);
        ecrire(c, mesure, droite, base, 14 * u, gras, joue ? TEXTE : DISCRET, 0, true);

        // les quatre temps : le premier rose ; celui qu'on entend s'éteint jusqu'au suivant
        float yb = y + 31 * u, rb = 2 * u, pas = 7 * u;
        int temps = imp < 0 ? -1 : (int) ((imp % Jam.MESURE) / Jam.PPQN);
        double frac = imp < 0 ? 1 : (imp % Jam.PPQN) / Jam.PPQN;
        for (int k = 0; k < 4; k++)
        {
            float cx = px + rb + k * pas;
            plein.setColor(CREUX);
            c.drawCircle(cx, yb, rb, plein);
            if (k == temps && joue)
            {
                plein.setColor(k == 0 ? ROSE : TEXTE);
                plein.setAlpha((int) (255 * (1 - 0.7 * frac)));
                c.drawCircle(cx, yb, rb * (1 + 0.25f * (float) (1 - frac)), plein);
                plein.setAlpha(255);
            }
        }
        ecrire(c, joue ? "joue" : "à l'arrêt", px + 4 * pas, yb + 1.3f * u, 3.6f * u, demi, joue ? VERT : DISCRET, 0, false);

        // la scène du Live (si la place le permet)
        if (hh < 40 * u)
            return;
        byte[] live = mi.live();
        String[] sc = mi.scenes();
        if (live == null || sc.length == 0)
            return;
        int jouee = live[4] & 0xff, attendue = live[1];
        String nom = jouee < sc.length ? sc[jouee] : "";
        float ys = y + 40.5f * u;
        // « Scène » devant son nom, sauf s'il le dit déjà (« Scène 1 »)
        float ln = nom.startsWith("Scène") ? -2 * u : ecrire(c, "Scène", px, ys, 3.4f * u, demi, LEGENDE, 0, false);
        float lsn = ecrire(c, nom, px + ln + 2 * u, ys, 4.4f * u, gras, TEXTE, (droite - px) * 0.5f, false);
        String suite = attendue == 8 ? "puis la fin" : attendue >= 0 && attendue < sc.length ? "puis " + sc[attendue] : "";
        ecrire(c, suite, px + ln + 4 * u + lsn, ys, 3.6f * u, demi, CITRON, droite - (px + ln + 4 * u + lsn), false);
    }

    // L'accord qu'on entend, le suivant, et toute la progression.
    private void blocAccord(Canvas c, float x, float y, float l, float hh, Scene.Vu v, Miroir mi)
    {
        panneau(c, x, y, l, hh, PANNEAU);
        float px = x + 4 * u, droite = x + l - 4 * u;
        String[] a = mi.accords(v.progression);
        int n = a.length, k = n == 0 ? 0 : Math.max(0, Math.min(n - 1, v.accord));
        ecrire(c, "Accord", px, y + 6.5f * u, 3.4f * u, demi, LEGENDE, 0, false);
        String nom = n == 0 || v.impulsion < 0 ? "—" : a[k];
        float la = ecrire(c, nom, px, y + 24 * u, 19 * u, gras, ROSE, (droite - px) * 0.62f, false);
        if (n > 1 && v.impulsion >= 0)
        {
            float xs = px + la + 4 * u;
            ecrire(c, "puis", xs, y + 15 * u, 3.4f * u, demi, LEGENDE, 0, false);
            ecrire(c, a[(k + 1) % n], xs, y + 24 * u, 7 * u, gras, SECOND, droite - xs, false);
        }
        // la progression : une case par accord (deux rangées au-delà de 8)
        if (n == 0)
            return;
        int rangs = n > 8 ? 2 : 1, parRang = (n + rangs - 1) / rangs;
        float y0 = y + 29 * u, hc = (hh - 29 * u - 3.5f * u - (rangs - 1) * u) / rangs, e = 1 * u;
        float lc = (droite - px - (parRang - 1) * e) / parRang;
        for (int i = 0; i < n; i++)
        {
            float cx = px + (i % parRang) * (lc + e), cy = y0 + (i / parRang) * (hc + u);
            boolean ici = i == k && v.impulsion >= 0;
            plein.setColor(ici ? ROSE : CASE);
            r.set(cx, cy, cx + lc, cy + hc);
            c.drawRoundRect(r, u, u, plein);
            float lt = Math.min(hc * 0.55f, 4 * u);
            ecrit.setTypeface(demi);
            ecrit.setTextSize(lt);
            float lx = Math.min(ecrit.measureText(a[i]), lc - u);
            ecrire(c, a[i], cx + (lc - lx) / 2, cy + hc * 0.5f + lt * 0.36f, lt, demi, ici ? ECRAN : LEGENDE, lc - u, false);
        }
    }

    // Une ligne par piste : elle s'allume à chaque note (et s'éteint en 0,4 s),
    // ses notes tenues ; la batterie, trois fûts qui s'allument à chaque frappe.
    private void blocPistes(Canvas c, float x, float y, float l, float hh, Scene.Vu v, long t)
    {
        float e = 1.5f * u, hl = (hh - 4 * e) / 5;
        for (int p = 0; p <= Scene.PISTES; p++)
        {
            float ly = y + p * (hl + e);
            panneau(c, x, ly, l, hl, PANNEAU);
            int teinte = TEINTES[p];
            float px = x + 4 * u, zx = x + 26 * u, droite = x + l - 3 * u;
            if (p < Scene.PISTES)
            {
                double eclat = Math.max(0, 1 - (t - v.noteNs[p]) / 400e6) * (v.noteNs[p] == 0 ? 0 : 1);
                boolean tenue = v.tenues[p].length > 0;
                ecrire(c, Jam.NOMS[p], px, ly + hl * 0.62f, Math.min(4 * u, hl * 0.42f), demi,
                       tenue || eclat > 0 ? teinte : DISCRET, zx - px - 2 * u, false);
                // la lueur
                plein.setColor(teinte);
                plein.setAlpha((int) (40 + 160 * eclat) * (tenue || eclat > 0 ? 1 : 0));
                r.set(zx, ly + hl * 0.2f, droite, ly + hl * 0.8f);
                c.drawRoundRect(r, u, u, plein);
                plein.setAlpha(255);
                StringBuilder notes = new StringBuilder();
                for (int n : v.tenues[p])
                {
                    if (notes.length() > 0)
                        notes.append(' ');
                    notes.append(Jam.texteNote(n));
                }
                if (notes.length() == 0 && eclat > 0)
                    notes.append(Jam.texteNote(v.derniere[p]));
                ecrire(c, notes.toString(), zx + 2 * u, ly + hl * 0.62f, Math.min(4.2f * u, hl * 0.42f), gras,
                       TEXTE, droite - zx - 4 * u, false);
            }
            else
            {
                ecrire(c, Jam.NOMS[p], px, ly + hl * 0.62f, Math.min(4 * u, hl * 0.42f), demi, teinte,
                       zx - px - 2 * u, false);
                float lf = (droite - zx - 2 * e) / 3;
                for (int f = 0; f < Scene.FUTS; f++)
                {
                    double eclat = v.frappeNs[f] == 0 ? 0 : Math.max(0, 1 - (t - v.frappeNs[f]) / 200e6);
                    float fx = zx + f * (lf + e);
                    plein.setColor(eclat > 0 ? teinte : CASE);
                    plein.setAlpha(eclat > 0 ? (int) (60 + 195 * eclat * v.frappeVel[f] / 127.0) : 255);
                    r.set(fx, ly + hl * 0.2f, fx + lf, ly + hl * 0.8f);
                    c.drawRoundRect(r, u, u, plein);
                    plein.setAlpha(255);
                    float lt = Math.min(3.6f * u, hl * 0.36f);
                    ecrit.setTypeface(demi);
                    ecrit.setTextSize(lt);
                    float lx = Math.min(ecrit.measureText(FUTS[f]), lf - u);
                    ecrire(c, FUTS[f], fx + (lf - lx) / 2, ly + hl * 0.5f + lt * 0.36f, lt, demi,
                           eclat > 0.5 ? ECRAN : LEGENDE, lf - u, false);
                }
            }
        }
    }

    // La boîte noire : les jams gardés, le dernier.
    private void piedBoite(Canvas c, float x, float y, float l)
    {
        String s;
        int couleur = LEGENDE;
        if (!boite.erreur().isEmpty())
        {
            s = boite.erreur();
            couleur = ROUGE;
        }
        else if (boite.gardes() > 0)
        {
            s = "Boîte noire : " + boite.gardes() + " jam" + (boite.gardes() > 1 ? "s" : "") + " · " + boite.dernier();
            couleur = System.nanoTime() - boite.dernierNs() < 60_000_000_000L ? VERT : LEGENDE;
        }
        else
            s = "Boîte noire : chaque jam en MIDI, dès le départ";
        ecrire(c, s, x, y, 3.3f * u, demi, couleur, l, false);
    }

    // --- Le visualiseur : noir et blanc, en paysage (Visualiseur)

    private void dessinerVisu(Canvas c, float w, float h)
    {
        if (visualiseur == null)
            visualiseur = new Visualiseur(gras, demi);
        Miroir mi = miroir;
        scene.histoire(histoire);
        Scene.Vu v = scene.vu();
        visualiseur.dessiner(c, w, h, histoire, v, mi.etat(), mi.projet(), mi.accords(v.progression), System.nanoTime(),
                             getResources().getDisplayMetrics().density);
    }
}
