package fr.spectreorga.app;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Trouve le PC de jeu sur le réseau local et vérifie que c'est bien lui. */
final class Reseau {
    static final int PORT = 8642;
    private static final byte[] APPEL = "SPECTRE-ORGA ?".getBytes();

    interface Trouve { void pc(String nom, String adresse); }

    private Reseau() {}

    /** « 192.168.1.20 », « 192.168.1.20:8642 » ou « http://… » : rend hôte:port, ou null. */
    static String lire(String saisie) {
        Matcher m = Pattern.compile("^(?:https?://)?(\\d{1,3}(?:\\.\\d{1,3}){3})(?::(\\d{1,5}))?(?:/.*)?$").matcher(saisie.trim());
        if (!m.matches()) return null;
        int port = m.group(2) == null ? PORT : Integer.parseInt(m.group(2));
        if (port < 1 || port > 65535) return null;
        for (String o : m.group(1).split("\\.")) if (Integer.parseInt(o) > 255) return null;
        return m.group(1) + ":" + port;
    }

    /** Uniquement une adresse privée : l'appli ne parle jamais à Internet. */
    static boolean privee(String adresse) {
        try { return InetAddress.getByName(adresse.split(":")[0]).isSiteLocalAddress(); } catch (Exception e) { return false; }
    }

    static boolean repond(String adresse) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL("http://" + adresse + "/a").openConnection();
            c.setConnectTimeout(2500); c.setReadTimeout(2500); c.setInstanceFollowRedirects(false);
            return c.getHeaderField("x-spectre-orga") != null;
        } catch (Exception e) { return false; } finally { if (c != null) c.disconnect(); }
    }

    /** Appelle tout le réseau, puis écoute les réponses pendant quelques secondes. */
    static void chercher(int dureeMs, Trouve trouve) {
        Set<String> vus = new LinkedHashSet<>();
        try (DatagramSocket s = new DatagramSocket()) {
            s.setBroadcast(true); s.setSoTimeout(400);
            long fin = System.currentTimeMillis() + dureeMs, appel = 0;
            byte[] tampon = new byte[512];
            while (System.currentTimeMillis() < fin) {
                if (System.currentTimeMillis() - appel > 1000) { appel = System.currentTimeMillis(); for (InetAddress a : diffusions()) try { s.send(new DatagramPacket(APPEL, APPEL.length, a, PORT)); } catch (Exception e) { /* réseau sans diffusion */ } }
                try {
                    DatagramPacket p = new DatagramPacket(tampon, tampon.length);
                    s.receive(p);
                    org.json.JSONObject o = new org.json.JSONObject(new String(p.getData(), 0, p.getLength(), "UTF-8"));
                    String adresse = p.getAddress().getHostAddress() + ":" + o.getInt("port");
                    if ("spectre-orga".equals(o.optString("appli")) && p.getAddress().isSiteLocalAddress() && vus.add(adresse)) trouve.pc(o.optString("nom", "PC"), adresse);
                } catch (SocketTimeoutException e) { /* personne pour l'instant */ } catch (org.json.JSONException e) { /* autre programme */ }
            }
        } catch (Exception e) { /* pas de réseau : la saisie de l'adresse reste possible */ }
    }

    private static Set<InetAddress> diffusions() throws Exception {
        Set<InetAddress> r = new LinkedHashSet<>();
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces()))
            if (n.isUp() && !n.isLoopback()) for (InterfaceAddress a : n.getInterfaceAddresses()) if (a.getBroadcast() != null) r.add(a.getBroadcast());
        r.add(InetAddress.getByName("255.255.255.255"));
        return r;
    }
}
