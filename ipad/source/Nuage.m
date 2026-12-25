// TakoTakt DS sur l'iPad mini : la copie du dossier de l'app (projets,
// réglages, sons, rendus) dans iCloud Drive, et sa reprise sur une app neuve.
// Ce que fait l'app iPhone (le Nuage et la Reprise de sa coque), en
// Objective-C et avec ce qu'iOS 9 connaît ; le conteneur est le même
// (iCloud.com.takotakt.ds) : les dossiers de l'iPhone et de l'iPad s'y
// retrouvent côte à côte.
//
// Chaque installation écrit dans un dossier à elle (« TakoTakt DS/2026-12-25
// 14h32 a1b2/takotakt » dans iCloud Drive) : une app neuve ne peut donc rien
// écraser de ce qu'une autre a écrit. La copie suit la carte : un fichier
// changé se recopie, un fichier effacé ou renommé y disparaît au deuxième
// passage. La reprise a lieu une fois, au premier lancement sur une carte
// vide : le dossier le plus récent des autres revient, sans rien recouvrir.
//
// Sans iCloud (pas de compte, iCloud Drive coupé pour l'app, une app signée
// sans lui), rien ne se passe.

#import "Nuage.h"

#include <stdatomic.h>
#include <unistd.h>

#include "ipad.h"

static NSString *const CLE_REPRISE = @"nuage.reprise", *const CLE_DOSSIER = @"nuage.dossier", *const CLE_COPIES = @"nuage.copies";

static NSString *carte(void)
{
    return [NSString stringWithUTF8String:ipad_carte()];
}

/// Le dossier iCloud de l'app (nil : pas d'iCloud). L'appel peut être long : jamais sur le fil principal.
static NSURL *conteneur(void)
{
    return [[[NSFileManager defaultManager] URLForUbiquityContainerIdentifier:nil] URLByAppendingPathComponent:@"Documents" isDirectory:YES];
}

/// Le nom du dossier de cette installation, fait une fois.
static NSString *dossier(void)
{
    NSUserDefaults *reglages = [NSUserDefaults standardUserDefaults];
    NSString *d = [reglages stringForKey:CLE_DOSSIER];
    if (d)
        return d;
    NSDateFormatter *f = [NSDateFormatter new];
    f.locale = [NSLocale localeWithLocaleIdentifier:@"en_US_POSIX"];
    f.dateFormat = @"yyyy-MM-dd HH'h'mm";
    d = [NSString stringWithFormat:@"%@ %@", [f stringFromDate:[NSDate date]], [[NSUUID UUID].UUIDString substringToIndex:4].lowercaseString];
    [reglages setObject:d forKey:CLE_DOSSIER];
    return d;
}

/// Pose « source » à « place », entier d'un coup et jamais par-dessus (iOS 9 n'a pas renamex_np).
static BOOL poser_sans_recouvrir(NSString *source, NSString *place)
{
    if (link(source.fileSystemRepresentation, place.fileSystemRepresentation) != 0)
        return NO;
    unlink(source.fileSystemRepresentation);
    return YES;
}

static NSString *provisoire(void)
{
    return [NSTemporaryDirectory() stringByAppendingPathComponent:[NSUUID UUID].UUIDString];
}

static void passage(void);

@implementation Nuage

static dispatch_queue_t file;       // les copies, une à la fois
static NSMutableSet<NSString *> *absents;   // sur « file » : manquaient au passage d'avant
static NSTimer *minuteur;
static Nuage *veilleur;

+ (BOOL)aReprendre
{
    NSFileManager *fm = [NSFileManager defaultManager];
    if ([[NSUserDefaults standardUserDefaults] boolForKey:CLE_REPRISE])
        return YES;         // une reprise coupée net
    return fm.ubiquityIdentityToken != nil && ![fm fileExistsAtPath:carte()];
}

+ (void)veiller
{
    if (veilleur)
        return;
    veilleur = [Nuage new];
    file = dispatch_queue_create("takotakt.nuage", DISPATCH_QUEUE_SERIAL);
    absents = [NSMutableSet set];
    dossier();      // fait ici, sur le fil principal, avant que « file » ne le lise
    minuteur = [NSTimer scheduledTimerWithTimeInterval:30 target:veilleur selector:@selector(minute:) userInfo:nil repeats:YES];
    [[NSNotificationCenter defaultCenter] addObserver:veilleur selector:@selector(derriere:)
                                                 name:UIApplicationDidEnterBackgroundNotification object:nil];
    dispatch_async(file, ^{
        passage();
    });
}

