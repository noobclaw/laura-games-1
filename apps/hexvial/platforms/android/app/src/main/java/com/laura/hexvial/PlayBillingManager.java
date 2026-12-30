package com.laura.hexvial;

import android.app.Activity;
import android.content.SharedPreferences;
import android.webkit.WebView;
import com.android.billingclient.api.*;
import java.util.Collections;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

import static com.android.billingclient.api.BillingClient.BillingResponseCode.*;

/** All state changes, including callbacks from Play, are serialized on the UI thread. */
final class PlayBillingManager implements PurchasesUpdatedListener {
    static final String FULL_UNLOCK_ID = "com.coinnaut.hexvial.full_unlock";
    private static final String ENTITLED = "hexvial.entitled.v1";
    private enum Action { IDLE, BUY, CHECKOUT, RESTORE }

    private final Activity activity;
    private final WebView board;
    private final SharedPreferences prefs;
    private final BillingClient client;
    private boolean entitled, connecting, closed;
    private Action action = Action.IDLE;
    private String price = "", event = "";
    private int revision;

    PlayBillingManager(Activity activity, WebView board) {
        this.activity = activity;
        this.board = board;
        prefs = activity.getSharedPreferences("hexvial", Activity.MODE_PRIVATE);
        entitled = prefs.getBoolean(ENTITLED, false);
        client = BillingClient.newBuilder(activity)
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
    }

    void publish() {
        if (closed) return;
        try {
            JSONObject json = new JSONObject()
                .put("entitled", entitled).put("grandfathered", false)
                .put("price", price).put("busy", action != Action.IDLE).put("event", event);
            board.evaluateJavascript("window.__hexvialStore&&window.__hexvialStore(" + json + ")", null);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    void start() {
        publish();
        connect();
    }

    private void connect() {
        if (closed || connecting) return;
        connecting = true;
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult result) {
                activity.runOnUiThread(() -> {
                    connecting = false;
                    if (closed) return;
                    if (result.getResponseCode() != OK) {
                        if (action != Action.IDLE) finish("error");
                        return;
                    }
                    // Also service a tap made while initial setup was in progress.
                    if (action != Action.BUY) queryProduct(false);
                    queryOwned();
                });
            }

            @Override public void onBillingServiceDisconnected() {
                // Billing 8 reconnects automatically on subsequent API calls.
            }
        });
    }

    void refresh() {
        if (closed || connecting || action == Action.BUY || action == Action.RESTORE) return;
        if (!client.isReady()) connect();
        else {
            if (price.isEmpty()) queryProduct(false);
            queryOwned();
        }
    }

    void purchase() { begin(Action.BUY); }
    void restore() { begin(Action.RESTORE); }

    private void begin(Action next) {
        if (closed || action != Action.IDLE) return;
        if (next == Action.BUY && entitled) {
            publish();
            return;
        }
        action = next;
        event = "";
        publish();
        if (connecting) return;
        if (!client.isReady()) connect();
        else queryOwned();
    }

    private void finish(String result) {
        revision++;
        action = Action.IDLE;
        event = result;
        publish();
    }

    private void queryOwned() {
        int snapshot = ++revision;
        if (action == Action.CHECKOUT) {
            // Returning from Play can precede the listener. If it never arrives,
            // release the UI without granting ownership or dropping a later delivery.
            board.postDelayed(() -> {
                if (!closed && action == Action.CHECKOUT && revision == snapshot) finish("error");
            }, 15000);
        }
        QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP).build();
        client.queryPurchasesAsync(params, (result, purchases) -> activity.runOnUiThread(() -> {
            // A listener delivery or a newer request supersedes this query.
            if (closed || revision != snapshot) return;
            if (result.getResponseCode() != OK) {
                if (action == Action.BUY || action == Action.RESTORE) finish("error");
                return;
            }
            if (deliver(purchases, action == Action.CHECKOUT ? "purchased" : "restored")) return;
            if (action == Action.BUY) {
                queryProduct(true);
            } else if (action == Action.RESTORE) {
                // Only an explicit, successful restore can clear a cached grant.
                if (entitled && !prefs.edit().putBoolean(ENTITLED, false).commit()) {
                    finish("error");
                    return;
                }
                entitled = false;
                finish("nothing");
            }
        }));
    }

    private void queryProduct(boolean launch) {
        int snapshot = revision;
        QueryProductDetailsParams.Product item = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(FULL_UNLOCK_ID).setProductType(BillingClient.ProductType.INAPP).build();
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(item)).build();
        client.queryProductDetailsAsync(params, (result, details) -> activity.runOnUiThread(() -> {
            if (closed || (launch && (snapshot != revision || action != Action.BUY))) return;
            if (result.getResponseCode() == OK) {
                for (ProductDetails product : details.getProductDetailsList()) {
                    if (!FULL_UNLOCK_ID.equals(product.getProductId())) continue;
                    ProductDetails.OneTimePurchaseOfferDetails offer = product.getOneTimePurchaseOfferDetails();
                    if (offer == null) break;
                    price = offer.getFormattedPrice();
                    publish();
                    if (launch) launchFlow(product, offer.getOfferToken());
                    return;
                }
            }
            if (launch) finish("error");
        }));
    }

    private void launchFlow(ProductDetails product, String token) {
        if (activity.isFinishing() || activity.isDestroyed()) {
            finish("error");
            return;
        }
        BillingFlowParams.ProductDetailsParams.Builder item =
            BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product);
        if (token != null && !token.isEmpty()) item.setOfferToken(token);
        BillingFlowParams params = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(Collections.singletonList(item.build())).build();
        action = Action.CHECKOUT;
        int code = client.launchBillingFlow(activity, params).getResponseCode();
        if (code != OK && action == Action.CHECKOUT) handleFailure(code);
    }

    @Override public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        activity.runOnUiThread(() -> {
            if (closed) return;
            int code = result.getResponseCode();
            if (code == OK) {
                if (!deliver(purchases, "purchased") && action == Action.CHECKOUT) finish("error");
            } else if (action == Action.CHECKOUT) {
                handleFailure(code);
            }
        });
    }

    private void handleFailure(int code) {
        if (code == ITEM_ALREADY_OWNED) {
            action = Action.RESTORE;
            queryOwned();
        } else {
            finish(code == USER_CANCELED ? "" : "error");
        }
    }

    private boolean deliver(List<Purchase> purchases, String success) {
        if (purchases == null) return false;
        boolean pending = false;
        for (Purchase purchase : purchases) {
            if (!purchase.getProducts().contains(FULL_UNLOCK_ID)) continue;
            int state = purchase.getPurchaseState();
            if (state == Purchase.PurchaseState.PENDING) pending = true;
            if (state != Purchase.PurchaseState.PURCHASED) continue;
            // Don't acknowledge until delivery is durable, even after process death.
            if (!entitled && !prefs.edit().putBoolean(ENTITLED, true).commit()) {
                finish("error");
                return true;
            }
            entitled = true;
            finish(success);
            if (!purchase.isAcknowledged()) acknowledge(purchase.getPurchaseToken(), 0);
            return true;
        }
        if (pending) finish("pending");
        return pending;
    }

    private void acknowledge(String token, int attempt) {
        if (closed) return;
        AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(token).build();
        client.acknowledgePurchase(params, result -> {
            // Foreground and startup queries also retry unacknowledged purchases.
            if (result.getResponseCode() != OK && attempt < 3) {
                board.postDelayed(() -> acknowledge(token, attempt + 1), 2000L << attempt);
            }
        });
    }

    void endConnection() {
        closed = true;
        client.endConnection();
    }
}
