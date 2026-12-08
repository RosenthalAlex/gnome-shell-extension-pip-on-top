#!/bin/sh
# Build an installable zip using gnome-extensions pack (no 'zip' dependency).
set -e
cd "$(dirname "$0")"

EXTRA=""
[ -f COPYING ] && EXTRA="$EXTRA --extra-source=COPYING"
[ -d locale ] && EXTRA="$EXTRA --extra-source=locale"

gnome-extensions pack --force --schema=schemas/org.gnome.shell.extensions.pip-on-top.gschema.xml $EXTRA .
echo "Built: $(ls ./*.shell-extension.zip)"
