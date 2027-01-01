#!/bin/sh
# Les deux outils du Mac, sans la carte : .compile/parler (par le MIDI) et .compile/direct (droit par la prise USB).
set -e
cd "$(dirname "$0")"
mkdir -p .compile
[ .compile/parler -nt outils/parler.swift ] || swiftc -O outils/parler.swift -o .compile/parler
[ .compile/direct -nt outils/direct.c ] || clang -O1 outils/direct.c -framework IOKit -framework CoreFoundation -o .compile/direct
