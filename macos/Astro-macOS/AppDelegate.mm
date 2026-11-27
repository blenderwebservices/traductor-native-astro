#import "AppDelegate.h"

#import <React/RCTBridgeModule.h>
#import <React/RCTBundleURLProvider.h>
#import <React/RCTRootView.h>
#import <ReactAppDependencyProvider/RCTAppDependencyProvider.h>

@implementation AppDelegate

- (void)applicationDidFinishLaunching:(NSNotification *)notification
{
  self.moduleName = @"AstroTraductor";
  self.initialProps = @{};
  self.dependencyProvider = [RCTAppDependencyProvider new];
  self.isWindowPinned = NO;

  [super applicationDidFinishLaunching:notification];

  if (self.window) {
    // 1. Configuración de estilo translúcido / HUD sin bordes
    self.window.opaque = NO;
    self.window.backgroundColor = [NSColor clearColor];
    self.window.hasShadow = YES;
    self.window.titlebarAppearsTransparent = YES;
    self.window.titleVisibility = NSWindowTitleHidden;
    self.window.styleMask = NSWindowStyleMaskTitled | NSWindowStyleMaskFullSizeContentView;
    self.window.movableByWindowBackground = YES;

    // 2. Ocultar botones estándar de semáforo (cerrar, minimizar, zoom)
    [[self.window standardWindowButton:NSWindowCloseButton] setHidden:YES];
    [[self.window standardWindowButton:NSWindowMiniaturizeButton] setHidden:YES];
    [[self.window standardWindowButton:NSWindowZoomButton] setHidden:YES];

    // 3. Nivel de ventana flotante y compatibilidad con pantalla completa
    self.window.level = NSFloatingWindowLevel;
    self.window.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorFullScreenAuxiliary;

    // 4. Dimensiones Spotlight fijas (680 x 480) y centrado en pantalla
    NSScreen *screen = [NSScreen mainScreen];
    if (screen) {
      NSRect visibleFrame = [screen visibleFrame];
      CGFloat width = 680.0;
      CGFloat height = 480.0;
      CGFloat x = visibleFrame.origin.x + (visibleFrame.size.width - width) / 2.0;
      CGFloat y = visibleFrame.origin.y + (visibleFrame.size.height - height) / 2.0;
      [self.window setFrame:NSMakeRect(x, y, width, height) display:YES];
      [self.window setFrameAutosaveName:@""];
    }

    // 5. Configurar vista raíz transparente
    NSView *rootView = self.window.contentViewController.view;
    if (rootView) {
      if ([rootView respondsToSelector:@selector(setBackgroundColor:)]) {
        [rootView performSelector:@selector(setBackgroundColor:) withObject:[NSColor clearColor]];
      }
      rootView.wantsLayer = YES;
      rootView.layer.backgroundColor = [NSColor clearColor].CGColor;
    }

    // 6. Listener de pérdida de foco (comportamiento de ventana efímera)
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(windowDidResignKeyNotification:)
                                                 name:NSWindowDidResignKeyNotification
                                               object:self.window];

    // 7. Configuración de ícono en la barra de menús de macOS (Tray)
    [self setupStatusItem];
  }
}

- (void)setupStatusItem
{
  self.statusItem = [[NSStatusBar systemStatusBar] statusItemWithLength:NSVariableStatusItemLength];
  if (self.statusItem.button) {
    self.statusItem.button.title = @"🌌";
    self.statusItem.button.toolTip = @"Astro — Traductor Universal Nativo";
  }

  NSMenu *menu = [[NSMenu alloc] initWithTitle:@"Astro"];
  [menu addItemWithTitle:@"Abrir Astro (Cmd+Alt+D)" action:@selector(showWindow) keyEquivalent:@""];
  [menu addItemWithTitle:@"Fijar Ventana (Pin 📌)" action:@selector(togglePinFromMenu:) keyEquivalent:@""];
  [menu addItem:[NSMenuItem separatorItem]];
  [menu addItemWithTitle:@"Salir de Astro" action:@selector(terminateApp) keyEquivalent:@"q"];

  self.statusItem.menu = menu;
}

- (void)windowDidResignKeyNotification:(NSNotification *)notification
{
  if (!self.isWindowPinned) {
    [self hideWindow];
  }
}

- (void)showWindow
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.window) {
      [self.window makeKeyAndOrderFront:nil];
      [NSApp activateIgnoringOtherApps:YES];
    }
  });
}

- (void)hideWindow
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.window) {
      [self.window orderOut:nil];
    }
  });
}

- (void)toggleWindow
{
  if (self.window && [self.window isVisible]) {
    [self hideWindow];
  } else {
    [self showWindow];
  }
}

- (void)setWindowPinned:(BOOL)pinned
{
  self.isWindowPinned = pinned;
  if (self.window) {
    self.window.level = pinned ? NSStatusWindowLevel : NSFloatingWindowLevel;
  }
}

- (void)togglePinFromMenu:(id)sender
{
  [self setWindowPinned:!self.isWindowPinned];
}

- (void)terminateApp
{
  [NSApp terminate:nil];
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge
{
  return [self bundleURL];
}

- (NSURL *)bundleURL
{
#if DEBUG
  return [[RCTBundleURLProvider sharedSettings] jsBundleURLForBundleRoot:@"index"];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

- (BOOL)concurrentRootEnabled
{
#ifdef RN_FABRIC_ENABLED
  return true;
#else
  return false;
#endif
}

@end

// -------------------------------------------------------------
// Módulo Nativo: NativeAstroControl
// Expone a JavaScript los controles de visibilidad y fijación de ventana
// -------------------------------------------------------------

@interface NativeAstroControl : NSObject <RCTBridgeModule>
@end

@implementation NativeAstroControl

RCT_EXPORT_MODULE(NativeAstroControl);

+ (BOOL)requiresMainQueueSetup
{
  return YES;
}

RCT_EXPORT_METHOD(showWindow)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    AppDelegate *delegate = (AppDelegate *)[NSApp delegate];
    [delegate showWindow];
  });
}

RCT_EXPORT_METHOD(hideWindow)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    AppDelegate *delegate = (AppDelegate *)[NSApp delegate];
    [delegate hideWindow];
  });
}

RCT_EXPORT_METHOD(toggleWindow)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    AppDelegate *delegate = (AppDelegate *)[NSApp delegate];
    [delegate toggleWindow];
  });
}

RCT_EXPORT_METHOD(setWindowPinned:(BOOL)pinned)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    AppDelegate *delegate = (AppDelegate *)[NSApp delegate];
    [delegate setWindowPinned:pinned];
  });
}

RCT_EXPORT_METHOD(isWindowPinned:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
{
  AppDelegate *delegate = (AppDelegate *)[NSApp delegate];
  resolve(@(delegate.isWindowPinned));
}

RCT_EXPORT_METHOD(closeApp)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [NSApp terminate:nil];
  });
}

@end
