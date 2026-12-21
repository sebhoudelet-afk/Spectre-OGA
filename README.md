<p align="center"><img src="applis/icones/logo-orga.png" width="175" alt="Logo Spectre, Resource and Piracy"></p>

# Spectre ORGA

Tableau de bord et commandes pour **Star Citizen**, sur tous vos appareils : vol, boucliers, santé, soif, saut quantum, mission suivie, carrière, et les actions du jeu en un appui.

> Projet de joueurs, **non officiel et indépendant**. Ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games. Gratuit, sans publicité.

## Installer

L'appli tourne d'abord sur le **PC de jeu** : c'est lui qui lit Star Citizen. Les autres appareils s'y relient, sur le même réseau.
Les fichiers sont dans l'onglet **[Releases](../../releases/latest)**.

| Appareil | Comment |
|---|---|
| **Windows** (PC de jeu) | Lancez `Spectre-ORGA-…-Windows.exe` |
| **Android** | Sur le PC : **Mes appareils**, visez le QR code avec l'appareil photo, puis **Télécharger l'appli** |
| **iPhone, iPad** | Même QR code, puis dans Safari : **Partager > Sur l'écran d'accueil** |
| **Mac** | Ouvrez `Spectre-ORGA-…-Mac.dmg` et glissez l'appli dans Applications. Elle trouve le PC toute seule |
| **Linux** | `Spectre-ORGA-…-Linux.AppImage` (à rendre exécutable), ou le `.deb` sur Ubuntu et Debian |

**Au premier lancement sur le PC de jeu**, collez la phrase secrète de Star Citizen : **Options > Comms, FOIP, VR & Head Tracking**, tout en bas.
Mettez **Game Telemetry** et **Game Telemetry Actions** sur Oui, puis cliquez sur **Game Telemetry Passphrase** pour la copier.

### Si le système s'inquiète

L'appli n'est pas signée par un éditeur payant, d'où ces messages :

- **Windows** : **Informations complémentaires > Exécuter quand même**.
- **Mac** : au premier refus, **Réglages Système > Confidentialité et sécurité > Ouvrir quand même**.
- **Android** : autorisez l'installation depuis le navigateur quand il le demande.

## Limites

- Star Citizen 5.0 sur PC. La télémétrie peut changer à chaque mise à jour du jeu.
- Le PC de jeu doit être allumé, l'appli ouverte. Fermée, elle continue dix minutes pour les autres appareils.
- Les chiffres de carrière viennent des journaux du jeu, qui n'écrit pas tout : les totaux d'argent sont des minimums.
- Primes, titres de mission et plans ne sont reconnus que si le jeu est en français.

## Vos données

- Tout reste chez vous : le PC de jeu, et les appareils que vous y associez sur votre réseau. Rien ne part sur Internet, il n'y a ni compte ni mesure d'audience.
- L'accès des autres appareils est **éteint au départ**. Vous l'allumez dans **Mes appareils**, et chaque appareil doit saisir un code qui ne sert qu'une fois. Vous pouvez en retirer un, ou tout couper, à tout moment.
- Cette liaison n'est pas chiffrée : réseau privé uniquement, jamais un Wi-Fi public.
- La phrase secrète reste sur le PC de jeu, dans ses réglages. Elle n'est envoyée qu'au jeu.
- Pour tout effacer : désinstallez l'appli, puis supprimez le dossier `%APPDATA%\fr.spectreorga.app`.
- Une question ou un problème, y compris de confidentialité : onglet **Issues** de ce dépôt.

L'appli ne joue jamais à votre place : chaque action part d'un appui volontaire, et une action refusée par le jeu n'est pas relancée.

## Pour modifier

| Dossier | Contenu |
|---|---|
| `panneau` | Le serveur et toutes les pages, communs à tous les appareils ([notice](panneau/LISEZMOI.md)) |
| `applis/bureau` | Appli de bureau (Rust, Tauri) : Windows, Mac, Linux |
| `applis/android` | Appli Android (Java) |
| `applis/icones` | Logo d'origine, emblème redessiné, et `dessiner.py` qui fabrique toutes les icônes |

```powershell
node --test panneau/test.js
node applis/android/construire.js
node applis/construire.js windows
```

Mac et Linux s'assemblent sur GitHub : onglet **Actions**, **Applis Mac et Linux**, **Run workflow**. Ensuite, **Publier Mac et Linux** dépose le résultat dans les téléchargements.

La clé de signature Android (`applis/android/signature`) n'est pas dans ce dépôt. Sans elle, une nouvelle version ne s'installe pas par-dessus l'ancienne : gardez-en une copie en lieu sûr.

## Licence

Ce projet utilise des éléments adaptés du [Star Citizen SDK](https://github.com/cig-oss/starcitizen-sdk) de CIG, dont la [licence est jointe](LICENCE-SDK-STAR-CITIZEN.txt) : usage gratuit et non commercial, pour Star Citizen seulement.
Star Citizen® et les marques associées appartiennent à Cloud Imperium Rights LLC et Cloud Imperium Rights Ltd.
