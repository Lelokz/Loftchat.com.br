import { horaCurta } from './format';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { deleteField, doc, onSnapshot } from 'firebase/firestore';
import { setDoc, updateDoc } from './escrita';

import { loftDesktop } from './desktop';
import { auth, db, USING_EMULATOR } from './firebase';
import { conferirCarteiro, FRASE_DO_TESTE } from './modo-teste';

/**
 * NOTIFICAÇÕES DE MENSAGEM (0.4.0).
 *
 * Quem manda uma mensagem chama o CARTEIRO (carteiro/, na Cloudflare), que
 * avisa os outros: no celular pelo Google (FCM), no PC pelo `avisos/{uid}`.
 * Cada aparelho se anota em `aparelhos/{uid}` para receber.
 */

/** No teste, o carteiro roda aqui (tests/carteiro.spec.ts); fora dele, o de verdade. */
export const CARTEIRO = USING_EMULATOR
  ? 'http://127.0.0.1:8799'
  : 'https://loftchat-carteiro.bevonesileonardo.workers.dev';

/**
 * 0.19.5 TODA CHAMADA AO CARTEIRO PASSA POR AQUI: no modo de teste só as
 * consultas saem; o resto volta recusado com a frase do teste (403), e quem
 * chamou mostra a frase como mostraria qualquer outro "não deu".
 */
export function pedirAoCarteiro(url: string, init?: RequestInit): Promise<Response> {
  try {
    conferirCarteiro(url, init?.body);
  } catch {
    return Promise.resolve(new Response(JSON.stringify({ erro: FRASE_DO_TESTE }), { status: 403, headers: { 'content-type': 'application/json' } }));
  }
  return fetch(url, init);
}

const CHAVE_APARELHO = 'loft:aparelho';
const CHAVE_LIGADO = 'loft:avisos';
const EVENTO_MUDOU = 'loft:avisos-mudou';
/** Aviso mais velho que isso (o PC estava fechado) não aparece. */
const IDADE_MAX_MS = 2 * 60_000;

function guardado(chave: string): string | null {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function guardar(chave: string, valor: string): void {
  try {
    localStorage.setItem(chave, valor);
  } catch {
    // Sem armazenamento: segue sem lembrar.
  }
}

/** Um nome fixo para este aparelho dentro de `aparelhos/{uid}`. */
function idDoAparelho(): string {
  const salvo = guardado(CHAVE_APARELHO);
  if (salvo !== null && /^a[A-Za-z0-9]{8,30}$/.test(salvo)) return salvo;
  const letras = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const sorteio = crypto.getRandomValues(new Uint8Array(16));
  const novo = `a${Array.from(sorteio, (n) => letras[n % letras.length]).join('')}`;
  guardar(CHAVE_APARELHO, novo);
  return novo;
}

/** Este aparelho recebe avisos? Só o app e o programa; o site não. */
export function recebeAvisos(): boolean {
  return Capacitor.isNativePlatform() || loftDesktop()?.avisar !== undefined;
}

/** Configurações → Notificações. Ligado até a pessoa desligar. */
export function avisosLigados(): boolean {
  return guardado(CHAVE_LIGADO) !== 'nao';
}

export function mudarAvisos(ligado: boolean): void {
  guardar(CHAVE_LIGADO, ligado ? 'sim' : 'nao');
  window.dispatchEvent(new Event(EVENTO_MUDOU));
}

/* ------------------------------ o carteiro ------------------------------ */

/** Depois de mandar: pede ao carteiro para avisar os outros. Nunca atrapalha o envio. */
export function avisarCarteiro(tipo: 'grupo' | 'pv' | 'chamada' | 'chamada-parou' | 'lida', id: string): void {
  const usuario = auth.currentUser;
  if (usuario === null) return;
  void usuario
    .getIdToken()
    .then((token) =>
      pedirAoCarteiro(`${CARTEIRO}/avisar`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ tipo, id }),
        keepalive: true,
      }),
    )
    .catch(() => {
      // Sem aviso desta vez: a mensagem já foi.
    });
}

/* ------------------------------ o Android ------------------------------ */

interface PluginAvisos {
  ligar(): Promise<{ token: string; permitido: boolean }>;
  conversa(opcoes: { id: string }): Promise<void>;
  limpar(): Promise<void>;
  jeitoDoIcone(opcoes: { jeito: string }): Promise<void>;
  addListener(evento: 'abrir', ouvinte: (e: { abrir: string }) => void): Promise<{ remove: () => Promise<void> }>;
  addListener(evento: 'token', ouvinte: (e: { token: string }) => void): Promise<{ remove: () => Promise<void> }>;
}

