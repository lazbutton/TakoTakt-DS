// TakoTakt DS sur l'iPad mini : importer un son, partager un fichier.
//
// Un jeu demande par coque_demander (ios/TakoTaktDS/coque.c), dans le fil de
// sa console ; ici, sur le fil principal, le sélecteur de fichiers d'iOS ou
// sa feuille de partage. Un son peut aussi arriver sans qu'on le demande :
// « Ouvrir avec » ou AirDrop (Info.plist annonce les sons ; main.m les passe à
// « ouvrir »).
//
// Un son choisi (WAV, AIFF, MP3, M4A : tout ce qu'iOS sait lire) est récrit en
// WAV 16 bits dans takotakt/import/, à sa fréquence, un ou deux canaux. Il
// s'écrit à côté, puis prend sa place d'un coup : un fichier d'import/ est
// toujours entier. Il garde son nom, ramené aux règles de la carte (63
// octets) ; pris par un autre son, « kick 2 ». Rien ne revient au jeu : il
// relit le dossier. Un échec, c'est une alerte d'iOS, en français pour
// TakoTakt DS, en anglais pour le Lab.
//
// Moins que l'app iPhone : un fichier à la fois (iOS 9 n'en laisse choisir
// qu'un, et pas de dossier), pas de zip. Le sélecteur d'iOS 9 demande iCloud
// à l'app : signée sans lui, elle le dit au lieu de l'ouvrir.

#import <AudioToolbox/AudioToolbox.h>

#include "../../ios/TakoTaktDS/Pont.h"
#import "Fichiers.h"
#include "ipad.h"

@interface Fichiers () <UIDocumentPickerDelegate>
@end

static Fichiers *unique;
static BOOL pour_le_lab;        // le jeu qui a demandé le dernier import

static UIViewController *racine(void)
{
    return [UIApplication sharedApplication].keyWindow.rootViewController;
}

// Importer

/// Un nom que la carte accepte (nom_simple de stockage.c) : ni « / », ni « \ », ni « : », ni caractère de
/// contrôle, pas de point au début, 63 octets au plus, extension comprise. Les accents composés, comme les
/// polices de la DS les attendent.
static NSString *nom_de_carte(NSString *nom, int n)
{
    NSString *suite = [NSString stringWithFormat:@"%@.wav", n > 1 ? [NSString stringWithFormat:@" %d", n] : @""];
    NSMutableCharacterSet *interdits = [NSMutableCharacterSet characterSetWithCharactersInString:@"/\\:"];
    [interdits formUnionWithCharacterSet:[NSCharacterSet controlCharacterSet]];
    NSMutableString *s = [[[nom.precomposedStringWithCanonicalMapping componentsSeparatedByCharactersInSet:interdits]
        componentsJoinedByString:@"_"] mutableCopy];
    while (s.length && ([s hasPrefix:@"."] || [s hasPrefix:@" "]))
        [s deleteCharactersInRange:NSMakeRange(0, 1)];
    while (s.length && [s lengthOfBytesUsingEncoding:NSUTF8StringEncoding] + [suite lengthOfBytesUsingEncoding:NSUTF8StringEncoding] > 63)
        [s deleteCharactersInRange:[s rangeOfComposedCharacterSequenceAtIndex:s.length - 1]];
    NSString *net = [s stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceCharacterSet]];
    return [(net.length ? net : @"son") stringByAppendingString:suite];
}

static void octets(FILE *f, uint32_t v, int n)
{
    for (int i = 0; i < n; i++)
        fputc((int)(v >> (8 * i) & 0xFF), f);
}

/// Les 44 octets d'un WAV 16 bits.
static void entete(FILE *f, uint32_t taille, uint32_t frequence, uint32_t canaux)
{
    fwrite("RIFF", 1, 4, f);
    octets(f, 36 + taille, 4);
    fwrite("WAVEfmt ", 1, 8, f);
    octets(f, 16, 4);
    octets(f, 1, 2);
    octets(f, canaux, 2);
    octets(f, frequence, 4);
    octets(f, frequence * canaux * 2, 4);
    octets(f, canaux * 2, 2);
    octets(f, 16, 2);
    fwrite("data", 1, 4, f);
    octets(f, taille, 4);
}

