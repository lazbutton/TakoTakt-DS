# L'ARM7 de TakoTakt Lab : celui de BlocksDS avec maxmod, le gain du micro et
# le stylet qui ne le gêne pas en plus (source/main.c).
#
#   make -C labo/arm7            build/arm7.elf
#   make -C labo/arm7/essai      la ROM d'essai du micro, qui le prend
#
# La ROM du Lab le prend à la place d'arm7_maxmod.elf :
#   ARM7ELF := arm7/build/arm7.elf

BLOCKSDS	?= /opt/wonderful/thirdparty/blocksds/core

SOURCEDIRS	:= source
LIBS		:= -lmm7 -lnds7
LIBDIRS		:= $(BLOCKSDS)/libs/maxmod $(BLOCKSDS)/libs/libnds
CFLAGS		:= -Wextra

include $(BLOCKSDS)/sys/default_makefiles/rom_arm9arm7/Makefile.arm7
