// TakoTakt Atelier : le larsen, sur un iPhone (voir larsen.h). Le micro de l'appareil, pendant que le son sort par son
// haut-parleur ou son écouteur. Un casque, filaire ou Bluetooth, une carte son : rien à craindre.
#include "materiel/larsen.h"

#include <atomic>

#include <AVFAudio/AVFAudio.h>

namespace atelier::materiel {

namespace {

bool du_chemin() {
    AVAudioSessionRouteDescription* chemin = AVAudioSession.sharedInstance.currentRoute;
    bool micro = false, dehors = false;
    for (AVAudioSessionPortDescription* p in chemin.inputs) micro = micro || [p.portType isEqualToString:AVAudioSessionPortBuiltInMic];
    for (AVAudioSessionPortDescription* p in chemin.outputs)
        dehors = dehors || [p.portType isEqualToString:AVAudioSessionPortBuiltInSpeaker] || [p.portType isEqualToString:AVAudioSessionPortBuiltInReceiver];
    return micro && dehors;
}

struct Chemin {
    // Tant qu'on ne sait pas, on se tait.
    std::atomic<bool> larsen{true};
    Chemin() {
        larsen = du_chemin();
        [NSNotificationCenter.defaultCenter addObserverForName:AVAudioSessionRouteChangeNotification
                                                        object:nil
                                                         queue:nil
                                                    usingBlock:^(NSNotification*) { larsen = du_chemin(); }];
    }
};

}  // namespace

bool ferait_un_larsen(const std::string&, const std::string&) {
    // Jamais défait : le programme l'écoute jusqu'au bout.
    static Chemin* const chemin = new Chemin();
    return chemin->larsen;
}

}  // namespace atelier::materiel
