package br.com.loftchat;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.Rect;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.Person;
import androidx.core.graphics.drawable.IconCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * NOTIFICAÇÕES DE MENSAGEM (0.4.0): o Google acorda este serviço quando o
 * carteiro manda um aviso, mesmo com o app fechado. Ele monta a notificação:
 * foto e nome de quem mandou, onde ("no seu privado" ou "Grupo · #canal"),
 * horário e a mensagem. Tocar abre a conversa.
 */
public class ServicoDosAvisos extends FirebaseMessagingService {
    static final String CANAL = "mensagens";
    /**
     * 1.0 (Aviso no ícone = "Nada"): o mesmo canal, sem bolinha no ícone. O
     * Android não deixa mudar um canal depois de criado, por isso é outro.
     * Número ou só a bolinha: quem decide como desenha é o lançador do celular.
     */
    static final String CANAL_SEM_BOLINHA = "mensagens-sem-bolinha";
    static final String PREFS = "loftchat";
    /** 0.9.5: ligação no PV tocando — canal próprio, com o toque de chamada. */
    static final String CANAL_CHAMADAS = "chamadas";
    /** Quanto tempo a notificação de chamada fica (a ligação toca 30 s). */
    private static final long TOQUE_MS = 30_000;
    static final String EXTRA_ABRIR = "loftchat_abrir";

    @Override
    public void onNewToken(String token) {
        PluginDosAvisos.tokenNovo(token);
    }

    @Override
    public void onMessageReceived(RemoteMessage mensagem) {
        Map<String, String> d = mensagem.getData();
        String conversa = d.get("conversa");
        if (conversa == null) return;
        // 29/11: a ligação parou de tocar (atenderam no PC, recusaram, desistiram):
        // apaga a notificação que está tocando aqui.
        if ("chamada-parou".equals(d.get("tipo"))) {
            NotificationManagerCompat.from(this).cancel(("chamada" + conversa).hashCode());
            return;
        }
        // 0.20: a conversa foi lida em outro aparelho (ou aqui): a notificação some.
        if ("lida".equals(d.get("tipo"))) {
            NotificationManagerCompat.from(this).cancel(conversa.hashCode());
            return;
        }
        if ("chamada".equals(d.get("tipo"))) {
            // Com o app na frente, o cartão de atender já está na tela.
            if (!MainActivity.naFrente) mostrarChamada(d, conversa);
            return;
        }
        // Já estou olhando essa conversa: nada de aviso.
        if (MainActivity.naFrente && conversa.equals(PluginDosAvisos.conversaAberta)) return;
        mostrar(d, conversa);
    }

    private void mostrar(Map<String, String> d, String conversa) {
        criarCanal(this);
        String de = valor(d, "de", "Loftchat");
        String texto = valor(d, "texto", "");

        Intent abrir = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(EXTRA_ABRIR, valor(d, "abrir", ""));
        PendingIntent aoTocar = PendingIntent.getActivity(
            this, conversa.hashCode(), abrir, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        // 29/11: as mensagens da mesma conversa se JUNTAM numa notificação
        // (estilo conversa do Android): quem manda 5 mensagens aparece com as 5,
        // não só a última. Lê as que já estão na notificação aberta e soma esta.
        int id = conversa.hashCode();
        boolean grupo = !conversa.startsWith("pv:");
        NotificationCompat.MessagingStyle estilo = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                NotificationManager gerente = getSystemService(NotificationManager.class);
                for (StatusBarNotification aberta : gerente.getActiveNotifications()) {
                    if (aberta.getId() == id) {
                        estilo = NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(aberta.getNotification());
                        break;
                    }
                }
            } catch (RuntimeException ignorar) {
                estilo = null;
            }
        }
        if (estilo == null) estilo = new NotificationCompat.MessagingStyle(new Person.Builder().setName("Você").build());
        Bitmap foto = baixarFoto(d.get("foto"));
        Person.Builder quem = new Person.Builder().setName(de);
        if (foto != null) quem.setIcon(IconCompat.createWithBitmap(foto));
        estilo.addMessage(texto, quando(d.get("quando")), quem.build());
        List<NotificationCompat.MessagingStyle.Message> mensagens = estilo.getMessages();
        while (mensagens.size() > 8) mensagens.remove(0);
        estilo.setGroupConversation(grupo);
        if (grupo) estilo.setConversationTitle(valor(d, "onde", "Loftchat"));

