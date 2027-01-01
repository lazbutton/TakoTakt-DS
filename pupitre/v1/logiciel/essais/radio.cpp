// La tâche radio de la carte (pupitre/src/puce/radio.cpp, telle quelle), sur le Mac : une fausse puce, une fausse box, le temps
// simulé. Ce que ça ne dit pas : si la vraie puce fait ce que cette fausse croit. make radio && ./radio
#include "fausse_puce/fausse_puce.h"
#include "../pupitre/src/puce/puce.h"
#include <condition_variable>
#include <functional>
#include <mutex>
#include <thread>
#include <vector>

static int controles, echecs;
#define VRAI(c, ...) do { controles++; if (!(c)) { echecs++; printf("  ÉCHEC l.%d (%u ms) : ", __LINE__, millis()); printf(__VA_ARGS__); printf("\n"); } } while (0)

// --- Le temps et les tâches : un seul fil avance, celui qu'on réveille
struct Tache { std::condition_variable c; bool a_toi = false; uint32_t reveil = 0; File *file = nullptr; }; static std::mutex verrou_; static std::condition_variable retour; static std::vector<Tache *> taches; static thread_local Tache *moi_ = nullptr; static uint32_t T = 1000; static bool rendu_;
uint32_t millis() { return T; } uint32_t micros() { return T * 1000; }
static void dormir() { std::unique_lock<std::mutex> l(verrou_); rendu_ = true; retour.notify_one(); moi_->c.wait(l, [] { return moi_->a_toi; }); moi_->a_toi = false; }
void vTaskDelay(TickType_t t) { moi_->reveil = T + (t ? t : 1); moi_->file = nullptr; dormir(); }
int xTaskCreatePinnedToCore(void (*f)(void *), const char *, int, void *a, int, void *, int) { Tache *t = new Tache; t->reveil = T; taches.push_back(t); std::thread([=] { moi_ = t; { std::unique_lock<std::mutex> l(verrou_); t->c.wait(l, [=] { return t->a_toi; }); t->a_toi = false; } f(a); }).detach(); return 1; }
QueueHandle_t xQueueCreate(unsigned max, unsigned l) { return new File{ l, max, {} }; }
int xQueueSend(QueueHandle_t q, const void *o, TickType_t) { if (q->d.size() >= q->max) return pdFALSE; q->d.emplace_back((const char *)o, q->l); return pdTRUE; }
int xQueueReceive(QueueHandle_t q, void *o, TickType_t t) { if (q->d.empty()) { moi_->reveil = T + t; moi_->file = q; dormir(); moi_->file = nullptr; } if (q->d.empty()) return pdFALSE; memcpy(o, q->d.front().data(), q->l); q->d.pop_front(); return pdTRUE; }
static std::multimap<uint32_t, std::function<void()>> plus_tard;
static void avancer(uint32_t ms) { for (const uint32_t fin = T + ms; T < fin; T++) { while (!plus_tard.empty() && plus_tard.begin()->first <= T) { auto f = plus_tard.begin()->second; plus_tard.erase(plus_tard.begin()); f(); } for (Tache *t : taches) if ((int32_t)(T - t->reveil) >= 0 || (t->file && !t->file->d.empty())) { std::unique_lock<std::mutex> l(verrou_); rendu_ = false; t->a_toi = true; t->c.notify_one(); retour.wait(l, [] { return rendu_; }); } } }
static bool jusqu_a(uint32_t ms, const std::function<bool()> &f) { for (uint32_t k = 0; k < ms; k += 20) { if (f()) return true; avancer(20); } return f(); }

