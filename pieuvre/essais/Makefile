# Essais de la nouvelle interface, sur le Mac, sans la DS : make -C pieuvre/essais
#
#   trait      le crayon : les planches de la maquette (reference/), l'iris, un écran entier, les textes, des gestes au hasard
#   poulpe     la pieuvre : ses humeurs, ses poses, la petite
#   moments    les moments cuits, la bouteille, le yo-yo
#   interface  l'interface entière sur une fausse DS : l'essai d'aujourd'hui (../../essais/interface.c), compilé en place avec la
#              nouvelle ; interface_32 : le même, comme une machine forte. Leurs écrans : captures/interface/captures/
#   comparer   l'outil : ./comparer <rom.png> <maquette.png> <planche.png> [x y l h]
#
# Les planches côte à côte (maquette | ROM | différence) sont dans captures/. Ce que veulent dire les chiffres : LISEZMOI.md.

CC := clang
CFLAGS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-misleading-indentation -Wno-missing-field-initializers -fsanitize=address,undefined -fno-sanitize-recover=undefined
TRAIT := $(wildcard ../source/trait/*.c)
DESSINS := $(wildcard ../source/dessins/*.c)
ENTETES := $(wildcard ../source/trait/*.h ../source/dessins/*.h *.h)

tout: fabrique trait poulpe moments comparer interface interface_32
	mkdir -p captures/interface
	./trait
	./poulpe
	./moments
	cd captures/interface && ../../interface && ../../interface_32

# Ce que les outils fabriquent est bien ce qui est dans le dépôt
fabrique:
	node ../outils/tables.mjs --verifier
	node ../outils/lettres.mjs --verifier
	node references.mjs --verifier
	node references-poulpe.mjs --verifier
	node ../outils/cuire.mjs --verifier
	node references-moments.mjs --verifier

COMMUN := comparer.c $(filter-out ../source/trait/ecrans.c,$(TRAIT)) $(DESSINS) $(ENTETES)
trait: trait.c ecran_type.c $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm
poulpe: poulpe.c $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm
moments: moments.c films_repos.c $(wildcard ../source/moments/*.[ch]) $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm

comparer: comparer.c ../source/trait/couleurs.c $(ENTETES)
	$(CC) $(CFLAGS) -DCOMPARER_SEUL -o $@ $(filter %.c,$^) -lz

clean:
	rm -rf trait poulpe moments comparer interface interface_32 captures *.dSYM

.PHONY: tout fabrique clean

# L'interface entière. Tout se compile en place, sauf l'interface (../source/ui) : le cœur, les samples, l'essai, la fausse DS.
JEU := ../../source
ESSAIS := ../../essais
COEUR := $(wildcard $(JEU)/coeur/*.c)
AUTOUR := $(JEU)/ds/samples.c $(JEU)/ds/rendu_projet.c $(JEU)/ds/vers_atelier.c $(JEU)/ds/images.c
UI := ../source/ui/ui.c ../source/ui/dessin.c
OPTIONS_JEU := -std=gnu11 -O1 -g -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations -fsanitize=address,undefined \
	-fno-sanitize-recover=undefined -DESSAI_HOTE -DSAMPLES -I$(ESSAIS)/hote
DE_L_ESSAI := $(ESSAIS)/interface.c $(ESSAIS)/faux_ds.c $(ESSAIS)/png.c
DEPEND_JEU := $(COEUR) $(AUTOUR) $(UI) $(DE_L_ESSAI) $(wildcard $(ESSAIS)/interface_*.h $(JEU)/*/*.h ../source/ui/*.h $(ESSAIS)/hote/*.h)
interface: $(DEPEND_JEU)
	$(CC) $(OPTIONS_JEU) -o $@ $(DE_L_ESSAI) $(COEUR) $(AUTOUR) $(UI) -lm
interface_32: $(DEPEND_JEU)
	$(CC) $(OPTIONS_JEU) -DNB_VOIX_MAX=32 -o $@ $(DE_L_ESSAI) $(COEUR) $(AUTOUR) $(UI) -lm
