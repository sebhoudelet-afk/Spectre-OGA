# Aide de Spectre ORGA

[Présentation](README.md) · [Télécharger](https://github.com/sebhoudelet-afk/Spectre-ORGA-releases/releases/latest) · Une question : [sebhoudelet@gmail.com](mailto:sebhoudelet@gmail.com)

**Installer**
- [1. Le PC de jeu](#1-le-pc-de-jeu)
- [2. Relier Star Citizen](#2-relier-star-citizen)
- [3. Téléphone et tablette](#3-téléphone-et-tablette)
- [4. Mac, Linux ou autre PC](#4-mac-linux-ou-autre-pc)

**Utiliser**
- [Le deck](#le-deck)
- [Couleurs et signes](#couleurs-et-signes)
- [Plein écran](#plein-écran)
- [Les autres vues](#les-autres-vues)
- [Le mini deck par-dessus le jeu](#le-mini-deck-par-dessus-le-jeu)

**Dépanner**
- [Le téléchargement ou l'installation est refusé](#le-téléchargement-ou-linstallation-est-refusé)
- [Le jeu ne se relie pas](#le-jeu-ne-se-relie-pas)
- [Une touche ne fait rien](#une-touche-ne-fait-rien)
- [Un appareil ne se connecte pas](#un-appareil-ne-se-connecte-pas)
- [Une valeur manque](#une-valeur-manque)
- [Mettre à jour, retirer un appareil, désinstaller](#mettre-à-jour-retirer-un-appareil-désinstaller)

## Installer

### 1. Le PC de jeu

Commencez toujours par lui : c'est le seul qui lit Star Citizen, les autres appareils s'y relient.

1. Dans les [téléchargements](https://github.com/sebhoudelet-afk/Spectre-ORGA-releases/releases/latest), prenez `Spectre-ORGA-…-Windows.exe`.
2. Lancez-le. Si Windows affiche un écran bleu : **Informations complémentaires > Exécuter quand même**. L'appli n'est pas signée par un éditeur payant. [Autre blocage ?](#le-téléchargement-ou-linstallation-est-refusé)
3. Ouvrez **Spectre ORGA**, puis choisissez **Star Citizen tourne sur ce PC**.

### 2. Relier Star Citizen

Dans le jeu, ouvrez **Options > Comms, FOIP, VR & Head Tracking** et descendez tout en bas.

1. Mettez **Game Telemetry** et **Game Telemetry Actions** sur Oui.
2. Cliquez sur **Game Telemetry Passphrase** : la phrase secrète est copiée.
3. Dans Spectre ORGA, collez-la et cliquez sur **Enregistrer**.

<p align="center"><img src="docs/images/phrase.jpg" width="520" alt="Fenêtre Relier le jeu, avec le champ où coller la phrase secrète"></p>

Le point à côté de votre nom passe au vert : c'est relié. Les touches s'activent une fois entré dans l'univers.

> La phrase secrète donne accès aux commandes de votre jeu. Ne la montrez à personne, même sur une capture d'écran.

### 3. Téléphone et tablette

L'appareil doit être sur le même réseau Wi-Fi que le PC de jeu.

Sur le PC, ouvrez **Réglages**, puis **Afficher le QR code**. Si Windows demande une autorisation réseau, acceptez pour les réseaux privés. La demande peut porter le nom de **Node.js**, le moteur de l'appli.

<p align="center"><img src="docs/images/reglages.jpg" width="820" alt="Vue Réglages : nombre de touches, QR code d'installation, mises à jour"></p>

**iPhone et iPad**

1. Visez le QR code avec l'appareil photo et ouvrez le lien dans Safari.
2. Touchez **Partager**, puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Ouvrez Spectre ORGA avec cette icône, maintenant et les prochaines fois.

<p align="center"><img src="docs/images/iphone-icone.jpg" width="270" alt="Page Dernière étape : l'icône, sur iPhone"></p>

**Android** (7.0 ou plus récent)

1. Visez le QR code : l'appli se télécharge.
2. Ouvrez le fichier et installez-le. Android demande d'autoriser l'installation depuis le navigateur, c'est normal. [Il refuse ?](#le-téléchargement-ou-linstallation-est-refusé)
3. Revenez dans le navigateur et touchez **Ouvrir dans l'appli**.
4. L'appli propose de poser son icône sur l'écran d'accueil : acceptez.

Le QR code sert pour un seul appareil et change au bout de dix minutes. Une fois l'icône posée, vous n'en avez plus besoin.

### 4. Mac, Linux ou autre PC

| Ordinateur | Installation |
|---|---|
| **Mac** (macOS 12 ou plus récent) | Ouvrez le `.dmg` et glissez l'appli dans Applications. Au premier refus : **Réglages Système > Confidentialité et sécurité > Ouvrir quand même**. [Notice Mac](Mac/LISEZMOI.txt) |
| **Linux** (64 bits) | Mettez le `.deb` dans le dossier `Linux`, puis tapez `bash installer.sh`. [Notice Linux](Linux/LISEZMOI.txt) |
| **Autre PC**, sans rien installer | Ouvrez un navigateur à l'adresse affichée dans **Mes appareils** |

Sur le PC de jeu, ouvrez **Mes appareils** : la page donne l'adresse à ouvrir et un code à six chiffres. L'appli Mac ou Linux trouve le PC toute seule, il ne reste que le code à recopier.

<p align="center"><img src="docs/images/mes-appareils.jpg" width="680" alt="Page Mes appareils : QR code, adresse du PC et code à six chiffres"></p>

## Utiliser

### Le deck

<p align="center"><img src="docs/images/deck-32.jpg" width="820" alt="Deck de 32 touches en vol, avec sa bande d'écrans en haut"></p>

- **La bande du haut** montre cinq petits écrans : pilote, navigation, mission, instruments, jeu. Un appui passe à l'onglet suivant.
- **La colonne de gauche** change de page : Vol, Vaisseau, À pied, Social. Armes, Scan, Minage et Récup s'ouvrent depuis Vaisseau.
- **La page suit votre situation** : à pied, en vol, minage, récupération ou scan. Seul l'affichage change, rien n'est envoyé au jeu.

À pied, le deck montre votre personnage :

<p align="center"><img src="docs/images/a-pied.jpg" width="820" alt="Deck à pied : santé, pouls, oxygène, soif, faim, et gestes du personnage"></p>

**32 ou 15 touches ?** Le choix se fait dans **Réglages**, pour chaque appareil. Avec 15 touches, plus grandes, la première ouvre la liste des pages et **Suite** montre le reste. Toutes les commandes restent accessibles.

<p align="center"><img src="docs/images/ipad-deck-15.jpg" width="620" alt="Deck de 15 touches sur une tablette"></p>

### Couleurs et signes

| Ce que vous voyez | Ce que cela veut dire |
|---|---|
| Vert | Normal |
| Ambre | Attention |
| Rouge | Alarme |
| Liseré jaune et noir | Action lourde, comme l'autodestruction, l'éjection ou le saut quantum. **Maintenez la touche une seconde** |
| Touche grisée | Le jeu ne propose pas cette action en ce moment |
| Triangle | Le jeu a refusé l'action |
| « — » | Le jeu n'envoie pas cette valeur |

### Plein écran

Le bouton **Plein écran** est en haut à droite, sur ordinateur, téléphone et tablette. Sur un petit écran, il se réduit à quatre coins de cadre.

Sur téléphone et tablette, le bandeau et les onglets disparaissent et la vue ouverte prend leur place. Pour en sortir, touchez les quatre coins en haut à droite.

<p align="center"><img src="docs/images/ipad-plein-ecran.jpg" width="620" alt="Deck de 32 touches en plein écran sur une tablette, sans le bandeau"></p>

Ouvrez de préférence l'appli avec son icône : les barres du navigateur ont déjà disparu, et le plein écran est retenu d'une fois sur l'autre. Dans Safari sur iPhone, ces barres restent toujours visibles.

### Les autres vues

| Vue | Ce qu'elle montre |
|---|---|
| **Session** | Chiffres de la partie en cours, temps de jeu des 14 derniers jours, journal |
| **Instruments** | Toutes les valeurs que le jeu envoie, sur une seule page |
| **Carrière** | Temps de jeu, missions, argent, vaisseaux, lieux, pertes et records |
| **Touches** | Toutes les commandes, rangées par thème |
| **Réglages** | Nombre de touches, installation sur téléphone et tablette, mises à jour |

<p align="center"><img src="docs/images/touches.jpg" width="820" alt="Vue Touches : commandes de vol rangées par thème"></p>

### Le mini deck par-dessus le jeu

<img src="docs/images/mini.jpg" width="230" align="right" alt="Mini deck : douze touches d'information">

Avec un seul écran, une petite fenêtre de douze touches peut rester au premier plan. Elle affiche seulement des informations.

1. Dans le jeu, choisissez l'affichage **sans bordure** (Borderless).
2. Dans Spectre ORGA, cliquez sur **Mini deck**, en haut à droite.
3. Cliquez sur **Garder au-dessus du jeu**, puis placez la fenêtre où vous voulez.

C'est une fenêtre Windows ordinaire : rien n'est ajouté au jeu.

<br clear="right">

## Dépanner

### Le téléchargement ou l'installation est refusé

Spectre ORGA n'est pas signé par un éditeur payant, et peu de gens l'ont encore téléchargé. Les protections se méfient pour cette raison. Prenez toujours les fichiers dans les [téléchargements officiels](https://github.com/sebhoudelet-afk/Spectre-ORGA-releases/releases/latest), jamais ailleurs.

**Windows**

| Ce que vous voyez | Que faire |
|---|---|
| Le navigateur dit que le fichier **n'est pas fréquemment téléchargé** | Dans la liste des téléchargements, ouvrez le menu du fichier, choisissez **Conserver**, puis confirmez |
| Écran bleu **Windows a protégé votre ordinateur** | **Informations complémentaires > Exécuter quand même** |
| **Contrôle intelligent des applications** a bloqué l'appli | Windows 11 ne permet aucune exception pour une seule appli. Tant que cette protection est active, Spectre ORGA ne peut pas s'installer sur ce PC |
| L'antivirus supprime le fichier | N'insistez pas : écrivez à l'adresse en bas de cette page, avec le nom de l'antivirus et celui de la menace affichée |

**Android**

| Ce que vous voyez | Que faire |
|---|---|
| Le navigateur **n'est pas autorisé à installer** des applis | Touchez **Paramètres** dans le message, autorisez cette source, puis revenez en arrière |
| **Bloqueur automatique**, sur un Samsung | Il refuse toute appli hors magasin. Si vous faites confiance à l'appli, Samsung propose de le couper le temps de l'installation : **Paramètres > Sécurité et confidentialité > Bloqueur automatique**. Remettez-le ensuite ; il faudra le couper de nouveau pour une mise à jour de l'appli |
| **Play Protect** avertit que l'appli est inconnue | Ouvrez les détails du message : s'il propose d'installer quand même, le choix vous revient |
| Rien de tout cela ne passe | Touchez **Continuer dans le navigateur** : le deck marche aussi sans installer l'appli |

**iPhone et iPad** : il n'y a aucun fichier à télécharger. L'appli s'ajoute depuis Safari, voir [Téléphone et tablette](#3-téléphone-et-tablette).

**Mac** : après le premier refus, ouvrez **Réglages Système > Confidentialité et sécurité**, descendez, puis **Ouvrir quand même**.

**Vérifier un fichier** : la page des téléchargements affiche l'empreinte SHA-256 de chacun. Sous Windows, comparez-la avec celle que donne PowerShell :

```powershell
Get-FileHash "$HOME\Downloads\Spectre-ORGA-*-Windows.exe"
```

### Le jeu ne se relie pas

Regardez le mot affiché en haut, à côté du point de couleur.

| Message | Que faire |
|---|---|
| **Jeu fermé** | Lancez Star Citizen et vérifiez que **Game Telemetry** est sur Oui |
| **Phrase requise** | Collez la phrase secrète, comme à l'[étape 2](#2-relier-star-citizen) |
| **Phrase refusée** | Recopiez la phrase depuis les options du jeu : elle a changé ou elle est incomplète |
| **Phrase absente** | Ouvrez les options du jeu : il crée la phrase à ce moment-là |
| **Panneau arrêté** | Fermez Spectre ORGA sur le PC de jeu, puis ouvrez-le de nouveau |

### Une touche ne fait rien

| Message | Que faire |
|---|---|
| **indisponible dans votre situation actuelle** | Le jeu n'accepte pas cette action ici. Il faut par exemple être aux commandes |
| **bloqué par le jeu** | Fermez le menu ouvert, ou attendez la fin de la séquence |
| **appuis trop rapprochés** | Attendez un instant avant de réessayer |
| **maintenez la touche pour confirmer** | C'est une action lourde : gardez le doigt une seconde |
| **absent de cette version du jeu** | Star Citizen a changé ses commandes. Cherchez une mise à jour de l'appli |

Si toutes les touches sont grisées, vérifiez que **Game Telemetry Actions** est sur Oui et que vous êtes entré dans l'univers.

### Un appareil ne se connecte pas

- **Le PC est-il prêt ?** Il doit être allumé, avec Spectre ORGA ouvert. Une fois l'appli fermée, les autres appareils gardent l'accès dix minutes.
- **Même réseau ?** Le Wi-Fi « invité » d'une box isole souvent les appareils : utilisez le Wi-Fi principal. Coupez aussi un éventuel VPN.
- **Pare-feu ?** Si vous avez refusé la demande de Windows, ouvrez **Sécurité Windows > Pare-feu et protection du réseau > Autoriser une application via le pare-feu**, puis cochez **Node.js JavaScript Runtime**, le moteur de l'appli, pour les réseaux privés.
- **Code refusé ?** Il ne sert qu'une fois et change au bout de dix minutes. Affichez-en un nouveau sur le PC.
- **L'icône d'un iPhone ou d'un iPad ne marche plus ?** L'adresse du PC a sans doute changé. Rescannez le QR code et remettez l'icône. Pour l'éviter, réservez une adresse fixe au PC dans les réglages de votre box.

### Une valeur manque

- Images par seconde, ping et serveur : mettez **Game Telemetry Debug Info** sur Oui, au même endroit que la phrase secrète.
- Primes, titres de mission et plans : ils ne sont reconnus que si le jeu est en français.
- Totaux d'argent : le jeu n'écrit pas tout dans ses journaux, ce sont donc des minimums.
- Vitesse max, G max et distance : relevés seulement quand l'appli est ouverte.

### Mettre à jour, retirer un appareil, désinstaller

- **Mettre à jour** : lancez le nouvel installateur par-dessus l'ancien, vos réglages sont gardés. L'état des mises à jour automatiques est dans **Réglages**.
- **Retirer un appareil** perdu ou prêté : sur le PC, **Mes appareils > Retirer**. Il perd l'accès aussitôt.
- **Désinstaller** : par les paramètres de Windows. Pour effacer aussi vos réglages, supprimez ensuite le dossier `%APPDATA%\fr.spectreorga.app`.

## Toujours bloqué ?

Écrivez à [sebhoudelet@gmail.com](mailto:sebhoudelet@gmail.com) avec le nom de l'appareil, la version affichée dans **Réglages** et le message que vous voyez. N'envoyez jamais votre phrase secrète.

---

Projet de joueurs, **non officiel**, gratuit. Ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games. Les images montrent le mode démo : pilote, vaisseau et chiffres sont inventés.