        String jeitoDoIcone = getSharedPreferences(PREFS, MODE_PRIVATE).getString("avisoIcone", "numero");
        NotificationCompat.Builder aviso = new NotificationCompat.Builder(this, "nada".equals(jeitoDoIcone) ? CANAL_SEM_BOLINHA : CANAL)
            .setSmallIcon(R.drawable.loftchat_notificacao)
            .setContentTitle(grupo ? valor(d, "onde", de) : de)
            .setContentText(texto)
            .setSubText(valor(d, "onde", ""))
            .setStyle(estilo)
            .setNumber("numero".equals(jeitoDoIcone) ? mensagens.size() : 0)
            .setWhen(quando(d.get("quando")))
            .setShowWhen(true)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setContentIntent(aoTocar);
        if (foto != null) aviso.setLargeIcon(foto);
        // 1.0: evento do servidor: o nome dele em cima e "Começa em 15 minutos · Os de sempre".
        if ("evento".equals(d.get("tipo"))) {
            String linha = texto + " · " + valor(d, "onde", "Loftchat");
            aviso.setContentTitle(de).setContentText(linha).setSubText(null).setNumber(0)
                .setCategory(NotificationCompat.CATEGORY_EVENT)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(linha));
        }

        try {
            NotificationManagerCompat.from(this).notify(id, aviso.build());
        } catch (SecurityException semPermissao) {
            // A pessoa não deixou o Loftchat notificar.
        }
    }

    /**
     * "Fulano está te ligando": prioridade alta, categoria de chamada, o toque
     * de chamada do celular, e some sozinha em 30 s (aí vira "chamada perdida"
     * no chat). Tocar abre o Loftchat no privado, onde dá para atender.
     */
    private void mostrarChamada(Map<String, String> d, String conversa) {
        criarCanalDeChamadas(this);
        Intent abrir = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(EXTRA_ABRIR, valor(d, "abrir", ""));
        PendingIntent aoTocar = PendingIntent.getActivity(
            this, ("chamada" + conversa).hashCode(), abrir, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        NotificationCompat.Builder aviso = new NotificationCompat.Builder(this, CANAL_CHAMADAS)
            .setSmallIcon(R.drawable.loftchat_notificacao)
            .setContentTitle(valor(d, "de", "Loftchat"))
            .setContentText(valor(d, "texto", "está te ligando…"))
            .setSubText("Ligação no privado")
            .setWhen(quando(d.get("quando")))
            .setShowWhen(true)
            .setAutoCancel(true)
            .setTimeoutAfter(TOQUE_MS)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
            .setContentIntent(aoTocar);
        Bitmap foto = baixarFoto(d.get("foto"));
        if (foto != null) aviso.setLargeIcon(foto);
        try {
            NotificationManagerCompat.from(this).notify(("chamada" + conversa).hashCode(), aviso.build());
        } catch (SecurityException semPermissao) {
            // A pessoa não deixou o Loftchat notificar.
        }
    }

    static void criarCanalDeChamadas(android.content.Context contexto) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager gerente = contexto.getSystemService(NotificationManager.class);
        if (gerente.getNotificationChannel(CANAL_CHAMADAS) != null) return;
        NotificationChannel canal = new NotificationChannel(CANAL_CHAMADAS, "Chamadas", NotificationManager.IMPORTANCE_HIGH);
        canal.setDescription("Quando um amigo te liga no privado.");
        Uri toque = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        canal.setSound(toque, new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build());
        canal.enableVibration(true);
        gerente.createNotificationChannel(canal);
    }

    static void criarCanal(android.content.Context contexto) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager gerente = contexto.getSystemService(NotificationManager.class);
        if (gerente.getNotificationChannel(CANAL) == null) {
            NotificationChannel canal = new NotificationChannel(CANAL, "Mensagens", NotificationManager.IMPORTANCE_HIGH);
            canal.setDescription("Mensagens novas nos servidores e no privado.");
            gerente.createNotificationChannel(canal);
        }
        String jeito = contexto.getSharedPreferences(PREFS, android.content.Context.MODE_PRIVATE).getString("avisoIcone", "numero");
        if ("nada".equals(jeito) && gerente.getNotificationChannel(CANAL_SEM_BOLINHA) == null) {
            NotificationChannel semBolinha = new NotificationChannel(CANAL_SEM_BOLINHA, "Mensagens (sem bolinha no ícone)", NotificationManager.IMPORTANCE_HIGH);
            semBolinha.setDescription("Mensagens novas, sem o aviso no ícone do Loft.");
            semBolinha.setShowBadge(false);
            gerente.createNotificationChannel(semBolinha);
        }
    }

    private static String valor(Map<String, String> d, String chave, String padrao) {
        String v = d.get(chave);
        return v == null ? padrao : v;
    }

    private static long quando(String iso) {
        if (iso == null) return System.currentTimeMillis();
        try {
            SimpleDateFormat formato = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSX", Locale.US);
            Date data = formato.parse(iso);
            return data == null ? System.currentTimeMillis() : data.getTime();
        } catch (Exception erro) {
            return System.currentTimeMillis();
        }
    }

    /** A foto de quem mandou, em círculo. Sem foto (ou sem internet), segue sem. */
    private static Bitmap baixarFoto(String endereco) {
        if (endereco == null || !endereco.startsWith("https://")) return null;
        HttpURLConnection conexao = null;
        try {
            conexao = (HttpURLConnection) new URL(endereco).openConnection();
            conexao.setConnectTimeout(4000);
            conexao.setReadTimeout(4000);
            try (InputStream entrada = conexao.getInputStream()) {
                Bitmap original = BitmapFactory.decodeStream(entrada);
                return original == null ? null : redonda(original);
            }
        } catch (Exception erro) {
            return null;
        } finally {
            if (conexao != null) conexao.disconnect();
        }
    }

    private static Bitmap redonda(Bitmap original) {
        int lado = Math.min(original.getWidth(), original.getHeight());
        Bitmap saida = Bitmap.createBitmap(lado, lado, Bitmap.Config.ARGB_8888);
        Canvas tela = new Canvas(saida);
        Paint pincel = new Paint(Paint.ANTI_ALIAS_FLAG);
        tela.drawCircle(lado / 2f, lado / 2f, lado / 2f, pincel);
        pincel.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
        int x = (original.getWidth() - lado) / 2;
        int y = (original.getHeight() - lado) / 2;
        tela.drawBitmap(original, new Rect(x, y, x + lado, y + lado), new Rect(0, 0, lado, lado), pincel);
        return saida;
    }
}
