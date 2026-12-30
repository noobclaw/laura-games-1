package com.laura.hexvial;

import android.app.Activity;
import android.content.SharedPreferences;
import android.webkit.WebView;
import com.android.billingclient.api.*;
import java.util.Collections;
import org.json.JSONObject;
import org.junit.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.MockedStatic;

import static com.android.billingclient.api.BillingClient.BillingResponseCode.*;
import static org.junit.Assert.*;
import static org.mockito.Mockito.*;

public class PlayBillingManagerTest {
    private final Activity activity = mock(Activity.class);
    private final WebView board = mock(WebView.class);
    private final BillingClient client = mock(BillingClient.class);
    private final SharedPreferences.Editor editor = mock(SharedPreferences.Editor.class, RETURNS_SELF);
    private JSONObject state;
    private PlayBillingManager manager;

    private void start(boolean cached) {
        SharedPreferences prefs = mock(SharedPreferences.class);
        when(activity.getSharedPreferences("hexvial", 0)).thenReturn(prefs);
        when(prefs.getBoolean("hexvial.entitled.v1", false)).thenReturn(cached);
        when(prefs.edit()).thenReturn(editor);
        when(editor.commit()).thenReturn(true);
        doAnswer(call -> {
            call.getArgument(0, Runnable.class).run();
            return null;
        }).when(activity).runOnUiThread(any());
        doAnswer(call -> {
            String js = call.getArgument(0);
            state = new JSONObject(js.substring(js.indexOf('{'), js.lastIndexOf('}') + 1));
            return null;
        }).when(board).evaluateJavascript(anyString(), isNull());
        BillingClient.Builder builder = mock(BillingClient.Builder.class, RETURNS_SELF);
        when(builder.build()).thenReturn(client);
        try (MockedStatic<BillingClient> billing = mockStatic(BillingClient.class)) {
            billing.when(() -> BillingClient.newBuilder(activity)).thenReturn(builder);
            manager = new PlayBillingManager(activity, board);
        }
        manager.start();
    }

    private BillingResult result(int code) {
        BillingResult result = mock(BillingResult.class);
        when(result.getResponseCode()).thenReturn(code);
        return result;
    }

    private Purchase order(String sku, int status) {
        Purchase p = mock(Purchase.class);
        when(p.getProducts()).thenReturn(Collections.singletonList(sku));
        when(p.getPurchaseState()).thenReturn(status);
        when(p.getPurchaseToken()).thenReturn("test-order");
        return p;
    }

    private PurchasesResponseListener connect() {
        ArgumentCaptor<BillingClientStateListener> setup = ArgumentCaptor.forClass(BillingClientStateListener.class);
        verify(client).startConnection(setup.capture());
        when(client.isReady()).thenReturn(true);
        setup.getValue().onBillingSetupFinished(result(OK));
        ArgumentCaptor<PurchasesResponseListener> query = ArgumentCaptor.forClass(PurchasesResponseListener.class);
        verify(client).queryPurchasesAsync(any(QueryPurchasesParams.class), query.capture());
        return query.getValue();
    }

    private void expect(boolean entitled, boolean busy, String event) {
        assertEquals(5, state.length());
        assertEquals(entitled, state.optBoolean("entitled"));
        assertFalse(state.optBoolean("grandfathered"));
        assertEquals(busy, state.optBoolean("busy"));
        assertEquals(event, state.optString("event"));
    }

    @Test public void offlineLaunchAndFailedRestoreKeepOwnership() {
        start(true);
        expect(true, false, "");
        manager.restore();
        expect(true, true, "");
        connect().onQueryPurchasesResponse(result(SERVICE_UNAVAILABLE), Collections.emptyList());
        expect(true, false, "error");
        verifyNoInteractions(editor);
    }

