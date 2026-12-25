// TakoTakt DS sur l'iPad mini : le son, et le micro du Lab.
//
// La sortie de l'iPad (RemoteIO, ce qu'iOS 9 offre de plus direct) tire les
// trames de l'anneau que remplit la console du jeu en scène (jeux_son), à
// 32 728,5 trames par seconde comme la DS, et les passe elle-même à sa
// fréquence. Une sortie changée (un casque branché), un appel ou une alarme
// finis, les services du son relancés : elle repart.
//
// Le micro du Lab : il le demande en entrant dans sa page Record (micro.c,
// dans le fil de sa console) et le rend en en sortant. Ici, sur le fil
// principal : l'autorisation d'iOS, demandée la première fois, puis la même
// unité refaite avec son entrée ouverte ; l'iPad joue et enregistre alors à la
// fois, et ce qu'il entend va au Lab à la fréquence qu'il demande
// (lab_micro_freq, lue à chaque ouverture). Fermé, l'iPad ne fait plus que
// jouer : pas de micro allumé pour rien. Le son s'arrête un instant à chaque
// changement de rôle.
//
// Le Lab sait si le son sort d'un casque (lab_casque) : dit au lancement et à
// chaque sortie changée.

#import <AVFoundation/AVFoundation.h>
#import <AudioToolbox/AudioToolbox.h>

#include "../../ios/TakoTaktDS/Pont.h"
#include "ipad.h"

static AudioUnit unite;
static bool micro_voulu, micro_ouvert;  // le Lab le demande ; l'unité l'a
static float entendu[8192];             // ce que le micro vient d'entendre (le fil du son seul)

// Dans le fil du son : rien n'y dort ni n'y prend de verrou.
static OSStatus tirer(void *rien, AudioUnitRenderActionFlags *drapeaux, const AudioTimeStamp *heure, UInt32 bus,
                      UInt32 trames, AudioBufferList *tampons)
{
    (void)rien;
    (void)drapeaux;
    (void)heure;
    (void)bus;
    if (tampons->mNumberBuffers >= 2 && tampons->mBuffers[0].mDataByteSize >= trames * sizeof(float) &&
        tampons->mBuffers[1].mDataByteSize >= trames * sizeof(float))
        jeux_son(tampons->mBuffers[0].mData, tampons->mBuffers[1].mData, (int)trames);
    else
        for (UInt32 i = 0; i < tampons->mNumberBuffers; i++)
            memset(tampons->mBuffers[i].mData, 0, tampons->mBuffers[i].mDataByteSize);
    return noErr;
}

// Le micro a des trames : les prendre, les donner au Lab.
static OSStatus ecouter(void *rien, AudioUnitRenderActionFlags *drapeaux, const AudioTimeStamp *heure, UInt32 bus,
                        UInt32 trames, AudioBufferList *inutile)
{
    (void)rien;
    (void)inutile;
    if (trames > sizeof(entendu) / sizeof(entendu[0]))
        return noErr;
    AudioBufferList tampons = { .mNumberBuffers = 1 };
    tampons.mBuffers[0].mNumberChannels = 1;
    tampons.mBuffers[0].mDataByteSize = trames * sizeof(float);
    tampons.mBuffers[0].mData = entendu;
    if (AudioUnitRender(unite, drapeaux, heure, bus, trames, &tampons) == noErr)
        lab_micro_trames(entendu, (int)trames);
    return noErr;
}

static void fermer(void)
{
    if (!unite)
        return;
    AudioOutputUnitStop(unite);
    AudioUnitUninitialize(unite);
    AudioComponentInstanceDispose(unite);
    unite = NULL;
    micro_ouvert = false;
}

static AudioStreamBasicDescription flottants(double frequence, UInt32 canaux)
{
    return (AudioStreamBasicDescription){
        .mSampleRate = frequence,
        .mFormatID = kAudioFormatLinearPCM,
        .mFormatFlags = kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked | kAudioFormatFlagIsNonInterleaved,
        .mBytesPerPacket = sizeof(float),
        .mFramesPerPacket = 1,
        .mBytesPerFrame = sizeof(float),
        .mChannelsPerFrame = canaux,
        .mBitsPerChannel = 8 * sizeof(float),
    };
}

