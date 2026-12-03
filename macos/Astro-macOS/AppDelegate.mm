#import "AppDelegate.h"

#import <Carbon/Carbon.h>
#import <Vision/Vision.h>
#import <ApplicationServices/ApplicationServices.h>
#import <objc/runtime.h>

#import <React/RCTBridgeModule.h>
#import <React/RCTBundleURLProvider.h>
#import <React/RCTRootView.h>
#import <React/RCTEventEmitter.h>
#import <React/RCTView.h>
#import <ReactAppDependencyProvider/RCTAppDependencyProvider.h>

// =============================================================
// PARCHE DEFENSIVO:
// 1. Protección contra NULL CGColor en RCTView (react-native-macos)
// 2. Propagación jerárquica de mouseDownCanMoveWindow = NO hacia descendientes (incl. <Text>/RCTTextView)
//    para que NSWindow.movableByWindowBackground nunca robe mouseUp de botones u overlays.
// =============================================================
static BOOL AstroAncestorsAllowWindowDrag(NSView *view) {
  NSView *parent = view.superview;
  while (parent) {
    if ([parent isKindOfClass:[RCTView class]] || [parent isKindOfClass:[RCTUIView class]]) {
      return [parent mouseDownCanMoveWindow];
    }
    parent = parent.superview;
  }
  return YES;
}

@interface RCTUIView (AstroSafeDrag)
@end

@implementation RCTUIView (AstroSafeDrag)

+ (void)load {
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    SEL origSel = @selector(mouseDownCanMoveWindow);
    SEL swizzledSel = @selector(astro_ui_mouseDownCanMoveWindow);
    Method origMethod = class_getInstanceMethod(self, origSel);
    Method swizzledMethod = class_getInstanceMethod(self, swizzledSel);
    if (origMethod && swizzledMethod) {
      method_exchangeImplementations(origMethod, swizzledMethod);
    }
  });
}

- (BOOL)astro_ui_mouseDownCanMoveWindow {
  if (![self astro_ui_mouseDownCanMoveWindow]) {
    return NO;
  }
  return AstroAncestorsAllowWindowDrag(self);
}

@end

@interface RCTView (AstroSafeShadow)
@end

@implementation RCTView (AstroSafeShadow)

+ (void)load {
  static dispatch_once_t onceToken;
  dispatch_once(&onceToken, ^{
    SEL origSel = NSSelectorFromString(@"didUpdateShadow");
    SEL swizzledSel = @selector(astro_didUpdateShadow);
    Method origMethod = class_getInstanceMethod(self, origSel);
    Method swizzledMethod = class_getInstanceMethod(self, swizzledSel);
    if (origMethod && swizzledMethod) {
      method_exchangeImplementations(origMethod, swizzledMethod);
    }

    SEL origDragSel = @selector(mouseDownCanMoveWindow);
    SEL swizzledDragSel = @selector(astro_view_mouseDownCanMoveWindow);
    Method origDragMethod = class_getInstanceMethod(self, origDragSel);
    Method swizzledDragMethod = class_getInstanceMethod(self, swizzledDragSel);
    if (origDragMethod && swizzledDragMethod) {
      method_exchangeImplementations(origDragMethod, swizzledDragMethod);
    }
  });
}

- (BOOL)astro_view_mouseDownCanMoveWindow {
  if (![self astro_view_mouseDownCanMoveWindow]) {
    return NO;
  }
  return AstroAncestorsAllowWindowDrag(self);
}

- (void)astro_didUpdateShadow {
  if (self.shadowColor == NULL) {
    if (self.shadowOpacity <= 0.0) {
      [self setShadow:nil];
      return;
    }
    NSShadow *shadow = [NSShadow new];
    shadow.shadowColor = [[NSColor blackColor] colorWithAlphaComponent:self.shadowOpacity];
    shadow.shadowOffset = self.shadowOffset;
    shadow.shadowBlurRadius = self.shadowRadius;
    [self setShadow:shadow];
    return;
  }
  [self astro_didUpdateShadow];
}

@end

static AppDelegate *gAppDelegate = nil;
static EventHotKeyRef gHotKeyD = NULL;
static EventHotKeyRef gHotKeyO = NULL;
static id gFlagsMonitor = nil;
static NSTimeInterval gLastCmdTime = 0;
static BOOL gCmdWasDown = NO;
static NSSpeechSynthesizer *gSpeechSynth = nil;

