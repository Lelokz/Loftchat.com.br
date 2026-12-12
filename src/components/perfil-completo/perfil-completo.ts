import { abaDoServidor } from '../insignias-servidor/perfil';
import { adesivosNaCapa, aplicarFundoEEfeito, comVisual } from '../../lib/cosmeticos-ui';
import { doMembro, insigniasDoGrupoUmaVez } from '../../lib/insignias-servidor';
import type { DoMembro } from '../../lib/insignias-servidor';
import type { Extras, InsigniaDoGrupo } from '../../lib/insignias-grupo';
import './perfil-completo.css';

import { doc } from 'firebase/firestore';
import { updateDoc } from '../../lib/escrita';

import { avatarEl, el, iconEl } from '../../lib/dom';
import { db } from '../../lib/firebase';
import { publicProfile } from '../../lib/friends';
import { arrowLeftIcon, closeIcon } from '../../lib/icons';
import { jogandoDe } from '../../lib/jogando';
import { applyPersonLook } from '../../lib/person-theme';
import { loadProfileArt } from '../../lib/profile';
import { POR_ID, ORDEM_DAS_RARIDADES } from '../../lib/insignias';
import { amigosEmComum } from '../../lib/conquistas';
import type { UserProfile } from '../../types/models';
import { blocoJogandoAgora, blocosDosJogos } from '../jogos/jogos-ui';
import { abaInsignias, filaDeInsignias, ouvirInsignias } from '../insignias/insignias-ui';
import type { DadosDeInsignias } from '../insignias/insignias-ui';
import { showToast } from '../toast/toast';

export type AbaDoPerfil = 'grupo' | 'jogos' | 'insignias' | 'amigos';

export interface PerfilCompletoOptions {
  uid: string;
  souEu: boolean;
  fallback: { displayName: string; initials: string; photo?: string | undefined };
  /** O botão de baixo do nome ("Enviar mensagem", "Editar perfil"…), ou nada. */
  acao?: { rotulo: string; fazer: () => void };
  aba?: AbaDoPerfil;
  /** Abrir o perfil de um amigo em comum. */
  abrirOutro?: (uid: string) => void;
  /** 0.12.5: aberto de dentro de um grupo → a aba do grupo (as insígnias de lá) vem primeiro. */
  grupo?: { id: string; nome: string; extras: Extras };
}

let aberto: (() => void) | null = null;

export function fecharPerfilCompleto(): void {
  aberto?.();
}

/**
 * As 5 do cartão: as escolhidas, ou (sem escolha) as 5 mais raras que tem.
 */
export function insigniasDoCartao(escolhidas: string[] | undefined, dados: DadosDeInsignias | null): string[] {
  const tem = dados?.tem ?? new Map<string, string>();
  const validas = (escolhidas ?? []).filter((id) => tem.has(id) || dados === null);
  if (validas.length > 0) return validas.slice(0, 5);
  return [...tem.keys()]
    .filter((id) => POR_ID.has(id))
    .sort((a, b) => ORDEM_DAS_RARIDADES.indexOf(POR_ID.get(b)!.raridade) - ORDEM_DAS_RARIDADES.indexOf(POR_ID.get(a)!.raridade))
    .slice(0, 5);
}

/**
 * PERFIL COMPLETO (0.12.0): no PC, uma janela no meio (à esquerda quem é; à
 * direita as abas Jogos, Insígnias e Amigos em comum). No celular, tela
 * cheia com o botão de voltar.
 */
