# TakoTakt DS : la ROM. L'interface est ici (source/), tout le reste se compile en place, depuis ../source.
#
#   make -C pieuvre             takotakt.nds, celle qui va sur la carte (make, à la racine : la même, posée là-bas)
#   make -C pieuvre MESURE=2    takotakt-pieuvre-mesure2.nds : la démo lancée au démarrage, pour lire la charge et la mémoire
#                               (outils/mesurer.sh). 1, 3 à 6, BANC=1, RADIO=1, SAUTS=1 : dits dans le Makefile de la racine.
#   … MESURE=2 PAGE=2           la même, une autre page ouverte : 1 Pas, 2 Son › FILTER (l'iris vit), 3 la même sans que rien ne
#                               vive en haut, 4 Accords, 5 Live › Jouer, 9 elle se promène seule sur toutes ;
#                               10 à 14 Pas, piste par piste, 15 à 19 leur piste entière ; 20 Accords, 21 la tonalité, 22 les scènes ; 30 à 35 les
#                               sections de Réglages, 36 les réseaux ; 40 à 43 Live, 44 Tenir, tout tenu ; 50 à 55 Son, onglet par onglet, 60 à 65
#                               leur deuxième sous-page, 72 ENV › PITCH, 58 la vue des sons, 59 la batterie. Sans PAGE : Réglages › Lecture.
#   make -C pieuvre/essais      les essais, sur le Mac
#   make -C pieuvre clean
#
# Ne pas mettre de commentaire « # » au bout des lignes de réglage : make garderait les espaces dans la valeur.
BLOCKSDS	?= /opt/wonderful/thirdparty/blocksds/core

ifneq ($(MESURE),)
NAME		:= takotakt-pieuvre-mesure$(MESURE)$(addprefix -page,$(PAGE))$(addprefix -profil,$(PROFIL))
GAME_TITLE	:= Pieuvre mesure $(MESURE)
GAME_SUBTITLE	:= Demo lancee au demarrage
DEFINES		:= -DMESURE=$(MESURE) -DPORT_COLIS=5019 $(addprefix -DMESURE_PAGE=,$(PAGE)) $(addprefix -DMESURE_PROFIL=,$(PROFIL))
else ifeq ($(BANC),1)
NAME		:= takotakt-pieuvre-banc
GAME_TITLE	:= Pieuvre banc
GAME_SUBTITLE	:= Mesure du moteur
DEFINES		:= -DBANC
else ifeq ($(RADIO),1)
NAME		:= takotakt-pieuvre-radio
GAME_TITLE	:= Pieuvre radio
GAME_SUBTITLE	:= Essai : radio eteinte en veille
DEFINES		:= -DRADIO_ETEINTE
else ifeq ($(SAUTS),1)
NAME		:= takotakt-pieuvre-sauts
GAME_TITLE	:= Pieuvre sauts
GAME_SUBTITLE	:= Essai : aller et retour au Lab
DEFINES		:= -DESSAI_SAUTS
else
NAME		:= takotakt
GAME_TITLE	:= TakoTakt
GAME_SUBTITLE	:= Synth, chords, sequencer
endif
GAME_AUTHOR	:= BlocksDS
GAME_ICON	:= icon.gif

# Les sons de TakoTakt Lab : le lecteur de sample et le fichier .son.
DEFINES		+= -DSAMPLES

# Tout ../source, sauf le dessin du Lab (dessin.c) : celui d'ici est dans source/.
SOURCEDIRS	:= source
SOURCES_C	:= $(filter-out ../source/ds/dessin.c,$(shell find ../source -name '*.c'))

# Le son (maxmod) et le Wi-Fi (dswifi) tournent en partie sur l'ARM7 : il faut le cœur ARM7 qui a les deux.
ARM7ELF		:= $(BLOCKSDS)/sys/arm7/main_core/arm7_dswifi_maxmod.elf
LIBS		:= -ldswifi9 -lmm9 -lnds9
LIBDIRS		:= $(BLOCKSDS)/libs/dswifi $(BLOCKSDS)/libs/maxmod $(BLOCKSDS)/libs/libnds

# Un cran de plus, pour que les objets de ../source restent dans le dossier de cette ROM.
override BUILDDIR := build/$(NAME)/objets
include $(BLOCKSDS)/sys/default_makefiles/rom_arm9/Makefile

# Le make de macOS (3.81) prend la première règle qui convient (%.c) et non %.arm.c : il compilerait les .arm.c en Thumb. Le dernier
# -marm l'emporte sur le -mthumb des options communes.
$(BUILDDIR)/%.arm.c.o: CFLAGS += -marm -mlong-calls -mfp16-format=ieee
# (les sinus, les arcs, les racines : la moitié du temps en Thumb est dans leurs multiplications)
$(BUILDDIR)/source/trait/calcul.c.o: CFLAGS += -marm
$(ROM): $(GAME_ICON)

# L'interface au plus court (-Os) : 63 Ko de moins sur ui.c, et rien de ce qui coûte n'y est. Les dessins et les moments
# aussi : ce qu'un trait coûte est dans trait.arm.c, qui reste au plus vite.
$(BUILDDIR)/source/ui/%.c.o $(BUILDDIR)/source/outils/%.c.o $(BUILDDIR)/source/dessins/%.c.o $(BUILDDIR)/source/moments/%.c.o: CFLAGS += -Os
$(BUILDDIR)/source/ui/dessin.c.o: CFLAGS += -O2
# Du cœur et du matériel, ce qui ne travaille ni pour le son ni à chaque image : au plus court aussi (la place des instruments).
AU_PLUS_COURT	:= main coeur/sequenceur coeur/ensemble coeur/projet coeur/accords coeur/colis coeur/envoi coeur/fichier_son coeur/wav ds/stockage ds/samples ds/vers_atelier ds/autre_jeu coeur/rtpmidi ds/reseau
$(foreach f,$(AU_PLUS_COURT),$(BUILDDIR)/../source/$(f).c.o): CFLAGS += -Os

# La mémoire rapide des données (DTCM, 16 Ko) : 6 Ko pour les données au lieu de 4 (BlocksDS en prend 1,5 ; le son y met ses voix et
# ses tables les plus lues : RAPIDE, commun.h). La pile y garde 7,5 Ko : le calcul du son en prend 4 au plus profond (une voix à
# sample), par-dessus l'interface qui dessine. Au-delà, elle continue dans le haut de la mémoire principale, que le tas n'atteint pas :
# SAMPLES_OCTETS_MAX (sample.h) lui en laisse près d'un million d'octets.
LDFLAGS += -Wl,--defsym=__dtcm_data_size=6144