// Carbon HotKey handler callback (Universal for all macOS & Intel/Apple Silicon)
static OSStatus CarbonHotKeyHandler(EventHandlerCallRef nextHandler, EventRef theEvent, void *userData) {
  EventHotKeyID hotKeyID;
  GetEventParameter(theEvent, kEventParamDirectObject, typeEventHotKeyID, NULL, sizeof(hotKeyID), NULL, &hotKeyID);

  if (hotKeyID.id == 1) {
    // Cmd + Alt + D: Invocar Astro
    dispatch_async(dispatch_get_main_queue(), ^{
      if (gAppDelegate) {
        [gAppDelegate showWindowAndCaptureText];
      }
    });
  } else if (hotKeyID.id == 2) {
    // Cmd + Alt + O: OCR de Pantalla
    dispatch_async(dispatch_get_main_queue(), ^{
      if (gAppDelegate) {
        [gAppDelegate triggerScreenOCR];
      }
    });
  }
  return noErr;
}

@implementation AppDelegate

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
  gAppDelegate = self;
  self.moduleName = @"AstroTraductor";
  self.initialProps = @{};
  self.dependencyProvider = [RCTAppDependencyProvider new];
  self.isWindowPinned = NO;
  self.lastAstroClipboardChangeCount = -1;
  self.suppressNextFocusClipboardCheck = NO;
  self.isMiniaturizing = NO;

  [super applicationDidFinishLaunching:notification];

  if (self.window) {
    // 1. Configuración de estilo flotante HUD Spotlight
    self.window.opaque = NO;
    self.window.backgroundColor = [NSColor clearColor];
    self.window.hasShadow = YES;
    self.window.titlebarAppearsTransparent = YES;
    self.window.titleVisibility = NSWindowTitleHidden;
    self.window.styleMask = NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskFullSizeContentView;
    self.window.movableByWindowBackground = YES;

    // 2. Ocultar botones estándar de semáforo (cerrar, minimizar, zoom)
    [[self.window standardWindowButton:NSWindowCloseButton] setHidden:YES];
    [[self.window standardWindowButton:NSWindowMiniaturizeButton] setHidden:YES];
    [[self.window standardWindowButton:NSWindowZoomButton] setHidden:YES];

    // 3. Nivel de ventana flotante con persistencia en todos los Spaces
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

    // 6. Listeners de pérdida y recuperación de foco
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(windowDidResignKeyNotification:)
                                                 name:NSWindowDidResignKeyNotification
                                               object:self.window];
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(windowDidBecomeKeyNotification:)
                                                 name:NSWindowDidBecomeKeyNotification
                                               object:self.window];
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(windowDidMiniaturizeNotification:)
                                                 name:NSWindowDidMiniaturizeNotification
                                               object:self.window];
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(windowDidDeminiaturizeNotification:)
                                                 name:NSWindowDidDeminiaturizeNotification
                                               object:self.window];

    // 7. Registro de atajos de teclado globales y listeners
    [self registerGlobalShortcuts];
    [self startDoubleCmdMonitor];
    [self setupStatusItem];

    // 8. Presentar ventana al inicio centrada
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
  }
}

- (void)setupStatusItem {
  self.statusItem = [[NSStatusBar systemStatusBar] statusItemWithLength:NSVariableStatusItemLength];
  if (self.statusItem.button) {
    self.statusItem.button.title = @"🌌";
    self.statusItem.button.toolTip = @"Astro — Traductor Universal Nativo";
  }

  NSMenu *menu = [[NSMenu alloc] initWithTitle:@"Astro"];
  NSMenuItem *openItem = [menu addItemWithTitle:@"Abrir Traductor (Cmd+Alt+D)" action:@selector(showWindowAndCaptureText) keyEquivalent:@""];
  openItem.target = self;
  NSMenuItem *ocrItem = [menu addItemWithTitle:@"Capturar Texto de Pantalla (OCR)" action:@selector(triggerScreenOCR) keyEquivalent:@""];
  ocrItem.target = self;
  NSMenuItem *pinItem = [menu addItemWithTitle:@"Fijar Ventana (Pin 📌)" action:@selector(togglePinFromMenu:) keyEquivalent:@""];
  pinItem.target = self;
  [menu addItem:[NSMenuItem separatorItem]];
  NSMenuItem *accessItem = [menu addItemWithTitle:@"Permisos de Accesibilidad" action:@selector(openAccessibilityPrefs) keyEquivalent:@""];
  accessItem.target = self;
  [menu addItem:[NSMenuItem separatorItem]];
  NSMenuItem *quitItem = [menu addItemWithTitle:@"Salir de Astro" action:@selector(terminateApp) keyEquivalent:@"q"];
  quitItem.target = self;

  self.statusItem.menu = menu;
}

