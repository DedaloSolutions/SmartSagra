package solutions.dedalo.smartsagra;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // I plugin dell'app vanno aggiunti prima di avviare il browser interno
        registerPlugin(LocalNetworkPlugin.class);

        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
