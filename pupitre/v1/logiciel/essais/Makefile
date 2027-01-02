# Le cœur du logiciel du Pupitre, essayé sur le Mac : make, puis ./essais [graine] [dossier des captures]
C = ../pupitre/src/coeur
SRC = $(C)/ecran.c $(C)/films.c $(C)/mains.c $(C)/dialogue.c $(C)/session.c $(C)/son.c $(C)/ligne.c $(C)/pont.c $(C)/dessins.c $(C)/pages.c
tout: essais ds
essais: essais.c $(SRC) $(wildcard $(C)/*.h) dessins.bin
	clang -std=gnu11 -O1 -g -Wall -Wextra -Wno-misleading-indentation -fsanitize=address,undefined -fno-sanitize-recover=undefined essais.c $(SRC) -o essais
dessins.bin: dessins.mjs ../outils/suites.mjs
	node dessins.mjs dessins.bin
# (-ffp-contract=off : les dessins se calculent comme en JavaScript et sur la carte, sans les opérations fondues en une de ce Mac.)
# La DS en face, son vrai MIDI réseau et son vrai séquenceur : make ds && ./ds [graine] [dossier d'une image de ses pages, ou -] [parties]
DEPOT = ../../../..
DS = $(wildcard $(DEPOT)/source/coeur/*.c) $(DEPOT)/pieuvre/source/ui/textes.c
ds.a: en_face.c en_face.h $(DS) $(wildcard $(DEPOT)/source/coeur/*.h)
	rm -rf ds.o && mkdir ds.o && cd ds.o && clang -std=gnu11 -O1 -g -w -fsanitize=address,undefined -fno-sanitize-recover=undefined -DESSAI_HOTE -DSAMPLES -I../$(DEPOT)/essais/hote -c ../en_face.c $(addprefix ../,$(DS))
	ar -rcs ds.a ds.o/*.o && rm -rf ds.o
ds: ds.c en_face.h ds.a $(SRC) $(wildcard $(C)/*.h) dessins-ds.bin
	clang -std=gnu11 -O1 -g -ffp-contract=off -Wall -Wextra -Wno-misleading-indentation -fsanitize=address,undefined -fno-sanitize-recover=undefined ds.c $(SRC) ds.a -o ds
dessins-ds.bin: dessins-ds.mjs $(C)/ecran.h $(DEPOT)/pieuvre/maquette/dessins-ds/bateau.js
	node dessins-ds.mjs dessins-ds.bin
# La tâche radio telle quelle, avec une fausse puce et une fausse box : make radio && ./radio
PONT = pont ligne session son
radio: radio.cpp $(wildcard fausse_puce/*.h) ../pupitre/src/puce/radio.cpp ../pupitre/src/puce/puce.h $(PONT:%=$(C)/%.c) $(wildcard $(C)/*.h)
	clang -std=gnu11 -O1 -g -Wall -Wextra -fsanitize=address,undefined -c $(PONT:%=$(C)/%.c)
	clang++ -std=gnu++20 -O1 -g -Wall -Wextra -fsanitize=address,undefined -Ifausse_puce radio.cpp ../pupitre/src/puce/radio.cpp $(PONT:%=%.o) -o radio
	rm -f $(PONT:%=%.o)
