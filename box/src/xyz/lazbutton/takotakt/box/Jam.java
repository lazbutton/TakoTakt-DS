package xyz.lazbutton.takotakt.box;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

// Un jam de la boîte noire : ce que le chef a joué, du départ à l'arrêt, et
// son fichier MIDI (format 1 : le tempo, puis une piste par piste de
// TakoTakt et la batterie, sur leurs canaux). Les notes y sont en temps
// musical : chaque position du chef (une impulsion du séquenceur, PPQN par
// noire, et l'heure où on l'entend) ancre la mesure ; entre deux, le tempo.
// Le fichier commence au premier temps de la mesure de la première note.
// Sans Android : l'essai (box/essais) le fait tourner sur le Mac.
final class Jam
{
    static final int PPQ = 480;                 // divisions d'une noire du fichier
    static final int PPQN = 24;                 // impulsions d'une noire du séquenceur
    static final int MESURE = PPQN * 4;
    static final int PISTES = 4, BATTERIE = 4;
    static final int[] NOTES_FUTS = { 36, 38, 42 };     // kick, caisse, charley (General MIDI)
    static final String[] NOMS = { "Accords", "Basse", "Arpège", "Mélodie", "Batterie" };
    private static final int FRAPPE = PPQ / 8;  // une frappe dure une triple croche
    // Un événement à son repère, à l'arrondi des heures près (une frappe
    // ramenée au début de son bloc peut tomber 1 ns avant) : il le prend, pas
    // celui d'avant (21 ms plus tôt à 120 BPM : son tempo ferait l'erreur des
    // blocs, jusqu'à une division).
    private static final long TOLERANCE_NS = 500_000;
    static final long DUREE_MIN_NS = 3_000_000_000L;  // un jam plus court ne se garde pas
    private static final String[] NOMS_NOTES = { "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B" };

    // « C3 » : MIDI 60, comme sur la DS.
    static String texteNote(int n)
    {
        return n < 0 || n > 127 ? "" : NOMS_NOTES[n % 12] + (n / 12 - 2);
    }

    private static final int ON = 0, OFF = 1, COUP = 2;

    final String projet;
    final long debutNs;
    private final int[] canaux;
    private final int tempoDepart;
    // les positions : { heure (ns), impulsion, tempo }
    private final List<long[]> reperes = new ArrayList<>();
    // les notes : { heure (ns), sorte, piste ou fût, note, vélocité }
    private final List<long[]> evenements = new ArrayList<>();
    private final boolean[][] tenues = new boolean[PISTES][128];
    private int notes;
    private long premierNs = Long.MAX_VALUE, dernierNs = Long.MIN_VALUE;

    // canaux : les quatre pistes puis la batterie (0 à 15).
    Jam(String projet, int[] canaux, int tempo, long debutNs)
    {
        this.projet = projet == null || projet.isEmpty() ? "TakoTakt" : projet;
        this.canaux = canaux != null && canaux.length >= 5 ? canaux.clone() : new int[] { 0, 1, 2, 3, 9 };
        this.tempoDepart = tempo > 0 ? tempo : 120;
        this.debutNs = debutNs;
    }

    int notes()
    {
        return notes;
    }

    void position(long ns, long impulsion, int tempo)
    {
        reperes.add(new long[] { ns, impulsion, tempo > 0 ? tempo : tempoDepart });
    }

    // vel 0 : la note relâchée.
    void note(long ns, int piste, int note, int vel)
    {
        if (piste < 0 || piste >= PISTES || note < 0 || note > 127)
            return;
        if (vel > 0)
        {
            if (tenues[piste][note])
                evenements.add(new long[] { ns, OFF, piste, note, 0 });
            tenues[piste][note] = true;
            evenements.add(new long[] { ns, ON, piste, note, Math.min(127, vel) });
            notes++;
            jouee(ns);
        }
        else if (tenues[piste][note])
        {
            tenues[piste][note] = false;
            evenements.add(new long[] { ns, OFF, piste, note, 0 });
        }
    }

