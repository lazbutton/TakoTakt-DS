package xyz.lazbutton.takotakt.box;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// Les appareils du point d'accès, trouvés par la table ARP du téléphone si
// Android la laisse lire (pas l'Android 14 du Logicom), sinon par des pings
// sur le réseau ; chacun reconnu (une DS à la durée de vie 255 de ses
// réponses ou à sa MAC de Nintendo, un iPhone aux services qu'il annonce en
// mDNS, à son nom ou à sa MAC privée) avec ses derniers pings. Sans Android : l'essai (box/essais) le
// fait tourner sur le Mac.
final class Appareils
{
    static final int HISTOIRE = 60;          // l'histoire : une case par seconde
    static final int PERDU = -1;             // un ping sans réponse
    static final long RECENT_MS = 10000;     // la médiane : les réponses de ces 10 s
    static final long EVEIL_MS = 100;        // l'iPhone pingué tenu éveillé
    static final long DS_MS = 500;           // la DS
    static final long LENT_MS = 1000;        // les autres, l'iPhone sans DS
    static final long VU_MS = 15000;         // hors de la table ARP depuis : hors ligne
    static final long OUBLI_MS = 120000;     // hors ligne depuis : oublié
    static final long REPOND_MS = 4000;      // sans réponse au ping depuis : muet
    static final long NOM_MS = 10000;        // entre deux demandes de nom

    static final int DS = 0, IPHONE = 1, AUTRE = 2;

    // Les débuts de MAC (OUI) de Nintendo.
    private static final String[] NINTENDO = {
        "00:09:bf", "00:16:56", "00:17:ab", "00:19:1d", "00:19:fd", "00:1a:e9",
        "00:1b:7a", "00:1b:ea", "00:1c:be", "00:1d:bc", "00:1e:35", "00:1e:a9",
        "00:1f:32", "00:1f:c5", "00:21:47", "00:21:bd", "00:22:4c", "00:22:aa",
        "00:22:d7", "00:23:31", "00:23:cc", "00:24:1e", "00:24:44", "00:24:f3",
        "00:25:a0", "00:26:59", "00:27:09", "04:03:d6", "18:2a:7b", "2c:10:c1",
        "34:af:2c", "40:d2:8a", "40:f4:07", "58:bd:a3", "5c:52:1e", "64:b5:c6",
        "78:a2:a0", "7c:bb:8a", "8c:56:c5", "8c:cd:e8", "98:41:5c", "98:b6:e9",
        "98:e8:fa", "9c:e6:35", "a4:38:cc", "a4:5c:27", "a4:c0:e1", "b8:78:26",
        "b8:8a:ec", "b8:ae:6e", "cc:5b:31", "cc:9e:00", "cc:fb:65", "d8:6b:f7",
        "dc:68:eb", "e0:0c:7f", "e0:e7:51", "e8:4e:ce", "e8:da:20", "ec:c4:0d",
    };

    private static final class Appareil
    {
        final String mac;       // vide : trouvé par un ping, MAC inconnue
        String ip = "";
        String nom = "";        // le nom mDNS, lisible (« iPhone de Laz »)
        int ios = -1;           // annonce les services d'iOS : 1, sinon 0 ; -1 : pas su
        int ttl;                // la durée de vie de ses réponses (0 : pas sue)
        long vuMs, reponseMs, nomMs, ttlMs;
        // L'histoire, une case par seconde : la médiane de ses réponses en
        // dixièmes de ms (PERDU : aucune), ses pings envoyés et perdus.
        final int[] rtt = new int[HISTOIRE];
        final int[] envoyes = new int[HISTOIRE], perdus = new int[HISTOIRE];
        int nRtt, posRtt;
        // la seconde en cours
        final int[] cette = new int[32];
        int nCette, envoyesCette, perdusCette;
        // les dernières réponses, pour la médiane
        final int[] recents = new int[128];
        final long[] recentsMs = new long[128];
        int nRecents, posRecents;

        Appareil(String mac)
        {
            this.mac = mac;
        }
    }

    // Ce que montre une carte de l'écran.
    static final class Carte
    {
        int sorte;
        String nom = "", ip = "";
        boolean present, repond;
        boolean attendu;            // la place d'un appareil pas encore là
        int mediane = PERDU;        // dixièmes de ms, sur les 10 derniers pings
        int perte;                  // en %, sur toute l'histoire
        int[] rtt = new int[0];     // du plus ancien au plus récent
    }

    static final class Ligne
    {
        final String ip, mac, iface;

