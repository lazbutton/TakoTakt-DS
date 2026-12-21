package xyz.lazbutton.takotakt.box;

import android.os.SystemClock;
import android.system.ErrnoException;
import android.system.Os;
import android.system.OsConstants;
import android.system.StructPollfd;

import java.io.FileDescriptor;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

// Les pings, dans l'appli : une prise ICMP « ping » d'Android (permise à
// toutes les applis), sans lancer /system/bin/ping, le temps compté au
// dixième de ms. Chaque appareil a sa cadence (Appareils.cibles) : l'iPhone
// 10 fois par seconde quand une DS est là, ce qui tient sa radio éveillée
// (endormie, elle répond en 60 à 140 ms ; éveillée, en 3 à 5 ms).
final class Pingueur extends Thread
{
    private static final long ATTENTE_NS = 1_000_000_000L;   // sans réponse : perdu

    private static final class Cible
    {
        String ip;
        long periodeNs, prochainNs;
    }

    private static final class Envoi
    {
        final String cle;
        final long t0;

        Envoi(String cle, long t0)
        {
            this.cle = cle;
            this.t0 = t0;
        }
    }

    private final Appareils appareils;
    private final Map<String, Cible> cibles = new HashMap<>();
    private final Map<Integer, Envoi> envois = new HashMap<>();
    private volatile boolean fin;
    private volatile boolean marche = true;     // la prise ICMP s'est ouverte
    private int sequence;

    Pingueur(Appareils appareils)
    {
        this.appareils = appareils;
        setDaemon(true);
        setName("pingueur");
    }

    boolean marche()
    {
        return marche;
    }

    // Les appareils à pinguer et leur cadence (la sonde, chaque seconde).
    synchronized void cibles(List<Appareils.Cible> l)
    {
        long t = System.nanoTime();
        Map<String, Cible> avant = new HashMap<>(cibles);
        cibles.clear();
        for (Appareils.Cible c : l)
        {
            Cible x = avant.get(c.cle);
            if (x == null)
            {
                x = new Cible();
                x.prochainNs = t;
            }
            long p = c.periodeMs * 1_000_000L;
            if (p < x.periodeNs)
                x.prochainNs = Math.min(x.prochainNs, t + p);
            x.periodeNs = p;
            x.ip = c.ip;
            cibles.put(c.cle, x);
        }
    }

    void arreter()
    {
        fin = true;
        interrupt();
    }

    @Override
    public void run()
    {
        FileDescriptor fd;
        try
        {
            fd = Os.socket(OsConstants.AF_INET, OsConstants.SOCK_DGRAM, OsConstants.IPPROTO_ICMP);
            Os.fcntlInt(fd, OsConstants.F_SETFL, OsConstants.O_NONBLOCK);
        }
        catch (ErrnoException e)
        {
            marche = false;
            return;
        }
        byte[] paquet = new byte[16];
        byte[] recu = new byte[1500];
        InetSocketAddress de = new InetSocketAddress(0);
        StructPollfd attente = new StructPollfd();
        attente.fd = fd;
        attente.events = (short) OsConstants.POLLIN;
        try
        {
            while (!fin)
            {
                long t = System.nanoTime();
                long prochain = envoyer(fd, paquet, t);
                perdre(t);
                int ms = (int) Math.max(1, Math.min(20, (prochain - t) / 1_000_000L));
                attente.revents = 0;
                try
                {
                    Os.poll(new StructPollfd[] { attente }, ms);
                }
                catch (ErrnoException e)
                {
                    if (e.errno != OsConstants.EINTR)
                        throw e;
                }
                while (true)
                {
                    int n;
                    try
                    {
                        n = Os.recvfrom(fd, recu, 0, recu.length, 0, de);
                    }
                    catch (ErrnoException | IOException e)
                    {
                        break;      // EAGAIN : plus rien
                    }
                    long arrivee = System.nanoTime();
                    if (n < 8 || recu[0] != 0)      // une réponse d'écho
                        continue;
                    int seq = ((recu[6] & 0xff) << 8) | (recu[7] & 0xff);
                    Envoi e = retirer(seq);
                    if (e != null)
                        appareils.mesure(e.cle, (int) ((arrivee - e.t0 + 50_000) / 100_000),
                                         SystemClock.elapsedRealtime());
                }
            }
        }
        catch (ErrnoException e)
        {
            marche = false;
        }
        finally
        {
            try
            {
                Os.close(fd);
            }
            catch (ErrnoException e)
            {
                // déjà fermée
            }
        }
    }

    private synchronized Envoi retirer(int seq)
    {
        return envois.remove(seq);
    }

    // Les pings dus ; rend l'heure du prochain.
    private synchronized long envoyer(FileDescriptor fd, byte[] p, long t)
    {
        long prochain = t + 20_000_000L;
        for (Map.Entry<String, Cible> e : cibles.entrySet())
        {
            Cible c = e.getValue();
            if (c.prochainNs <= t)
            {
                sequence = (sequence + 1) & 0xffff;
                // écho (8), code 0 ; la somme et l'identifiant, le noyau les met
                p[0] = 8;
                p[1] = 0;
                p[2] = p[3] = p[4] = p[5] = 0;
                p[6] = (byte) (sequence >> 8);
                p[7] = (byte) sequence;
                try
                {
                    InetAddress a = InetAddress.getByName(c.ip);
                    long t0 = System.nanoTime();
                    Os.sendto(fd, p, 0, p.length, 0, a, 0);
                    envois.put(sequence, new Envoi(e.getKey(), t0));
                }
                catch (ErrnoException | IOException x)
                {
                    appareils.mesure(e.getKey(), Appareils.PERDU, SystemClock.elapsedRealtime());
                }
                c.prochainNs = Math.max(c.prochainNs + c.periodeNs, t);
            }
            prochain = Math.min(prochain, c.prochainNs);
        }
        return prochain;
    }

    // Les pings restés sans réponse plus d'une seconde.
    private void perdre(long t)
    {
        List<String> perdus = new ArrayList<>();
        synchronized (this)
        {
            for (Iterator<Envoi> i = envois.values().iterator(); i.hasNext();)
            {
                Envoi e = i.next();
                if (t - e.t0 > ATTENTE_NS)
                {
                    perdus.add(e.cle);
                    i.remove();
                }
            }
        }
        long ms = SystemClock.elapsedRealtime();
        for (String cle : perdus)
            appareils.mesure(cle, Appareils.PERDU, ms);
    }
}