// --- La box : son nom, son mot de passe, son canal ; là ou pas, atteignable ou pas
static struct { bool la = false, faible = false; std::string nom = "Chez moi é", passe = "un mot de passe"; int canal = 6; } box;
// --- La puce
std::map<std::string, std::string> Preferences::tout; const char *const WIFI_EVENT = "WIFI"; static void (*dire_)(void *, esp_event_base_t, int32_t, void *); static wifi_mode_t mode; static bool allumee, jointe, essaie; static wifi_config_t c_ap, c_sta; static esp_err_t (*rx[2])(void *, uint16_t, void *); static int vus, connexions, coupures, puissance, tampons, essai_n; static std::vector<std::pair<int, std::string>> parti; static std::vector<int> renvoyes;
static bool lien; static int liens; pont_t pont; void prendre() {} void rendre() {} void cable_lien(bool o) { if (o != lien) liens++; lien = o; } static std::vector<std::string> au_cable; void cable_envoyer(const uint8_t *t, int n) { au_cable.emplace_back((const char *)t, (size_t)n); }
static void evenement_(int quoi, const void *d) { static char b[64]; memset(b, 0, sizeof(b)); if (d) memcpy(b, d, 16); dire_(nullptr, WIFI_EVENT, quoi, b); }
static void perdre(int raison) { jointe = essaie = false; const wifi_event_sta_disconnected_t e = { raison }; char b[16] = { 0 }; memcpy(b, &e, sizeof(e)); evenement_(WIFI_EVENT_STA_DISCONNECTED, b); }
esp_err_t esp_event_loop_create_default() { return ESP_OK; } esp_err_t esp_event_handler_register(esp_event_base_t, int32_t, void (*f)(void *, esp_event_base_t, int32_t, void *), void *) { dire_ = f; return ESP_OK; }
esp_err_t esp_read_mac(uint8_t *m, int quoi) { const uint8_t a[6] = { (uint8_t)(quoi ? 0x9E : 0x9C), 0x11, 0x22, 0x33, 0x44, 0x55 }; memcpy(m, a, 6); return ESP_OK; }
esp_err_t esp_wifi_init(const wifi_init_config_t *) { return ESP_OK; } esp_err_t esp_wifi_set_storage(int) { return ESP_OK; } esp_err_t esp_wifi_set_protocol(wifi_interface_t, uint8_t) { return ESP_OK; } esp_err_t esp_wifi_set_bandwidth(wifi_interface_t, int) { return ESP_OK; } esp_err_t esp_wifi_set_ps(int) { return ESP_OK; } esp_err_t esp_wifi_set_max_tx_power(int8_t p) { puissance = p; return ESP_OK; }
esp_err_t esp_wifi_set_mode(wifi_mode_t m) { const bool ap = !(mode & 2) && (m & 2); if ((mode & 1) && !(m & 1) && jointe) perdre(8); mode = m; if (allumee && ap) evenement_(WIFI_EVENT_AP_START, nullptr); return ESP_OK; }
esp_err_t esp_wifi_set_config(wifi_interface_t i, wifi_config_t *c) { if (!(mode & (i == WIFI_IF_AP ? 2 : 1))) return ESP_FAIL; if (i == WIFI_IF_STA) { const size_t l = strnlen((char *)c->sta.password, 64); if (l && l < 8) return ESP_ERR_WIFI_PASSWORD; c_sta = *c; } else c_ap = *c; return ESP_OK; }
esp_err_t esp_wifi_start() { allumee = true; if (mode & 2) evenement_(WIFI_EVENT_AP_START, nullptr); return ESP_OK; }
esp_err_t esp_wifi_stop() { if (allumee && (mode & 2)) coupures++; allumee = false; essai_n++; if (jointe || essaie) perdre(8); return ESP_OK; }
esp_err_t esp_wifi_connect() { if (!allumee || !(mode & 1)) return ESP_FAIL; if (essaie) return ESP_ERR_WIFI_CONN; connexions++; essaie = true; const int n = ++essai_n; plus_tard.emplace(T + 2200, [n] { if (n != essai_n) return; const std::string nom((char *)c_sta.sta.ssid, strnlen((char *)c_sta.sta.ssid, 32)), passe((char *)c_sta.sta.password, strnlen((char *)c_sta.sta.password, 64)); if (!box.la || nom != box.nom) return perdre(WIFI_REASON_NO_AP_FOUND); if (box.faible) return perdre(2); if (passe != box.passe) { plus_tard.emplace(T + 3000, [n] { if (n == essai_n) perdre(WIFI_REASON_4WAY_HANDSHAKE_TIMEOUT); }); return; } essaie = false; jointe = true; evenement_(WIFI_EVENT_STA_CONNECTED, nullptr); }); return ESP_OK; }
esp_err_t esp_wifi_disconnect() { essai_n++; if (jointe || essaie) perdre(8); return ESP_OK; } esp_err_t esp_wifi_deauth_sta(uint16_t aid) { renvoyes.push_back(aid); return ESP_OK; }
esp_err_t esp_wifi_scan_start(const wifi_scan_config_t *c, bool) { if (!allumee || !(mode & 1) || essaie) return ESP_FAIL; vTaskDelay(1300); vus = !c->ssid ? 0 : box.la && box.nom == (char *)c->ssid; return ESP_OK; } esp_err_t esp_wifi_scan_get_ap_num(uint16_t *n) { *n = (uint16_t)vus; return ESP_OK; } esp_err_t esp_wifi_scan_get_ap_records(uint16_t *n, wifi_ap_record_t *) { *n = 0; return ESP_OK; } esp_err_t esp_wifi_clear_ap_list() { vus = 0; return ESP_OK; }
esp_err_t esp_wifi_sta_get_ap_info(wifi_ap_record_t *i) { if (!jointe) return ESP_FAIL; i->primary = (uint8_t)box.canal; i->rssi = -51; return ESP_OK; }
extern "C" { int esp_wifi_internal_tx(wifi_interface_t i, void *t, uint16_t n) { parti.emplace_back(i, std::string((char *)t, n)); return 0; } esp_err_t esp_wifi_internal_reg_rxcb(wifi_interface_t i, esp_err_t (*f)(void *, uint16_t, void *)) { rx[i] = f; return ESP_OK; } void esp_wifi_internal_free_rx_buffer(void *b) { tampons--; free(b); } esp_err_t esp_wifi_internal_set_sta_ip() { return ESP_OK; } }
static bool arrive(wifi_interface_t i, const uint8_t *t, int n) { if (!rx[i]) return false; void *b = malloc((size_t)n); memcpy(b, t, (size_t)n); tampons++; rx[i](b, (uint16_t)n, b); return true; }

