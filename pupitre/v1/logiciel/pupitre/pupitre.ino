// Le Pupitre V1 : cinq molettes, un écran, un réseau. ESP32-S3-DevKitC-1.
// Le cœur (src/coeur) est du C pur, essayé sur le Mac ; la puce est dans src/puce ; ici, les tâches qui les relient.
#include <Preferences.h>
#include <esp_mac.h>
#include <esp_timer.h>
#include <freertos/semphr.h>
#include <soc/gpio_reg.h>
#include "src/puce/puce.h"

#define VERSION 130                 // 1.3 : le LFO, l'écho, et les places vides des dessins

static mains_t mains;
static pages_t pages;
pont_t pont;
static SemaphoreHandle_t verrou, image_neuve;
static reglages_t ecrits;           // ce que la mémoire de la carte contient
static Preferences memoire;
static uint8_t moi[6], a_dire[4 * 160];
static int dire_n, dire_i;
static volatile bool demande_etat, demande_logiciel, demande_maison;
static char maison_nom[33], maison_passe[65];
static bool sans_courant;
RTC_NOINIT_ATTR static uint32_t rtc_sceau, rtc_chutes;      // survit à un redémarrage, pas à une coupure

void prendre() { xSemaphoreTake(verrou, portMAX_DELAY); }
void rendre() { xSemaphoreGive(verrou); }

// Les quinze contacts, deux mille fois par seconde. Fermé : à la masse.
static void IRAM_ATTR lire_contacts(void *)
{
    const uint32_t bas = ~REG_READ(GPIO_IN_REG), haut = ~REG_READ(GPIO_IN1_REG);
    uint32_t c = 0;
    for (int g = 0, k = 0; g < NB_MOLETTES; g++)
        for (int i = 0; i < 3; i++, k++)
        {
            const int b = BROCHES[g][i];
            c |= (b < 32 ? bas >> b & 1 : haut >> (b - 32) & 1) << k;
        }
    mains_lire(&mains, c, (uint32_t)esp_timer_get_time());
}

// Un message pour le Mac, qui partira paquet par paquet.
static void dire(const uint8_t *m, int n)
{
    prendre();                          // celui qui les envoie tient le même verrou : jamais la moitié d'un message
    if (dire_i >= dire_n && n <= (int)sizeof(a_dire) / 4 * 3)
    {
        dire_n = dialogue_paquets(m, n, a_dire);
        dire_i = 0;
    }
    rendre();
}

void app_dit(int dit, dialogue_t *d)
{
    if (dit == DIT_ETAT)
        demande_etat = true;
    else if (dit == DIT_MAISON)
    {
        // Le mot de passe de la maison : rangé par loop(), effacé partout ailleurs, jamais redit.
        prendre();
        memcpy(maison_nom, d->maison, sizeof(maison_nom));
        memcpy(maison_passe, d->passe, sizeof(maison_passe));
        rendre();
        dialogue_oublier_maison(d);
        demande_maison = true;
    }
    else if (dit == DIT_LOGICIEL)
        demande_logiciel = true;
    else
    {
        prendre();
        pages_app(&pages, dit, d, millis());
        rendre();
        if (dit == DIT_BONJOUR)
        {
            uint8_t o[32];
            dire(o, dialogue_moi(o, VERSION, moi));
        }
    }
}

