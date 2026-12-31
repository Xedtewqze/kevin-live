#!/bin/bash
# Installe « Live HD » dans la partie Linux du Chromebook.
set -eu
SOURCE="${LIVE_SOURCE:-https://xedtewqze.github.io/kevin-live/app}"
DOSSIER="$HOME/.local/share/live-hd"; MENU="$HOME/.local/share/applications"
echo "1/4  Installation de l'outil vidéo (ça peut prendre quelques minutes)…"
if ! command -v ffmpeg >/dev/null || ! python3 -c 'import ensurepip, venv' 2>/dev/null; then
  sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg python3 python3-venv curl >/dev/null
fi
echo "2/4  Téléchargement de l'appli…"
mkdir -p "$DOSSIER" "$MENU"
for f in moteur.py chat.py page.html; do curl -fsSL "$SOURCE/$f" -o "$DOSSIER/$f.neuf"; mv "$DOSSIER/$f.neuf" "$DOSSIER/$f"; done
echo "3/4  Lecteur du chat TikTok…"
[ -x "$DOSSIER/env/bin/python" ] || python3 -m venv "$DOSSIER/env"
"$DOSSIER/env/bin/python" -m pip install -q --disable-pip-version-check "TikTokLive==7.0.1" || echo "Le lecteur du chat n'a pas pu s'installer. Le reste marche : utilise Ninja ou Euler dans le jeu."
pkill -f "$DOSSIER/moteur.py" 2>/dev/null || true  # une ancienne version ouverte
echo "4/4  Création de l'icône…"
printf '[Desktop Entry]\nType=Application\nName=Live HD\nComment=Envoie le jeu en live\nExec=python3 %s/moteur.py\nIcon=camera-video\nTerminal=false\nCategories=AudioVideo;\n' "$DOSSIER" > "$MENU/live-hd.desktop"
echo; echo "C'est installé. Ouvre « Live HD » dans tes applications."
