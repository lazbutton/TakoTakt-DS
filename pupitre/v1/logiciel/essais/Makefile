# Le cœur du logiciel du Pupitre, essayé sur le Mac : make, puis ./essais [graine] [dossier des captures]
C = ../pupitre/src/coeur
SRC = $(C)/ecran.c $(C)/films.c $(C)/mains.c $(C)/dialogue.c $(C)/pont.c $(C)/pages.c
essais: essais.c $(SRC) $(wildcard $(C)/*.h) dessins.bin
	clang -std=gnu11 -O1 -g -Wall -Wextra -Wno-misleading-indentation -fsanitize=address,undefined -fno-sanitize-recover=undefined essais.c $(SRC) -o essais
dessins.bin: dessins.mjs ../outils/suites.mjs
	node dessins.mjs dessins.bin
# La tâche radio telle quelle, avec une fausse puce et une fausse box : make radio && ./radio
radio: radio.cpp $(wildcard fausse_puce/*.h) ../pupitre/src/puce/radio.cpp ../pupitre/src/puce/puce.h $(C)/pont.c $(wildcard $(C)/*.h)
	clang -std=gnu11 -O1 -g -Wall -Wextra -fsanitize=address,undefined -c $(C)/pont.c -o pont.o
	clang++ -std=gnu++20 -O1 -g -Wall -Wextra -fsanitize=address,undefined -Ifausse_puce radio.cpp ../pupitre/src/puce/radio.cpp pont.o -o radio
	rm -f pont.o
