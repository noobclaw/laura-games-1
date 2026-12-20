import SwiftUI
import UIKit
import AVFoundation

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        .landscape
    }
}

@main
struct ReelLegionApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @Environment(\.scenePhase) private var phase
    @StateObject private var host = GameHost()

    init() {
        do {
            try AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
            try AVAudioSession.sharedInstance().setActive(true)
        } catch { GameHost.log("audio unavailable") }
    }

    var body: some Scene {
        WindowGroup {
            ZStack {
                WebGameView(host: host)
                if !host.ready {
                    Color(red: 17/255, green: 21/255, blue: 44/255)
                    VStack(spacing: 24) {
                        Text("REELLEGION").font(.largeTitle.bold()).foregroundColor(.yellow)
                        if host.failed {
                            Button { host.retry() } label: {
                                Image(systemName: "arrow.clockwise.circle.fill").font(.system(size: 60))
                            }
                        } else { ProgressView().tint(.yellow) }
                    }
                }
            }.ignoresSafeArea()
             .statusBar(hidden: true)
             .hideGameOverlays()
             .onAppear { host.start() }
             .onChange(of: phase) { host.setActive($0 == .active) }
        }
    }
}

private extension View {
    @ViewBuilder func hideGameOverlays() -> some View {
        if #available(iOS 16.0, *) {
            self.persistentSystemOverlays(.hidden)
        } else {
            self
        }
    }
}
