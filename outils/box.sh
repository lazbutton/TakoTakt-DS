#!/bin/zsh
# La box TakoTakt : l'appli Android (box/) d'un vieux téléphone devenu le
# point d'accès de la DS et de l'iPhone, son écran de scène et sa boîte
# noire. Sans Gradle : le SDK Android (aapt2, d8, apksigner), son NDK (le
# miroir en C, box/jni sur source/coeur) et un JDK 17.
#
#   outils/box.sh              les essais sur le Mac, puis build/box/box.apk
#   outils/box.sh --installer  et la met sur le téléphone branché (adb) :
#                              écran d'accueil, permissions, écran allumé
#                              sur secteur, Bluetooth coupé
#   outils/box.sh --jams [dossier]   ramène les jams de la boîte noire
#                              (~/Music/TakoTakt par défaut), sans rien fabriquer
#   outils/box.sh --chef [secondes]  sans DS : un chef d'essai sur le téléphone
#                              (box/essais/chef_essai.c, 40 s), que l'appli suit
#   outils/box.sh --miroir non|oui   la box ne suit plus le chef (ni scène ni
#                              boîte noire), ou de nouveau ; gardé
set -euo pipefail
cd "${0:A:h}/.."

if [[ ${1:-} == --miroir ]]; then
    ADB=${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb
    [[ ${2:-} == (oui|non) ]] || { print -u2 "outils/box.sh --miroir oui|non"; exit 1; }
    $ADB shell am start -n xyz.lazbutton.takotakt.box/.Box --es miroir $2 >/dev/null 2>&1
    print "→ miroir de la box : $2"
    exit 0
fi

if [[ ${1:-} == --jams ]]; then
    ADB=${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb
    DOSSIER=${2:-$HOME/Music/TakoTakt}
    mkdir -p $DOSSIER
    $ADB get-state >/dev/null
    for f in $($ADB shell 'ls /sdcard/Music/TakoTakt/ /sdcard/Android/data/xyz.lazbutton.takotakt.box/files/Music/ 2>/dev/null' | tr -d '\r' | grep '\.mid$'); do
        for d in /sdcard/Music/TakoTakt /sdcard/Android/data/xyz.lazbutton.takotakt.box/files/Music; do
            [[ -f $DOSSIER/$f ]] || $ADB pull $d/$f $DOSSIER/ >/dev/null 2>&1 || true
        done
    done
    print "→ $(ls $DOSSIER/*.mid 2>/dev/null | wc -l | tr -d ' ') jams dans $DOSSIER"
    exit 0
fi

SDK=${ANDROID_HOME:-$HOME/Library/Android/sdk}
OUTILS=$(print -l $SDK/build-tools/*(/N) | sort -V | tail -1)
PLATEFORME=$(print -l $SDK/platforms/android-*/android.jar(N) | sort -V | tail -1)
ADB=$SDK/platform-tools/adb
NDK=$(print -l $SDK/ndk/*(/N) | sort -V | tail -1)
CLANG=$NDK/toolchains/llvm/prebuilt/darwin-x86_64/bin
[[ -n $OUTILS && -n $PLATEFORME ]] || { print -u2 "SDK Android introuvable ($SDK)"; exit 1; }
[[ -n $NDK && -d $CLANG ]] || { print -u2 "NDK introuvable ($SDK/ndk)"; exit 1; }

JDK=""
for j in "${JAVA_HOME:-}" /opt/homebrew/opt/openjdk@17 /opt/homebrew/opt/openjdk /usr/local/opt/openjdk@17; do
    if [[ -n $j && -x $j/bin/javac ]]; then JDK=$j; break; fi
done
[[ -n $JDK ]] || { print -u2 "JDK introuvable (JAVA_HOME)"; exit 1; }
export JAVA_HOME=$JDK PATH=$JDK/bin:$PATH

PAQUET=xyz.lazbutton.takotakt.box
SOURCES=box/src/xyz/lazbutton/takotakt/box
B=build/box
rm -rf $B
mkdir -p $B/essais $B/classes $B/dex $B/assets

# 1. Les essais, sur le Mac : les appareils, la scène et la boîte noire
# (Java sans Android), le miroir sourd contre un chef d'ensemble.c (C)
javac -encoding UTF-8 -Xlint:all -Werror -d $B/essais $SOURCES/{Appareils,Jam,Scene,BoiteNoire}.java \
    box/essais/{EssaiAppareils,EssaiJam}.java
java -cp $B/essais xyz.lazbutton.takotakt.box.EssaiAppareils
java -cp $B/essais xyz.lazbutton.takotakt.box.EssaiJam
COEUR=(source/coeur/{ensemble,projet,accords,synthe}.c box/jni/spectateur.c)
cc -std=gnu11 -O1 -g -Wall -Wextra -Werror -Wno-unused-parameter -Wno-deprecated-declarations \
    -fsanitize=address,undefined -fno-sanitize-recover=undefined -DESSAI_HOTE \
    -o $B/essais/essai_spectateur box/essais/essai_spectateur.c $COEUR -lm
$B/essais/essai_spectateur

# 2. Le miroir en C, pour les deux processeurs des téléphones (32 et 64 bits)
for abi cible in armeabi-v7a armv7a-linux-androideabi arm64-v8a aarch64-linux-android; do
    mkdir -p $B/lib/$abi
    $CLANG/${cible}28-clang -std=gnu11 -O2 -fPIC -shared -Wall -Wextra -Werror -Wno-unused-parameter \
        -Wl,--no-undefined -o $B/lib/$abi/libcoeur.so box/jni/jni.c $COEUR -lm
done

# 3. Les ressources : le logo, les polices de TakoTakt (Inter, OFL)
cp outils/polices/Inter-{Bold,SemiBold,Medium}.ttf outils/polices/Inter-LICENSE-OFL.txt $B/assets/
$OUTILS/aapt2 compile --dir box/res -o $B/res.zip
$OUTILS/aapt2 link -I $PLATEFORME --manifest box/AndroidManifest.xml -A $B/assets \
    -o $B/sans-code.apk $B/res.zip

# 4. Le code
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath $PLATEFORME:$OUTILS/core-lambda-stubs.jar \
    -Xlint:all -Xlint:-options -Werror -d $B/classes $SOURCES/*.java
$OUTILS/d8 --release --min-api 28 --lib $PLATEFORME --output $B/dex \
    $(find $B/classes -name '*.class')
cp $B/sans-code.apk $B/non-signe.apk
(cd $B/dex && zip -q ../non-signe.apk classes.dex)
(cd $B && zip -q -r non-signe.apk lib)
$OUTILS/zipalign -f 4 $B/non-signe.apk $B/aligne.apk

# 5. Signée avec la clé de débogage du Mac (faite par keytool s'il n'y en a pas)
CLE=$HOME/.android/debug.keystore
if [[ ! -f $CLE ]]; then
    mkdir -p ${CLE:h}
    keytool -genkeypair -keystore $CLE -storepass android -keypass android \
        -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 \
        -dname "CN=Android Debug,O=Android,C=US" >/dev/null
fi
$OUTILS/apksigner sign --ks $CLE --ks-pass pass:android --key-pass pass:android \
    --ks-key-alias androiddebugkey --out $B/box.apk $B/aligne.apk
print "→ $B/box.apk"

if [[ ${1:-} == --chef ]]; then
    # Le chef d'essai, pour le processeur du téléphone, lancé là-bas ; l'appli
    # le suit à 127.0.0.1 (son extra « chef »).
    $ADB get-state >/dev/null
    ABI=$($ADB shell getprop ro.product.cpu.abi | tr -d '\r')
    case $ABI in
        arm64-v8a) CIBLE=aarch64-linux-android ;;
        *) CIBLE=armv7a-linux-androideabi ;;
    esac
    $CLANG/${CIBLE}28-clang -std=gnu11 -O2 -Wall -Wextra -Werror -Wno-unused-parameter \
        -o $B/chef_essai box/essais/chef_essai.c $COEUR -lm
    $ADB push $B/chef_essai /data/local/tmp/chef_essai >/dev/null
    $ADB shell pkill -f chef_essai >/dev/null 2>&1 || true
    $ADB shell "nohup /data/local/tmp/chef_essai ${2:-40} > /data/local/tmp/chef_essai.txt 2>&1 &"
    $ADB shell am start -n $PAQUET/.Box --es chef 127.0.0.1 >/dev/null
    print "→ chef d'essai lancé pour ${2:-40} s (adb shell cat /data/local/tmp/chef_essai.txt)"
    exit 0
fi

[[ ${1:-} == --installer ]] || exit 0

# 6. Sur le téléphone
$ADB get-state >/dev/null
$ADB install -r $B/box.apk
# Les jams de la boîte noire dans Musique/TakoTakt
$ADB shell pm grant $PAQUET android.permission.WRITE_EXTERNAL_STORAGE
# Allumer le point d'accès : WRITE_SETTINGS, et les API cachées permises
# (TetheringManager est une API du système).
$ADB shell appops set $PAQUET WRITE_SETTINGS allow
$ADB shell settings put global hidden_api_policy 1
# L'écran d'accueil, hors de l'économie d'énergie, l'écran allumé tant
# qu'il est branché, pas de verrou
$ADB shell cmd package set-home-activity $PAQUET/.Box
$ADB shell cmd deviceidle whitelist +$PAQUET >/dev/null
$ADB shell settings put global stay_on_while_plugged_in 7
$ADB shell locksettings set-disabled true >/dev/null 2>&1 || true
# La radio 2,4 GHz au Wi-Fi seul : pas de Bluetooth, pas de recherche en fond
$ADB shell cmd bluetooth_manager disable >/dev/null 2>&1 || true
$ADB shell settings put global wifi_scan_always_enabled 0
$ADB shell settings put global ble_scan_always_enabled 0
$ADB shell am start -n $PAQUET/.Box >/dev/null
print "→ installée, écran d'accueil du téléphone"
