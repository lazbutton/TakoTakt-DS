# Essais du Lab sur le Mac, sans la DS : make -C labo/essais
#
# Chaque <nom>.c de ce dossier qui a un main est un programme d'essai ; make
# les compile et les passe tous, et s'arrête au premier qui échoue. Rien n'est
# à changer ici pour en ajouter un.
#
#   modele      la table des réglages, le son en cours, les gestes, la recette, le moteur
#   interface   toute l'interface sur la fausse DS (captures/ : les deux écrans, au nom de la planche)
#   liste       le même, avec la liste de dessin de l'app iPhone à la place de dessin.c
#   rendu       le rendu en sample, relu par le synthé contre ce que le Lab a calculé (./rendu voir : ses chiffres)
#   …           ceux des autres fiches (effets, mouvement, prise, vues…)
#
#   make interface && ./interface     un seul
#   make clean
#
# Un programme est lié :
#  - à ce qui s'inscrit tout seul : les pages et les vues (../source/ui/pages,
#    ../source/ui/vues) et les essais de pages (pages/) ;
#  - à l'archive du socle (build/libsocle.a), d'où l'éditeur de liens ne prend
#    que ce qui sert : le modèle, le moteur, le reste de l'interface, le cœur de
#    TakoTakt DS (-DLABO -DSAMPLES -DNB_VOIX_MAX=32), dessin.c et images.c, la
#    fausse DS de TakoTakt DS (../../essais/faux_ds.c, png.c), et tout <nom>.c
#    d'ici qui n'a pas de main : le banc (banc.c) et les faux de
#    ../source/ds/ (faux_<nom>.c). ../source/ds/ n'est compilé que pour la DS.
#
# COEUR=… compile contre un autre cœur (celui d'une branche pas encore
# fusionnée, par exemple).

RACINE := ../..
COEUR ?= $(RACINE)/source/coeur
DS := $(RACINE)/source/ds
FAUX := $(RACINE)/essais
LAB := ../source
IOS := $(RACINE)/ios/TakoTaktDS
LISTE_LAB := $(RACINE)/ios/TakoTaktLab/liste_lab.c

OPTIONS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations \
           -fsanitize=address,undefined -fno-sanitize-recover=undefined \
           -DESSAI_HOTE -DLABO -DSAMPLES -DNB_VOIX_MAX=32
# "labo.h", "modele/son.h"… ; "coeur/synthe.h", "ds/dessin.h" (et les noms nus
# du cœur) ; <nds.h> et "faux_ds.h" de la fausse DS ; "banc.h".
INCLUDES := -I. -I$(LAB) -I$(dir $(COEUR)) -I$(COEUR) -I$(RACINE)/source -I$(FAUX)/hote -I$(FAUX)

AVEC_MAIN := $(shell grep -l '^int main' *.c 2>/dev/null)
PROGS := $(basename $(AVEC_MAIN))
SANS_MAIN := $(filter-out $(AVEC_MAIN),$(wildcard *.c))

SRC_SOCLE := $(wildcard $(LAB)/modele/*.c) $(wildcard $(LAB)/moteur/*.c) $(wildcard $(LAB)/ui/*.c) \
             $(wildcard $(COEUR)/*.c) $(DS)/dessin.c $(DS)/images.c $(FAUX)/faux_ds.c $(FAUX)/png.c $(SANS_MAIN)
SRC_INSCRITS := $(wildcard $(LAB)/ui/pages/*.c) $(wildcard $(LAB)/ui/vues/*.c) $(wildcard pages/*.c)
ENTETES := $(wildcard *.h) $(wildcard $(LAB)/*.h) $(wildcard $(LAB)/*/*.h) $(wildcard $(LAB)/*/*/*.h) $(wildcard $(COEUR)/*.h) \
           $(wildcard $(DS)/*.h) $(wildcard $(FAUX)/*.h) $(wildcard $(FAUX)/hote/*.h)

# L'objet d'un source : build/<son chemin, les / devenus des _>.o
objet = build/$(subst /,_,$(subst ../,,$(1))).o
OBJ_SOCLE := $(foreach s,$(SRC_SOCLE),$(call objet,$(s)))
OBJ_INSCRITS := $(foreach s,$(SRC_INSCRITS),$(call objet,$(s)))

# La liste des sources : un fichier retiré (ou ajouté) refait l'archive et les
# programmes, qui sinon garderaient ce qu'il définissait.
LISTE := $(SRC_SOCLE) $(SRC_INSCRITS)
$(shell mkdir -p build; echo "$(LISTE)" | cmp -s - build/sources.txt || echo "$(LISTE)" > build/sources.txt)

tout: $(PROGS) liste
	@mkdir -p captures
	@for p in $(PROGS) liste; do echo "== $$p"; ./$$p || exit 1; done

define REGLE_OBJET
$(call objet,$(1)): $(1) $(ENTETES)
	@mkdir -p build
	@echo "  CC      $(1)"
	@cc $(OPTIONS) $(INCLUDES) -c -o $$@ $(1)
endef
$(foreach s,$(SRC_SOCLE) $(SRC_INSCRITS) $(AVEC_MAIN),$(eval $(call REGLE_OBJET,$(s))))

build/libsocle.a: $(OBJ_SOCLE) build/sources.txt
	@echo "  AR      $@"
	@rm -f $@
	@ar rcs $@ $(OBJ_SOCLE) 2>/dev/null

define REGLE_PROG
$(1): $(call objet,$(1).c) $(OBJ_INSCRITS) build/libsocle.a build/sources.txt
	@echo "  LD      $(1)"
	@cc $(OPTIONS) -o $(1) $(call objet,$(1).c) $(OBJ_INSCRITS) build/libsocle.a -lm
endef
$(foreach p,$(PROGS),$(eval $(call REGLE_PROG,$(p))))

# L'essai d'interface avec la liste de dessin de l'app iPhone (ios/TakoTaktLab/liste_lab.c) à la place de dessin.c : à chaque image, la
# liste rejouée en pixels redonne l'écran ; son bilan, « 0 écarts », suit celui de l'essai.
$(call objet,$(LISTE_LAB)): $(LISTE_LAB) $(IOS)/liste.c $(IOS)/Pont.h $(DS)/dessin.c $(ENTETES)
	@mkdir -p build
	@echo "  CC      $(LISTE_LAB)"
	@cc $(OPTIONS) $(INCLUDES) -c -o $@ $(LISTE_LAB)
liste: $(call objet,interface.c) $(call objet,$(LISTE_LAB)) $(OBJ_INSCRITS) build/libsocle.a build/sources.txt
	@echo "  LD      liste"
	@cc $(OPTIONS) -o $@ $(call objet,interface.c) $(call objet,$(LISTE_LAB)) $(OBJ_INSCRITS) build/libsocle.a -lm

clean:
	rm -rf build captures liste $(PROGS) *.dSYM

.PHONY: tout clean
