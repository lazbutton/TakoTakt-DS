// TakoTakt DS sur l'iPad mini : le son.
//
// La sortie de l'iPad (RemoteIO, ce qu'iOS 9 offre de plus direct) tire les
// trames de l'anneau que remplit la console (tako_son de son.c), à 32 728,5
// trames par seconde comme la DS, et les passe elle-même à sa fréquence. Une
// sortie changée (un casque branché), un appel ou une alarme finis, les
// services du son relancés : elle repart.

#import <AVFoundation/AVFoundation.h>
#import <AudioToolbox/AudioToolbox.h>

#include "../../ios/TakoTaktDS/Pont.h"
#include "ipad.h"

static AudioUnit sortie;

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
        tako_son(tampons->mBuffers[0].mData, tampons->mBuffers[1].mData, (int)trames);
    else
        for (UInt32 i = 0; i < tampons->mNumberBuffers; i++)
            memset(tampons->mBuffers[i].mData, 0, tampons->mBuffers[i].mDataByteSize);
    return noErr;
}

static void fermer(void)
{
    if (!sortie)
        return;
    AudioOutputUnitStop(sortie);
    AudioUnitUninitialize(sortie);
    AudioComponentInstanceDispose(sortie);
    sortie = NULL;
}

// Ouvre la sortie à cette fréquence : deux voies de flottants, chacune dans
// son tampon, comme tako_son les veut.
static bool ouvrir(double frequence)
{
    AudioComponentDescription sorte = {
        .componentType = kAudioUnitType_Output,
        .componentSubType = kAudioUnitSubType_RemoteIO,
        .componentManufacturer = kAudioUnitManufacturer_Apple,
    };
    AudioComponent composant = AudioComponentFindNext(NULL, &sorte);
    if (!composant || AudioComponentInstanceNew(composant, &sortie) != noErr)
    {
        sortie = NULL;
        return false;
    }
    AudioStreamBasicDescription format = {
        .mSampleRate = frequence,
        .mFormatID = kAudioFormatLinearPCM,
        .mFormatFlags = kAudioFormatFlagIsFloat | kAudioFormatFlagIsPacked | kAudioFormatFlagIsNonInterleaved,
        .mBytesPerPacket = sizeof(float),
        .mFramesPerPacket = 1,
        .mBytesPerFrame = sizeof(float),
        .mChannelsPerFrame = 2,
        .mBitsPerChannel = 8 * sizeof(float),
    };
    AURenderCallbackStruct appel = { tirer, NULL };
    if (AudioUnitSetProperty(sortie, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, 0, &format, sizeof(format)) == noErr &&
        AudioUnitSetProperty(sortie, kAudioUnitProperty_SetRenderCallback, kAudioUnitScope_Input, 0, &appel, sizeof(appel)) == noErr &&
        AudioUnitInitialize(sortie) == noErr)
        return true;
    AudioComponentInstanceDispose(sortie);
    sortie = NULL;
    return false;
}

static void relancer(void)
{
    // La fréquence de la DS, au hertz près si la sortie refuse ses décimales
    // (quinze millionièmes plus bas : rien ne s'entend, et l'heure des trames
    // vient de la sortie).
    if (!sortie && !ouvrir(TAKO_FREQ) && !ouvrir(32728))
    {
        NSLog(@"TakoTakt DS : la sortie du son ne s'ouvre pas.");
        return;
    }
    OSStatus e = AudioOutputUnitStart(sortie);
    if (e != noErr)
        NSLog(@"TakoTakt DS : la sortie du son ne démarre pas (%d).", (int)e);
    AVAudioSession *session = [AVAudioSession sharedInstance];
    tako_latence(session.outputLatency + session.IOBufferDuration);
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
    // Les services du son d'iOS ont redémarré : la sortie d'avant ne vaut plus rien.
    fermer();
    [[AVAudioSession sharedInstance] setActive:YES error:NULL];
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
}
