; Installateur Windows, sans droits administrateur. Appelé par construire.js.
Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
!define NOM "Spectre ORGA"
!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\SpectreORGA"
Name "${NOM}"
OutFile "${SORTIE}"
InstallDir "$LOCALAPPDATA\Programs\Spectre ORGA"
InstallDirRegKey HKCU "${CLE}" "InstallLocation"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${NOM}"
VIAddVersionKey "FileDescription" "Installation de ${NOM}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Projet de joueurs, non officiel"
!define MUI_ICON "${ICONE}"
!define MUI_UNICON "${ICONE}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Spectre ORGA.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Ouvrir ${NOM}"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

; Ferme seulement les programmes lancés depuis ce dossier : l'appli et son serveur.
!macro Fermer
  System::Call 'kernel32::SetEnvironmentVariable(t "SPECTRE_DOSSIER", t "$INSTDIR")'
  ; Sysnative : cet installateur est en 32 bits, et un PowerShell 32 bits ne voit pas le chemin des programmes 64 bits.
  nsExec::Exec `"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "Get-Process node, 'Spectre ORGA' -ErrorAction SilentlyContinue | Where-Object { $$_.Path -and $$_.Path.StartsWith($$env:SPECTRE_DOSSIER + '\', 'OrdinalIgnoreCase') } | Stop-Process -Force"`
  Pop $0
  Sleep 500
!macroend

; Le serveur peut tourner avec le Node.js déjà installé sur ce PC : on lui demande de s'arrêter, sinon l'ancien resterait en place.
!macro Quitter
  nsExec::Exec `"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "try { Invoke-RestMethod -Method Post -ContentType application/json -Body '{}' -TimeoutSec 3 http://127.0.0.1:8642/api/quitter } catch { }"`
  Pop $0
!macroend

; Mise à jour lancée par l'appli : /S (sans question), et /RELANCER pour la rouvrir ensuite.
Section
  !insertmacro Fermer
  !insertmacro Quitter
  SetOutPath "$INSTDIR"
  File /r "${CONTENU}\*.*"
  WriteUninstaller "$INSTDIR\Désinstaller.exe"
  CreateShortcut "$SMPROGRAMS\${NOM}.lnk" "$INSTDIR\Spectre ORGA.exe"
  IfSilent +2 ; une mise à jour ne remet pas l'icône si le joueur l'a enlevée du bureau
    CreateShortcut "$DESKTOP\${NOM}.lnk" "$INSTDIR\Spectre ORGA.exe"
  WriteRegStr HKCU "${CLE}" "DisplayName" "${NOM}"
  WriteRegStr HKCU "${CLE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLE}" "Publisher" "sebhoudelet-afk"
  WriteRegStr HKCU "${CLE}" "Contact" "sebhoudelet@gmail.com"
  WriteRegStr HKCU "${CLE}" "DisplayIcon" "$INSTDIR\Spectre ORGA.exe"
  WriteRegStr HKCU "${CLE}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${CLE}" "UninstallString" '"$INSTDIR\Désinstaller.exe"'
  WriteRegDWORD HKCU "${CLE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLE}" "NoRepair" 1
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/RELANCER" $1
  IfErrors +2
    Exec '"$INSTDIR\Spectre ORGA.exe"'
SectionEnd

Section "Uninstall"
  !insertmacro Fermer
  !insertmacro Quitter
  ; Les réglages et l'historique du joueur sont ailleurs : ils sont conservés.
  RMDir /r "$INSTDIR\panneau"
  Delete "$INSTDIR\node.exe"
  Delete "$INSTDIR\LICENCE-NODE.txt"
  Delete "$INSTDIR\LICENCE-SDK-STAR-CITIZEN.txt"
  Delete "$INSTDIR\README.md"
  Delete "$INSTDIR\Spectre ORGA.exe"
  Delete "$INSTDIR\Désinstaller.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${NOM}.lnk"
  Delete "$DESKTOP\${NOM}.lnk"
  DeleteRegKey HKCU "${CLE}"
SectionEnd
