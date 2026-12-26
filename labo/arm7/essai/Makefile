# Le micro, essayé seul sur la console : takotakt-micro.nds, avant que le Lab
# ait sa page Record. Un écran de texte (source/main.c).
#
#   make -C labo/arm7/essai               avec l'ARM7 du Lab
#   make -C labo/arm7/essai BLOCKS=1      takotakt-micro-blocks.nds, avec celui
#                                         de BlocksDS, pour comparer (gain
#                                         fixe ; une prise au stylet y perd
#                                         des échantillons)

BLOCKSDS	?= /opt/wonderful/thirdparty/blocksds/core

ifeq ($(BLOCKS),1)
NAME		:= takotakt-micro-blocks
GAME_SUBTITLE	:= Essai du micro, ARM7 de BlocksDS
ARM7ELF		:= $(BLOCKSDS)/sys/arm7/main_core/arm7_maxmod.elf
else
NAME		:= takotakt-micro
GAME_SUBTITLE	:= Essai du micro
ARM7ELF		:= ../build/arm7.elf
endif
GAME_TITLE	:= TakoTakt Lab
GAME_AUTHOR	:= BlocksDS
CFLAGS		:= -Wextra

include $(BLOCKSDS)/sys/default_makefiles/rom_arm9/Makefile

$(ROM): $(ARM7ELF)

../build/arm7.elf: ../source/main.c ../commandes.h ../Makefile
	@$(MAKE) --no-print-directory -C ..
