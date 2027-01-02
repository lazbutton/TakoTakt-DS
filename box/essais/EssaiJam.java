package xyz.lazbutton.takotakt.box;

import java.io.File;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

// L'essai de la scène et de la boîte noire, sur le Mac (outils/box.sh) : les
// décisions faites à leur heure, un jam en fichier MIDI relu événement par
// événement, la boîte noire qui garde un jam du départ à l'arrêt.
public final class EssaiJam
{
    private static int verifications, echecs;

    private static void verifier(boolean ok, String quoi)
    {
        verifications++;
        if (!ok)
        {
            echecs++;
            System.out.println("ÉCHEC : " + quoi);
        }
    }

    private static final long S = 1_000_000_000L, MS = 1_000_000L;

    // --- Un lecteur de fichier MIDI : { piste, division, statut, d1, d2 },
    // les méta-événements avec statut 0xff, d1 leur sorte, d2 leur valeur
    // (le tempo : µs par noire).
    private static int pos;

    private static long vlq(byte[] b)
    {
        long v = 0;
        int c;
        do
        {
            c = b[pos++] & 0xff;
            v = (v << 7) | (c & 0x7f);
        } while ((c & 0x80) != 0);
        return v;
    }

    private static List<long[]> lire(byte[] b, int[] entete)
    {
        List<long[]> ev = new ArrayList<>();
        pos = 0;
        if (b[0] != 'M' || b[1] != 'T' || b[2] != 'h' || b[3] != 'd')
            return null;
        entete[0] = ((b[8] & 0xff) << 8) | (b[9] & 0xff);
        entete[1] = ((b[10] & 0xff) << 8) | (b[11] & 0xff);
        entete[2] = ((b[12] & 0xff) << 8) | (b[13] & 0xff);
        pos = 14;
        int piste = 0;
        while (pos + 8 <= b.length)
        {
            if (b[pos] != 'M' || b[pos + 1] != 'T' || b[pos + 2] != 'r' || b[pos + 3] != 'k')
                return null;
            int n = ((b[pos + 4] & 0xff) << 24) | ((b[pos + 5] & 0xff) << 16) | ((b[pos + 6] & 0xff) << 8)
                    | (b[pos + 7] & 0xff);
            pos += 8;
            int finPiste = pos + n;
            long t = 0;
            while (pos < finPiste)
            {
                t += vlq(b);
                int st = b[pos++] & 0xff;
                if (st == 0xff)
                {
                    int sorte = b[pos++] & 0xff;
                    int l = (int) vlq(b);
                    long val = 0;
                    for (int i = 0; i < l && i < 4; i++)
                        val = (val << 8) | (b[pos + i] & 0xff);
                    pos += l;
                    ev.add(new long[] { piste, t, 0xff, sorte, val });
                }
                else
                {
                    ev.add(new long[] { piste, t, st, b[pos] & 0xff, b[pos + 1] & 0xff });
                    pos += 2;
                }
            }
            if (pos != finPiste)
                return null;
            piste++;
        }
        return ev;
    }

    private static long[] trouver(List<long[]> ev, int piste, int statut, int d1, int n)
    {
        for (long[] e : ev)
            if (e[0] == piste && e[2] == statut && e[3] == d1 && n-- == 0)
                return e;
        return null;
    }