static bool regler(AudioUnitPropertyID quoi, AudioUnitScope ou, AudioUnitElement bus, const void *valeur, UInt32 taille)
{
    return AudioUnitSetProperty(unite, quoi, ou, bus, valeur, taille) == noErr;
}

// Ouvre l'unité : la sortie à cette fréquence, deux voies de flottants, chacune
// dans son tampon, comme jeux_son les veut ; et l'entrée, si le micro est
// demandé, une voie à la fréquence du Lab.
static bool ouvrir(double frequence, bool micro)
{
    AudioComponentDescription sorte = {
        .componentType = kAudioUnitType_Output,
        .componentSubType = kAudioUnitSubType_RemoteIO,
        .componentManufacturer = kAudioUnitManufacturer_Apple,
    };
    AudioComponent composant = AudioComponentFindNext(NULL, &sorte);
    if (!composant || AudioComponentInstanceNew(composant, &unite) != noErr)
    {
        unite = NULL;
        return false;
    }
    AudioStreamBasicDescription format = flottants(frequence, 2);
    AURenderCallbackStruct appel = { tirer, NULL };
    bool faite = regler(kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, 0, &format, sizeof(format)) &&
                 regler(kAudioUnitProperty_SetRenderCallback, kAudioUnitScope_Input, 0, &appel, sizeof(appel));
    if (faite && micro)
    {
        UInt32 oui = 1;
        AudioStreamBasicDescription prise = flottants(lab_micro_freq(), 1);
        AURenderCallbackStruct entree = { ecouter, NULL };
        faite = regler(kAudioOutputUnitProperty_EnableIO, kAudioUnitScope_Input, 1, &oui, sizeof(oui)) &&
                regler(kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 1, &prise, sizeof(prise)) &&
                regler(kAudioOutputUnitProperty_SetInputCallback, kAudioUnitScope_Global, 1, &entree, sizeof(entree));
    }
    if (faite && AudioUnitInitialize(unite) == noErr)
    {
        micro_ouvert = micro;
        return true;
    }
    AudioComponentInstanceDispose(unite);
    unite = NULL;
    return false;
}

// Le son sort-il d'un casque ? iOS ne distingue pas une enceinte Bluetooth
// d'un casque : les deux comptent pour un casque. Le haut-parleur, AirPlay,
// HDMI : non.
static bool casque(AVAudioSession *session)
{
    NSArray<AVAudioSessionPortDescription *> *sorties = session.currentRoute.outputs;
    NSArray *casques = @[ AVAudioSessionPortHeadphones, AVAudioSessionPortBluetoothA2DP, AVAudioSessionPortBluetoothLE,
                          AVAudioSessionPortBluetoothHFP, AVAudioSessionPortUSBAudio ];
    for (AVAudioSessionPortDescription *s in sorties)
        if (![casques containsObject:s.portType])
            return false;
    return sorties.count > 0;
}

