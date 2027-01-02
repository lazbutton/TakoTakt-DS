package xyz.lazbutton.takotakt.box;

import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.util.ArrayList;
import java.util.List;

// La box en miroir sourd du chef (Coeur). Tant qu'aucun chef ne répond, elle
// dit bonjour sur le port 5008 à chaque DS et chaque iPhone du réseau, deux
// fois par seconde (un appareil qui ne mène pas l'ignore) ; le premier qui
// répond par une trame de chef est suivi. Ses paquets reçoivent aussitôt leur
// réponse ; les décisions vont à la scène, qui les fait à leur heure.
final class Miroir extends Thread
{
    static final int PORT = 5008;
    // Un chef d'essai (outils/box.sh --chef : « 127.0.0.1 »), en plus des appareils.
    static volatile String chefEssai = "";
    private static final long BONJOUR_NS = 500_000_000L;
    private static boolean pret;

    private final Appareils appareils;
    private final Scene scene;
    private final BoiteNoire boite;
    private volatile boolean fin;
    private String chef;                // l'adresse du chef suivi (null : on cherche)
    private long bonjourNs, etatNs;
    private long projets = -1;
    private int gardes;
    private int[] canaux;

    // Ce que lit l'écran
    private volatile long[] etat = new long[13];
    private volatile String chefIp = "";
    private volatile String projet = "";
    private volatile String[][] accords = new String[Coeur.PROGRESSIONS][0];
    private volatile String[] scenes = new String[0];
    private volatile byte[] live;

    Miroir(Appareils appareils, Scene scene, BoiteNoire boite)
    {
        this.appareils = appareils;
        this.scene = scene;
        this.boite = boite;
        setDaemon(true);
        setName("miroir");
    }

    void arreter()
    {
        fin = true;
        interrupt();
    }

    long[] etat()
    {
        return etat;
    }

    // Le chef suivi : son adresse ("" : aucun).
    String chef()
    {
        return chefIp;
    }

    String projet()
    {
        return projet;
    }

    // Les accords de la progression qu'on entend (Scene.Vu.progression).
    String[] accords(int progression)
    {
        return accords[Math.max(0, Math.min(Coeur.PROGRESSIONS - 1, progression))];
    }

    String[] scenes()
    {
        return scenes;
    }

    byte[] live()
    {
        return live;
    }

    private List<String> candidats()
    {
        List<String> l = new ArrayList<>();
        for (Appareils.Carte k : appareils.cartes(android.os.SystemClock.elapsedRealtime()))
            if (!k.attendu && k.present && k.sorte != Appareils.AUTRE)
                l.add(k.ip);
        if (!chefEssai.isEmpty())
            l.add(chefEssai);
        return l;
    }

    private static synchronized void preparer()
    {
        if (pret)
            return;
        pret = true;
        Coeur.init("Box", 0xB000 | (int) (Math.random() * 0x0fff));
    }

    @Override
    public void run()
    {
        try
        {
            preparer();
        }
        catch (UnsatisfiedLinkError e)
        {
            return;     // sans la bibliothèque : pas de miroir
        }
        Coeur.rejoindre();
        byte[] b = new byte[2048];
        DatagramPacket p = new DatagramPacket(b, b.length);
        try (DatagramSocket s = new DatagramSocket())
        {
            s.setSoTimeout(5);
            while (!fin)
            {
                long t = System.nanoTime();
                if (chef != null && Coeur.chefMuet())
                {
                    android.util.Log.i("box", "chef perdu : " + chef);
                    chef = null;
                }
                if (chef == null && t - bonjourNs >= BONJOUR_NS)
                {
                    bonjourNs = t;
                    byte[] r = Coeur.bonjour();
                    for (String ip : candidats())
                        envoyer(s, r, ip);
                }
                try
                {
                    p.setLength(b.length);
                    s.receive(p);
                    String de = p.getAddress().getHostAddress();
                    if (chef == null || chef.equals(de))
                    {
                        byte[] r = Coeur.recevoir(b, p.getLength());
                        if (r != null)
                        {
                            if (chef == null && p.getLength() >= 2 && b[1] == 'K')
                            {
                                chef = de;
                                android.util.Log.i("box", "chef suivi : " + chef);
                            }
                            envoyer(s, r, de);
                        }
                    }
                }
                catch (SocketTimeoutException e)
                {
                    // rien reçu
                }
                long maintenant = System.nanoTime();
                scene.recevoir(Coeur.decisions(), maintenant);
                scene.avancer(maintenant);
                // l'état, le projet et le Live : toutes les 20 ms
                if (maintenant - etatNs < 20_000_000L)
                    continue;
                etatNs = maintenant;
                long[] e = Coeur.etat();
                if (e != null)
                {
                    etat = e;
                    if (e[Coeur.PROJETS] != projets)
                    {
                        projets = e[Coeur.PROJETS];
                        String n = Coeur.projetNom();
                        projet = n == null ? "" : n;
                        String[][] toutes = new String[Coeur.PROGRESSIONS][];
                        for (int g = 0; g < toutes.length; g++)
                        {
                            String[] a = Coeur.accords(g);
                            toutes[g] = a == null ? new String[0] : a;
                        }
                        accords = toutes;
                        String[] sc = Coeur.scenes();
                        scenes = sc == null ? new String[0] : sc;
                        canaux = Coeur.canaux();
                    }
                    boolean suit = e[Coeur.SUIT] != 0 && chef != null;
                    boite.etat(suit, e[Coeur.JOUE] != 0, maintenant, projet, canaux, (int) e[Coeur.TEMPO]);
                    if (boite.gardes() != gardes)
                    {
                        gardes = boite.gardes();
                        android.util.Log.i("box", "jam gardé : " + boite.dernier());
                    }
                }
                live = Coeur.live();
                chefIp = chef == null ? "" : chef;
            }
        }
        catch (IOException e)
        {
            // la prise s'est fermée : le miroir s'arrête
        }
        Coeur.quitter();
    }

    private static void envoyer(DatagramSocket s, byte[] r, String ip)
    {
        if (r == null)
            return;
        try
        {
            s.send(new DatagramPacket(r, r.length, InetAddress.getByName(ip), PORT));
        }
        catch (IOException e)
        {
            // injoignable pour l'instant
        }
    }
}