        Ligne(String ip, String mac, String iface)
        {
            this.ip = ip;
            this.mac = mac;
            this.iface = iface;
        }
    }

    // Par MAC, ou par « ip: » et l'adresse quand la MAC est inconnue.
    private final Map<String, Appareil> parCle = new LinkedHashMap<>();
    private boolean arpLisible = true;

    // --- La table ARP

    // Les lignes complètes de /proc/net/arp (drapeau 0x2, une vraie MAC).
    static List<Ligne> lireArp(String texte)
    {
        List<Ligne> l = new ArrayList<>();
        if (texte == null)
            return l;
        for (String ligne : texte.split("\n"))
        {
            String[] c = ligne.trim().split("\\s+");
            if (c.length < 6 || !c[1].startsWith("0x"))
                continue;
            int drapeaux;
            try
            {
                drapeaux = Integer.decode(c[2]);
            }
            catch (NumberFormatException e)
            {
                continue;
            }
            String mac = c[3].toLowerCase(Locale.ROOT);
            if ((drapeaux & 2) == 0 || mac.equals("00:00:00:00:00:00")
                || !mac.matches("([0-9a-f]{2}:){5}[0-9a-f]{2}"))
                continue;
            l.add(new Ligne(c[0], mac, c[5]));
        }
        return l;
    }

    // Une lecture de la table (null : illisible) ; iface vide : toutes.
    synchronized void arp(String texte, String iface, long ms)
    {
        arpLisible = texte != null;
        for (Ligne g : lireArp(texte))
        {
            if (iface != null && !iface.isEmpty() && !iface.equals(g.iface))
                continue;
            Appareil a = parCle.get(g.mac);
            if (a == null)
            {
                parCle.remove("ip:" + g.ip);
                a = new Appareil(g.mac);
                parCle.put(g.mac, a);
            }
            if (!a.ip.equals(g.ip))
            {
                a.ip = g.ip;
                a.nom = "";
                a.ios = -1;
                a.nomMs = 0;
            }
            a.vuMs = ms;
        }
        oublier(ms);
    }

    // Une adresse qui a répondu (la recherche par pings).
    synchronized void vu(String ip, long ms)
    {
        Appareil a = parIp(ip);
        if (a == null)
        {
            a = new Appareil("");
            a.ip = ip;
            parCle.put("ip:" + ip, a);
        }
        a.vuMs = ms;
        oublier(ms);
    }

    private void oublier(long ms)
    {
        parCle.values().removeIf(a -> ms - Math.max(a.vuMs, a.reponseMs) > OUBLI_MS);
    }

    private Appareil parIp(String ip)
    {
        for (Appareil a : parCle.values())
            if (a.ip.equals(ip))
                return a;
        return null;
    }

    synchronized boolean arpLisible()
    {
        return arpLisible;
    }

    synchronized boolean connue(String ip)
    {
        return parIp(ip) != null;
    }

    // Une DS et un iPhone répondent : la recherche peut ralentir.
    synchronized boolean auComplet(long ms)
    {
        boolean ds = false, iphone = false;
        for (Appareil a : parCle.values())
        {
            if (a.reponseMs == 0 || ms - a.reponseMs > REPOND_MS)
                continue;
            int s = sorte(a.mac, a.ttl, a.nom, a.ios);
            ds |= s == DS;
            iphone |= s == IPHONE;
        }
        return ds && iphone;
    }

    // --- Les pings

    private static final Pattern PING = Pattern.compile("ttl=(\\d+)\\s+time=([0-9.]+)\\s*ms");

    // La réponse de /system/bin/ping : { dixièmes de ms, ttl }, null sinon.
    static int[] lirePing(String sortie)
    {
        if (sortie == null)
            return null;
        Matcher m = PING.matcher(sortie);
        if (!m.find())
            return null;
        int ttl = Integer.parseInt(m.group(1));
        int dixiemes = (int) Math.round(Double.parseDouble(m.group(2)) * 10);
        return new int[] { dixiemes, ttl };
    }

    static final class Cible
    {
        final String cle, ip;
        final long periodeMs;

        Cible(String cle, String ip, long periodeMs)
        {
            this.cle = cle;
            this.ip = ip;
            this.periodeMs = periodeMs;
        }
    }

    private boolean dsRepond(long ms)
    {
        for (Appareil a : parCle.values())
            if (a.reponseMs != 0 && ms - a.reponseMs <= REPOND_MS && sorte(a.mac, a.ttl, a.nom, a.ios) == DS)
                return true;
        return false;
    }

