package xyz.lazbutton.takotakt.box;

import android.os.SystemClock;

import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

// Chaque seconde : la table ARP lue (si Android le permet), la cadence des
// pings de chaque appareil donnée au pingueur, la durée de vie de ses
// réponses demandée à /system/bin/ping, son nom demandé en mDNS, et quelques
// adresses du réseau essayées tour à tour pour trouver les nouveaux venus
// (toutes en 22 s ; en 85 s quand une DS et un iPhone sont là, pour moins
// charger la radio). Sans prise ICMP, les pings passent par /system/bin/ping,
// une fois par seconde.
final class Sonde extends Thread
{
    private static final int PAR_TOUR = 12;     // adresses essayées par seconde
    private static final int PAR_TOUR_LENT = 3;
    private static final int ATTENTE_MS = 700;

    private final Appareils appareils;
    private final Pingueur pingueur;
    private final ExecutorService pool = Executors.newFixedThreadPool(8);
    private final ExecutorService recherche = Executors.newFixedThreadPool(2 * PAR_TOUR);
    private final AtomicInteger enCours = new AtomicInteger();
    private volatile String iface = "";
    private volatile boolean fin;
    private int prochaine = 1;                  // la prochaine adresse à essayer
    private boolean arpFermee;                  // Android refuse la table ARP

    Sonde(Appareils appareils)
    {
        this.appareils = appareils;
        pingueur = new Pingueur(appareils);
        setDaemon(true);
        setName("sonde");
    }

    // L'interface du point d'accès, quand Android la dit.
    void interfaceDuPartage(String i)
    {
        iface = i == null ? "" : i;
    }

    void arreter()
    {
        fin = true;
        pingueur.arreter();
        interrupt();
    }

    @Override
    public void run()
    {
        pingueur.start();
        while (!fin)
        {
            long t0 = SystemClock.elapsedRealtime();
            InterfaceAddress reseau = reseau(iface);
            String nom = iface;
            if (nom.isEmpty() && reseau != null)
                nom = nomDe(reseau);
            if (!arpFermee)
            {
                String arp = lire("/proc/net/arp");
                arpFermee = arp == null;
                appareils.arp(arp, nom, t0);
            }

            appareils.seconde();
            List<Appareils.Cible> cibles = appareils.cibles(t0);
            List<Future<?>> taches = new ArrayList<>();
            if (pingueur.marche())
                pingueur.cibles(cibles);
            else
                for (Appareils.Cible c : cibles)
                    taches.add(pool.submit(() -> {
                        int[] r = ping(c.ip);
                        long ms = SystemClock.elapsedRealtime();
                        appareils.mesure(c.cle, r == null ? Appareils.PERDU : r[0], ms);
                        if (r != null)
                            appareils.dureeDeVie(c.cle, r[1], ms);
                    }));
            for (String[] c : appareils.aSonderTtl(t0))
                pool.submit(() -> {
                    int[] r = ping(c[1]);
                    if (r != null)
                        appareils.dureeDeVie(c[0], r[1], SystemClock.elapsedRealtime());
                });
            // Les noms et la recherche ne retiennent pas le tour : leurs
            // questions durent plus d'une seconde quand personne ne répond.
            for (String[] c : appareils.aNommer(t0))
                recherche.submit(() -> {
                    List<String> noms = mdns(c[1], Appareils.requeteInverse(c[1], 0x7a6b));
                    List<String> services = mdns(c[1], Appareils.requeteServices(0x7a6c));
                    appareils.nommer(c[0], noms == null || noms.isEmpty() ? null : Appareils.nomLisible(noms.get(0)),
                                     Appareils.iosDe(services));
                });
            if (reseau != null && enCours.get() < 2 * PAR_TOUR)
                chercher(reseau, appareils.auComplet(t0) ? PAR_TOUR_LENT : PAR_TOUR);
            for (Future<?> f : taches)
            {
                try
                {
                    f.get(2, TimeUnit.SECONDS);
                }
                catch (Exception e)
                {
                    f.cancel(true);
                }
            }
            long reste = 1000 - (SystemClock.elapsedRealtime() - t0);
            if (reste > 0)
            {
                try
                {
                    Thread.sleep(reste);
                }
                catch (InterruptedException e)
                {
                    break;
                }
            }
        }
        pingueur.arreter();
        pool.shutdownNow();
        recherche.shutdownNow();
    }

