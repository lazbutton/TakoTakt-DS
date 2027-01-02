// Le réseau ouvert « Pupitre », et la box de la maison si la carte la connaît. Le Wi-Fi d'Espressif est pris au ras des trames,
// sans sa pile réseau : le pont (coeur/pont.c) donne les adresses et décide de ce qui passe. La maison d'abord ; sans elle, le câble.
#include <Arduino.h>
#include <Preferences.h>
#include <esp_event.h>
#include <esp_mac.h>
#include <esp_wifi.h>
#include <freertos/queue.h>
#include <math.h>
#include "puce.h"
extern "C" {
#include "esp_private/wifi.h"
}

typedef struct { void *trame, *tampon; uint16_t n; uint8_t cote; } recue_t;
static QueueHandle_t arrivees;
static volatile bool voulue, fatiguee, par_cable;
static volatile uint8_t etat = RADIO_ETEINTE;
static volatile int canal;
static const uint32_t REGARD = 60000;           // ms : on cherche une maison absente au bout de deux fois ce temps
// La maison
static char m_nom[33], m_passe[65];
static uint8_t m_moi[6];
static volatile bool m_connue, m_neuve, m_reliee, m_finie;      // reliée : la box nous a pris ; finie : un essai vient d'échouer
static volatile uint8_t m_etat = MAISON_SANS, m_raison;

// Un secret dont on n'a plus besoin. Volatile : que le compilateur ne se dispense pas de l'effacer.
void effacer_secret(void *p, size_t n)
{
    volatile uint8_t *q = (volatile uint8_t *)p;
    while (n--)
        *q++ = 0;
}

uint8_t radio_etat() { return fatiguee ? (uint8_t)RADIO_FATIGUEE : etat; }
int radio_canal() { return canal; }
uint8_t radio_maison_etat() { return voulue ? m_etat : (uint8_t)MAISON_SANS; }
int radio_maison_signal()
{
    wifi_ap_record_t ici;
    return m_reliee && esp_wifi_sta_get_ap_info(&ici) == ESP_OK ? ici.rssi : 0;
}
void radio_envoyer(const uint8_t *trame, int n)
{
    if (etat == RADIO_ALLUMEE)
        esp_wifi_internal_tx(WIFI_IF_AP, (void *)trame, (uint16_t)n);
}
void radio_vouloir(bool oui, bool sans_courant, bool cable)
{
    fatiguee = sans_courant;
    if (cable != par_cable)
    {
        par_cable = cable;
        m_neuve = true;
    }
    voulue = oui && !sans_courant;
}

// Dans la tâche du Wi-Fi : la trame est mise de côté, rien de plus.
static esp_err_t recue(void *trame, uint16_t n, void *tampon, uint8_t cote)
{
    const recue_t r = { trame, tampon, n, cote };
    if (xQueueSend(arrivees, &r, 0) != pdTRUE)
        esp_wifi_internal_free_rx_buffer(tampon);
    return ESP_OK;
}
static esp_err_t recue_air(void *trame, uint16_t n, void *tampon) { return recue(trame, n, tampon, COTE_AIR); }
static esp_err_t recue_maison(void *trame, uint16_t n, void *tampon) { return recue(trame, n, tampon, COTE_MAISON); }

