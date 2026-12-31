#!/bin/bash
# Installe « Live HD » dans la partie Linux du Chromebook.
set -eu
SOURCE="${LIVE_SOURCE:-https://xedtewqze.github.io/kevin-live/app}"
DOSSIER="$HOME/.local/share/live-hd"; MENU="$HOME/.local/share/applications"
echo "1/3  Installation de l'outil vidéo (ça peut prendre quelques minutes)…"
if ! command -v ffmpeg >/dev/null || ! command -v python3 >/dev/null; then
  sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg python3 curl >/dev/null
fi
echo "2/3  Téléchargement de l'appli…"
mkdir -p "$DOSSIER" "$MENU"
for f in moteur.py page.html; do curl -fsSL "$SOURCE/$f" -o "$DOSSIER/$f.neuf"; mv "$DOSSIER/$f.neuf" "$DOSSIER/$f"; done
pkill -f "$DOSSIER/moteur.py" 2>/dev/null || true  # une ancienne version ouverte
echo "3/3  Création de l'icône…"
printf '[Desktop Entry]\nType=Application\nName=Live HD\nComment=Envoie le jeu en live\nExec=python3 %s/moteur.py\nIcon=camera-video\nTerminal=false\nCategories=AudioVideo;\n' "$DOSSIER" > "$MENU/live-hd.desktop"
echo; echo "C'est installé. Ouvre « Live HD » dans tes applications."
