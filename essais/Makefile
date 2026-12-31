# Essais sur le Mac : make -C essais
#
#   essais     le cœur (synthé, accords, séquenceur, MIDI réseau, projets) ;
#              « ./essais prereglages » écrit chaque préréglage en WAV (prereglages/)
#              « ./essais tekno » écrit quatre projets de tekno (tekno-N.sds) et huit mesures de chacun (tekno-N.wav)
#   carte      source/ds/stockage.c sur un dossier du Mac (essais/carte-essai/)
#   interface  toute l'application sur une fausse DS (essais/captures/)
#   liste      le même essai, avec la liste de dessin de l'app iPhone à la place de dessin.c
#              (ios/TakoTaktDS/liste.c) : à chaque image, la liste rejouée en pixels redonne l'écran
#   iphone     l'app de l'iPhone sans sa coque Swift (ios/TakoTaktDS/*.c)
#   deux_jeux  les deux jeux de l'app de l'iPhone dans un même programme (TakoTakt DS, et le Lab dans sa
#              bibliothèque aux symboles cachés) : passer de l'un à l'autre, le son partagé de bout en bout
#   trois_ds   la version 3DS sans libctru (3ds/source/, sauf materiel.c)
#   wav        le WAV, écrit et lu par blocs
#   ipad       l'app de l'iPad mini sans sa coque : la disposition et les doigts (ipad/source/disposition.c)
#   sample     le lecteur de sample du synthé, aux voix de la DS, puis (sample_32) aux 32 du Lab ;
#              « ./sample 20000 » : autant de graines au hasard
#   grain      le moteur de grains, seul puis dans le synthé (« ./grain voir » : ses mesures ;
#              « make cout_grain » : ce que coûtent 16 à 200 grains sur cette machine)
#
#   make court tout, sauf iphone et deux_jeux (au temps réel)
#
# (Le cœur et l'interface ne dépendent de la DS que par libnds, que le banc
# remplace : essais/hote/nds.h et essais/faux_ds.c ; la carte, par
# essais/hote/fat.h et essais/carte.c. L'app de l'iPhone, ios/TakoTaktDS/,
# rend cette fausse libnds vraie : elle ne va pas avec faux_ds.c.)

COEUR := ../source/coeur
DS := ../source/ds
IOS := ../ios/TakoTaktDS
# Tout le cœur : un fichier posé dans source/coeur/ y entre tout seul.
SRC_COEUR := $(wildcard $(COEUR)/*.c)
# Le synthé seul (les essais du lecteur et de la pile), avec le moteur de
# grains quand il est là.
SRC_SYNTHE := $(COEUR)/synthe.c $(COEUR)/rendu.itcm.arm.c $(COEUR)/batterie.arm.c $(wildcard $(COEUR)/grain.c)
# L'interface, les samples du projet qu'elle accorde, et le projet rendu sans
# l'entendre (sur une machine forte).
SRC_UI := $(DS)/ui.c $(DS)/samples.c $(DS)/rendu_projet.c $(DS)/vers_atelier.c
# L'interface de l'app iPhone : celle de pieuvre/, tracée à sa définition (CRAYON_FIN, ios/TakoTaktDS/crayon.c) ; et ce
# qui l'entoure. Ses sources y entrent tout seuls.
PIEUVRE := ../pieuvre/source
SRC_PIEUVRE := $(filter-out $(PIEUVRE)/trait/ecrans.c,$(wildcard $(PIEUVRE)/*/*.c)) $(IOS)/crayon.c \
               $(DS)/samples.c $(DS)/rendu_projet.c $(DS)/vers_atelier.c