static bool en_l_air() { return allumee && (mode & 2) && !strcmp((char *)c_ap.ap.ssid, "Pupitre") && radio_etat() == RADIO_ALLUMEE; }
static bool par_maison() { return en_l_air() && radio_maison_etat() == MAISON_RELIEE && pont.maison && !lien && jointe; }
static bool par_cable_() { return en_l_air() && !pont.maison && lien; }
static const uint8_t DS[6] = { 0x00, 0x1B, 0xEA, 1, 2, 3 };
static void la_ds(bool vient) { if (vient) { wifi_event_ap_staconnected_t e = {}; memcpy(e.mac, DS, 6); e.aid = 1; evenement_(WIFI_EVENT_AP_STACONNECTED, &e); } else { wifi_event_ap_stadisconnected_t e = {}; memcpy(e.mac, DS, 6); e.aid = 1; e.reason = 8; evenement_(WIFI_EVENT_AP_STADISCONNECTED, &e); } }

int main()
{
    uint8_t moi[6]; esp_read_mac(moi, ESP_MAC_WIFI_SOFTAP); pont_init(&pont, moi, NULL, 0);
    // une carte neuve : pas de maison, le câble ; elle démarre comme avant
    radio_init(moi); radio_vouloir(true, false, false); VRAI(jusqu_a(4000, par_cable_), "le réseau d'ici"); VRAI(mode == WIFI_MODE_AP && radio_maison_etat() == MAISON_SANS && radio_canal() == 11 && puissance == 52 && !connexions, "pas de maison : comme avant");
    avancer(300000); VRAI(par_cable_() && !coupures && !connexions, "cinq minutes sans bouger");
    // son nom et son mot de passe : elle rejoint la box, « Pupitre » passe sur son canal, le câble se tait
    box.la = true; radio_maison(box.nom.c_str(), box.passe.c_str()); VRAI(radio_maison_etat() == MAISON_CHERCHE, "elle cherche"); uint32_t t = T; VRAI(jusqu_a(20000, par_maison), "reliée"); printf("  reliée en %u ms\n", T - t); VRAI(mode == WIFI_MODE_APSTA && radio_canal() == 6 && c_ap.ap.channel == 6 && c_ap.ap.authmode == WIFI_AUTH_OPEN && radio_maison_signal() == -51 && puissance == 64, "sur le canal de la box"); VRAI(Preferences::tout.count("maison/nom") && Preferences::tout["maison/passe"] == box.passe, "gardé dans la carte");
    // une trame de la DS part chez la box, sa réponse revient dans l'air, rien au câble
    la_ds(true); avancer(50); pont_accepter(&pont, pont_frappe(&pont, true), T); avancer(50); VRAI(renvoyes.empty(), "une DS n'est pas renvoyée en entrant"); parti.clear();
    uint8_t q[42] = { 255, 255, 255, 255, 255, 255 }; memcpy(q + 6, DS, 6); const uint8_t A[10] = { 8, 6, 0, 1, 8, 0, 6, 4, 0, 1 }; memcpy(q + 12, A, 10); memcpy(q + 22, DS, 6); const uint8_t ip_ds[4] = { 192, 168, 1, 77 }, ip_mac[4] = { 192, 168, 1, 50 }; memcpy(q + 28, ip_ds, 4); memcpy(q + 38, ip_mac, 4); arrive(WIFI_IF_AP, q, 42); avancer(10);
    VRAI(parti.size() >= 1 && parti[0].first == WIFI_IF_STA && (uint8_t)parti[0].second[6] == 0x9C && au_cable.empty(), "chez la box, en notre nom"); parti.clear(); uint8_t z[42]; memcpy(z, q, 42); const uint8_t MW[6] = { 0x3C, 6, 0x30, 5, 5, 5 }, MM[6] = { 0x9C, 0x11, 0x22, 0x33, 0x44, 0x55 }; memcpy(z, MM, 6); memcpy(z + 6, MW, 6); z[21] = 2; memcpy(z + 22, MW, 6); memcpy(z + 28, ip_mac, 4); memcpy(z + 32, MM, 6); memcpy(z + 38, ip_ds, 4); arrive(WIFI_IF_STA, z, 42); avancer(3); bool lui = false; for (auto &p : parti) lui = lui || (p.first == WIFI_IF_AP && !memcmp(p.second.data(), DS, 6) && !memcmp(p.second.data() + 6, MW, 6)); VRAI(lui, "et retour à la DS"); parti.clear(); avancer(3000); int questions = 0; for (auto &p : parti) questions += p.first == WIFI_IF_AP && p.second[13] == 6; VRAI(questions >= 3 && questions <= 8, "elle est tenue éveillée : %d", questions); VRAI(tampons == 0, "chaque trame est rendue à la puce : %d", tampons);
    // la box s'éteint dix secondes : « Pupitre » ne bouge pas, la DS non plus ; elle revient sur un autre canal
    int c0 = coupures; box.la = false; perdre(WIFI_REASON_BEACON_TIMEOUT); avancer(10000); VRAI(en_l_air() && radio_maison_etat() == MAISON_CHERCHE && pont.maison && !lien, "perdue : on la rappelle"); box.la = true; box.canal = 1; VRAI(jusqu_a(12000, par_maison) && coupures == c0 && radio_canal() == 1, "retrouvée sans rien couper"); VRAI(pont.presents[0].pris, "la DS est restée");
    // pour de bon : après trois quarts de minute, comme sans maison, par le câble
    box.la = false; perdre(WIFI_REASON_BEACON_TIMEOUT); t = T; VRAI(jusqu_a(80000, par_cable_), "la maison perdue : par le câble"); printf("  par le câble après %u s\n", (T - t) / 1000); VRAI(radio_maison_etat() == MAISON_ABSENTE && mode == WIFI_MODE_APSTA && puissance == 52, "absente, mais on la cherchera");
    // elle revient ; tant que la DS est là on ne dérange personne, puis on y retourne tout seul
    la_ds(true); box.la = true; c0 = coupures; avancer(600000); VRAI(par_cable_() && coupures == c0, "la DS joue : on ne bouge pas"); la_ds(false); t = T; VRAI(jusqu_a(400000, par_maison), "la maison revenue"); printf("  retrouvée %u s après le départ de la DS\n", (T - t) / 1000);
    // un mauvais mot de passe : dit comme tel, et on n'insiste pas
    radio_maison(box.nom.c_str(), "pas le bon"); VRAI(jusqu_a(60000, [] { return radio_maison_etat() == MAISON_REFUSEE; }) && jusqu_a(5000, par_cable_), "mot de passe refusé"); c0 = connexions; avancer(1200000); VRAI(par_cable_() && connexions == c0, "on n'insiste pas"); radio_maison(box.nom.c_str(), "court"); VRAI(jusqu_a(9000, [] { return radio_maison_etat() == MAISON_REFUSEE; }), "trop court"); radio_maison("Pas ma box", "un mot de passe"); VRAI(jusqu_a(30000, [] { return radio_maison_etat() == MAISON_ABSENTE; }), "un autre nom : absente");
    // trop loin : absente, pas « refusée » ; vue mais jamais jointe, on essaie de moins en moins
    box.faible = true; radio_maison(box.nom.c_str(), box.passe.c_str()); VRAI(jusqu_a(30000, [] { return radio_maison_etat() == MAISON_ABSENTE; }), "trop loin n'est pas un mauvais mot de passe"); jusqu_a(5000, par_cable_); c0 = coupures; avancer(3600000); VRAI(coupures - c0 >= 3 && coupures - c0 <= 7, "en une heure, « Pupitre » coupé %d fois", coupures - c0); box.faible = false; VRAI(jusqu_a(1200000, par_maison), "plus près : reliée");
    // deux mots de passe coup sur coup : le dernier compte
    radio_maison(box.nom.c_str(), "le premier"); avancer(1500); radio_maison(box.nom.c_str(), box.passe.c_str()); VRAI(jusqu_a(30000, par_maison), "le dernier compte");
    // le câble, à la demande ; et retour
    radio_vouloir(true, false, true); VRAI(jusqu_a(5000, par_cable_) && radio_maison_etat() == MAISON_SANS && mode == WIFI_MODE_AP, "par le câble, à la demande"); c0 = connexions; avancer(400000); VRAI(par_cable_() && connexions == c0, "et on y reste"); radio_vouloir(true, false, false); VRAI(jusqu_a(20000, par_maison), "retour à la maison");
    // éteint, rallumé ; le courant qui manque ; redémarrée avec la maison en mémoire
    radio_vouloir(false, false, false); avancer(500); VRAI(!allumee && radio_etat() == RADIO_ETEINTE && radio_maison_etat() == MAISON_SANS && !lien, "éteint"); radio_vouloir(true, false, false); VRAI(jusqu_a(20000, par_maison), "rallumé"); radio_vouloir(true, true, false); avancer(500); VRAI(!allumee && radio_etat() == RADIO_FATIGUEE, "le courant manque"); radio_vouloir(true, false, false); VRAI(jusqu_a(20000, par_maison), "et revient");
    // oubliée : il n'en reste rien
    radio_maison("", ""); VRAI(jusqu_a(5000, par_cable_) && radio_maison_etat() == MAISON_SANS && !Preferences::tout.count("maison/nom") && !Preferences::tout.count("maison/passe"), "oubliée"); avancer(300000); VRAI(par_cable_() && mode == WIFI_MODE_AP, "comme une carte neuve");
    printf("%d contrôles, %d échec%s\n", controles, echecs, echecs > 1 ? "s" : ""); fflush(stdout); _Exit(echecs != 0);
}