- (void)registerGlobalShortcuts {
  // Instalar manejador de eventos Carbon
  EventTypeSpec eventType;
  eventType.eventClass = kEventClassKeyboard;
  eventType.eventKind = kEventHotKeyPressed;
  InstallApplicationEventHandler(&CarbonHotKeyHandler, 1, &eventType, NULL, NULL);

  // Atajo 1: Cmd + Alt + D
  EventHotKeyID hotKeyID1;
  hotKeyID1.signature = 'ASTD';
  hotKeyID1.id = 1;
  RegisterEventHotKey(kVK_ANSI_D, cmdKey | optionKey, hotKeyID1, GetApplicationEventTarget(), 0, &gHotKeyD);

  // Atajo 2: Cmd + Alt + O (OCR de pantalla)
  EventHotKeyID hotKeyID2;
  hotKeyID2.signature = 'ASTO';
  hotKeyID2.id = 2;
  RegisterEventHotKey(kVK_ANSI_O, cmdKey | optionKey, hotKeyID2, GetApplicationEventTarget(), 0, &gHotKeyO);
}

- (void)startDoubleCmdMonitor {
  // Monitor global de la tecla Command para doble tap (idéntico a Raycast/Astro original)
  gFlagsMonitor = [NSEvent addGlobalMonitorForEventsMatchingMask:NSEventMaskFlagsChanged
                                                        handler:^(NSEvent *event) {
    BOOL isCommand = (event.modifierFlags & NSEventModifierFlagCommand) != 0;
    if (isCommand && !gCmdWasDown) {
      gCmdWasDown = YES;
      NSTimeInterval now = [NSDate timeIntervalSinceReferenceDate];
      NSTimeInterval delta = now - gLastCmdTime;
      if (delta > 0.05 && delta < 0.38) {
        // Doble Command Tap detectado
        gLastCmdTime = 0;
        dispatch_async(dispatch_get_main_queue(), ^{
          [self showWindowAndCaptureText];
        });
      } else {
        gLastCmdTime = now;
      }
    } else if (!isCommand && gCmdWasDown) {
      gCmdWasDown = NO;
    }
  }];
}

- (void)windowDidResignKeyNotification:(NSNotification *)notification {
  self.suppressNextFocusClipboardCheck = NO;
  if (self.isMiniaturizing || (self.window && [self.window isMiniaturized])) {
    return;
  }
  // Solo ocultar si la ventana ya fue activada por el usuario al menos una vez y no está fijada
  static BOOL hasBeenActive = NO;
  if (!hasBeenActive) {
    hasBeenActive = YES;
    return;
  }
  if (!self.isWindowPinned) {
    [self hideWindow];
  }
}

- (void)windowDidMiniaturizeNotification:(NSNotification *)notification {
  self.isMiniaturizing = NO;
}

- (void)windowDidDeminiaturizeNotification:(NSNotification *)notification {
  self.isMiniaturizing = NO;
}

- (BOOL)applicationShouldHandleReopen:(NSApplication *)sender hasVisibleWindows:(BOOL)flag {
  [self showWindow];
  return YES;
}

- (void)windowDidBecomeKeyNotification:(NSNotification *)notification {
  if (self.suppressNextFocusClipboardCheck) {
    self.suppressNextFocusClipboardCheck = NO;
    return;
  }

  NSPasteboard *pasteboard = [NSPasteboard generalPasteboard];
  NSInteger changeCount = [pasteboard changeCount];
  if (changeCount == self.lastAstroClipboardChangeCount) {
    return;
  }

  NSString *clipboardText = [pasteboard stringForType:NSPasteboardTypeString] ?: @"";
  [[NSNotificationCenter defaultCenter] postNotificationName:@"AstroWindowDidBecomeKey"
                                                      object:nil
                                                    userInfo:@{
                                                      @"text": clipboardText,
                                                      @"changeCount": @(changeCount)
                                                    }];
}

