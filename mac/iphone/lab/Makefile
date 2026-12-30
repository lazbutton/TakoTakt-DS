# TakoTakt Lab en bibliothèque, pour l'app TakoTakt de l'iPhone (S711) : make -C mac lab-ios.
#
#   ../../build/lab-ios/<iphoneos ou iphonesimulator>/libtakotakt-lab.a
#
# Le même code que le second jeu de TakoTakt DS (ios/TakoTaktLab) : labo/source sans sa DS, le cœur compilé pour lui, sa
# console. L'app porte déjà le cœur une fois, dans le moteur : ici, tout est caché et fondu en un seul objet, d'où rien ne
# dépasse que lab_… (ios/TakoTaktDS/Pont.h) ; la fin de la règle le vérifie. Un fichier ajouté sous labo/source/ (modele,
# moteur, ui) ou source/coeur/ y entre tout seul.
RACINE := ../../..
PLATEFORME ?= iphoneos
SORTIE := ../../build/lab-ios/$(PLATEFORME)
LAB := $(RACINE)/labo/source
COEUR := $(RACINE)/source/coeur
DS := $(RACINE)/source/ds
IOS := $(RACINE)/ios
SDK := $(shell xcrun --sdk $(PLATEFORME) --show-sdk-path)
CIBLE := arm64-apple-ios17.0$(if $(filter iphonesimulator,$(PLATEFORME)),-simulator)

SRC := $(foreach d,modele moteur ui ui/pages ui/vues,$(wildcard $(LAB)/$(d)/*.c)) $(wildcard $(COEUR)/*.c) \
       $(DS)/images.c $(DS)/autre_jeu.c \
       $(addprefix $(IOS)/TakoTaktLab/,console_lab.c son_lab.c liste_lab.c micro.c coque_lab.c)
OPTIONS := -target $(CIBLE) -isysroot $(SDK) -O2 -std=gnu11 -Wall -Wextra -Wno-unused-parameter \
           -DLABO=1 -DSAMPLES=1 -DNB_VOIX_MAX=32 -fvisibility=hidden -fno-common \
           -I$(LAB) -I$(RACINE)/source -I$(COEUR) -I$(RACINE)/essais/hote
OBJETS := $(foreach s,$(SRC),$(SORTIE)/objets/$(subst /,_,$(subst ../,,$(s))).o)

$(SORTIE)/libtakotakt-lab.a: $(OBJETS)
	@xcrun ld -r -arch arm64 -o $(SORTIE)/lab.o $(OBJETS)
	@if nm -g $(SORTIE)/lab.o | grep -v ' U ' | grep ' _' | grep -v ' _lab_' | head -5 | grep . ; then \
		echo "libtakotakt-lab.a montre d'autres symboles que lab_…"; exit 1; fi
	@xcrun libtool -static -o $@ $(SORTIE)/lab.o
	@echo "$@"

define regle
$(SORTIE)/objets/$(subst /,_,$(subst ../,,$(1))).o: $(1)
	@mkdir -p $$(@D)
	@xcrun clang $$(OPTIONS) -MMD -c -o $$@ $$<
endef
$(foreach s,$(SRC),$(eval $(call regle,$(s))))
-include $(OBJETS:.o=.d)
