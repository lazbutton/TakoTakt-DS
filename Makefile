# TakoTakt DS : la ROM.
#
#   make                        crée takotakt.nds
#   open -a melonDS takotakt.nds
#   make -C essais              essais du cœur sur le Mac ; make -C pieuvre/essais : ceux de l'interface
#   make clean
#
# La ROM se compile dans pieuvre/, où est son interface (pieuvre/Makefile) : ce fichier la demande là-bas et la pose ici, sous le
# nom qu'attendent les outils. Les variantes, chacune sa ROM :
#
# make BANC=1 : takotakt-banc.nds, le banc du moteur (source/ds/banc.c).
# make MESURE=1 : takotakt-mesure1.nds, la démo en un seul instrument lancée
# au démarrage, la page Réglages ouverte (mesure du processeur) ; MESURE=2 :
# takotakt-mesure2.nds, la démo telle quelle (PAGE=… : une autre page,
# takotakt-mesure2-page….nds) ; MESURE=3 : takotakt-mesure3.nds,
# la démo sans son ici, comme quand un miroir la joue (Réglages › Ensemble ›
# Son ici éteint) ; MESURE=4 : takotakt-mesure4.nds, le projet en cours de la
# carte (CARTE=<dossier> outils/mesurer.sh takotakt-mesure4.nds : celle d'un
# iPhone, ses samples compris) ; MESURE=5 : takotakt-mesure5.nds, le même,
# envoyé à l'Atelier par le Wi-Fi de melonDS (l'app en essai, ATELIER_WIFI=5019,
# doit l'attendre) ; MESURE=6 : takotakt-mesure6.nds, qui attend un morceau de
# l'Atelier (mac/app/outils/envoyer.ts).
# make RADIO=1 : la ROM d'essai takotakt-radio.nds, où la veille du Wi-Fi
# éteint aussi la radio (voir reseau.c).
# make SAUTS=1 : takotakt-sauts.nds, la ROM d'essai qui passe au Lab toute
# seule, et le Lab de même (make -C labo SAUTS=1) : outils/sauts.sh.
ifeq ($(BANC),1)
VARIANTE	:= -banc
else ifneq ($(MESURE),)
VARIANTE	:= -mesure$(MESURE)$(addprefix -page,$(PAGE))
else ifeq ($(RADIO),1)
VARIANTE	:= -radio
else ifeq ($(SAUTS),1)
VARIANTE	:= -sauts
endif
ROM		:= takotakt$(VARIANTE).nds
LA_BAS		:= pieuvre/takotakt$(addprefix -pieuvre,$(VARIANTE)).nds

# (les options passent d'elles-mêmes à l'autre make)
all:
	@$(MAKE) -C pieuvre
	@cmp -s $(LA_BAS) $(ROM) || cp $(LA_BAS) $(ROM)

clean:
	@$(MAKE) -C pieuvre clean
	rm -f takotakt*.nds

.PHONY: all clean
