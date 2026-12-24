#!/bin/zsh
set -eu
cd "$(dirname "$0")"
command -v python3.11 >/dev/null || { echo "Install Python 3.11 from python.org first."; exit 1; }
python3.11 check_assets.py
python3.11 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m pip check
.venv/bin/python -c 'import cv2, simpleaudio, mediapipe, ultralytics; print(mediapipe.solutions.hands.__name__)'
touch .venv/ready
echo "Ready. Open Launch.command to play."