    private static void essaiMidi()
    {
        // canaux : Accords 0, Basse 1, Arpège 2, Mélodie 3, batterie 9
        Jam j = new Jam("Démo", new int[] { 0, 1, 2, 3, 9 }, 120, 0);
        j.position(1 * S, 96, 120);                 // la mesure 2 entendue à 1 s
        j.note(1 * S, 1, 48, 100);                  // la basse sur le premier temps…
        j.note(1 * S + 250 * MS, 1, 48, 0);         // … une croche (à 120 BPM)
        j.frappe(1 * S + 500 * MS, 0, 110);         // le kick sur le deuxième temps
        j.note(1 * S + 500 * MS, 0, 60, 90);        // un accord jamais relâché
        j.note(1 * S + 500 * MS, 0, 64, 90);
        j.note(1 * S + 500 * MS, 0, 64, 80);        // redite : relâchée d'abord
        j.note(1 * S + 600 * MS, 2, 300, 90);       // une note impossible : ignorée
        j.position(2 * S, 144, 60);                 // le tempo tombe à 60
        verifier(j.notes() == 5, "cinq notes (" + j.notes() + ")");
        byte[] f = j.midi(3 * S);
        int[] h = new int[3];
        List<long[]> ev = lire(f, h);
        verifier(ev != null, "le fichier se relit");
        if (ev == null)
            return;
        verifier(h[0] == 1 && h[1] == 4 && h[2] == Jam.PPQ, "format 1, 4 pistes, 480 : " + h[0] + " " + h[1] + " " + h[2]);
        long[] tempo = trouver(ev, 0, 0xff, 0x51, 0);
        verifier(tempo != null && tempo[1] == 0 && tempo[4] == 500000, "120 BPM au départ");
        long[] tempo2 = trouver(ev, 0, 0xff, 0x51, 1);
        // la position 144 : une demi-mesure (48 impulsions) après l'origine 96 → 960
        verifier(tempo2 != null && tempo2[1] == 960 && tempo2[4] == 1000000, "60 BPM à la division 960 : "
                 + (tempo2 == null ? "aucun" : tempo2[1] + " " + tempo2[4]));
        verifier(trouver(ev, 0, 0xff, 0x58, 0) != null, "4/4");

        // Les pistes, dans l'ordre : le tempo (0), Accords (1), Basse (2), Batterie (3).
        long[] on = trouver(ev, 2, 0x91, 48, 0), off = trouver(ev, 2, 0x81, 48, 0);
        verifier(on != null && on[1] == 0 && on[4] == 100, "la basse au début de la mesure, canal 2");
        verifier(off != null && off[1] == 240, "relâchée une croche plus tard : " + (off == null ? -1 : off[1]));
        long[] kick = trouver(ev, 3, 0x99, 36, 0), kickOff = trouver(ev, 3, 0x89, 36, 0);
        verifier(kick != null && kick[1] == 480 && kick[4] == 110, "le kick au deuxième temps, canal 10");
        verifier(kickOff != null && kickOff[1] == 540, "et sa fin");
        long[] do3 = trouver(ev, 1, 0x90, 60, 0), do3off = trouver(ev, 1, 0x80, 60, 0);
        verifier(do3 != null && do3[1] == 480, "l'accord au deuxième temps");
        // relâché à 3 s : 2 s à 120 (jusqu'à la position de 2 s, 960) puis 1 s à 60 BPM (480)
        verifier(do3off != null && do3off[1] == 1440, "l'accord relâché à l'arrêt : " + (do3off == null ? -1 : do3off[1]));
        long[] mi1 = trouver(ev, 1, 0x80, 64, 0), mi2 = trouver(ev, 1, 0x90, 64, 1);
        verifier(mi1 != null && mi2 != null && mi1[1] == 480 && mi2[1] == 480, "la note redite relâchée puis rejouée");
        int idxOff = ev.indexOf(mi1), idxOn = ev.indexOf(mi2);
        verifier(idxOff < idxOn, "le relâché avant la nouvelle note");
        verifier(trouver(ev, 0, 0xff, 0x2f, 0) != null && trouver(ev, 3, 0xff, 0x2f, 0) != null, "chaque piste se termine");

        // Une frappe 1 ns avant le repère de son impulsion : sur ce repère,
        // pas sur le précédent (dont le tempo ferait l'erreur d'un bloc).
        Jam g = new Jam("", null, 120, 0);
        g.position(1 * S, 96, 120);
        g.position(1 * S + 20_833_333 + 900_000, 97, 120);     // le bloc de l'impulsion 97 : 0,9 ms après elle
        g.frappe(1 * S + 20_833_333 + 900_000 - 1, 2, 100);
        ev = lire(g.midi(2 * S), h);
        long[] ch = ev == null ? null : trouver(ev, 1, 0x99, 42, 0);
        verifier(ch != null && ch[1] == 20, "la frappe sur son repère : " + (ch == null ? -1 : ch[1]));

        // Sans position : le temps depuis le départ, au tempo du départ.
        Jam k = new Jam("", null, 90, 5 * S);
        k.note(5 * S + 2 * S / 3, 3, 72, 64);       // un temps à 90 BPM
        f = k.midi(6 * S);
        ev = lire(f, h);
        long[] mel = ev == null ? null : trouver(ev, 1, 0x93, 72, 0);
        verifier(mel != null && mel[1] == 480, "sans position, la note un temps après le départ : "
                 + (mel == null ? -1 : mel[1]));
        verifier(ev != null && trouver(ev, 0, 0xff, 0x51, 0)[4] == 666666, "90 BPM");

        verifier(Jam.nomFichier(2026, 12, 21, 21, 30, "Démo d'été !").equals("2026-12-21_21-30_demo_d_ete.mid"),
                 "le nom du fichier : " + Jam.nomFichier(2026, 12, 21, 21, 30, "Démo d'été !"));
        verifier(Jam.nomFichier(2026, 1, 2, 3, 4, "***").equals("2026-01-02_03-04_jam.mid"), "un nom vide");
    }

