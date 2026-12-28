BLOCKSDS	?= /opt/wonderful/thirdparty/blocksds/core
NAME		:= banc-trait
GAME_TITLE	:= Banc du trait
SOURCEDIRS	:= source
LIBS		:= -lnds9
LIBDIRS		:= $(BLOCKSDS)/libs/libnds
include $(BLOCKSDS)/sys/default_makefiles/rom_arm9/Makefile
$(BUILDDIR)/%.arm.c.o: CFLAGS += -marm -mlong-calls -O2
