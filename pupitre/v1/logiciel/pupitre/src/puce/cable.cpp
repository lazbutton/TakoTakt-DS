// La prise USB : un contrôleur MIDI et une carte réseau (CDC-NCM, que macOS connaît) par le même câble.
#include <Arduino.h>
#include <USB.h>
#include <atomic>
#include <esp_timer.h>
#include <esp_wifi.h>
#include <freertos/semphr.h>
#include "esp32-hal-tinyusb.h"
#include "puce.h"
extern "C" {
#include "device/usbd_pvt.h"
#include "esp_private/wifi.h"
}

#define FILE_CABLE 24
static uint8_t (*file_t)[PONT_TRAME];           // les trames qui attendent de partir vers le Mac
static uint16_t file_l[FILE_CABLE];
static volatile uint8_t file_e, file_s;
static SemaphoreHandle_t verrou_file;
static std::atomic<bool> prevu { false };
static esp_timer_handle_t relance;
static volatile bool lien;
static char adresse_mac[13];
static dialogue_t dialogue;
volatile uint32_t cable_perdues;

// --- Les deux rôles, déclarés à l'ordinateur
static uint16_t role_midi(uint8_t *dst, uint8_t *itf)
{
    const uint8_t nom = tinyusb_add_string_descriptor("Pupitre"), e = tinyusb_get_free_duplex_endpoint();
    if (!e)
        return 0;
    const uint8_t d[TUD_MIDI_DESC_LEN] = { TUD_MIDI_DESCRIPTOR(*itf, nom, e, (uint8_t)(0x80 | e), 64) };
    *itf += 2;
    memcpy(dst, d, sizeof(d));
    return sizeof(d);
}

static uint16_t role_reseau(uint8_t *dst, uint8_t *itf)
{
    const uint8_t nom = tinyusb_add_string_descriptor("Pupitre, le pont"), mac = tinyusb_add_string_descriptor(adresse_mac);
    const uint8_t avis = tinyusb_get_free_in_endpoint(), e = tinyusb_get_free_duplex_endpoint();
    if (!avis || !e)
        return 0;
    const uint8_t d[TUD_CDC_NCM_DESC_LEN] = { TUD_CDC_NCM_DESCRIPTOR(*itf, nom, mac, (uint8_t)(0x80 | avis), 64, e, (uint8_t)(0x80 | e), 64, CFG_TUD_NET_MTU, 50, 0) };
    *itf += 2;
    memcpy(dst, d, sizeof(d));
    return sizeof(d);
}

bool cable_la()
{
    return tud_mounted() && !tud_suspended();
}

// --- Le réseau : vers le Mac. La file se vide dans la tâche de l'USB, la seule qui ait le droit d'y toucher.
static void pomper(void *);
static void bientot()
{
    if (!prevu.exchange(true))
        usbd_defer_func(pomper, NULL, false);
}

static void pomper(void *)
{
    static int attentes;
    prevu = false;
    while (file_s != file_e)
    {
        // Plus personne, ou un Mac qui n'a pas ouvert sa carte réseau : rien ne sert de garder ces trames.
        if (!lien || !tud_ready() || attentes > 60)
        {
            attentes = 0;
            file_s = file_e;
            return;
        }
        if (!tud_network_can_xmit(file_l[file_s]))
        {
            attentes++;
            esp_timer_start_once(relance, 400);     // le paquet d'avant est encore en route
            return;
        }
        attentes = 0;
        tud_network_xmit(file_t[file_s], file_l[file_s]);
        file_s = (uint8_t)((file_s + 1) % FILE_CABLE);
    }
}

void cable_envoyer(const uint8_t *trame, int n)
{
    if (!lien || n < 14 || n > PONT_TRAME || !tud_ready())
        return;
    xSemaphoreTake(verrou_file, portMAX_DELAY);
    const uint8_t apres = (uint8_t)((file_e + 1) % FILE_CABLE);
    if (apres != file_s)
    {
        memcpy(file_t[file_e], trame, (size_t)n);
        file_l[file_e] = (uint16_t)n;
        file_e = apres;
    }
    else
        cable_perdues = cable_perdues + 1;
    xSemaphoreGive(verrou_file);
    bientot();
}