const nativo = registerPlugin<PluginAvisos>('Avisos');

/** 1.0 (Sistema → Aviso no ícone): o celular guarda o jeito para as notificações. */
export function jeitoDoIconeNoCelular(jeito: 'numero' | 'bolinha' | 'nada'): void {
  if (!Capacitor.isNativePlatform()) return;
  void nativo.jeitoDoIcone({ jeito }).catch(() => {});
}

/* ------------------------------ a lista de aparelhos ------------------------------ */

async function anotarAparelho(uid: string, dados: { tipo: 'android'; token: string } | { tipo: 'pc' }): Promise<void> {
  await setDoc(doc(db, 'aparelhos', uid), { lista: { [idDoAparelho()]: dados } }, { merge: true });
}

/** Tira este aparelho da lista (sair da conta, ou desligar os avisos). */
export async function esquecerEsteAparelho(uid: string): Promise<void> {
  if (!recebeAvisos()) return;
  try {
    await updateDoc(doc(db, 'aparelhos', uid), { [`lista.${idDoAparelho()}`]: deleteField() });
  } catch {
    // Não existia: nada a tirar.
  }
  if (Capacitor.isNativePlatform()) await nativo.limpar().catch(() => undefined);
}

/* ------------------------------ ligar ------------------------------ */

export interface Avisos {
  /** O app diz qual conversa está aberta (`canal:<id>`, `pv:<uid>` ou ''). */
  conversa(id: string): void;
  parar(): void;
}

interface Aviso {
  /** 0.9.5: 'chamada' = alguém ligando no PV. */
  tipo?: string;
  mensagem?: string;
  de?: string;
  onde?: string;
  texto?: string;
  quando?: string;
  conversa?: string;
  abrir?: string;
  foto?: string;
}

function hora(iso: string | undefined): string {
  const data = new Date(iso ?? '');
  return Number.isNaN(data.getTime())
    ? ''
    : horaCurta(data);
}

/**
 * Liga os avisos deste aparelho para esta conta. `abrir` recebe a rota
 * (`grupo/<g>/<c>` ou `pv/<uid>`) quando a pessoa toca numa notificação.
 */
