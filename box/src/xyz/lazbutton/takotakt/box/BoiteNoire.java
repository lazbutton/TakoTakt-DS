package xyz.lazbutton.takotakt.box;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Calendar;

// La boîte noire : chaque jam du chef, de son départ à son arrêt, gardé en
// fichier MIDI sans rien demander (Jam). Un arrêt se garde une seconde après
// (les dernières notes relâchées s'entendent encore) ; un chef perdu, tout de
// suite. Un jam de moins de 3 s ne se garde pas (le morceau d'un chef qui
// repart, qui se tait plus d'une seconde en chargeant).
final class BoiteNoire implements Scene.Ecoute
{
    private static final long APRES_NS = 1_000_000_000L;

    interface Horloge
    {
        Calendar maintenant();
    }

    private final File dossier;
    private final Horloge horloge;
    private Jam jam;
    private boolean joue;
    private long arretNs;           // l'arrêt entendu (0 : il joue)
    private String projet = "";
    private int[] canaux;
    private int tempo = 120;
    private String dernier = "";    // le dernier fichier gardé
    private long dernierNs;
    private int gardes;
    private String erreur = "";

    BoiteNoire(File dossier, Horloge horloge)
    {
        this.dossier = dossier;
        this.horloge = horloge;
    }

    // À chaque tour du miroir : le chef joue-t-il, et ce qu'on sait de son projet.
    synchronized void etat(boolean suit, boolean joueChef, long ns, String projet, int[] canaux, int tempo)
    {
        if (projet != null)
            this.projet = projet;
        if (canaux != null)
            this.canaux = canaux;
        if (tempo > 0)
            this.tempo = tempo;
        boolean j = suit && joueChef;
        if (j && !joue)
        {
            if (jam != null)
                garder(ns);
            jam = new Jam(this.projet, this.canaux, this.tempo, ns);
            arretNs = 0;
        }
        else if (!j && joue)
            arretNs = ns;
        joue = j;
        if (jam != null && !joue && arretNs != 0 && ns - arretNs >= APRES_NS)
            garder(arretNs);
        if (jam != null && !suit)
            garder(ns);
    }

    private void garder(long finNs)
    {
        Jam j = jam;
        jam = null;
        arretNs = 0;
        if (j == null || j.notes() == 0 || j.dureeNs() < Jam.DUREE_MIN_NS)
            return;
        Calendar c = horloge.maintenant();
        String nom = Jam.nomFichier(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH),
                                    c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), j.projet);
        File f = new File(dossier, nom);
        for (int k = 2; f.exists(); k++)
            f = new File(dossier, nom.replace(".mid", "_" + k + ".mid"));
        try
        {
            if (!dossier.isDirectory() && !dossier.mkdirs())
                throw new IOException("dossier " + dossier);
            try (FileOutputStream o = new FileOutputStream(f))
            {
                o.write(j.midi(finNs));
            }
            dernier = f.getName();
            dernierNs = finNs;
            gardes++;
            erreur = "";
        }
        catch (IOException e)
        {
            erreur = "jam non gardé : " + e.getMessage();
        }
    }

    // --- Ce que joue le chef (Scene)

    @Override
    public synchronized void note(long ns, int piste, int note, int vel)
    {
        if (jam != null)
            jam.note(ns, piste, note, vel);
    }

    @Override
    public synchronized void frappe(long ns, int fut, int vel)
    {
        if (jam != null)
            jam.frappe(ns, fut, vel);
    }

    @Override
    public synchronized void position(long ns, long impulsion, int accord)
    {
        if (jam != null)
            jam.position(ns, impulsion, tempo);
    }

    @Override
    public synchronized void relacher(long ns)
    {
        if (jam != null)
            jam.relacher(ns);
    }

    // --- Pour l'écran

    synchronized boolean enregistre()
    {
        return jam != null;
    }

    synchronized long debutNs()
    {
        return jam == null ? 0 : jam.debutNs;
    }

    synchronized int notes()
    {
        return jam == null ? 0 : jam.notes();
    }

    synchronized String dernier()
    {
        return dernier;
    }

    synchronized long dernierNs()
    {
        return dernierNs;
    }

    synchronized int gardes()
    {
        return gardes;
    }

    synchronized String erreur()
    {
        return erreur;
    }

    File dossier()
    {
        return dossier;
    }
}
