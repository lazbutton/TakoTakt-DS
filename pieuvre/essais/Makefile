# Essais de la nouvelle interface, sur le Mac, sans la DS : make -C pieuvre/essais
#
#   trait      le crayon : les planches de la maquette (reference/), l'iris, un écran entier, les textes, des gestes au hasard
#   poulpe     la pieuvre : ses humeurs, ses poses, la petite
#   pas        les cinq dessins de la page Pas
#   moments    les moments cuits, la bouteille, le yo-yo
#   commun     ce qui est sur toutes les pages, contre la maquette ; les textes, la cadence, la musique relevée, les moments
#   interface  l'interface entière sur une fausse DS : l'essai d'aujourd'hui (../../essais/interface.c), compilé en place avec la
#              nouvelle ; interface_32 : le même, comme une machine forte. Leurs écrans : captures/interface/captures/
#   interface_fin  le même, dessiné comme l'app iPhone : son image fine contre celle de la DS (fin.c)
#   duel       l'interface d'aujourd'hui et la nouvelle, l'une contre l'autre : chef et miroir dans les deux sens, le groupe (duel.c)
#   comparer   l'outil : ./comparer <rom.png> <maquette.png> <planche.png> [x y l h]
#
# Les planches côte à côte (maquette | ROM | différence) sont dans captures/. Ce que veulent dire les chiffres : LISEZMOI.md.

CC := clang
CFLAGS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-misleading-indentation -Wno-missing-field-initializers -fsanitize=address,undefined -fno-sanitize-recover=undefined
TRAIT := $(wildcard ../source/trait/*.c)
DESSINS := $(wildcard ../source/dessins/*.c)
ENTETES := $(wildcard ../source/trait/*.h ../source/dessins/*.h *.h)

# Les dessins d'une page : planche_<page>.c, et references-<page>.mjs, qui en fait dessiner les planches par la maquette (l'exemple : pas.c).
# Chaque fiche a les siens ; rien à ajouter ici.
PLANCHES := $(patsubst %.c,%,$(wildcard planche_*.c))

tout: fabrique trait poulpe pas moments $(PLANCHES) comparer commun interface interface_32 interface_fin duel
	mkdir -p captures/interface
	./trait
	./poulpe
	./pas
	./moments
	@set -e; for p in $(PLANCHES); do echo ./$$p; ./$$p; done
	./commun
	cd captures/interface && ../../interface && ../../interface_32 && ../../interface_fin
	./duel

# Ce que les outils fabriquent est bien ce qui est dans le dépôt
fabrique:
	node ../outils/tables.mjs --verifier
	node ../outils/lettres.mjs --verifier
	node ../outils/cuire.mjs --verifier
	python3 ../outils/icone.py --verifier
	@set -e; for r in references*.mjs; do echo $$r; node $$r --verifier; done

COMMUN := comparer.c $(filter-out ../source/trait/ecrans.c,$(TRAIT)) $(DESSINS) $(ENTETES)
trait: trait.c ecran_type.c $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm
poulpe: poulpe.c $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm
pas: pas.c $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm
planche_%: planche_%.c $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm
moments: moments.c films_repos.c $(wildcard ../source/moments/*.[ch]) $(COMMUN)
	$(CC) $(CFLAGS) -o $@ $(filter %.c,$^) -lz -lm

comparer: comparer.c ../source/trait/couleurs.c $(ENTETES)
	$(CC) $(CFLAGS) -DCOMPARER_SEUL -o $@ $(filter %.c,$^) -lz

clean:
	rm -rf trait poulpe pas moments $(PLANCHES) comparer commun interface interface_32 interface_fin interface_fin_sur duel duel_ancienne_* duel_nouvelle_* captures build *.dSYM

.PHONY: tout fabrique clean

# L'interface entière. Tout se compile en place, sauf l'interface (../source/ui) : le cœur, les samples, l'essai, la fausse DS.
JEU := ../../source
ESSAIS := ../../essais
COEUR := $(wildcard $(JEU)/coeur/*.c)
AUTOUR := $(JEU)/ds/samples.c $(JEU)/ds/rendu_projet.c $(JEU)/ds/vers_atelier.c $(JEU)/ds/images.c
UI := $(wildcard ../source/ui/*.c ../source/outils/*.c ../source/moments/*.c) $(filter-out ../source/trait/ecrans.c,$(TRAIT)) $(DESSINS) ecran_hote.c
OPTIONS_JEU := -std=gnu11 -O1 -g -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations -Wno-misleading-indentation \
	-Wno-missing-field-initializers -fsanitize=address,undefined -fno-sanitize-recover=undefined -DESSAI_HOTE -DSAMPLES -I$(ESSAIS)/hote

# Un objet par fichier : seul ce qui a changé se recompile. build/16 : la DS ; build/32 : une machine forte. L'essai d'aujourd'hui
# (interface.c) prend pont.h d'office.
COPIE := $(COEUR) $(AUTOUR) $(UI) $(ESSAIS)/faux_ds.c
AVEC := $(ESSAIS)/interface.c $(ESSAIS)/png.c pont.c
COMMUN_AVEC := commun.c comparer.c
objet = build/$(1)/$(subst /,_,$(subst ../,,$(2:.c=.o)))
define REGLE
$(call objet,$(1),$(2)): $(2)
	@mkdir -p build/$(1)
	@$(CC) $(OPTIONS_JEU) $(if $(filter 32,$(1)),-DNB_VOIX_MAX=32) $(if $(filter %/interface.c,$(2)),-include pont.h) $(if $(filter pont.c,$(2)),-O2 -fno-sanitize=all) -MMD -MP -c -o $$@ $$<
endef
$(foreach v,16 32,$(foreach f,$(COPIE) $(AVEC) $(COMMUN_AVEC),$(eval $(call REGLE,$(v),$(f)))))
-include $(wildcard build/*/*.d)
interface: $(foreach f,$(COPIE) $(AVEC),$(call objet,16,$(f)))
	@$(CC) $(OPTIONS_JEU) -o $@ $^ -lm