- (void)showWindowAndCaptureText {
  // 1. Simular Cmd+C en la aplicación activa si es diferente de Astro
  NSRunningApplication *frontApp = [[NSWorkspace sharedWorkspace] frontmostApplication];
  BOOL isSelf = [frontApp.bundleIdentifier isEqualToString:[[NSBundle mainBundle] bundleIdentifier]];

  if (!isSelf) {
    CGEventSourceRef source = CGEventSourceCreate(kCGEventSourceStateHIDSystemState);
    CGEventRef keyDown = CGEventCreateKeyboardEvent(source, (CGKeyCode)kVK_ANSI_C, true);
    CGEventSetFlags(keyDown, kCGEventFlagMaskCommand);
    CGEventRef keyUp = CGEventCreateKeyboardEvent(source, (CGKeyCode)kVK_ANSI_C, false);
    CGEventSetFlags(keyUp, kCGEventFlagMaskCommand);
    CGEventPost(kCGHIDEventTap, keyDown);
    CGEventPost(kCGHIDEventTap, keyUp);
    if (keyDown) CFRelease(keyDown);
    if (keyUp) CFRelease(keyUp);
    if (source) CFRelease(source);
  }

  // 2. Esperar 80ms para que se copie el texto al NSPasteboard
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(80 * NSEC_PER_MSEC)), dispatch_get_main_queue(), ^{
    NSPasteboard *pasteboard = [NSPasteboard generalPasteboard];
    NSInteger changeCount = [pasteboard changeCount];
    NSString *captured = [pasteboard stringForType:NSPasteboardTypeString] ?: @"";
    self.suppressNextFocusClipboardCheck = !(self.window && [self.window isKeyWindow]);
    [self showWindow];

    // Emitir evento a JavaScript
    [[NSNotificationCenter defaultCenter] postNotificationName:@"AstroShowWithText"
                                                        object:nil
                                                      userInfo:@{
                                                        @"text": captured,
                                                        @"changeCount": @(changeCount)
                                                      }];
  });
}

- (void)showWindow {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.window) {
      self.isMiniaturizing = NO;
      if ([self.window isMiniaturized]) {
        [self.window deminiaturize:nil];
      }
      [self.window center];
      [self.window makeKeyAndOrderFront:nil];
      [NSApp activateIgnoringOtherApps:YES];
    }
  });
}

- (void)minimizeWindow {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.window) {
      self.isMiniaturizing = YES;
      [self.window miniaturize:nil];
    }
  });
}

- (void)hideWindow {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.window) {
      [self.window orderOut:nil];
    }
  });
}

- (void)toggleWindow {
  if (self.window && [self.window isVisible]) {
    [self hideWindow];
  } else {
    [self showWindowAndCaptureText];
  }
}

- (void)setWindowPinned:(BOOL)pinned {
  self.isWindowPinned = pinned;
  if (self.window) {
    self.window.level = pinned ? NSStatusWindowLevel : NSFloatingWindowLevel;
  }
}

- (void)togglePinFromMenu:(id)sender {
  [self setWindowPinned:!self.isWindowPinned];
}

