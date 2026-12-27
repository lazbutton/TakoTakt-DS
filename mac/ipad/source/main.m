// TakoTakt Aquarium : l'écran de l'Atelier sur un iPad. Une vitre, et rien d'autre : elle trouve le Mac sur le Wi-Fi
// (Bonjour), et montre la page qu'il sert (../../app/src/aquarium/). Les dessins viennent donc avec l'Atelier : quand il
// change, il n'y a rien à réinstaller ici. Tant qu'aucun Mac ne répond, elle montre la copie qu'elle porte.
//
// Pour un iPad mini 2, qui s'arrête à iOS 12.5.8. Sans Xcode ni projet : ../Makefile.
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

static NSString *const SERVICE = @"_takotakt._tcp.";
/// Entre deux essais, quand le Mac s'est annoncé mais ne répond pas encore.
static const NSTimeInterval ENCORE = 2;

@interface Vitre : UIViewController <WKNavigationDelegate, WKScriptMessageHandler, NSNetServiceBrowserDelegate, NSNetServiceDelegate>
@end

@implementation Vitre {
    WKWebView *_page;
    NSNetServiceBrowser *_recherche;
    /// Ceux qui se sont annoncés : il faut les garder tant qu'on cherche leur adresse.
    NSMutableArray<NSNetService *> *_macs;
    /// Le Mac trouvé ; nil : aucun encore.
    NSURL *_mac;
    /// La copie d'ici est à l'écran : avant, elle passerait devant la page du Mac.
    BOOL _prete;
    /// C'est la page du Mac qui est à l'écran.
    BOOL _arrivee;
}

- (void)loadView
{
    WKWebViewConfiguration *c = [WKWebViewConfiguration new];
    c.websiteDataStore = [WKWebsiteDataStore nonPersistentDataStore];
    [c.userContentController addScriptMessageHandler:self name:@"journal"];
    _page = [[WKWebView alloc] initWithFrame:UIScreen.mainScreen.bounds configuration:c];
    _page.navigationDelegate = self;
    _page.opaque = NO;
    _page.backgroundColor = UIColor.blackColor;
    _page.scrollView.backgroundColor = UIColor.blackColor;
    _page.scrollView.scrollEnabled = NO;
    _page.scrollView.bounces = NO;
    _page.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    _page.allowsLinkPreview = NO;
    self.view = _page;
}

- (void)viewDidLoad
{
    [super viewDidLoad];
    _macs = [NSMutableArray new];
    [self montrerLaCopie];
    [self chercher];
}

- (BOOL)prefersStatusBarHidden { return YES; }
- (BOOL)prefersHomeIndicatorAutoHidden { return YES; }
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures { return UIRectEdgeAll; }
- (UIInterfaceOrientationMask)supportedInterfaceOrientations { return UIInterfaceOrientationMaskLandscape; }

// --- Trouver le Mac ------------------------------------------------------------------------------------

/// Au départ, et au retour dans l'app : iOS arrête la recherche pendant qu'elle est derrière.
- (void)chercher
{
    [_recherche stop];
    _recherche.delegate = nil;
    [_macs removeAllObjects];
    _recherche = [NSNetServiceBrowser new];
    _recherche.delegate = self;
    [_recherche searchForServicesOfType:SERVICE inDomain:@"local."];
}

- (void)netServiceBrowser:(NSNetServiceBrowser *)b didFindService:(NSNetService *)s moreComing:(BOOL)encore
{
    [_macs addObject:s];
    s.delegate = self;
    [s resolveWithTimeout:10];
}

- (void)netServiceBrowser:(NSNetServiceBrowser *)b didRemoveService:(NSNetService *)s moreComing:(BOOL)encore
{
    [_macs removeObject:s];
}

