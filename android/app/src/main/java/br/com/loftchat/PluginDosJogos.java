package br.com.loftchat;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * JOGANDO NO CELULAR (29/11/2026) — `src/lib/jogando-celular.ts`.
 *
 * Com o "Acesso ao uso" liberado pela pessoa (uma vez, nas Configurações do
 * Android), lê o HISTÓRICO de qual app ficou na frente e por quanto tempo
 * (UsageStatsManager: o Android guarda uns dias). Devolve só as sessões de
 * JOGOS (os apps que o próprio Android marca como jogo, ou os do catálogo do
 * Loft pelo nome) — nunca a lista dos outros apps. O chat manda essas sessões
 * ao carteiro, que conta o tempo de jogo nas missões (e "com um amigo" quando
 * os horários de vocês dois se cruzam no mesmo jogo).
 */
@CapacitorPlugin(name = "Jogos")
public class PluginDosJogos extends Plugin {

    /** Junta pausas curtas (ir no WhatsApp e voltar) na mesma sessão. */
    private static final long JUNTA_MS = 90_000;
    /** Sessões menores que isto não contam. */
    private static final long MINIMO_MS = 60_000;

    private boolean temPermissao() {
        Context c = getContext();
        AppOpsManager ops = (AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
        int modo = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName())
            : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
        return modo == AppOpsManager.MODE_ALLOWED;
    }

    @PluginMethod
    public void permissao(PluginCall call) {
        JSObject r = new JSObject();
        r.put("liberado", temPermissao());
        call.resolve(r);
    }

    /** Abre a tela do Android onde a pessoa libera o "Acesso ao uso" para o Loftchat. */
    @PluginMethod
    public void pedirPermissao(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) i.setData(Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (RuntimeException semATelaDoApp) {
            // Alguns Android não aceitam abrir direto no app: abre a lista.
            getContext().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }

    /**
     * As sessões de jogo desde `desde` (ms): [{ pacote, nome, inicio, fim, aberta }].
     * `nomes`: os nomes do catálogo do Loft (para os jogos que o Android não marca como jogo).
     */
    @PluginMethod
    public void sessoes(PluginCall call) {
        if (!temPermissao()) {
            call.reject("SEM_PERMISSAO");
            return;
        }
        long agora = System.currentTimeMillis();
        long desde = Math.max(agora - 3L * 86_400_000L, call.getLong("desde", agora - 86_400_000L));
        List<String> doCatalogo = new ArrayList<>();
        try {
            JSArray nomes = call.getArray("nomes", new JSArray());
            for (int i = 0; i < nomes.length(); i++) doCatalogo.add(normalizar(nomes.getString(i)));
        } catch (Exception ignorar) {
            // sem a lista: só os que o Android marca como jogo
        }

        UsageStatsManager uso = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
        UsageEvents eventos = uso.queryEvents(desde, agora);
        UsageEvents.Event e = new UsageEvents.Event();
        PackageManager pm = getContext().getPackageManager();
        Map<String, Boolean> ehJogo = new HashMap<>();
        Map<String, String> nomeDe = new HashMap<>();
        Map<String, Long> abriuEm = new HashMap<>();
        List<long[]> intervalos = new ArrayList<>();
        List<String> pacotes = new ArrayList<>();

        while (eventos.hasNextEvent()) {
            eventos.getNextEvent(e);
            String pacote = e.getPackageName();
            int tipo = e.getEventType();
            boolean frente = tipo == UsageEvents.Event.ACTIVITY_RESUMED;
            boolean saiu = tipo == UsageEvents.Event.ACTIVITY_PAUSED || tipo == UsageEvents.Event.ACTIVITY_STOPPED;
            if (!frente && !saiu) continue;
            if (!ehJogo.containsKey(pacote)) {
                boolean jogo = false;
                String nome = pacote;
                try {
                    ApplicationInfo info = pm.getApplicationInfo(pacote, 0);
                    nome = String.valueOf(pm.getApplicationLabel(info));
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) jogo = info.category == ApplicationInfo.CATEGORY_GAME;
                    //noinspection deprecation
                    jogo = jogo || (info.flags & ApplicationInfo.FLAG_IS_GAME) != 0;
                } catch (PackageManager.NameNotFoundException ignorar) {
                    // desinstalado
                }
                if (!jogo) jogo = doCatalogo.contains(normalizar(nome));
                ehJogo.put(pacote, jogo);
                nomeDe.put(pacote, nome);
            }
            if (!Boolean.TRUE.equals(ehJogo.get(pacote))) continue;
            if (frente) {
                if (!abriuEm.containsKey(pacote)) abriuEm.put(pacote, e.getTimeStamp());
            } else {
                Long inicio = abriuEm.remove(pacote);
                if (inicio != null) juntar(intervalos, pacotes, pacote, inicio, e.getTimeStamp());
            }
        }
        // O que ainda está aberto agora.
        for (Map.Entry<String, Long> aberto : abriuEm.entrySet()) juntar(intervalos, pacotes, aberto.getKey(), aberto.getValue(), -agora);

        JSArray lista = new JSArray();
        for (int i = 0; i < intervalos.size(); i++) {
            long[] t = intervalos.get(i);
            long fim = Math.abs(t[1]);
            if (fim - t[0] < MINIMO_MS) continue;
            JSObject s = new JSObject();
            s.put("pacote", pacotes.get(i));
            s.put("nome", nomeDe.get(pacotes.get(i)));
            s.put("inicio", t[0]);
            s.put("fim", fim);
            s.put("aberta", t[1] < 0);
            lista.put(s);
        }
        JSObject r = new JSObject();
        r.put("sessoes", lista);
        call.resolve(r);
    }

    /** Junta com a sessão anterior do mesmo jogo se a pausa foi curta. fim < 0 = ainda aberta. */
    private static void juntar(List<long[]> intervalos, List<String> pacotes, String pacote, long inicio, long fim) {
        for (int i = intervalos.size() - 1; i >= 0; i--) {
            if (!pacotes.get(i).equals(pacote)) continue;
            long[] t = intervalos.get(i);
            if (t[1] >= 0 && inicio - t[1] <= JUNTA_MS) {
                t[1] = fim;
                return;
            }
            break;
        }
        intervalos.add(new long[] { inicio, fim });
        pacotes.add(pacote);
    }

    private static String normalizar(String s) {
        String sem = java.text.Normalizer.normalize(s == null ? "" : s, java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return sem.toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }
}
