#!/usr/bin/env bash
# Installe Spectre ORGA sur Mac, ou la met à jour :   bash installer.sh
# La désinstalle (réglages gardés) :                   bash installer.sh --retirer
set -eu
cd "$(dirname "${BASH_SOURCE[0]}")"

NOM="Spectre ORGA"
arreter() { printf '\n%s\n' "$1" >&2; exit 1; }
fermer() { pkill -x spectre-orga 2>/dev/null || true; }

[ "$(uname -s)" = Darwin ] || arreter "Ce script s'utilise sur Mac."
[ "$(id -u)" != 0 ] || arreter "Relancez sans sudo."
# Un compte sans droits d'administration installe dans son propre dossier Applications.
DOSSIER=/Applications
[ -w "$DOSSIER" ] || DOSSIER=$HOME/Applications

if [ "${1:-}" = --retirer ]; then
  fermer
  rm -rf "/Applications/$NOM.app" "$HOME/Applications/$NOM.app"
  printf '\n%s est désinstallée. Vos réglages restent dans :\n  %s\n' "$NOM" "$HOME/Library/Application Support/fr.spectreorga.app"
  exit
fi

VERSION_MAC=$(sw_vers -productVersion)
[ "${VERSION_MAC%%.*}" -ge 12 ] || arreter "Il faut macOS 12 ou plus récent. Celui-ci : $VERSION_MAC."
DMG=$(ls Spectre-ORGA-*-Mac.dmg 2>/dev/null | sort -V | tail -n 1)
[ -n "$DMG" ] || arreter "Le fichier Spectre-ORGA-...-Mac.dmg doit être dans le même dossier que ce script."

echo "Installation de ${DMG%.dmg}"
MONTAGE=$(mktemp -d)
NEUVE="$DOSSIER/.$NOM.neuve.app"
trap 'hdiutil detach -quiet "$MONTAGE" 2>/dev/null || true; rm -rf "$NEUVE"; rmdir "$MONTAGE" 2>/dev/null || true' EXIT
hdiutil attach -quiet -nobrowse -readonly -mountpoint "$MONTAGE" "$DMG" || arreter "Le fichier $DMG est abîmé : recopiez-le."
mkdir -p "$DOSSIER"
rm -rf "$NEUVE"
ditto "$MONTAGE/$NOM.app" "$NEUVE"
codesign --verify --deep --strict "$NEUVE" || arreter "L'appli copiée est abîmée : recopiez $DMG."
# L'ancienne ne part qu'une fois la nouvelle copiée et vérifiée.
fermer
rm -rf "$DOSSIER/$NOM.app"
mv "$NEUVE" "$DOSSIER/$NOM.app"
printf '\nC'\''est installé dans %s. Ouvrez « %s » depuis le Launchpad ou le dossier Applications.\n' "$DOSSIER" "$NOM"