interface_32: $(foreach f,$(COPIE) $(AVEC),$(call objet,32,$(f)))
	@$(CC) $(OPTIONS_JEU) -o $@ $^ -lm
# interface_fin : le même que interface_32, dessiné comme l'app iPhone (CRAYON_FIN, ../../ios/TakoTaktDS/crayon.c à la place de ecran_hote.c) :
# fin.c compare à chaque image ce qu'elle trace à sa définition et ce que montre la DS. Le traceur et ce qui le vérifie sont en -O2, sans les
# vérificateurs (cent fois plus de pixels) ; interface_fin_sur les a.
CRAYON := ../../ios/TakoTaktDS/crayon.c
OBJETS_FIN := $(filter-out %ecran_hote.o,$(foreach f,$(COPIE) $(filter-out %/png.c,$(AVEC)),$(subst build/32/,build/fin/,$(call objet,32,$(f)))))
define REGLE_FIN
$(subst build/32/,build/fin/,$(call objet,32,$(1))): $(1)
	@mkdir -p build/fin
	@$(CC) $(OPTIONS_JEU) -DNB_VOIX_MAX=32 -DCRAYON_FIN $(if $(filter %/interface.c,$(1)),-include pont.h) $(if $(filter pont.c,$(1)),-O2 -fno-sanitize=all) -MMD -MP -c -o $$@ $$<
endef
$(foreach f,$(COPIE) $(filter-out %/png.c,$(AVEC)),$(eval $(call REGLE_FIN,$(f))))
interface_fin: $(OBJETS_FIN) $(CRAYON) fin.c fin.h ../../ios/TakoTaktDS/Pont.h $(ENTETES)
	@$(CC) $(OPTIONS_JEU) -DNB_VOIX_MAX=32 -DCRAYON_FIN -O2 -fno-sanitize=all -c -o build/fin/crayon.o $(CRAYON)
	@$(CC) $(OPTIONS_JEU) -DNB_VOIX_MAX=32 -DCRAYON_FIN -O2 -fno-sanitize=all -c -o build/fin/fin.o fin.c
	@$(CC) $(OPTIONS_JEU) -o $@ $(OBJETS_FIN) build/fin/crayon.o build/fin/fin.o -lm -lz
