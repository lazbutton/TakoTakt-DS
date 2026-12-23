#!/usr/bin/env python3
"""Le fuzz du moteur (S44) : compile atelier-fuzz avec le clang de LLVM, puis lance ses cibles l'une après l'autre, un
seul fil à la fois.

    essais/fuzz/lancer.py                    chaque cible, une minute
    essais/fuzz/lancer.py --secondes 600     chaque cible, dix minutes
    essais/fuzz/lancer.py console apercu     celles-là seulement
    essais/fuzz/lancer.py --reduire fichier  le plus petit fichier qui montre encore le même défaut (une seule cible)

Un défaut s'écrit dans mac/build/fuzz/<cible>/trouve-… : le réduire, le corriger, puis le ranger dans
essais/fuzz/trouves/<cible>/ sous un nom qui dit ce qu'il montre. Le corpus reste dans mac/build/fuzz/ : une passe repart
de ce qu'ont trouvé celles d'avant. Fini à 0 si rien n'est tombé.
"""
import argparse
import json
import os
import pathlib
import random
import re
import subprocess
import sys

ICI = pathlib.Path(__file__).resolve().parent
MAC = ICI.parents[2]
BUILD = MAC / "build" / "moteur-fuzz"
CORPUS = MAC / "build" / "fuzz"
LLVM = pathlib.Path(os.environ.get("LLVM", "/opt/homebrew/opt/llvm"))

# Par cible : la plus longue entrée, et le temps qu'une seule a le droit de prendre (en secondes, sanitaires compris).
CIBLES = {
    "importer": (4096, 10),
    "console": (4096, 60),
    "apercu": (4096, 60),
    "prise": (16384, 10),
    "moteur": (4096, 120),
    "rendre": (4096, 120),
    "trames": (65536, 120),
    "son": (8192, 10),
}


def compiler(fils):
    clang = LLVM / "bin" / "clang"
    if not clang.exists():
        sys.exit(f"pas de clang de LLVM dans {LLVM} (LLVM=… le dit)")
    journal = MAC / "build" / "moteur-fuzz.log"
    with open(journal, "w", encoding="utf-8") as j:
        for commande in (
            ["cmake", "-S", MAC / "moteur", "-B", BUILD, "-G", "Unix Makefiles", "-DATELIER_FUZZ=ON",
             f"-DCMAKE_C_COMPILER={clang}", f"-DCMAKE_CXX_COMPILER={clang}++"],
            ["cmake", "--build", BUILD, "--parallel", str(fils), "--target", "atelier-fuzz", "atelier-fuzz-apercu", "atelier-moteur"],
        ):
            if subprocess.run(commande, stdout=j, stderr=j, check=False).returncode != 0:
                j.flush()
                sys.exit(journal.read_text(encoding="utf-8")[-6000:] + "\natelier-fuzz : la compilation échoue")


def graines(cible, dossier):
    """De vrais fichiers, d'où le fuzz part."""
    vecteurs = MAC / "contrats" / "vecteurs"
    octets = []
    if cible in ("importer", "console", "apercu"):
        entiers = [f.read_bytes() for f in sorted((vecteurs / "import").glob("*.sds"))]
        # La console et l'aperçu recouvrent un projet : sans son en-tête.
        octets = entiers if cible == "importer" else [o[8:] + b"\0\1\2\3\4\5\6\7\10\11\12\13" * 4 for o in entiers]
    elif cible in ("prise", "trames"):
        trames = [bytes.fromhex(t["hexa"]) for t in json.loads((vecteurs / "trames.json").read_text(encoding="utf-8"))["trames"]]
        octets = trames + [b"".join(trames)]
        projet = bytes([2, 0, 0, 0, 10, 0]) + b"".join(trames) + bytes([2, 0, 0, 0, 11, 0])
        octets.append(projet)
        if cible == "prise":
            octets = [b"\1" + o for o in octets]
    elif cible in ("moteur", "rendre"):
        # Des suites de messages déjà longues : libFuzzer ne les allongerait que peu à peu.
        hasard = random.Random(44)
        octets = [hasard.randbytes(n) for n in (200, 800, 1500, 2500, 3500, 4000)]
    elif cible == "son":
        octets = [f.read_bytes() for f in sorted((MAC / "sons").glob("*/*.json"))[::20]]
    for i, o in enumerate(octets):
        (dossier / f"graine-{i}").write_bytes(o)


def lancer(cible, secondes, plus=()):
    longueur, patience = CIBLES[cible]
    dossier = CORPUS / cible
    corpus = dossier / "corpus"
    if not corpus.exists():
        corpus.mkdir(parents=True)
        graines(cible, corpus)
    programme = BUILD / ("atelier-fuzz-apercu" if cible == "apercu" else "atelier-fuzz")
    environ = dict(os.environ, ATELIER_CIBLE=cible, ASAN_OPTIONS="detect_stack_use_after_return=1", UBSAN_OPTIONS="print_stacktrace=1")
    commande = [programme, f"-max_total_time={secondes}", f"-max_len={longueur}", f"-timeout={patience}", "-rss_limit_mb=4096",
                "-print_final_stats=1", "-use_value_profile=1", "-len_control=0", f"-artifact_prefix={dossier}/trouve-", *plus, corpus]
    trouves = ICI / "trouves" / cible
    if trouves.exists():
        commande.append(trouves)
    journal = dossier / "journal.txt"
    with open(journal, "w", encoding="utf-8", errors="replace") as j:
        code = subprocess.run(commande, stdout=j, stderr=subprocess.STDOUT, env=environ, check=False).returncode
    dit = journal.read_text(encoding="utf-8", errors="replace")
    fois = re.search(r"stat::number_of_executed_units:\s*(\d+)", dit)
    couvert = re.findall(r"cov: (\d+)", dit)
    duree = re.search(r"Done \d+ runs in (\d+) second", dit)
    print(f"{cible:9s} {'rien' if code == 0 else 'TOMBÉ'} : {fois.group(1) if fois else '?'} exécutions en "
          f"{duree.group(1) if duree else '?'} s, {couvert[-1] if couvert else '?'} branches vues", flush=True)
    if code != 0:
        print("\n".join(l for l in dit.splitlines() if re.search(r"ERROR|runtime error|FAUTE|SUMMARY|#\d+ 0x.*(atelier|source)|trouve-|Assertion", l))[:3000])
    return code == 0


def main():
    lu = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    lu.add_argument("cibles", nargs="*", metavar="cible", help=", ".join(CIBLES))
    lu.add_argument("--secondes", type=int, default=60)
    lu.add_argument("--fils", type=int, default=3, help="compilations à la fois")
    lu.add_argument("--reduire", type=pathlib.Path)
    a = lu.parse_args()
    for c in a.cibles:
        if c not in CIBLES:
            lu.error(f"cible inconnue : {c}")
    compiler(a.fils)
    if a.reduire is not None:
        if len(a.cibles) != 1:
            lu.error("--reduire : une seule cible")
        petit = a.reduire.with_name(a.reduire.name + "-reduit")
        environ = dict(os.environ, ATELIER_CIBLE=a.cibles[0])
        programme = BUILD / ("atelier-fuzz-apercu" if a.cibles[0] == "apercu" else "atelier-fuzz")
        subprocess.run([programme, "-minimize_crash=1", f"-max_total_time={a.secondes}", f"-exact_artifact_path={petit}", a.reduire], env=environ, check=False,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(petit if petit.exists() else "rien de plus petit")
        return 0
    bons = [lancer(c, a.secondes) for c in (a.cibles or CIBLES)]
    return 0 if all(bons) else 1


if __name__ == "__main__":
    sys.exit(main())
