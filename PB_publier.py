#!/usr/bin/env python3
"""Publication du thème PB, depuis la racine du dépôt main."""
import argparse
import datetime
import json
import re
import secrets
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEPENDENCIES = {
    "PB_chatbox.js": "22-chatbox-interne.css",
    "22-chatbox-interne.css": "02-variables.css",
    "PB_atlas_guidebook.js": "atlas-demetaura.html",
    "atlas-demetaura.html": "02-variables.css",
}

def git(*args, capture=False):
    return subprocess.run(["git", *args], cwd=ROOT, check=True,
                          text=True, capture_output=capture)

def prepare():
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d-%H%M%S")
    version = stamp + "-" + secrets.token_hex(3)
    changes = {}
    for filename, target in DEPENDENCIES.items():
        path = ROOT / filename
        if not path.is_file():
            raise SystemExit(f"Fichier attendu absent : {filename}. Arrêt sans modification.")
        # Seules les références de ressources connues sont modifiées.
        pattern = re.compile(re.escape(target) + r"(?:\?v=[\w.-]+)?(?=[\"'])")
        old = path.read_bytes()
        new, count = pattern.subn(lambda m: target + "?v=" + version, old.decode("utf-8"))
        if not count:
            raise SystemExit(f"Référence {target} introuvable dans {filename}. Arrêt sans modification.")
        changes[path] = new.encode("utf-8")
    # Vérification du chargeur et des fichiers JS avant toute préparation de commit.
    if shutil.which("node"):
        for path in ROOT.glob("*.js"):
            subprocess.run(["node", "--check", str(path)], check=True)
    for path, content in changes.items():
        path.write_bytes(content)
    (ROOT / "version.json").write_text(json.dumps({"version": version}, indent=2) + "\n", encoding="utf-8")
    print("Version préparée :", version, flush=True)
    return version

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("message", nargs="?", default="Actualisation globale du thème PB")
    parser.add_argument("--prepare", action="store_true", help="Préparer seulement, sans commit ni push")
    args = parser.parse_args()
    if args.prepare:
        prepare()
        return
    if git("branch", "--show-current", capture=True).stdout.strip() != "main":
        raise SystemExit("Place-toi sur main avant de publier.")
    # Ne pas publier par-dessus un conflit ou une opération inachevée.
    git_dir = Path(git("rev-parse","--absolute-git-dir",capture=True).stdout.strip())
    if any((git_dir / x).exists() for x in ("MERGE_HEAD","CHERRY_PICK_HEAD","rebase-merge","rebase-apply")):
        raise SystemExit("Une opération Git est en cours. Termine-la avant de publier.")
    if git("diff","--name-only","--diff-filter=U",capture=True).stdout.strip():
        raise SystemExit("Conflits non résolus.")
    prepare()
    git("status","--short")
    git("add", "-A")
    git("commit", "-m", args.message)
    git("push", "origin", "main")
    print("Publication envoyée. Attends la fin du déploiement GitHub Pages.", flush=True)

if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as e:
        raise SystemExit(f"Commande interrompue (code {e.returncode}). Consulte git status avant de réessayer.")
