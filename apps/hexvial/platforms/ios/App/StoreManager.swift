import Foundation
import StoreKit

@MainActor
final class StoreManager {
    static let fullUnlockID = "com.laura.hexvial.full_unlock"
    static let grandfatherBuildCutoff = 900

    private let defaults = UserDefaults.standard
    private let entitledKey = "hexvial.entitled.v1"
    private let sourceKey = "hexvial.entitled.source"
    private let send: (String) -> Void
    private var listener: Task<Void, Never>?
    private var initialCheck: Task<Void, Never>?
    private var product: Product?
    private var grandfathered = false
    private var purchased = false
    private var entitled: Bool { grandfathered || purchased }
    private var busy = false
    private var revision = 0
    private var event = ""

    private var hasProductionReceipt: Bool {
        #if targetEnvironment(simulator)
        return false
        #else
        guard let url = Bundle.main.appStoreReceiptURL else { return false }
        guard url.lastPathComponent != "sandboxReceipt" else { return false }
        return FileManager.default.fileExists(atPath: url.path)
        #endif
    }

    init(send: @escaping (String) -> Void) {
        self.send = send
    }

    deinit { listener?.cancel() }

    private func publish() {
        let state: [String: Any] = [
            "entitled": entitled, "grandfathered": grandfathered,
            "price": product?.displayPrice ?? "", "busy": busy, "event": event
        ]
        if let data = try? JSONSerialization.data(withJSONObject: state, options: [.withoutEscapingSlashes]),
           let json = String(data: data, encoding: .utf8) {
            send(json)
        }
    }

    private func save() {
        defaults.set(grandfathered ? "grandfather" : purchased ? "purchase" : "none", forKey: sourceKey)
        defaults.set(entitled, forKey: entitledKey)
        publish()
    }

    func start() {
        // A replacement web process also needs a snapshot, but only one listener.
        guard listener == nil else { publish(); return }
        if defaults.bool(forKey: entitledKey) {
            grandfathered = defaults.string(forKey: sourceKey) == "grandfather"
            purchased = !grandfathered
        }
        publish()
        listener = Task.detached { [weak self] in
            for await result in Transaction.updates {
                guard !Task.isCancelled else { return }
                if case .verified(let tx) = result {
                    await self?.accept(tx)
                }
            }
        }
        initialCheck = Task { await refreshEntitlements(allowAppTransaction: hasProductionReceipt) }
        Task {
            await initialCheck?.value
            await loadProduct()
        }
    }

    private func accept(_ tx: Transaction) async {
        guard tx.productID == Self.fullUnlockID else { return }
        revision += 1
        purchased = tx.revocationDate == nil
        event = purchased ? "purchased" : ""
        // Persist delivery before acknowledging it, including pending approvals.
        save()
        await tx.finish()
    }

    private func refreshEntitlements(synced: Bool = false, allowAppTransaction: Bool = false) async {
        revision += 1
        let snapshot = revision
        var verifiedNewBuild = false
        if allowAppTransaction, let result = try? await AppTransaction.shared, case .verified(let appTx) = result {
            if appTx.environment == .production {
                let version = appTx.originalAppVersion
                let build = Int(appTx.originalAppVersion)
                let legacy = ["1.0", "1.0.0", "1.1", "1.1.0"].contains(version)
                    || (build.map { $0 > 0 && $0 < Self.grandfatherBuildCutoff } ?? false)
                verifiedNewBuild = !legacy && ((build ?? 0) >= Self.grandfatherBuildCutoff || !version.isEmpty)
                if legacy {
                    grandfathered = true
                    save()
                }
            } else {
                // Sandbox reports "1.0" even for new users. Test receipts never prove legacy ownership.
                verifiedNewBuild = true
            }
        }

        var active = false
        var revoked = false
        var uncertain = false
        for await result in Transaction.currentEntitlements {
            switch result {
            case .verified(let tx) where tx.productID == Self.fullUnlockID:
                if tx.revocationDate == nil { active = true } else { revoked = true }
            case .unverified(let tx, _) where tx.productID == Self.fullUnlockID:
                uncertain = true
            default: break
            }
        }
        // A transaction delivered during enumeration supersedes this snapshot.
        guard snapshot == revision else { return }
        // Both sequences can be cached offline. Only a successful explicit sync
        // can confirm absence. A refund alone never cancels legacy ownership.
        if synced && verifiedNewBuild && !uncertain {
            grandfathered = false
            purchased = active
        } else if active || revoked {
            purchased = active
        }
        save()
    }

    private func loadProduct() async {
        if let products = try? await Product.products(for: [Self.fullUnlockID]),
           let unlock = products.first(where: { $0.id == Self.fullUnlockID && $0.type == .nonConsumable }) {
            product = unlock
            publish()
        }
    }

    private func begin() {
        busy = true
        event = ""
        publish()
    }

    private func complete() {
        busy = false
        publish()
    }

    func purchase() async {
        guard !busy else { return }
        if entitled { publish(); return }
        begin()
        defer { complete() }
        // A fast tap during first launch must not preempt a legacy buyer check.
        await initialCheck?.value
        if !entitled && hasProductionReceipt {
            await refreshEntitlements(allowAppTransaction: true)
        }
        guard !entitled else { return }
        if product == nil { await loadProduct() }
        guard !entitled else { return }
        guard let product else { event = "error"; return }
        do {
            switch try await product.purchase() {
            case .success(.verified(let tx)) where tx.productID == Self.fullUnlockID:
                await accept(tx)
                if tx.revocationDate != nil { event = "error" }
            case .success(.unverified), .success(.verified): event = "error"
            case .pending: event = "pending"
            case .userCancelled: event = "cancelled"
            @unknown default: event = "error"
            }
        } catch { event = "error" }
    }

    func restore() async {
        guard !busy else { return }
        begin()
        defer { complete() }
        do {
            try await AppStore.sync()
            await refreshEntitlements(synced: true, allowAppTransaction: true)
            event = entitled ? "restored" : "nothing"
        } catch { event = "error" }
    }
}