    void frappe(long ns, int fut, int vel)
    {
        if (fut < 0 || fut >= NOTES_FUTS.length || vel <= 0)
            return;
        evenements.add(new long[] { ns, COUP, fut, NOTES_FUTS[fut], Math.min(127, vel) });
        notes++;
        jouee(ns);
    }

    private void jouee(long ns)
    {
        premierNs = Math.min(premierNs, ns);
        dernierNs = Math.max(dernierNs, ns);
    }

    // De la première note à la dernière.
    long dureeNs()
    {
        return notes == 0 ? 0 : dernierNs - premierNs;
    }

    // Toutes les notes tenues relâchées (un arrêt).
    void relacher(long ns)
    {
        for (int p = 0; p < PISTES; p++)
            for (int n = 0; n < 128; n++)
                if (tenues[p][n])
                    note(ns, p, n, 0);
    }

    // --- Le temps musical

    private long[] reperePour(long ns)
    {
        long[] r = reperes.get(0);
        for (long[] x : reperes)
        {
            if (x[0] > ns + TOLERANCE_NS)
                break;
            r = x;
        }
        return r;
    }

    // L'impulsion du séquenceur (fractionnaire) entendue à ns.
    double impulsion(long ns)
    {
        if (reperes.isEmpty())
            return (ns - debutNs) * (double) tempoDepart * PPQN / 60e9;
        long[] r = reperePour(ns);
        return r[1] + (ns - r[0]) * (double) r[2] * PPQN / 60e9;
    }

    // L'origine du fichier : le premier temps de la mesure de la première note.
    private double origine()
    {
        double premier = Double.MAX_VALUE;
        for (long[] e : evenements)
            premier = Math.min(premier, impulsion(e[0]));
        if (premier == Double.MAX_VALUE)
            premier = 0;
        return Math.floor(premier / MESURE) * MESURE;
    }

    private static long division(double impulsion, double origine)
    {
        return Math.max(0, Math.round((impulsion - origine) * PPQ / PPQN));
    }

    // --- Le fichier

    private static void vlq(ByteArrayOutputStream b, long v)
    {
        int[] t = new int[5];
        int n = 0;
        do
        {
            t[n++] = (int) (v & 0x7f);
            v >>= 7;
        } while (v > 0 && n < 5);
        for (int i = n - 1; i >= 0; i--)
            b.write(t[i] | (i > 0 ? 0x80 : 0));
    }

    private static void texte(ByteArrayOutputStream b, int sorte, String s)
    {
        byte[] x = s.getBytes(StandardCharsets.UTF_8);
        b.write(0);
        b.write(0xff);
        b.write(sorte);
        vlq(b, x.length);
        b.write(x, 0, x.length);
    }

    private static void piste(ByteArrayOutputStream f, byte[] corps)
    {
        f.write('M');
        f.write('T');
        f.write('r');
        f.write('k');
        for (int i = 3; i >= 0; i--)
            f.write(corps.length >> (8 * i));
        f.write(corps, 0, corps.length);
    }

    private static void fin(ByteArrayOutputStream b, long delta)
    {
        vlq(b, delta);
        b.write(0xff);
        b.write(0x2f);
        b.write(0);
    }

    // Les événements d'une piste : { division, statut, note, vélocité }, dans
    // l'ordre des divisions ; à la même, dans celui où le chef les a joués.
    private static byte[] corps(String nom, List<long[]> ev, long finDivision)
    {
        ev.sort(Comparator.comparingLong(e -> e[0]));
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        texte(b, 0x03, nom);
        long avant = 0;
        for (long[] e : ev)
        {
            vlq(b, e[0] - avant);
            avant = e[0];
            b.write((int) e[1]);
            b.write((int) e[2]);
            b.write((int) e[3]);
        }
        fin(b, Math.max(0, finDivision - avant));
        return b.toByteArray();
    }