export function ligarAvisos(uid: string, abrir: (rota: string) => void): Avisos {
  let aberta = '';
  let limparRecentes: (conversa: string) => void = () => undefined;
  const sempre: (() => void)[] = [];
  let enquantoLigado: (() => void)[] = [];

  const desligar = (): void => {
    for (const parar of enquantoLigado) parar();
    enquantoLigado = [];
  };

  /* Celular. */
  const ligarNoAndroid = (): void => {
    void nativo
      .ligar()
      .then(({ token, permitido }) =>
        // Sem permissão de notificar: não adianta o carteiro mandar para cá.
        token === '' || !permitido ? esquecerEsteAparelho(uid) : anotarAparelho(uid, { tipo: 'android', token }),
      )
      .catch(() => undefined);
    const ouvinte = nativo.addListener('token', ({ token }) => {
      void anotarAparelho(uid, { tipo: 'android', token }).catch(() => undefined);
    });
    enquantoLigado.push(() => void ouvinte.then((o) => o.remove()));
  };

  /* PC: o carteiro escreve o último aviso em `avisos/{uid}`. */
  const ligarNoPc = (): void => {
    const desktop = loftDesktop();
    if (desktop?.avisar === undefined) return;
    void anotarAparelho(uid, { tipo: 'pc' }).catch(() => undefined);
    let ultimo = '';
    // 29/11: as últimas mensagens de cada conversa (a notificação mostra todas
    // juntas, não só a última — quem manda 5 mensagens seguidas é entendido).
    const recentes = new Map<string, string[]>();
    /** 0.20: as notificações abertas, para fechar quando a conta ler a conversa. */
    const mostrados = new Map<string, { rota: string; quando: string }>();
    const parar = onSnapshot(
      doc(db, 'avisos', uid),
      (instantaneo) => {
        const aviso = instantaneo.get('ultimo') as Aviso | undefined;
        const id = aviso?.mensagem;
        if (aviso === undefined || id === undefined || id === ultimo) return;
        ultimo = id;
        if (!(Date.now() - Date.parse(aviso.quando ?? '') < IDADE_MAX_MS)) return;
        // A ligação parou de tocar (atenderam em outro aparelho...): fecha a notificação dela.
        if (aviso.tipo === 'chamada-parou') {
          void desktop.avisar?.({ titulo: '', corpo: '', rota: aviso.abrir ?? '', foto: '', fechar: true });
          return;
        }
        // Ligação: com a janela na frente, o cartão da chamada já está na tela.
        const naFrente = document.hasFocus() && document.visibilityState === 'visible';
        const olhando = naFrente && (aviso.tipo === 'chamada' || aviso.conversa === aberta);
        if (olhando) return;
        let corpo = `${aviso.onde ?? ''} · ${hora(aviso.quando)}\n${aviso.texto ?? ''}`;
        let titulo = aviso.de ?? 'Loftchat';
        // 1.0: evento do servidor ("Começa em 15 minutos · Os de sempre").
        if (aviso.tipo === 'evento') corpo = `${aviso.texto ?? ''} · ${aviso.onde ?? ''}`;
        else if (aviso.tipo !== 'chamada' && aviso.conversa !== undefined) {
          const ehGrupo = !aviso.conversa.startsWith('pv:');
          const linha = ehGrupo ? `${aviso.de ?? ''}: ${aviso.texto ?? ''}` : (aviso.texto ?? '');
          const lista = [...(recentes.get(aviso.conversa) ?? []), linha].slice(-6);
          recentes.set(aviso.conversa, lista);
          // Uma só: como sempre (quem mandou no título). Várias: todas juntas
          // (no grupo, o nome do grupo no título e "Fulano: texto" em cada linha).
          if (lista.length > 1) {
            corpo = `${aviso.onde ?? ''} · ${hora(aviso.quando)} · ${lista.length} mensagens\n${lista.join('\n')}`;
            if (ehGrupo) titulo = aviso.onde ?? 'Loftchat';
          }
        }
        if (aviso.tipo !== 'chamada' && aviso.tipo !== 'evento' && aviso.conversa !== undefined && aviso.quando !== undefined) {
          mostrados.set(aviso.conversa, { rota: aviso.abrir ?? '', quando: aviso.quando });
        }
        void desktop.avisar?.({
          titulo,
          corpo,
          rota: aviso.abrir ?? '',
          foto: aviso.foto ?? '',
        });
      },
      () => undefined,
    );
    // Abriu a conversa: começa a juntar de novo do zero.
    limparRecentes = (conversa) => recentes.delete(conversa);
    enquantoLigado.push(parar);
    // 0.20: leu no CELULAR (ou em outro PC): a notificação daqui fecha. `lidas`
    // guarda até onde a conta leu cada conversa; o aviso tem a hora da mensagem.
    const pararLidas = onSnapshot(
      doc(db, 'lidas', uid),
      (instantaneo) => {
        const marcas = (instantaneo.get('marcas') ?? {}) as Record<string, string>;
        for (const [conversa, a] of mostrados) {
          const chave = conversa.startsWith('canal:') ? `c_${conversa.slice(6)}` : `p_${conversa.slice(3)}`;
          if ((marcas[chave] ?? '') < a.quando) continue;
          mostrados.delete(conversa);
          recentes.delete(conversa);
          void desktop.avisar?.({ titulo: '', corpo: '', rota: a.rota, foto: '', fechar: true });
        }
      },
      () => undefined,
    );
    enquantoLigado.push(pararLidas);
  };

  const ligar = (): void => {
    desligar();
    if (!avisosLigados()) {
      void esquecerEsteAparelho(uid);
      return;
    }
    if (Capacitor.isNativePlatform()) ligarNoAndroid();
    else ligarNoPc();
  };

  if (Capacitor.isNativePlatform()) {
    const ouvinte = nativo.addListener('abrir', ({ abrir: rota }) => abrir(rota));
    sempre.push(() => void ouvinte.then((o) => o.remove()));
  }
  const tirarClique = loftDesktop()?.aoAbrirAviso?.((rota) => abrir(rota));
  if (tirarClique !== undefined) sempre.push(tirarClique);

  if (recebeAvisos()) {
    window.addEventListener(EVENTO_MUDOU, ligar);
    sempre.push(() => window.removeEventListener(EVENTO_MUDOU, ligar));
    ligar();
  }

  return {
    conversa(id) {
      if (id === aberta) return;
      aberta = id;
      limparRecentes(id);
      if (Capacitor.isNativePlatform()) void nativo.conversa({ id }).catch(() => undefined);
    },
    parar() {
      desligar();
      for (const parar of sempre) parar();
    },
  };
}
