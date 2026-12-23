package fr.spectreorga.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

/** Une seule fenêtre : le tableau de bord servi par le PC, ou la recherche de ce PC. */
public class Accueil extends Activity {
    private static final int FOND = Color.rgb(15, 18, 17), CREME = Color.rgb(239, 234, 219), DISCRET = Color.rgb(163, 171, 165), BLOC = Color.rgb(42, 47, 45), AMBRE = Color.rgb(255, 181, 46);
    private FrameLayout racine;
    private WebView page;
    private LinearLayout trouves;
    private TextView etat;
    private SharedPreferences memoire;
    private String adresse; // PC affiché, null pendant la recherche
    private String perdu;   // PC qui vient de cesser de répondre : sa box lui a peut-être donné une autre adresse
    private int recherche;  // numéro de la recherche en cours : les anciennes s'arrêtent

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        memoire = getSharedPreferences("spectre", MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        racine = new FrameLayout(this);
        racine.setBackgroundColor(FOND);
        // Le contenu évite l'encoche et le clavier.
        racine.setOnApplyWindowInsetsListener((v, w) -> {
            if (Build.VERSION.SDK_INT >= 30) { Insets i = w.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(i.left, i.top, i.right, i.bottom); return WindowInsets.CONSUMED; }
            v.setPadding(w.getSystemWindowInsetLeft(), w.getSystemWindowInsetTop(), w.getSystemWindowInsetRight(), w.getSystemWindowInsetBottom()); return w.consumeSystemWindowInsets();
        });
        setContentView(racine);
        String lien = lien(getIntent()), connu = memoire.getString("adresse", null);
        if (lien != null) ouvrirLien(lien); else if (connu != null) afficher(connu, "bord.html"); else chercher(null);
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String l = lien(i); if (l != null) ouvrirLien(l); }

    // spectreorga://192.168.1.20:8642/123456 : adresse du PC, puis code d'association ou clé d'un appareil déjà associé
    private static String lien(Intent i) { Uri u = i.getData(); return u != null && "spectreorga".equals(u.getScheme()) && u.getAuthority() != null ? u.getAuthority() + "/" + (u.getLastPathSegment() == null ? "" : u.getLastPathSegment()) : null; }

    private void ouvrirLien(String l) {
        String a = Reseau.lire(l), code = l.substring(l.indexOf('/') + 1);
        if (a == null) { chercher("Ce lien ne contient pas d'adresse valable."); return; }
        rejoindre(a, code.matches("\\d{6}|[a-f0-9]{64}") ? "a#" + code : "a");
    }

    /** N'ouvre que si c'est bien l'appli du PC qui répond, à une adresse privée. */
    private void rejoindre(String a, String chemin) {
        if (etat == null) chercher(null);
        etat.setText("Connexion à " + a + "…");
        new Thread(() -> {
            boolean ok = Reseau.privee(a) && Reseau.repond(a);
            runOnUiThread(() -> {
                if (isFinishing()) return;
                if (ok) { memoire.edit().putString("adresse", a).apply(); afficher(a, chemin); }
                else if (etat != null) { etat.setTextColor(AMBRE); etat.setText("Aucune appli Spectre ORGA à l'adresse " + a + ". Sur le PC, vérifiez que l'appli est ouverte et que l'accès est autorisé dans « Mes appareils »."); }
            });
        }).start();
    }

    // ---------- Tableau de bord ----------