    // Le fichier MIDI ; finNs : l'arrêt (les notes encore tenues s'y relâchent).
    byte[] midi(long finNs)
    {
        relacher(finNs);
        double o = origine();
        long fin = division(impulsion(finNs), o);
        List<List<long[]>> parPiste = new ArrayList<>();
        for (int p = 0; p <= BATTERIE; p++)
            parPiste.add(new ArrayList<>());
        // une frappe dure FRAPPE, ou jusqu'à la suivante du même fût
        long[] apres = new long[evenements.size()];
        long[] suivante = { Long.MAX_VALUE, Long.MAX_VALUE, Long.MAX_VALUE };
        for (int i = evenements.size() - 1; i >= 0; i--)
        {
            long[] e = evenements.get(i);
            if (e[1] != COUP)
                continue;
            long d = division(impulsion(e[0]), o);
            apres[i] = Math.min(d + FRAPPE, suivante[(int) e[2]]);
            suivante[(int) e[2]] = d;
        }
        for (int i = 0; i < evenements.size(); i++)
        {
            long[] e = evenements.get(i);
            long d = division(impulsion(e[0]), o);
            int p = e[1] == COUP ? BATTERIE : (int) e[2];
            int canal = canaux[p] & 15;
            if (e[1] == COUP)
            {
                parPiste.get(p).add(new long[] { d, 0x90 | canal, e[3], e[4] });
                parPiste.get(p).add(new long[] { apres[i], 0x80 | canal, e[3], 64 });
                fin = Math.max(fin, apres[i]);
            }
            else
                parPiste.get(p).add(new long[] { d, (e[1] == ON ? 0x90 : 0x80) | canal, e[3], e[1] == ON ? e[4] : 64 });
        }

        // La piste du tempo : le nom du projet, 4/4, le tempo et ses changements.
        ByteArrayOutputStream t = new ByteArrayOutputStream();
        texte(t, 0x03, projet);
        t.write(0);
        t.write(new byte[] { (byte) 0xff, 0x58, 4, 4, 2, 24, 8 }, 0, 7);
        long avant = 0;
        int tempo = 0;
        List<long[]> tempos = new ArrayList<>();
        tempos.add(new long[] { 0, reperes.isEmpty() ? tempoDepart : reperes.get(0)[2] });
        for (long[] r : reperes)
            tempos.add(new long[] { division(r[1], o), r[2] });
        for (long[] x : tempos)
        {
            if (x[1] == tempo)
                continue;
            tempo = (int) x[1];
            vlq(t, Math.max(0, x[0] - avant));
            avant = Math.max(avant, x[0]);
            int us = 60000000 / tempo;
            t.write(new byte[] { (byte) 0xff, 0x51, 3, (byte) (us >> 16), (byte) (us >> 8), (byte) us }, 0, 6);
        }
        fin(t, Math.max(0, fin - avant));

        List<byte[]> pistes = new ArrayList<>();
        pistes.add(t.toByteArray());
        for (int p = 0; p <= BATTERIE; p++)
            if (!parPiste.get(p).isEmpty())
                pistes.add(corps(NOMS[p], parPiste.get(p), fin));

        ByteArrayOutputStream f = new ByteArrayOutputStream();
        f.write(new byte[] { 'M', 'T', 'h', 'd', 0, 0, 0, 6, 0, 1, 0, (byte) pistes.size(), (byte) (PPQ >> 8), (byte) PPQ },
                0, 14);
        for (byte[] c : pistes)
            piste(f, c);
        return f.toByteArray();
    }

    // « 2026-12-21_21-30_jam_du_soir.mid » : la date, l'heure, le projet en
    // snake_case (comme ses fichiers sur la carte).
    static String nomFichier(int an, int mois, int jour, int heure, int minute, String projet)
    {
        String s = Normalizer.normalize(projet == null ? "" : projet, Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "_")
            .replaceAll("^_+|_+$", "");
        if (s.isEmpty())
            s = "jam";
        if (s.length() > 40)
            s = s.substring(0, 40);
        return String.format(Locale.ROOT, "%04d-%02d-%02d_%02d-%02d_%s.mid", an, mois, jour, heure, minute, s);
    }

    @Override
    public String toString()
    {
        return projet + " : " + notes + " notes, " + Arrays.toString(canaux);
    }
}
