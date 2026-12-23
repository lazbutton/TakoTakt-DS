// TakoTakt Atelier : le WAV en 16 bits (outils/wav.h). L'arrondi, l'écrêtage, et le tramage : ce qui est sous le dernier
// chiffre se perd dans un souffle, sans suivre le son.
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <string>
#include <vector>

#include "essai.h"
#include "mesures/banc.h"
#include "outils/lecture.h"
#include "outils/wav.h"

using namespace atelier;
using namespace atelier::essais;
using outils::EcritureWav;
using outils::FormatWav;

namespace {

Wav ecrire(const Dossier& d, const banc::Signal& s, bool dispersion, std::uint64_t* ecretees = nullptr) {
    EcritureWav w;
    std::string pourquoi;
    VERIFIER(w.ouvrir(d / "x.wav", 48000, FormatWav::entier16, pourquoi, dispersion) && w.ecrire(s.data(), s.data(), s.size()) && w.terminer(pourquoi));
    if (ecretees != nullptr) *ecretees = w.ecretees();
    return lire_wav(d / "x.wav");
}

}  // namespace

ESSAI(live_le_wav_en_16_bits) {
    Dossier d;
    std::uint64_t ecretees = 0;
    const banc::Signal s = {0, 0.5, -0.5, 1, -1, 1.5, -1.5, 1.0 / 32768, 0.4 / 32768, 0.6 / 32768};
    const Wav w = ecrire(d, s, false, &ecretees);
    VERIFIER(w.bon && w.format == 1 && w.bits == 16 && w.frequence == 48000 && w.gauche.size() == s.size());
    VERIFIER(octets_de(d / "x.wav").size() == 44 + 4 * s.size());
    const double attendus[] = {0, 0.5, -0.5, 32767.0 / 32768, -1, 32767.0 / 32768, -1, 1.0 / 32768, 0, 1.0 / 32768};
    for (std::size_t i = 0; i < s.size(); i++) VERIFIER(w.gauche[i] == attendus[i] && w.droite[i] == attendus[i]);
    VERIFIER(ecretees == 6);
    // Un sinus à −100 dB : arrondi sans tramage, il disparaît ; avec, il est là, à son niveau, dans un souffle égal.
    const banc::Signal faible = banc::sinus(1000, 1e-5, 48000, 1 << 17);
    VERIFIER(banc::niveaux(ecrire(d, faible, false).gauche).crete_db < -300);
    const Wav t = ecrire(d, faible, true);
    VERIFIER_PROCHE(banc::raie_db(t.gauche, 48000, 1000), -100, 1);
    // À −80 dB, les harmoniques de l'arrondi n'en sortent plus.
    const banc::Signal bas = banc::sinus(1000, 1e-4, 48000, 1 << 17);
    const double sans = banc::distorsion_db(ecrire(d, bas, false).gauche, 48000, 1000), avec = banc::distorsion_db(ecrire(d, bas, true).gauche, 48000, 1000);
    banc::Signal souffle = ecrire(d, bas, true).gauche;
    for (std::size_t i = 0; i < souffle.size(); i++) souffle[i] -= bas[i];
    std::printf("    un sinus à −80 dB : ses harmoniques à %.0f dB sous lui sans tramage, à %.0f avec ; le souffle : %.1f dB\n", sans, avec, banc::niveaux(souffle).rms_db);
    VERIFIER(sans > -30 && avec < -40);
    // Le silence reste le silence.
    VERIFIER(banc::niveaux(ecrire(d, banc::silence(1000), true).gauche).crete_db < -300);
}
