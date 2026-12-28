# Le banc du crayon : ce que coûte la nouvelle interface sur la puce de la DS.
#
#   make -C pieuvre/banc               banc-crayon.nds
#   make -C pieuvre/banc RAPIDE=1      banc-crayon-rapide.nds : le cœur du trait dans la mémoire rapide du code (pour savoir ;
#                                      le jeu ne la prend pas, elle est au son)
#   make -C pieuvre/banc CRAYON=1      banc-crayon-seul.nds : sans les dessins des pages, ce que coûtent les traits et les lettres
#   make -C pieuvre/banc PROFIL=1      banc-crayon-profil.nds : où passe le temps de tous les dessins (outils/profil.sh banc) ; SEUL=env :
#                                      ceux d'une fiche (banc_env)
#   outils/mesurer.sh pieuvre/banc/banc-crayon.nds      lire ses chiffres (sous le verrou des apps)
BLOCKSDS	?= /opt/wonderful/thirdparty/blocksds/core

ifeq ($(RAPIDE),1)
NAME		:= banc-crayon-rapide
DEFINES		:= -DRAPIDE
else ifeq ($(CRAYON),1)
NAME		:= banc-crayon-seul
DEFINES		:= -DCRAYON_SEUL
else ifeq ($(PROFIL),1)
NAME		:= banc-crayon-profil
DEFINES		:= -DMESURE_PROFIL=1 $(addprefix -DSEUL=banc_,$(SEUL))
else
NAME		:= banc-crayon
endif
GAME_TITLE	:= Banc du crayon
SOURCEDIRS	:= ../source/trait ../source/dessins ../source/moments source
INCLUDEDIRS	:= build/donnees
LIBS		:= -lnds9
LIBDIRS		:= $(BLOCKSDS)/libs/libnds

# Les six pages que mesurait le banc d'avant (maquette/banc-trait), avec les mêmes traits : pour comparer.
DONNEES		:= build/donnees/donnees.h
$(shell [ -f $(DONNEES) ] || { mkdir -p build/donnees && node ../maquette/banc-trait/exporter.mjs > /dev/null && mv ../maquette/banc-trait/source/donnees.h $(DONNEES); })

# Les sources sont dans un autre dossier : un cran de plus, pour que les objets des deux ROM ne se mêlent pas.
override BUILDDIR := build/$(NAME)/objets
include $(BLOCKSDS)/sys/default_makefiles/rom_arm9/Makefile
# (comme dans la ROM : ../Makefile)
$(BUILDDIR)/../source/dessins/%.c.o $(BUILDDIR)/../source/moments/%.c.o: CFLAGS += -Os
$(BUILDDIR)/%.arm.c.o: CFLAGS += -marm -mlong-calls -O2
$(BUILDDIR)/../source/trait/calcul.c.o: CFLAGS += -marm

# Aucune virgule flottante dans le crayon ni dans les dessins : ni float ni double, à l'exécution.
all: sans_virgule
sans_virgule: $(ROM)
	@if $(PREFIX)nm $$(find $(BUILDDIR)/.. -name '*.o' | grep -v '/main.c.o') | grep -E ' U __aeabi_([fd]|i2[fd]|ui2[fd]|u?l2[fd])'; then echo "De la virgule flottante reste dans le crayon ou dans un dessin."; exit 1; fi
.PHONY: sans_virgule
ifeq ($(PROFIL),1)
$(BUILDDIR)/%.o: CFLAGS += -g
endif