/// Récrit un son en WAV 16 bits, par blocs : sa fréquence, un ou deux canaux. 0 : fait ; 1 : illisible ;
/// 2 : l'écriture a échoué (l'iPad est plein).
static int convertir(NSURL *son, NSString *sortie)
{
    ExtAudioFileRef lu = NULL;
    if (ExtAudioFileOpenURL((__bridge CFURLRef)son, &lu) != noErr || !lu)
        return 1;
    AudioStreamBasicDescription origine = { 0 };
    UInt32 taille = sizeof(origine);
    int resultat = 1;
    FILE *f = NULL;
    if (ExtAudioFileGetProperty(lu, kExtAudioFileProperty_FileDataFormat, &taille, &origine) == noErr &&
        origine.mSampleRate >= 1 && origine.mChannelsPerFrame >= 1)
    {
        uint32_t canaux = origine.mChannelsPerFrame > 1 ? 2 : 1, frequence = (uint32_t)(origine.mSampleRate + 0.5);
        AudioStreamBasicDescription voulu = {
            .mSampleRate = origine.mSampleRate,
            .mFormatID = kAudioFormatLinearPCM,
            .mFormatFlags = kAudioFormatFlagIsSignedInteger | kAudioFormatFlagIsPacked,
            .mBytesPerPacket = 2 * canaux,
            .mFramesPerPacket = 1,
            .mBytesPerFrame = 2 * canaux,
            .mChannelsPerFrame = canaux,
            .mBitsPerChannel = 16,
        };
        if (ExtAudioFileSetProperty(lu, kExtAudioFileProperty_ClientDataFormat, sizeof(voulu), &voulu) == noErr)
        {
            f = fopen(sortie.fileSystemRepresentation, "wb");
            resultat = f ? 0 : 2;
            // L'en-tête se récrit à la fin : la longueur annoncée d'un MP3 n'est qu'une estimation.
            if (f)
                entete(f, 0, frequence, canaux);
            static int16_t bloc[32768];
            uint64_t ecrits = 0;
            while (f && resultat == 0)
            {
                AudioBufferList tampons = { .mNumberBuffers = 1 };
                tampons.mBuffers[0].mNumberChannels = canaux;
                tampons.mBuffers[0].mDataByteSize = sizeof(bloc);
                tampons.mBuffers[0].mData = bloc;
                UInt32 trames = (UInt32)(sizeof(bloc) / (2 * canaux));
                // Un fichier coupé net : ce qui a pu se lire est gardé.
                if (ExtAudioFileRead(lu, &trames, &tampons) != noErr || trames == 0)
                    break;
                size_t n = (size_t)trames * 2 * canaux;
                // La taille d'un WAV tient sur 32 bits.
                if (ecrits + n > 0xFFFFFF00u)
                    resultat = 1;
                else if (fwrite(bloc, 1, n, f) != n)
                    resultat = 2;
                ecrits += n;
            }
            if (resultat == 0 && ecrits == 0)
                resultat = 1;
            if (f && resultat == 0)
            {
                rewind(f);
                entete(f, (uint32_t)ecrits, frequence, canaux);
            }
            if (f && fclose(f) != 0 && resultat == 0)
                resultat = 2;
        }
    }
    ExtAudioFileDispose(lu);
    return resultat;
}