    private static String lire(String chemin)
    {
        try (InputStream in = new FileInputStream(chemin))
        {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] t = new byte[4096];
            int n;
            while ((n = in.read(t)) > 0)
                b.write(t, 0, n);
            return new String(b.toByteArray(), StandardCharsets.US_ASCII);
        }
        catch (IOException | SecurityException e)
        {
            return null;
        }
    }

    // L'adresse IPv4 du téléphone sur le point d'accès : celle de l'interface
    // que dit Android, sinon la première d'un wlan / softap / ap allumé.
    private static InterfaceAddress reseau(String iface)
    {
        try
        {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces()))
            {
                if (!n.isUp() || n.isLoopback())
                    continue;
                if (iface.isEmpty() ? !n.getName().matches("(wlan|swlan|softap|ap|ap_br_wlan|ap_br_softap)\\d+")
                                    : !n.getName().equals(iface))
                    continue;
                for (InterfaceAddress a : n.getInterfaceAddresses())
                    if (a.getAddress() instanceof Inet4Address && a.getAddress().isSiteLocalAddress())
                        return a;
            }
        }
        catch (Exception e)
        {
            return null;
        }
        return null;
    }

    private static String nomDe(InterfaceAddress a)
    {
        try
        {
            NetworkInterface n = NetworkInterface.getByInetAddress(a.getAddress());
            return n == null ? "" : n.getName();
        }
        catch (Exception e)
        {
            return "";
        }
    }

    // Quelques adresses de son /24, tour à tour, sauf la sienne et les
    // connues (qu'on pingue déjà) : celles qui répondent sont vues.
    private void chercher(InterfaceAddress reseau, int combien)
    {
        byte[] moi = reseau.getAddress().getAddress();
        for (int k = 0; k < combien; k++)
        {
            int h = prochaine;
            prochaine = prochaine % 254 + 1;
            if (h == (moi[3] & 0xff))
                continue;
            String ip = (moi[0] & 0xff) + "." + (moi[1] & 0xff) + "." + (moi[2] & 0xff) + "." + h;
            if (appareils.connue(ip))
                continue;
            enCours.incrementAndGet();
            recherche.submit(() -> {
                try
                {
                    if (InetAddress.getByName(ip).isReachable(ATTENTE_MS))
                        appareils.vu(ip, SystemClock.elapsedRealtime());
                }
                catch (IOException e)
                {
                    // injoignable : personne à cette adresse
                }
                finally
                {
                    enCours.decrementAndGet();
                }
            });
        }
    }

    // Un ping d'une seconde au plus : { dixièmes de ms, ttl }, null sans réponse.
    private static int[] ping(String ip)
    {
        Process p = null;
        try
        {
            p = new ProcessBuilder("/system/bin/ping", "-c", "1", "-W", "1", ip)
                .redirectErrorStream(true).start();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] t = new byte[512];
            int n;
            InputStream in = p.getInputStream();
            while ((n = in.read(t)) > 0)
                b.write(t, 0, n);
            p.waitFor(2, TimeUnit.SECONDS);
            return Appareils.lirePing(new String(b.toByteArray(), StandardCharsets.US_ASCII));
        }
        catch (IOException | InterruptedException e)
        {
            return null;
        }
        finally
        {
            if (p != null)
                p.destroy();
        }
    }

    // Une question mDNS posée à l'appareil seul : les noms PTR de sa réponse,
    // null s'il ne répond pas.
    private static List<String> mdns(String ip, byte[] q)
    {
        if (q == null)
            return null;
        try (DatagramSocket s = new DatagramSocket())
        {
            s.setSoTimeout(800);
            s.send(new DatagramPacket(q, q.length, InetAddress.getByName(ip), 5353));
            byte[] r = new byte[4096];
            DatagramPacket p = new DatagramPacket(r, r.length);
            s.receive(p);
            return Appareils.lirePtr(r, p.getLength());
        }
        catch (IOException e)
        {
            return null;
        }
    }
}