static void evenement(void *, esp_event_base_t, int32_t quoi, void *d)
{
    if (quoi == WIFI_EVENT_AP_STACONNECTED)
    {
        const wifi_event_ap_staconnected_t *e = (wifi_event_ap_staconnected_t *)d;
        prendre();
        pont_arrive(&pont, e->mac, e->aid, millis());
        rendre();
    }
    else if (quoi == WIFI_EVENT_AP_STADISCONNECTED)
    {
        const wifi_event_ap_stadisconnected_t *e = (wifi_event_ap_stadisconnected_t *)d;
        prendre();
        pont_part(&pont, e->mac, e->reason, millis());
        rendre();
    }
    else if (quoi == WIFI_EVENT_AP_START)
        esp_wifi_internal_reg_rxcb(WIFI_IF_AP, recue_air);
    else if (quoi == WIFI_EVENT_STA_CONNECTED)
    {
        esp_wifi_internal_reg_rxcb(WIFI_IF_STA, recue_maison);
        esp_wifi_internal_set_sta_ip();
        m_reliee = true;
    }
    else if (quoi == WIFI_EVENT_STA_DISCONNECTED)
    {
        m_raison = ((wifi_event_sta_disconnected_t *)d)->reason;
        esp_wifi_internal_reg_rxcb(WIFI_IF_STA, NULL);
        m_reliee = false;
        m_finie = true;
    }
}

// Le pont, à l'œuvre : ce qui arrive par l'air ou de la maison, les pings, ceux qu'on renvoie.
static void tache_pont(void *)
{
    static uint8_t reponse[PONT_TRAME], ping[128];
    for (;;)
    {
        recue_t r;
        if (xQueueReceive(arrivees, &r, pdMS_TO_TICKS(5)) == pdTRUE)
        {
            int nr;
            prendre();
            const int ou = pont_trame(&pont, r.cote, (const uint8_t *)r.trame, r.n, millis(), micros(), reponse, &nr);
            rendre();
            if (ou == PONT_CABLE)
                cable_envoyer((const uint8_t *)r.trame, r.n);
            else if (ou == PONT_AIR)
                esp_wifi_internal_tx(WIFI_IF_AP, r.trame, r.n);
            esp_wifi_internal_free_rx_buffer(r.tampon);
            if (nr)
                esp_wifi_internal_tx(ou == PONT_R_MAISON ? WIFI_IF_STA : WIFI_IF_AP, reponse, (uint16_t)nr);
        }
        if (etat != RADIO_ALLUMEE)
            continue;
        for (;;)
        {
            prendre();
            const int n = pont_ping(&pont, millis(), micros(), ping);
            rendre();
            if (!n)
                break;
            esp_wifi_internal_tx(WIFI_IF_AP, ping, (uint16_t)n);
        }
        prendre();
        const int sonde = ligne_sonder(&pont, millis(), ping);
        const int aid = pont_chasser(&pont, millis());
        rendre();
        if (sonde)
            esp_wifi_internal_tx(WIFI_IF_STA, ping, (uint16_t)sonde);
        if (aid)
            esp_wifi_deauth_sta((uint16_t)aid);
    }
}

// Le canal le plus calme, de 1, 6 et 11 : ceux que la DS connaît partout, et qui ne se gênent pas. Celui d'avant garde l'avantage :
// un appareil qui l'a appris y revient tout seul.
static int choisir_canal(int avant)
{
    static const int CANAUX[3] = { 1, 6, 11 };
    float bruit[3] = { 0.03f, 0.02f, 0 };       // à égalité : le 11 (la box prend le 1, l'ensemble entre DS le 6)
    esp_wifi_set_mode(WIFI_MODE_STA);
    if (esp_wifi_start() != ESP_OK)
        return 11;
    wifi_scan_config_t c = {};
    c.show_hidden = true;
    c.scan_type = WIFI_SCAN_TYPE_ACTIVE;
    c.scan_time.active.min = 50;
    c.scan_time.active.max = 100;
    if (esp_wifi_scan_start(&c, true) == ESP_OK)
    {
        uint16_t n = 30;
        wifi_ap_record_t *v = (wifi_ap_record_t *)calloc(n, sizeof(*v));
        if (v && esp_wifi_scan_get_ap_records(&n, v) == ESP_OK)
            for (int i = 0; i < n; i++)
                for (int k = 0; k < 3; k++)
                {
                    const int ecart = abs(v[i].primary - CANAUX[k]);
                    if (ecart < 5)
                        bruit[k] += (float)(5 - ecart) / 5 * powf(10, (float)(v[i].rssi + 90) / 20);
                }
        free(v);
    }
    esp_wifi_stop();
    int k = 2;
    for (int i = 0; i < 3; i++)
        if (bruit[i] * (CANAUX[i] == avant ? 0.33f : 1) < bruit[k] * (CANAUX[k] == avant ? 0.33f : 1))
            k = i;
    return CANAUX[k];
}

