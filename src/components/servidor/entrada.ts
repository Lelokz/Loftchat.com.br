import { el, iconEl } from '../../lib/dom';
import { textoDoErro } from '../../lib/firestore-errors';
import { certoIcon } from '../../lib/icons';
import { ondeAparece } from '../cargos/onde';
import type { Cargo } from '../../types/models';
import { fotoDoServidor, fundoDaCapa } from './capa';
import type { CaraDoServidor } from './capa';

export interface EntradaOpcoes {
  servidor: CaraDoServidor;
  banner?: string | undefined;
  titulo: string;
  texto?: string | undefined;
  /** Os cargos que a pessoa pode pegar sozinha. */
  cargos: Cargo[];
  marcados?: string[];
  /** 1.0: o cargo separado em que já escolhi aparecer, e se a pergunta cabe com estes marcados. */
  naLista?: string | undefined;
  perguntar?: (marcados: string[]) => boolean;
  /** Na entrada, o texto lembra que dá para mudar depois. */
  naEntrada?: boolean;
  /** Os nomes dos botões ("Pular" e "Continuar" na entrada; "Cancelar" e "Salvar" em Meus cargos). */
  botoes: [string, string];
  onPular: () => void;
  onContinuar: (cargos: string[], naLista: string | null) => Promise<void>;
}

/** O cartão com a capa do servidor (convite, entrada e Meus cargos usam o mesmo). */
export function cartaoDoServidor(servidor: CaraDoServidor, banner: string | undefined, filhos: (HTMLElement | false)[], nome: string): HTMLElement {
  const capa = el('div', { class: 'servidor__capa' });
  capa.style.backgroundImage = fundoDaCapa(servidor, banner);
  return el('section', { class: 'servidor-cartao', 'aria-label': nome }, [capa, el('div', { class: 'servidor__topo' }, [fotoDoServidor(servidor)]), ...filhos]);
}

/** 1.0 ENTRADA: as boas-vindas e "O que você curte?", com os cargos que a pessoa escolhe. */
export function renderEntrada(op: EntradaOpcoes): HTMLElement {
  const marcados = new Set(op.marcados ?? []);
  /*
   * 1.0: com 2 ou mais cargos separados marcados, a pessoa escolhe em qual
   * aparece na lista de membros. Sem escolha, o mais alto (`cargos` vem do
   * mais alto para o mais baixo).
   */
  let naLista = op.naLista;
  const onde = el('div', { class: 'servidor__onde' });
  const perguntarOnde = (): string | null => {
    const separados = op.cargos.filter((c) => c.separado && marcados.has(c.id));
    const cabe = separados.length > 1 && (op.perguntar?.([...marcados]) ?? true);
    const escolhido = separados.find((c) => c.id === naLista) ?? separados[0];
    onde.hidden = !cabe;
    onde.replaceChildren(
      ...(cabe
        ? [
            ondeAparece({
              titulo: 'Onde você quer aparecer na lista de membros?',
              sub: op.naEntrada === true ? 'Escolha um. Dá para mudar depois em Meus cargos.' : 'Escolha um.',
              cargos: separados,
              escolhido: escolhido!.id,
              aoEscolher: (id) => (naLista = id),
            }),
          ]
        : []),
    );
    return cabe ? escolhido!.id : null;
  };
  perguntarOnde();
  const erro = el('p', { class: 'invite__error servidor__erro', role: 'alert', hidden: true });
  const pular = el('button', { class: 'servidor__botao', type: 'button' }, [op.botoes[0]]);
  const continuar = el('button', { class: 'servidor__botao servidor__botao--forte', type: 'button' }, [op.botoes[1]]);
  pular.addEventListener('click', op.onPular);
  continuar.addEventListener('click', () => {
    pular.disabled = continuar.disabled = true;
    erro.hidden = true;
    op.onContinuar([...marcados], perguntarOnde()).catch((e: unknown) => {
      erro.textContent = textoDoErro(e, 'Não deu para guardar. Tente de novo.');
      erro.hidden = false;
      pular.disabled = continuar.disabled = false;
    });
  });
  const opcoes = op.cargos.map((c) => {
    const b = el('button', { class: 'servidor__opcao', type: 'button', role: 'checkbox', 'aria-checked': String(marcados.has(c.id)) }, [
      iconeDoCargoLivre(c),
      el('span', { class: 'servidor__opcao-nome' }, [c.nome]),
      el('span', { class: 'servidor__certo', 'aria-hidden': 'true' }, [iconEl(certoIcon(13))]),
    ]);
    b.addEventListener('click', () => {
      if (!marcados.delete(c.id)) marcados.add(c.id);
      b.setAttribute('aria-checked', String(marcados.has(c.id)));
      perguntarOnde();
      if (!onde.hidden) onde.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    return b;
  });
  return cartaoDoServidor(
    op.servidor,
    op.banner,
    [
      el('div', { class: 'servidor__nome' }, [
        el('h1', {}, [op.titulo]),
        op.texto !== undefined && op.texto !== '' && el('p', { class: 'servidor__boas' }, [op.texto]),
        opcoes.length > 0 && el('p', { class: 'servidor__pergunta' }, ['O que você curte?']),
      ]),
      opcoes.length > 0 && el('div', { class: 'servidor__opcoes', role: 'group', 'aria-label': 'O que você curte?' }, opcoes),
      onde,
      erro,
      // Só texto, sem cargo para escolher: um botão basta.
      el('div', { class: 'servidor__pe' }, [opcoes.length > 0 && pular, continuar]),
    ],
    op.titulo,
  );
}

export function iconeDoCargoLivre(c: Cargo): HTMLElement {
  const quadro = el('span', { class: 'servidor__emoji', 'aria-hidden': 'true' });
  if (c.imagem !== undefined) quadro.append(el('img', { src: c.imagem, alt: '', draggable: 'false' }));
  else if (c.icone !== undefined) quadro.textContent = c.icone;
  else {
    const bola = el('span', { class: 'servidor__bola' });
    if (c.cor !== null) bola.style.background = c.cor.a;
    quadro.append(bola);
  }
  return quadro;
}

/** "Meus cargos" (o botão da página do servidor): muda depois o que escolheu na entrada. */
export function abrirMeusCargos(op: Omit<EntradaOpcoes, 'titulo' | 'botoes' | 'onPular'>): void {
  const dialog = el('dialog', { class: 'servidor-dialogo', 'aria-label': 'Meus cargos' });
  dialog.append(
    renderEntrada({
      ...op,
      titulo: 'Meus cargos',
      botoes: ['Cancelar', 'Salvar'],
      onPular: () => dialog.close(),
      onContinuar: async (ids, naLista) => {
        await op.onContinuar(ids, naLista);
        dialog.close();
      },
    }),
  );
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
