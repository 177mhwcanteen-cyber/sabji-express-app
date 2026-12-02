package in.sabjiexpress.billing;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BtPrinterPlugin.class);
        super.onCreate(savedInstanceState);
        sirenGo(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        sirenGo(intent);
    }

    /* 🚨 सायरन की सूचना से "💵 अभी गिनें" — आवाज़ बंद, JS अगली sirenSync में गिनती की खिड़की खोलता है */
    private void sirenGo(Intent i) {
        if (i == null || !i.hasExtra(GallaSiren.EXTRA_GO)) return;
        int h = i.getIntExtra(GallaSiren.EXTRA_GO, -1);
        i.removeExtra(GallaSiren.EXTRA_GO);
        if (h >= 0) GallaSiren.go(this, h);
    }
}