- (void)minute:(NSTimer *)t
{
    dispatch_async(file, ^{
        passage();
    });
}

// L'app passe derrière : le temps de finir la copie avant qu'iOS ne l'endorme.
- (void)derriere:(NSNotification *)note
{
    UIApplication *app = [UIApplication sharedApplication];
    __block UIBackgroundTaskIdentifier tache = UIBackgroundTaskInvalid;
    void (^rendre)(void) = ^{
        if (tache != UIBackgroundTaskInvalid)
        {
            [app endBackgroundTask:tache];
            tache = UIBackgroundTaskInvalid;
        }
    };
    tache = [app beginBackgroundTaskWithExpirationHandler:rendre];
    dispatch_async(file, ^{
        passage();
        dispatch_async(dispatch_get_main_queue(), rendre);
    });
}

static BOOL copier(NSString *source, NSURL *cible)
{
    NSFileManager *fm = [NSFileManager defaultManager];
    __block BOOL faite = NO;
    NSError *erreur = nil;
    [[NSFileCoordinator new] coordinateWritingItemAtURL:cible options:NSFileCoordinatorWritingForReplacing error:&erreur byAccessor:^(NSURL *lieu) {
        NSString *a = provisoire();
        NSError *e = nil;
        if ([fm createDirectoryAtURL:lieu.URLByDeletingLastPathComponent withIntermediateDirectories:YES attributes:nil error:&e] &&
            [fm copyItemAtPath:source toPath:a error:&e])
        {
            if ([fm fileExistsAtPath:lieu.path])
                faite = [fm replaceItemAtURL:lieu withItemAtURL:[NSURL fileURLWithPath:a] backupItemName:nil options:0 resultingItemURL:NULL error:&e];
            else
                faite = [fm moveItemAtPath:a toPath:lieu.path error:&e];
        }
        if (!faite)
            NSLog(@"TakoTakt DS : %@ ne se copie pas dans iCloud : %@", cible.lastPathComponent, e.localizedDescription);
        [fm removeItemAtPath:a error:NULL];
    }];
    return faite;
}

static void effacer(NSURL *cible)
{
    [[NSFileCoordinator new] coordinateWritingItemAtURL:cible options:NSFileCoordinatorWritingForDeleting error:NULL byAccessor:^(NSURL *lieu) {
        [[NSFileManager defaultManager] removeItemAtURL:lieu error:NULL];
    }];
}