export function abrirPerfilCompleto(opcoes: PerfilCompletoOptions): void {
  fecharPerfilCompleto();
  const celular = matchMedia('(max-width: 720px)').matches;
  let aba: AbaDoPerfil = opcoes.aba ?? (opcoes.grupo !== undefined ? 'grupo' : 'jogos');
  let doGrupo: { defs: InsigniaDoGrupo[]; dele: DoMembro } | null = null;
  let perfil: UserProfile | null = null;
  let dados: DadosDeInsignias | null = null;
  let escolhendo = false;

  const veu = el('div', { class: 'pc-veu' });
  const caixa = el('div', { class: `pfc${celular ? ' pfc--celular' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': `Perfil de ${opcoes.fallback.displayName}`, tabindex: -1 });
  const banner = el('div', { class: 'pfc__banner' });
  const colunaEsquerda = el('div', { class: 'pfc__esquerda' });
  const esquerda = el('div', { class: 'pfc__quem' });
  const abas = el('div', { class: 'pfc__abas', role: 'tablist' });
  const corpo = el('div', { class: 'pfc__corpo', role: 'tabpanel' });

  function fechar(): void {
    pararInsignias();
    document.removeEventListener('keydown', tecla, true);
    veu.remove();
    caixa.remove();
    if (aberto === fechar) aberto = null;
  }
  const tecla = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && document.querySelector('.ins-folha') === null) {
      e.stopPropagation();
      fechar();
    }
  };
  veu.addEventListener('click', fechar);

  const voltar = el('button', { class: 'pfc__fechar', type: 'button', 'aria-label': celular ? 'Voltar' : 'Fechar' }, [
    iconEl(celular ? arrowLeftIcon(18) : closeIcon(16)),
  ]);
  voltar.addEventListener('click', fechar);

  function desenharQuem(): void {
    const nomeTxt = perfil?.displayName ?? opcoes.fallback.displayName;
    const nome = el('h2', { class: `pfc__nome${perfil?.brilho === undefined ? '' : ` nome-brilho nome-brilho--${perfil.brilho}`}` }, [nomeTxt]);
    // 0.19.5: o efeito no nome (cosmético).
    aplicarFundoEEfeito(null, nome, perfil?.visual);
    const desde = perfil?.createdAt ? new Date(perfil.createdAt) : null;
    const botao =
      opcoes.acao === undefined
        ? false
        : (() => {
            const b = el('button', { class: 'pfc__acao', type: 'button' }, [opcoes.acao.rotulo]);
            b.addEventListener('click', () => {
              fechar();
              opcoes.acao!.fazer();
            });
            return b;
          })();
    esquerda.replaceChildren(
      // 0.15.0: moldura e aura.
      comVisual(avatarEl(perfil?.initials ?? opcoes.fallback.initials, 'xl', 'pfc__foto', perfil?.photo ?? opcoes.fallback.photo, opcoes.uid), perfil?.visual),
      nome,
      ...(perfil?.username ? [el('span', { class: 'pfc__arroba' }, [`@${perfil.username}`])] : []),
      ...[filaDeInsignias(insigniasDoCartao(perfil?.insigniasNoCartao, dados), celular ? 32 : 34, () => dados)].filter((x): x is HTMLElement => x !== false),
      ...(!celular && (perfil?.bio ?? '') !== '' ? [el('p', { class: 'pfc__bio' }, [perfil!.bio!])] : []),
      ...(!celular && desde !== null && !Number.isNaN(desde.getTime())
        ? [
            el('div', { class: 'pfc__desde' }, [
              'Membro do Loftchat desde',
              el('b', {}, [desde.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })]),
            ]),
          ]
        : []),
      ...(botao === false ? [] : [botao]),
    );
    if (perfil !== null) applyPersonLook(caixa, nome, perfil);
  }

  function desenharAbas(): void {
    const nomes: Record<AbaDoPerfil, string> = { grupo: opcoes.grupo?.nome ?? '', jogos: 'Jogos', insignias: 'Insígnias', amigos: 'Amigos em comum' };
    abas.replaceChildren(
      ...(Object.keys(nomes) as AbaDoPerfil[])
        .filter((a) => (a !== 'amigos' || !opcoes.souEu) && (a !== 'grupo' || opcoes.grupo !== undefined))
        .map((a) => {
          const b = el('button', { class: `pfc__aba${a === aba ? ' is-on' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(a === aba) }, [nomes[a]]);
          b.addEventListener('click', () => {
            aba = a;
            escolhendo = false;
            desenharAbas();
            desenharCorpo();
          });
          return b;
        }),
    );
  }

  function desenharCorpo(): void {
    if (aba === 'grupo' && opcoes.grupo !== undefined) {
      const g = opcoes.grupo;
      if (doGrupo === null) {
        corpo.replaceChildren(el('p', { class: 'pfc__vazio' }, ['Carregando…']));
        void Promise.all([insigniasDoGrupoUmaVez(g.id), doMembro(g.id, opcoes.uid)]).then(([defs, dele]) => {
          doGrupo = { defs, dele };
          if (aba === 'grupo' && caixa.isConnected) desenharCorpo();
        });
        return;
      }
      corpo.replaceChildren(abaDoServidor(doGrupo.defs, doGrupo.dele, g.extras, g.nome, celular));
      return;
    }
    if (aba === 'jogos') {
      const jogo = jogandoDe(opcoes.uid);
      const blocos = [...(jogo === null ? [] : [blocoJogandoAgora(jogo, true, celular)]), ...blocosDosJogos(perfil?.jogos, true, celular)];
      corpo.replaceChildren(
        ...(blocos.length > 0
          ? blocos
          : [el('p', { class: 'pfc__vazio' }, [perfil === null ? 'Carregando…' : opcoes.souEu ? 'Você ainda não pôs jogos no perfil. Vá em Configurações → Jogos.' : 'Nenhum jogo no perfil ainda.'])]),
      );
      return;
    }
    if (aba === 'insignias') {
      if (dados === null) {
        corpo.replaceChildren(el('p', { class: 'pfc__vazio' }, ['Carregando…']));
        return;
      }
      const conteudo = abaInsignias(dados, celular);
      if (opcoes.souEu) conteudo.prepend(barraDeEscolha());
      if (escolhendo) ligarEscolha(conteudo);
      corpo.replaceChildren(conteudo);
      return;
    }
    corpo.replaceChildren(el('p', { class: 'pfc__vazio' }, ['Procurando amigos em comum…']));
    void amigosEmComum(opcoes.uid).then((lista) => {
      if (aba !== 'amigos' || !caixa.isConnected) return;
      corpo.replaceChildren(
        lista.length === 0
          ? el('p', { class: 'pfc__vazio' }, ['Nenhum amigo em comum.'])
          : el(
              'ul',
              { class: 'pfc__amigos' },
              lista.map((a) => {
                const item = el('button', { class: 'pfc__amigo', type: 'button' }, [
                  avatarEl(a.initials, 'md', '', a.photo, a.uid),
                  el('span', {}, [el('b', {}, [a.displayName]), a.username ? el('span', {}, [`@${a.username}`]) : false]),
                ]);
                item.addEventListener('click', () => {
                  fechar();
                  opcoes.abrirOutro?.(a.uid);
                });
                return el('li', {}, [item]);
              }),
            ),
      );
    });
  }

  /* --- escolher as 5 do cartão (só no meu) ----------------------------------- */

  let escolha: string[] = [];
  function barraDeEscolha(): HTMLElement {
    if (!escolhendo) {
      const b = el('button', { class: 'pfc__escolher', type: 'button' }, ['Escolher as do cartão']);
      b.addEventListener('click', () => {
        escolhendo = true;
        escolha = insigniasDoCartao(perfil?.insigniasNoCartao, dados);
        desenharCorpo();
      });
      return el('div', { class: 'pfc__escolha' }, [el('span', {}, ['Até 5 aparecem no seu cartão.']), b]);
    }
    const salvar = el('button', { class: 'pfc__escolher is-on', type: 'button' }, ['Pronto']);
    salvar.addEventListener('click', () => {
      escolhendo = false;
      const lista = escolha.slice(0, 5);
      void updateDoc(doc(db, 'users', opcoes.uid), { insigniasNoCartao: lista }).then(
        () => {
          if (perfil !== null) perfil = { ...perfil, insigniasNoCartao: lista };
          desenharQuem();
          desenharCorpo();
        },
        () => showToast('Não deu para salvar. Confira a internet.'),
      );
    });
    return el('div', { class: 'pfc__escolha is-escolhendo' }, [el('span', {}, [`Toque nas que você tem · ${escolha.length} de 5`]), salvar]);
  }

  function ligarEscolha(conteudo: HTMLElement): void {
    conteudo.classList.add('ins-aba--escolhendo');
    for (const item of conteudo.querySelectorAll<HTMLElement>('.ins-grade__item')) {
      const id = item.dataset['insignia'] ?? '';
      if (!dados?.tem.has(id)) continue;
      item.classList.add('is-escolhivel');
      item.classList.toggle('is-escolhida', escolha.includes(id));
      item.addEventListener(
        'click',
        (e) => {
          e.stopImmediatePropagation();
          if (escolha.includes(id)) escolha = escolha.filter((x) => x !== id);
          else if (escolha.length < 5) escolha = [...escolha, id];
          desenharCorpo();
        },
        true,
      );
    }
  }

  /* --- montar ------------------------------------------------------------- */

  const pararInsignias = ouvirInsignias(opcoes.uid, (d) => {
    dados = d;
    desenharQuem();
    if (aba === 'insignias' && !escolhendo) desenharCorpo();
  });

  desenharQuem();
  desenharAbas();
  desenharCorpo();
  caixa.append(
    voltar,
    (colunaEsquerda.append(banner, esquerda), colunaEsquerda),
    el('div', { class: 'pfc__direita' }, [abas, corpo]),
  );
  if (!celular) document.body.append(veu);
  document.body.append(caixa);
  document.addEventListener('keydown', tecla, true);
  caixa.focus({ preventScroll: true });
  aberto = fechar;

  void Promise.all([publicProfile(opcoes.uid).catch(() => null), loadProfileArt(opcoes.uid).catch(() => ({}))]).then(([p, art]) => {
    if (!caixa.isConnected) return;
    perfil = p;
    if ('banner' in art && art.banner) banner.style.backgroundImage = `url("${art.banner}")`;
    // 0.15.0: os adesivos na capa.
    banner.replaceChildren(...adesivosNaCapa(p?.visual));
    // 1.0: o fundo do cartão na coluna inteira do perfil completo (no celular, a tela toda), como no cartão pequeno (antes ia só na capa).
    if (p?.visual?.fundo !== undefined) aplicarFundoEEfeito(celular ? caixa : colunaEsquerda, null, { fundo: p.visual.fundo });
    desenharQuem();
    desenharCorpo();
  });
}