    // Ce que reçoit la boîte noire, pour vérifier.
    private static final class Trace implements Scene.Ecoute
    {
        final List<String> l = new ArrayList<>();

        public void note(long ns, int piste, int note, int vel)
        {
            l.add("note " + ns / MS + " " + piste + " " + note + " " + vel);
        }

        public void frappe(long ns, int fut, int vel)
        {
            l.add("frappe " + ns / MS + " " + fut + " " + vel);
        }

        public void position(long ns, long impulsion, int accord)
        {
            l.add("position " + ns / MS + " " + impulsion + " " + accord);
        }

        public void relacher(long ns)
        {
            l.add("relacher " + ns / MS);
        }
    }

    private static long paquet(int type, int a, int b, int c)
    {
        return type | a << 8 | b << 16 | (long) c << 24;
    }

    private static void essaiScene()
    {
        Trace tr = new Trace();
        Scene s = new Scene(tr);
        long t = 100 * S;
        s.recevoir(new long[] {
            t + 62 * MS, paquet(Scene.POSITION, 2, 5, 0), 961, 912,    // l'impulsion 960 jouée, le compte à 961 ; la progression F
            t + 62 * MS, paquet(Scene.ON, 1, 48, 100), 0, 0,
            t + 40 * MS, paquet(Scene.FRAPPE, 2, 127, 5), 0, 0,     // en avance sur les autres : remise à sa place
            -1, paquet(Scene.ON, 3, 72, 90), 0, 0,                 // jouée à la main : tout de suite
        }, t);
        verifier(s.enAttente() == 4, "quatre en attente");
        s.avancer(t);
        verifier(tr.l.size() == 1 && tr.l.get(0).equals("note 100000 3 72 90"), "la note à la main, tout de suite : " + tr.l);
        s.avancer(t + 50 * MS);
        // datée de sa trame (40 ms), gardée au début de son bloc : 5 trames plus tôt
        verifier(tr.l.size() == 2 && tr.l.get(1).equals("frappe 100039 2 127"), "la frappe au début de son bloc : " + tr.l);
        s.avancer(t + 70 * MS);
        verifier(tr.l.size() == 4 && tr.l.get(2).startsWith("position 100062 960 2") && tr.l.get(3).startsWith("note 100062 1 48"),
                 "la position puis la note, dans l'ordre : " + tr.l);
        Scene.Vu v = s.vu();
        verifier(v.impulsion == 960 && v.accord == 2 && v.progression == 5 && v.tenues[1].length == 1 && v.tenues[1][0] == 48
                 && v.tenues[3].length == 1, "l'écran : impulsion, accord, notes tenues");
        verifier(v.frappeNs[2] == t + 40 * MS && v.frappeVel[2] == 127, "la frappe du charley");

        // Un arrêt : ce qui attendait s'oublie, tout se relâche.
        s.recevoir(new long[] {
            t + 200 * MS, paquet(Scene.ON, 0, 60, 100), 0, 0,
            -1, paquet(Scene.OUBLIER, 0, 0, 0), 0, 0,
            -1, paquet(Scene.RELACHER, 0, 0, 0), 0, 0,
        }, t + 80 * MS);
        s.avancer(t + 300 * MS);
        verifier(tr.l.size() == 5 && tr.l.get(4).equals("relacher 100080"), "oublié puis relâché : " + tr.l);
        v = s.vu();
        verifier(v.tenues[1].length == 0 && v.tenues[3].length == 0 && v.tenues[0].length == 0, "plus rien de tenu");
        verifier(Jam.texteNote(60).equals("C3") && Jam.texteNote(61).equals("C#3") && Jam.texteNote(36).equals("C1"),
                 "les noms des notes");
    }