static void dire_etat()
{
    static char s[440];
    static uint8_t o[460];
    int l[PONT_PRESENTS];
    char nom[12];
    prendre();
    const int n = pont_liste(&pont, l, PONT_PRESENTS);
    int k = snprintf(s, sizeof(s), "v%d up %lu reset %d heap %u min %u wifi %d ch %d there %d pass %lu drop %lu lost %lu img %d", VERSION, millis() / 1000, (int)esp_reset_reason(),
             (unsigned)ESP.getFreeHeap(), (unsigned)ESP.getMinFreeHeap(), radio_etat(), radio_canal(), n, (unsigned long)pont.passees, (unsigned long)pont.jetees, (unsigned long)cable_perdues, pages.hote_la);
    if (radio_maison_etat() != MAISON_SANS)
        k += snprintf(s + k, sizeof(s) - (size_t)k, " home %d %d", radio_maison_etat(), radio_maison_signal());
    if (const ligne_t &l = pont.ligne; l.s.ouvertures)       // la DS en ligne (2), combien de fois elle l'a été, l'adresse qu'elle appelle
        k += snprintf(s + k, sizeof(s) - (size_t)k, " ds %d %lu %d.%d.%d.%d", l.s.etat, (unsigned long)l.s.ouvertures, l.appelee[0], l.appelee[1], l.appelee[2], l.appelee[3]);
    for (int i = 0; i < n && k < (int)sizeof(s) - 60; i++)      // qui est là : son nom, son adresse, son aller-retour en dixièmes de ms
    {
        pont_nom(&pont, l[i], nom);
        uint8_t ip[4];
        if (!pont_ip(&pont, l[i], ip))
            memset(ip, 0, 4);
        const present_t &a = pont.presents[l[i]];               // puis les octets reçus de lui, et sa dernière demande d'adresse
        k += snprintf(s + k, sizeof(s) - (size_t)k, " | %s %d.%d.%d.%d %u o%lu d%d", nom, ip[0], ip[1], ip[2], ip[3], a.rtt, (unsigned long)a.octets, a.demande);
    }
    if (const int f = pont_frappe(&pont, true); f >= 0 && k < (int)sizeof(s) - 40)
    {
        pont_nom(&pont, f, nom);
        k += snprintf(s + k, sizeof(s) - (size_t)k, " | knock %s", nom);
    }
    for (int i = 0; i < PONT_JOURNAL && k < (int)sizeof(s) - 24; i++)       // le journal, du plus ancien au plus récent
    {
        const auto &q = pont.journal[(pont.journal_n + i) % PONT_JOURNAL];
        if (q.quoi)
            k += snprintf(s + k, sizeof(s) - (size_t)k, "%s%c%02X/%u@%lu", i ? " " : " ; ", q.quoi, q.fin, q.n, (unsigned long)(q.ms / 1000));
    }
    rendre();
    dire(o, dialogue_texte(o, sizeof(o), MOT_ETAT, s));
}

// La lumière de la carte, tant qu'elle n'a pas appris ses molettes : on les essaie avant même d'avoir branché l'écran.
static void voyant(const geste_t &g)
{
    static const uint8_t TEINTES[6][3] = { { 12, 0, 6 }, { 12, 6, 0 }, { 3, 12, 0 }, { 0, 12, 9 }, { 0, 5, 12 }, { 8, 0, 12 } };
    static int n;
    n = (n + g.crans + 6) % 6;
    const uint8_t *t = TEINTES[n], blanc[3] = { 24, 24, 24 };
    const uint8_t *c = g.quoi == GESTE_APPUIE ? blanc : t;
    for (int b : { 48, 38 })        // l'une ou l'autre, selon la version de la carte
        rgbLedWrite(b, c[0], c[1], c[2]);
}