// Un passage : ce qui a changé dans la carte se recopie, ce qui en a disparu deux passages de suite s'efface.
static void passage(void)
{
    NSFileManager *fm = [NSFileManager defaultManager];
    NSUserDefaults *reglages = [NSUserDefaults standardUserDefaults];
    BOOL est_dossier = NO;
    NSURL *base = nil;
    // Dit une fois au journal de l'iPad (outils/ipad.sh --journal) pourquoi rien ne se copie.
    static BOOL dit;
    BOOL carte_la = [fm fileExistsAtPath:carte() isDirectory:&est_dossier] && est_dossier;
    NSString *empeche = !fm.ubiquityIdentityToken ? @"pas de compte iCloud sur l'iPad, ou iCloud Drive coupé"
                        : !carte_la ? @"pas encore de carte"
                        : !(base = conteneur()) ? @"le conteneur ne s'ouvre pas (une app signée sans iCloud ?)" : nil;
    if (empeche)
    {
        if (!dit)
        {
            NSLog(@"TakoTakt DS : iCloud : rien ne se copie : %@.", empeche);
            // Sans compte, demander quand même le conteneur une fois : iOS écrit alors au journal ce qui
            // le lui fait refuser (un compte à reconnecter, un droit qui manque à la signature).
            if (!base && est_dossier)
                NSLog(@"TakoTakt DS : iCloud : le conteneur, demandé quand même : %@.", conteneur().path ?: @"refusé");
        }
        dit = YES;
        return;
    }
    NSUInteger faites = 0;
    NSDirectoryEnumerator<NSString *> *parcours = [fm enumeratorAtPath:carte()];
    NSURL *cible = [[base URLByAppendingPathComponent:dossier() isDirectory:YES] URLByAppendingPathComponent:@"takotakt" isDirectory:YES];
    NSMutableDictionary<NSString *, NSString *> *copies = [NSMutableDictionary dictionaryWithDictionary:[reglages dictionaryForKey:CLE_COPIES] ?: [NSDictionary dictionary]];
    // Le dossier effacé à la main dans iCloud Drive : tout est à recopier.
    if (![fm fileExistsAtPath:cible.path])
        [copies removeAllObjects];
    NSMutableSet<NSString *> *vus = [NSMutableSet set];
    for (NSString *rel in parcours)
    {
        NSString *nom = rel.lastPathComponent;
        NSDictionary *a = parcours.fileAttributes;
        if ([nom hasPrefix:@"."])
        {
            if ([a[NSFileType] isEqual:NSFileTypeDirectory])
                [parcours skipDescendants];
            continue;
        }
        // Un « .tmp » est un fichier que stockage.c est en train d'écrire.
        if (![a[NSFileType] isEqual:NSFileTypeRegular] || [nom hasSuffix:@".tmp"])
            continue;
        [vus addObject:rel];
        NSDate *date = a[NSFileModificationDate] ?: [NSDate distantPast];
        if (date.timeIntervalSinceNow > -2)
            continue;       // il s'écrit peut-être encore : au passage suivant
        NSString *signature = [NSString stringWithFormat:@"%llu:%f", [a[NSFileSize] unsignedLongLongValue], date.timeIntervalSince1970];
        if ([copies[rel] isEqualToString:signature])
            continue;
        if (copier([carte() stringByAppendingPathComponent:rel], [cible URLByAppendingPathComponent:rel isDirectory:NO]))
        {
            copies[rel] = signature;
            faites++;
        }
    }
    if (faites || !dit)
        NSLog(@"TakoTakt DS : iCloud : %lu fichiers copiés dans « %@ » (%lu suivis).", (unsigned long)faites, dossier(), (unsigned long)copies.count);
    dit = YES;
    // Une carte qui ne montre rien n'efface rien.
    if (vus.count)
    {
        NSMutableSet<NSString *> *manquants = [NSMutableSet setWithArray:copies.allKeys];
        [manquants minusSet:vus];
        for (NSString *rel in manquants)
            if ([absents containsObject:rel])
            {
                effacer([cible URLByAppendingPathComponent:rel isDirectory:NO]);
                [copies removeObjectForKey:rel];
            }
        [manquants minusSet:absents];
        absents = manquants;
    }
    [reglages setObject:copies forKey:CLE_COPIES];
}

@end

// La reprise d'une app neuve : le dossier le plus récent d'iCloud revient dans
// la carte, avant que les consoles ne démarrent, sans rien recouvrir.
// « Passer » l'arrête : ce qui manque reste dans iCloud Drive.

@interface Trouve : NSObject
@property (nonatomic, strong) NSURL *url;
@property (nonatomic, copy) NSString *dossier;      // l'installation qui l'a écrit
@property (nonatomic, copy) NSString *chemin;       // dans la carte : « projets/demo.sds »
@property (nonatomic, strong) NSDate *date;
@end

@implementation Trouve
@end

@implementation Reprise
{
    void (^_fin)(void);
    NSMetadataQuery *_requete;
    NSFileCoordinator *_lecteur;
    UILabel *_texte;
    atomic_bool _abandonnee;    // lue hors du fil principal
    NSUInteger _attente;    // le numéro de l'attente en cours : une plus récente l'annule
    NSUInteger _fait, _total;
}

- (instancetype)initAvecFin:(void (^)(void))fin
{
    self = [super initWithNibName:nil bundle:nil];
    if (self)
    {
        _fin = [fin copy];
        _requete = [NSMetadataQuery new];
        _lecteur = [NSFileCoordinator new];
    }
    return self;
}

- (BOOL)prefersStatusBarHidden
{
    return YES;
}

