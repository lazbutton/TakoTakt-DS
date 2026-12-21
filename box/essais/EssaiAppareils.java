package xyz.lazbutton.takotakt.box;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;

// L'essai de la box, sur le Mac (outils/box.sh le lance avant de fabriquer
// l'appli) : la table ARP, les pings, les noms mDNS, la sorte de chaque
// appareil et les cartes de l'écran.
public final class EssaiAppareils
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

    private static final String DS_MAC = "00:09:bf:12:34:56";       // Nintendo
    private static final String IPHONE_MAC = "6a:1f:22:33:44:55";   // privée (locale)
    private static final String MAC_MAC = "3c:22:fb:01:02:03";      // Apple, globale

    // Un ping qui revient (d dixièmes de ms, cette durée de vie) ou perdu.
    private static void ping(Appareils a, String cle, int d, int ttl, long ms)
    {
        a.mesure(cle, d, ms);
        if (d != Appareils.PERDU)
            a.dureeDeVie(cle, ttl, ms);
    }

    private static Appareils.Cible cible(Appareils a, String cle, long ms)
    {
        for (Appareils.Cible c : a.cibles(ms))
            if (c.cle.equals(cle))
                return c;
        return null;
    }

    private static String table(String... lignes)
    {
        StringBuilder s = new StringBuilder("IP address       HW type     Flags       HW address            Mask     Device\n");
        for (String l : lignes)
            s.append(l).append('\n');
        return s.toString();
    }

    private static void essaiArp()
    {
        String t = table(
            "192.168.210.12   0x1         0x2         00:09:BF:12:34:56     *        wlan0",
            "192.168.210.40   0x1         0x2         " + IPHONE_MAC + "     *        wlan0",
            "192.168.210.77   0x1         0x0         00:00:00:00:00:00     *        wlan0",
            "192.168.210.78   0x1         0x2         00:00:00:00:00:00     *        wlan0",
            "10.0.0.2         0x1         0x6         aa:bb:cc:dd:ee:ff     *        rmnet0",
            "abîmée");
        List<Appareils.Ligne> l = Appareils.lireArp(t);
        verifier(l.size() == 3, "trois lignes complètes (" + l.size() + ")");
        verifier(l.get(0).mac.equals(DS_MAC), "la MAC en minuscules");
        verifier(l.get(0).ip.equals("192.168.210.12") && l.get(0).iface.equals("wlan0"), "ip et interface");
        verifier(l.get(2).iface.equals("rmnet0"), "le drapeau 0x6 compte (0x2 dedans)");
        verifier(Appareils.lireArp(null).isEmpty(), "pas de table");

        Appareils a = new Appareils();
        a.arp(t, "wlan0", 1000);
        verifier(a.cibles(1000).size() == 2, "seule l'interface du point d'accès");
        verifier(a.connue("192.168.210.40") && !a.connue("10.0.0.2"), "adresses connues");
        verifier(a.arpLisible(), "table lisible");
        a.arp(null, "wlan0", 2000);
        verifier(!a.arpLisible(), "table illisible");
        verifier(a.cibles(2000).size() == 2, "une table illisible n'oublie personne");
    }

    private static void essaiPing()
    {
        int[] r = Appareils.lirePing("PING 192.168.210.12 (192.168.210.12) 56(84) bytes of data.\n"
            + "64 bytes from 192.168.210.12: icmp_seq=1 ttl=255 time=3.21 ms\n\n"
            + "--- 192.168.210.12 ping statistics ---\n1 packets transmitted, 1 received, 0% packet loss, time 0ms\n");
        verifier(r != null && r[0] == 32 && r[1] == 255, "ping lu (3,2 ms, ttl 255)");
        r = Appareils.lirePing("64 bytes from 192.168.210.40: icmp_seq=1 ttl=64 time=112 ms");
        verifier(r != null && r[0] == 1120 && r[1] == 64, "ping sans décimales");
        verifier(Appareils.lirePing("1 packets transmitted, 0 received, 100% packet loss") == null, "ping perdu");
        verifier(Appareils.lirePing(null) == null, "pas de sortie");
    }

    // Une réponse mDNS comme celle d'un iPhone : la question, puis un PTR
    // dont le nom se termine par un renvoi (compression) vers « local ».
    private static byte[] reponse(String ip, String hote)
    {
        byte[] q = Appareils.requeteInverse(ip, 0);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        b.write(q, 0, 12);
        byte[] t = b.toByteArray();
        t[2] = (byte) 0x84;     // réponse, autorité
        t[7] = 1;               // une réponse
        b.reset();
        b.write(t, 0, 12);
        b.write(q, 12, q.length - 12);
        int nomQuestion = 12;
        b.write(0xc0);
        b.write(nomQuestion);
        int[] champs = { 0, 12, 0x80, 1, 0, 0, 0, 120 };
        for (int v : champs)
            b.write(v);
        byte[] h = hote.getBytes(StandardCharsets.UTF_8);
        byte[] l = "local".getBytes(StandardCharsets.US_ASCII);
        int longueur = 1 + h.length + 1 + l.length + 1;
        b.write(longueur >> 8);
        b.write(longueur);
        b.write(h.length);
        b.write(h, 0, h.length);
        b.write(l.length);
        b.write(l, 0, l.length);
        b.write(0);
        return b.toByteArray();
    }

    private static void essaiMdns()
    {
        byte[] q = Appareils.requeteInverse("192.168.210.40", 0x1234);
        String texte = new String(q, StandardCharsets.ISO_8859_1);
        verifier(q[0] == 0x12 && q[1] == 0x34, "l'identifiant");
        verifier(texte.contains("\u000240\u0003210\u0003168\u0003192\u0007in-addr\u0004arpa\u0000"), "le nom inversé");
        verifier(q[q.length - 3] == 12, "une question PTR");
        verifier(Appareils.requeteInverse("pas une ip", 0) == null, "adresse abîmée");
        verifier(Appareils.lireReponseInverse(q, q.length) == null, "une question n'est pas une réponse");

        byte[] r = reponse("192.168.210.40", "iPhone-de-Laz");
        String nom = Appareils.lireReponseInverse(r, r.length);
        verifier("iPhone-de-Laz.local".equals(nom), "nom lu (" + nom + ")");
        verifier(Appareils.nomLisible(nom).equals("iPhone de Laz"), "nom lisible");
        verifier(Appareils.nomLisible("MacBook-Pro.local.").equals("MacBook Pro"), "point final");
        boolean rien = true;
        for (int n = 0; n < r.length; n++)
            if (Appareils.lireReponseInverse(r, n) != null)
                rien = false;
        verifier(rien, "une réponse tronquée ne donne rien");
        byte[] boucle = r.clone();
        int donnees = q.length + 12;                // le nom du PTR
        boucle[donnees] = (byte) 0xc0;
        boucle[donnees + 1] = (byte) donnees;       // un renvoi vers lui-même
        verifier(Appareils.lireReponseInverse(boucle, boucle.length) == null, "un renvoi en boucle ne donne rien");
    }

    // La réponse d'un iPhone à « quels services ? » (relevée sur un vrai).
    private static byte[] services(String... noms)
    {
        byte[] q = Appareils.requeteServices(0);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] t = q.clone();
        t[2] = (byte) 0x84;
        t[7] = (byte) noms.length;
        b.write(t, 0, q.length);
        for (String n : noms)
        {
            b.write(0xc0);
            b.write(12);
            int[] champs = { 0, 12, 0, 1, 0, 0, 0x11, 0x94 };
            for (int v : champs)
                b.write(v);
            byte[] x = n.getBytes(StandardCharsets.US_ASCII);
            int longueur = 1 + x.length + 2;
            b.write(longueur >> 8);
            b.write(longueur);
            b.write(x.length);
            b.write(x, 0, x.length);
            b.write(0xc0);      // « _tcp.local » : un renvoi dans la question
            b.write(12 + 1 + "_services".length() + 1 + "_dns-sd".length() + 1 + "_udp".length());
        }
        return b.toByteArray();
    }

    private static void essaiServices()
    {
        byte[] r = services("_asquic", "_apple-mobdev2", "_remotepairing");
        List<String> l = Appareils.lirePtr(r, r.length);
        verifier(l != null && l.size() == 3, "trois services");
        verifier(l != null && l.get(1).equals("_apple-mobdev2.local"), "le renvoi suivi (" + (l == null ? null : l.get(1)) + ")");
        verifier(Appareils.iosDe(l) == 1, "la synchro d'iOS : un iPhone");
        r = services("_ssh", "_device-info");
        verifier(Appareils.iosDe(Appareils.lirePtr(r, r.length)) == 0, "un Mac");
        verifier(Appareils.iosDe(null) == -1, "pas de réponse");
        verifier(Appareils.lirePtr(Appareils.requeteServices(1), 40) == null, "une question n'est pas une réponse");
        verifier(Appareils.requete("trop.." + "x", 0) == null, "étiquette vide");
    }

    private static void essaiSorte()
    {
        verifier(Appareils.macNintendo(DS_MAC), "OUI de Nintendo");
        verifier(Appareils.macLocale(IPHONE_MAC) && !Appareils.macLocale(DS_MAC), "MAC locale");
        verifier(Appareils.sorte(DS_MAC, 0, "", -1) == Appareils.DS, "DS à sa MAC");
        verifier(Appareils.sorte("02:11:22:33:44:55", 255, "", -1) == Appareils.DS, "DS à son ttl");
        verifier(Appareils.sorte(IPHONE_MAC, 64, "", -1) == Appareils.IPHONE, "iPhone à sa MAC privée");
        verifier(Appareils.sorte(MAC_MAC, 64, "", -1) == Appareils.AUTRE, "un Mac sans nom");
        verifier(Appareils.sorte(MAC_MAC, 64, "iPhone de Laz", -1) == Appareils.IPHONE, "iPhone à son nom");
        verifier(Appareils.sorte(IPHONE_MAC, 64, "MacBook Pro", -1) == Appareils.AUTRE, "le nom passe avant la MAC");
        verifier(Appareils.sorte("", 64, "laz button", 1) == Appareils.IPHONE, "un iPhone renommé, à ses services");
        verifier(Appareils.sorte("", 64, "iPad de Laz", 1) == Appareils.AUTRE, "un iPad");
        verifier(Appareils.sorte("", 64, "", 0) == Appareils.AUTRE, "d'autres services : pas un iPhone");
        verifier(Appareils.sorte("", 255, "", 1) == Appareils.DS, "le ttl de la DS d'abord");
    }

    // Sans table ARP (l'Android 14 du Logicom) : trouvés par des pings, la
    // MAC inconnue ; la DS à son ttl de 255, l'iPhone à son ttl de 64.
    private static void essaiSansArp()
    {
        verifier(Appareils.sorte("", 255, "", -1) == Appareils.DS, "sans MAC, DS à son ttl");
        verifier(Appareils.sorte("", 64, "", -1) == Appareils.IPHONE, "sans MAC ni nom, ttl 64 : l'iPhone");
        verifier(Appareils.sorte("", 0, "", -1) == Appareils.AUTRE, "sans réponse encore : on ne sait pas");
        verifier(Appareils.sorte("", 64, "MacBook Pro", -1) == Appareils.AUTRE, "sans MAC, le Mac à son nom");

        Appareils a = new Appareils();
        a.arp(null, "", 1000);
        a.vu("192.168.210.12", 1000);
        a.vu("192.168.210.40", 1200);
        a.vu("192.168.210.12", 1300);
        List<Appareils.Cible> p = a.cibles(1300);
        verifier(p.size() == 2 && p.get(0).cle.equals("ip:192.168.210.12"), "une clé par adresse");
        verifier(p.get(0).periodeMs == Appareils.LENT_MS && p.get(1).periodeMs == Appareils.LENT_MS, "sans réponse : lentement");
        verifier(a.connue("192.168.210.40"), "adresse connue");
        verifier(!a.auComplet(1300), "personne ne répond encore");
        List<String[]> ttl = a.aSonderTtl(1300);
        verifier(ttl.size() == 2, "la durée de vie demandée à chacun");
        verifier(a.aSonderTtl(2000).isEmpty() && a.aSonderTtl(3300).size() == 2, "toutes les 2 s tant qu'elle n'est pas sue");
        ping(a, "ip:192.168.210.12", 25, 255, 1400);
        ping(a, "ip:192.168.210.40", 60, 64, 1400);
        verifier(a.aSonderTtl(5300).isEmpty() && a.aSonderTtl(3300 + 60000).size() == 2, "puis toutes les minutes");
        verifier(cible(a, "ip:192.168.210.12", 1500).periodeMs == Appareils.DS_MS, "la DS deux fois par seconde");
        verifier(cible(a, "ip:192.168.210.40", 1500).periodeMs == Appareils.EVEIL_MS, "l'iPhone tenu éveillé, la DS là");
        verifier(cible(a, "ip:192.168.210.40", 1400 + Appareils.REPOND_MS + 1).periodeMs == Appareils.LENT_MS,
                 "la DS muette : l'iPhone peut dormir");
        List<Appareils.Carte> c = a.cartes(1500);
        verifier(c.size() == 2 && c.get(0).sorte == Appareils.DS && !c.get(0).attendu
                 && c.get(1).sorte == Appareils.IPHONE && !c.get(1).attendu, "la DS et l'iPhone reconnus au ping");
        verifier(a.auComplet(1500), "les deux répondent");
        verifier(!a.auComplet(1500 + Appareils.REPOND_MS + 1), "plus de réponse");
        List<String[]> n = a.aNommer(1500);
        verifier(n.size() == 1 && n.get(0)[1].equals("192.168.210.40"), "le nom demandé à l'iPhone seul");

        // l'iPhone se tait : hors ligne au bout de VU_MS (les pings, pas la recherche, le gardent)
        for (int i = 0; i < 20; i++)
            ping(a, "ip:192.168.210.12", 25, 255, 2000 + i * 1000);
        c = a.cartes(2000 + 19 * 1000);
        verifier(c.get(0).present && !c.get(1).present, "la DS là, l'iPhone hors ligne");

        // la table ARP lisible remplace la clé d'adresse par la MAC
        a.arp(table("192.168.210.12   0x1         0x2         " + DS_MAC + "     *        wlan0"), "wlan0", 30000);
        boolean mac = false, ip = false;
        for (Appareils.Cible x : a.cibles(30000))
        {
            mac |= x.cle.equals(DS_MAC);
            ip |= x.cle.equals("ip:192.168.210.12");
        }
        verifier(mac && !ip, "la MAC remplace l'adresse");
    }

    private static void essaiCartes()
    {
        Appareils a = new Appareils();
        List<Appareils.Carte> c = a.cartes(0);
        verifier(c.size() == 2 && c.get(0).sorte == Appareils.DS && c.get(0).attendu
                 && c.get(1).sorte == Appareils.IPHONE && c.get(1).attendu, "deux places attendues");

        String t = table(
            "192.168.210.90   0x1         0x2         " + MAC_MAC + "     *        wlan0",
            "192.168.210.12   0x1         0x2         " + DS_MAC + "     *        wlan0");
        a.arp(t, "wlan0", 1000);
        c = a.cartes(1000);
        verifier(c.size() == 3, "DS, iPhone attendu, autre (" + c.size() + ")");
        verifier(c.get(0).sorte == Appareils.DS && !c.get(0).attendu && c.get(0).present, "la DS d'abord");
        verifier(c.get(1).sorte == Appareils.IPHONE && c.get(1).attendu, "puis la place de l'iPhone");
        verifier(c.get(2).sorte == Appareils.AUTRE, "puis les autres");
        verifier(!c.get(0).repond && c.get(0).mediane == Appareils.PERDU, "pas encore de ping");

        // une seconde : trois réponses et une perte ; la suivante, rien que des pertes
        ping(a, DS_MAC, 10, 255, 1100);
        ping(a, DS_MAC, 30, 255, 1200);
        ping(a, DS_MAC, Appareils.PERDU, 0, 1300);
        ping(a, DS_MAC, 20, 255, 1400);
        c = a.cartes(1500);
        Appareils.Carte ds = c.get(0);
        verifier(ds.repond, "la DS répond");
        verifier(ds.mediane == 20, "médiane (" + ds.mediane + ")");
        verifier(ds.rtt.length == 0, "pas d'histoire avant la fin de la seconde");
        a.seconde();
        ping(a, DS_MAC, Appareils.PERDU, 0, 2100);
        a.seconde();
        a.seconde();        // une seconde sans ping : rien dans l'histoire
        c = a.cartes(2500);
        ds = c.get(0);
        verifier(ds.rtt.length == 2 && ds.rtt[0] == 20 && ds.rtt[1] == Appareils.PERDU, "l'histoire, une case par seconde");
        verifier(ds.perte == 40, "deux perdus sur cinq (" + ds.perte + ")");
        verifier(ds.mediane == 20, "la médiane des réponses récentes");
        verifier(a.cartes(1400 + Appareils.RECENT_MS + 1).get(0).mediane == Appareils.PERDU, "trop vieilles pour la médiane");

        for (int i = 0; i < Appareils.HISTOIRE + 5; i++)
        {
            for (int k = 0; k < 10; k++)
                ping(a, DS_MAC, 40 + i + k, 255, 3000 + i * 1000 + k * 100);
            a.seconde();
        }
        c = a.cartes(3000 + (Appareils.HISTOIRE + 5) * 1000);
        int[] h = c.get(0).rtt;
        verifier(h.length == Appareils.HISTOIRE && h[Appareils.HISTOIRE - 1] == 40 + Appareils.HISTOIRE + 4 + 5,
                 "l'histoire tourne, la médiane de chaque seconde");
        verifier(c.get(0).perte == 0, "plus de perte dans l'histoire");
        for (int k = 0; k < 40; k++)
            ping(a, DS_MAC, k, 255, 100000 + k);
        verifier(a.cartes(100040).get(0).repond, "plus de 32 pings dans une seconde");
        a.seconde();

        long T = 200000;      // après les pings ci-dessus
        // l'iPhone arrive : sa carte prend la place attendue
        a.arp(t + "192.168.210.40   0x1         0x2         " + IPHONE_MAC + "     *        wlan0\n", "wlan0", T);
        c = a.cartes(T);
        verifier(c.size() == 3 && c.get(1).sorte == Appareils.IPHONE && !c.get(1).attendu, "l'iPhone à sa place");
        List<String[]> noms = a.aNommer(T);
        verifier(noms.size() == 2, "on demande leur nom à l'iPhone et au Mac, pas à la DS (" + noms.size() + ")");
        verifier(a.aNommer(T + 500).isEmpty(), "pas deux demandes de suite");
        verifier(a.aNommer(T + Appareils.NOM_MS).size() == 2, "on redemande plus tard");
        a.nommer(MAC_MAC, "MacBook Pro", 0);
        a.nommer(IPHONE_MAC, "iPhone de Laz", 1);
        c = a.cartes(T);
        verifier(c.get(1).nom.equals("iPhone de Laz") && c.get(2).nom.equals("MacBook Pro"), "les noms");
        verifier(a.aNommer(T + 2 * Appareils.NOM_MS).isEmpty(), "plus rien à demander");

        // la DS part : hors ligne, puis oubliée
        long ms = T + Appareils.VU_MS + 1;
        a.arp(table("192.168.210.40   0x1         0x2         " + IPHONE_MAC + "     *        wlan0"), "wlan0", ms);
        c = a.cartes(ms);
        verifier(c.get(0).sorte == Appareils.DS && !c.get(0).present && !c.get(0).attendu, "la DS hors ligne");
        verifier(!c.get(0).repond, "et muette");
        ms = T + Appareils.OUBLI_MS + 1;
        a.arp(table("192.168.210.40   0x1         0x2         " + IPHONE_MAC + "     *        wlan0"), "wlan0", ms);
        c = a.cartes(ms);
        verifier(c.get(0).attendu, "la DS oubliée, sa place attendue");

        // une nouvelle adresse fait oublier le nom
        a.arp(table("192.168.210.41   0x1         0x2         " + IPHONE_MAC + "     *        wlan0"), "wlan0", ms + 1000);
        c = a.cartes(ms + 1000);
        verifier(c.get(1).ip.equals("192.168.210.41") && c.get(1).nom.isEmpty(), "nouvelle adresse, nom à redemander");

        verifier(Appareils.mediane(new int[] { Appareils.PERDU, Appareils.PERDU }, 10) == Appareils.PERDU, "médiane sans réponse");
    }

    public static void main(String[] args)
    {
        essaiArp();
        essaiPing();
        essaiMdns();
        essaiServices();
        essaiSorte();
        essaiSansArp();
        essaiCartes();
        System.out.println("box : " + verifications + " vérifications, " + echecs + " échec" + (echecs > 1 ? "s" : ""));
        System.exit(echecs == 0 ? 0 : 1);
    }
}