    // L'histoire du visualiseur : chaque note avec son début et sa fin, les
    // frappes, les temps (une position sur 24), en anneaux.
    private static void essaiHistoire()
    {
        Scene s = new Scene(null);
        long t = 10 * S;
        s.recevoir(new long[] {
            t, paquet(Scene.POSITION, 0, 0, 0), 1, 0,               // l'impulsion 0 : un temps
            t, paquet(Scene.ON, 1, 40, 100), 0, 0,
            t + 10 * MS, paquet(Scene.POSITION, 0, 0, 0), 2, 0,     // l'impulsion 1 : pas un temps
            t + 100 * MS, paquet(Scene.OFF, 1, 40, 0), 0, 0,
            t + 100 * MS, paquet(Scene.ON, 0, 60, 90), 0, 0,
            t + 200 * MS, paquet(Scene.ON, 0, 60, 80), 0, 0,        // redite : la première finit là
            t + 300 * MS, paquet(Scene.FRAPPE, 0, 120, 3), 0, 0,
            t + 500 * MS, paquet(Scene.POSITION, 0, 0, 0), 25, 0,   // l'impulsion 24 : un temps
            t + 600 * MS, paquet(Scene.ON, 3, 72, 70), 0, 0,
        }, t);
        s.avancer(t + 700 * MS);
        Scene.Histoire h = new Scene.Histoire();
        s.histoire(h);
        verifier(h.notes == 4, "quatre notes (" + h.notes + ")");
        verifier(h.piste[0] == 1 && h.note[0] == 40 && h.debut[0] == t && h.fin[0] == t + 100 * MS, "la basse, du début à la fin");
        verifier(h.note[1] == 60 && h.fin[1] == t + 200 * MS && h.vel[1] == 90, "la note redite finit à la redite");
        verifier(h.note[2] == 60 && h.fin[2] == Scene.TENUE && h.vel[2] == 80, "la redite tenue");
        verifier(h.piste[3] == 3 && h.fin[3] == Scene.TENUE, "la mélodie tenue");
        verifier(h.frappes == 1 && h.fut[0] == 0 && h.fvel[0] == 120 && h.frappe[0] == t + 300 * MS, "la frappe");
        verifier(h.nTemps == 2 && h.impulsion[0] == 0 && h.impulsion[1] == 24 && h.temps[1] == t + 500 * MS,
                 "deux temps : " + h.nTemps);
        // l'arrêt relâche tout
        s.recevoir(new long[] { -1, paquet(Scene.RELACHER, 0, 0, 0), 0, 0 }, t + 800 * MS);
        s.avancer(t + 800 * MS);
        s.histoire(h);
        verifier(h.fin[2] == t + 800 * MS && h.fin[3] == t + 800 * MS, "l'arrêt finit les notes tenues");
        // l'anneau garde les plus récentes
        long[] beaucoup = new long[4 * (Scene.NOTES_MAX + 10)];
        for (int i = 0; i < Scene.NOTES_MAX + 10; i++)
        {
            beaucoup[4 * i] = t + S + i * MS;
            beaucoup[4 * i + 1] = paquet(Scene.ON, 2, 30 + i % 50, 64);
        }
        s.recevoir(beaucoup, t + S);
        s.avancer(t + 3 * S);
        s.histoire(h);
        verifier(h.notes == Scene.NOTES_MAX && h.debut[h.notes - 1] == t + S + (Scene.NOTES_MAX + 9) * MS
                 && h.debut[0] < h.debut[1], "l'anneau : les " + Scene.NOTES_MAX + " plus récentes, dans l'ordre");
    }

