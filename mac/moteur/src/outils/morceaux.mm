// TakoTakt Atelier : poser un morceau dans un dossier partagé (voir morceaux.h).
#include <cfloat>

#include "outils/morceaux.h"

#include <array>
#include <cerrno>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string_view>

#include <copyfile.h>
#include <fcntl.h>
#include <sys/stat.h>
#include <sys/stdio.h>
#include <unistd.h>

#include <CommonCrypto/CommonDigest.h>
#import <Foundation/Foundation.h>

namespace atelier::outils {

namespace {

std::string en_hexa(const std::uint8_t* o, std::size_t n) {
    constexpr char CHIFFRES[] = "0123456789abcdef";
    std::string s;
    for (std::size_t i = 0; i < n; i++) {
        s.push_back(CHIFFRES[o[i] >> 4]);
        s.push_back(CHIFFRES[o[i] & 15]);
    }
    return s;
}

NSString* texte(const std::string& s) { return [NSFileManager.defaultManager stringWithFileSystemRepresentation:s.c_str() length:s.size()]; }
NSURL* adresse(const std::string& chemin) { return [NSURL fileURLWithPath:texte(chemin) isDirectory:NO]; }

// Certains volumes ne savent pas échanger deux fichiers (une clé en FAT, un partage du réseau).
bool sans_echange(int e) { return e == ENOTSUP || e == EINVAL; }

// L'échange en trois pas, là où il n'existe pas : ce que tenait la cible est copié d'abord, et finit dans « pret » comme avec
// l'autre. Entre la copie et le remplacement, un autre pourrait écrire : on ne sait pas mieux faire sur ces volumes.
bool echanger_a_la_main(const std::string& cible, const std::string& pret) {
    const std::string avant = pret + ".avant";
    if (copyfile(cible.c_str(), avant.c_str(), nullptr, COPYFILE_ALL | COPYFILE_EXCL) != 0) return false;
    if (std::rename(pret.c_str(), cible.c_str()) != 0) {
        const int e = errno;
        unlink(avant.c_str());
        errno = e;
        return false;
    }
    return std::rename(avant.c_str(), pret.c_str()) == 0;
}
bool echanger(const std::string& cible, const std::string& pret) {
    if (renamex_np(pret.c_str(), cible.c_str(), RENAME_SWAP) == 0) return true;
    return sans_echange(errno) && echanger_a_la_main(cible, pret);
}
// Met « de » à « vers », jamais par-dessus.
bool mettre(const std::string& de, const std::string& vers) {
    if (renamex_np(de.c_str(), vers.c_str(), RENAME_EXCL) == 0) return true;
    if (!sans_echange(errno)) return false;
    if (link(de.c_str(), vers.c_str()) == 0) return unlink(de.c_str()) == 0;
    if (errno == EEXIST) return false;
    if (access(vers.c_str(), F_OK) == 0) {
        errno = EEXIST;
        return false;
    }
    return std::rename(de.c_str(), vers.c_str()) == 0;
}

// Une fois que personne d'autre n'y écrit (pour ceux qui passent par là : iCloud, Fichiers, une autre app).
Pose poser_ici(const std::string& cible, const std::string& pret, const std::string& attendue, int& erreur, void (*entre)()) {
    const auto rate = [&erreur] {
        erreur = errno;
        return Pose::rate;
    };
    if (attendue.empty()) return mettre(pret, cible) ? Pose::fait : (errno == EEXIST ? Pose::pris : rate());
    const std::string la = sha256_de(cible);
    if (la.empty()) return errno == ENOENT ? Pose::absent : rate();
    if (la != attendue) return Pose::change;
    const std::string notre = sha256_de(pret);
    if (notre.empty()) return rate();
    if (entre != nullptr) entre();
    if (!echanger(cible, pret)) return errno == ENOENT ? Pose::absent : rate();
    // Ce qu'on a remplacé est dans « pret » : c'est bien ce qu'on croyait ?
    if (sha256_de(pret) == attendue) return Pose::fait;
    // Non : un autre a écrit entre-temps. On lui rend sa place, si elle est encore à nous.
    if (sha256_de(cible) != notre || !echanger(cible, pret)) return Pose::tiers;
    return sha256_de(pret) == notre ? Pose::change : Pose::tiers;
}

const char* mot(Pose p) {
    switch (p) {
        case Pose::fait: return "fait";
        case Pose::change: return "change";
        case Pose::absent: return "absent";
        case Pose::pris: return "pris";
        case Pose::tiers: return "tiers";
        case Pose::rate: return "rate";
    }
    return "rate";
}
int repondre(Pose p, int erreur) {
    if (p == Pose::rate) {
        std::fprintf(stderr, "atelier-moteur : %s\n", std::strerror(erreur));
        std::printf("rate %d\n", erreur);
    } else {
        std::printf("%s\n", mot(p));
    }
    return std::fflush(stdout) == 0 ? 0 : 1;
}

NSString* sha256_de_donnees(NSData* d) {
    std::array<std::uint8_t, CC_SHA256_DIGEST_LENGTH> o{};
    CC_SHA256(d.bytes, static_cast<CC_LONG>(d.length), o.data());
    return @(en_hexa(o.data(), o.size()).c_str());
}
NSData* octets_de(NSFileVersion* v) { return [NSData dataWithContentsOfURL:v.URL options:0 error:nil]; }
NSArray<NSFileVersion*>* mises_de_cote(NSURL* morceau) {
    NSArray<NSFileVersion*>* v = [NSFileVersion unresolvedConflictVersionsOfItemAtURL:morceau];
    return v == nil ? @[] : v;
}

// Quand deux appareils ont changé le même morceau, iCloud en garde un sous son nom, et met l'autre de côté : rien ne le
// montre, et il finirait oublié.
int conflits(const std::string& dossier, const std::string& travail) {
    NSURL* la = [NSURL fileURLWithPath:texte(dossier) isDirectory:YES];
    NSArray<NSURL*>* tous = [NSFileManager.defaultManager contentsOfDirectoryAtURL:la
                                                        includingPropertiesForKeys:nil
                                                                           options:NSDirectoryEnumerationSkipsHiddenFiles
                                                                             error:nil];
    for (NSURL* u in tous) {
        if (![u.pathExtension isEqualToString:@"atelier"]) continue;
        for (NSFileVersion* v in mises_de_cote(u)) {
            NSData* d = octets_de(v);
            if (d == nil) continue;             // pas encore descendue : la prochaine fois
            NSString* nom = [NSString stringWithFormat:@"conflit-%@", NSUUID.UUID.UUIDString];
            if (![d writeToFile:[texte(travail) stringByAppendingPathComponent:nom] options:NSDataWritingWithoutOverwriting error:nil]) continue;
            NSString* appareil = v.localizedNameOfSavingComputer;
            NSDictionary* dit = @{
                @"morceau" : u.lastPathComponent,
                @"appareil" : appareil == nil ? @"" : appareil,
                @"fichier" : nom,
                @"empreinte" : sha256_de_donnees(d),
            };
            NSData* ligne = [NSJSONSerialization dataWithJSONObject:dit options:0 error:nil];
            std::printf("%.*s\n", static_cast<int>(ligne.length), static_cast<const char*>(ligne.bytes));
        }
    }
    return std::fflush(stdout) == 0 ? 0 : 1;
}
int resolus(const std::string& morceau, int argc, char** argv) {
    for (NSFileVersion* v in mises_de_cote(adresse(morceau))) {
        NSData* d = octets_de(v);
        if (d == nil) continue;
        NSString* e = sha256_de_donnees(d);
        for (int i = 3; i < argc; i++) {
            if (![e isEqualToString:@(argv[i])]) continue;
            v.resolved = YES;
            [v removeAndReturnError:nil];
            break;
        }
    }
    return 0;
}

}  // namespace

std::string sha256_de(const std::string& chemin) {
    // O_NONBLOCK : un tube nommé posé là ne nous retient pas.
    const int f = open(chemin.c_str(), O_RDONLY | O_NONBLOCK | O_CLOEXEC);
    if (f < 0) return {};
    CC_SHA256_CTX c;
    CC_SHA256_Init(&c);
    std::array<std::uint8_t, 65536> t{};
    ssize_t n = 0;
    while ((n = read(f, t.data(), t.size())) > 0) CC_SHA256_Update(&c, t.data(), static_cast<CC_LONG>(n));
    const int e = errno;
    close(f);
    if (n < 0) {
        errno = e;
        return {};
    }
    std::array<std::uint8_t, CC_SHA256_DIGEST_LENGTH> o{};
    CC_SHA256_Final(o.data(), &c);
    return en_hexa(o.data(), o.size());
}

Pose poser(const std::string& cible, const std::string& pret, const std::string& empreinte, int& erreur, void (*entre)()) {
    __block Pose p = Pose::rate;
    __block bool fait = false;
    __block int e = 0;
    const std::string *c = &cible, *q = &pret, *a = &empreinte;
    NSFileCoordinator* coordination = [[NSFileCoordinator alloc] initWithFilePresenter:nil];
    [coordination coordinateWritingItemAtURL:adresse(cible)
                                     options:NSFileCoordinatorWritingForReplacing
                                       error:nil
                                  byAccessor:^(NSURL*) {
                                      int dite = 0;
                                      p = poser_ici(*c, *q, *a, dite, entre);
                                      e = dite;
                                      fait = true;
                                  }];
    // La coordination refusée n'empêche pas d'écrire : l'échange, lui, ne perd toujours rien.
    if (!fait) return poser_ici(cible, pret, empreinte, erreur, entre);
    erreur = e;
    return p;
}

Pose deplacer(const std::string& de, const std::string& vers, int& erreur) {
    __block Pose p = Pose::rate;
    __block bool fait = false;
    __block int e = 0;
    const std::string *d = &de, *v = &vers;
    int (^bouger)(void) = ^{
        // « night bus » devient « Night Bus » : c'est le même fichier, qui n'est pas dans son propre chemin.
        struct stat a, b;
        const bool lui = stat(d->c_str(), &a) == 0 && stat(v->c_str(), &b) == 0 && a.st_dev == b.st_dev && a.st_ino == b.st_ino;
        if (lui ? std::rename(d->c_str(), v->c_str()) == 0 : mettre(*d, *v)) p = Pose::fait;
        else if (errno == EEXIST) p = Pose::pris;
        else if (errno == ENOENT) p = Pose::absent;
        else return errno;
        return 0;
    };
    NSURL *depart = adresse(de), *arrivee = adresse(vers);
    NSFileCoordinator* coordination = [[NSFileCoordinator alloc] initWithFilePresenter:nil];
    [coordination coordinateWritingItemAtURL:depart
                                     options:NSFileCoordinatorWritingForMoving
                            writingItemAtURL:arrivee
                                     options:NSFileCoordinatorWritingForReplacing
                                       error:nil
                                  byAccessor:^(NSURL*, NSURL*) {
                                      e = bouger();
                                      fait = true;
                                      if (p == Pose::fait) [coordination itemAtURL:depart didMoveToURL:arrivee];
                                  }];
    if (!fait) e = bouger();
    erreur = e;
    return p;
}

bool commande_morceaux(int argc, char** argv, int& code) {
    @autoreleasepool {
        const std::string_view quoi = argc > 1 ? argv[1] : "";
        int erreur = 0;
        if (quoi == "--poser" && (argc == 4 || argc == 5)) {
            const Pose p = poser(argv[2], argv[3], argc == 5 ? argv[4] : "", erreur);
            code = repondre(p, erreur);
        } else if (quoi == "--deplacer" && argc == 4) {
            const Pose p = deplacer(argv[2], argv[3], erreur);
            code = repondre(p, erreur);
        } else if (quoi == "--conflits" && argc == 4) {
            code = conflits(argv[2], argv[3]);
        } else if (quoi == "--resolus" && argc > 3) {
            code = resolus(argv[2], argc, argv);
        } else {
            return false;
        }
        return true;
    }
}

}  // namespace atelier::outils