/// Récrit un son dans import/ sous son nom, ou le premier libre ; rend le nom qu'il y porte (nil : l'échec
/// est dans « pourquoi », comme convertir).
static NSString *ranger(NSURL *son, int *pourquoi)
{
    NSFileManager *fm = [NSFileManager defaultManager];
    NSString *essai = [NSTemporaryDirectory() stringByAppendingPathComponent:[[NSUUID UUID].UUIDString stringByAppendingString:@".wav"]];
    *pourquoi = convertir(son, essai);
    NSString *nom = nil;
    NSString *dossier = [[NSString stringWithUTF8String:ipad_carte()] stringByAppendingPathComponent:@"import"];
    if (*pourquoi == 0 && ![fm createDirectoryAtPath:dossier withIntermediateDirectories:YES attributes:nil error:NULL])
        *pourquoi = 2;
    for (int n = 1; *pourquoi == 0 && !nom && n < 1000; n++)
    {
        // Sa place d'un coup, sans rien recouvrir ; déjà là à l'identique, il n'y revient pas.
        NSString *final = nom_de_carte(son.lastPathComponent.stringByDeletingPathExtension, n);
        NSString *place = [dossier stringByAppendingPathComponent:final];
        if (link(essai.fileSystemRepresentation, place.fileSystemRepresentation) == 0 || [fm contentsEqualAtPath:essai andPath:place])
            nom = final;
        else if (![fm fileExistsAtPath:place])
            *pourquoi = 2;
    }
    [fm removeItemAtPath:essai error:NULL];
    return nom;
}

/// Importe ce son hors du fil principal, puis dit ce qui s'est passé. « arrive » : il est venu sans qu'on le
/// demande (on dit alors aussi qu'il est là) ; « jeter » : c'est une copie qu'iOS a posée pour nous.
static void importer(NSURL *son, BOOL lab, BOOL arrive, BOOL jeter)
{
    // Un import à la fois.
    static dispatch_queue_t file;
    if (!file)
        file = dispatch_queue_create("takotakt.import", DISPATCH_QUEUE_SERIAL);
    dispatch_async(file, ^{
        int pourquoi = 0;
        NSString *nom = ranger(son, &pourquoi);
        if (jeter && nom)
            [[NSFileManager defaultManager] removeItemAtURL:son error:NULL];
        dispatch_async(dispatch_get_main_queue(), ^{
            if (pourquoi == 2)
                [Fichiers dire:lab ? @"Import stopped" : @"Import arrêté"
                         texte:lab ? @"A file could not be written. Is the iPad full?"
                                   : @"Un fichier n'a pas pu s'écrire. L'iPad est-il plein ?"];
            else if (!nom)
                [Fichiers dire:lab ? @"Sound not imported" : @"Son non importé" texte:son.lastPathComponent];
            else if (arrive)
                [Fichiers dire:lab ? @"Sound imported" : @"Son importé"
                         texte:[nom stringByAppendingString:lab ? @"\n\nIn NEW › IMPORT." : @"\n\nDans le Lab : NEW › IMPORT."]];
        });
    });
}

// Ce que les jeux demandent

/// Le sélecteur de fichiers d'iOS avant iOS 11 exige iCloud dans la signature de l'app, et lève une exception
/// sans lui : on le sait d'avance par le profil que l'app porte (outils/ipad.sh ne signe avec iCloud que s'il
/// l'accorde).
static BOOL selecteur_permis(void)
{
    if ([NSProcessInfo processInfo].operatingSystemVersion.majorVersion >= 11)
        return YES;
    NSData *profil = [NSData dataWithContentsOfFile:[[NSBundle mainBundle].bundlePath stringByAppendingPathComponent:@"embedded.mobileprovision"]];
    NSData *cle = [@"com.apple.developer.icloud-container-identifiers" dataUsingEncoding:NSASCIIStringEncoding];
    return profil && [profil rangeOfData:cle options:0 range:NSMakeRange(0, profil.length)].location != NSNotFound;
}