    // Ceux à pinguer, et à quelle cadence : la DS deux fois par seconde ;
    // l'iPhone dix fois tant qu'une DS répond (sa radio reste éveillée : 3 à
    // 5 ms au lieu de 60 à 140), une fois sinon (il dort, sa batterie dure) ;
    // les autres une fois.
    synchronized List<Cible> cibles(long ms)
    {
        boolean ds = dsRepond(ms);
        List<Cible> l = new ArrayList<>();
        for (Map.Entry<String, Appareil> e : parCle.entrySet())
        {
            Appareil a = e.getValue();
            int s = sorte(a.mac, a.ttl, a.nom, a.ios);
            long p = s == DS ? DS_MS : s == IPHONE && ds ? EVEIL_MS : LENT_MS;
            l.add(new Cible(e.getKey(), a.ip, p));
        }
        return l;
    }

    // Ceux dont il faut la durée de vie (/system/bin/ping la dit) : toutes
    // les 2 s tant qu'elle n'est pas sue, puis toutes les minutes. { clé, ip }
    synchronized List<String[]> aSonderTtl(long ms)
    {
        List<String[]> l = new ArrayList<>();
        for (Map.Entry<String, Appareil> e : parCle.entrySet())
        {
            Appareil a = e.getValue();
            if (a.ttlMs != 0 && ms - a.ttlMs < (a.ttl == 0 ? 2000 : 60000))
                continue;
            a.ttlMs = ms;
            l.add(new String[] { e.getKey(), a.ip });
        }
        return l;
    }

    synchronized void dureeDeVie(String cle, int ttl, long ms)
    {
        Appareil a = parCle.get(cle);
        if (a == null || ttl <= 0)
            return;
        a.ttl = ttl;
        a.reponseMs = ms;
    }

    // Un ping : son aller-retour en dixièmes de ms, ou PERDU.
    synchronized void mesure(String cle, int dixiemes, long ms)
    {
        Appareil a = parCle.get(cle);
        if (a == null)
            return;
        a.envoyesCette++;
        if (dixiemes == PERDU)
        {
            a.perdusCette++;
            return;
        }
        a.reponseMs = ms;
        if (a.nCette < a.cette.length)
            a.cette[a.nCette++] = dixiemes;
        a.recents[a.posRecents] = dixiemes;
        a.recentsMs[a.posRecents] = ms;
        a.posRecents = (a.posRecents + 1) % a.recents.length;
        if (a.nRecents < a.recents.length)
            a.nRecents++;
    }

    // La seconde finie entre dans l'histoire de chacun (s'il a été pingué).
    synchronized void seconde()
    {
        for (Appareil a : parCle.values())
        {
            if (a.envoyesCette == 0)
                continue;
            a.rtt[a.posRtt] = mediane(Arrays.copyOf(a.cette, a.nCette), a.nCette);
            a.envoyes[a.posRtt] = a.envoyesCette;
            a.perdus[a.posRtt] = a.perdusCette;
            a.posRtt = (a.posRtt + 1) % HISTOIRE;
            if (a.nRtt < HISTOIRE)
                a.nRtt++;
            a.nCette = a.envoyesCette = a.perdusCette = 0;
        }
    }

    // --- Les noms (mDNS)

    // Ceux à qui demander leur nom : { clé, ip }. Pas une DS (elle n'a pas de
    // mDNS), une demande toutes les NOM_MS au plus.
    synchronized List<String[]> aNommer(long ms)
    {
        List<String[]> l = new ArrayList<>();
        for (Map.Entry<String, Appareil> e : parCle.entrySet())
        {
            Appareil a = e.getValue();
            if ((!a.nom.isEmpty() && a.ios >= 0) || sorte(a.mac, a.ttl, "", -1) == DS)
                continue;
            if (a.nomMs != 0 && ms - a.nomMs < NOM_MS)
                continue;
            if (ms - a.vuMs > VU_MS && ms - a.reponseMs > VU_MS)
                continue;
            a.nomMs = ms;
            l.add(new String[] { e.getKey(), a.ip });
        }
        return l;
    }

    // Ce qu'a répondu l'appareil : son nom (null : rien), ses services (ios :
    // 1 ceux d'iOS, 0 d'autres, -1 rien).
    synchronized void nommer(String cle, String nom, int ios)
    {
        Appareil a = parCle.get(cle);
        if (a == null)
            return;
        if (nom != null && !nom.isEmpty())
            a.nom = nom;
        if (ios >= 0)
            a.ios = ios;
    }

