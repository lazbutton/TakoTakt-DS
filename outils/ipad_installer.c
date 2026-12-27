// TakoTakt : installer une app sur l'iPad branché (iOS 9, iOS 12), sans Xcode.
//
//   cc -o build/ipad/installer outils/ipad_installer.c -framework CoreFoundation
//   build/ipad/installer <l'app signée> [identifiant de l'iPad]
//   build/ipad/installer --journal <secondes> [identifiant de l'iPad]
//
// Xcode ne parle plus à un vieil iPad, mais macOS si : le Finder le
// synchronise encore, par sa bibliothèque MobileDevice. Elle n'a ni en-tête
// ni souche dans le SDK : on la charge à l'exécution et on y prend ce que
// font les outils d'installation depuis toujours (copier l'app sur
// l'appareil, puis demander à iOS de l'installer). L'iPad doit se fier à ce
// Mac (la question lui est posée au branchement). --journal montre ce
// qu'iOS écrit pendant ce temps : la raison d'une app qui ne s'ouvre pas.
// outils/ipad.sh (TakoTakt DS et le Lab, l'iPad mini 1) et mac/ipad/ipad.sh
// (Aquarium, l'iPad mini 2) le compilent et le lancent : --installer, --journal.

#include <CoreFoundation/CoreFoundation.h>
#include <dlfcn.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/select.h>
#include <time.h>

typedef struct am_device *appareil_t;

typedef struct
{
    appareil_t appareil;
    unsigned int message;       // 1 : branché
    void *abonnement;
} annonce_t;

enum { BRANCHE = 1 };
enum { PAR_USB = 1 };

static int (*AMDeviceNotificationSubscribe)(void (*)(annonce_t *, void *), unsigned, unsigned, void *, void **);
static int (*AMDeviceConnect)(appareil_t);
static int (*AMDeviceIsPaired)(appareil_t);
static int (*AMDevicePair)(appareil_t);
static int (*AMDeviceValidatePairing)(appareil_t);
static int (*AMDeviceStartSession)(appareil_t);
static int (*AMDeviceStopSession)(appareil_t);
static int (*AMDeviceDisconnect)(appareil_t);
static int (*AMDeviceGetInterfaceType)(appareil_t);
static CFStringRef (*AMDeviceCopyDeviceIdentifier)(appareil_t);
static CFTypeRef (*AMDeviceCopyValue)(appareil_t, CFStringRef, CFStringRef);
static int (*AMDeviceSecureTransferPath)(int, appareil_t, CFURLRef, CFDictionaryRef, int (*)(CFDictionaryRef, int), int);
static int (*AMDeviceSecureInstallApplication)(int, appareil_t, CFURLRef, CFDictionaryRef, int (*)(CFDictionaryRef, int), int);
static CFStringRef (*AMDCopyErrorText)(int);
static int (*AMDeviceSecureStartService)(appareil_t, CFStringRef, CFDictionaryRef, void **);
static int (*AMDServiceConnectionGetSocket)(void *);
static long (*AMDServiceConnectionReceive)(void *, void *, size_t);

static CFURLRef app;
static const char *voulu;       // l'identifiant de l'iPad, s'il est donné
static int fini = -1;           // le code de sortie, une fois l'installation tentée

static void dire(CFStringRef texte, char *ou, size_t place)
{
    if (!texte || CFGetTypeID(texte) != CFStringGetTypeID() || !CFStringGetCString(texte, ou, (CFIndex)place, kCFStringEncodingUTF8))
        snprintf(ou, place, "?");
}

static bool passe(int erreur, const char *quoi)
{
    if (!erreur)
        return true;
    char texte[256] = "";
    if (AMDCopyErrorText)
    {
        CFStringRef t = AMDCopyErrorText(erreur);
        dire(t, texte, sizeof(texte));
        if (t)
            CFRelease(t);
    }
    fprintf(stderr, "%s : échec 0x%08x %s\n", quoi, (unsigned)erreur, texte);
    return false;
}

static bool ouvrir(appareil_t a)
{
    if (!passe(AMDeviceConnect(a), "Joindre l'iPad"))
        return false;
    if (!AMDeviceIsPaired(a) && !passe(AMDevicePair(a), "Se faire connaître de l'iPad (y répondre « Se fier » à la question, iPad déverrouillé)"))
        return false;
    return passe(AMDeviceValidatePairing(a), "Se faire reconnaître de l'iPad (y répondre « Se fier », iPad déverrouillé)") &&
           passe(AMDeviceStartSession(a), "Ouvrir la session");
}

static void fermer(appareil_t a)
{
    AMDeviceStopSession(a);
    AMDeviceDisconnect(a);
}

// Où en est la copie ou l'installation : une ligne par état.
static int avance(CFDictionaryRef etat, int rien)
{
    (void)rien;
    static char dernier[128];
    char status[128];
    dire(CFDictionaryGetValue(etat, CFSTR("Status")), status, sizeof(status));
    if (strcmp(status, dernier))
    {
        int pour_cent = 0;
        CFNumberRef p = CFDictionaryGetValue(etat, CFSTR("PercentComplete"));
        if (p && CFGetTypeID(p) == CFNumberGetTypeID())
            CFNumberGetValue(p, kCFNumberIntType, &pour_cent);
        printf("  %3d %%  %s\n", pour_cent, status);
        snprintf(dernier, sizeof(dernier), "%s", status);
    }
    return 0;
}