- (void)netServiceDidResolveAddress:(NSNetService *)s
{
    if (s.hostName.length == 0 || s.port <= 0)
        return;
    // « MacBook.local. » : sans le point de la fin.
    NSString *nom = [s.hostName hasSuffix:@"."] ? [s.hostName substringToIndex:s.hostName.length - 1] : s.hostName;
    NSURL *mac = [NSURL URLWithString:[NSString stringWithFormat:@"http://%@:%ld/", nom.lowercaseString, (long)s.port]];
    NSLog(@"aquarium : %@", mac);
    // Le même, déjà à l'écran : sa page se rebranche toute seule.
    if (mac == nil || (_arrivee && [mac isEqual:_mac]))
        return;
    _mac = mac;
    _arrivee = NO;
    [self aller];
}

- (void)netService:(NSNetService *)s didNotResolve:(NSDictionary<NSString *, NSNumber *> *)erreur
{
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(ENCORE * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      if ([self->_macs containsObject:s])
          [s resolveWithTimeout:10];
    });
}

// --- La page -------------------------------------------------------------------------------------------

- (void)montrerLaCopie
{
    _prete = _arrivee = NO;
    NSURL *copie = [NSBundle.mainBundle URLForResource:@"aquarium" withExtension:@"html"];
    [_page loadFileURL:copie allowingReadAccessToURL:copie];
}

- (void)aller
{
    if (_mac == nil || !_prete)
        return;
    [_page loadRequest:[NSURLRequest requestWithURL:_mac cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:6]];
}

- (void)webView:(WKWebView *)v didFinishNavigation:(WKNavigation *)n
{
    NSLog(@"aquarium : à l'écran, %@", v.URL.isFileURL ? @"la copie" : v.URL);
    _prete = YES;
    _arrivee = !v.URL.isFileURL;
    if (!_arrivee)
        [self aller];
}

/// Le Mac s'est annoncé, mais sa page ne vient pas : on garde ce qu'on montre, et on réessaie.
- (void)webView:(WKWebView *)v didFailProvisionalNavigation:(WKNavigation *)n withError:(NSError *)e
{
    NSLog(@"aquarium : %@ (%ld)", e.localizedDescription, (long)e.code);
    if (e.code == NSURLErrorCancelled)
        return;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(ENCORE * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      if (!self->_arrivee && self->_macs.count > 0)
          [self aller];
    });
}

/// iOS a repris la mémoire de la page.
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)v
{
    [self montrerLaCopie];
}

/// La page ne va que d'un Mac à la copie, jamais ailleurs.
- (void)webView:(WKWebView *)v decidePolicyForNavigationAction:(WKNavigationAction *)a decisionHandler:(void (^)(WKNavigationActionPolicy))d
{
    NSURL *u = a.request.URL;
    d(u.isFileURL || [u.host isEqualToString:_mac.host] ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

/// Ce que la page mesure (sa cadence), au journal de l'iPad.
- (void)userContentController:(WKUserContentController *)c didReceiveScriptMessage:(WKScriptMessage *)m
{
    if ([m.body isKindOfClass:NSString.class])
        NSLog(@"aquarium : %@", m.body);
}
@end

@interface Appli : UIResponder <UIApplicationDelegate>
@property(nonatomic) UIWindow *window;
@end

@implementation Appli
- (BOOL)application:(UIApplication *)a didFinishLaunchingWithOptions:(NSDictionary *)o
{
    self.window = [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
    self.window.backgroundColor = UIColor.blackColor;
    self.window.rootViewController = [Vitre new];
    [self.window makeKeyAndVisible];
    return YES;
}
- (void)applicationDidBecomeActive:(UIApplication *)a
{
    // Un écran de scène ne s'éteint pas.
    a.idleTimerDisabled = YES;
}
- (void)applicationWillEnterForeground:(UIApplication *)a
{
    [(Vitre *)self.window.rootViewController chercher];
}
@end

int main(int n, char *l[])
{
    @autoreleasepool {
        return UIApplicationMain(n, l, nil, NSStringFromClass(Appli.class));
    }
}