    @SuppressLint("SetJavaScriptEnabled") // page servie par le PC du joueur, sans pont vers le téléphone
    private void afficher(String a, String chemin) {
        recherche++; adresse = a; etat = null; trouves = null;
        fermerPage();
        page = new WebView(this);
        page.setBackgroundColor(FOND);
        WebSettings r = page.getSettings();
        r.setJavaScriptEnabled(true); r.setDomStorageEnabled(true);
        r.setAllowFileAccess(false); r.setAllowContentAccess(false); r.setGeolocationEnabled(false);
        r.setTextZoom(100);
        r.setUserAgentString(r.getUserAgentString() + " SpectreOrga/" + version() + " (android)");
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                Uri u = q.getUrl();
                if ("spectre".equals(u.getScheme())) { switch (String.valueOf(u.getHost())) { case "pc": perdu = null; chercher(null); break; case "maj": mettreAJour(a); break; case "icone": poserIcone(true); break; default: } return true; }
                return !("http".equals(u.getScheme()) && a.equals(u.getAuthority())); // rien d'autre que ce PC
            }
            @Override public void onPageFinished(WebView v, String url) {
                if (v == page && url.contains("/bord.html") && !memoire.getBoolean("icone", false)) poserIcone(false);
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest q, WebResourceError e) {
                if (q.isForMainFrame() && v == page) { perdu = a; chercher("Le PC " + a + " ne répond pas. Dès que l'appli y sera ouverte, il apparaîtra ici."); }
            }
        });
        racine.removeAllViews();
        racine.addView(page, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        page.loadUrl("http://" + a + "/" + chemin);
        pleinEcran(true);
    }

    private String version() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return "0.0.0"; } }

    /** Icône sur l'écran d'accueil : proposée une fois d'office, puis à la demande depuis les Réglages. */
    private void poserIcone(boolean demandee) {
        ShortcutManager s = Build.VERSION.SDK_INT >= 26 ? getSystemService(ShortcutManager.class) : null;
        try {
            if (s != null && s.isRequestPinShortcutSupported()) {
                if (demandee || s.getPinnedShortcuts().isEmpty()) s.requestPinShortcut(new ShortcutInfo.Builder(this, "deck").setShortLabel(getString(R.string.nom)).setIcon(Icon.createWithResource(this, R.mipmap.icone)).setIntent(new Intent(Intent.ACTION_MAIN).setClass(this, Accueil.class)).build(), null);
            } else if (demandee) Toast.makeText(this, "Dans la liste des applis, gardez le doigt sur Spectre ORGA, puis glissez-la sur l'écran d'accueil.", Toast.LENGTH_LONG).show();
            memoire.edit().putBoolean("icone", true).apply();
        } catch (IllegalStateException e) { /* appli passée en arrière-plan : proposée à la prochaine ouverture */ }
    }

    /** Le PC a changé d'adresse : l'association le suit, sans nouveau code. */
    private void suivre(String nouvelle) {
        CookieManager m = CookieManager.getInstance();
        String ancien = perdu == null || perdu.equals(nouvelle) ? null : m.getCookie("http://" + perdu), present = m.getCookie("http://" + nouvelle);
        if (ancien == null || present != null && present.contains("panneau=")) return;
        for (String c : ancien.split(";\\s*")) if (c.startsWith("panneau=")) m.setCookie("http://" + nouvelle, c + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000");
    }

    private boolean majEnCours;
    private void mettreAJour(String a) {
        if (majEnCours) return;
        majEnCours = true;
        Toast.makeText(this, "Téléchargement de la mise à jour…", Toast.LENGTH_SHORT).show();
        MiseAJour.installer(this, a, souci -> { majEnCours = false; if (souci != null && !isFinishing()) Toast.makeText(this, souci, Toast.LENGTH_LONG).show(); });
    }

    private void fermerPage() { if (page != null) { WebView p = page; page = null; racine.removeView(p); p.destroy(); } }

    private void pleinEcran(boolean oui) {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (oui) c.hide(WindowInsets.Type.systemBars()); else c.show(WindowInsets.Type.systemBars());
        } else getWindow().getDecorView().setSystemUiVisibility(oui ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION : 0);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f && page != null) pleinEcran(true); }
    @Override protected void onPause() { super.onPause(); CookieManager.getInstance().flush(); if (page != null) page.onPause(); }
    @Override protected void onResume() { super.onResume(); if (page != null) page.onResume(); }
    @Override protected void onDestroy() { recherche++; fermerPage(); super.onDestroy(); }

    @SuppressWarnings("deprecation") @Override public void onBackPressed() {
        if (page != null && page.canGoBack()) page.goBack(); else super.onBackPressed();
    }

    // ---------- Recherche du PC ----------

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private TextView texte(String t, float taille, int couleur, boolean gras) {
        TextView v = new TextView(this);
        v.setText(t); v.setTextSize(taille); v.setTextColor(couleur); v.setLineSpacing(0, 1.15f);
        if (gras) v.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        v.setPadding(0, dp(6), 0, dp(6));
        return v;
    }

    private Button bouton(String t, boolean principal) {
        Button b = new Button(this);
        GradientDrawable f = new GradientDrawable(); f.setColor(principal ? CREME : BLOC); f.setCornerRadius(dp(6));
        b.setBackground(f); b.setText(t); b.setAllCaps(false); b.setTextSize(18); b.setTextColor(principal ? Color.rgb(20, 17, 10) : CREME); b.setStateListAnimator(null);
        b.setPadding(dp(18), dp(12), dp(18), dp(12)); b.setMinHeight(dp(56));
        return b;
    }

    private void chercher(String souci) {
        adresse = null;
        fermerPage(); pleinEcran(false);
        LinearLayout c = new LinearLayout(this);
        c.setOrientation(LinearLayout.VERTICAL); c.setPadding(dp(24), dp(32), dp(24), dp(24));
        ImageView logo = new ImageView(this); logo.setImageResource(R.mipmap.icone); logo.setContentDescription("Spectre ORGA");
        c.addView(logo, new LinearLayout.LayoutParams(dp(88), dp(88)));
        c.addView(texte("Trouver votre PC de jeu", 28, CREME, true));
        etat = texte(souci != null ? souci : "Recherche sur votre Wi-Fi…", 17, souci != null ? AMBRE : DISCRET, false);
        etat.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        c.addView(etat);
        trouves = new LinearLayout(this); trouves.setOrientation(LinearLayout.VERTICAL); c.addView(trouves);
        c.addView(texte("Rien n'apparaît ? Sur le PC, ouvrez Spectre ORGA puis « Mes appareils », et recopiez l'adresse affichée.", 15, DISCRET, false));
        EditText champ = new EditText(this);
        champ.setHint("192.168.1.20"); champ.setHintTextColor(DISCRET); champ.setTextColor(CREME); champ.setTextSize(20); champ.setSingleLine(true);
        champ.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI); champ.setImeOptions(EditorInfo.IME_ACTION_GO);
        champ.setContentDescription("Adresse du PC");
        c.addView(champ, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(56)));
        Button ok = bouton("Se connecter", false);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT); p.topMargin = dp(12); c.addView(ok, p);
        ok.setOnClickListener(v -> {
            String a = Reseau.lire(champ.getText().toString());
            ((InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(champ.getWindowToken(), 0);
            if (a == null) { etat.setTextColor(AMBRE); etat.setText("Cette adresse n'est pas complète. Exemple : 192.168.1.20"); } else rejoindre(a, "a");
        });
        champ.setOnEditorActionListener((v, i, e) -> { ok.performClick(); return true; });
        ScrollView s = new ScrollView(this); s.setFillViewport(true); s.addView(c);
        racine.removeAllViews();
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.min(getResources().getDisplayMetrics().widthPixels, dp(560)), ViewGroup.LayoutParams.MATCH_PARENT, Gravity.CENTER_HORIZONTAL);
        racine.addView(s, lp);

        int moi = ++recherche;
        TextView etiquette = etat; LinearLayout liste = trouves;
        new Thread(() -> {
            while (recherche == moi) {
                Reseau.chercher(4000, (nom, a) -> runOnUiThread(() -> {
                    if (recherche != moi || liste.findViewWithTag(a) != null) return;
                    if (liste.getChildCount() == 0) { etiquette.setTextColor(DISCRET); etiquette.setText("PC trouvé :"); }
                    Button b = bouton(nom + "  ·  " + a.split(":")[0], true); b.setTag(a); b.setOnClickListener(v -> { suivre(a); rejoindre(a, "a"); });
                    LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); q.bottomMargin = dp(10); liste.addView(b, q);
                }));
            }
        }).start();
    }
}
