package xyz.lazbutton.takotakt.box;

import java.util.ArrayList;
import java.util.List;

// Ce que joue le chef, tel qu'on l'entend : les décisions du miroir attendent
// leur heure (elles arrivent 62 ms en avance), puis l'écran de scène les
// montre et la boîte noire les garde. Une décision sans heure se fait tout
// de suite ; « oublier » jette celles qui attendaient (un arrêt, un saut).
// Sans Android : l'essai (box/essais) le fait tourner sur le Mac.
final class Scene
{
    // Les décisions (sequenceur.h, SEQ_M_…)
    static final int ON = 0, OFF = 1, FRAPPE = 2, CLIC = 3, PAS = 4, POSITION = 5, SCENE = 6, OUBLIER = 7,
        RELACHER = 8;
    static final int PISTES = 4, FUTS = 3;
    // Une trame du son de la DS : TOPS_PAR_TRAME / HORLOGE_BUS (commun.h), en ns.
    static final double TRAME_NS = 1024 * 1e9 / 33513982;

    // Ce que la boîte noire reçoit, à l'heure où on l'entend.
    interface Ecoute
    {
        void note(long ns, int piste, int note, int vel);      // vel 0 : relâchée
        void frappe(long ns, int fut, int vel);
        void position(long ns, long impulsion, int accord);
        void relacher(long ns);
    }

    private static final class Decision
    {
        final long ns;
        final int type, a, b, c;
        final long v1, v2;

        Decision(long ns, int type, int a, int b, int c, long v1, long v2)
        {
            this.ns = ns;
            this.type = type;
            this.a = a;
            this.b = b;
            this.c = c;
            this.v1 = v1;
            this.v2 = v2;
        }
    }

    private final List<Decision> attente = new ArrayList<>();
    private final Ecoute ecoute;

    // Ce que montre l'écran
    private final boolean[][] tenues = new boolean[PISTES][128];
    private final long[] noteNs = new long[PISTES];       // la dernière note de chaque piste
    private final int[] derniere = new int[PISTES];
    private final int[] vel = new int[PISTES];
    private final long[] frappeNs = new long[FUTS];
    private final int[] frappeVel = new int[FUTS];
    private long impulsion = -1, positionNs;
    private int accord, progression;        // le rang de l'accord dans sa progression
    private int scene = -1;
    private int notes;

    // L'histoire, pour le visualiseur : les dernières notes (leur début et
    // leur fin, à l'heure où on les entend), frappes et temps, en anneaux.
    static final int NOTES_MAX = 1024, FRAPPES_MAX = 512, TEMPS_MAX = 128;
    static final long TENUE = Long.MAX_VALUE;   // une note encore tenue : sa fin
    private final long[] hDebut = new long[NOTES_MAX], hFin = new long[NOTES_MAX];
    private final int[] hPiste = new int[NOTES_MAX], hNote = new int[NOTES_MAX], hVel = new int[NOTES_MAX];
    private int hEcrit;
    private final long[] fNs = new long[FRAPPES_MAX];
    private final int[] fFut = new int[FRAPPES_MAX], fVel = new int[FRAPPES_MAX];
    private int fEcrit;
    private final long[] tNs = new long[TEMPS_MAX], tImpulsion = new long[TEMPS_MAX];
    private int tEcrit;

    Scene(Ecoute ecoute)
    {
        this.ecoute = ecoute;
        for (int p = 0; p < PISTES; p++)
            derniere[p] = -1;
    }

