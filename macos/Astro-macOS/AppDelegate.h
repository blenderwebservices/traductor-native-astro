#import <RCTAppDelegate.h>
#import <Cocoa/Cocoa.h>

@interface AppDelegate : RCTAppDelegate

@property (nonatomic, strong) NSStatusItem *statusItem;
@property (nonatomic, assign) BOOL isWindowPinned;

- (void)toggleWindow;
- (void)showWindow;
- (void)hideWindow;
- (void)setWindowPinned:(BOOL)pinned;

@end