interface_fin_sur: $(OBJETS_FIN) $(CRAYON) fin.c fin.h ../../ios/TakoTaktDS/Pont.h $(ENTETES)
	@$(CC) $(OPTIONS_JEU) -DNB_VOIX_MAX=32 -DCRAYON_FIN -o $@ $(OBJETS_FIN) $(CRAYON) fin.c -lm -lz

# (commun : la fausse DS y passe par feints.h, pour les états du réseau qu'elle n'a pas)
build/16/faux_ds_feints.o: $(ESSAIS)/faux_ds.c feints.h
	@mkdir -p build/16
	@$(CC) $(OPTIONS_JEU) -include feints.h -MMD -MP -c -o $@ $<
commun: $(foreach f,$(filter-out %/faux_ds.c,$(COPIE)) $(COMMUN_AVEC),$(call objet,16,$(f))) build/16/faux_ds_feints.o
	@$(CC) $(OPTIONS_JEU) -o $@ $^ -lm -lz

# Le duel : une console par interface et par sorte de machine, et son lanceur. L'interface d'aujourd'hui se compile en place, dans
# duel_ancienne.c ; la nouvelle, dans duel_nouvelle.c. La fausse DS cède son ensemble à duel_radio.c (duel_feints.h).
define REGLE_DUEL
build/$(1)/duel.o: duel.c duel.h
	@mkdir -p build/$(1)
	@$(CC) $(OPTIONS_JEU) $(if $(filter 32,$(1)),-DNB_VOIX_MAX=32) -DCONSOLE -MMD -MP -c -o $$@ $$<
build/$(1)/duel_faux_ds.o: $(ESSAIS)/faux_ds.c duel_feints.h
	@mkdir -p build/$(1)
	@$(CC) $(OPTIONS_JEU) $(if $(filter 32,$(1)),-DNB_VOIX_MAX=32) -include duel_feints.h -MMD -MP -c -o $$@ $$<
build/$(1)/duel_%.o: duel_%.c
	@mkdir -p build/$(1)
	@$(CC) $(OPTIONS_JEU) $(if $(filter 32,$(1)),-DNB_VOIX_MAX=32) -MMD -MP -c -o $$@ $$<
build/$(1)/ds_dessin.o: $(JEU)/ds/dessin.c
	@mkdir -p build/$(1)
	@$(CC) $(OPTIONS_JEU) $(if $(filter 32,$(1)),-DNB_VOIX_MAX=32) -MMD -MP -c -o $$@ $$<
duel_ancienne_$(1): build/$(1)/duel.o build/$(1)/duel_radio.o build/$(1)/duel_faux_ds.o build/$(1)/duel_ancienne.o build/$(1)/ds_dessin.o $(foreach f,$(COEUR) $(AUTOUR) $(ESSAIS)/png.c,$(call objet,$(1),$(f)))
	@$(CC) $(OPTIONS_JEU) -o $$@ $$^ -lm
duel_nouvelle_$(1): build/$(1)/duel.o build/$(1)/duel_radio.o build/$(1)/duel_faux_ds.o build/$(1)/duel_nouvelle.o $(foreach f,$(COEUR) $(AUTOUR) $(filter-out ../source/ui/ui.c,$(UI)) $(ESSAIS)/png.c,$(call objet,$(1),$(f)))
	@$(CC) $(OPTIONS_JEU) -o $$@ $$^ -lm
endef
$(foreach v,16 32,$(eval $(call REGLE_DUEL,$(v))))
duel: duel.c duel_ancienne_16 duel_ancienne_32 duel_nouvelle_16
	$(CC) -std=gnu11 -O1 -Wall -Wextra -o $@ duel.c
