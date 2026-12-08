package br.com.loftchat;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;

import androidx.core.app.Person;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 0.16.5 MANDAR PARA O LOFT (aprovado 28/11/2026): o Loftchat aparece no
 * "Compartilhar" do Android (galeria, TikTok, YouTube, navegador…).
 *
 * O que chega (texto/link e/ou arquivos) é copiado para a pasta do app — o
 * WebView não lê o content:// de outro app — e fica guardado até a página
 * pedir (`pegar`) ou ser avisada (`chegou`). A página abre a tela "Mandar
 * para…".
 *
 * ATALHOS DIRETOS (`atalhos`): as conversas mais usadas aparecem na fileira
 * de cima do próprio Compartilhar (sharing shortcuts, res/xml/shortcuts.xml).
 */
@CapacitorPlugin(name = "Compartilhar")
public class PluginDoCompartilhar extends Plugin {
    private static final int MAX_ARQUIVOS = 10;
    private static final String CATEGORIA = "br.com.loftchat.category.CONVERSA";
    private static PluginDoCompartilhar atual;
    private static JSObject pendente;

    @Override
    public void load() {
        atual = this;
    }

    /** Chamado pela MainActivity com o Intent que abriu o app (ou chegou depois). */
    static void receber(Context ctx, Intent intent) {
        if (intent == null) return;
        String acao = intent.getAction();
        if (!Intent.ACTION_SEND.equals(acao) && !Intent.ACTION_SEND_MULTIPLE.equals(acao)) return;
        JSObject dados = new JSObject();
        String texto = intent.getStringExtra(Intent.EXTRA_TEXT);
        String assunto = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        if (texto == null && assunto != null) texto = assunto;
        dados.put("texto", texto == null ? "" : texto);
        // O atalho direto escolhido (a conversa), se veio por ele.
        String atalho = intent.getStringExtra(ShortcutManagerCompat.EXTRA_SHORTCUT_ID);
        dados.put("destino", atalho == null ? "" : atalho);

        List<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(acao)) {
            Uri u = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uris.add(u);
        } else {
            ArrayList<Uri> lista = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (lista != null) uris.addAll(lista);
        }
        JSArray arquivos = new JSArray();
        File pasta = new File(ctx.getCacheDir(), "compartilhado");
        if (!pasta.exists()) pasta.mkdirs();
        ContentResolver cr = ctx.getContentResolver();
        int n = 0;
        for (Uri u : uris) {
            if (n >= MAX_ARQUIVOS) break;
            try {
                String nome = nomeDe(cr, u);
                String tipo = cr.getType(u);
                File destino = new File(pasta, System.currentTimeMillis() + "-" + n + "-" + nome.replaceAll("[^A-Za-z0-9._-]", "_"));
                try (InputStream in = cr.openInputStream(u); OutputStream out = new FileOutputStream(destino)) {
                    if (in == null) continue;
                    byte[] buf = new byte[64 * 1024];
                    int lido;
                    while ((lido = in.read(buf)) > 0) out.write(buf, 0, lido);
                }
                JSObject a = new JSObject();
                a.put("caminho", destino.getAbsolutePath());
                a.put("nome", nome);
                a.put("tipo", tipo == null ? "application/octet-stream" : tipo);
                a.put("tamanho", destino.length());
                arquivos.put(a);
                n++;
            } catch (Exception e) {
                // Um arquivo que não abre não derruba os outros.
            }
        }
        dados.put("arquivos", arquivos);
        pendente = dados;
        if (atual != null) atual.notifyListeners("chegou", dados, true);
    }

    private static String nomeDe(ContentResolver cr, Uri u) {
        try (Cursor c = cr.query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                String nome = c.getString(0);
                if (nome != null && !nome.isEmpty()) return nome;
            }
        } catch (Exception e) {
            // sem nome: usa o fim do endereço
        }
        String fim = u.getLastPathSegment();
        return fim == null ? "arquivo" : fim;
    }

    /** O que chegou e ainda não foi mandado (some depois de pegar). */
    @PluginMethod
    public void pegar(PluginCall call) {
        JSObject r = new JSObject();
        r.put("dados", pendente);
        pendente = null;
        call.resolve(r);
    }

    /**
     * As conversas mais usadas viram atalhos no Compartilhar do Android
     * (até 4). `conversas`: [{ id: "pv:<uid>" | "canal:<grupo>:<canal>", nome }].
     */
    @PluginMethod
    public void atalhos(PluginCall call) {
        try {
            JSONArray lista = call.getArray("conversas", new JSArray());
            Context ctx = getContext();
            Set<String> categorias = new HashSet<>(Collections.singletonList(CATEGORIA));
            List<ShortcutInfoCompat> atalhos = new ArrayList<>();
            for (int i = 0; i < Math.min(4, lista.length()); i++) {
                JSONObject c = lista.getJSONObject(i);
                String id = c.getString("id");
                String nome = c.optString("nome", "Conversa");
                Intent abrir = new Intent(ctx, MainActivity.class).setAction(Intent.ACTION_VIEW);
                atalhos.add(
                    new ShortcutInfoCompat.Builder(ctx, id)
                        .setShortLabel(nome)
                        .setLongLived(true)
                        .setPerson(new Person.Builder().setName(nome).build())
                        .setIcon(IconCompat.createWithResource(ctx, R.mipmap.loftchat_icone))
                        .setCategories(categorias)
                        .setIntent(abrir)
                        .setRank(i)
                        .build()
                );
            }
            ShortcutManagerCompat.removeAllDynamicShortcuts(ctx);
            for (ShortcutInfoCompat a : atalhos) ShortcutManagerCompat.pushDynamicShortcut(ctx, a);
            call.resolve();
        } catch (Exception e) {
            call.reject("Não deu para criar os atalhos: " + e.getMessage());
        }
    }
}