// Au démarrage : le canal de la dernière fois, sans chercher. Allumé à la main : on écoute l'air.
static int trouver_canal(bool au_demarrage)
{
    Preferences m;
    m.begin("pupitre");
    const int avant = m.getUChar("canal", 0);
    const bool bon = avant == 1 || avant == 6 || avant == 11;
    const int c = au_demarrage && bon ? avant : choisir_canal(avant);
    if (c != avant)
        m.putUChar("canal", (uint8_t)c);
    m.end();
    return c;
}

static void relever_canal()
{
    wifi_ap_record_t ici;
    canal = esp_wifi_sta_get_ap_info(&ici) == ESP_OK ? ici.primary : 1;
}

static bool maison_voulue() { return m_connue && !par_cable && m_etat != MAISON_REFUSEE; }

// Le réseau « Pupitre » lui-même ; `reliee` : la carte est déjà chez la box, elle garde les deux.
static bool ouvrir(bool reliee)
{
    wifi_config_t c = {};
    strcpy((char *)c.ap.ssid, PONT_NOM);
    c.ap.ssid_len = strlen(PONT_NOM);
    c.ap.channel = (uint8_t)canal;
    c.ap.authmode = WIFI_AUTH_OPEN;
    c.ap.max_connection = 8;
    c.ap.beacon_interval = 100;
    c.ap.dtim_period = 1;
    // Une maison connue mais absente : prête à la chercher, sans couper le réseau.
    const bool deux = reliee || maison_voulue();
    if (esp_wifi_set_mode(deux ? WIFI_MODE_APSTA : WIFI_MODE_AP) != ESP_OK || esp_wifi_set_config(WIFI_IF_AP, &c) != ESP_OK)
        return false;
    esp_wifi_set_protocol(WIFI_IF_AP, WIFI_PROTOCOL_11B | WIFI_PROTOCOL_11G | WIFI_PROTOCOL_11N);   // le b, pour la DS
    esp_wifi_set_bandwidth(WIFI_IF_AP, WIFI_BW_HT20);
    if (!reliee && esp_wifi_start() != ESP_OK)
        return false;
    esp_wifi_set_ps(WIFI_PS_NONE);
    esp_wifi_set_max_tx_power(reliee ? 64 : 52);    // 13 dBm : une pièce, pas l'immeuble. 16 pour atteindre la box
    return true;
}

