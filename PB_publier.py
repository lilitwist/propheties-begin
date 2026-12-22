#!/usr/bin/env python3
"""Publication du thème PB, depuis la racine du dépôt main."""
import argparse
import datetime
import hashlib
import json
import re
import secrets
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent
# Les dépendances sont traitées du fichier le plus profond vers son appelant.
DEPENDENCIES = {
    "22-chatbox-interne.css": "02-variables.css",
    "PB_chatbox.js": "22-chatbox-interne.css",
    "atlas-demetaura.html": "02-variables.css",
    "PB_atlas_guidebook.js": "atlas-demetaura.html",
}

def fingerprint(content):
    return hashlib.sha256(content).hexdigest()[:20]

def forum_css_sources():
    # Le chargeur est la liste de référence : pas de deuxième liste à maintenir.
    raw = (ROOT / "PB_loader.js").read_text(encoding="utf-8")
    match = re.search(r"const css = \[(.*?)\];", raw, re.S)
    if not match:
        raise SystemExit("Liste CSS du chargeur introuvable.")
    names = re.findall(r"'([\w.-]+\.css)'", match[1])
    if not names or len(set(names)) != len(names):
        raise SystemExit("Liste CSS du chargeur invalide.")
    return names

def build_css(names):
    parts = ["/* Généré automatiquement par PB_publier.py. Modifier uniquement les sources. */"]
    for name in names:
        source = (ROOT / name).read_text(encoding="utf-8-sig")
        # Ne pas concaténer une feuille dont les règles dépendent de son
        # emplacement en début de fichier, ou dont une accolade reste ouverte.
        clean = re.sub(r"/\*[\s\S]*?\*/|\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*'", "", source)
        if re.search(r"@(?:import|charset|namespace)\b", clean, re.I):
            print("CSS individuel : règle spéciale dans", name)
            return None
        depth = 0
        for char in clean:
            if char == "{": depth += 1
            if char == "}":
                depth -= 1
                if depth < 0: break
        if depth != 0 or "/*" in clean:
            print("CSS individuel : séparation nécessaire pour", name)
            return None
        parts.extend([f"/* ===== {name} ===== */", source])
    return ("\n\n".join(parts) + "\n").encode("utf-8")

def git(*args, capture=False):
    return subprocess.run(["git", *args], cwd=ROOT, check=True,
                          text=True, capture_output=capture)

