#!/bin/sh
# Le synthé de la DS en WebAssembly : ../source/fixe/synthe.wasm
cd "$(dirname "$0")"; C=../../../source/coeur; LLVM=/opt/homebrew/opt/llvm/bin; LD=$(ls -d "$HOME"/.rustup/toolchains/*/lib/rustlib/*/bin/gcc-ld/wasm-ld | head -1)
O=$(mktemp -d); for f in web.c "$C/synthe.c" "$C/rendu.itcm.arm.c" "$C/batterie.arm.c" "$C/accords.c"; do "$LLVM/clang" --target=wasm32 -O3 -std=gnu11 -DNB_VOIX_MAX=32 -Wall -Wextra -Ientetes -I"$C" -c "$f" -o "$O/$(basename "$f").o" || exit 1; done
"$LD" --no-entry --export-memory --allow-undefined --strip-all --gc-sections -z stack-size=65536 -o ../source/fixe/synthe.wasm "$O"/*.o && ls -la ../source/fixe/synthe.wasm | awk '{print $5, "octets"}'; rm -r "$O"
