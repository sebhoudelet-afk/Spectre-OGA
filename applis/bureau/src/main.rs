//! Appli de bureau. Elle affiche le tableau de bord dans sa propre fenêtre :
//!  - sur le PC de jeu, elle démarre le serveur `panneau/serveur.js` fourni avec elle ;
//!  - sur un autre ordinateur, elle trouve ce PC sur le réseau et s'y relie.
//! Les pages du serveur n'ont aucun accès au système : elles passent par des adresses `spectre://`.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{
    collections::HashSet,
    fs,
    io::{Read, Write},
    net::{IpAddr, Ipv4Addr, SocketAddr, TcpStream, UdpSocket},
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const PORT: u16 = 8642;
const APPEL: &[u8] = b"SPECTRE-ORGA ?";
const ICI: &str = "localhost:8642";

#[derive(Serialize, Deserialize, Default, Clone)]
struct Reglages {
    /// Adresse du PC affiché : « localhost:8642 » pour celui-ci, « 192.168.1.20:8642 » pour un autre.
    pc: Option<String>,
}

#[derive(Default)]
struct Etat {
    reglages: Mutex<Reglages>,
    souci: Mutex<Option<String>>,
}

#[derive(Serialize)]
struct Pc {
    nom: String,
    adresse: String,
}

#[derive(Serialize)]
struct Situation {
    heberge: bool,
    souci: Option<String>,
    connu: Option<String>,
}

// ---------- Fichiers ----------

fn dossiers(app: &AppHandle) -> Vec<PathBuf> {
    let exe = std::env::current_exe().ok().and_then(|e| e.parent().map(Path::to_path_buf));
    [exe, app.path().resource_dir().ok()].into_iter().flatten().collect()
}

fn serveur(app: &AppHandle) -> Option<PathBuf> {
    dossiers(app).into_iter().map(|d| d.join("panneau")).find(|d| d.join("serveur.js").is_file())
}

/// Node déjà installé s'il est assez récent (Windows l'a peut-être déjà autorisé sur le réseau), sinon celui fourni.
fn node(app: &AppHandle) -> Option<PathBuf> {
    let nom = if cfg!(windows) { "node.exe" } else { "node" };
    let installe = std::env::var_os("ProgramFiles").map(|p| PathBuf::from(p).join("nodejs").join(nom));
    let fournis = dossiers(app).into_iter().map(|d| d.join(nom));
    installe.into_iter().chain(fournis).chain([PathBuf::from(nom)]).find(|n| {
        let sortie = discret(Command::new(n).arg("--version")).output();
        sortie.ok().and_then(|s| String::from_utf8_lossy(&s.stdout).trim_start_matches('v').split('.').next().and_then(|v| v.parse::<u32>().ok())).is_some_and(|v| v >= 20)
    })
}

fn discret(c: &mut Command) -> &mut Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000); // pas de fenêtre noire
    }
    c
}

fn fichier_reglages(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("reglages.json"))
}

fn retenir(app: &AppHandle, pc: &str) {
    let etat = app.state::<Etat>();
    let mut r = etat.reglages.lock().unwrap();
    r.pc = Some(pc.to_string());
    if let Some(f) = fichier_reglages(app) {
        let _ = fs::create_dir_all(f.parent().unwrap());
        let _ = fs::write(f, serde_json::to_string_pretty(&*r).unwrap());
    }
}

// ---------- Réseau ----------

/// « 192.168.1.20 », « 192.168.1.20:8642 » ou « http://… » : rend l'adresse, si elle est privée.
fn lire_adresse(saisie: &str) -> Option<SocketAddr> {
    let s = saisie.trim().trim_start_matches("http://").split('/').next()?;
    let a = s.parse::<SocketAddr>().ok().or_else(|| s.parse::<Ipv4Addr>().ok().map(|ip| SocketAddr::new(IpAddr::V4(ip), PORT)))?;
    match a.ip() {
        IpAddr::V4(ip) if ip.is_private() && a.port() != 0 => Some(a),
        _ => None,
    }
}

/// Vrai si c'est bien l'appli Spectre ORGA qui répond à cette adresse.
fn repond(a: &SocketAddr) -> bool {
    let essai = || -> std::io::Result<bool> {
        let mut s = TcpStream::connect_timeout(a, Duration::from_millis(2000))?;
        s.set_read_timeout(Some(Duration::from_millis(2000)))?;
        write!(s, "GET /a HTTP/1.1\r\nHost: {a}\r\nConnection: close\r\n\r\n")?;
        let mut t = Vec::new();
        s.take(4096).read_to_end(&mut t)?;
        Ok(String::from_utf8_lossy(&t).to_ascii_lowercase().contains("x-spectre-orga:"))
    };
    essai().unwrap_or(false)
}

fn occupe(a: &SocketAddr) -> bool {
    TcpStream::connect_timeout(a, Duration::from_millis(500)).is_ok()
}