- (void)loadView
{
    UIView *v = [[UIView alloc] initWithFrame:[UIScreen mainScreen].bounds];
    v.backgroundColor = [UIColor blackColor];
    UIViewAutoresizing milieu = UIViewAutoresizingFlexibleLeftMargin | UIViewAutoresizingFlexibleRightMargin |
                                UIViewAutoresizingFlexibleTopMargin | UIViewAutoresizingFlexibleBottomMargin;
    CGPoint c = CGPointMake(CGRectGetMidX(v.bounds), CGRectGetMidY(v.bounds));

    UIActivityIndicatorView *roue = [[UIActivityIndicatorView alloc] initWithActivityIndicatorStyle:UIActivityIndicatorViewStyleWhiteLarge];
    roue.center = CGPointMake(c.x, c.y - 60);
    roue.autoresizingMask = milieu;
    [roue startAnimating];
    [v addSubview:roue];

    _texte = [[UILabel alloc] initWithFrame:CGRectMake(c.x - 200, c.y - 20, 400, 40)];
    _texte.autoresizingMask = milieu;
    _texte.textAlignment = NSTextAlignmentCenter;
    _texte.textColor = [UIColor whiteColor];
    _texte.font = [UIFont systemFontOfSize:20];
    _texte.text = @"Reprise d'iCloud…";
    [v addSubview:_texte];

    UIButton *passer = [UIButton buttonWithType:UIButtonTypeSystem];
    passer.frame = CGRectMake(c.x - 80, c.y + 40, 160, 44);
    passer.autoresizingMask = milieu;
    passer.titleLabel.font = [UIFont systemFontOfSize:20];
    [passer setTitle:@"Passer" forState:UIControlStateNormal];
    [passer addTarget:self action:@selector(passer) forControlEvents:UIControlEventTouchUpInside];
    [v addSubview:passer];
    self.view = v;
}

- (void)viewDidAppear:(BOOL)anime
{
    [super viewDidAppear:anime];
    if (!_fin || _attente)
        return;
    [[NSUserDefaults standardUserDefaults] setBool:YES forKey:CLE_REPRISE];
    _attente = 1;
    dispatch_async(dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_DEFAULT, 0), ^{
        BOOL la = conteneur() != nil;
        dispatch_async(dispatch_get_main_queue(), ^{
            if (la)
                [self chercher];
            else
                [self finir];
        });
    });
}

- (BOOL)abandon
{
    return atomic_load(&_abandonnee);
}

- (void)passer
{
    atomic_store(&_abandonnee, true);
    [_lecteur cancel];
    [self finir];
}

- (void)chercher
{
    if (!_fin)
        return;
    NSNotificationCenter *centre = [NSNotificationCenter defaultCenter];
    [centre addObserver:self selector:@selector(nouvelles:) name:NSMetadataQueryDidFinishGatheringNotification object:_requete];
    [centre addObserver:self selector:@selector(nouvelles:) name:NSMetadataQueryDidUpdateNotification object:_requete];
    _requete.searchScopes = @[ NSMetadataQueryUbiquitousDocumentsScope ];
    _requete.predicate = [NSPredicate predicateWithFormat:@"%K LIKE '*'", NSMetadataItemFSNameKey];
    [_requete startQuery];
    [self planifier:10];    // rien au bout de dix secondes : rien à reprendre
}

- (void)nouvelles:(NSNotification *)note
{
    // La liste arrive par morceaux : deux secondes sans nouvelle, et elle est là.
    if (_requete.resultCount > 0)
        [self planifier:2];
}

- (void)planifier:(NSTimeInterval)secondes
{
    NSUInteger celle_ci = ++_attente;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(secondes * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
        if (self->_attente == celle_ci)
            [self copier];
    });
}

- (void)arreter
{
    _attente++;
    [_requete stopQuery];
    [[NSNotificationCenter defaultCenter] removeObserver:self];
}

- (void)finir
{
    [self arreter];
    [[NSUserDefaults standardUserDefaults] setBool:NO forKey:CLE_REPRISE];
    void (^fin)(void) = _fin;
    _fin = nil;
    if (fin)
        fin();
}

/// Les réglages et les projets d'abord, les rendus (les plus gros) en dernier.
static NSUInteger rang(NSString *chemin)
{
    NSArray<NSString *> *ordre = @[ @"reglages.bin", @"projets/", @"sons/", @"import/" ];
    for (NSUInteger i = 0; i < ordre.count; i++)
        if ([chemin hasPrefix:ordre[i]])
            return i;
    return ordre.count;
}

