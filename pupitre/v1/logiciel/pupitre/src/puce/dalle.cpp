// L'écran NHD-2.7-12864WDW3 (puce SSD1322), en série quatre fils. Chaque point prend deux colonnes de la puce, donc un octet.
#include <Arduino.h>
#include <driver/gpio.h>
#include <driver/spi_master.h>
#include <esp_heap_caps.h>
#include "puce.h"

#define VITESSE 5000000             // des fils de 20 cm : la puce en accepte le double, ceci est sûr. 13 ms pour une image entière
#define COLONNE 28                  // la première des 64 paires de colonnes où l'écran est branché

static spi_device_handle_t puce;
static uint8_t *tampon, montree[ECRAN_POINTS];
static bool allumee, connue;

static void envoyer(bool donnees, const uint8_t *b, size_t n)
{
    spi_transaction_t t = {};
    gpio_set_level((gpio_num_t)BROCHE_DC, donnees);
    t.length = n * 8;
    if (n <= 4)
    {
        t.flags = SPI_TRANS_USE_TXDATA;
        memcpy(t.tx_data, b, n);
        spi_device_polling_transmit(puce, &t);
    }
    else
    {
        t.tx_buffer = b;            // dans le tampon : la mémoire que la puce sait lire seule
        spi_device_transmit(puce, &t);
    }
}

static void ordre(uint8_t o, std::initializer_list<uint8_t> v = {})
{
    envoyer(false, &o, 1);
    if (v.size())
    {
        memcpy(tampon, v.begin(), v.size());
        envoyer(true, tampon, v.size());
    }
}

void dalle_retourner(bool r)
{
    ordre(0xA0, { (uint8_t)(r ? 0x04 : 0x16), 0x11 });
    connue = false;                 // tout se repose dans l'autre sens
}

void dalle_contraste(uint8_t c)
{
    if (c)
        ordre(0xC1, { c });
    if ((c != 0) != allumee)
        ordre(c ? 0xAF : 0xAE);
    allumee = c != 0;
}

void dalle_montrer(const uint8_t *vue)
{
    int a = 0, b = ECRAN_H_ - 1;
    if (connue)
    {
        while (a < ECRAN_H_ && memcmp(vue + a * ECRAN_L, montree + a * ECRAN_L, ECRAN_L) == 0)
            a++;
        if (a == ECRAN_H_)
            return;
        while (memcmp(vue + b * ECRAN_L, montree + b * ECRAN_L, ECRAN_L) == 0)
            b--;
    }
    const int n = (b - a + 1) * ECRAN_L;
    ordre(0x15, { COLONNE, COLONNE + 63 });
    ordre(0x75, { (uint8_t)a, (uint8_t)b });
    ordre(0x5C);
    for (int i = 0; i < n; i++)
        tampon[i] = (uint8_t)(vue[a * ECRAN_L + i] * 17);
    envoyer(true, tampon, (size_t)n);
    memcpy(montree + a * ECRAN_L, vue + a * ECRAN_L, (size_t)n);
    connue = true;
}

void dalle_init(bool retourne)
{
    tampon = (uint8_t *)heap_caps_malloc(ECRAN_POINTS, MALLOC_CAP_DMA | MALLOC_CAP_INTERNAL);
    for (int b : { BROCHE_DC, BROCHE_RES })
    {
        gpio_reset_pin((gpio_num_t)b);
        gpio_set_direction((gpio_num_t)b, GPIO_MODE_OUTPUT);
    }
    spi_bus_config_t bus = {};
    bus.mosi_io_num = BROCHE_SDIN;
    bus.miso_io_num = -1;
    bus.sclk_io_num = BROCHE_SCLK;
    bus.quadwp_io_num = bus.quadhd_io_num = -1;
    bus.max_transfer_sz = ECRAN_POINTS;
    spi_device_interface_config_t d = {};
    d.clock_speed_hz = VITESSE;
    d.mode = 0;
    d.spics_io_num = BROCHE_CS;
    d.queue_size = 1;
    ESP_ERROR_CHECK(spi_bus_initialize(SPI2_HOST, &bus, SPI_DMA_CH_AUTO));
    ESP_ERROR_CHECK(spi_bus_add_device(SPI2_HOST, &d, &puce));
    // Des fronts doux : sur de longs fils, ils résonnent moins.
    for (int b : { BROCHE_SCLK, BROCHE_SDIN, BROCHE_CS, BROCHE_DC })
        gpio_set_drive_capability((gpio_num_t)b, GPIO_DRIVE_CAP_1);
    gpio_set_level((gpio_num_t)BROCHE_RES, 0);
    delay(20);
    gpio_set_level((gpio_num_t)BROCHE_RES, 1);
    delay(120);
    // Les réglages de cet écran, tels que U8g2 les donne ; puis nos gris, égaux pour l'œil.
    ordre(0xFD, { 0x12 });
    ordre(0xAE);
    ordre(0xB3, { 0x91 });
    ordre(0xCA, { 0x3F });
    ordre(0xA2, { 0 });
    ordre(0xA1, { 0 });
    ordre(0xAB, { 1 });
    dalle_retourner(retourne);
    ordre(0xC7, { 0x0F });
    ordre(0xC1, { 0x60 });
    ordre(0xB1, { 0xF2 });
    ordre(0xBB, { 0x1F });
    ordre(0xB4, { 0xA0, 0xFD });
    ordre(0xBE, { 0x04 });
    ordre(0xB8);
    memcpy(tampon, GRIS_DALLE + 1, 15);
    envoyer(true, tampon, 15);
    ordre(0x00);
    ordre(0xA6);
    ordre(0xA9);
    static const uint8_t NOIR[ECRAN_POINTS] = {};
    dalle_montrer(NOIR);
    ordre(0xAF);
    allumee = true;
}
