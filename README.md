<p align="center"><img src="applis/icones/logo-orga.png" width="175" alt="Logo Spectre, Resource and Piracy"></p>

# Spectre ORGA

Un deck de touches à écran pour **Star Citizen**, sur tous vos appareils, sans boîtier à acheter : vol, boucliers, santé, soif, saut quantum, mission suivie, carrière, et les actions du jeu en un appui.

> Projet de joueurs, **non officiel et indépendant**. Ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games. Gratuit, sans publicité.

## Installer

L'appli tourne d'abord sur le **PC de jeu** : c'est lui qui lit Star Citizen. Les autres appareils s'y relient, sur le même réseau.
Les fichiers sont dans l'onglet **[Releases](../../releases/latest)**.

| Appareil | Comment |
|---|---|
| **Windows** (PC de jeu) | Lancez `Spectre-ORGA-…-Windows.exe` |
| **Android** | Sur le PC : **Réglages**, puis visez le QR code avec l'appareil photo. L'appli se télécharge toute seule |
| **iPhone, iPad** | Même QR code, puis dans Safari : **Partager > Sur l'écran d'accueil** pour poser l'icône |
| **Mac** | Ouvrez `Spectre-ORGA-…-Mac.dmg` et glissez l'appli dans Applications. Elle trouve le PC toute seule |
| **Linux** | `Spectre-ORGA-…-Linux.AppImage` (à rendre exécutable), ou le `.deb` sur Ubuntu et Debian |

Le QR code ne sert qu'à l'installation. Ensuite, l'icône **Spectre ORGA** de l'écran d'accueil ouvre le deck directement ; l'appli Android propose de la poser à la première ouverture. Un appareil associé dans le navigateur peut l'ajouter plus tard, depuis ses **Réglages**.

Le deck affiche 32 ou 15 touches, au choix dans **Réglages**, pour chaque appareil.

**Au premier lancement sur le PC de jeu**, collez la phrase secrète de Star Citizen : **Options > Comms, FOIP, VR & Head Tracking**, tout en bas.
Mettez **Game Telemetry** et **Game Telemetry Actions** sur Oui, puis cliquez sur **Game Telemetry Passphrase** pour la copier.

### Si le système s'inquiète

L'appli n'est pas signée par un éditeur payant, d'où ces messages :

- **Windows** : **Informations complémentaires > Exécuter quand même**.
- **Mac** : au premier refus, **Réglages Système > Confidentialité et sécurité > Ouvrir quand même**.
- **Android** : autorisez l'installation depuis le navigateur quand il le demande.

## Mises à jour

| Appareil | Ce qui se passe |
|---|---|
| **Windows** | La nouvelle version se télécharge seule, puis s'installe une fois l'appli fermée, ou à sa prochaine ouverture |
| **Android** | L'appli propose la nouvelle version, un appui suffit. Android demande votre accord la première fois |
| **iPhone, iPad** | Rien à faire : les pages viennent du PC de jeu, donc toujours à jour |
| **Mac, Linux** | Les pages viennent du PC de jeu. L'appli elle-même se remplace à la main, depuis les Releases |

Chaque fichier est comparé à l'empreinte annoncée par GitHub avant d'être installé. Tout se coupe dans **Réglages > Mettre à jour automatiquement**.

## Limites

- Star Citizen 5.0 sur PC. La télémétrie peut changer à chaque mise à jour du jeu.
- Le PC de jeu doit être allumé, l'appli ouverte. Fermée, elle continue dix minutes pour les autres appareils.
- Les chiffres de carrière viennent des journaux du jeu, qui n'écrit pas tout : les totaux d'argent sont des minimums.
- Primes, titres de mission et plans ne sont reconnus que si le jeu est en français.

## Vos données

- Vos données restent chez vous : le PC de jeu, et les appareils que vous y associez sur votre réseau. Ni compte, ni mesure d'audience.
- Seule liaison avec Internet : l'appli demande à GitHub s'il existe une version plus récente, sans rien envoyer du jeu ni de vous. GitHub voit l'adresse IP, comme pour toute visite. Cela se coupe dans **Réglages**.
- L'accès des autres appareils est **éteint au départ**. Vous l'allumez dans **Réglages** ou **Mes appareils**, et chaque appareil doit saisir un code qui ne sert qu'une fois. Vous pouvez en retirer un, ou tout couper, à tout moment.
- Cette liaison n'est pas chiffrée : réseau privé uniquement, jamais un Wi-Fi public.
- Sur iPhone et iPad, l'icône contient la clé de l'appareil. **Mes appareils > Retirer** l'annule aussitôt.
- La phrase secrète reste sur le PC de jeu, dans ses réglages. Elle n'est envoyée qu'au jeu.
- Pour tout effacer : désinstallez l'appli, puis supprimez le dossier `%APPDATA%\fr.spectreorga.app`.
- Une question ou un problème, y compris de confidentialité : [sebhoudelet@gmail.com](mailto:sebhoudelet@gmail.com).

L'appli ne joue jamais à votre place : chaque action part d'un appui volontaire, et une action refusée par le jeu n'est pas relancée.

## Pour modifier

| Dossier | Contenu |
|---|---|
| `panneau` | Le serveur et toutes les pages, communs à tous les appareils ([notice](panneau/LISEZMOI.md)) |
| `applis/bureau` | Appli de bureau (Rust, Tauri) : Windows, Mac, Linux |
| `applis/android` | Appli Android (Java) |
| `Linux`, `Mac` | Dossiers à copier sur l'ordinateur : `installer.sh` et sa notice. Le `.deb` ou le `.dmg` se pose à côté, il n'est pas dans Git |
| `applis/icones` | Logo d'origine, emblème redessiné, et `dessiner.py` qui fabrique toutes les icônes |

Pour une nouvelle version, changez son numéro dans `panneau/version.json`, `applis/bureau/tauri.conf.json` et `applis/bureau/Cargo.toml` : les tests vérifient qu'ils concordent. Puis, dans cet ordre :

```powershell
node --test panneau/test.js
node applis/android/construire.js
node applis/construire.js windows
```

Créez d'abord la version sur GitHub avec les fichiers Windows et Android. Mac et Linux s'assemblent ensuite là-bas : onglet **Actions**, **Applis Mac et Linux**, **Run workflow**, avec l'étiquette de cette version. Les applis y sont essayées, puis déposées dans les téléchargements.

Les applis cherchent leurs mises à jour dans les Releases du dépôt indiqué par `depot` dans `panneau/version.json`. **Ce dépôt doit être public** : GitHub ne montre rien d'un dépôt privé. Gardez les noms de fichiers produits par ces commandes, avec une étiquette de version comme `v1.1.0`.

La clé de signature Android (`applis/android/signature`) n'est pas dans ce dépôt. Sans elle, une nouvelle version ne s'installe pas par-dessus l'ancienne : gardez-en une copie en lieu sûr.

## Auteur

Spectre ORGA est fait par [sebhoudelet-afk](https://github.com/sebhoudelet-afk). Pour me joindre : [sebhoudelet@gmail.com](mailto:sebhoudelet@gmail.com).

## Licence

Ce projet utilise des éléments adaptés du [Star Citizen SDK](https://github.com/cig-oss/starcitizen-sdk) de CIG, dont la [licence est jointe](LICENCE-SDK-STAR-CITIZEN.txt) : usage gratuit et non commercial, pour Star Citizen seulement.
Star Citizen® et les marques associées appartiennent à Cloud Imperium Rights LLC et Cloud Imperium Rights Ltd.