- (void)triggerScreenOCR {
  // Ocultar ventana temporalmente para captura de área
  [self hideWindow];

  dispatch_async(dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_HIGH, 0), ^{
    NSString *tmpFile = [NSTemporaryDirectory() stringByAppendingPathComponent:[NSString stringWithFormat:@"astro_ocr_%f.png", [NSDate timeIntervalSinceReferenceDate]]];

    NSTask *task = [[NSTask alloc] init];
    task.launchPath = @"/usr/sbin/screencapture";
    task.arguments = @[@"-i", tmpFile];
    [task launch];
    [task waitUntilExit];

    if (![[NSFileManager defaultManager] fileExistsAtPath:tmpFile]) {
      // Captura cancelada
      return;
    }

    NSImage *image = [[NSImage alloc] initWithContentsOfFile:tmpFile];
    [[NSFileManager defaultManager] removeItemAtPath:tmpFile error:nil];

    if (!image) return;

    NSData *tiffData = [image TIFFRepresentation];
    NSBitmapImageRep *bitmap = [NSBitmapImageRep imageRepWithData:tiffData];
    CGImageRef cgImage = [bitmap CGImage];

    if (!cgImage) return;

    VNRecognizeTextRequest *request = [[VNRecognizeTextRequest alloc] initWithCompletionHandler:^(VNRequest *req, NSError *error) {
      if (error) return;
      NSArray<VNRecognizedTextObservation *> *observations = req.results;
      NSMutableArray *lines = [NSMutableArray array];
      for (VNRecognizedTextObservation *obs in observations) {
        VNRecognizedText *top = [[obs topCandidates:1] firstObject];
        if (top && top.string.length > 0) {
          [lines addObject:top.string];
        }
      }
      NSString *recognizedText = [lines componentsJoinedByString:@"\n"];
      dispatch_async(dispatch_get_main_queue(), ^{
        self.suppressNextFocusClipboardCheck = !(self.window && [self.window isKeyWindow]);
        [self showWindow];
        [[NSNotificationCenter defaultCenter] postNotificationName:@"AstroShowWithText"
                                                            object:nil
                                                          userInfo:@{@"text": recognizedText}];
      });
    }];

    request.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
    request.recognitionLanguages = @[@"es", @"en", @"fr", @"de", @"it", @"pt", @"zh", @"ja"];
    request.usesLanguageCorrection = YES;

    VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:cgImage options:@{}];
    [handler performRequests:@[request] error:nil];
  });
}

- (void)openAccessibilityPrefs {
  NSDictionary *options = @{(__bridge id)kAXTrustedCheckOptionPrompt: @(YES)};
  AXIsProcessTrustedWithOptions((__bridge CFDictionaryRef)options);
  [[NSWorkspace sharedWorkspace] openURL:[NSURL URLWithString:@"x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility"]];
}

- (void)terminateApp {
  [NSApp terminate:nil];
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge {
  return [self bundleURL];
}

- (NSURL *)bundleURL {
#if DEBUG
  return [[RCTBundleURLProvider sharedSettings] jsBundleURLForBundleRoot:@"index"];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

- (BOOL)concurrentRootEnabled {
#ifdef RN_FABRIC_ENABLED
  return true;
#else
  return false;
#endif
}

- (void)dealloc {
  if (gHotKeyD) UnregisterEventHotKey(gHotKeyD);
  if (gHotKeyO) UnregisterEventHotKey(gHotKeyO);
  if (gFlagsMonitor) [NSEvent removeMonitor:gFlagsMonitor];
  [[NSNotificationCenter defaultCenter] removeObserver:self];
}

@end

// =============================================================
// MÓDULO NATIVO 1: NativeAstroControl (Control de Ventana e Interfaz)
// =============================================================

@interface NativeAstroControl : RCTEventEmitter <RCTBridgeModule>
@end

@implementation NativeAstroControl

RCT_EXPORT_MODULE(NativeAstroControl);

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

- (NSArray<NSString *> *)supportedEvents {
  return @[@"onShowWithText", @"onWindowFocus", @"onAccessibilityChanged"];
}

- (void)startObserving {
  [[NSNotificationCenter defaultCenter] addObserver:self
                                           selector:@selector(handleShowWithTextNotification:)
                                               name:@"AstroShowWithText"
                                             object:nil];
  [[NSNotificationCenter defaultCenter] addObserver:self
                                           selector:@selector(handleWindowDidBecomeKeyNotification:)
                                               name:@"AstroWindowDidBecomeKey"
                                             object:nil];
  [[NSNotificationCenter defaultCenter] addObserver:self
                                           selector:@selector(handleAccessibilityStateMayHaveChanged:)
                                               name:NSApplicationDidBecomeActiveNotification
                                             object:nil];
  [[NSNotificationCenter defaultCenter] addObserver:self
                                           selector:@selector(handleAccessibilityStateMayHaveChanged:)
                                               name:NSWindowDidBecomeKeyNotification
                                             object:nil];
  [[NSDistributedNotificationCenter defaultCenter] addObserver:self
                                                      selector:@selector(handleDistributedAccessibilityNotification:)
                                                          name:@"com.apple.accessibility.api"
                                                        object:nil];
}

- (void)stopObserving {
  [[NSNotificationCenter defaultCenter] removeObserver:self];
  [[NSDistributedNotificationCenter defaultCenter] removeObserver:self];
}

- (void)emitAccessibilityState {
  NSDictionary *options = @{(__bridge id)kAXTrustedCheckOptionPrompt: @(NO)};
  BOOL isTrusted = AXIsProcessTrustedWithOptions((__bridge CFDictionaryRef)options);
  [self sendEventWithName:@"onAccessibilityChanged" body:@{@"isTrusted": @(isTrusted)}];
}

- (void)handleAccessibilityStateMayHaveChanged:(NSNotification *)notif {
  [self emitAccessibilityState];
}

- (void)handleDistributedAccessibilityNotification:(NSNotification *)notif {
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.15 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    [self emitAccessibilityState];
  });
}

