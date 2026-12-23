<p align="center"><img src="applis/icones/logo-orga.png" width="150" alt="Logo Spectre, Resource and Piracy"></p>

<h1 align="center">Spectre ORGA</h1>

<p align="center">Le tableau de bord de <b>Star Citizen</b> sur votre deuxième écran, votre tablette et votre téléphone.<br>Vol, boucliers, santé, soif, saut quantum, missions, carrière, et les commandes du jeu en un appui.</p>

<p align="center"><a href="https://github.com/sebhoudelet-afk/Spectre-ORGA-releases/releases/latest"><b>Télécharger</b></a> · <a href="AIDE.md"><b>Aide</b></a> · <a href="mailto:sebhoudelet@gmail.com"><b>Contact</b></a></p>

<p align="center"><img src="docs/images/deck-32.jpg" width="900" alt="Deck de 32 touches en vol : vitesse, boucliers, coque, carburant, voyants et commandes"></p>

> Projet de joueurs, **non officiel et indépendant**. Ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games. Gratuit, sans publicité.

## Présentation

### Un deck qui suit ce que vous faites

Aux commandes, il montre le vaisseau. À pied, il passe seul à votre personnage : santé, pouls, oxygène, soif, faim, température, mission et gestes. Il a aussi des pages pour les armes, le scan, le minage et la récupération.

<p align="center"><img src="docs/images/a-pied.jpg" width="900" alt="Deck à pied : santé, pouls, oxygène, soif, faim, mobiGlas, carte et gestes"></p>

### Sur tous vos appareils

Windows, Mac, Linux, Android, iPhone et iPad, sans boîtier à acheter. Choisissez 32 touches, ou 15 plus grandes, pour chaque appareil, en plein écran si vous voulez. Un QR code suffit pour installer un téléphone ou une tablette.

<table>
<tr>
<td align="center" width="68%"><img src="docs/images/ipad-deck-15.jpg" alt="Deck de 15 touches sur une tablette"></td>
<td align="center" width="32%"><img src="docs/images/iphone-deck-15.jpg" alt="Deck de 15 touches sur un téléphone"></td>
</tr>
<tr>
<td align="center">Tablette</td>
<td align="center">Téléphone</td>
</tr>
</table>

### Tous les instruments

Cap, vitesse, altitude, force G, boucliers, carburant, quantum, pilotage, armes, énergie, réseau : tout ce que le jeu envoie tient sur une page.

<p align="center"><img src="docs/images/instruments.jpg" width="900" alt="Vue Instruments : cadrans de vol, voyants et valeurs du vaisseau"></p>

### Votre session et votre carrière

Temps de jeu, missions, argent, vaisseaux pilotés, lieux fréquentés, pertes et records, relevés dans les journaux du jeu.

<p align="center"><img src="docs/images/carriere.jpg" width="900" alt="Vue Carrière : heures de jeu, argent, missions, vaisseaux et lieux"></p>

<p align="center"><img src="docs/images/session.jpg" width="900" alt="Vue Session : chiffres de la partie en cours, temps de jeu et journal"></p>

<sub>Images du mode démo : pilote, vaisseau et chiffres sont inventés.</sub>

## Installer

Le pas à pas en images est dans l'**[aide](AIDE.md)**.

L'appli tourne d'abord sur le **PC de jeu** : c'est lui qui lit Star Citizen. Les autres appareils s'y relient, sur le même réseau.
Les fichiers sont dans l'onglet **[Releases](https://github.com/sebhoudelet-afk/Spectre-ORGA-releases/releases/latest)**.

| Appareil | Comment |
|---|---|
| **Windows** (PC de jeu) | Lancez `Spectre-ORGA-…-Windows.exe` |
| **Android** | Sur le PC : **Réglages**, puis visez le QR code avec l'appareil photo. L'appli se télécharge toute seule |
| **iPhone, iPad** | Même QR code, puis dans Safari : **Partager > Sur l'écran d'accueil** pour poser l'icône |
| **Mac** | Ouvrez `Spectre-ORGA-…-Mac.dmg` et glissez l'appli dans Applications. Elle trouve le PC toute seule |
| **Linux** | Mettez le `.deb` dans le dossier [`Linux`](Linux) et lancez `installer.sh`. Ou prenez l'`.AppImage`, à rendre exécutable |

