import SwiftUI
import AVFoundation

@main
struct ReelLegionApp: App {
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
             .onAppear { host.start() }
             .onChange(of: phase) { host.setActive($0 == .active) }
        }
    }
}