static bool installer(appareil_t a)
{
    if (!ouvrir(a))
        return false;
    char sorte[64], version[64];
    CFTypeRef s = AMDeviceCopyValue(a, NULL, CFSTR("ProductType")), v = AMDeviceCopyValue(a, NULL, CFSTR("ProductVersion"));
    dire(s, sorte, sizeof(sorte));
    dire(v, version, sizeof(version));
    printf("%s, iOS %s\n", sorte, version);

    CFStringRef cles[] = { CFSTR("PackageType") }, valeurs[] = { CFSTR("Developer") };
    CFDictionaryRef options = CFDictionaryCreate(NULL, (const void **)cles, (const void **)valeurs, 1,
                                                 &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
    printf("Copie de l'app…\n");
    bool copiee = passe(AMDeviceSecureTransferPath(0, a, app, options, avance, 0), "Copier l'app sur l'iPad");
    fermer(a);
    if (!copiee || !ouvrir(a))
        return false;
    printf("Installation…\n");
    bool installee = passe(AMDeviceSecureInstallApplication(0, a, app, options, avance, 0), "Installer l'app");
    fermer(a);
    if (installee)
        printf("Installée.\n");
    return installee;
}

// Le journal de l'iPad (ce qu'iOS et les apps y écrivent), pendant « secondes » : pour voir pourquoi une
// app ne s'ouvre pas (« dyld: Symbol not found », une exception).
static int secondes;

static bool journal(appareil_t a)
{
    void *service = NULL;
    if (!ouvrir(a) || !passe(AMDeviceSecureStartService(a, CFSTR("com.apple.syslog_relay"), NULL, &service), "Ouvrir le journal"))
        return false;
    int prise = AMDServiceConnectionGetSocket(service);
    time_t fin = time(NULL) + secondes;
    static char tampon[16384];
    while (time(NULL) < fin)
    {
        fd_set lire;
        FD_ZERO(&lire);
        FD_SET(prise, &lire);
        struct timeval attente = { 1, 0 };
        if (select(prise + 1, &lire, NULL, NULL, &attente) <= 0)
            continue;
        long n = AMDServiceConnectionReceive(service, tampon, sizeof(tampon));
        if (n <= 0)
            break;
        for (long i = 0; i < n; i++)
            if (tampon[i])
                putchar(tampon[i]);
        fflush(stdout);
    }
    fermer(a);
    return true;
}

static void branche(annonce_t *annonce, void *rien)
{
    (void)rien;
    appareil_t a = annonce->appareil;
    if (annonce->message != BRANCHE || fini >= 0 || AMDeviceGetInterfaceType(a) != PAR_USB)
        return;
    char identifiant[128];
    CFStringRef id = AMDeviceCopyDeviceIdentifier(a);
    dire(id, identifiant, sizeof(identifiant));
    if (id)
        CFRelease(id);
    if (voulu && strcasecmp(voulu, identifiant))
        return;

    fini = (secondes ? journal(a) : installer(a)) ? 0 : 1;
    CFRunLoopStop(CFRunLoopGetCurrent());
}

int main(int argc, char **argv)
{
    if (argc < 2)
    {
        fprintf(stderr, "Usage : %s <app signée> [identifiant de l'iPad]\n        %s --journal <secondes> [identifiant de l'iPad]\n", argv[0], argv[0]);
        return 2;
    }
    if (!strcmp(argv[1], "--journal"))
    {
        secondes = argc > 2 ? atoi(argv[2]) : 0;
        if (secondes <= 0)
            secondes = 10;
        argv++;
        argc--;
    }
    voulu = argc > 2 ? argv[2] : NULL;
    void *b = dlopen("/System/Library/PrivateFrameworks/MobileDevice.framework/MobileDevice", RTLD_NOW);
    if (!b)
    {
        fprintf(stderr, "La bibliothèque MobileDevice de macOS ne se charge pas : %s\n", dlerror());
        return 2;
    }
    #define PRENDRE(f) \
        if (!(f = dlsym(b, #f))) \
        { \
            fprintf(stderr, "MobileDevice n'a plus %s.\n", #f); \
            return 2; \
        }
    PRENDRE(AMDeviceNotificationSubscribe)
    PRENDRE(AMDeviceConnect)
    PRENDRE(AMDeviceIsPaired)
    PRENDRE(AMDevicePair)
    PRENDRE(AMDeviceValidatePairing)
    PRENDRE(AMDeviceStartSession)
    PRENDRE(AMDeviceStopSession)
    PRENDRE(AMDeviceDisconnect)
    PRENDRE(AMDeviceGetInterfaceType)
    PRENDRE(AMDeviceCopyDeviceIdentifier)
    PRENDRE(AMDeviceCopyValue)
    PRENDRE(AMDeviceSecureTransferPath)
    PRENDRE(AMDeviceSecureInstallApplication)
    PRENDRE(AMDeviceSecureStartService)
    PRENDRE(AMDServiceConnectionGetSocket)
    PRENDRE(AMDServiceConnectionReceive)
    AMDCopyErrorText = dlsym(b, "AMDCopyErrorText");

    CFStringRef chemin = CFStringCreateWithCString(NULL, argv[1], kCFStringEncodingUTF8);
    CFURLRef relatif = CFURLCreateWithFileSystemPath(NULL, chemin, kCFURLPOSIXPathStyle, true);
    app = CFURLCopyAbsoluteURL(relatif);

    void *abonnement;
    if (AMDeviceNotificationSubscribe(branche, 0, 0, NULL, &abonnement))
    {
        fprintf(stderr, "MobileDevice n'annonce pas les appareils.\n");
        return 2;
    }
    // Les appareils déjà branchés s'annoncent aussitôt.
    CFRunLoopRunInMode(kCFRunLoopDefaultMode, 15, false);
    if (fini < 0)
    {
        fprintf(stderr, "Aucun iPad branché en USB%s%s.\n", voulu ? " ne porte l'identifiant " : "", voulu ? voulu : "");
        return 1;
    }
    return fini;
}
