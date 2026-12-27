# Essais de la nouvelle interface, sur le Mac, sans la DS : make -C pieuvre/essais
#
#   trait      le crayon : les planches de la maquette (reference/), l'iris, un écran entier, les textes, des gestes au hasard
#   poulpe     la pieuvre : ses humeurs, ses poses, la petite
#   comparer   l'outil : ./comparer <rom.png> <maquette.png> <planche.png> [x y l h]
#
# Les planches côte à côte (maquette | ROM | différence) sont dans captures/. Ce que veulent dire les chiffres : LISEZMOI.md.

CC := clang
CFLAGS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-misleading-indentation -Wno-missing-field-initializers -fsanitize=address,undefined -fno-sanitize-recover=undefined
TRAIT := $(wildcard ../source/trait/*.c)
DESSINS := $(wildcard ../source/dessins/*.c)
ENTETES := $(wildcard ../source/trait/*.h ../source/dessins/*.h *.h)

tout: fabrique trait poulpe comparer
	mkdir -p captures
	./trait
	./poulpe

# Ce que les outils fabriquent est bien ce qui est dans le dépôt
fabrique:
	node ../outils/tables.mjs --verifier
	node ../outils/lettres.mjs --verifier
	node references.mjs --verifier
	node references-poulpe.mjs --verifier

COMMUN := comparer.c $(filter-out ../source/trait/ecrans.c,$(TRAIT)) $(DESSINS) $(ENTETES)
trait: trait.c ecran_type.c $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm
poulpe: poulpe.c $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm

comparer: comparer.c ../source/trait/couleurs.c $(ENTETES)
	$(CC) $(CFLAGS) -DCOMPARER_SEUL -o $@ $(filter %.c,$^) -lz

clean:
	rm -rf trait poulpe comparer captures *.dSYM

.PHONY: tout fabrique clean
