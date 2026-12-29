package solutions.dedalo.smartsagra;

import android.os.Build;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

/**
 * Chiede il permesso di collegarsi alla rete locale, dove si trova il server della sagra. Esiste solo da Android 17
 */
@CapacitorPlugin(
    name = "LocalNetwork",
    permissions = { @Permission(alias = "localNetwork", strings = { "android.permission.ACCESS_LOCAL_NETWORK" }) }
)
public class LocalNetworkPlugin extends Plugin {

    @Override
    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (Build.VERSION.SDK_INT < 37) {
            call.resolve();
            return;
        }

        super.requestPermissions(call);
    }
}