- (void)copier
{
    if (!_fin)
        return;
    [_requete disableUpdates];
    NSMutableArray<Trouve *> *trouves = [NSMutableArray array];
    NSString *nous = dossier();
    for (NSUInteger i = 0; i < _requete.resultCount; i++)
    {
        NSMetadataItem *objet = [_requete resultAtIndex:i];
        NSURL *url = [objet valueForAttribute:NSMetadataItemURLKey];
        if (![url isKindOfClass:[NSURL class]] || [[objet valueForAttribute:NSMetadataItemContentTypeKey] isEqual:@"public.folder"])
            continue;
        // …/Documents/<une installation>/takotakt/<le fichier>
        NSArray<NSString *> *parts = url.pathComponents;
        NSUInteger d = [parts indexOfObjectWithOptions:NSEnumerationReverse passingTest:^BOOL(NSString *p, NSUInteger n, BOOL *stop) {
            return [p isEqualToString:@"Documents"];
        }];
        if (d == NSNotFound || parts.count <= d + 3 || ![parts[d + 2] isEqualToString:@"takotakt"] || [parts[d + 1] isEqualToString:nous])
            continue;
        Trouve *t = [Trouve new];
        t.url = url;
        t.dossier = parts[d + 1];
        t.chemin = [[parts subarrayWithRange:NSMakeRange(d + 3, parts.count - d - 3)] componentsJoinedByString:@"/"];
        t.date = [objet valueForAttribute:NSMetadataItemFSContentChangeDateKey] ?: [NSDate distantPast];
        [trouves addObject:t];
    }
    [self arreter];
    Trouve *dernier = nil;
    for (Trouve *t in trouves)
        if (!dernier || [t.date compare:dernier.date] == NSOrderedDescending)
            dernier = t;
    if (!dernier)
    {
        [self finir];
        return;
    }
    NSMutableArray<Trouve *> *fichiers = [NSMutableArray array];
    for (Trouve *t in trouves)
        if ([t.dossier isEqualToString:dernier.dossier])
            [fichiers addObject:t];
    [fichiers sortUsingComparator:^NSComparisonResult(Trouve *a, Trouve *b) {
        NSUInteger ra = rang(a.chemin), rb = rang(b.chemin);
        return ra != rb ? (ra < rb ? NSOrderedAscending : NSOrderedDescending) : [a.chemin compare:b.chemin];
    }];
    _total = fichiers.count;
    [self dire];
    dispatch_async(dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_DEFAULT, 0), ^{
        // Tous demandés d'un coup, puis pris un à un.
        for (Trouve *t in fichiers)
            [[NSFileManager defaultManager] startDownloadingUbiquitousItemAtURL:t.url error:NULL];
        for (Trouve *t in fichiers)
        {
            if ([self abandon])
                break;
            [self reprendre:t];
            dispatch_async(dispatch_get_main_queue(), ^{
                self->_fait++;
                [self dire];
            });
        }
        dispatch_async(dispatch_get_main_queue(), ^{
            if (![self abandon])
                [self finir];
        });
    });
}

- (void)dire
{
    _texte.text = _total ? [NSString stringWithFormat:@"Reprise d'iCloud : %lu sur %lu", (unsigned long)_fait, (unsigned long)_total]
                         : @"Reprise d'iCloud…";
}

- (void)reprendre:(Trouve *)t
{
    NSFileManager *fm = [NSFileManager defaultManager];
    // Les accents composés, comme les polices de la DS les attendent.
    NSString *place = [carte() stringByAppendingPathComponent:t.chemin.precomposedStringWithCanonicalMapping];
    if ([t.chemin containsString:@".."] || [fm fileExistsAtPath:place])
        return;
    NSError *erreur = nil;
    // La lecture coordonnée attend que le fichier soit descendu d'iCloud.
    [_lecteur coordinateReadingItemAtURL:t.url options:0 error:&erreur byAccessor:^(NSURL *lu) {
        if ([self abandon])
            return;
        NSString *a = provisoire();
        NSError *e = nil;
        if ([fm createDirectoryAtPath:place.stringByDeletingLastPathComponent withIntermediateDirectories:YES attributes:nil error:&e] &&
            [fm copyItemAtPath:lu.path toPath:a error:&e])
            poser_sans_recouvrir(a, place);
        else
            NSLog(@"TakoTakt DS : %@ ne revient pas d'iCloud : %@", t.chemin, e.localizedDescription);
        [fm removeItemAtPath:a error:NULL];
    }];
    if (erreur)
        NSLog(@"TakoTakt DS : %@ ne se lit pas dans iCloud : %@", t.chemin, erreur.localizedDescription);
}

@end