    private static void essaiBoite() throws Exception
    {
        File d = Files.createTempDirectory("boite").toFile();
        Calendar c = Calendar.getInstance();
        c.set(2026, Calendar.DECEMBER, 21, 22, 15);
        BoiteNoire b = new BoiteNoire(new File(d, "TakoTakt"), () -> c);
        Scene s = new Scene(b);
        long t = 50 * S;
        int[] canaux = { 0, 1, 2, 3, 9 };
        b.etat(true, false, t, "Jam du soir", canaux, 120);
        verifier(!b.enregistre(), "rien tant que le chef ne joue pas");
        b.etat(true, true, t + 20 * MS, "Jam du soir", canaux, 120);
        verifier(b.enregistre() && b.debutNs() == t + 20 * MS, "le départ ouvre un jam");
        // quatre secondes : la basse, puis une note à 3,5 s
        s.recevoir(new long[] { t + 80 * MS, paquet(Scene.POSITION, 0, 0, 0), 1, 0,
                                t + 80 * MS, paquet(Scene.ON, 1, 40, 100), 0, 0,
                                t + 330 * MS, paquet(Scene.OFF, 1, 40, 0), 0, 0,
                                t + 3580 * MS, paquet(Scene.ON, 3, 72, 90), 0, 0 }, t + 20 * MS);
        s.avancer(t + 4 * S);
        verifier(b.notes() == 2, "deux notes dans le jam");
        b.etat(true, false, t + 4 * S, null, null, 0);
        verifier(b.enregistre(), "l'arrêt : encore une seconde");
        b.etat(true, false, t + 5100 * MS, null, null, 0);
        verifier(!b.enregistre() && b.gardes() == 1, "gardé une seconde après l'arrêt");
        File f = new File(new File(d, "TakoTakt"), "2026-12-21_22-15_jam_du_soir.mid");
        verifier(f.isFile() && b.dernier().equals(f.getName()), "le fichier : " + b.dernier() + " " + b.erreur());
        byte[] x = f.isFile() ? Files.readAllBytes(f.toPath()) : new byte[0];
        int[] h = new int[3];
        List<long[]> ev = x.length > 0 ? lire(x, h) : null;
        verifier(ev != null && h[1] == 3 && trouver(ev, 1, 0x91, 40, 0) != null, "il se relit : la basse");

        // Un deuxième jam à la même minute : un autre nom.
        b.etat(true, true, t + 6 * S, "Jam du soir", canaux, 120);
        s.recevoir(new long[] { t + 6 * S + 60 * MS, paquet(Scene.FRAPPE, 1, 100, 0), 0, 0,
                                t + 9 * S + 560 * MS, paquet(Scene.FRAPPE, 1, 100, 0), 0, 0 }, t + 6 * S);
        s.avancer(t + 10 * S);
        b.etat(false, false, t + 10 * S, null, null, 0);        // le chef perdu : gardé tout de suite
        verifier(b.gardes() == 2 && b.dernier().equals("2026-12-21_22-15_jam_du_soir_2.mid"), "le deuxième : " + b.dernier());
        // Le morceau d'une seconde d'un chef qui repart : pas gardé.
        b.etat(true, true, t + 11 * S, null, null, 0);
        s.recevoir(new long[] { t + 11 * S + 60 * MS, paquet(Scene.ON, 0, 60, 100), 0, 0,
                                t + 11 * S + 900 * MS, paquet(Scene.ON, 0, 64, 100), 0, 0 }, t + 11 * S);
        s.avancer(t + 12 * S);
        b.etat(false, false, t + 12 * S, null, null, 0);
        verifier(b.gardes() == 2 && !b.enregistre(), "un morceau d'une seconde n'est pas gardé");
        // Un jam sans note : rien.
        b.etat(true, true, t + 13 * S, null, null, 0);
        b.etat(true, false, t + 14 * S, null, null, 0);
        b.etat(true, false, t + 16 * S, null, null, 0);
        verifier(b.gardes() == 2, "un jam sans note n'est pas gardé");
        for (File g : new File(d, "TakoTakt").listFiles())
            g.delete();
        new File(d, "TakoTakt").delete();
        d.delete();
    }

    public static void main(String[] a) throws Exception
    {
        essaiMidi();
        essaiScene();
        essaiHistoire();
        essaiBoite();
        System.out.println("box (jam) : " + verifications + " vérifications, " + echecs + " échec" + (echecs > 1 ? "s" : ""));
        System.exit(echecs == 0 ? 0 : 1);
    }
}
