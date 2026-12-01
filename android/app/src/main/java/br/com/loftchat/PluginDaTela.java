package br.com.loftchat;

import android.app.Activity;
import android.content.Context;
import android.os.Build;
import android.content.pm.ActivityInfo;
import android.view.WindowManager;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * A barra de cima do sistema SUMIU de verdade? (16/11/2026)
 *
 * O app pede para escondê-la (MainActivity), mas nem todo celular obedece.
 * Quando a MainActivity vê que ela sumiu, avisa aqui uma vez só e para sempre
 * (o puxão do dedo que a mostra por uns segundos não desfaz: senão a tela
 * pularia a cada puxão). O chat pergunta (`estado`) e escuta (`escondida`):
 * escondeu = botões colados no topo; não escondeu = botões abaixo da barra.
 */
@CapacitorPlugin(name = "Tela")
public class PluginDaTela extends Plugin {
    private static PluginDaTela atual;
    private static boolean escondeu = false;

    @Override
    public void load() {
        atual = this;
    }

    static void marcarEscondida() {
        if (escondeu) return;
        escondeu = true;
        if (atual != null) atual.notifyListeners("escondida", new JSObject());
    }

    /*
     * 0.20: ESCONDER OU NÃO a barra de cima (Aparência → "Esconder a barra de
     * cima do celular"). Vale neste aparelho; guardado aqui para valer já ao
     * abrir o app, antes da página carregar (a tela não pula). Padrão: esconder.
     */
    private static final String PREFS = "loft-tela";
    private static final String CHAVE = "esconderBarraDeCima";

    static boolean querEsconder(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(CHAVE, true);
    }

    @PluginMethod
    public void barraDeCima(PluginCall call) {
        boolean esconder = Boolean.TRUE.equals(call.getBoolean("esconder", true));
        Activity atividade = getActivity();
        atividade.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(CHAVE, esconder).apply();
        atividade.runOnUiThread(() -> {
            WindowInsetsControllerCompat barras =
                WindowCompat.getInsetsController(atividade.getWindow(), atividade.getWindow().getDecorView());
            barras.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (esconder) {
                barras.hide(WindowInsetsCompat.Type.statusBars());
                if (atividade instanceof MainActivity) ((MainActivity) atividade).conferirSeEscondeu();
            } else {
                barras.show(WindowInsetsCompat.Type.statusBars());
                barras.setAppearanceLightStatusBars(false);
                // À mostra: os botões descem a altura da barra (a página tira a marca).
                escondeu = false;
                notifyListeners("mostrada", new JSObject());
            }
            call.resolve();
        });
    }

    /**
     * TELA CHEIA da transmissão (16/11/2026). Dentro do app a tela cheia da
     * página não funciona (o Capacitor recusa e a página ficava vazia, com os
     * botões mortos); quem faz é o Android: some com as duas barras do
     * sistema e deita a tela. Sair devolve a barra de gestos e o giro livre.
     */
    @PluginMethod
    public void telaCheia(PluginCall call) {
        boolean ligar = Boolean.TRUE.equals(call.getBoolean("ligar", false));
        Activity atividade = getActivity();
        atividade.runOnUiThread(() -> {
            WindowInsetsControllerCompat barras =
                WindowCompat.getInsetsController(atividade.getWindow(), atividade.getWindow().getDecorView());
            barras.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            if (ligar) {
                barras.hide(WindowInsetsCompat.Type.systemBars());
                atividade.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            } else {
                barras.show(WindowInsetsCompat.Type.navigationBars());
                // 0.20: quem escolheu a barra de cima à mostra ganha ela de volta.
                if (!querEsconder(atividade)) barras.show(WindowInsetsCompat.Type.statusBars());
                atividade.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            }
            call.resolve();
        });
    }

    /**
     * VISUALIZAÇÃO ÚNICA (0.10.0): enquanto a foto/vídeo está aberta, o
     * Android não deixa tirar print nem gravar a tela (sai preto) e esconde
     * o app na lista de recentes. Fechar devolve o normal.
     */
    @PluginMethod
    public void proteger(PluginCall call) {
        boolean ligar = Boolean.TRUE.equals(call.getBoolean("ligar", false));
        Activity atividade = getActivity();
        atividade.runOnUiThread(() -> {
            if (ligar) atividade.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else atividade.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    @PluginMethod
    public void estado(PluginCall call) {
        JSObject resposta = new JSObject();
        resposta.put("escondida", escondeu);
        // 0.20: o que a pessoa escolheu (APK velho não manda: a opção nem aparece).
        resposta.put("querEsconder", querEsconder(getContext()));
        call.resolve(resposta);
    }

    /**
     * 0.14.0: MARCA E MODELO do celular (o navegador interno esconde o modelo
     * do userAgent). Vai no Reportar bug e no "Mandar informações da tela".
     */
    @PluginMethod
    public void aparelho(PluginCall call) {
        JSObject r = new JSObject();
        String marca = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.trim();
        if (!marca.isEmpty()) marca = marca.substring(0, 1).toUpperCase() + marca.substring(1);
        r.put("marca", marca);
        r.put("modelo", Build.MODEL == null ? "" : Build.MODEL.trim());
        r.put("android", Build.VERSION.RELEASE == null ? "" : Build.VERSION.RELEASE);
        r.put("sdk", Build.VERSION.SDK_INT);
        call.resolve(r);
    }
}
