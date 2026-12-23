package fr.spectreorga.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.os.Build;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Installe la version de l'appli fournie par le PC de jeu.
 * Android refuse tout fichier qui ne porte pas la signature de l'appli déjà installée,
 * et demande l'accord du joueur la première fois.
 */
final class MiseAJour {
    private static final String SUITE = "fr.spectreorga.app.SUITE";

    interface Fin { void fin(String souci); }

    private MiseAJour() {}

    /** Rend la main tout de suite ; « fin » est appelé sur l'écran, avec null si tout va bien. */
    static void installer(Activity ecran, String adresse, Fin fin) {
        new Thread(() -> {
            PackageInstaller outil = ecran.getPackageManager().getPackageInstaller();
            int numero = -1;
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL("http://" + adresse + "/spectre-orga.apk").openConnection();
                c.setConnectTimeout(5000); c.setReadTimeout(15000); c.setInstanceFollowRedirects(false);
                if (c.getResponseCode() != 200) throw new IOException("réponse " + c.getResponseCode());
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(ecran.getPackageName());
                if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                numero = outil.createSession(p);
                try (PackageInstaller.Session s = outil.openSession(numero)) {
                    try (InputStream de = c.getInputStream(); OutputStream vers = s.openWrite("appli", 0, -1)) {
                        byte[] t = new byte[65536];
                        for (int n; (n = de.read(t)) > 0; ) vers.write(t, 0, n);
                        s.fsync(vers);
                    }
                    suivre(ecran, fin);
                    Intent i = new Intent(SUITE).setPackage(ecran.getPackageName());
                    int drapeaux = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0); // Android y ajoute le résultat
                    s.commit(PendingIntent.getBroadcast(ecran, numero, i, drapeaux).getIntentSender());
                }
            } catch (Exception e) {
                if (numero >= 0) try { outil.abandonSession(numero); } catch (Exception x) { /* déjà close */ }
                ecran.runOnUiThread(() -> fin.fin("La mise à jour n'a pas pu se télécharger. Réessayez."));
            } finally { if (c != null) c.disconnect(); }
        }).start();
    }

    @SuppressWarnings("deprecation")
    private static void suivre(Activity ecran, Fin fin) {
        BroadcastReceiver suite = new BroadcastReceiver() {
            @Override public void onReceive(Context x, Intent r) {
                int etat = r.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (etat == PackageInstaller.STATUS_PENDING_USER_ACTION) { // Android veut l'accord du joueur
                    Intent demande = r.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (demande != null) ecran.startActivity(demande);
                    return;
                }
                x.unregisterReceiver(this);
                // Réussie, l'appli est remplacée : ce message ne sert qu'en cas d'échec.
                fin.fin(etat == PackageInstaller.STATUS_SUCCESS || etat == PackageInstaller.STATUS_FAILURE_ABORTED ? null : "Android a refusé la mise à jour. Visez de nouveau le QR code des Réglages du PC.");
            }
        };
        IntentFilter f = new IntentFilter(SUITE);
        Context appli = ecran.getApplicationContext();
        if (Build.VERSION.SDK_INT >= 33) appli.registerReceiver(suite, f, Context.RECEIVER_NOT_EXPORTED); else appli.registerReceiver(suite, f);
    }
}
