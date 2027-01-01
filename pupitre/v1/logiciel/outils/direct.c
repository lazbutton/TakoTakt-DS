// Parler à la carte droit par sa prise USB, sans le MIDI du Mac, quand il l'a perdue : direct etat | logiciel
//   etat : ce qu'elle dit d'elle ; logiciel : elle redémarre pour en recevoir un nouveau, sans toucher à son bouton BOOT.
// Ne prend la prise MIDI que si personne ne s'en sert : tant que le Mac la tient, c'est à lui (outils/parler.swift).
#include <CoreFoundation/CoreFoundation.h>
#include <IOKit/IOCFPlugIn.h>
#include <IOKit/IOKitLib.h>
#include <IOKit/usb/IOUSBLib.h>
#include <stdio.h>
#include <string.h>

typedef IOUSBInterfaceInterface300 **prise_t;
static int nombre(io_service_t s, CFStringRef quoi)
{
    int v = -1; CFTypeRef o = IORegistryEntrySearchCFProperty(s, kIOServicePlane, quoi, NULL, kIORegistryIterateParents);
    if (o && CFGetTypeID(o) == CFNumberGetTypeID()) CFNumberGetValue(o, kCFNumberIntType, &v);
    if (o) CFRelease(o);
    return v;
}
static bool est_pupitre(io_service_t s)
{
    char nom[64] = ""; CFTypeRef o = IORegistryEntrySearchCFProperty(s, kIOServicePlane, CFSTR("USB Product Name"), NULL, kIORegistryIterateParents | kIORegistryIterateRecursively);
    if (o && CFGetTypeID(o) == CFStringGetTypeID()) CFStringGetCString(o, nom, sizeof(nom), kCFStringEncodingUTF8);
    if (o) CFRelease(o);
    return !strcmp(nom, "Pupitre") && nombre(s, CFSTR("bInterfaceClass")) == 1 && nombre(s, CFSTR("bInterfaceSubClass")) == 3;
}
static prise_t trouver(void)
{
    io_iterator_t i; prise_t p = NULL;
    if (IOServiceGetMatchingServices(kIOMainPortDefault, IOServiceMatching("IOUSBHostInterface"), &i)) return NULL;
    for (io_service_t s; !p && (s = IOIteratorNext(i)); IOObjectRelease(s))
    {
        IOCFPlugInInterface **g = NULL; SInt32 rang;
        if (!est_pupitre(s) || IOCreatePlugInInterfaceForService(s, kIOUSBInterfaceUserClientTypeID, kIOCFPlugInInterfaceID, &g, &rang) || !g) continue;
        (*g)->QueryInterface(g, CFUUIDGetUUIDBytes(kIOUSBInterfaceInterfaceID300), (LPVOID *)&p); (*g)->Release(g);
    }
    IOObjectRelease(i); return p;
}
/** Un message SysEx, en paquets de quatre octets, comme l'USB-MIDI les veut. */
static IOReturn dire(prise_t p, int tuyau, const uint8_t *m, int n)
{
    uint8_t o[256] = { 0 }; int k = 0;
    for (int i = 0; i < n; i += 3) { const int r = n - i; o[k] = r > 3 ? 4 : (uint8_t)(4 + r); memcpy(o + k + 1, m + i, (size_t)(r > 3 ? 3 : r)); k += 4; }
    return (*p)->WritePipeTO(p, (UInt8)tuyau, o, (UInt32)k, 500, 500);
}
int main(int c, char **v)
{
    const bool etat = c > 1 && !strcmp(v[1], "etat"); if (c < 2 || (!etat && strcmp(v[1], "logiciel"))) { puts("direct etat | logiciel"); return 1; }
    prise_t p = trouver(); if (!p) { puts("absent"); return 2; }
    if ((*p)->USBInterfaceOpen(p)) { puts("le Mac la tient : outils/parler"); return 3; }
    UInt8 nb = 0; int va = 0, vient = 0; (*p)->GetNumEndpoints(p, &nb);
    for (int k = 1; k <= nb; k++) { UInt8 sens, num, sorte, inter; UInt16 l; if (!(*p)->GetPipeProperties(p, (UInt8)k, &sens, &num, &sorte, &l, &inter) && sorte == kUSBBulk) { if (sens == kUSBOut) va = k; else vient = k; } }
    const uint8_t DEMANDE[] = { 0xF0, 0x7D, 0x54, 0x4B, 6, 0xF7 }, FLASH[] = { 0xF0, 0x7D, 0x54, 0x4B, 5, 'F', 'L', 'A', 'S', 'H', 0xF7 };
    IOReturn r = etat ? dire(p, va, DEMANDE, sizeof(DEMANDE)) : dire(p, va, FLASH, sizeof(FLASH)); if (r) printf("elle ne prend rien (%x)\n", r);
    if (!r && !etat) puts("elle redémarre");
    if (!r && etat)
    {
        static uint8_t t[2048]; int k = 0, fini = 0;
        for (int essai = 0; essai < 40 && !fini; essai++)
        {
            uint8_t o[64]; UInt32 l = sizeof(o); if ((*p)->ReadPipeTO(p, (UInt8)vient, o, &l, 100, 100)) { (*p)->ClearPipeStallBothEnds(p, (UInt8)vient); continue; }
            for (UInt32 i = 0; i + 3 < l && !fini; i += 4) { const int q = o[i] & 15, u = q == 4 || q == 7 ? 3 : q == 6 ? 2 : q == 5 ? 1 : 0; for (int j = 1; j <= u && k < 2047; j++) { if (o[i + (UInt32)j] == 0xF0) k = 0; t[k++] = o[i + (UInt32)j]; if (o[i + (UInt32)j] == 0xF7) fini = 1; } }
        }
        if (fini && k > 6 && t[4] == 0x46) { t[k - 1] = 0; puts((char *)t + 5); } else { puts("muet"); r = 1; }
    }
    (*p)->USBInterfaceClose(p); (*p)->Release(p); return r ? 4 : 0;
}
