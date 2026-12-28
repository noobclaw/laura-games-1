import Foundation
import StoreKit

@MainActor
final class StoreManager {
    static let fullUnlockID = "com.laura.runemaze.full_unlock"

    private let defaults = UserDefaults.standard
    private let entitledKey = "runemaze.entitled.v1"
    private let send: (String) -> Void
    private var listener: Task<Void, Never>?
    private var initialCheck: Task<Void, Never>?
    private var product: Product?
    private var purchased = false
    private var entitled: Bool { purchased }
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
            "entitled": entitled,
            "price": product?.displayPrice ?? "", "busy": busy, "event": event
        ]
        if let data = try? JSONSerialization.data(withJSONObject: state, options: [.withoutEscapingSlashes]),
           let json = String(data: data, encoding: .utf8) {
            send(json)
        }
    }

    private func save() {
        defaults.set(entitled, forKey: entitledKey)
        publish()
    }

    func start() {
        // A replacement web process also needs a snapshot, but only one listener.
        guard listener == nil else { publish(); return }
        if defaults.bool(forKey: entitledKey) {
            purchased = true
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
        initialCheck = Task { await refreshEntitlements() }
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

    private func refreshEntitlements(synced: Bool = false) async {
        revision += 1
        let snapshot = revision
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
        // A verified revocation or an explicit sync supersedes cached delivery.
        if (synced && !uncertain) || active || revoked {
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
        await initialCheck?.value
        if hasProductionReceipt { await refreshEntitlements() }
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
            await refreshEntitlements(synced: true)
            event = entitled ? "restored" : "nothing"
        } catch { event = "error" }
    }
}