// Rejoindre la box : trois essais. Une seule radio : « Pupitre » prendra son canal, d'où la box d'abord, notre réseau ensuite.
static bool rejoindre_maison()
{
    m_etat = MAISON_CHERCHE;
    wifi_config_t c = {};
    memcpy(c.sta.ssid, m_nom, strlen(m_nom));
    memcpy(c.sta.password, m_passe, strlen(m_passe));
    c.sta.scan_method = WIFI_ALL_CHANNEL_SCAN;
    c.sta.sort_method = WIFI_CONNECT_AP_BY_SIGNAL;
    c.sta.threshold.authmode = m_passe[0] ? WIFI_AUTH_WPA_PSK : WIFI_AUTH_OPEN;
    c.sta.pmf_cfg.capable = true;
    c.sta.sae_pwe_h2e = WPA3_SAE_PWE_BOTH;
    const bool range = esp_wifi_set_mode(WIFI_MODE_STA) == ESP_OK && esp_wifi_set_config(WIFI_IF_STA, &c) == ESP_OK;
    effacer_secret(&c, sizeof(c));
    int refus = range ? 0 : 2;                      // un mot de passe que la puce ne prend même pas : trop court
    const bool bon = range && esp_wifi_start() == ESP_OK;
    esp_wifi_set_bandwidth(WIFI_IF_STA, WIFI_BW_HT20);
    esp_wifi_set_ps(WIFI_PS_NONE);
    esp_wifi_set_max_tx_power(64);
    for (int essai = 0; bon && essai < 3 && voulue && !m_neuve; essai++)
    {
        m_finie = false;
        m_reliee = false;
        m_raison = 0;
        if (esp_wifi_connect() != ESP_OK)
            break;
        for (int k = 0; k < 150 && !m_reliee && !m_finie; k++)
            vTaskDelay(pdMS_TO_TICKS(100));
        if (m_reliee)
            vTaskDelay(pdMS_TO_TICKS(300));         // une box qui nous prend puis nous renvoie : ce n'était pas bon
        if (m_reliee)
        {
            relever_canal();
            m_etat = MAISON_RELIEE;
            return true;
        }
        if (!m_finie)
            esp_wifi_disconnect();
        // Un signal faible échoue aussi : seules ces trois raisons parlent du mot de passe.
        refus += m_raison == WIFI_REASON_4WAY_HANDSHAKE_TIMEOUT || m_raison == WIFI_REASON_AUTH_FAIL || m_raison == WIFI_REASON_HANDSHAKE_TIMEOUT;
        vTaskDelay(pdMS_TO_TICKS(400));
    }
    if (!m_neuve)
        m_etat = refus >= 2 ? MAISON_REFUSEE : MAISON_ABSENTE;
    esp_wifi_stop();
    return false;
}

// La maison est-elle revenue ? Une seconde d'écoute, « Pupitre » reste allumé.
static bool maison_en_vue()
{
    wifi_scan_config_t c = {};
    c.ssid = (uint8_t *)m_nom;
    c.show_hidden = true;
    c.scan_type = WIFI_SCAN_TYPE_ACTIVE;
    c.scan_time.active.min = 40;
    c.scan_time.active.max = 80;
    uint16_t n = 0;
    const bool vue = esp_wifi_scan_start(&c, true) == ESP_OK && esp_wifi_scan_get_ap_num(&n) == ESP_OK && n > 0;
    esp_wifi_clear_ap_list();
    return vue;
}

static bool personne_dans_l_air()
{
    bool seul = true;
    prendre();
    for (int i = 0; i < PONT_PRESENTS; i++)
        seul = seul && !(pont.presents[i].pris && pont.presents[i].cote == COTE_AIR);
    rendre();
    return seul;
}

static void eteindre()
{
    cable_lien(false);
    etat = RADIO_ETEINTE;
    esp_wifi_stop();
    m_reliee = false;
    prendre();
    pont_vider(&pont, COTE_AIR);
    pont_vider(&pont, COTE_CABLE);
    rendre();
}

static bool allumer(bool au_demarrage)
{
    if (!m_connue || par_cable)
        m_etat = MAISON_SANS;
    const bool maison = maison_voulue() && rejoindre_maison();
    prendre();
    pont_maison(&pont, maison, m_moi);
    rendre();
    if (!maison)
        canal = trouver_canal(au_demarrage);
    return ouvrir(maison);
}

