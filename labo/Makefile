# TakoTakt Lab : la ROM, un éditeur de sons pour TakoTakt DS.
#
#   make -C labo                    crée labo/takotakt-lab.nds
#   open -a melonDS labo/takotakt-lab.nds
#   make -C labo CHARGE=1           takotakt-lab-charge.nds : un déroulé d'une minute et demie (chaque module, chaque
#                                   page), la charge du processeur écrite en bas de l'écran du haut
#   make -C labo CHARGE=2           takotakt-lab-charge2.nds : les pages d'une prise et les cuissons seulement (CHARGE=3 : les types qui jouent et les cuissons)
#   make -C labo SAUTS=1            takotakt-lab-sauts.nds : passe à TakoTakt DS toute seule (outils/sauts.sh)
#   outils/mesurer.sh labo/takotakt-lab-charge.nds      ses chiffres, lus dans un melonDS à part
#   make -C labo/essais             les essais sur le Mac, sans la DS
#   make -C labo clean
#
# Ce qu'elle compile : tout labo/source/ (un fichier ajouté sous ce dossier est
# pris tel quel, sans rien changer ici), le cœur de TakoTakt DS tel quel
# (../source/coeur, avec -DLABO -DSAMPLES -DNB_VOIX_MAX=32), et de ../source/ds
# le dessin, les images et le passage à l'autre ROM (dessin.c, images.c,
# autre_jeu.c). Pas de Wi-Fi.
#
# Ne pas mettre de commentaire « # » au bout des lignes de réglage : make
# garderait les espaces dans la valeur.

BLOCKSDS	?= /opt/wonderful/thirdparty/blocksds/core

# Chaque variante a sa ROM et son dossier build/ : les objets ne dépendent pas
# des options de compilation, une ROM commune garderait celle d'avant.
ifneq ($(filter 1 2 3,$(CHARGE)),)
NAME		:= takotakt-lab-charge$(filter 2 3,$(CHARGE))
GAME_SUBTITLE	:= CPU load
DEFINES		:= -DLABO_CHARGE=$(CHARGE)
else ifeq ($(SAUTS),1)
NAME		:= takotakt-lab-sauts
GAME_SUBTITLE	:= Test: back and forth
DEFINES		:= -DESSAI_SAUTS
else
NAME		:= takotakt-lab
GAME_SUBTITLE	:= Sound editor
endif
GAME_TITLE	:= TakoTakt Lab
GAME_AUTHOR	:= BlocksDS
GAME_ICON	:= icon.gif

# LABO : ce que le synthé ne fait que pour le Lab (la pile, le mouvement).
# SAMPLES : le lecteur de sample et le fichier .son. NB_VOIX_MAX=32 : les voix
# de l'iPhone, pour la pile ; en direct, le garde-fou garde ce qui tient.
DEFINES		+= -DLABO -DSAMPLES -DNB_VOIX_MAX=32

SOURCEDIRS	:= source ../source/coeur
SOURCES_C	:= ../source/ds/dessin.c ../source/ds/images.c ../source/ds/autre_jeu.c
# "labo.h", "modele/son.h", "moteur/moteur.h", "ui/kit.h", "ds/carte.h" ; puis
# de TakoTakt DS "coeur/synthe.h", "ds/dessin.h" (et les noms nus du cœur).
INCLUDEDIRS	:= source ../source ../source/coeur

# Le son (maxmod) tourne en partie sur l'ARM7. Celui de BlocksDS suffit, sauf
# pour choisir le gain du micro : si labo/arm7/ est là (fiche L04), c'est le
# sien que prend la ROM.
ifneq ($(wildcard arm7/Makefile),)
ARM7ELF		:= arm7/build/arm7.elf
else
ARM7ELF		:= $(BLOCKSDS)/sys/arm7/main_core/arm7_maxmod.elf
endif
LIBS		:= -lmm9 -lnds9
LIBDIRS		:= $(BLOCKSDS)/libs/maxmod \
		   $(BLOCKSDS)/libs/libnds

# Un cran de plus : les objets de ../source se rangeraient sinon dans build/source,
# commun à toutes les variantes, et la ROM ordinaire prendrait ceux de l'essai des
# sauts ou de la mesure compilés avant elle.
override BUILDDIR := build/$(NAME)/objets
include $(BLOCKSDS)/sys/default_makefiles/rom_arm9/Makefile

# Le make de macOS (3.81) prend la première règle qui convient (%.c) et non
# %.arm.c : les fichiers .arm.c seraient compilés en Thumb. On force le mode
# ARM (le dernier -marm l'emporte sur le -mthumb des options communes).
$(BUILDDIR)/%.arm.c.o: CFLAGS += -marm -mlong-calls -mfp16-format=ieee

# La ROM ne dépend d'elle-même que du programme : une icône ou un ARM7 changé
# seul ne la referait pas.
$(ROM): $(GAME_ICON) $(ARM7ELF)

arm7/build/arm7.elf: $(wildcard arm7/source/*) $(wildcard arm7/*.h) arm7/Makefile
	$(MAKE) -C arm7

# La liste des sources : un fichier retiré ou ajouté refait le programme (qui
# sinon garderait ce qu'il définissait), et moteur.c, qui branche ses prises
# d'après les fichiers présents (__has_include).
LISTE		:= $(BUILDDIR).sources
$(shell mkdir -p $(dir $(LISTE)); echo "$(SOURCES_C)" | cmp -s - $(LISTE) || echo "$(SOURCES_C)" > $(LISTE))
$(ELF) $(BUILDDIR)/source/moteur/moteur.c.o: $(LISTE)

# La mémoire rapide des données (DTCM, 16 Ko) : 6 Ko pour les données, comme
# TakoTakt DS (BlocksDS en prend 1,5 ; le synthé y met ses tables les plus
# lues : RAPIDE, commun.h). Les 32 voix du Lab n'y tiennent pas (17 Ko) : sous
# LABO, le cœur les range dans la mémoire principale (fiche L05). La pile garde
# le reste, et au-delà continue sans dégât dans la mémoire principale.
LDFLAGS += -Wl,--defsym=__dtcm_data_size=6144
