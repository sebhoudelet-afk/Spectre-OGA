#!/usr/bin/env bash
# Installe Spectre ORGA sur Linux, ou le met à jour :   bash installer.sh
# Le désinstalle (réglages gardés) :                     bash installer.sh --retirer
#
# Ubuntu, Debian, Mint : le paquet .deb voisin, par apt.
# Autres distributions : le contenu du même paquet, dans le dossier personnel.
set -eu
cd "$(dirname "${BASH_SOURCE[0]}")"

PORT=8642
PARTAGE=${XDG_DATA_HOME:-$HOME/.local/share}
APPLI=$PARTAGE/spectre-orga
MENU=$PARTAGE/applications/spectre-orga.desktop

arreter() { printf '\n%s\n' "$1" >&2; exit 1; }
existe() { command -v "$1" >/dev/null 2>&1; }
admin() { if existe sudo; then sudo "$@"; else su -c "$(printf '%q ' "$@")"; fi; }
manque() { LC_ALL=C ldd "$1" 2>/dev/null | grep 'not found' || true; }

# L'ancienne version peut encore tourner dix minutes après sa fermeture : on lui demande de s'arrêter.
fermer_ancienne() {
  if existe pkill; then pkill -x spectre-orga || true; fi
  (exec 3<>"/dev/tcp/127.0.0.1/$PORT" && printf 'POST /api/quitter HTTP/1.1\r\nHost: 127.0.0.1:%s\r\nContent-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{}' "$PORT" >&3 && head -c 12 <&3 >/dev/null) 2>/dev/null || true
}

# Un .deb est une archive « ar » : 8 octets, puis pour chaque fichier un en-tête de 60 octets et son contenu.
extraire() {
  local position=9 entete taille
  while entete=$(tail -c "+$position" "$1" | head -c 60) && [ "${#entete}" -ge 58 ]; do
    taille=${entete:48:10}; taille=${taille// /}
    if [ "${entete:0:11}" = data.tar.gz ]; then
      tail -c "+$((position + 60))" "$1" | head -c "$taille" | tar -xz -C "$2"
      return
    fi
    position=$((position + 60 + taille + taille % 2))
  done
  return 1
}

retirer() {
  fermer_ancienne
  if existe dpkg && dpkg -s spectre-orga >/dev/null 2>&1; then admin apt-get remove -y spectre-orga; fi
  rm -rf "$APPLI" "$MENU"
  printf '\nSpectre ORGA est désinstallé. Vos réglages restent dans :\n  %s\n  %s\n' "$PARTAGE/fr.spectreorga.app" "${XDG_CONFIG_HOME:-$HOME/.config}/fr.spectreorga.app"
}

avec_apt() {
  admin apt-get install -y --reinstall "./$DEB" && return
  echo "Nouvel essai, avec la liste des logiciels à jour..."
  admin apt-get update && admin apt-get install -y --reinstall "./$DEB" && return
  arreter "L'installation a échoué. Il faut Ubuntu 22.04, Debian 12, Mint 21 ou plus récent, et Internet."
}

dans_le_dossier_personnel() {
  mkdir -p "$PARTAGE/applications"
  NEUF=$(mktemp -d "$PARTAGE/.spectre-orga.XXXXXX")
  trap 'rm -rf "$NEUF"' EXIT
  extraire "$DEB" "$NEUF" || arreter "Le fichier $DEB est abîmé : recopiez-le."
  local contenu="$NEUF/usr/lib/Spectre ORGA"
  # L'appli cherche d'abord le serveur et Node à côté d'elle.
  mv "$NEUF/usr/bin/spectre-orga" "$contenu/spectre-orga"
  cp "$NEUF/usr/share/icons/hicolor/128x128/apps/spectre-orga.png" "$contenu/icone.png"

  if [ -n "$(manque "$contenu/spectre-orga")" ]; then
    echo "Il manque WebKitGTK, qui affiche les pages. Votre mot de passe peut être demandé."
    if existe dnf; then admin dnf install -y webkit2gtk4.1 || true
    elif existe pacman; then admin pacman -S --needed --noconfirm webkit2gtk-4.1 || true
    elif existe zypper; then admin zypper --non-interactive install libwebkit2gtk-4_1-0 || true
    fi
    local reste; reste=$(manque "$contenu/spectre-orga")
    [ -z "$reste" ] || arreter "Installez WebKitGTK 4.1 avec votre gestionnaire de logiciels, puis relancez ce script. Il manque :
$reste"
  fi

  rm -rf "$APPLI"
  mv "$contenu" "$APPLI"
  printf '%s\n' '[Desktop Entry]' 'Type=Application' 'Name=Spectre ORGA' 'Comment=Tableau de bord non officiel pour Star Citizen' \
    "Exec=\"$APPLI/spectre-orga\"" "Icon=$APPLI/icone.png" 'StartupWMClass=spectre-orga' 'Terminal=false' 'Categories=Utility;' > "$MENU"
}

[ "$(uname -s)" = Linux ] || arreter "Ce script s'utilise sur Linux."
[ "$(id -u)" != 0 ] || arreter "Relancez sans sudo : le mot de passe sera demandé au bon moment."
if [ "${1:-}" = --retirer ]; then retirer; exit; fi
[ "$(uname -m)" = x86_64 ] || arreter "Il faut un PC 64 bits (x86_64). Celui-ci : $(uname -m)."
DEB=$(ls Spectre-ORGA-*-Linux.deb 2>/dev/null | sort -V | tail -n 1)
[ -n "$DEB" ] || arreter "Le fichier Spectre-ORGA-...-Linux.deb doit être dans le même dossier que ce script."

echo "Installation de ${DEB%.deb}"
fermer_ancienne
if existe apt-get && existe dpkg; then avec_apt; else dans_le_dossier_personnel; fi
printf '\nC'\''est installé. Ouvrez « Spectre ORGA » depuis le menu des applications.\n'