// Fait repartir le son, avec ou sans le micro selon ce que le Lab demande.
static void relancer(void)
{
    AVAudioSession *session = [AVAudioSession sharedInstance];
    if (unite && micro_ouvert != micro_voulu)
        fermer();
    if (!unite)
    {
        // Le haut-parleur plutôt que l'écouteur, quand l'iPad enregistre aussi.
        if (micro_voulu)
            [session setCategory:AVAudioSessionCategoryPlayAndRecord withOptions:AVAudioSessionCategoryOptionDefaultToSpeaker
                           error:NULL];
        else
            [session setCategory:AVAudioSessionCategoryPlayback error:NULL];
        [session setActive:YES error:NULL];
        if (micro_voulu && !ouvrir(TAKO_FREQ, true) && !ouvrir(32728, true))
        {
            // Pas d'entrée : le Lab l'apprend, et l'iPad revient à jouer seul.
            NSLog(@"TakoTakt DS : le micro ne s'ouvre pas.");
            micro_voulu = false;
            lab_micro_refuse();
            [session setCategory:AVAudioSessionCategoryPlayback error:NULL];
            [session setActive:YES error:NULL];
        }
        // La fréquence de la DS, au hertz près si la sortie refuse ses décimales
        // (quinze millionièmes plus bas : rien ne s'entend, et l'heure des trames
        // vient de la sortie).
        if (!unite && !ouvrir(TAKO_FREQ, false) && !ouvrir(32728, false))
        {
            NSLog(@"TakoTakt DS : la sortie du son ne s'ouvre pas.");
            return;
        }
    }
    OSStatus e = AudioOutputUnitStart(unite);
    if (e != noErr)
        NSLog(@"TakoTakt DS : la sortie du son ne démarre pas (%d).", (int)e);
    tako_latence(session.outputLatency + session.IOBufferDuration);
    lab_casque(casque(session));
}

// Le Lab ouvre ou ferme son micro : l'autorisation d'abord, demandée la
// première fois. Refusée, il l'apprend : sa page dit que le micro ne répond pas.
static void micro(bool ouvrir)
{
    micro_voulu = ouvrir;
    if (!ouvrir)
    {
        relancer();
        return;
    }
    AVAudioSession *session = [AVAudioSession sharedInstance];
    switch (session.recordPermission)
    {
    case AVAudioSessionRecordPermissionGranted:
        relancer();
        break;
    case AVAudioSessionRecordPermissionUndetermined:
        [session requestRecordPermission:^(BOOL accorde) {
            dispatch_async(dispatch_get_main_queue(), ^{
                if (!accorde)
                {
                    micro_voulu = false;
                    lab_micro_refuse();
                }
                else if (micro_voulu)
                    relancer();
            });
        }];
        break;
    default:
        micro_voulu = false;
        lab_micro_refuse();
        break;
    }
}

// Appelée dans le fil de la console du Lab : passer la main, sans attendre.
static void micro_demande(bool ouvrir)
{
    dispatch_async(dispatch_get_main_queue(), ^{
        micro(ouvrir);
    });
}

@interface Sortie : NSObject
@end

@implementation Sortie

- (void)changee:(NSNotification *)note
{
    relancer();
}

- (void)interrompue:(NSNotification *)note
{
    NSNumber *sorte = note.userInfo[AVAudioSessionInterruptionTypeKey];
    if (sorte.unsignedIntegerValue != AVAudioSessionInterruptionTypeEnded)
        return;
    [[AVAudioSession sharedInstance] setActive:YES error:NULL];
    relancer();
}

- (void)services:(NSNotification *)note
{
    // Les services du son d'iOS ont redémarré : l'unité d'avant ne vaut plus rien.
    fermer();
    relancer();
}

@end

void sortie_demarrer(void)
{
    static Sortie *oreille;
    if (oreille)
        return;
    oreille = [Sortie new];
    AVAudioSession *session = [AVAudioSession sharedInstance];
    [session setCategory:AVAudioSessionCategoryPlayback error:NULL];
    [session setPreferredIOBufferDuration:0.005 error:NULL];
    [session setActive:YES error:NULL];
    relancer();

    NSNotificationCenter *centre = [NSNotificationCenter defaultCenter];
    [centre addObserver:oreille selector:@selector(changee:) name:AVAudioSessionRouteChangeNotification object:session];
    [centre addObserver:oreille selector:@selector(interrompue:) name:AVAudioSessionInterruptionNotification object:session];
    [centre addObserver:oreille selector:@selector(services:) name:AVAudioSessionMediaServicesWereResetNotification object:session];

    if (session.recordPermission == AVAudioSessionRecordPermissionDenied)
        lab_micro_refuse();
    lab_micro_brancher(micro_demande);
}