- (void)handleShowWithTextNotification:(NSNotification *)notif {
  NSString *text = notif.userInfo[@"text"] ?: @"";
  NSNumber *changeCount = notif.userInfo[@"changeCount"];
  if (changeCount) {
    [self sendEventWithName:@"onShowWithText" body:@{@"text": text, @"changeCount": changeCount}];
  } else {
    [self sendEventWithName:@"onShowWithText" body:@{@"text": text}];
  }
}

- (void)handleWindowDidBecomeKeyNotification:(NSNotification *)notif {
  NSString *text = notif.userInfo[@"text"] ?: @"";
  NSNumber *changeCount = notif.userInfo[@"changeCount"] ?: @(-1);
  [self sendEventWithName:@"onWindowFocus" body:@{@"text": text, @"changeCount": changeCount}];
}

RCT_EXPORT_METHOD(showWindow) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gAppDelegate) [gAppDelegate showWindow];
  });
}

RCT_EXPORT_METHOD(hideWindow) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gAppDelegate) [gAppDelegate hideWindow];
  });
}

RCT_EXPORT_METHOD(minimizeWindow) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gAppDelegate) [gAppDelegate minimizeWindow];
  });
}

RCT_EXPORT_METHOD(toggleWindow) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gAppDelegate) [gAppDelegate toggleWindow];
  });
}

RCT_EXPORT_METHOD(setWindowPinned:(BOOL)pinned) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gAppDelegate) [gAppDelegate setWindowPinned:pinned];
  });
}

RCT_EXPORT_METHOD(isWindowPinned:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  resolve(@(gAppDelegate ? gAppDelegate.isWindowPinned : NO));
}

RCT_EXPORT_METHOD(checkAccessibility:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  NSDictionary *options = @{(__bridge id)kAXTrustedCheckOptionPrompt: @(NO)};
  BOOL isTrusted = AXIsProcessTrustedWithOptions((__bridge CFDictionaryRef)options);
  resolve(@(isTrusted));
}

RCT_EXPORT_METHOD(openAccessibilityPreferences) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gAppDelegate) [gAppDelegate openAccessibilityPrefs];
  });
}

RCT_EXPORT_METHOD(closeApp) {
  dispatch_async(dispatch_get_main_queue(), ^{
    [NSApp terminate:nil];
  });
}

@end

// =============================================================
// MÓDULO NATIVO 2: NativeInlineReplacer (Captura y Reemplazo en Línea)
// =============================================================

@interface NativeInlineReplacer : NSObject <RCTBridgeModule>
@end

@implementation NativeInlineReplacer

RCT_EXPORT_MODULE(NativeInlineReplacer);

+ (BOOL)requiresMainQueueSetup {
  return NO;
}

RCT_EXPORT_METHOD(captureActiveSelection:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  CGEventSourceRef source = CGEventSourceCreate(kCGEventSourceStateHIDSystemState);
  CGEventRef keyDown = CGEventCreateKeyboardEvent(source, (CGKeyCode)kVK_ANSI_C, true);
  CGEventSetFlags(keyDown, kCGEventFlagMaskCommand);
  CGEventRef keyUp = CGEventCreateKeyboardEvent(source, (CGKeyCode)kVK_ANSI_C, false);
  CGEventSetFlags(keyUp, kCGEventFlagMaskCommand);
  CGEventPost(kCGHIDEventTap, keyDown);
  CGEventPost(kCGHIDEventTap, keyUp);
  if (keyDown) CFRelease(keyDown);
  if (keyUp) CFRelease(keyUp);
  if (source) CFRelease(source);

  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(80 * NSEC_PER_MSEC)), dispatch_get_main_queue(), ^{
    NSString *copied = [[NSPasteboard generalPasteboard] stringForType:NSPasteboardTypeString];
    resolve(copied ?: @"");
  });
}

