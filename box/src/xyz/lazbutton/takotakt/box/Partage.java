package xyz.lazbutton.takotakt.box;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Proxy;
import java.util.ArrayList;
import java.util.concurrent.Executor;

// Le point d'accès d'Android : son état (les annonces d'Android, que tout le
// monde reçoit : celle du point d'accès à chaque changement, celle du partage
// de connexion gardée, qui dit l'état au départ) et son allumage. Son nom, sa sécurité et sa bande se règlent
// une fois dans les Réglages (TakoTakt, aucune, 2,4 GHz) : une appli ne peut
// pas les écrire. L'allumer passe par TetheringManager (une API du système,
// atteinte par réflexion) : il y faut WRITE_SETTINGS (appops) et les API
// cachées permises (hidden_api_policy) ; outils/box.sh --installer les donne.
final class Partage
{
    static final int ETEINT = 0, DEMARRE = 1, ALLUME = 2, ARRETE = 3, ECHEC = 4;

    private static final String AP_ETAT = "android.net.wifi.WIFI_AP_STATE_CHANGED";
    private static final String PARTAGE_ETAT = "android.net.conn.TETHER_STATE_CHANGED";

    private final Context ctx;
    private final Runnable change;
    private final Handler principal = new Handler(Looper.getMainLooper());
    volatile int etat = ETEINT;
    volatile String iface = "";
    volatile String erreur = "";
    private boolean ecoute;

    private final BroadcastReceiver recepteur = new BroadcastReceiver()
    {
        @Override
        public void onReceive(Context c, Intent i)
        {
            if (AP_ETAT.equals(i.getAction()))
            {
                int e = i.getIntExtra("wifi_state", 11);
                etat = e == 13 ? ALLUME : e == 12 ? DEMARRE : e == 10 ? ARRETE : e == 14 ? ECHEC : ETEINT;
                String f = i.getStringExtra("wifi_ap_interface_name");
                if (f != null && !f.isEmpty())
                    iface = f;
                if (etat == ALLUME)
                    erreur = "";
            }
            else
            {
                ArrayList<String> t = i.getStringArrayListExtra("tetherArray");
                String wifi = null;
                if (t != null)
                    for (String f : t)
                        if (f.matches("(wlan|swlan|softap|ap|ap_br_wlan|ap_br_softap)\\d+"))
                            wifi = f;
                if (wifi != null)
                {
                    iface = wifi;
                    etat = ALLUME;
                    erreur = "";
                }
                else if (t != null && etat == ALLUME)
                    etat = ETEINT;
            }
            change.run();
        }
    };

    Partage(Context ctx, Runnable change)
    {
        this.ctx = ctx;
        this.change = change;
    }

    void ecouter()
    {
        if (ecoute)
            return;
        IntentFilter f = new IntentFilter(AP_ETAT);
        f.addAction(PARTAGE_ETAT);
        ctx.registerReceiver(recepteur, f);
        ecoute = true;
    }

    void taire()
    {
        if (!ecoute)
            return;
        ctx.unregisterReceiver(recepteur);
        ecoute = false;
    }

    private static String raison(int code)
    {
        switch (code)
        {
        case 3:
            return "partage non pris en charge";
        case 14:
            return "permission refusée (outils/box.sh --installer)";
        default:
            return "refusé par Android (" + code + ")";
        }
    }

    void allumer()
    {
        erreur = "";
        try
        {
            Object tm = ctx.getSystemService("tethering");
            if (tm == null)
                throw new IllegalStateException("pas de partage de connexion");
            Class<?> requete = Class.forName("android.net.TetheringManager$TetheringRequest");
            Class<?> fabrique = Class.forName("android.net.TetheringManager$TetheringRequest$Builder");
            Object r = fabrique.getMethod("build").invoke(fabrique.getConstructor(int.class).newInstance(0));
            Class<?> rappel = Class.forName("android.net.TetheringManager$StartTetheringCallback");
            Object cb = Proxy.newProxyInstance(rappel.getClassLoader(), new Class<?>[] { rappel },
                (p, m, a) -> {
                    switch (m.getName())
                    {
                    case "onTetheringFailed":
                        erreur = raison((Integer) a[0]);
                        change.run();
                        return null;
                    case "hashCode":
                        return System.identityHashCode(p);
                    case "equals":
                        return p == a[0];
                    case "toString":
                        return "rappel du partage";
                    default:
                        return null;
                    }
                });
            Executor ici = principal::post;
            tm.getClass().getMethod("startTethering", requete, Executor.class, rappel).invoke(tm, r, ici, cb);
        }
        catch (InvocationTargetException e)
        {
            Throwable c = e.getCause() != null ? e.getCause() : e;
            erreur = c instanceof SecurityException ? raison(14) : c.getClass().getSimpleName();
        }
        catch (ReflectiveOperationException | RuntimeException e)
        {
            erreur = "allumage impossible : " + e.getClass().getSimpleName();
        }
        change.run();
    }

    // La page du point d'accès dans les Réglages (pour le régler à la main).
    void ouvrirReglages()
    {
        Intent i = new Intent("android.settings.TETHER_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try
        {
            ctx.startActivity(i);
        }
        catch (RuntimeException e)
        {
            ctx.startActivity(new Intent(Settings.ACTION_WIRELESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
    }
}