// Les mains, les pages, le MIDI : toutes les deux millisecondes.
static void tache_mains(void *)
{
    static uint8_t trame[LIGNE_TRAME];
    TickType_t t = xTaskGetTickCount();
    bool eclaire = false;
    for (;;)
    {
        vTaskDelayUntil(&t, pdMS_TO_TICKS(2));
        const uint32_t ms = millis();
        geste_t g;
        uint8_t m[3];
        prendre();
        while (mains_geste(&mains, &g))
        {
            pages_geste(&pages, &g, ms);
            if (!pages.r.appris_fait)
            {
                voyant(g);
                eclaire = true;
            }
        }
        if (eclaire && pages.r.appris_fait)
        {
            for (int b : { 48, 38 })
                rgbLedWrite(b, 0, 0, 0);
            eclaire = false;
        }
        pages.mac = cable_la();
        // La DS d'abord : ce qu'on vient de tourner part avant qu'on s'occupe de l'écran.
        pont.ligne.app = pages.app;
        pont.ligne.cable = pages.mac;
        const int n = ligne_tic(&pont, &pages.son, ms, trame);
        pages_ds(&pages, ligne_ouverte(&pont.ligne), ms);
        if (n)
        {
            rendre();
            radio_envoyer(trame, n);
            prendre();
        }
        pages.radio = radio_etat();
        pages.maison = radio_maison_etat();
        if (pages_tic(&pages, ms))
            xSemaphoreGive(image_neuve);
        // Un long message part entier avant les gestes : rien ne doit tomber au milieu.
        if (!pages.mac)
            dire_i = dire_n;            // personne au bout : rien ne s'accumule
        while (dire_i < dire_n && cable_midi(a_dire + 4 * dire_i))
            dire_i++;
        if (dire_i >= dire_n)
            while (pages_midi(&pages, m))
            {
                const uint8_t p[4] = { (uint8_t)(m[0] >> 4), m[0], m[1], m[2] };
                if (pages.mac)
                    cable_midi(p);
            }
        rendre();
    }
}

void setup()
{
    Serial.begin(115200);
    // Trois chutes de suite sans avoir tenu dix secondes, ou le courant qui a manqué : on repart sans la radio.
    const esp_reset_reason_t cause = esp_reset_reason();
    if (rtc_sceau != 0x54414B4F || cause == ESP_RST_POWERON)
    {
        rtc_sceau = 0x54414B4F;
        rtc_chutes = 0;
    }
    else if (cause == ESP_RST_PANIC || cause == ESP_RST_INT_WDT || cause == ESP_RST_TASK_WDT || cause == ESP_RST_WDT || cause == ESP_RST_BROWNOUT)
        rtc_chutes++;
    sans_courant = cause == ESP_RST_BROWNOUT || rtc_chutes >= 3;

    verrou = xSemaphoreCreateMutex();
    image_neuve = xSemaphoreCreateBinary();
    memoire.begin("pupitre");
    reglages_t r;
    if (memoire.getBytesLength("reglages") != sizeof(r) || memoire.getBytes("reglages", &r, sizeof(r)) != sizeof(r) || !reglages_justes(&r))
        reglages_defaut(&r);
    ecrits = r;

    uint8_t mac[6];
    esp_read_mac(moi, ESP_MAC_WIFI_SOFTAP);
    esp_read_mac(mac, ESP_MAC_ETH);
    mains_init(&mains, &r.appris);
    pont_init(&pont, moi, r.connus, PONT_CONNUS);
    pages_init(&pages, &r, &mains, &pont, millis());
    uint8_t v[NB_SONS_D_AVANT];         // pour une DS qui ne dit pas ses valeurs
    if (memoire.getBytesLength("son") == sizeof(v) && memoire.getBytes("son", v, sizeof(v)) == sizeof(v))
        for (int i = 0; i < NB_SONS_D_AVANT; i++)
            pages.son.v[i] = v[i] & 127;

    for (auto &g : BROCHES)
        for (uint8_t b : g)
        {
            gpio_reset_pin((gpio_num_t)b);
            pinMode(b, INPUT_PULLUP);
        }
    esp_timer_create_args_t a = {};
    a.callback = lire_contacts;
    a.name = "mains";
    esp_timer_handle_t h;
    esp_timer_create(&a, &h);
    esp_timer_start_periodic(h, 500);

    dalle_init(r.retourne);
    cable_init(moi, mac);
    radio_init(moi);
    radio_vouloir(r.reseau, sans_courant && r.reseau, r.chemin == 1);
    xTaskCreatePinnedToCore(tache_mains, "mains", 6144, NULL, 6, NULL, 1);
    Serial.printf("Pupitre %d.%d, prêt\n", VERSION / 100, VERSION % 100);
}

