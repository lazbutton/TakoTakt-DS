package xyz.lazbutton.takotakt.box;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowManager;

import java.io.File;
import java.util.Calendar;

// L'écran d'accueil du téléphone : il le garde allumé, rallume le point
// d'accès s'il s'éteint (toutes les 30 s au plus) et redessine deux fois par
// seconde, trente fois quand la scène est à l'écran ; le visualiseur, en
// paysage, se redessine à chaque image. La sonde et le miroir
// ne tournent que tant qu'il est au premier plan ; la scène et la boîte
// noire restent (un jam en cours n'est pas perdu).
public final class Box extends Activity
{
    private static final long TIC_MS = 500, IMAGE_MS = 33;
    private static final long RELANCE_MS = 30000;

    private final Handler principal = new Handler(Looper.getMainLooper());
    private Appareils appareils;
    private Partage partage;
    private Vue vue;
    private Sonde sonde;
    private Miroir miroir;
    private Scene scene;
    private BoiteNoire boite;
    private long relanceMs, ticMs;
    private int orientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR;

    private final Runnable tic = new Runnable()
    {
        @Override
        public void run()
        {
            long ms = SystemClock.elapsedRealtime();
            if ((partage.etat == Partage.ETEINT || partage.etat == Partage.ECHEC)
                && ms - relanceMs >= RELANCE_MS)
            {
                relanceMs = ms;
                partage.allumer();
            }
            if (vue.enScene() || ms - ticMs >= TIC_MS)
            {
                ticMs = ms;
                vue.invalidate();
            }
            // le visualiseur en paysage (il se redessine seul, à chaque image)
            int o = vue.enVisu() ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                                 : ActivityInfo.SCREEN_ORIENTATION_SENSOR;
            if (o != orientation)
            {
                orientation = o;
                setRequestedOrientation(o);
            }
            principal.postDelayed(this, vue.enScene() ? IMAGE_MS : TIC_MS);
        }
    };

    private final BroadcastReceiver pile = new BroadcastReceiver()
    {
        @Override
        public void onReceive(Context c, Intent i)
        {
            int niveau = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
            int echelle = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
            vue.batterie = niveau < 0 || echelle <= 0 ? -1 : niveau * 100 / echelle;
            vue.enCharge = i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0;
            vue.invalidate();
        }
    };

    @Override
    @SuppressWarnings("deprecation")
    protected void onCreate(Bundle b)
    {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                             | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        setShowWhenLocked(true);
        setTurnScreenOn(true);
        appareils = new Appareils();
        partage = new Partage(this, () -> {
            if (sonde != null)
                sonde.interfaceDuPartage(partage.iface);
            vue.invalidate();
        });
        vue = new Vue(this, appareils, partage);
        boite = new BoiteNoire(dossierJams(), Calendar::getInstance);
        scene = new Scene(boite);
        vue.scene = scene;
        vue.boite = boite;
        setContentView(vue);
        chefEssai(getIntent());
        reglerMiroir(getIntent());
    }

    @Override
    protected void onNewIntent(Intent i)
    {
        super.onNewIntent(i);
        chefEssai(i);
        if (reglerMiroir(i) && miroir == null && sonde != null && miroirVoulu())
            demarrerMiroir();
        else if (miroir != null && !miroirVoulu())
            arreterMiroir();
    }

    // La box suit-elle le chef (écran de scène, boîte noire) ? Oui, sauf si
    // adb a dit non (extra « miroir » : « non » ou « oui », gardé).
    private boolean miroirVoulu()
    {
        return getPreferences(MODE_PRIVATE).getBoolean("miroir", true);
    }

    // Rend vrai si l'intention le dit.
    private boolean reglerMiroir(Intent i)
    {
        String m = i == null ? null : i.getStringExtra("miroir");
        if (m == null)
            return false;
        getPreferences(MODE_PRIVATE).edit().putBoolean("miroir", !m.equals("non")).apply();
        return true;
    }

    private void demarrerMiroir()
    {
        miroir = new Miroir(appareils, scene, boite);
        vue.miroir = miroir;
        miroir.start();
    }

    private void arreterMiroir()
    {
        if (miroir == null)
            return;
        miroir.arreter();
        miroir = null;
        vue.miroir = null;
    }

    // outils/box.sh --chef : l'adresse d'un chef d'essai (adb, extra « chef »).
    private static void chefEssai(Intent i)
    {
        String c = i == null ? null : i.getStringExtra("chef");
        if (c != null)
            Miroir.chefEssai = c;
    }

    // Les jams : Musique/TakoTakt du téléphone (outils/box.sh --jams les
    // ramène sur le Mac), sinon le dossier de l'appli.
    @SuppressWarnings("deprecation")
    private File dossierJams()
    {
        File d = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MUSIC), "TakoTakt");
        if ((d.isDirectory() || d.mkdirs()) && d.canWrite())
            return d;
        File a = getExternalFilesDir(Environment.DIRECTORY_MUSIC);
        return a != null ? a : new File(getFilesDir(), "jams");
    }

    @Override
    protected void onResume()
    {
        super.onResume();
        plein();
        registerReceiver(pile, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        sonde = new Sonde(appareils);
        partage.ecouter();
        sonde.interfaceDuPartage(partage.iface);
        sonde.start();
        if (miroirVoulu())
            demarrerMiroir();
        // la première relance 3 s après : le temps que l'annonce gardée du
        // partage de connexion arrive
        relanceMs = SystemClock.elapsedRealtime() - RELANCE_MS + 3000;
        principal.post(tic);
    }

    @Override
    protected void onPause()
    {
        principal.removeCallbacks(tic);
        partage.taire();
        sonde.arreter();
        sonde = null;
        arreterMiroir();
        unregisterReceiver(pile);
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean focus)
    {
        super.onWindowFocusChanged(focus);
        if (focus)
            plein();
    }

    // L'écran d'accueil : le bouton Retour ne mène nulle part.
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed()
    {
    }

    @SuppressWarnings("deprecation")
    private void plein()
    {
        vue.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                                  | View.SYSTEM_UI_FLAG_FULLSCREEN
                                  | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                                  | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                  | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                  | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
}