RCT_EXPORT_METHOD(replaceActiveSelection:(NSString *)text resolve:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  if (!text || text.length == 0) {
    resolve(@(NO));
    return;
  }

  // 1. Escribir texto en NSPasteboard
  NSPasteboard *pasteboard = [NSPasteboard generalPasteboard];
  [pasteboard clearContents];
  [pasteboard setString:text forType:NSPasteboardTypeString];
  NSInteger copiedChangeCount = [pasteboard changeCount];

  // 2. Registrar changeCount propio y ocultar ventana de Astro
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gAppDelegate) {
      gAppDelegate.lastAstroClipboardChangeCount = copiedChangeCount;
      [gAppDelegate hideWindow];
    }
  });

  // 3. Esperar 90ms para que la app previa retome el foco y simular Cmd+V
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(90 * NSEC_PER_MSEC)), dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_HIGH, 0), ^{
    CGEventSourceRef source = CGEventSourceCreate(kCGEventSourceStateHIDSystemState);
    CGEventRef keyDown = CGEventCreateKeyboardEvent(source, (CGKeyCode)kVK_ANSI_V, true);
    CGEventSetFlags(keyDown, kCGEventFlagMaskCommand);
    CGEventRef keyUp = CGEventCreateKeyboardEvent(source, (CGKeyCode)kVK_ANSI_V, false);
    CGEventSetFlags(keyUp, kCGEventFlagMaskCommand);
    CGEventPost(kCGHIDEventTap, keyDown);
    CGEventPost(kCGHIDEventTap, keyUp);
    if (keyDown) CFRelease(keyDown);
    if (keyUp) CFRelease(keyUp);
    if (source) CFRelease(source);
    resolve(@(YES));
  });
}

RCT_EXPORT_METHOD(copyToClipboard:(NSString *)text) {
  if (text) {
    NSPasteboard *pasteboard = [NSPasteboard generalPasteboard];
    [pasteboard clearContents];
    [pasteboard setString:text forType:NSPasteboardTypeString];
    NSInteger copiedChangeCount = [pasteboard changeCount];
    dispatch_async(dispatch_get_main_queue(), ^{
      if (gAppDelegate) {
        gAppDelegate.lastAstroClipboardChangeCount = copiedChangeCount;
      }
    });
  }
}

RCT_EXPORT_METHOD(getClipboardText:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  NSString *text = [[NSPasteboard generalPasteboard] stringForType:NSPasteboardTypeString];
  resolve(text ?: @"");
}

@end

// =============================================================
// MÓDULO NATIVO 3: NativeVisionOCR (Reconocimiento Óptico de Caracteres)
// =============================================================

@interface NativeVisionOCR : NSObject <RCTBridgeModule>
@end

@implementation NativeVisionOCR

RCT_EXPORT_MODULE(NativeVisionOCR);

+ (BOOL)requiresMainQueueSetup {
  return NO;
}

RCT_EXPORT_METHOD(captureScreenAreaAndRecognize:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gAppDelegate) [gAppDelegate hideWindow];
  });

  dispatch_async(dispatch_get_global_queue(DISPATCH_QUEUE_PRIORITY_HIGH, 0), ^{
    NSString *tmpFile = [NSTemporaryDirectory() stringByAppendingPathComponent:[NSString stringWithFormat:@"astro_ocr_api_%f.png", [NSDate timeIntervalSinceReferenceDate]]];

    NSTask *task = [[NSTask alloc] init];
    task.launchPath = @"/usr/sbin/screencapture";
    task.arguments = @[@"-i", tmpFile];
    [task launch];
    [task waitUntilExit];

    if (![[NSFileManager defaultManager] fileExistsAtPath:tmpFile]) {
      resolve(@{@"success": @NO, @"error": @"Captura cancelada"});
      return;
    }

    NSImage *image = [[NSImage alloc] initWithContentsOfFile:tmpFile];
    [[NSFileManager defaultManager] removeItemAtPath:tmpFile error:nil];

    if (!image) {
      resolve(@{@"success": @NO, @"error": @"No se pudo cargar la imagen"});
      return;
    }

    NSData *tiffData = [image TIFFRepresentation];
    NSBitmapImageRep *bitmap = [NSBitmapImageRep imageRepWithData:tiffData];
    CGImageRef cgImage = [bitmap CGImage];

    if (!cgImage) {
      resolve(@{@"success": @NO, @"error": @"Error al procesar mapa de bits"});
      return;
    }

    VNRecognizeTextRequest *request = [[VNRecognizeTextRequest alloc] initWithCompletionHandler:^(VNRequest *req, NSError *error) {
      if (error) {
        resolve(@{@"success": @NO, @"error": error.localizedDescription});
        return;
      }
      NSArray<VNRecognizedTextObservation *> *observations = req.results;
      NSMutableArray *lines = [NSMutableArray array];
      for (VNRecognizedTextObservation *obs in observations) {
        VNRecognizedText *top = [[obs topCandidates:1] firstObject];
        if (top && top.string.length > 0) {
          [lines addObject:top.string];
        }
      }
      NSString *fullText = [lines componentsJoinedByString:@"\n"];
      if (fullText.length > 0) {
        resolve(@{@"success": @YES, @"text": fullText});
      } else {
        resolve(@{@"success": @NO, @"error": @"No se detectó texto en la selección"});
      }
    }];

    request.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
    request.recognitionLanguages = @[@"es", @"en", @"fr", @"de", @"it", @"pt", @"zh", @"ja"];
    request.usesLanguageCorrection = YES;

    VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:cgImage options:@{}];
    NSError *performError = nil;
    [handler performRequests:@[request] error:&performError];

    if (performError) {
      resolve(@{@"success": @NO, @"error": performError.localizedDescription});
    }
  });
}

