package xyz.lazbutton.takotakt.box;

// Le miroir sourd en C (box/jni : spectateur.c sur source/coeur/ensemble.c,
// le protocole du miroir tel quel). Les heures sont celles de
// System.nanoTime.
final class Coeur
{
    static
    {
        System.loadLibrary("coeur");
    }

    // L'état : les cases d'etat().
    static final int SUIT = 0, CALE = 1, PRET = 2, JOUE = 3, TEMPO = 4, TICK = 5, TICK_NS = 6, PROJETS = 7,
        RECUS = 8, SAUTS = 9, TARD = 10, PERDUES = 11, ALLER_RETOUR_US = 12;

    private Coeur()
    {
    }

    static final int PROGRESSIONS = 8;      // NB_PROGRESSIONS de projet.h

    static native void init(String nom, int id);
    static native void rejoindre();
    static native void quitter();
    static native byte[] bonjour();
    // Un paquet du chef ; la réponse à lui renvoyer (null : aucune).
    static native byte[] recevoir(byte[] paquet, int n);
    static native boolean chefMuet();
    // Quatre nombres par décision : son heure (−1 : tout de suite), type | a
    // << 8 | b << 16 | c << 24, v1, v2. Null : aucune.
    static native long[] decisions();
    static native long[] etat();
    static native String projetNom();
    static native String[] accords(int progression);    // ceux d'une progression du projet, 0 (A) à PROGRESSIONS − 1
    static native String[] scenes();
    static native int[] canaux();
    static native byte[] live();
}
