#!/bin/zsh
set -eu
cd "$(dirname "$0")"
if [[ ! -x .venv/bin/python || ! -f .venv/ready ]]; then
    /bin/zsh Setup.command
fi
exec .venv/bin/python squid_game.py "$@"
