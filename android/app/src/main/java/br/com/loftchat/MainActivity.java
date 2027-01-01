package br.com.loftchat;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewFeature;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    /** O app está na tela? (as notificações de mensagem perguntam: ServicoDosAvisos) */
    static volatile boolean naFrente = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // O "Em chamada" (etapa 10b), antes do super: o Capacitor carrega os
        // plugins ao montar a ponte.
        registerPlugin(PluginDaChamada.class);
        registerPlugin(PluginDaTela.class);
        registerPlugin(PluginDaTransmissao.class);
        registerPlugin(PluginDoAtualizador.class);
        registerPlugin(PluginDosAvisos.class);
        registerPlugin(PluginDoCompartilhar.class);
        registerPlugin(PluginDosJogos.class);
        registerPlugin(PluginDoEspaco.class);
        super.onCreate(savedInstanceState);
        // 0.16.5: abriu pelo "Compartilhar" de outro app.
        PluginDoCompartilhar.receber(this, getIntent());

        // Foto e vídeo da galeria (25/11/2026): o seletor de fotos do sistema,
        // com cópia estável para o WebView conseguir ler (ver SeletorDeMidia).
        getBridge().getWebView().setWebChromeClient(new SeletorDeMidia(getBridge()));

        // A página continua com prioridade alta com o app atrás: a voz e a
        // tela transmitida (etapa 10c) não podem engasgar quando a pessoa
        // abre outro app para mostrar.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getBridge().getWebView().setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        }

        // ESCURO FORÇADO (revisão dos celulares, 23/11/2026): Xiaomi e outros
        // pintam de escuro o app que "não tem tema escuro", invertendo cores.
        // O Loftchat tem os próprios temas (claro e escuro) — nada de pintar
        // por cima. São as duas chaves oficiais: a da janela (Android 10+) e a
        // do WebView (Android 13+, pela androidx.webkit).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().getDecorView().setForceDarkAllowed(false);
            getBridge().getWebView().setForceDarkAllowed(false);
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(getBridge().getWebView().getSettings(), false);
        }

        // O Loftchat vai até a borda de cima, por trás do furinho da câmera
        // (o chat só desce os BOTÕES a altura dele, pelo env(safe-area-inset-top)).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams janela = getWindow().getAttributes();
            janela.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(janela);
        }
        esconderBarraDeCima();
    }

    /*
     * A BARRA DE CIMA DO SISTEMA (hora, bateria, notificações) fica escondida
     * — pedido do Leo, 16/11: o app ocupa a tela toda, sem faixa em cima.
     * Puxando o dedo de cima para baixo ela aparece por uns segundos e some
     * de novo. A barra de gestos de baixo continua (não é tela cheia).
     * O Android às vezes devolve a barra (teclado, voltar ao app): reaplica.
     */
    /** 0.16.5: compartilhou com o app já aberto. */
    @Override
    protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        PluginDoCompartilhar.receber(this, intent);
    }

    private void esconderBarraDeCima() {
        WindowInsetsControllerCompat barras =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        barras.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        // 0.20: a pessoa pode preferir a barra SEMPRE à mostra (Aparência →
        // "Esconder a barra de cima do celular", guardado neste aparelho).
        if (!PluginDaTela.querEsconder(this)) {
            barras.show(WindowInsetsCompat.Type.statusBars());
            barras.setAppearanceLightStatusBars(false);
            barras.setAppearanceLightNavigationBars(false);
            return;
        }
        barras.hide(WindowInsetsCompat.Type.statusBars());
        // Quando ela aparece pelo puxão, e na barra de gestos: ícones CLAROS
        // (o Loftchat é escuro).
        barras.setAppearanceLightStatusBars(false);
        barras.setAppearanceLightNavigationBars(false);
        conferirSeEscondeu();
    }

    /** Pediu para esconder: confere, logo depois, se o celular obedeceu (ver PluginDaTela). */
    void conferirSeEscondeu() {
        getWindow().getDecorView().postDelayed(() -> {
            WindowInsetsCompat agora = ViewCompat.getRootWindowInsets(getWindow().getDecorView());
            if (agora != null && !agora.isVisible(WindowInsetsCompat.Type.statusBars())) {
                PluginDaTela.marcarEscondida();
            }
        }, 400);
    }

    @Override
    public void onResume() {
        super.onResume();
        naFrente = true;
        esconderBarraDeCima();
    }

    @Override
    public void onPause() {
        naFrente = false;
        super.onPause();
    }

    @Override
    public void onWindowFocusChanged(boolean temFoco) {
        super.onWindowFocusChanged(temFoco);
        if (temFoco) esconderBarraDeCima();
    }
}
