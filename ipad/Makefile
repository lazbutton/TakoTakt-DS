# TakoTakt DS : l'app du premier iPad mini (iOS 9, armv7).
#
#   make -C ipad             build/ipad/TakoTaktDS.app et TakoTaktDS.ipa, pour l'iPad (armv7, iOS 9)
#   make -C ipad simulateur  build/ipad/simulateur/TakoTaktDS.app, pour le simulateur d'iOS (arm64)
#   make -C ipad clean
#
# Sans Xcode ni son projet : Xcode ne compile plus pour armv7 ni pour iOS 9,
# mais son compilateur et son éditeur de liens le savent encore. Il ne manque
# que les bibliothèques d'iOS 9 à lier : le SDK d'aujourd'hui n'a plus que de
# l'arm64. L'app se lie donc à des souches faites ici (souches.py), d'après
# la liste de ce qu'elle prend à iOS 9 (souches.txt) ; les en-têtes sont ceux
# du SDK d'aujourd'hui, et le compilateur refuse ce qu'iOS 9 n'avait pas
# (-Werror=unguarded-availability).
#
# Deux jeux, comme l'app iPhone : TakoTakt DS, et TakoTakt Lab dans une
# bibliothèque à part (le même cœur compilé avec LABO, symboles cachés, le
# tout fondu en un seul objet dont rien ne dépasse que lab_…).
#
# Le même code se compile pour le simulateur d'iOS (arm64, le SDK entier),
# pour voir l'app sur le Mac : ses écrans, ses touches. Signer et installer :
# outils/ipad.sh.

RACINE := ..
COEUR := $(RACINE)/source/coeur
DS := $(RACINE)/source/ds
IOS := $(RACINE)/ios/TakoTaktDS
IOS_LAB := $(RACINE)/ios/TakoTaktLab
LAB := $(RACINE)/labo/source
PIEUVRE := $(RACINE)/pieuvre/source
SORTIE := $(RACINE)/build/ipad

