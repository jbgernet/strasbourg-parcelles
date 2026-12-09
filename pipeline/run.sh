#!/usr/bin/env bash
# Chaîne complète : téléchargements puis calculs. À lancer depuis la racine du dépôt.
set -euo pipefail
mkdir -p work/raw work/out
python pipeline/fetch.py "$@"
python pipeline/s1_parcels.py
python pipeline/s2_layers.py
python pipeline/s3_assemble.py
python pipeline/s4_export.py
python pipeline/build.py
echo "Site régénéré."
