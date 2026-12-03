#import <Cocoa/Cocoa.h>
#import <RCTAppDelegate.h>
#import <React/RCTEventEmitter.h>

@interface AppDelegate : RCTAppDelegate

@property (nonatomic, strong) NSStatusItem *statusItem;
@property (nonatomic, assign) BOOL isWindowPinned;
@property (nonatomic, assign) NSInteger lastAstroClipboardChangeCount;
@property (nonatomic, assign) BOOL suppressNextFocusClipboardCheck;
@property (nonatomic, assign) BOOL isMiniaturizing;

- (void)showWindowAndCaptureText;
- (void)showWindow;
- (void)hideWindow;
- (void)minimizeWindow;
- (void)toggleWindow;
- (void)setWindowPinned:(BOOL)pinned;
- (void)triggerScreenOCR;

@end
