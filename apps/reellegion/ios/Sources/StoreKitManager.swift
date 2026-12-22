import Foundation
import StoreKit

@MainActor
final class StoreKitManager {
    private let allProductIds = [
        "com.laura.reellegion.theme_sunforge",
        "com.laura.reellegion.theme_eclipse",
        "com.laura.reellegion.founders_bundle",
        "com.laura.reellegion.shards_100",
        "com.laura.reellegion.shards_350",
        "com.laura.reellegion.shards_900"
    ]
    private var products: [Product] = []
    private var pending: [String: Transaction] = [:]
    private var listener: Task<Void, Never>?
    private var busy = false
    private let emit: ([String: Any]) -> Void

    init(emit: @escaping ([String: Any]) -> Void) {
        self.emit = emit
        listener = Task.detached { [weak self] in
            for await result in Transaction.updates {
                guard case .verified(let tx) = result else { continue }
                await self?.deliver(tx)
            }
        }
    }

    deinit { listener?.cancel() }

    func ready() async {
        // Also covers a terminated web process between delivery and acknowledgement.
        for await result in Transaction.unfinished {
            if case .verified(let tx) = result { deliver(tx) }
        }
        await entitlements(restored: false)
        do {
            products = try await Product.products(for: allProductIds)
            await publishCatalog()
        } catch { emit(["type": "unavailable"]) }
    }

    private func ownedIds() async -> Set<String> {
        var ids = Set<String>()
        for await result in Transaction.currentEntitlements {
            guard case .verified(let tx) = result, tx.revocationDate == nil,
                  tx.productType == .nonConsumable, allProductIds.contains(tx.productID) else { continue }
            ids.insert(tx.productID)
        }
        return ids
    }

    private func publishCatalog() async {
        let owned = await ownedIds()
        let catalog: [[String: Any]] = products.map {
            ["id": $0.id, "displayName": $0.displayName, "displayPrice": $0.displayPrice,
             "owned": owned.contains($0.id)]
        }
        emit(["type": "catalog", "products": catalog])
    }

    private func entitlements(restored: Bool) async {
        let ids = await ownedIds()
        emit(["type": "entitlements", "productIds": Array(ids), "restored": restored])
    }

    func purchase(_ productId: String) async {
        guard !busy, allProductIds.contains(productId) else { return }
        busy = true
        defer { busy = false }
        do {
            if products.isEmpty { products = try await Product.products(for: allProductIds) }
            guard let product = products.first(where: { $0.id == productId }) else {
                emit(["type": "error"])
                return
            }
            switch try await product.purchase() {
            case .success(.verified(let tx)): deliver(tx)
            case .pending: emit(["type": "pending"])
            case .userCancelled: emit(["type": "cancelled"])
            default: emit(["type": "error"])
            }
        } catch { emit(["type": "error"]) }
    }

    private func deliver(_ tx: Transaction) {
        guard allProductIds.contains(tx.productID), tx.revocationDate == nil else { return }
        let key = String(tx.id)
        pending[key] = tx
        emit(["type": "transaction", "productId": tx.productID, "transactionId": key])
    }

    func acknowledge(_ id: String) async {
        guard let tx = pending.removeValue(forKey: id) else { return }
        await tx.finish()
        await publishCatalog()
    }

    func restore() async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        do {
            try await AppStore.sync()
            await entitlements(restored: true)
            await publishCatalog()
        } catch { emit(["type": "error"]) }
    }
}
