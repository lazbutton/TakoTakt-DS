# TakoTakt DS pour la 3DS : takotakt.3dsx, à la racine du dépôt.
#
#   outils/trois_ds.sh      compile dans l'image Docker de devkitPro
#   make -C 3ds             avec devkitARM et libctru installés (DEVKITPRO)

ifeq ($(strip $(DEVKITPRO)),)
$(error DEVKITPRO manque : passer par outils/trois_ds.sh)
endif

RACINE	:= ..
# MESURE=1 : takotakt-mesure.3dsx, la charge du processeur (console.c).
ifeq ($(MESURE),1)
SORTIE	:= $(RACINE)/takotakt-mesure
OBJETS	:= $(RACINE)/build/3ds-mesure
OPTIONS	:= -DMESURE
else
SORTIE	:= $(RACINE)/takotakt
OBJETS	:= $(RACINE)/build/3ds
endif
CTRULIB	:= $(DEVKITPRO)/libctru
OUTILS	:= $(DEVKITPRO)/tools/bin
CC	:= $(DEVKITPRO)/devkitARM/bin/arm-none-eabi-gcc

SOURCES	:= $(wildcard source/*.c) $(wildcard $(RACINE)/source/coeur/*.c) \
	   $(addprefix $(RACINE)/source/ds/,ui.c dessin.c images.c samples.c stockage.c vers_atelier.c autre_jeu.c) \
	   $(RACINE)/ios/TakoTaktDS/reseau_iphone.c
OBJ	:= $(addprefix $(OBJETS)/,$(notdir $(SOURCES:.c=.o)))
# source/ d'abord : l'iPhone a aussi un console.c et un son.c.
vpath %.c source $(RACINE)/source/coeur $(RACINE)/source/ds $(RACINE)/ios/TakoTaktDS

# 32 voix : le processeur au maximum, comme sur l'iPhone.
ARCH	:= -march=armv6k -mtune=mpcore -mfloat-abi=hard -mtp=soft
CFLAGS	:= -std=gnu11 -O2 -g -Wall -Wextra -mfp16-format=ieee -mword-relocations -ffunction-sections -fdata-sections \
	   $(ARCH) -D__3DS__ -DNB_VOIX_MAX=32 -DSAMPLES $(OPTIONS) -I$(CTRULIB)/include -I$(RACINE)/essais/hote \
	   -MMD -MP
LDFLAGS	:= -specs=3dsx.specs $(ARCH) -g -Wl,--gc-sections -L$(CTRULIB)/lib -lctru -lm

$(SORTIE).3dsx: $(OBJETS)/takotakt.elf $(OBJETS)/takotakt.smdh
	$(OUTILS)/3dsxtool $< $@ --smdh=$(OBJETS)/takotakt.smdh

$(OBJETS)/takotakt.elf: $(OBJ)
	$(CC) $^ $(LDFLAGS) -o $@

$(OBJETS)/takotakt.smdh: icone.png Makefile
	@mkdir -p $(OBJETS)
	$(OUTILS)/smdhtool --create "TakoTakt" "Synthé, accords, séquenceur" "TakoTakt" icone.png $@

# console.h de la 3DS, pris avant celui de l'iPhone (même garde CONSOLE_H).
$(OBJETS)/reseau_iphone.o: CFLAGS += -include source/console.h

$(OBJETS)/%.o: %.c Makefile
	@mkdir -p $(OBJETS)
	$(CC) $(CFLAGS) -c $< -o $@

clean:
	rm -rf $(OBJETS) $(SORTIE).3dsx

-include $(OBJ:.o=.d)

.PHONY: clean