static void tache_radio(void *)
{
    bool au_demarrage = true;
    uint32_t perdue_ms = 0, essai_ms = 0, regard_ms = 0, attente = REGARD;
    for (;;)
    {
        vTaskDelay(pdMS_TO_TICKS(100));
        if (m_neuve)                        // un autre mot de passe, un autre chemin : tout se reprend
        {
            m_neuve = false;
            m_etat = MAISON_SANS;
            attente = REGARD;
            if (etat == RADIO_ALLUMEE)
                eteindre();
        }
        if (voulue && etat == RADIO_ETEINTE)
        {
            etat = RADIO_DEMARRE;
            if (allumer(au_demarrage))
            {
                au_demarrage = false;
                etat = RADIO_ALLUMEE;
                perdue_ms = 0;
                regard_ms = millis();
                attente = m_etat == MAISON_RELIEE ? REGARD : attente < 16 * REGARD ? attente * 2 : attente;
                cable_lien(m_etat != MAISON_RELIEE);        // par la maison, le câble ne sert plus de réseau
            }
            else
            {
                esp_wifi_stop();
                etat = RADIO_ETEINTE;
                vTaskDelay(pdMS_TO_TICKS(3000));
            }
        }
        else if (!voulue && millis() > 5000 && etat == RADIO_ETEINTE)
            au_demarrage = false;           // éteinte depuis le début : le prochain allumage est à la main
        else if (!voulue && etat == RADIO_ALLUMEE)
            eteindre();
        else if (etat == RADIO_ALLUMEE && (m_etat == MAISON_RELIEE || perdue_ms))
        {
            // La box s'est tue : on la rappelle, sans bouger ceux qui sont là. Après trois quarts de minute, on repart de zéro.
            if (m_reliee)
            {
                if (perdue_ms)
                    relever_canal();
                m_etat = MAISON_RELIEE;
                perdue_ms = 0;
            }
            else if (!perdue_ms)
            {
                perdue_ms = millis() | 1;
                essai_ms = 0;
                m_etat = MAISON_CHERCHE;
            }
            else if (millis() - perdue_ms > 45000)
            {
                perdue_ms = 0;
                eteindre();
            }
            else if (!essai_ms || millis() - essai_ms > 6000)
            {
                essai_ms = millis() | 1;
                esp_wifi_connect();
            }
        }
        else if (etat == RADIO_ALLUMEE && m_etat == MAISON_ABSENTE && millis() - regard_ms > attente)
        {
            // Pas de maison ici, ou pas encore : on tend l'oreille de temps en temps, tant qu'on ne dérange personne. Vue mais
            // pas rejointe (trop loin) : de moins en moins souvent.
            if (personne_dans_l_air() && maison_en_vue())
                eteindre();
            regard_ms = millis();
        }
    }
}

void radio_maison(const char *nom, const char *passe)
{
    Preferences m;
    m.begin("maison");
    if (nom[0])
    {
        m.putString("nom", nom);
        m.putString("passe", passe);
    }
    else
        m.clear();
    m.end();
    memset(m_nom, 0, sizeof(m_nom));
    memset(m_passe, 0, sizeof(m_passe));
    strncpy(m_nom, nom, sizeof(m_nom) - 1);
    strncpy(m_passe, passe, sizeof(m_passe) - 1);
    m_connue = nom[0] != 0;
    m_etat = m_connue && !par_cable ? MAISON_CHERCHE : MAISON_SANS;
    m_neuve = true;
}

void radio_init(const uint8_t moi[6])
{
    (void)moi;
    Preferences m;
    m.begin("maison");
    if (m.isKey("nom"))
    {
        m.getString("nom", m_nom, sizeof(m_nom));
        m.getString("passe", m_passe, sizeof(m_passe));
    }
    m.end();
    m_connue = m_nom[0] != 0;
    esp_read_mac(m_moi, ESP_MAC_WIFI_STA);
    arrivees = xQueueCreate(24, sizeof(recue_t));
    esp_event_loop_create_default();
    wifi_init_config_t c = WIFI_INIT_CONFIG_DEFAULT();
    if (esp_wifi_init(&c) != ESP_OK)
    {
        fatiguee = true;
        return;
    }
    esp_wifi_set_storage(WIFI_STORAGE_RAM);
    esp_event_handler_register(WIFI_EVENT, ESP_EVENT_ANY_ID, evenement, NULL);
    xTaskCreatePinnedToCore(tache_pont, "pont", 4096, NULL, 19, NULL, 0);
    xTaskCreatePinnedToCore(tache_radio, "radio", 5120, NULL, 4, NULL, 0);
}