static void faire(int quoi, NSString *fichier, BOOL lab)
{
    // Une feuille est déjà ouverte (un bouton touché deux fois) : celle-là suffit.
    UIViewController *ecran = racine();
    if (!ecran || ecran.presentedViewController)
        return;
    switch (quoi)
    {
    case TAKO_COQUE_IMPORTER:
    case TAKO_COQUE_IMPORTER_DOSSIER:
    {
        // Sans iCloud dans sa signature, iOS 9 refuse le sélecteur à l'app.
        if (!selecteur_permis())
        {
            [Fichiers dire:lab ? @"No file picker" : @"Pas de sélecteur de fichiers"
                     texte:lab ? @"This build is signed without iCloud. Send the sound to the iPad instead (AirDrop, Open in…)."
                               : @"Cette app est signée sans iCloud. Envoyer le son à l'iPad (AirDrop, « Ouvrir avec »)."];
            return;
        }
        UIDocumentPickerViewController *s = [[UIDocumentPickerViewController alloc] initWithDocumentTypes:@[ @"public.audio" ]
                                                                                                    inMode:UIDocumentPickerModeImport];
        pour_le_lab = lab;
        s.delegate = unique;
        [ecran presentViewController:s animated:YES completion:nil];
        break;
    }
    case TAKO_COQUE_PARTAGER:
    {
        if (!fichier)
            return;
        NSString *chemin = [[NSString stringWithUTF8String:ipad_carte()] stringByAppendingPathComponent:fichier];
        if (![[NSFileManager defaultManager] fileExistsAtPath:chemin])
        {
            [Fichiers dire:lab ? @"File not found" : @"Fichier introuvable" texte:chemin.lastPathComponent];
            return;
        }
        UIActivityViewController *partage = [[UIActivityViewController alloc] initWithActivityItems:@[ [NSURL fileURLWithPath:chemin] ]
                                                                               applicationActivities:nil];
        // Sur un iPad, la feuille sort d'un point de l'écran : son milieu.
        partage.popoverPresentationController.sourceView = ecran.view;
        partage.popoverPresentationController.sourceRect = CGRectMake(CGRectGetMidX(ecran.view.bounds), CGRectGetMidY(ecran.view.bounds), 1, 1);
        partage.popoverPresentationController.permittedArrowDirections = 0;
        [ecran presentViewController:partage animated:YES completion:nil];
        break;
    }
    default:
        break;
    }
}

// Appelées dans le fil d'une console : recopier le nom, passer la main, sans attendre.
static void demande(int quoi, const char *fichier, BOOL lab)
{
    NSString *nom = fichier ? [NSString stringWithUTF8String:fichier] : nil;
    dispatch_async(dispatch_get_main_queue(), ^{
        faire(quoi, nom, lab);
    });
}

static void demande_ds(int quoi, const char *fichier)
{
    demande(quoi, fichier, NO);
}

static void demande_lab(int quoi, const char *fichier)
{
    demande(quoi, fichier, YES);
}

void fichiers_demarrer(void)
{
    if (unique)
        return;
    unique = [Fichiers new];
    tako_coque_brancher(demande_ds);
    lab_coque_brancher(demande_lab);
}

@implementation Fichiers

+ (void)dire:(NSString *)titre texte:(NSString *)texte
{
    UIViewController *ecran = racine();
    if (!ecran || ecran.presentedViewController)
    {
        NSLog(@"TakoTakt DS : %@ : %@", titre, texte);
        return;
    }
    UIAlertController *a = [UIAlertController alertControllerWithTitle:titre message:texte preferredStyle:UIAlertControllerStyleAlert];
    [a addAction:[UIAlertAction actionWithTitle:@"OK" style:UIAlertActionStyleDefault handler:nil]];
    [ecran presentViewController:a animated:YES completion:nil];
}

+ (void)ouvrir:(NSURL *)url
{
    if (!url.isFileURL)
        return;
    BOOL lab = jeux_courant() == JEU_LAB;
    // La fenêtre a le temps de se faire quand c'est ce fichier qui lance l'app ; la copie qu'iOS a posée dans
    // Documents/Inbox s'efface une fois importée.
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.6 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
        BOOL boite = [url.URLByDeletingLastPathComponent.lastPathComponent isEqualToString:@"Inbox"];
        importer(url, lab, YES, boite);
    });
}

// Le sélecteur d'iOS 9 rend un fichier, copié pour nous.
- (void)documentPicker:(UIDocumentPickerViewController *)selecteur didPickDocumentAtURL:(NSURL *)url
{
    importer(url, pour_le_lab, NO, NO);
}

// Celui d'un iOS d'après (le simulateur) en rend une liste.
- (void)documentPicker:(UIDocumentPickerViewController *)selecteur didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls
{
    for (NSURL *url in urls)
        importer(url, pour_le_lab, NO, NO);
}

@end