    // Les décisions reçues (Coeur.decisions : quatre nombres chacune).
    synchronized void recevoir(long[] d, long maintenant)
    {
        if (d == null)
            return;
        for (int i = 0; i + 3 < d.length; i += 4)
        {
            long ns = d[i];
            int x = (int) d[i + 1];
            Decision k = new Decision(ns < 0 ? maintenant : ns, x & 0xff, (x >> 8) & 0xff, (x >> 16) & 0xff,
                                      (x >>> 24) & 0xff, d[i + 2] & 0xffffffffL, d[i + 3] & 0xffffffffL);
            if (k.type == OUBLIER)
            {
                attente.clear();
                continue;
            }
            // en ordre d'heure (elles arrivent presque toujours dans l'ordre)
            int j = attente.size();
            while (j > 0 && attente.get(j - 1).ns > k.ns)
                j--;
            attente.add(j, k);
        }
    }

    // Celles dont l'heure est venue.
    synchronized void avancer(long maintenant)
    {
        int n = 0;
        while (n < attente.size() && attente.get(n).ns <= maintenant)
            faire(attente.get(n++));
        attente.subList(0, n).clear();
    }

    synchronized int enAttente()
    {
        return attente.size();
    }

    private void faire(Decision d)
    {
        switch (d.type)
        {
        case ON:
            if (d.a < PISTES && d.b < 128)
            {
                finir(d.a, d.b, d.ns);
                if (d.c > 0)
                {
                    int k = hEcrit++ % NOTES_MAX;
                    hDebut[k] = d.ns;
                    hFin[k] = TENUE;
                    hPiste[k] = d.a;
                    hNote[k] = d.b;
                    hVel[k] = d.c;
                }
                tenues[d.a][d.b] = d.c > 0;
                noteNs[d.a] = d.ns;
                derniere[d.a] = d.b;
                vel[d.a] = d.c;
                notes++;
                if (ecoute != null)
                    ecoute.note(d.ns, d.a, d.b, d.c);
            }
            break;
        case OFF:
            if (d.a < PISTES && d.b < 128)
            {
                finir(d.a, d.b, d.ns);
                tenues[d.a][d.b] = false;
                if (ecoute != null)
                    ecoute.note(d.ns, d.a, d.b, 0);
            }
            break;
        case FRAPPE:
            if (d.a < FUTS)
            {
                frappeNs[d.a] = d.ns;
                frappeVel[d.a] = d.b;
                notes++;
                int k = fEcrit++ % FRAPPES_MAX;
                fNs[k] = d.ns;
                fFut[k] = d.a;
                fVel[k] = d.b;
                // Une frappe est datée de sa trame dans le bloc du son (c : son
                // décalage) ; les notes et la position, du début du bloc. La
                // boîte noire la prend au début de son bloc, comme elles : le
                // jam tombe juste sur la grille (au plus 1 ms plus tôt).
                if (ecoute != null)
                    ecoute.frappe(d.ns - Math.round(d.c * TRAME_NS), d.a, d.b);
            }
            break;
        case POSITION:
            // Le séquenceur la décide après avoir joué l'impulsion, son
            // compte déjà avancé (Q.tick++) : elle dit l'impulsion suivante.
            // Celle qu'on entend à son heure : une de moins.
            impulsion = Math.max(0, d.v1 - 1);
            positionNs = d.ns;
            accord = d.a;
            progression = d.b;
            if (impulsion % 24 == 0)
            {
                int k = tEcrit++ % TEMPS_MAX;
                tNs[k] = d.ns;
                tImpulsion[k] = impulsion;
            }
            if (ecoute != null)
                ecoute.position(d.ns, impulsion, d.a);
            break;
        case SCENE:
            scene = d.a;
            break;
        case RELACHER:
            for (int i = 0; i < Math.min(hEcrit, NOTES_MAX); i++)
                if (hFin[i] == TENUE)
                    hFin[i] = d.ns;
            for (boolean[] t : tenues)
                java.util.Arrays.fill(t, false);
            if (ecoute != null)
                ecoute.relacher(d.ns);
            break;
        default:
            break;
        }
    }

