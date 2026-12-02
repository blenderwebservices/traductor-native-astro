#import <Cocoa/Cocoa.h>
#import <RCTAppDelegate.h>
#import <React/RCTEventEmitter.h>

@interface AppDelegate : RCTAppDelegate

@property (nonatomic, strong) NSStatusItem *statusItem;
@property (nonatomic, assign) BOOL isWindowPinned;
@property (nonatomic, assign) NSInteger lastAstroClipboardChangeCount;
@property (nonatomic, assign) BOOL suppressNextFocusClipboardCheck;

- (void)showWindowAndCaptureText;
- (void)showWindow;
- (void)hideWindow;
- (void)toggleWindow;
- (void)setWindowPinned:(BOOL)pinned;
- (void)triggerScreenOCR;

@end