def validate_config():
    """Contrôle des données éditoriales avant toute publication (sans exécuter le JS)."""
    try:
        raw = (ROOT / "PB_config.js").read_text(encoding="utf-8-sig")
        match = re.fullmatch(r"\s*(?:/\*[\s\S]*?\*/\s*)?window\.PBConfig\s*=\s*(\{[\s\S]*\})\s*;\s*", raw)
        if not match:
            raise ValueError("Format attendu : window.PBConfig = { ... };")
        d = json.loads(match[1], parse_constant=lambda x: (_ for _ in ()).throw(ValueError(x)))
        def obj(value, keys, label):
            if not isinstance(value, dict) or set(value) != set(keys.split()):
                raise ValueError(f"{label} : champs manquants ou inattendus")
            return value
        def string(s, label, empty=False, limit=5000):
            if not isinstance(s, str) or (not empty and not s.strip()) or len(s)>limit:
                raise ValueError(f"{label} : texte invalide")
        def url(s, label, empty=True):
            from urllib.parse import urlsplit
            string(s,label,empty,2000)
            if not s: return
            if re.search(r"[\s\\\x00-\x1f]",s):
                raise ValueError(f"{label} : URL invalide")
            u=urlsplit(s)
            if not ((s.startswith("/") and not s.startswith("//")) or s.startswith("#") or (u.scheme in ("https","http") and u.hostname and not u.username and not u.password)):
                raise ValueError(f"{label} : lien HTTP(S) ou chemin / attendu")
        def integer(n,label,lo=0,hi=100000):
            if type(n) is not int or not lo<=n<=hi:
                raise ValueError(f"{label} : entier entre {lo} et {hi} attendu")
        obj(d,"schema links world accueil qeel","Configuration")
        if type(d["schema"]) is not int or d["schema"]!=1: raise ValueError("Version de configuration inconnue")
        links=obj(d["links"],"guide map guests","Liens")
        for k,v in links.items(): url(v,k,k=="guests")
        w=obj(d["world"],"moon season weather","Temporalité")
        integer(w["moon"],"Lune")
        for k in ("season","weather"): string(w[k],k,limit=80)
        a=obj(d["accueil"],"news staff wanted tops partners","Accueil")
        for key,count,keys in [("news",3,"date title text image url"),("staff",6,"name role image url"),("wanted",5,"name role image url") # PB_ACCUEIL_GALERIE_V2
            ,("tops",4,"name url")]:
            rows=a[key]
            if not isinstance(rows,list) or len(rows)!=count: raise ValueError(f"{key} : {count} emplacements attendus")
            for i,row in enumerate(rows,1):
                obj(row,keys,f"{key} {i}")
                for k,v in row.items():
                    if k in ("url","image"): url(v,f"{key} {i} {k}")
                    else: string(v,f"{key} {i} {k}",limit=2000 if k=="text" else 160)
        # PB_PARTENAIRES_GALERIE_V1
        partners=a["partners"]
        if not isinstance(partners,list) or len(partners)>24: raise ValueError("Partenaires : 24 maximum")
        for i,row in enumerate(partners,1):
            label=f"Partenaire {i}"
            obj(row,"name url image" if isinstance(row,dict) and "image" in row else "name url",label)
            string(row["name"],label+" : nom",limit=160)
            url(row["url"],label+" : lien")
            if "image" in row: url(row["image"],label+" : image")
        q=obj(d["qeel"],"demonstration clans rumors rumorDelay","QEEL")
        if type(q["demonstration"]) is not bool: raise ValueError("Démonstration : vrai ou faux attendu")
        integer(q["rumorDelay"],"Délai",5000,600000)
        if not isinstance(q["rumors"],list) or len(q["rumors"])>50: raise ValueError("50 rumeurs maximum")
        for r in q["rumors"]: string(r,"Rumeur",limit=1000)
        if not isinstance(q["clans"],list) or len(q["clans"])>30: raise ValueError("30 groupes maximum")
        for c in q["clans"]:
            obj(c,"name short color description ranks sex customDescription","Groupe")
            for k in ("name","short"): string(c[k],k,limit=160)
            for k in ("description","customDescription"): string(c[k],k,True)
            if not isinstance(c["color"],str) or not re.fullmatch(r"var\(--pb-[a-zA-Z0-9-]+\)",c["color"]): raise ValueError("Couleur : variable PB attendue")
            for key in ("ranks","sex"):
                counts=c[key]
                if not isinstance(counts,dict) or len(counts)>30: raise ValueError(f"{key} : valeurs invalides")
                for k,v in counts.items():
                    string(k,"Libellé",limit=80)
                    integer(v,k)
        print("Configuration éditoriale : valide.", flush=True)
    except (OSError,ValueError,TypeError,KeyError) as e:
        raise SystemExit(f"Configuration PB invalide : {e}. Publication arrêtée avant toute modification.")


def prepare():
    validate_config()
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
        target_path = ROOT / target
        if not target_path.is_file():
            raise SystemExit(f"Dépendance absente : {target}")
        target_bytes = changes.get(target_path, target_path.read_bytes())
        new, count = pattern.subn(lambda m: target + "?v=" + fingerprint(target_bytes), old.decode("utf-8"))
        if not count:
            raise SystemExit(f"Référence {target} introuvable dans {filename}. Arrêt sans modification.")
        changes[path] = new.encode("utf-8")
    # Vérification du chargeur et des fichiers JS avant toute préparation de commit.
    if shutil.which("node"):
        for path in ROOT.glob("*.js"):
            subprocess.run(["node", "--check", str(path)], check=True)
    names = forum_css_sources()
    bundle = build_css(names)
    if bundle is not None:
        changes[ROOT / "PB_forum.css"] = bundle
    # Une ressource inchangée conserve exactement la même URL, même après
    # une publication du staff. Les sources restent accessibles séparément.
    files = set(ROOT.glob("*.js")) | set(ROOT.glob("*.css")) | set(changes)
    assets = {path.name: fingerprint(changes.get(path, path.read_bytes() if path.exists() else b""))
              for path in sorted(files)}
    for path, content in changes.items():
        if not path.exists() or path.read_bytes() != content:
            path.write_bytes(content)
    manifest = {"version": version, "assets": assets}
    if bundle is not None:
        manifest["bundle"] = "PB_forum.css"
        print(f"CSS regroupé : {len(names)} sources -> 1 feuille ({len(bundle)} octets).", flush=True)
    (ROOT / "version.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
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