/// Démarre le serveur fourni s'il ne tourne pas déjà. Il s'arrête seul dix minutes après la dernière page fermée.
fn demarrer_serveur(app: &AppHandle) -> Result<(), String> {
    let a = SocketAddr::from(([127, 0, 0, 1], PORT));
    if repond(&a) {
        return Ok(());
    }
    if occupe(&a) {
        return Err("Une ancienne version du panneau tourne encore, ou un autre programme occupe sa place. Fermez-la, attendez une minute et réessayez.".into());
    }
    let dossier = serveur(app).ok_or("Les fichiers du serveur sont introuvables. Réinstallez l'appli.")?;
    let node = node(app).ok_or("Node.js est introuvable. Réinstallez l'appli.")?;
    // Copie personnelle : ses réglages restent à côté du programme. Appli installée : dans le dossier de l'utilisateur.
    let donnees = if dossier.join("config.local.json").is_file() { dossier.clone() } else { app.path().app_data_dir().map_err(|e| e.to_string())? };
    fs::create_dir_all(&donnees).map_err(|e| format!("Dossier des réglages : {e}"))?;
    let journal = fs::File::create(donnees.join("panneau.log")).map_err(|e| format!("Journal : {e}"))?;
    let copie = journal.try_clone().map_err(|e| e.to_string())?;
    let mut enfant = discret(Command::new(node).args(["serveur.js", "--discret"]).current_dir(&dossier).env("PANNEAU_DONNEES", &donnees))
        .stdin(Stdio::null())
        .stdout(journal)
        .stderr(copie)
        .spawn()
        .map_err(|e| format!("Le serveur ne démarre pas : {e}"))?;
    let fin = Instant::now() + Duration::from_secs(20);
    while Instant::now() < fin {
        if repond(&a) {
            return Ok(());
        }
        if let Ok(Some(_)) = enfant.try_wait() {
            break;
        }
        thread::sleep(Duration::from_millis(150));
    }
    Err(format!("Le serveur ne répond pas. Détails dans {}.", donnees.join("panneau.log").display()))
}

fn chercher_pc(duree: Duration) -> std::io::Result<Vec<Pc>> {
    let s = UdpSocket::bind(("0.0.0.0", 0))?;
    s.set_broadcast(true)?;
    s.set_read_timeout(Some(Duration::from_millis(300)))?;
    let (fin, mut appel, mut vus, mut pcs, mut t) = (Instant::now() + duree, None::<Instant>, HashSet::new(), Vec::new(), [0u8; 512]);
    while Instant::now() < fin {
        if appel.map_or(true, |a| a.elapsed() > Duration::from_millis(900)) {
            appel = Some(Instant::now());
            let _ = s.send_to(APPEL, (Ipv4Addr::BROADCAST, PORT));
        }
        let Ok((n, de)) = s.recv_from(&mut t) else { continue };
        let Ok(v) = serde_json::from_slice::<serde_json::Value>(&t[..n]) else { continue };
        let port = v["port"].as_u64().and_then(|p| u16::try_from(p).ok());
        let (Some(port), "spectre-orga") = (port, v["appli"].as_str().unwrap_or("")) else { continue };
        let adresse = SocketAddr::new(de.ip(), port).to_string();
        if lire_adresse(&adresse).is_some() && vus.insert(adresse.clone()) {
            pcs.push(Pc { nom: v["nom"].as_str().unwrap_or("PC").chars().take(40).collect(), adresse });
        }
    }
    Ok(pcs)
}

// ---------- Commandes de la page d'accueil (jamais accessibles aux pages du serveur) ----------

#[tauri::command]
fn situation(app: AppHandle, etat: tauri::State<Etat>) -> Situation {
    Situation { heberge: !cfg!(target_os = "macos") && serveur(&app).is_some(), souci: etat.souci.lock().unwrap().take(), connu: etat.reglages.lock().unwrap().pc.clone() }
}

#[tauri::command(async)]
fn ici(app: AppHandle) -> Result<(), String> {
    demarrer_serveur(&app)?;
    retenir(&app, ICI);
    aller(&app, &format!("http://{ICI}/bord.html"));
    Ok(())
}

#[tauri::command(async)]
fn chercher() -> Vec<Pc> {
    chercher_pc(Duration::from_millis(2500)).unwrap_or_default()
}

#[tauri::command(async)]
fn rejoindre(app: AppHandle, adresse: String) -> Result<(), String> {
    let a = lire_adresse(&adresse).ok_or("Cette adresse n'est pas celle d'un PC de la maison. Exemple : 192.168.1.20")?;
    if !repond(&a) {
        return Err(format!("Aucune appli Spectre ORGA à l'adresse {a}. Sur le PC de jeu, vérifiez que l'appli est ouverte et que l'accès est autorisé dans « Mes appareils »."));
    }
    retenir(&app, &a.to_string());
    aller(&app, &format!("http://{a}/a"));
    Ok(())
}

// ---------- Fenêtres ----------