    // Une question PTR, posée à l'appareil lui-même sur le port 5353.
    static byte[] requete(String nom, int id)
    {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int[] tete = { id >> 8, id, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0 };
        for (int v : tete)
            b.write(v & 0xff);
        for (String e : nom.split("\\."))
        {
            byte[] x = e.getBytes(StandardCharsets.UTF_8);
            if (x.length == 0 || x.length > 63)
                return null;
            b.write(x.length);
            b.write(x, 0, x.length);
        }
        b.write(0);
        b.write(0);
        b.write(12);        // PTR
        b.write(0x80);      // réponse directe demandée
        b.write(1);         // IN
        return b.toByteArray();
    }

    // « Quel nom pour cette adresse ? » (PTR de x.x.x.x.in-addr.arpa).
    static byte[] requeteInverse(String ip, int id)
    {
        String[] o = ip.split("\\.");
        if (o.length != 4)
            return null;
        return requete(o[3] + "." + o[2] + "." + o[1] + "." + o[0] + ".in-addr.arpa", id);
    }

    // « Quels services annonces-tu ? »
    static byte[] requeteServices(int id)
    {
        return requete("_services._dns-sd._udp.local", id);
    }

    // Un iPhone (ou un iPad) annonce la synchro Wi-Fi d'iOS ; un Mac, non.
    static int iosDe(List<String> services)
    {
        if (services == null)
            return -1;
        for (String x : services)
            if (x.toLowerCase(Locale.ROOT).startsWith("_apple-mobdev2."))
                return 1;
        return 0;
    }

    private static int u16(byte[] b, int p)
    {
        return ((b[p] & 0xff) << 8) | (b[p + 1] & 0xff);
    }

    private static int sauterNom(byte[] b, int n, int p)
    {
        while (true)
        {
            if (p >= n)
                throw new IndexOutOfBoundsException();
            int l = b[p] & 0xff;
            if (l == 0)
                return p + 1;
            if ((l & 0xc0) == 0xc0)
                return p + 2;
            p += 1 + l;
        }
    }

    private static String lireNom(byte[] b, int n, int p)
    {
        StringBuilder s = new StringBuilder();
        int sauts = 0;
        while (true)
        {
            if (p >= n || sauts > 16)
                return null;
            int l = b[p] & 0xff;
            if (l == 0)
                break;
            if ((l & 0xc0) == 0xc0)
            {
                if (p + 1 >= n)
                    return null;
                p = ((l & 0x3f) << 8) | (b[p + 1] & 0xff);
                sauts++;
                continue;
            }
            if (p + 1 + l > n)
                return null;
            if (s.length() > 0)
                s.append('.');
            s.append(new String(b, p + 1, l, StandardCharsets.UTF_8));
            p += 1 + l;
        }
        return s.toString();
    }

    // Le premier nom PTR d'une réponse DNS, null sinon.
    static String lireReponseInverse(byte[] b, int n)
    {
        List<String> l = lirePtr(b, n);
        return l == null || l.isEmpty() ? null : l.get(0);
    }

    // Les noms PTR d'une réponse DNS (réponses et ajouts), null si elle est
    // abîmée ou n'en est pas une.
    static List<String> lirePtr(byte[] b, int n)
    {
        List<String> noms = new ArrayList<>();
        try
        {
            if (b == null || n < 12 || (b[2] & 0x80) == 0)
                return null;
            int qd = u16(b, 4), reste = u16(b, 6) + u16(b, 8) + u16(b, 10);
            int p = 12;
            for (int i = 0; i < qd; i++)
                p = sauterNom(b, n, p) + 4;
            for (int i = 0; i < reste; i++)
            {
                p = sauterNom(b, n, p);
                if (p + 10 > n)
                    return null;
                int type = u16(b, p), longueur = u16(b, p + 8);
                int donnees = p + 10;
                if (donnees + longueur > n)
                    return null;
                if (type == 12)
                {
                    String nom = lireNom(b, n, donnees);
                    if (nom == null)
                        return null;
                    noms.add(nom);
                }
                p = donnees + longueur;
            }
        }
        catch (IndexOutOfBoundsException e)
        {
            return null;
        }
        return noms;
    }

    // « iPhone-de-Laz.local. » → « iPhone de Laz ».
    static String nomLisible(String hote)
    {
        if (hote == null)
            return "";
        String s = hote.trim();
        if (s.endsWith("."))
            s = s.substring(0, s.length() - 1);
        if (s.toLowerCase(Locale.ROOT).endsWith(".local"))
            s = s.substring(0, s.length() - 6);
        return s.replace('-', ' ').trim();
    }

    // --- Reconnaître