    @Test public void onlyCompletedUnlockIsPersistedBeforeAcknowledgement() {
        start(false);
        Purchase other = order("another.product", Purchase.PurchaseState.PURCHASED);
        manager.onPurchasesUpdated(result(OK), Collections.singletonList(other));
        expect(false, false, "");
        Purchase pending = order(PlayBillingManager.FULL_UNLOCK_ID, Purchase.PurchaseState.PENDING);
        manager.onPurchasesUpdated(result(OK), Collections.singletonList(pending));
        expect(false, false, "pending");
        verifyNoInteractions(editor);
        verify(client, never()).acknowledgePurchase(any(), any());
        Purchase paid = order(PlayBillingManager.FULL_UNLOCK_ID, Purchase.PurchaseState.PURCHASED);
        manager.onPurchasesUpdated(result(OK), Collections.singletonList(paid));
        expect(true, false, "purchased");
        InOrder sequence = inOrder(editor, board, client);
        sequence.verify(editor).putBoolean("hexvial.entitled.v1", true);
        sequence.verify(editor).commit();
        sequence.verify(board).evaluateJavascript(contains("purchased"), isNull());
        sequence.verify(client).acknowledgePurchase(any(), any());
    }

    @Test public void oldRestoreCannotOverwriteNewPurchase() {
        start(false);
        manager.restore();
        PurchasesResponseListener query = connect();
        Purchase paid = order(PlayBillingManager.FULL_UNLOCK_ID, Purchase.PurchaseState.PURCHASED);
        manager.onPurchasesUpdated(result(OK), Collections.singletonList(paid));
        query.onQueryPurchasesResponse(result(OK), Collections.emptyList());
        expect(true, false, "purchased");
        verify(editor, never()).putBoolean(anyString(), eq(false));
    }

    @Test public void earlyBuyFindsExistingOrderWithoutLaunchingCheckout() {
        start(false);
        manager.purchase();
        manager.purchase();
        expect(false, true, "");
        Purchase paid = order(PlayBillingManager.FULL_UNLOCK_ID, Purchase.PurchaseState.PURCHASED);
        connect().onQueryPurchasesResponse(result(OK), Collections.singletonList(paid));
        expect(true, false, "restored");
        verify(client).acknowledgePurchase(any(), any());
        verify(client, never()).launchBillingFlow(any(), any());
    }

    @Test public void failedProductQueryReleasesPurchaseControls() {
        start(false);
        manager.purchase();
        connect().onQueryPurchasesResponse(result(OK), Collections.emptyList());
        ArgumentCaptor<ProductDetailsResponseListener> product =
            ArgumentCaptor.forClass(ProductDetailsResponseListener.class);
        verify(client).queryProductDetailsAsync(any(), product.capture());
        product.getValue().onProductDetailsResponse(result(SERVICE_UNAVAILABLE),
            mock(QueryProductDetailsResult.class));
        expect(false, false, "error");
        verify(client, never()).launchBillingFlow(any(), any());
    }

    @Test public void restoreDoesNotReacknowledge() {
        start(false);
        manager.restore();
        Purchase paid = order(PlayBillingManager.FULL_UNLOCK_ID, Purchase.PurchaseState.PURCHASED);
        when(paid.isAcknowledged()).thenReturn(true);
        connect().onQueryPurchasesResponse(result(OK), Collections.singletonList(paid));
        expect(true, false, "restored");
        verify(client, never()).acknowledgePurchase(any(), any());
    }

    @Test public void noPurchaseAndLateDeliveryAfterDestroy() {
        start(false);
        manager.restore();
        connect().onQueryPurchasesResponse(result(OK), Collections.emptyList());
        expect(false, false, "nothing");
        manager.endConnection();
        verify(client).endConnection();
        Purchase paid = order(PlayBillingManager.FULL_UNLOCK_ID, Purchase.PurchaseState.PURCHASED);
        manager.onPurchasesUpdated(result(OK), Collections.singletonList(paid));
        verifyNoInteractions(editor);
    }

    @Test public void storageFailureDoesNotAcknowledge() {
        start(false);
        when(editor.commit()).thenReturn(false);
        Purchase paid = order(PlayBillingManager.FULL_UNLOCK_ID, Purchase.PurchaseState.PURCHASED);
        manager.onPurchasesUpdated(result(OK), Collections.singletonList(paid));
        expect(false, false, "error");
        verify(client, never()).acknowledgePurchase(any(), any());
    }
}