@end

// =============================================================
// MÓDULO NATIVO 4: NativeTTS (Síntesis de Voz Nativa con NSSpeechSynthesizer)
// =============================================================

@interface NativeTTS : NSObject <RCTBridgeModule>
@end

@implementation NativeTTS

RCT_EXPORT_MODULE(NativeTTS);

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

RCT_EXPORT_METHOD(speakText:(NSString *)text lang:(NSString *)lang voiceName:(NSString *)voiceName) {
  if (!text || text.length == 0) return;

  dispatch_async(dispatch_get_main_queue(), ^{
    if (!gSpeechSynth) {
      gSpeechSynth = [[NSSpeechSynthesizer alloc] init];
    }
    if ([gSpeechSynth isSpeaking]) {
      [gSpeechSynth stopSpeaking];
    }

    // Si se especifica una voz particular, configurarla
    if (voiceName && voiceName.length > 0 && ![voiceName isEqualToString:@"auto"]) {
      NSArray *voices = [NSSpeechSynthesizer availableVoices];
      for (NSSpeechSynthesizerVoiceName v in voices) {
        NSDictionary *attrs = [NSSpeechSynthesizer attributesForVoice:v];
        NSString *name = attrs[NSVoiceName];
        if ([name localizedCaseInsensitiveContainsString:voiceName]) {
          [gSpeechSynth setVoice:v];
          break;
        }
      }
    } else if (lang && lang.length > 0) {
      // Elegir voz por defecto según idioma
      NSArray *voices = [NSSpeechSynthesizer availableVoices];
      for (NSSpeechSynthesizerVoiceName v in voices) {
        NSDictionary *attrs = [NSSpeechSynthesizer attributesForVoice:v];
        NSString *locale = attrs[NSVoiceLocaleIdentifier];
        if ([locale hasPrefix:lang]) {
          [gSpeechSynth setVoice:v];
          break;
        }
      }
    }

    [gSpeechSynth startSpeakingString:text];
  });
}

RCT_EXPORT_METHOD(stopSpeaking) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (gSpeechSynth && [gSpeechSynth isSpeaking]) {
      [gSpeechSynth stopSpeaking];
    }
  });
}

RCT_EXPORT_METHOD(getSystemVoices:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject) {
  NSMutableArray *voiceList = [NSMutableArray array];
  NSArray *voices = [NSSpeechSynthesizer availableVoices];

  for (NSSpeechSynthesizerVoiceName v in voices) {
    NSDictionary *attrs = [NSSpeechSynthesizer attributesForVoice:v];
    NSString *name = attrs[NSVoiceName] ?: @"";
    NSString *lang = attrs[NSVoiceLocaleIdentifier] ?: @"";
    NSString *demo = attrs[NSVoiceDemoText] ?: @"";
    if (name.length > 0) {
      [voiceList addObject:@{
        @"name": name,
        @"lang": lang,
        @"example": demo
      }];
    }
  }

  resolve(voiceList);
}

@end