    // La dernière note encore tenue de cette piste et de cette hauteur finit.
    private void finir(int piste, int note, long ns)
    {
        for (int n = 0; n < Math.min(hEcrit, NOTES_MAX); n++)
        {
            int k = (hEcrit - 1 - n) % NOTES_MAX;
            if (hFin[k] == TENUE && hPiste[k] == piste && hNote[k] == note)
            {
                hFin[k] = Math.max(ns, hDebut[k]);
                return;
            }
        }
    }

    // --- Pour l'écran

    // L'histoire copiée pour le visualiseur (des tableaux gardés : rien
    // d'alloué à chaque image), de la plus ancienne à la plus récente.
    static final class Histoire
    {
        final long[] debut = new long[NOTES_MAX], fin = new long[NOTES_MAX];
        final int[] piste = new int[NOTES_MAX], note = new int[NOTES_MAX], vel = new int[NOTES_MAX];
        int notes;
        final long[] frappe = new long[FRAPPES_MAX];
        final int[] fut = new int[FRAPPES_MAX], fvel = new int[FRAPPES_MAX];
        int frappes;
        final long[] temps = new long[TEMPS_MAX], impulsion = new long[TEMPS_MAX];
        int nTemps;
    }

    synchronized void histoire(Histoire h)
    {
        h.notes = Math.min(hEcrit, NOTES_MAX);
        for (int i = 0; i < h.notes; i++)
        {
            int k = (hEcrit - h.notes + i) % NOTES_MAX;
            h.debut[i] = hDebut[k];
            h.fin[i] = hFin[k];
            h.piste[i] = hPiste[k];
            h.note[i] = hNote[k];
            h.vel[i] = hVel[k];
        }
        h.frappes = Math.min(fEcrit, FRAPPES_MAX);
        for (int i = 0; i < h.frappes; i++)
        {
            int k = (fEcrit - h.frappes + i) % FRAPPES_MAX;
            h.frappe[i] = fNs[k];
            h.fut[i] = fFut[k];
            h.fvel[i] = fVel[k];
        }
        h.nTemps = Math.min(tEcrit, TEMPS_MAX);
        for (int i = 0; i < h.nTemps; i++)
        {
            int k = (tEcrit - h.nTemps + i) % TEMPS_MAX;
            h.temps[i] = tNs[k];
            h.impulsion[i] = tImpulsion[k];
        }
    }

    static final class Vu
    {
        long impulsion = -1;        // la dernière position (−1 : aucune)
        long positionNs;
        int accord, progression, scene = -1, notes;
        final long[] noteNs = new long[PISTES];
        final int[] derniere = new int[PISTES], vel = new int[PISTES];
        final int[][] tenues = new int[PISTES][];   // les notes tenues de chaque piste
        final long[] frappeNs = new long[FUTS];
        final int[] frappeVel = new int[FUTS];
    }

    synchronized Vu vu()
    {
        Vu v = new Vu();
        v.impulsion = impulsion;
        v.positionNs = positionNs;
        v.accord = accord;
        v.progression = progression;
        v.scene = scene;
        v.notes = notes;
        System.arraycopy(noteNs, 0, v.noteNs, 0, PISTES);
        System.arraycopy(derniere, 0, v.derniere, 0, PISTES);
        System.arraycopy(vel, 0, v.vel, 0, PISTES);
        System.arraycopy(frappeNs, 0, v.frappeNs, 0, FUTS);
        System.arraycopy(frappeVel, 0, v.frappeVel, 0, FUTS);
        for (int p = 0; p < PISTES; p++)
        {
            int n = 0;
            for (boolean b : tenues[p])
                if (b)
                    n++;
            v.tenues[p] = new int[n];
            n = 0;
            for (int k = 0; k < 128; k++)
                if (tenues[p][k])
                    v.tenues[p][n++] = k;
        }
        return v;
    }

    // Une nouvelle lecture : plus rien de tenu ni d'attendu.
    synchronized void remettre()
    {
        attente.clear();
        for (boolean[] t : tenues)
            java.util.Arrays.fill(t, false);
        impulsion = -1;
        scene = -1;
    }
}