Le QR code ne sert qu'à l'installation. Ensuite, l'icône **Spectre ORGA** de l'écran d'accueil ouvre le deck directement ; l'appli Android propose de la poser à la première ouverture. Un appareil associé dans le navigateur peut l'ajouter plus tard, depuis ses **Réglages**.

Le deck affiche 32 ou 15 touches, au choix dans **Réglages**, pour chaque appareil.

**Au premier lancement sur le PC de jeu**, collez la phrase secrète de Star Citizen : **Options > Comms, FOIP, VR & Head Tracking**, tout en bas.
Mettez **Game Telemetry** et **Game Telemetry Actions** sur Oui, puis cliquez sur **Game Telemetry Passphrase** pour la copier.

### Si le système s'inquiète

L'appli n'est pas signée par un éditeur payant, d'où ces messages :

- **Windows** : **Informations complémentaires > Exécuter quand même**.
- **Mac** : au premier refus, **Réglages Système > Confidentialité et sécurité > Ouvrir quand même**.
- **Android** : autorisez l'installation depuis le navigateur quand il le demande.

Toujours refusé ? L'aide passe en revue [chaque message et sa solution](AIDE.md#le-téléchargement-ou-linstallation-est-refusé).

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
| `docs/images` | Images de cette page et de l'[aide](AIDE.md), prises en mode démo |
| `applis/icones` | Logo d'origine, emblème redessiné, et `dessiner.py` qui fabrique toutes les icônes |

Pour une nouvelle version, changez son numéro dans `panneau/version.json`, `applis/bureau/tauri.conf.json` et `applis/bureau/Cargo.toml` : les tests vérifient qu'ils concordent. Puis, dans cet ordre :

```powershell
node --test panneau/test.js
node applis/android/construire.js
node applis/construire.js windows
```

Il y a deux dépôts : celui-ci, **privé**, garde le code ; `Spectre-ORGA-releases`, **public**, ne montre que la présentation, l'aide et les téléchargements.

1. Ici, créez la version avec les fichiers Windows et Android.
2. Onglet **Actions**, **Essayer et assembler les applis**, **Run workflow**, avec l'étiquette de cette version : l'installateur Windows y est essayé, Mac et Linux y sont assemblés, essayés, puis déposés dans la version.
3. Recopiez les cinq fichiers dans une version de même étiquette du dépôt public, puis ses pages, que `node applis/vitrine.js <dossier>` rassemble.

Les applis distribuées sont compactées par esbuild : commentaires et noms d'origine n'y sont plus.

Les applis cherchent leurs mises à jour dans les Releases du dépôt indiqué par `depot` dans `panneau/version.json`. **Ce dépôt-là doit rester public** : GitHub ne montre rien d'un dépôt privé. Gardez les noms de fichiers produits par ces commandes, avec une étiquette de version comme `v1.1.0`.

La clé de signature Android (`applis/android/signature`) n'est pas dans ce dépôt. Sans elle, une nouvelle version ne s'installe pas par-dessus l'ancienne : gardez-en une copie en lieu sûr.

## Auteur

Spectre ORGA est fait par [sebhoudelet-afk](https://github.com/sebhoudelet-afk). Pour me joindre : [sebhoudelet@gmail.com](mailto:sebhoudelet@gmail.com).

## Licence

Ce projet utilise des éléments adaptés du [Star Citizen SDK](https://github.com/cig-oss/starcitizen-sdk) de CIG, dont la [licence est jointe](LICENCE-SDK-STAR-CITIZEN.txt) : usage gratuit et non commercial, pour Star Citizen seulement.
Star Citizen® et les marques associées appartiennent à Cloud Imperium Rights LLC et Cloud Imperium Rights Ltd.
