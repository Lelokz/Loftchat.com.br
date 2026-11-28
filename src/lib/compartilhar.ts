import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * 0.16.5 MANDAR PARA O LOFT — o que chega pelo "Compartilhar" do Android
 * (`PluginDoCompartilhar.java`): texto/link e/ou arquivos já copiados para a
 * pasta do app. Aqui viram `File` para os envios de sempre.
 */
interface ArquivoCompartilhado {
  caminho: string;
  nome: string;
  tipo: string;
  tamanho: number;
}

export interface Compartilhado {
  texto: string;
  /** O atalho direto escolhido ("pv:<uid>" ou "canal:<grupo>/<canal>"), ou ''. */
  destino: string;
  arquivos: File[];
}

interface PluginCompartilhar {
  pegar(): Promise<{ dados: { texto?: string; destino?: string; arquivos?: ArquivoCompartilhado[] } | null }>;
  atalhos(opcoes: { conversas: Array<{ id: string; nome: string }> }): Promise<void>;
  addListener(evento: 'chegou', ouvinte: (d: { texto?: string; destino?: string; arquivos?: ArquivoCompartilhado[] }) => void): Promise<{ remove: () => Promise<void> }>;
}

const plugin = registerPlugin<PluginCompartilhar>('Compartilhar');

async function paraArquivos(lista: ArquivoCompartilhado[]): Promise<File[]> {
  const saida: File[] = [];
  for (const a of lista) {
    try {
      const r = await fetch(Capacitor.convertFileSrc(`file://${a.caminho}`));
      const blob = await r.blob();
      saida.push(new File([blob], a.nome, { type: a.tipo || blob.type }));
    } catch {
      // um que não abre não derruba os outros
    }
  }
  return saida;
}

/** Ouve o que chega (e pega o que chegou antes do app abrir). */
export function ouvirCompartilhado(aoChegar: (c: Compartilhado) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  const tratar = (d: { texto?: string; destino?: string; arquivos?: ArquivoCompartilhado[] } | null): void => {
    if (d === null) return;
    void paraArquivos(d.arquivos ?? []).then((arquivos) => {
      const texto = (d.texto ?? '').trim();
      if (texto === '' && arquivos.length === 0) return;
      aoChegar({ texto, destino: d.destino ?? '', arquivos });
    });
  };
  let remover: (() => Promise<void>) | null = null;
  void plugin.addListener('chegou', (d) => {
    // O evento fica guardado até alguém ouvir: limpa o pendente para não abrir duas vezes.
    void plugin.pegar().catch(() => undefined);
    tratar(d);
  }).then((h) => {
    remover = h.remove;
  });
  void plugin.pegar().then((r) => tratar(r.dados), () => undefined);
  return () => void remover?.();
}

/** As conversas mais usadas viram atalhos no Compartilhar (até 4). */
export function atualizarAtalhos(conversas: Array<{ id: string; nome: string }>): void {
  if (!Capacitor.isNativePlatform()) return;
  void plugin.atalhos({ conversas: conversas.slice(0, 4) }).catch(() => undefined);
}