    static boolean macNintendo(String mac)
    {
        return mac.length() >= 8 && Arrays.asList(NINTENDO).contains(mac.substring(0, 8));
    }

    // Une MAC « locale » : tirée au hasard (l'adresse privée d'un iPhone).
    static boolean macLocale(String mac)
    {
        try
        {
            return (Integer.parseInt(mac.substring(0, 2), 16) & 2) != 0;
        }
        catch (RuntimeException e)
        {
            return false;
        }
    }

    // mac vide : inconnue ; ttl 0 : pas encore de réponse ; ios -1 : pas su.
    static int sorte(String mac, int ttl, String nom, int ios)
    {
        // La pile IP de la DS (lwIP de dswifi) répond aux pings avec 255 ;
        // iOS, macOS et Android avec 64.
        if (macNintendo(mac) || ttl == 255)
            return DS;
        String n = nom.toLowerCase(Locale.ROOT);
        if (ios == 1)
            return n.contains("ipad") ? AUTRE : IPHONE;
        if (n.contains("iphone"))
            return IPHONE;
        if (!n.isEmpty() || ios == 0)
            return AUTRE;
        // Sans nom : une MAC privée, ou sans MAC un appareil qui répond comme
        // un téléphone, est l'iPhone (le Mac, lui, dit son nom).
        if (mac.isEmpty() ? ttl > 0 && ttl <= 128 : macLocale(mac))
            return IPHONE;
        return AUTRE;
    }

    // --- Les cartes

    static int mediane(int[] v, int derniers)
    {
        int[] t = new int[Math.min(derniers, v.length)];
        int n = 0;
        for (int i = v.length - t.length; i < v.length; i++)
            if (v[i] != PERDU)
                t[n++] = v[i];
        if (n == 0)
            return PERDU;
        Arrays.sort(t, 0, n);
        return t[n / 2];
    }

    private static long ipValeur(String ip)
    {
        long v = 0;
        for (String o : ip.split("\\."))
        {
            try
            {
                v = v * 256 + Integer.parseInt(o);
            }
            catch (NumberFormatException e)
            {
                v = v * 256;
            }
        }
        return v;
    }

    private static Carte attendue(int sorte)
    {
        Carte c = new Carte();
        c.sorte = sorte;
        c.attendu = true;
        return c;
    }

    private static boolean contient(List<Carte> l, int sorte)
    {
        for (Carte c : l)
            if (c.sorte == sorte)
                return true;
        return false;
    }

    // Les cartes : les DS, puis les iPhone, puis les autres ; chaque sorte,
    // les présents d'abord. Une DS et un iPhone ont toujours leur carte,
    // « attendue » s'ils ne sont pas là.
    synchronized List<Carte> cartes(long ms)
    {
        List<Carte> l = new ArrayList<>();
        for (Appareil a : parCle.values())
        {
            Carte c = new Carte();
            c.sorte = sorte(a.mac, a.ttl, a.nom, a.ios);
            c.nom = a.nom;
            c.ip = a.ip;
            c.present = ms - a.vuMs <= VU_MS || ms - a.reponseMs <= VU_MS;
            c.repond = a.reponseMs != 0 && ms - a.reponseMs <= REPOND_MS;
            c.rtt = new int[a.nRtt];
            int envoyes = 0, perdus = 0;
            for (int i = 0; i < a.nRtt; i++)
            {
                int k = (a.posRtt - a.nRtt + i + HISTOIRE) % HISTOIRE;
                c.rtt[i] = a.rtt[k];
                envoyes += a.envoyes[k];
                perdus += a.perdus[k];
            }
            int[] r = new int[a.nRecents];
            int n = 0;
            for (int i = 0; i < a.nRecents; i++)
                if (ms - a.recentsMs[i] <= RECENT_MS)
                    r[n++] = a.recents[i];
            c.mediane = mediane(Arrays.copyOf(r, n), n);
            c.perte = envoyes == 0 ? 0 : (perdus * 100 + envoyes / 2) / envoyes;
            l.add(c);
        }
        Collections.sort(l, (x, y) -> {
            if (x.sorte != y.sorte)
                return x.sorte - y.sorte;
            if (x.present != y.present)
                return x.present ? -1 : 1;
            return Long.compare(ipValeur(x.ip), ipValeur(y.ip));
        });
        if (!contient(l, DS))
            l.add(0, attendue(DS));
        if (!contient(l, IPHONE))
        {
            int i = 0;
            while (i < l.size() && l.get(i).sorte == DS)
                i++;
            l.add(i, attendue(IPHONE));
        }
        return l;
    }
}
