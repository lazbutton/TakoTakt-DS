# Essais de la nouvelle interface, sur le Mac, sans la DS : make -C pieuvre/essais
#
#   trait      le crayon : les planches de la maquette (reference/), l'iris, un écran entier, les textes, des gestes au hasard
#   comparer   l'outil : ./comparer <rom.png> <maquette.png> <planche.png> [x y l h]
#
# Les planches côte à côte (maquette | ROM | différence) sont dans captures/. Ce que veulent dire les chiffres : LISEZMOI.md.

CC := clang
CFLAGS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-misleading-indentation -fsanitize=address,undefined -fno-sanitize-recover=undefined
TRAIT := $(wildcard ../source/trait/*.c)
DESSINS := $(wildcard ../source/dessins/*.c)
ENTETES := $(wildcard ../source/trait/*.h ../source/dessins/*.h *.h)

tout: fabrique trait comparer
	mkdir -p captures
	./trait

# Ce que les outils fabriquent est bien ce qui est dans le dépôt
fabrique:
	node ../outils/tables.mjs --verifier
	node ../outils/lettres.mjs --verifier
	node references.mjs --verifier

trait: trait.c comparer.c ecran_type.c $(filter-out ../source/trait/ecrans.c,$(TRAIT)) $(DESSINS) $(ENTETES)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm

comparer: comparer.c ../source/trait/couleurs.c $(ENTETES)
	$(CC) $(CFLAGS) -DCOMPARER_SEUL -o $@ $(filter %.c,$^) -lz

clean:
	rm -rf trait comparer captures *.dSYM

.PHONY: tout fabrique clean