static void dire_lien(void *)
{
    tud_network_link_state(0, lien);
}

void cable_redire()
{
    if (tud_mounted())
        usbd_defer_func(dire_lien, NULL, false);
}

void cable_lien(bool oui)
{
    if (lien == oui)
        return;
    lien = oui;
    cable_redire();
}

static void renouveler(void *)
{
    tud_network_recv_renew();
}

extern "C" {
// Une trame du Mac.
bool tud_network_recv_cb(const uint8_t *t, uint16_t n)
{
    static uint8_t reponse[PONT_TRAME];
    if (n && lien)
    {
        int nr;
        prendre();
        const int ou = pont_trame(&pont, COTE_CABLE, t, n, millis(), micros(), reponse, &nr);
        rendre();
        if (ou == PONT_AIR)
            esp_wifi_internal_tx(WIFI_IF_AP, (void *)t, n);
        if (nr)
            cable_envoyer(reponse, nr);
    }
    usbd_defer_func(renouveler, NULL, false);   // la suivante, une fois sorti d'ici
    return true;
}

uint16_t tud_network_xmit_cb(uint8_t *dst, void *ref, uint16_t n)
{
    memcpy(dst, ref, n);
    return n;
}

void tud_network_init_cb(void)
{
}

bool tud_network_default_link_state_cb(void)
{
    return lien;
}

// Le MIDI du Mac : ses images, ses mots. Lu tout de suite, la file de la puce n'a que seize paquets.
void tud_midi_rx_cb(uint8_t itf)
{
    uint8_t p[4];
    while (tud_midi_n_packet_read(itf, p))
    {
        const int dit = dialogue_paquet(&dialogue, p);
        if (dit)
            app_dit(dit, &dialogue);
    }
}
}

bool cable_midi(const uint8_t p[4])
{
    return tud_midi_n_packet_write(0, p);
}

void cable_au_revoir()
{
    usb_persist_restart(RESTART_BOOTLOADER);
}

void cable_init(const uint8_t moi[6], const uint8_t mac[6])
{
    (void)moi;
    dialogue_init(&dialogue);
    snprintf(adresse_mac, sizeof(adresse_mac), "%02X%02X%02X%02X%02X%02X", mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
    file_t = (uint8_t (*)[PONT_TRAME])malloc(FILE_CABLE * PONT_TRAME);
    verrou_file = xSemaphoreCreateMutex();
    esp_timer_create_args_t a = {};
    a.callback = [](void *) { bientot(); };
    a.name = "cable";
    esp_timer_create(&a, &relance);
    tinyusb_enable_interface(USB_INTERFACE_MIDI, TUD_MIDI_DESC_LEN, role_midi);
    tinyusb_enable_interface(USB_INTERFACE_CUSTOM, TUD_CDC_NCM_DESC_LEN, role_reseau);
    USB.productName("Pupitre");
    USB.manufacturerName("TakoTakt");
    USB.firmwareVersion(0x0100);
    USB.PID(0x4028);                // MIDI et réseau, dans la série de TinyUSB. Surtout pas 0x1001, qu'Arduino met d'office : c'est la puce nue
    USB.begin();
    // À l'allumage, la puce se présente d'abord sous son propre nom, un quart de seconde. macOS ne range cette carte-là qu'après coup :
    // il emportait la nôtre avec elle, et les molettes disparaissaient (vu le 29 décembre 2026). On reste débranché, le temps qu'il finisse.
    tud_disconnect();
    static esp_timer_handle_t arrivee;
    a.callback = [](void *) { tud_connect(); };
    a.name = "arrivee";
    esp_timer_create(&a, &arrivee);
    esp_timer_start_once(arrivee, 800000);
}