fn aller(app: &AppHandle, url: &str) {
    if let (Some(w), Ok(u)) = (app.get_webview_window("main"), url.parse()) {
        let _ = w.navigate(u);
    }
}

fn accueil() -> &'static str {
    if cfg!(windows) { "http://tauri.localhost/index.html" } else { "tauri://localhost/index.html" }
}

/// Décide des adresses ouvertes : l'accueil, le PC choisi, et les demandes « spectre:// » des pages.
fn navigation(app: &AppHandle, u: &Url) -> bool {
    if u.scheme() == "spectre" {
        let (app, quoi) = (app.clone(), u.host_str().unwrap_or("").to_string());
        // Hors du rappel du navigateur, qui ne supporte pas d'être modifié pendant qu'il navigue.
        thread::spawn(move || match quoi.as_str() {
            "pc" => aller(&app, &format!("{}#choix", accueil())),
            "mini" => mini(&app),
            "plein-ecran" => {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.set_fullscreen(!w.is_fullscreen().unwrap_or(false));
                }
            }
            _ => {}
        });
        return false;
    }
    if u.scheme() == "tauri" || u.host_str() == Some("tauri.localhost") {
        return true;
    }
    let pc = app.state::<Etat>().reglages.lock().unwrap().pc.clone();
    u.scheme() == "http" && pc.is_some_and(|p| p == format!("{}:{}", u.host_str().unwrap_or(""), u.port().unwrap_or(80)))
}

fn fenetre<'a>(app: &'a AppHandle, nom: &str, url: WebviewUrl) -> WebviewWindowBuilder<'a, tauri::Wry, AppHandle> {
    let a = app.clone();
    let systeme = if cfg!(windows) { "Windows NT 10.0; Win64; x64" } else if cfg!(target_os = "macos") { "Macintosh; Intel Mac OS X 10_15_7" } else { "X11; Linux x86_64" };
    WebviewWindowBuilder::new(app, nom, url)
        .user_agent(&format!("Mozilla/5.0 ({systeme}) SpectreOrga/{} (bureau)", env!("CARGO_PKG_VERSION")))
        .background_color(tauri::window::Color(15, 18, 17, 255))
        .theme(Some(tauri::Theme::Dark)) // barre de titre sombre, comme le reste
        .on_navigation(move |u| navigation(&a, u))
}

/// Petite fenêtre toujours au premier plan. C'est une fenêtre ordinaire : rien n'est ajouté au jeu.
fn mini(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("mini") {
        let _ = w.close();
        return;
    }
    let Some(pc) = app.state::<Etat>().reglages.lock().unwrap().pc.clone() else { return };
    let Ok(url) = format!("http://{pc}/infos.html#mini").parse() else { return };
    let _ = fenetre(app, "mini", WebviewUrl::External(url)).title("Spectre ORGA, mini fenêtre").inner_size(340.0, 500.0).min_inner_size(240.0, 200.0).always_on_top(true).build();
}

/// Sur le deuxième écran s'il y en a un : le premier est pour le jeu.
fn placer(w: &WebviewWindow) {
    let principal = w.primary_monitor().ok().flatten().map(|m| *m.position());
    if let Some(m) = w.available_monitors().unwrap_or_default().into_iter().find(|m| principal.is_some_and(|p| p != *m.position())) {
        let _ = w.set_position(*m.position());
    }
    let _ = w.maximize();
    let _ = w.show();
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        .manage(Etat::default())
        .invoke_handler(tauri::generate_handler![situation, ici, chercher, rejoindre])
        .setup(|app| {
            let app = app.handle().clone();
            if let Some(r) = fichier_reglages(&app).and_then(|f| fs::read_to_string(f).ok()).and_then(|t| serde_json::from_str(&t).ok()) {
                *app.state::<Etat>().reglages.lock().unwrap() = r;
            }
            let w = fenetre(&app, "main", WebviewUrl::App("index.html".into())).title("Spectre ORGA").inner_size(1280.0, 800.0).min_inner_size(360.0, 480.0).visible(false).build()?;
            placer(&w);
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("L'appli n'a pas pu s'ouvrir");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adresses_privees_seulement() {
        for (s, attendu) in [("192.168.1.20", Some("192.168.1.20:8642")), (" http://10.0.0.5:9000/a#123456 ", Some("10.0.0.5:9000")), ("172.16.4.2:1", Some("172.16.4.2:1")), ("8.8.8.8", None), ("exemple.fr", None), ("192.168.1", None), ("127.0.0.1", None), ("192.168.1.20:0", None), ("", None)] {
            assert_eq!(lire_adresse(s).map(|a| a.to_string()).as_deref(), attendu, "{s}");
        }
    }

    #[test]
    fn ne_prend_pas_un_autre_programme_pour_le_serveur() {
        let l = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let a = l.local_addr().unwrap();
        thread::spawn(move || for s in l.incoming().take(1) { let _ = s.unwrap().write_all(b"HTTP/1.1 200 OK\r\nserver: autre\r\n\r\n"); });
        assert!(!repond(&a));
    }
}
