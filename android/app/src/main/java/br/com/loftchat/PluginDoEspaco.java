package br.com.loftchat;

import java.io.File;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Configurações → Desempenho → Espaço (1.0):
 *  - `tamanho`: quanto a pasta de cache do app ocupa (fotos e vídeos baixados ficam ali);
 *  - `limpar`: apaga o cache do WebView e a pasta de cache. As conversas não moram ali.
 */
@CapacitorPlugin(name = "Espaco")
public class PluginDoEspaco extends Plugin {
    private static long medir(File arquivo) {
        if (arquivo == null || !arquivo.exists()) return 0;
        if (arquivo.isFile()) return arquivo.length();
        long total = 0;
        File[] dentro = arquivo.listFiles();
        if (dentro != null) for (File f : dentro) total += medir(f);
        return total;
    }

    private static void apagarDentro(File pasta) {
        File[] dentro = pasta == null ? null : pasta.listFiles();
        if (dentro == null) return;
        for (File f : dentro) {
            if (f.isDirectory()) apagarDentro(f);
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        }
    }

    @PluginMethod
    public void tamanho(PluginCall call) {
        new Thread(() -> {
            JSObject r = new JSObject();
            r.put("bytes", medir(getContext().getCacheDir()));
            call.resolve(r);
        }).start();
    }

    @PluginMethod
    public void limpar(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            getBridge().getWebView().clearCache(true);
            new Thread(() -> {
                apagarDentro(getContext().getCacheDir());
                call.resolve();
            }).start();
        });
    }
}