# TakoTakt DS : tout le cœur (un fichier posé dans source/coeur/ y entre tout
# seul), l'interface (pieuvre/source/ : de même, moins ses écrans, que
# remplace ecrans_ipad.c), la carte de la DS, la console de l'app iPhone
# (console.c, son.c, reseau_iphone.c, maj.c, coque.c, jeux.c), l'envoi à
# l'Atelier (vers_atelier.c), l'autre ROM (autre_jeu.c : faux ici), la coque de
# l'iPad.
SRC_DS := $(wildcard $(COEUR)/*.c) $(filter-out $(PIEUVRE)/trait/ecrans.c,$(wildcard $(PIEUVRE)/*/*.c)) $(DS)/samples.c $(DS)/rendu_projet.c $(DS)/images.c $(DS)/stockage.c \
          $(DS)/vers_atelier.c $(DS)/autre_jeu.c \
          $(IOS)/console.c $(IOS)/son.c $(IOS)/reseau_iphone.c $(IOS)/maj.c $(IOS)/coque.c $(IOS)/jeux.c \
          $(wildcard source/*.c) $(wildcard source/*.m)
# TakoTakt Lab, comme sa bibliothèque dans l'app iPhone : son code (un fichier
# posé sous labo/source/ y entre tout seul, sauf ds/ et main.c), le cœur et
# les images compilés pour lui, sa console (celle de l'app iPhone), son micro,
# et le dessin de la DS au lieu de la liste de dessin (lab/dessin_lab.c).
SRC_LAB := $(wildcard $(LAB)/modele/*.c) $(wildcard $(LAB)/moteur/*.c) $(wildcard $(LAB)/ui/*.c) \
           $(wildcard $(LAB)/ui/pages/*.c) $(wildcard $(LAB)/ui/vues/*.c) $(wildcard $(COEUR)/*.c) $(DS)/images.c \
           $(DS)/autre_jeu.c $(IOS_LAB)/console_lab.c $(IOS_LAB)/son_lab.c $(IOS_LAB)/micro.c $(IOS_LAB)/coque_lab.c \
           source/lab/dessin_lab.c

CADRES := UIKit Foundation CoreFoundation CoreGraphics QuartzCore AudioToolbox AVFoundation
# L'identifiant de l'app iPhone : un seul profil signe les deux (elles ne vont pas sur le même appareil).
# Dans le simulateur, un autre : l'app iPhone peut y être, et celle-ci la remplacerait.
IDENTIFIANT ?= com.takotakt.ds
IDENTIFIANT_SIMULATEUR ?= com.takotakt.ds.ipad
VERSION := $(shell git rev-list --count HEAD 2>/dev/null || echo 0)

CIBLE ?= ipad
ifeq ($(CIBLE),simulateur)
ARCHI := -target arm64-apple-ios15.0-simulator
ARCHI_LD := -arch arm64 -platform_version ios-simulator 15.0 15.0
SDK := $(shell xcrun --sdk iphonesimulator --show-sdk-path)
SDK_LIENS := $(SDK)
DOSSIER := $(SORTIE)/simulateur
# Le SDK d'aujourd'hui trouve vieux ce qu'iOS 9 demande.
ALERTES := -Wno-deprecated-declarations
else
# En mode ARM, pas en Thumb (le choix du compilateur pour armv7) : l'éditeur de liens d'aujourd'hui ne
# marque plus l'entrée du programme comme du Thumb, et iOS 9 l'exécuterait en ARM (« Illegal
# instruction » dès le lancement). Sans Thumb, rien à marquer ; c'est aussi le mode du calcul du son sur
# la DS (rendu.itcm.arm.c y retrouve son SMULWB).
ARCHI := -target armv7-apple-ios9.0 -marm
ARCHI_LD := -arch armv7
SDK := $(shell xcrun --sdk iphoneos --show-sdk-path)
SDK_LIENS := $(SORTIE)/souches
DOSSIER := $(SORTIE)
ALERTES := -Wno-deprecated-declarations -Wunguarded-availability -Werror=unguarded-availability
endif

CC := $(shell xcrun -f clang)
OBJ := $(DOSSIER)/obj
APP := $(DOSSIER)/TakoTaktDS.app
# Comme l'app iPhone : les samples, et 32 voix au plus (Réglages › Lecture : le processeur).
OPTIONS := $(ARCHI) -isysroot $(SDK) -O2 -Wall -Wextra -Wno-unused-parameter $(ALERTES) \
           -DSAMPLES=1 -DNB_VOIX_MAX=32 -I$(RACINE)/essais/hote -MMD -MP
OPTIONS_LAB := $(OPTIONS) -DLABO=1 -fvisibility=hidden -fno-common -I$(LAB) -I$(RACINE)/source -I$(COEUR)

# L'objet d'un source : <son chemin, les / devenus des _>.o (deux fichiers portent le même nom dans deux
# dossiers, et le cœur se compile deux fois).
objet = $(1)/$(subst /,_,$(subst ../,,$(2))).o
OBJETS_DS := $(foreach s,$(SRC_DS),$(call objet,$(OBJ),$(s)))
OBJETS_LAB := $(foreach s,$(SRC_LAB),$(call objet,$(OBJ)/lab,$(s)))

.PHONY: tout objets app ipa simulateur clean
tout: ipa

# Compiler sans lier.
objets: $(OBJETS_DS) $(OBJETS_LAB)

simulateur:
	$(MAKE) CIBLE=simulateur IDENTIFIANT=$(IDENTIFIANT_SIMULATEUR) app

$(OBJ) $(OBJ)/lab:
	mkdir -p $@

# $(1) : le source ; $(2) : le dossier de son objet ; $(3) : ses options.
define REGLE
$(call objet,$(2),$(1)): $(1) Makefile | $(2)
	$$(CC) $(3) $(if $(filter %.m,$(1)),-fobjc-arc,-std=gnu11) -c -o $$@ $(1)
endef
$(foreach s,$(SRC_DS),$(eval $(call REGLE,$(s),$(OBJ),$$(OPTIONS))))
$(foreach s,$(SRC_LAB),$(eval $(call REGLE,$(s),$(OBJ)/lab,$$(OPTIONS_LAB))))

# Le Lab, fondu en un seul objet : ses symboles cachés n'en sortent plus. Sans cela, l'éditeur de liens
# confondrait en silence le cœur du Lab et celui de TakoTakt DS.
$(OBJ)/lab.o: $(OBJETS_LAB)
	xcrun ld -r $(ARCHI_LD) -o $@ $(OBJETS_LAB)
	@if xcrun nm -g $@ | grep -v ' U ' | grep -v ' _lab_' | grep . ; then echo "Le Lab montre d'autres symboles que lab_…"; rm -f $@; exit 1; fi

# Les souches : une par bibliothèque de souches.txt, pour l'iPad seulement.
$(SORTIE)/souches/fait: souches.txt souches.py
	rm -rf $(SORTIE)/souches
	python3 souches.py souches.txt $(SORTIE)/souches
	touch $@

ifeq ($(CIBLE),simulateur)
LIENS := -Wl,-dead_strip
PLATEFORME := iPhoneSimulator
else
# iOS 9.3 est le SDK que l'app dit avoir connu.
LIENS := -Wl,-dead_strip -Wl,-platform_version,ios,9.0,9.3
PLATEFORME := iPhoneOS
$(APP)/TakoTaktDS: $(SORTIE)/souches/fait
endif

$(APP)/TakoTaktDS: $(OBJETS_DS) $(OBJ)/lab.o
	mkdir -p $(APP)
	$(CC) $(ARCHI) -isysroot $(SDK_LIENS) -fobjc-arc $(LIENS) -o $@ $(OBJETS_DS) $(OBJ)/lab.o $(addprefix -framework ,$(CADRES))
ifneq ($(CIBLE),simulateur)
	@if xcrun nm -m $@ | grep -q '\[Thumb\]'; then echo "Du code Thumb dans l'app : iOS 9 ne saurait pas l'appeler (voir -marm)."; rm -f $@; exit 1; fi
endif

# L'app : le programme, ses icônes, et ce qu'elle dit d'elle à iOS.
app: $(APP)/TakoTaktDS Info.plist Icone-76.png Icone-76@2x.png
	cp Icone-76.png Icone-76@2x.png $(APP)/
	cp Info.plist $(APP)/Info.plist
	plutil -replace CFBundleIdentifier -string $(IDENTIFIANT) $(APP)/Info.plist
	plutil -replace CFBundleVersion -string $(VERSION) $(APP)/Info.plist
	plutil -replace CFBundleSupportedPlatforms -json '["$(PLATEFORME)"]' $(APP)/Info.plist
ifeq ($(CIBLE),simulateur)
	plutil -replace MinimumOSVersion -string 15.0 $(APP)/Info.plist
	plutil -remove UIRequiredDeviceCapabilities $(APP)/Info.plist
endif
	printf 'APPL????' > $(APP)/PkgInfo
	codesign -f -s - $(APP)

# Sans signature d'équipe : pour un iPad débridé, ou un outil qui signe lui-même (outils/ipad.sh le fait
# avec un profil).
ipa: app
	rm -rf $(SORTIE)/Payload $(SORTIE)/TakoTaktDS.ipa
	mkdir -p $(SORTIE)/Payload
	cp -R $(APP) $(SORTIE)/Payload/
	cd $(SORTIE) && zip -qry TakoTaktDS.ipa Payload
	rm -rf $(SORTIE)/Payload

clean:
	rm -rf $(SORTIE)

-include $(OBJETS_DS:.o=.d) $(OBJETS_LAB:.o=.d)