ENTETES_PIEUVRE := $(wildcard $(PIEUVRE)/*/*.h)
OPTIONS := -std=gnu11 -O1 -g -Wall -Wextra -Wno-unused-parameter -Wno-deprecated-declarations \
           -fsanitize=address,undefined -fno-sanitize-recover=undefined -DESSAI_HOTE -DSAMPLES

tout: essais carte interface liste interface_32 liste_32 iphone trois_ds sample
	./essais
	./carte
	mkdir -p captures && ./interface
	./liste
	./interface_32
	./liste_32
	./iphone
	./trois_ds
	./sample
	./sample_32

# « make court » : tout, sauf les deux essais qui comptent le temps réel
# (iphone, deux_jeux), pour une session qui travaille à côté d'autres : la
# machine chargée les ferait décrocher. Un essai ajouté par un bloc à lui
# (passe_…) s'ajoute aussi à « court ».
court: essais carte interface liste interface_32 liste_32 trois_ds sample passe_fichier_son passe_samples_projet essai_pile
	./essais
	./carte
	mkdir -p captures && ./interface
	./liste
	./interface_32
	./liste_32
	./trois_ds
	./sample
	./sample_32

essais: essais.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -o $@ essais.c $(SRC_COEUR) -lm

carte: carte.c hote/fat.h hote/nds.h $(DS)/stockage.c $(DS)/autre_jeu.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h) $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ carte.c $(DS)/stockage.c $(DS)/autre_jeu.c $(SRC_COEUR) -lm

# Les réglages du son de la version 10 (enveloppes, LFO, filtres, timbre), mesurés sur
# le son du synthé, aux voix de la DS puis à celles de l'iPhone.
reglages: reglages.c $(SRC_SYNTHE) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -O2 -o $@ reglages.c $(SRC_SYNTHE) -lm
	cc $(OPTIONS) -O2 -DNB_VOIX_MAX=32 -o reglages_32 reglages.c $(SRC_SYNTHE) -lm

passe_reglages: reglages
	./reglages
	./reglages_32

efface_reglages:
	rm -f reglages reglages_32

tout: passe_reglages
court: passe_reglages
clean: efface_reglages
.PHONY: passe_reglages efface_reglages

# Les sons de la fabrique (source/coeur/fabrique.h) : « ./fabrique voir », leurs
# mesures ; « ./fabrique ecouter », chacun en WAV (fabrique-sons/).
fabrique: fabrique.c $(SRC_SYNTHE) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -O2 -o $@ fabrique.c $(SRC_SYNTHE) -lm

passe_fabrique: fabrique
	./fabrique

efface_fabrique:
	rm -rf fabrique fabrique-sons

tout: passe_fabrique
court: passe_fabrique
clean: efface_fabrique
.PHONY: passe_fabrique efface_fabrique

# Le fichier .son (source/coeur/fichier_son.c). « make -C essais » le passe
# avec les autres.
fichier_son: fichier_son.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -o $@ fichier_son.c $(SRC_COEUR) -lm

passe_fichier_son: fichier_son
	./fichier_son

efface_fichier_son:
	rm -f fichier_son

tout: passe_fichier_son
clean: efface_fichier_son
.PHONY: passe_fichier_son efface_fichier_son

# Le WAV (source/coeur/wav.c) : écrit, relu, abîmé (essais/wav-essai/).
wav: wav.c $(COEUR)/wav.c $(COEUR)/wav.h $(COEUR)/commun.h
	cc $(OPTIONS) -o $@ wav.c $(COEUR)/wav.c -lm

passe_wav: wav
	./wav

efface_wav:
	rm -rf wav wav-essai

tout: passe_wav
court: passe_wav
clean: efface_wav
.PHONY: passe_wav efface_wav

# L'envoi d'un projet à TakoTakt Atelier (source/coeur/colis.c), contre un
# Atelier écrit là. « ./colis ds … » : une fausse DS, pour les essais de l'app
# Mac, qui la compile de son côté (mac/moteur/CMakeLists.txt).
colis: colis.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -o $@ colis.c $(SRC_COEUR) -lm

passe_colis: colis
	./colis

efface_colis:
	rm -f colis

tout: passe_colis
court: passe_colis
clean: efface_colis
.PHONY: passe_colis efface_colis

# Dans l'autre sens (source/ds/vers_atelier.c, stockage.c) : un morceau que l'Atelier
# envoie, la carte coupée, pleine ou retirée à chacun de ses accès. « ./recevoir ds … » :
# une vraie DS qui attend, pour les essais de l'app Mac.
recevoir: recevoir.c hote/fat.h hote/nds.h $(DS)/stockage.c $(DS)/vers_atelier.c $(SRC_COEUR) $(wildcard $(COEUR)/*.h) $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ recevoir.c $(SRC_COEUR) -lm

passe_recevoir: recevoir
	./recevoir

efface_recevoir:
	rm -f recevoir

tout: passe_recevoir
court: passe_recevoir
clean: efface_recevoir
.PHONY: passe_recevoir efface_recevoir

# Les samples d'un projet (source/ds/samples.c), lus sur un dossier du Mac
# (essais/samples-essai/) et comparés à la lecture directe.
samples_projet: samples_projet.c hote/fat.h hote/nds.h $(DS)/stockage.c $(DS)/samples.c $(SRC_COEUR) \
                $(wildcard $(COEUR)/*.h) $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -DAVEC_SECONDS=1 -Ihote -o $@ samples_projet.c $(DS)/stockage.c $(DS)/samples.c $(SRC_COEUR) -lm

passe_samples_projet: samples_projet
	./samples_projet

efface_samples_projet:
	rm -rf samples_projet samples-essai

tout: passe_samples_projet
clean: efface_samples_projet
.PHONY: passe_samples_projet efface_samples_projet

# La pile et la boucle fermée du Lab (synthé compilé avec LABO, 32 voix) ;
# pile_temoin, le même sans LABO, donne le son de TakoTakt DS à retrouver.
SRC_PILE := $(SRC_SYNTHE)
pile: pile.c $(SRC_PILE) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -o pile_temoin pile.c $(SRC_PILE) -lm
	./pile_temoin > pile_temoin.txt
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -DLABO -o $@ pile.c $(SRC_PILE) -lm

essai_pile: pile
	./pile

tout: essai_pile
clean: clean_pile
clean_pile:
	rm -rf pile pile_temoin pile_temoin.txt
.PHONY: essai_pile clean_pile

interface: interface.c $(wildcard interface_*.h) faux_ds.c png.c faux_ds.h hote/nds.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
           $(SRC_UI) $(DS)/dessin.c $(DS)/images.c $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ interface.c faux_ds.c png.c $(SRC_COEUR) $(SRC_UI) $(DS)/dessin.c \
		$(DS)/images.c -lm

liste: interface.c $(wildcard interface_*.h) faux_ds.c png.c faux_ds.h hote/nds.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
       $(SRC_UI) $(IOS)/liste.c $(DS)/dessin.c $(DS)/images.c $(wildcard $(DS)/*.h) $(wildcard $(IOS)/*.h)
	cc $(OPTIONS) -Ihote -o $@ interface.c faux_ds.c png.c $(SRC_COEUR) $(SRC_UI) $(IOS)/liste.c \
		$(DS)/images.c -lm

# Les deux mêmes, compilés comme l'app iPhone (une machine forte : NB_VOIX_MAX=32),
# pour ce qui ne vit que là, le grain d'abord : ils ne passent que les lots du
# sampler, les cibles et les gestes au hasard (voir main d'interface.c ; les
# essais d'avant comptent les voix et la mémoire de la DS). Leurs captures
# portent « 32- » devant leur nom.
interface_32: interface.c $(wildcard interface_*.h) faux_ds.c png.c faux_ds.h hote/nds.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
              $(SRC_UI) $(DS)/dessin.c $(DS)/images.c $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -Ihote -o $@ interface.c faux_ds.c png.c $(SRC_COEUR) $(SRC_UI) $(DS)/dessin.c \
		$(DS)/images.c -lm

liste_32: interface.c $(wildcard interface_*.h) faux_ds.c png.c faux_ds.h hote/nds.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
          $(SRC_UI) $(IOS)/liste.c $(DS)/dessin.c $(DS)/images.c $(wildcard $(DS)/*.h) $(wildcard $(IOS)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -Ihote -o $@ interface.c faux_ds.c png.c $(SRC_COEUR) $(SRC_UI) $(IOS)/liste.c \
		$(DS)/images.c -lm

iphone: iphone.c png.c faux_ds.h $(IOS)/console.c $(IOS)/son.c $(IOS)/reseau_iphone.c $(IOS)/maj.c $(IOS)/coque.c $(wildcard $(IOS)/*.h) hote/nds.h hote/fat.h \
        $(SRC_COEUR) $(wildcard $(COEUR)/*.h) $(SRC_PIEUVRE) $(ENTETES_PIEUVRE) $(DS)/images.c $(DS)/stockage.c $(DS)/autre_jeu.c \
        $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Wno-misleading-indentation -DNB_VOIX_MAX=32 -DCRAYON_FIN -Ihote -o $@ iphone.c png.c $(IOS)/console.c $(IOS)/son.c $(IOS)/reseau_iphone.c $(IOS)/maj.c $(IOS)/coque.c $(SRC_COEUR) \
		$(SRC_PIEUVRE) $(DS)/images.c $(DS)/stockage.c $(DS)/autre_jeu.c -lm

# Les deux jeux de l'app iPhone dans un même programme, comme dans l'app : le
# Lab (son code, le cœur compilé avec LABO, sa console) dans sa bibliothèque,
# symboles cachés, fondue en un seul objet (ld -r : rien n'en dépasse que
# lab_…), à côté de TakoTakt DS. Un fichier ajouté sous labo/source/ y entre
# tout seul.
LAB := ../labo/source
IOS_LAB := ../ios/TakoTaktLab
SRC_LAB := $(wildcard $(LAB)/modele/*.c) $(wildcard $(LAB)/moteur/*.c) $(wildcard $(LAB)/ui/*.c) \
           $(wildcard $(LAB)/ui/pages/*.c) $(wildcard $(LAB)/ui/vues/*.c) $(wildcard $(COEUR)/*.c) \
           $(DS)/images.c $(DS)/autre_jeu.c $(IOS_LAB)/console_lab.c $(IOS_LAB)/son_lab.c $(IOS_LAB)/liste_lab.c $(IOS_LAB)/micro.c $(IOS_LAB)/coque_lab.c \
           deux_jeux_lab.c
OPTIONS_LAB := $(OPTIONS) -DLABO -DNB_VOIX_MAX=32 -fvisibility=hidden -fno-common \
               -I$(LAB) -I../source -I$(COEUR) -Ihote
# L'objet d'un source du Lab : build-lab/<son chemin, les / devenus des _>.o
objet_lab = build-lab/$(subst /,_,$(subst ../,,$(1))).o
OBJ_LAB := $(foreach s,$(SRC_LAB),$(call objet_lab,$(s)))
ENTETES_LAB := $(wildcard $(LAB)/*.h) $(wildcard $(LAB)/*/*.h) $(wildcard $(LAB)/*/*/*.h) $(wildcard $(COEUR)/*.h) \
               $(wildcard $(DS)/*.h) $(wildcard $(IOS)/*.[ch]) $(wildcard hote/*.h) deux_jeux_lab.h

define REGLE_LAB
$(call objet_lab,$(1)): $(1) $(ENTETES_LAB)
	@mkdir -p build-lab
	@cc $(OPTIONS_LAB) -c -o $$@ $(1)
endef
$(foreach s,$(SRC_LAB),$(eval $(call REGLE_LAB,$(s))))

deux_jeux_lab.o: $(OBJ_LAB)
	ld -r -o $@ $(OBJ_LAB)
	@# Rien ne dépasse que ce que la coque appelle (et les essais) : lab_… (et ce qu'ajoute l'option -fsanitize)
	@if nm -g $@ | grep -v ' U ' | grep -v ' _lab_' | grep -v '_asan_' | grep . ; then echo "deux_jeux_lab.o montre d'autres symboles que lab_…"; rm -f $@; exit 1; fi

deux_jeux: deux_jeux.c deux_jeux_lab.h deux_jeux_lab.o png.c faux_ds.h $(IOS)/console.c $(IOS)/son.c $(IOS)/jeux.c \
           $(IOS)/reseau_iphone.c $(IOS)/maj.c $(IOS)/coque.c $(wildcard $(IOS)/*.h) hote/nds.h hote/fat.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h) \
           $(SRC_PIEUVRE) $(ENTETES_PIEUVRE) $(DS)/images.c $(DS)/stockage.c $(DS)/autre_jeu.c $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -Wno-misleading-indentation -DNB_VOIX_MAX=32 -DCRAYON_FIN -Ihote -o $@ deux_jeux.c png.c $(IOS)/console.c $(IOS)/son.c $(IOS)/jeux.c \
		$(IOS)/reseau_iphone.c $(IOS)/maj.c $(IOS)/coque.c $(SRC_COEUR) $(SRC_PIEUVRE) $(DS)/images.c $(DS)/stockage.c $(DS)/autre_jeu.c \
		deux_jeux_lab.o -lm

passe_deux_jeux: deux_jeux
	mkdir -p captures && ./deux_jeux

efface_deux_jeux:
	rm -rf deux_jeux deux_jeux_lab.o build-lab deux-jeux-essai

tout: passe_deux_jeux
clean: efface_deux_jeux
.PHONY: passe_deux_jeux efface_deux_jeux

TROIS := ../3ds/source
trois_ds: trois_ds.c png.c faux_ds.h $(wildcard $(TROIS)/*.[ch]) $(IOS)/reseau_iphone.c hote/nds.h hote/fat.h \
          $(SRC_COEUR) $(wildcard $(COEUR)/*.h) $(SRC_UI) $(DS)/dessin.c $(DS)/images.c $(DS)/stockage.c $(DS)/autre_jeu.c \
          $(wildcard $(DS)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -Ihote -Dmain=console_main -c -o trois_ds_console.o $(TROIS)/console.c
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -D__3DS__ -Ihote -include $(TROIS)/console.h -c -o trois_ds_reseau.o $(IOS)/reseau_iphone.c
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -Ihote -o $@ trois_ds.c png.c trois_ds_console.o trois_ds_reseau.o \
		$(TROIS)/son.c $(TROIS)/agrandir.c $(SRC_COEUR) $(SRC_UI) $(DS)/dessin.c $(DS)/images.c $(DS)/stockage.c $(DS)/autre_jeu.c -lm

# Le moteur de grains (source/coeur/grain.c) et ses entrées dans le synthé,
# compilés comme l'app de l'iPhone. grain_cout : le même, sans les gardes et
# optimisé, pour mesurer ce que coûtent les grains (il ne vérifie rien).
grain: grain.c $(SRC_SYNTHE) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -o $@ grain.c $(SRC_SYNTHE) -lm

grain_cout: grain.c $(SRC_SYNTHE) $(wildcard $(COEUR)/*.h)
	cc -std=gnu11 -O2 -Wall -Wextra -DESSAI_HOTE -DSAMPLES -DNB_VOIX_MAX=32 -o $@ grain.c $(SRC_SYNTHE) -lm

passe_grain: grain
	./grain

cout_grain: grain_cout
	./grain_cout cout

efface_grain:
	rm -f grain grain_cout

tout: passe_grain
court: passe_grain
clean: efface_grain
.PHONY: passe_grain cout_grain efface_grain

# L'app de l'iPad mini sans sa coque : ses deux planches et les doigts.
IPAD := ../ipad/source
ipad: ipad.c $(IPAD)/disposition.c $(IPAD)/disposition.h $(IOS)/Pont.h
	cc $(OPTIONS) -o $@ ipad.c $(IPAD)/disposition.c

passe_ipad: ipad
	./ipad

efface_ipad:
	rm -f ipad

tout: passe_ipad
court: passe_ipad
clean: efface_ipad
.PHONY: passe_ipad efface_ipad

sample: sample.c $(SRC_SYNTHE) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -DNB_VOIX_MAX=32 -o sample_32 sample.c $(SRC_SYNTHE) -lm
	cc $(OPTIONS) -o $@ sample.c $(SRC_SYNTHE) -lm

clean:
	rm -rf essais carte interface liste interface_32 liste_32 iphone trois_ds sample sample_32 trois_ds_*.o trois-ds-essai demo.wav batterie.wav tekno*.wav tekno*.sds prereglages captures carte-essai iphone-essai iphone-chef *.dSYM

.PHONY: tout court clean

# La réserve : des sons que la ROM n'a pas, à choisir (« ./reserve voir », « ./reserve ecrire <dossier> » : pour la page de choix).
# Le numéro d'un fût en deuxième (« ./reserve essayer 0 ») : les trois à la fois.
reserve: reserve.c fabrique.c $(wildcard fabrique_reserve_*.h) $(SRC_COEUR) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -O2 -o $@ reserve.c $(SRC_COEUR) -lm

efface_reserve:
	rm -f reserve

clean: efface_reserve
.PHONY: efface_reserve

# La réserve des instruments : des sons du synthé que la ROM n'a pas, à choisir (« ./reserve_instruments voir », « … ecrire <dossier> »).
reserve_instruments: reserve_instruments.c instruments_reserve.h $(SRC_COEUR) $(wildcard $(COEUR)/*.h)
	cc $(OPTIONS) -O2 -o $@ reserve_instruments.c $(SRC_COEUR) -lm

efface_reserve_instruments:
	rm -f reserve_instruments

clean: efface_reserve_instruments
.PHONY: efface_reserve_instruments
