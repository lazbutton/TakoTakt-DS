// Ce que radio.cpp demande à la puce, pour l'essayer sur le Mac : une fausse radio, au temps simulé (essais/radio.cpp la mène).
#pragma once
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <map>
#include <string>

typedef int esp_err_t; enum { ESP_OK = 0, ESP_FAIL = -1, ESP_ERR_WIFI_PASSWORD = 0x300B, ESP_ERR_WIFI_CONN = 0x3007 };
uint32_t millis(); uint32_t micros();

// La mémoire de la carte
struct Preferences
{
    static std::map<std::string, std::string> tout; std::string ou;
    bool begin(const char *n) { ou = std::string(n) + "/"; return true; } void end() {} bool isKey(const char *k) { return tout.count(ou + k); }
    void clear() { for (auto i = tout.begin(); i != tout.end();) i = i->first.rfind(ou, 0) == 0 ? tout.erase(i) : std::next(i); }
    void putString(const char *k, const char *v) { tout[ou + k] = v; } size_t getString(const char *k, char *v, size_t n) { const std::string s = tout[ou + k]; snprintf(v, n, "%s", s.c_str()); return s.size(); }
    uint8_t getUChar(const char *k, uint8_t d) { return isKey(k) ? (uint8_t)tout[ou + k][0] : d; } void putUChar(const char *k, uint8_t v) { tout[ou + k] = std::string(1, (char)v); }
};

// Les tâches : chacune dans son fil, une seule à la fois ; elles ne rendent la main qu'en dormant.
typedef uint32_t TickType_t; enum { pdFALSE, pdTRUE }; inline TickType_t pdMS_TO_TICKS(uint32_t ms) { return ms; } void vTaskDelay(TickType_t t); int xTaskCreatePinnedToCore(void (*f)(void *), const char *nom, int pile, void *a, int rang, void *h, int coeur);
struct File { unsigned l, max; std::deque<std::string> d; }; typedef File *QueueHandle_t; QueueHandle_t xQueueCreate(unsigned max, unsigned l); int xQueueSend(QueueHandle_t q, const void *o, TickType_t t); int xQueueReceive(QueueHandle_t q, void *o, TickType_t t);

typedef const char *esp_event_base_t; extern const char *const WIFI_EVENT; enum { ESP_EVENT_ANY_ID = -1 };
esp_err_t esp_event_loop_create_default(); esp_err_t esp_event_handler_register(esp_event_base_t b, int32_t quoi, void (*f)(void *, esp_event_base_t, int32_t, void *), void *a);
enum { ESP_MAC_WIFI_STA, ESP_MAC_WIFI_SOFTAP, ESP_MAC_ETH }; esp_err_t esp_read_mac(uint8_t *m, int quoi);

// Le Wi-Fi. Les nombres sont ceux d'Espressif.
enum { WIFI_REASON_BEACON_TIMEOUT = 200, WIFI_REASON_NO_AP_FOUND = 201, WIFI_REASON_AUTH_FAIL = 202, WIFI_REASON_HANDSHAKE_TIMEOUT = 204, WIFI_REASON_4WAY_HANDSHAKE_TIMEOUT = 15 };
enum { WIFI_EVENT_STA_CONNECTED = 4, WIFI_EVENT_STA_DISCONNECTED = 5, WIFI_EVENT_AP_START = 12, WIFI_EVENT_AP_STACONNECTED = 14, WIFI_EVENT_AP_STADISCONNECTED = 15 };
typedef enum { WIFI_MODE_NULL, WIFI_MODE_STA, WIFI_MODE_AP, WIFI_MODE_APSTA } wifi_mode_t; typedef enum { WIFI_IF_STA, WIFI_IF_AP } wifi_interface_t;
enum { WIFI_AUTH_OPEN, WIFI_AUTH_WEP, WIFI_AUTH_WPA_PSK }; enum { WIFI_ALL_CHANNEL_SCAN = 1 }; enum { WIFI_CONNECT_AP_BY_SIGNAL }; enum { WPA3_SAE_PWE_BOTH = 3 }; enum { WIFI_SCAN_TYPE_ACTIVE }; enum { WIFI_PROTOCOL_11B = 1, WIFI_PROTOCOL_11G = 2, WIFI_PROTOCOL_11N = 4 }; enum { WIFI_BW_HT20 = 1 }; enum { WIFI_PS_NONE }; enum { WIFI_STORAGE_RAM = 1 };
typedef union { struct { uint8_t ssid[32], password[64]; uint8_t ssid_len, channel; int authmode, max_connection, beacon_interval, dtim_period; } ap; struct { uint8_t ssid[32], password[64]; int scan_method, sort_method; struct { int authmode; } threshold; struct { bool capable; } pmf_cfg; int sae_pwe_h2e; } sta; } wifi_config_t;
typedef struct { uint8_t *ssid; bool show_hidden; int scan_type; struct { struct { uint32_t min, max; } active; } scan_time; } wifi_scan_config_t; typedef struct { uint8_t primary; int8_t rssi; } wifi_ap_record_t;
typedef struct { uint8_t mac[6], aid; } wifi_event_ap_staconnected_t; typedef struct { uint8_t mac[6], aid; int reason; } wifi_event_ap_stadisconnected_t; typedef struct { int reason; } wifi_event_sta_disconnected_t;
typedef struct { int rien; } wifi_init_config_t;
#define WIFI_INIT_CONFIG_DEFAULT() { 0 }
esp_err_t esp_wifi_init(const wifi_init_config_t *c); esp_err_t esp_wifi_set_storage(int s); esp_err_t esp_wifi_set_mode(wifi_mode_t m); esp_err_t esp_wifi_set_config(wifi_interface_t i, wifi_config_t *c); esp_err_t esp_wifi_start(); esp_err_t esp_wifi_stop(); esp_err_t esp_wifi_connect(); esp_err_t esp_wifi_disconnect();
esp_err_t esp_wifi_set_protocol(wifi_interface_t i, uint8_t p); esp_err_t esp_wifi_set_bandwidth(wifi_interface_t i, int l); esp_err_t esp_wifi_set_ps(int p); esp_err_t esp_wifi_set_max_tx_power(int8_t p); esp_err_t esp_wifi_deauth_sta(uint16_t aid);
esp_err_t esp_wifi_scan_start(const wifi_scan_config_t *c, bool attendre); esp_err_t esp_wifi_scan_get_ap_num(uint16_t *n); esp_err_t esp_wifi_scan_get_ap_records(uint16_t *n, wifi_ap_record_t *v); esp_err_t esp_wifi_clear_ap_list(); esp_err_t esp_wifi_sta_get_ap_info(wifi_ap_record_t *i);
extern "C" { int esp_wifi_internal_tx(wifi_interface_t i, void *t, uint16_t n); esp_err_t esp_wifi_internal_reg_rxcb(wifi_interface_t i, esp_err_t (*f)(void *, uint16_t, void *)); void esp_wifi_internal_free_rx_buffer(void *b); esp_err_t esp_wifi_internal_set_sta_ip(); }
