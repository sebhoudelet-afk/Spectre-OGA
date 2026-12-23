# Spectre ORGA : serveur et pages

Infos du vaisseau en direct et touches de commande : second écran, tablette ou téléphone.
Pour installer les applis, voir la [notice principale](../README.md). Il utilise l'API de télémétrie officielle du jeu (Star Citizen 5.0). Rien à installer à part Node.js, déjà présent sur ce PC.

## Première utilisation

1. Lancez Star Citizen, puis **Options > Comms, FOIP, VR & Head Tracking**, tout en bas.
2. Vérifiez que **Game Telemetry** et **Game Telemetry Actions** sont sur Oui.
3. Cliquez sur **Game Telemetry Passphrase** pour la copier.
4. Double-cliquez sur `Lancer le panneau.cmd`, collez la phrase, enregistrez.

Les touches s'activent une fois entré dans l'univers.

| Fichier | Usage |
|---|---|
| `Lancer le panneau.cmd` | Ce PC uniquement |
| `Lancer pour tablette.cmd` | Ouvre l'accès aux autres appareils pour cette fois, code affiché dans la fenêtre. L'appli fait la même chose dans **Mes appareils** |
| `Mon tableau de bord.cmd` | Application plein écran sur le deuxième écran : deck, session, instruments et carrière |
| `Infos en jeu.cmd` | Mini deck en lecture seule : douze touches selon la situation |
| `Essayer sans le jeu.cmd` | Vaisseau simulé, pour découvrir le panneau |

## Deck et autres vues

Le **Deck** affiche 32 ou 15 touches à écran et une bande tactile. Le nombre de touches se choisit dans **Réglages**, pour chaque appareil.

- Avec 32 touches, la colonne de gauche change de page : Vol, Vaisseau, À pied, Social. Armes, Scan, Minage et Récup s'ouvrent depuis Vaisseau.
- Avec 15 touches, la première touche ouvre la liste des pages et **Suite** montre le reste de la page. Les mêmes commandes sont accessibles.
- La page suit votre situation : à pied, en vol, minage, récupération ou scan. Une page ouverte à la main reste jusqu'au prochain changement. Seul l'affichage change, aucune action n'est envoyée.
- Un appui sur un écran de la bande passe à l'onglet suivant ; un appui sur la touche du jeu montre les images par seconde, puis celles du serveur.
- Voyants : vert normal, ambre attention, rouge alarme. Triangle : le jeu a refusé l'action.

Les autres vues :

- **Session** : chiffres, solde et journal de la session.
- **Instruments** : les 138 valeurs du catalogue officiel de télémétrie, sur une seule page. En vol, les grands cadrans montrent le vaisseau ; à pied, le personnage.
- **Réglages** : nombre de touches, QR code d'installation pour téléphone et tablette, mises à jour.
- **Carrière** : temps de jeu, missions, argent, vaisseaux, lieux, pertes, records. Les chiffres viennent des journaux que le jeu écrit (`Game.log` et `logbackups`) ; le panneau les lit sans les modifier.

Sources, unités et seuils d'alerte suivent `crates/sc-field-catalog/fields.toml` du [SDK officiel](https://github.com/cig-oss/starcitizen-sdk). Ils sont réunis dans `public/champs.js`.

Bon à savoir :

- Une valeur que le jeu n'envoie pas s'affiche « — », jamais 0.
- Images par seconde, ping et serveur demandent l'option **Game Telemetry Debug Info** sur Oui (mêmes options que la phrase secrète).
- Le jeu n'écrit pas tout : certaines primes manquent, donc les totaux d'argent sont des minimums.
- Primes, titres de mission et plans ne sont reconnus que si le jeu est en français.
- Vitesse max, G max et distance ne sont relevés que pendant que le panneau tourne.
- Le dossier du jeu est retrouvé dans le journal du lanceur officiel. S'il se trompe, indiquez `dossierJeu` dans `config.local.json`.
- Lancé ainsi, le panneau n'a pas de fenêtre. Il s'arrête seul dix minutes après la fermeture de la dernière page.

## Mini deck par-dessus le jeu

Dans **Mini deck**, cliquez sur **Garder au-dessus du jeu** : une petite fenêtre reste au premier plan, à placer et redimensionner librement.
Le jeu doit être en mode **sans bordure** (Borderless) et l'onglet doit rester ouvert. Chrome ou Edge conseillé.
C'est une fenêtre Windows ordinaire : rien n'est ajouté au jeu.

## Touches

- Liseré jaune et noir : action lourde (autodestruction, éjection, coupure d'énergie, saut quantum). Maintenez la touche une seconde.
- Touche grisée : le jeu ne propose pas cette action.
- La page **Touches** range toutes les commandes par thème ; son onglet **Toutes** montre la liste exacte envoyée par le jeu.
- Pour réorganiser le deck, modifiez `public/disposition.js` ; pour la page Touches, `public/touches.js`.
- Les pictogrammes de `public/pictos.js` sont dessinés pour ce projet. N'y ajoutez aucune icône du jeu ni des outils de CIG : leur licence l'interdit.

## Règles de CIG

Chaque action doit venir d'un geste volontaire. Le panneau n'envoie rien tout seul et ne relance jamais une action refusée :
gardez ce principe si vous le modifiez. L'usage est limité aux projets gratuits et non commerciaux.
Doc officielle : https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/telemetry/

## Sécurité

- La phrase secrète est enregistrée en clair dans `config.local.json`. Ne partagez pas ce fichier.
- L'accès des autres appareils n'est pas chiffré : réseau privé uniquement. Leurs empreintes sont dans `appareils.local.json` ; la phrase secrète ne quitte jamais ce PC.
- Mises à jour : `lib/miseajour.js` interroge les Releases GitHub du dépôt nommé dans `version.json`. Seule une copie posée par l'installateur Windows se remplace toute seule ; ce dossier de travail signale seulement les nouvelles versions.
- L'API peut changer à chaque mise à jour du jeu. `lib/schema.json` correspond au SDK 5.0.4.

## Vérifier après une modification

```powershell
node --test test.js
```