// L'écran, et ce qui peut attendre.
void loop()
{
    static uint8_t vue[ECRAN_POINTS], contraste = 255, chemin = ecrits.chemin;
    static bool retourne = ecrits.retourne, reseau = ecrits.reseau;
    static uint32_t change_ms, son_ms;
    static page_ds_t dessin;
    const bool neuve = xSemaphoreTake(image_neuve, pdMS_TO_TICKS(50)) == pdTRUE;
    prendre();
    const reglages_t &r = pages.r;
    const uint8_t c = pages.contraste, che = r.chemin;
    const bool ret = r.retourne, res = r.reseau;
    const bool trace = neuve && pages.a_dessiner;
    if (trace)
        dessin = pages.dessin;
    else if (neuve)
        memcpy(vue, pages.vue, sizeof(vue));
    if (pages.son.a_garder)
    {
        pages.son.a_garder = false;
        son_ms = millis() | 1;
    }
    if (pages.a_garder || pont.a_garder)
    {
        pages.a_garder = pont.a_garder = false;
        memcpy(pages.r.connus, pont.connus, sizeof(pages.r.connus));
        change_ms = millis() | 1;
    }
    rendre();
    if (trace)
        dessiner_ds(&dessin, vue);      // plusieurs millisecondes : sans le verrou, les molettes n'attendent pas l'écran

    if (ret != retourne)
    {
        retourne = ret;
        dalle_retourner(ret);
    }
    if (c && c != contraste)
        dalle_contraste(c);
    if (c)
        dalle_montrer(vue);
    if (!c && contraste)
        dalle_contraste(0);
    contraste = c;

    if (res != reseau || che != chemin)
    {
        reseau = res;
        chemin = che;
        if (!res)
            sans_courant = false;       // éteint puis rallumé à la main : on réessaie
        radio_vouloir(res, sans_courant, che == 1);
    }
    if (demande_maison)
    {
        static char nom[33], passe[65];
        demande_maison = false;
        prendre();
        memcpy(nom, maison_nom, sizeof(nom));
        memcpy(passe, maison_passe, sizeof(passe));
        effacer_secret(maison_nom, sizeof(maison_nom));
        effacer_secret(maison_passe, sizeof(maison_passe));
        rendre();
        radio_maison(nom, passe);
        effacer_secret(nom, sizeof(nom));
        effacer_secret(passe, sizeof(passe));
    }
    // Le Mac vient de reconnaître la prise, ou de se réveiller : on lui redit si le réseau est là.
    static bool la;
    static uint32_t la_ms;
    if (cable_la() != la)
    {
        la = !la;
        la_ms = la ? millis() | 1 : 0;
    }
    if (la_ms && millis() - la_ms > 800)
    {
        la_ms = 0;
        cable_redire();
    }
    if (demande_etat)
    {
        demande_etat = false;
        dire_etat();
    }
    if (demande_logiciel)
        cable_au_revoir();
    if (change_ms && millis() - change_ms > 1500)       // les réglages posés depuis un moment : on les écrit, s'ils ont changé
    {
        change_ms = 0;
        static reglages_t n;
        prendre();
        n = pages.r;
        rendre();
        if (memcmp(&n, &ecrits, sizeof(n)) != 0)
        {
            memoire.putBytes("reglages", &n, sizeof(n));
            ecrits = n;
        }
    }
    if (son_ms && millis() - son_ms > 10000)            // les valeurs laissées : d'où repartira le premier cran, la prochaine fois
    {
        uint8_t v[NB_SONS_D_AVANT];
        son_ms = 0;
        prendre();
        memcpy(v, pages.son.v, sizeof(v));
        rendre();
        memoire.putBytes("son", v, sizeof(v));
    }
    if (rtc_chutes && millis() > 10000)
        rtc_chutes = 0;
}
