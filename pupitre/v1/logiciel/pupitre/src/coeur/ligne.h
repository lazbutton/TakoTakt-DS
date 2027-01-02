// La ligne vers la DS : la DS appelle toujours le Mac, à l'adresse que ses réglages gardent. Quand le Mac n'est pas là, la carte
// décroche à sa place, à cette même adresse. La DS n'a donc rien de neuf à régler, et elle retrouve le Mac dès qu'il revient.
//
// Surtout, la carte n'appelle jamais la DS : une DS qu'on invite garde l'adresse de qui l'a invitée, et oublierait celle du Mac.
//
// Qui décroche ?
//   - l'app du Mac est là (pages.h) : jamais la carte. Tout est comme sans elle ;
//   - personne n'a cette adresse : la carte, au premier appel ;
//   - quelqu'un l'a peut-être (le Mac sur le câble, ou à la maison) : la carte, s'il laisse deux appels sans réponse.
// Le Mac arrive pendant que la carte tient la ligne : elle raccroche, la DS rappelle cinq secondes après, et c'est à lui d'abord.
//
// Pour qu'une DS appelle une adresse que personne n'a, il faut encore que quelqu'un dise « c'est moi » (ARP), ou, si l'adresse est d'un
// autre réseau, qu'elle ait une passerelle (pont.c, repondre_dhcp) : la carte, dans les deux cas.
#ifndef LIGNE_H
#define LIGNE_H
#include <stdbool.h>
#include <stdint.h>
#include "session.h"
#include "son.h"
#ifdef __cplusplus
extern "C" {
#endif

#define LIGNE_TRAME 128             // la plus longue trame que fait ligne_tic
typedef struct
{
    session_t s;
    dits_t dits;                    // ce que la DS a dit depuis le dernier ligne_tic
    bool app, cable;                // dits par le programme : l'app du Mac est là ; un ordinateur a reconnu la prise
    // avec qui on parle : la DS, l'adresse et les deux ports qu'elle appelle
    uint8_t ds[6], elle[4], appelee[4];
    uint16_t ports[2];
    uint32_t ouverte_ms;
    uint32_t vues;                  // les ouvertures dont son_t a été prévenu
    bool quelqu_un;                 // l'adresse appelée a quelqu'un, et on tient la ligne quand même : il ne répond pas
    // l'appel en cours
    uint32_t jeton, appel_ms, entendu_ms;   // entendu : un autre que nous répond à la DS
    uint8_t appels;
    bool raccrocher;                // dire à la DS qu'on n'est plus là
    uint32_t raccroche_ms, rendue_ms;
    // à la maison : ce que la DS cherche ; le Mac, son adresse radio, et quand on l'a entendu
    uint8_t cherchee[4], cherchee_fois, sienne[6];
    uint32_t cherchee_ms, maison_ms, sonde_ms;
} ligne_t;

struct pont;
void ligne_init(ligne_t *l, const uint8_t moi[6]);
static inline bool ligne_ouverte(const ligne_t *l) { return l->s.etat == SESSION_OUVERTE; }
/** Une trame d'une DS entrée, avant que le pont n'en décide ; vrai : elle est pour nous, elle ne va nulle part ailleurs (*nr : notre réponse, dans `r`). */
bool ligne_de_la_ds(struct pont *p, const uint8_t *t, int n, uint32_t ms, uint8_t *r, int *nr);
/** Une trame de n'importe qui d'autre : le Mac répond-il ? */
void ligne_des_autres(struct pont *p, const uint8_t *t, int n, uint32_t ms);
/** À appeler sans cesse : une trame à envoyer dans l'air (0 : rien), LIGNE_TRAME octets au plus. */
int ligne_tic(struct pont *p, son_t *son, uint32_t ms, uint8_t *t);
/** À la maison, tant que la carte tient la ligne : « où est le Mac ? », à envoyer chez la box (0 : rien). */
int ligne_sonder(struct pont *p, uint32_t ms, uint8_t *t);

#ifdef __cplusplus
}
#endif
#endif
