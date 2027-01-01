import './cargos.css';

import { avatarEl, corDoCargo, el, iconEl, iconeDoCargo } from '../../lib/dom';
import { alertIcon, chevronDownIcon, eyeIcon, lapisIcon, lockIcon, logoutIcon, peopleIcon, shieldIcon, trashIcon } from '../../lib/icons';
import { openModal } from '../modal/modal';
import type { ModalController } from '../modal/modal';
import { enableDragSort } from '../../lib/drag-sort';
import { encolher } from '../../lib/midia';
import { subscribeGroupMembers } from '../../lib/firestore';
import {
  MAX_NOME_DO_CARGO,
  apagarCargo,
  comInsignias,
  corCss,
  criarCargo,
  darCargo,
  escolherNaLista,
  liberarCargo,
  ouvirCargos,
  reordenarCargos,
  salvarCargo,
} from '../../lib/cargos';
import { apagarComando, desbanir as desbanirPessoa, ouvirBanidos, ouvirComandos, ouvirRegistro, salvarComando } from '../../lib/cargos';
import type { Permissao } from '../../lib/permissoes';
import type { Banido, CamposDoCargo, ComandoDoGrupo, LinhaDoRegistro } from '../../lib/cargos';
import { ACESSO_TOTAL, PERMISSOES_DO_ADMINISTRADOR, PERMISSOES_DO_TODOS, SECOES_DE_PERMISSOES, TODAS_AS_PERMISSOES, podeSerLivre } from '../../lib/permissoes';
import { isPermissionDenied, textoDoErro } from '../../lib/firestore-errors';
import { showToast } from '../toast/toast';
import type { Cargo, Group, Member } from '../../types/models';
import { meuTopo, minhasPermissoes, pode } from '../../lib/permissions';
import type { ContextoDePermissao } from '../../lib/permissions';
import { iconeDoCargoLivre } from '../servidor/entrada';
import { bolinhaDoCargo, chipsDeCargos } from './chips';
import { ondeAparece } from './onde';

/**
 * CONFIGURAÇÕES DO GRUPO → CARGOS e MEMBROS (0.8.5, etapa 1), igual às
 * fotos aprovadas: lista (arrastar para ordenar), editor com Aparência /
 * Permissões / Membros, e a tela de Membros com as etiquetas.
 *
 * Os dados vêm direto do banco (cargos + membros do grupo), então funciona
 * até abrindo as configurações de um grupo que não está aberto no chat.
 *
 * Criar, reordenar, apagar e dar cargo gravam NA HORA; o que se edita num
 * cargo (nome, cor, ícone, opções, permissões) vai para a barra "alterações
 * não salvas" das Configurações, como o resto.
 */

export interface SecaoCargosOpcoes {
  groupId: string;
  ownerId: string;
  /** Quem está mexendo (o meu uid) e o grupo (para as permissões). */
  eu: string;
  grupo: Group;
  /** "Ver o grupo como este cargo". */
  aoVerComo: (cargoId: string) => void;
  /** Redesenhar o conteúdo das Configurações. */
  redesenhar: () => void;
  /** Só a barra de salvar mudou (digitação). */
  mudou: () => void;
  /** Pisca a barra (tentou sair com coisa não salva). */
  piscar: () => void;
  /** 1.0: moderar pelo painel da pessoa (só no servidor aberto). */
  aoModerar?: (memberId: string, acao: AcaoDoMembro) => void;
}

export type AcaoDoMembro = 'apelido' | 'castigo' | 'tirar-castigo' | 'expulsar' | 'banir';

export interface SecaoCargos {
  cargos(): HTMLElement[];
  membros(): HTMLElement[];
  /** Etapa 4: registro de auditoria e banidos. */
  registro(): HTMLElement[];
  banidos(): HTMLElement[];
  /** Etapa 6: comandos personalizados. */
  comandos(): HTMLElement[];
  /** 1.0: os cargos que a pessoa pode escolher quando entra. */
  entrada(): HTMLElement;
  /** Prévia (aba Aparência) — fica dentro do conteúdo, não na coluna da direita. */
  sujo(): boolean;
  salvar(): Promise<void>;
  desfazer(): void;
  parar(): void;
}

type Aba = 'aparencia' | 'permissoes' | 'membros';
type Tela = { tipo: 'lista' } | { tipo: 'editar'; id: string; aba: Aba };

const CORES = ['#7b3fe4', '#c2467e', '#3d6fd1', '#2f8f7a', '#c2761f', '#b23a48', '#1f8a9e', '#ecd36a', '#5cd6b0', '#8db7ff', '#f590c4', '#9c8fcb'];
const EMOJIS = ['🛡️', '⭐', '👑', '⚡', '🎮', '🔥', '💎', '🎧', '🎨', '🌙', '🍕', '👀', '🤖', '🏆', '🎵', '💜'];

function campos(c: Cargo): CamposDoCargo {
  return {
    nome: c.nome,
    cor: c.cor === null ? null : { ...c.cor },
    ...(c.icone === undefined ? {} : { icone: c.icone }),
    ...(c.imagem === undefined ? {} : { imagem: c.imagem }),
    separado: c.separado,
    mencionavel: c.mencionavel,
    permissoes: [...c.permissoes],
  };
}

function mesmos(a: CamposDoCargo, b: CamposDoCargo): boolean {
  return (
    a.nome.trim() === b.nome.trim() &&
    JSON.stringify(a.cor) === JSON.stringify(b.cor) &&
    (a.icone ?? '') === (b.icone ?? '') &&
    (a.imagem ?? '') === (b.imagem ?? '') &&
    a.separado === b.separado &&
    a.mencionavel === b.mencionavel &&
    [...a.permissoes].sort().join() === [...b.permissoes].sort().join()
  );
}

function interruptor(ligado: boolean, nome: string, aoMudar: (v: boolean) => void, desligado = false): HTMLButtonElement {
  const b = el('button', {
    class: 'cg-sw',
    type: 'button',
    role: 'switch',
    'aria-checked': String(ligado),
    'aria-label': nome,
    disabled: desligado,
  });
  b.addEventListener('click', () => aoMudar(!ligado));
  return b;
}

export function criarSecaoCargos(op: SecaoCargosOpcoes): SecaoCargos {
  let cargos: Cargo[] = [];
  let carregou = false;
  let membrosCrus: Member[] = [];
  let tela: Tela = { tipo: 'lista' };
  let rascunho: CamposDoCargo | null = null;
  let salvoDoRascunho: CamposDoCargo | null = null;
  let buscaCargo = '';
  let buscaPermissao = '';
  let buscaMembro = '';
  /** 1.0: filtro da seção Membros ('' = todos). */
  let filtroCargo = '';
  let pontaAtiva: 'a' | 'b' = 'a';
  let apagando: string | null = null;

  const membros = (): Member[] => comInsignias(membrosCrus, cargos, op.ownerId);
  // Quem pode o quê aqui dentro (o carteiro confere de novo ao gravar).
  const ctx = (): ContextoDePermissao => ({ group: op.grupo, members: membrosCrus, cargos, channels: [] });
  const souDono = op.eu === op.ownerId;
  const podeGerenciar = (): boolean => pode(ctx(), op.eu, 'gerenciar-cargos');
  const podeDar = (): boolean => pode(ctx(), op.eu, 'dar-cargos');
  const topo = (): number => meuTopo(ctx(), op.eu);
  /** Cargo no meu nível ou acima: não mexo. */
  const acima = (c: Cargo): boolean => !souDono && c.todos !== true && c.posicao <= topo();
  /** Pessoa no meu nível ou acima (ou o dono): não mexo nos cargos dela. */
  const pessoaAcima = (m: Member): boolean => m.id === op.ownerId ? !souDono : !souDono && m.id !== op.eu && (m.topo ?? 99999) <= topo();
  const normais = (): Cargo[] => cargos.filter((c) => c.todos !== true);
  const cargoDe = (id: string): Cargo | undefined => cargos.find((c) => c.id === id);

  const pararCargos = ouvirCargos(
    op.groupId,
    (lista) => {
      cargos = lista;
      carregou = true;
      // O cargo em edição foi apagado (por outra pessoa/aba): volta para a lista.
      if (tela.tipo === 'editar' && cargoDe(tela.id) === undefined) {
        tela = { tipo: 'lista' };
        rascunho = salvoDoRascunho = null;
      }
      // Chegou a versão nova do cargo em edição e eu não mexi nele: acompanha.
      if (tela.tipo === 'editar' && rascunho !== null && salvoDoRascunho !== null && mesmos(rascunho, salvoDoRascunho)) {
        const c = cargoDe(tela.id);
        if (c !== undefined) {
          rascunho = campos(c);
          salvoDoRascunho = campos(c);
        }
      }
      op.redesenhar();
    },
    (e) => {
      if (!isPermissionDenied(e)) console.error('[cargos]', e);
    },
  );
  const pararMembros = subscribeGroupMembers(
    op.groupId,
    (lista) => {
      membrosCrus = lista;
      op.redesenhar();
    },
    (e) => {
      if (!isPermissionDenied(e)) console.error('[cargos membros]', e);
    },
  );

  function sujo(): boolean {
    return rascunho !== null && salvoDoRascunho !== null && !mesmos(rascunho, salvoDoRascunho);
  }

  function irPara(nova: Tela): void {
    if (sujo()) {
      op.piscar();
      return;
    }
    tela = nova;
    if (nova.tipo === 'editar') {
      const c = cargoDe(nova.id);
      rascunho = c === undefined ? null : campos(c);
      salvoDoRascunho = c === undefined ? null : campos(c);
      pontaAtiva = 'a';
      buscaPermissao = '';
      buscaMembro = '';
    } else {
      rascunho = salvoDoRascunho = null;
    }
    op.redesenhar();
  }

  function falhou(e: unknown, texto: string): void {
    showToast(textoDoErro(e, texto));
  }

  /* --- ENTRADA (1.0) ---------------------------------------------------------- */

  /** Um interruptor por cargo. Grava na hora, como dar e tirar cargo. */
  function entrada(): HTMLElement {
    // O Membro não entra aqui: todo mundo que entra já recebe.
    const linhas = normais().filter((c) => c.entrada !== true).map((c) => {
      const pode_ = podeSerLivre(c);
      const ligado = pode_ && c.livre === true;
      const nome = el('strong', {}, [c.nome]);
      if (c.cor !== null) corDoCargo(nome, { insignia: { cor: c.cor, bloco: null, blocoPosicao: 0, cargos: [], dono: false } });
      const sw = interruptor(
        ligado,
        `Deixar escolher ${c.nome}`,
        (v) => {
          sw.disabled = true;
          sw.setAttribute('aria-checked', String(v));
          void liberarCargo(op.groupId, c.id, v).catch((e) => {
            falhou(e, 'Não deu para mudar esse cargo.');
            op.redesenhar();
          });
        },
        !pode_ || !podeGerenciar() || acima(c),
      );
      return el('div', { class: `servidor__liberar${pode_ ? '' : ' is-travado'}` }, [
        iconeDoCargoLivre(c),
        el('div', { class: 'servidor__texto' }, [
          nome,
          !pode_ && el('small', {}, [souDono ? 'Dá poder de moderação. Só você pode dar.' : 'Dá poder de moderação. Ninguém pega sozinho.']),
        ]),
        sw,
      ]);
    });
    return el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Cargos que a pessoa pode escolher']),
      ...(linhas.length > 0 ? linhas : [el('p', { class: 'settings__help' }, [carregou ? 'O servidor ainda não tem cargos. Crie em Pessoas → Cargos.' : 'Carregando os cargos…'])]),
    ]);
  }

  /* --- LISTA ------------------------------------------------------------------ */

  function lista(): HTMLElement[] {
    const busca = el('input', { class: 'cg-busca', type: 'search', placeholder: 'Procurar cargo', 'aria-label': 'Procurar cargo' });
    busca.value = buscaCargo;
    const criar = el('button', { class: 'cg-criar', type: 'button', hidden: !podeGerenciar() }, ['+ Criar cargo']);
    criar.addEventListener('click', () => {
      criar.disabled = true;
      void criarCargo(op.groupId)
        .then((id) => {
          // Espera o cargo chegar pela escuta e abre direto no editor.
          const abrir = (): void => {
            if (cargoDe(id) !== undefined) irPara({ tipo: 'editar', id, aba: 'aparencia' });
            else setTimeout(abrir, 100);
          };
          abrir();
        })
        .catch((e) => {
          criar.disabled = false;
          falhou(e, 'Não deu para criar o cargo.');
        });
    });

    const q = buscaCargo.trim().toLowerCase();
    const visiveis = normais().filter((c) => c.nome.toLowerCase().includes(q));
    const contagem = (id: string): number => membrosCrus.filter((m) => m.cargos?.includes(id)).length;

    const linhas = el('ul', { class: 'cg-linhas', 'aria-label': 'Cargos' });
    const dono = el('li', { class: 'cg-linha cg-linha--dono' }, [
      el('span', { class: 'cg-pega' }),
      el('span', { class: 'cg-nome' }, [
        el('span', { class: 'cg-esc', style: 'background:#c2761f' }, ['👑']),
        el('span', { class: 'cg-nome__texto' }, ['Dono']),
        el('span', { class: 'cg-tranca' }, [iconEl(lockIcon(12)), 'fixo']),
      ]),
      el('span', { class: 'cg-qtd' }, [iconEl(peopleIcon(14)), '1']),
      el('span', { class: 'cg-acoes' }),
    ]);
    if (q === '' || 'dono'.includes(q)) linhas.append(dono);
    for (const c of visiveis) {
      const esc = el('span', { class: 'cg-esc' }, [c.icone ?? '']);
      esc.style.background = c.cor === null ? 'var(--border-strong)' : corCss(c.cor);
      if (c.imagem !== undefined) esc.replaceChildren(el('img', { src: c.imagem, alt: '', draggable: 'false' }));
      const nome = el('span', { class: 'cg-nome__texto' }, [c.nome]);
      if (c.cor !== null) corDoCargo(nome, { insignia: { cor: c.cor, bloco: null, blocoPosicao: 0, cargos: [], dono: false } });
      const editar = el('button', { class: 'cg-acao', type: 'button', title: `Editar ${c.nome}`, 'aria-label': `Editar ${c.nome}` }, [iconEl(lapisIcon(15))]);
      editar.addEventListener('click', (e) => {
        e.stopPropagation();
        irPara({ tipo: 'editar', id: c.id, aba: 'aparencia' });
      });
      const apagar = el('button', { class: 'cg-acao', type: 'button', title: `Apagar ${c.nome}`, 'aria-label': `Apagar ${c.nome}` }, [iconEl(trashIcon(15))]);
      apagar.addEventListener('click', (e) => {
        e.stopPropagation();
        apagando = c.id;
        op.redesenhar();
      });
      const travada = !podeGerenciar() || acima(c);
      const acoes = travada
        ? el('span', { class: 'cg-acoes' }, [el('span', { class: 'cg-trava' }, acima(c) ? [iconEl(lockIcon(12)), 'acima do seu'] : [])])
        : apagando === c.id
          ? (() => {
              const sim = el('button', { class: 'cg-confirma cg-confirma--sim', type: 'button' }, ['Apagar']);
              const nao = el('button', { class: 'cg-confirma', type: 'button' }, ['Cancelar']);
              sim.addEventListener('click', (e) => {
                e.stopPropagation();
                sim.disabled = true;
                void apagarCargo(op.groupId, c.id)
                  .then(() => showToast(`Cargo ${c.nome} apagado.`))
                  .catch((erro) => falhou(erro, 'Não deu para apagar o cargo.'))
                  .finally(() => {
                    apagando = null;
                    op.redesenhar();
                  });
              });
              nao.addEventListener('click', (e) => {
                e.stopPropagation();
                apagando = null;
                op.redesenhar();
              });
              return el('span', { class: 'cg-acoes cg-acoes--confirma' }, [el('span', { class: 'cg-pergunta' }, ['Apagar?']), sim, nao]);
            })()
          : el('span', { class: 'cg-acoes' }, c.entrada === true ? [editar] : [editar, apagar]);
      const linha = el('li', { class: 'cg-linha', 'data-sort-id': c.id, tabindex: 0 }, [
        el('span', { class: 'cg-pega', title: travada ? '' : 'Arraste para mudar a ordem', 'aria-hidden': 'true' }, [travada ? '' : '⋮⋮']),
        el('span', { class: 'cg-nome' }, [esc, nome, c.entrada === true ? el('span', { class: 'cg-tranca', title: 'Quem entra no servidor recebe este cargo' }, ['ao entrar']) : null]),
        el('span', { class: 'cg-qtd' }, [iconEl(peopleIcon(14)), String(contagem(c.id))]),
        acoes,
      ]);
      linha.addEventListener('click', () => irPara({ tipo: 'editar', id: c.id, aba: 'aparencia' }));
      linha.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target === linha) irPara({ tipo: 'editar', id: c.id, aba: 'aparencia' });
      });
      linhas.append(linha);
    }
    if (q === '' && podeGerenciar()) {
      enableDragSort({
        container: linhas,
        itemSelector: 'li[data-sort-id]',
        handleSelector: '.cg-pega',
        axis: 'y',
        onDrop: (ids) => {
          const antes = cargos;
          cargos = [...ids.map((id) => cargoDe(id)!).filter(Boolean), ...cargos.filter((c) => !ids.includes(c.id))];
          void reordenarCargos(op.groupId, ids).catch((e) => {
            cargos = antes;
            op.redesenhar();
            falhou(e, 'Não deu para mudar a ordem.');
          });
        },
      });
    }

    busca.addEventListener('input', () => {
      buscaCargo = busca.value;
      op.redesenhar();
      const nova = document.querySelector<HTMLInputElement>('.cg-busca');
      nova?.focus();
      nova?.setSelectionRange(nova.value.length, nova.value.length);
    });

    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Cargos']),
        el('p', { class: 'settings__subtitle' }, [
          'Crie cargos com o nome que quiser e escolha, uma por uma, o que cada cargo pode fazer. A ordem importa: quem tem cargo mais alto manda em quem está embaixo. Arraste para mudar.',
        ]),
      ]),
      el('div', { class: 'cg-barra' }, [busca, criar]),
      el('div', { class: 'cg-tabela' }, [
        el('div', { class: 'cg-cab', 'aria-hidden': 'true' }, [
          el('span', {}),
          el('span', {}, [`Cargos — ${normais().length + 1}`]),
          el('span', {}, ['Membros']),
          el('span', {}),
        ]),
        linhas,
        !carregou && el('p', { class: 'settings__help' }, ['Carregando os cargos…']),
      ]),
    ];
  }

  /* --- EDITOR ----------------------------------------------------------------- */

  function listaLateral(atual: string): HTMLElement {
    const voltar = el('button', { class: 'cg-lado__voltar', type: 'button' }, ['‹ Voltar']);
    voltar.addEventListener('click', () => irPara({ tipo: 'lista' }));
    const mais = el('button', { class: 'cg-lado__mais', type: 'button', title: 'Criar cargo', 'aria-label': 'Criar cargo', hidden: !podeGerenciar() }, ['+']);
    mais.addEventListener('click', () => {
      if (sujo()) {
        op.piscar();
        return;
      }
      void criarCargo(op.groupId)
        .then((id) => {
          const abrir = (): void => {
            if (cargoDe(id) !== undefined) irPara({ tipo: 'editar', id, aba: 'aparencia' });
            else setTimeout(abrir, 100);
          };
          abrir();
        })
        .catch((e) => falhou(e, 'Não deu para criar o cargo.'));
    });
    const itens = [
      el('div', { class: 'cg-lado__item cg-lado__item--dono', 'aria-disabled': 'true' }, [
        el('span', { class: 'cg-bola', style: 'background:#c2761f' }),
        'Dono',
        el('span', { class: 'cg-lado__cad', 'aria-hidden': 'true' }, [iconEl(lockIcon(12))]),
      ]),
      ...normais().map((c) => {
        const b = el('button', { class: `cg-lado__item${c.id === atual ? ' is-on' : ''}`, type: 'button', 'aria-current': c.id === atual ? 'true' : undefined }, [
          bolinhaDoCargo(c),
          el('span', { class: 'cg-lado__nome' }, [c.id === atual && rascunho !== null ? rascunho.nome.trim() || 'cargo' : c.nome]),
        ]);
        b.addEventListener('click', () => irPara({ tipo: 'editar', id: c.id, aba: tela.tipo === 'editar' ? tela.aba : 'aparencia' }));
        return b;
      }),
    ];
    return el('nav', { class: 'cg-lado', 'aria-label': 'Cargos' }, [el('div', { class: 'cg-lado__topo' }, [voltar, mais]), ...itens]);
  }

  function editor(t: Extract<Tela, { tipo: 'editar' }>): HTMLElement[] {
    const c = cargoDe(t.id);
    if (c === undefined || rascunho === null) return lista();
    const aba: Aba = t.aba;
    const qtd = membrosCrus.filter((m) => m.cargos?.includes(c.id)).length;

    const abas = el('div', { class: 'cg-abas', role: 'tablist' }, (
      [['aparencia', 'Aparência'], ['permissoes', 'Permissões'], ['membros', `Membros (${qtd})`]] as const
    ).map(([id, nome]) => {
      const b = el('button', { class: `cg-aba${aba === id ? ' is-on' : ''}`, type: 'button', role: 'tab', 'aria-selected': String(aba === id) }, [nome]);
      b.addEventListener('click', () => {
        tela = { tipo: 'editar', id: c.id, aba: id };
        op.redesenhar();
      });
      return b;
    }));

    const nomeNoTopo = rascunho.nome.trim() || 'cargo';
    const voltarCel = el('button', { class: 'cg-dir__voltar', type: 'button' }, ['‹ Cargos']);
    voltarCel.addEventListener('click', () => irPara({ tipo: 'lista' }));
    const verComoBotao = el('button', { class: 'cg-ver', type: 'button', hidden: !podeGerenciar() }, [iconEl(eyeIcon(16)), 'Ver o servidor como este cargo']);
    verComoBotao.addEventListener('click', () => {
      if (sujo()) {
        op.piscar();
        return;
      }
      op.aoVerComo(c.id);
    });
    const topoEl = el('div', { class: 'cg-dir__topo' }, [
      voltarCel,
      el('h2', { class: 'cg-dir__titulo' }, ['Editar cargo — ', el('b', {}, [nomeNoTopo])]),
      verComoBotao,
    ]);

    const soLer = !podeGerenciar() || acima(c);
    const corpo = aba === 'aparencia' ? aparencia(c) : aba === 'permissoes' ? permissoes(c) : membrosDoCargo(c);
    const aviso = soLer && aba !== 'membros'
      ? el('p', { class: 'cg-so-ler-aviso' }, [
          !podeGerenciar() ? 'Você pode ver este cargo, mas não tem a permissão "Gerenciar cargos".' : 'Este cargo está no seu nível ou acima: só dá para ver.',
        ])
      : null;
    return [
      el('div', { class: 'cg-ed' }, [
        listaLateral(c.id),
        el('div', { class: `cg-dir${soLer ? ' cg-so-ler' : ''}` }, [topoEl, abas, ...(aviso === null ? [] : [aviso]), ...corpo]),
      ]),
    ];
  }

  function aparencia(c: Cargo): HTMLElement[] {
    const r = rascunho!;
    const nome = el('input', { id: 'cargo-nome', class: 'settings__input cg-input', type: 'text', maxlength: MAX_NOME_DO_CARGO, autocomplete: 'off' });
    nome.value = r.nome;
    const aviso = el('p', { class: 'settings__help', id: 'cargo-nome-aviso' }, ['Obrigatório. Qualquer nome.']);
    nome.addEventListener('input', () => {
      r.nome = nome.value;
      const vazio = nome.value.trim() === '';
      aviso.dataset['tom'] = vazio ? 'erro' : '';
      aviso.textContent = vazio ? 'O cargo precisa de um nome.' : 'Obrigatório. Qualquer nome.';
      atualizarPrevia();
      op.mudou();
      const titulo = document.querySelector('.cg-dir__titulo b');
      if (titulo !== null) titulo.textContent = nome.value.trim() || 'cargo';
    });

    // Cor: sem cor / sólida / degradê
    const tipo: 'sem' | 'solida' | 'degrade' = r.cor === null ? 'sem' : r.cor.b === undefined ? 'solida' : 'degrade';
    const seg = el('div', { class: 'cg-seg', role: 'radiogroup', 'aria-label': 'Tipo de cor' }, (
      [['sem', 'Sem cor'], ['solida', 'Sólida'], ['degrade', 'Degradê']] as const
    ).map(([id, rotulo]) => {
      const b = el('button', { class: `cg-seg__op${tipo === id ? ' is-on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(tipo === id) }, [rotulo]);
      b.addEventListener('click', () => {
        const base = r.cor?.a ?? CORES[2]!;
        r.cor = id === 'sem' ? null : id === 'solida' ? { a: base } : { a: base, b: r.cor?.b ?? '#5cd6b0' };
        pontaAtiva = 'a';
        op.redesenhar();
      });
      return b;
    }));
    const escolherCor = (hex: string): void => {
      if (r.cor === null) r.cor = { a: hex };
      else if (r.cor.b !== undefined && pontaAtiva === 'b') r.cor = { a: r.cor.a, b: hex };
      else r.cor = r.cor.b === undefined ? { a: hex } : { a: hex, b: r.cor.b };
      op.redesenhar();
    };
    const atualDaPonta = r.cor === null ? '' : pontaAtiva === 'b' && r.cor.b !== undefined ? r.cor.b : r.cor.a;
    const cores = el('div', { class: 'cg-cores', role: 'radiogroup', 'aria-label': 'Cor do cargo' }, [
      ...CORES.map((hex) => {
        const b = el('button', { class: `cg-cor${atualDaPonta === hex ? ' is-on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(atualDaPonta === hex), 'aria-label': hex, title: hex });
        b.style.background = hex;
        b.addEventListener('click', () => escolherCor(hex));
        return b;
      }),
      (() => {
        const livre = el('input', { class: 'cg-cor-livre', type: 'color', value: atualDaPonta || '#7b3fe4', title: 'Outra cor', 'aria-label': 'Outra cor' });
        livre.addEventListener('change', () => escolherCor(livre.value.toLowerCase()));
        return el('label', { class: 'cg-cor cg-cor--mais', title: 'Outra cor' }, ['+', livre]);
      })(),
    ]);
    const degrade =
      r.cor?.b !== undefined
        ? (() => {
            const ponta = (qual: 'a' | 'b'): HTMLElement => {
              const b = el('button', { class: `cg-ponta${pontaAtiva === qual ? ' is-on' : ''}`, type: 'button', 'aria-label': qual === 'a' ? 'Cor do começo' : 'Cor do fim', 'aria-pressed': String(pontaAtiva === qual) });
              b.style.background = qual === 'a' ? r.cor!.a : r.cor!.b!;
              b.addEventListener('click', () => {
                pontaAtiva = qual;
                op.redesenhar();
              });
              return b;
            };
            const barra = el('span', { class: 'cg-degrade__barra' });
            barra.style.background = corCss(r.cor);
            return el('div', { class: 'cg-degrade' }, [ponta('a'), barra, ponta('b')]);
          })()
        : null;

    // Ícone
    const grande = el('span', { class: 'cg-icone-grande' }, [
      r.imagem !== undefined ? el('img', { src: r.imagem, alt: '' }) : (r.icone ?? '—'),
    ]);
    const emojis = el('div', { class: 'cg-emojis', role: 'group', 'aria-label': 'Emoji do cargo' }, EMOJIS.map((e) => {
      const b = el('button', { class: `cg-emoji${r.icone === e && r.imagem === undefined ? ' is-on' : ''}`, type: 'button', 'aria-label': e }, [e]);
      b.addEventListener('click', () => {
        r.icone = e;
        delete r.imagem;
        op.redesenhar();
      });
      return b;
    }));
    const outro = el('input', { class: 'settings__input cg-emoji-livre', type: 'text', maxlength: 8, placeholder: 'Outro emoji', 'aria-label': 'Outro emoji' });
    outro.addEventListener('change', () => {
      const v = outro.value.trim();
      if (v === '') return;
      r.icone = [...v].slice(0, 2).join('');
      delete r.imagem;
      op.redesenhar();
    });
    const arquivo = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', hidden: true });
    const enviar = el('button', { class: 'cg-botao', type: 'button' }, ['Enviar imagem']);
    enviar.addEventListener('click', () => arquivo.click());
    arquivo.addEventListener('change', () => {
      const f = arquivo.files?.[0];
      if (f === undefined) return;
      void imagemPequena(f)
        .then((url) => {
          r.imagem = url;
          op.redesenhar();
        })
        .catch(() => showToast('Não deu para usar essa imagem.'));
    });
    const tirar = el('button', { class: 'cg-link', type: 'button' }, ['Tirar ícone']);
    tirar.addEventListener('click', () => {
      delete r.icone;
      delete r.imagem;
      op.redesenhar();
    });

    const opcao = (titulo: string, desc: string, valor: boolean, mudar: (v: boolean) => void): HTMLElement =>
      el('div', { class: 'cg-perm' }, [
        el('span', { class: 'cg-perm__texto' }, [el('b', {}, [titulo]), el('small', {}, [desc])]),
        interruptor(valor, titulo, (v) => {
          mudar(v);
          op.redesenhar();
        }),
      ]);

    const form = el('div', { class: 'cg-form' }, [
      el('div', { class: 'cg-campo' }, [el('label', { class: 'cg-rotulo', for: 'cargo-nome' }, ['Nome do cargo']), nome, aviso]),
      el('div', { class: 'cg-campo' }, [el('span', { class: 'cg-rotulo' }, ['Cor']), seg, r.cor !== null && cores, degrade]),
      el('div', { class: 'cg-campo' }, [
        el('span', { class: 'cg-rotulo' }, ['Ícone do cargo']),
        el('div', { class: 'cg-icone-linha' }, [grande, el('div', { class: 'cg-icone-botoes' }, [emojis, el('div', { class: 'cg-icone-mais' }, [outro, enviar, arquivo, tirar])])]),
      ]),
      el('div', {}, [
        opcao('Mostrar separado na lista de membros', `Quem tem este cargo aparece num bloco próprio (${(r.nome.trim() || 'cargo').toUpperCase()} — N).`, r.separado, (v) => (r.separado = v)),
        opcao(`Qualquer um pode mencionar @${r.nome.trim() || 'cargo'}`, 'Sem isso, só quem tem a permissão "Mencionar qualquer cargo" consegue.', r.mencionavel, (v) => (r.mencionavel = v)),
      ]),
    ]);
    const previa = el('div', { class: 'cg-previa', 'aria-label': 'Prévia' });
    function atualizarPrevia(): void {
      previa.replaceChildren(...conteudoDaPrevia(c));
    }
    atualizarPrevia();
    return [el('div', { class: 'cg-2col' }, [form, previa])];
  }

  /** Como fica: a lista de membros e uma mensagem, com o rascunho aplicado. */
  function conteudoDaPrevia(c: Cargo): HTMLElement[] {
    const r = rascunho!;
    const falso: Cargo = { ...c, ...r, nome: r.nome.trim() || 'cargo' } as Cargo;
    if (r.icone === undefined) delete falso.icone;
    if (r.imagem === undefined) delete falso.imagem;
    const outros = cargos.map((x) => (x.id === c.id ? falso : x));
    const comEle = membros()
      .filter((m) => m.cargos?.includes(c.id))
      .slice(0, 3)
      .map((m) => comInsignias([m], outros, op.ownerId)[0]!);
    const exemplo: Member[] = comEle.length > 0 ? comEle : comInsignias([{ id: 'exemplo', displayName: 'Alguém', initials: 'AL', status: 'online', cargos: [c.id] }], outros, op.ownerId);
    const pessoa = (m: Member): HTMLElement =>
      el('span', { class: 'cg-previa__pessoa' }, [
        avatarEl(m.initials, 'md', '', m.photo, m.id),
        corDoCargo(el('span', { class: 'cg-previa__nome' }, [m.displayName]), m),
        iconeDoCargo(m),
      ]);
    const p = exemplo[0]!;
    return [
      el('span', { class: 'cg-rotulo' }, ['Prévia']),
      el('div', { class: 'cg-previa__caixa' }, [
        r.separado ? el('span', { class: 'cg-previa__bloco' }, [`${falso.nome} — ${exemplo.length}`]) : el('span', { class: 'cg-previa__bloco' }, ['Membros']),
        ...exemplo.map(pessoa),
      ]),
      el('div', { class: 'cg-previa__caixa' }, [
        el('div', { class: 'cg-previa__msg' }, [
          avatarEl(p.initials, 'md', '', p.photo, p.id),
          el('div', {}, [
            el('span', { class: 'cg-previa__meta' }, [corDoCargo(el('span', { class: 'cg-previa__nome' }, [p.displayName]), p), iconeDoCargo(p), el('small', {}, ['21:40'])]),
            el('div', { class: 'cg-previa__balao' }, ['bora pro servidor hoje?']),
          ]),
        ]),
      ]),
    ];
  }

  function permissoes(c: Cargo): HTMLElement[] {
    const r = rascunho!;
    const ligadas = new Set(r.permissoes);
    const minhas = minhasPermissoes(ctx(), op.eu);
    const livre = souDono || minhas.has('administrador');
    // Ninguém dá a um cargo o que não tem (desligar sempre pode).
    const possoLigar = (ids: string[]): boolean => livre || ids.every((id) => minhas.has(id) || ligadas.has(id));
    const mudar = (novas: string[]): void => {
      r.permissoes = novas;
      op.redesenhar();
    };
    const busca = el('input', { class: 'cg-busca cg-busca--perm', type: 'search', placeholder: `Procurar entre as ${TODAS_AS_PERMISSOES.length} permissões`, 'aria-label': 'Procurar permissão' });
    busca.value = buscaPermissao;
    const desligar = el('button', { class: 'cg-link', type: 'button' }, ['Desligar todas']);
    desligar.addEventListener('click', () => mudar([]));
    const q = buscaPermissao.trim().toLowerCase();
    const achou = (p: Permissao): boolean => q === '' || p.nome.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q);

    // 1.0 PREDEFINIÇÕES: marcada só enquanto as permissões são exatamente as dela.
    const predefinicao = (nome: string, desc: string, ids: string[]): HTMLElement => {
      const marcada = ligadas.size === ids.length && ids.every((id) => ligadas.has(id));
      const pode_ = possoLigar(ids);
      const b = el('button', { class: 'cg-pre', type: 'button', role: 'radio', 'aria-checked': String(marcada), disabled: !pode_, title: pode_ ? '' : 'Ela tem permissões que você não tem, então não pode dar.' }, [
        el('span', { class: 'cg-radio', 'aria-hidden': 'true' }),
        el('span', {}, [el('b', {}, [nome]), el('small', {}, [desc])]),
      ]);
      b.addEventListener('click', () => mudar([...ids]));
      return b;
    };

    const linha = (p: Permissao): HTMLElement => {
      const semEla = !possoLigar([p.id]);
      const sw = interruptor(ligadas.has(p.id), p.nome, (v) => mudar(v ? [...ligadas, p.id] : [...ligadas].filter((x) => x !== p.id)), semEla);
      if (semEla) sw.title = 'Você não tem esta permissão, então não pode dar.';
      return el('div', { class: 'cg-perm' }, [
        el('span', { class: 'cg-perm__texto' }, [
          el('b', {}, [p.nome, p.futura !== undefined ? el('span', { class: 'cg-futura' }, [`chega com ${p.futura}`]) : null]),
          el('small', {}, [p.desc]),
          p.aviso !== undefined ? el('small', { class: 'cg-perm__aviso' }, [p.aviso]) : null,
        ]),
        sw,
      ]);
    };

    const secoes = SECOES_DE_PERMISSOES.map((s) => {
      const itens = s.itens.filter(achou);
      if (itens.length === 0) return null;
      const ids = s.itens.map((p) => p.id);
      const todas = ids.every((id) => ligadas.has(id));
      // Procurando, a categoria aparece pela metade: sem o "Ativar todas".
      const ativar =
        q !== ''
          ? []
          : [
              el('span', { class: 'cg-secao__todas', 'aria-hidden': 'true' }, ['Ativar todas']),
              interruptor(todas, `Ativar todas: ${s.nome}`, (v) => mudar(v ? [...new Set([...ligadas, ...ids])] : [...ligadas].filter((x) => !ids.includes(x))), !todas && !possoLigar(ids)),
            ];
      return el('section', { class: 'cg-secao' }, [el('div', { class: 'cg-secao__cab' }, [el('h3', { class: 'cg-rotulo' }, [s.nome]), ...ativar]), ...itens.map(linha)]);
    });
    // O Membro é de todo mundo: nele não existe "Acesso total".
    const total = c.entrada !== true && achou(ACESSO_TOTAL) ? el('div', { class: 'cg-total' }, [linha(ACESSO_TOTAL)]) : null;
    busca.addEventListener('input', () => {
      buscaPermissao = busca.value;
      op.redesenhar();
      const nova = document.querySelector<HTMLInputElement>('.cg-busca--perm');
      nova?.focus();
      nova?.setSelectionRange(nova.value.length, nova.value.length);
    });
    return [
      ...(q !== ''
        ? []
        : [
            el('h3', { class: 'cg-rotulo' }, ['Predefinições']),
            el('div', { class: 'cg-pres', role: 'radiogroup', 'aria-label': 'Predefinições' }, [
              predefinicao('Usuário Normal', 'Conversar, mandar mídia, entrar em call, câmera e tela.', PERMISSOES_DO_TODOS),
              predefinicao('Administrador', 'Tudo do Usuário Normal, mais cuidar das pessoas, do chat e das calls.', PERMISSOES_DO_ADMINISTRADOR),
            ]),
          ]),
      el('div', { class: 'cg-pbarra' }, [busca, desligar]),
      ...secoes.filter((s): s is HTMLElement => s !== null),
      total,
      total === null && secoes.every((s) => s === null) ? el('p', { class: 'settings__help' }, ['Nenhuma permissão com esse nome.']) : null,
    ].filter((x): x is HTMLElement => x !== null);
  }

  function membrosDoCargo(c: Cargo): HTMLElement[] {
    const busca = el('input', { class: 'cg-busca cg-busca--membro', type: 'search', placeholder: 'Procurar membro', 'aria-label': 'Procurar membro' });
    busca.value = buscaMembro;
    busca.addEventListener('input', () => {
      buscaMembro = busca.value;
      op.redesenhar();
      const nova = document.querySelector<HTMLInputElement>('.cg-busca--membro');
      nova?.focus();
      nova?.setSelectionRange(nova.value.length, nova.value.length);
    });
    const q = buscaMembro.trim().toLowerCase();
    const todos = membros().filter((m) => m.displayName.toLowerCase().includes(q));
    const com = todos.filter((m) => m.cargos?.includes(c.id));
    const sem = todos.filter((m) => !m.cargos?.includes(c.id));
    const linha = (m: Member, tem: boolean): HTMLElement => {
      const preso = !podeDar() || acima(c) || pessoaAcima(m);
      const b = el('button', { class: 'cg-membro__botao', type: 'button', disabled: preso, title: preso ? 'Sem permissão para isso (ou a pessoa/cargo está no seu nível ou acima).' : '' }, [tem ? 'Tirar' : 'Dar']);
      b.addEventListener('click', () => {
        b.disabled = true;
        void darCargo(op.groupId, m.id, c.id, !tem).catch((e) => {
          b.disabled = false;
          falhou(e, 'Não deu para mudar o cargo.');
        });
      });
      return el('div', { class: 'cg-membro' }, [
        avatarEl(m.initials, 'md', '', m.photo, m.id),
        el('span', { class: 'cg-membro__nome' }, [corDoCargo(el('span', {}, [m.displayName]), m), iconeDoCargo(m)]),
        b,
      ]);
    };
    return [
      busca,
      el('h3', { class: 'cg-rotulo' }, [`Com este cargo — ${com.length}`]),
      ...(com.length === 0 ? [el('p', { class: 'settings__help' }, ['Ninguém ainda.'])] : com.map((m) => linha(m, true))),
      el('h3', { class: 'cg-rotulo' }, [`Dar para — ${sem.length}`]),
      ...sem.map((m) => linha(m, false)),
    ];
  }

  /** 1.0: a moderação escolhe onde a pessoa aparece na lista (com 2+ cargos separados). */
  function ondeDaPessoa(m: Member): HTMLElement | null {
    const separados = normais().filter((c) => c.separado && m.cargos?.includes(c.id));
    if (separados.length < 2 || m.id === op.ownerId || !podeDar() || pessoaAcima(m) || (m.id === op.eu && !souDono)) return null;
    return ondeAparece({
      titulo: `Onde ${m.displayName} aparece na lista de membros?`,
      sub: 'No Automático, vale o cargo mais alto ou o que a pessoa escolheu.',
      cargos: separados,
      automatico: true,
      escolhido: separados.find((c) => c.id === m.naLista)?.id ?? '',
      aoEscolher: (id) =>
        void escolherNaLista(op.groupId, m.id, id).catch((e) => {
          falhou(e, 'Não deu para mudar onde a pessoa aparece.');
          op.redesenhar();
        }),
    });
  }

  /* --- MEMBROS (seção do menu) ------------------------------------------------ */

  function secaoMembros(): HTMLElement[] {
    const busca = el('input', { class: 'cg-busca cg-busca--membros', type: 'search', placeholder: 'Procurar membro', 'aria-label': 'Procurar membro' });
    busca.value = buscaMembro;
    busca.addEventListener('input', () => {
      buscaMembro = busca.value;
      op.redesenhar();
      const nova = document.querySelector<HTMLInputElement>('.cg-busca--membros');
      nova?.focus();
      nova?.setSelectionRange(nova.value.length, nova.value.length);
    });
    // O cargo do filtro foi apagado: volta para "Todos".
    if (filtroCargo !== '' && cargoDe(filtroCargo) === undefined) filtroCargo = '';
    const filtro = (valor: string, nome: string, cargo?: Cargo): HTMLElement => {
      const b = el('button', { class: 'cg-filtro', type: 'button', 'aria-pressed': String(filtroCargo === valor) }, [cargo === undefined ? null : bolinhaDoCargo(cargo), el('span', {}, [nome])]);
      b.addEventListener('click', () => {
        filtroCargo = valor;
        op.redesenhar();
        document.querySelector<HTMLElement>(`.cg-filtros [data-valor="${valor}"]`)?.focus();
      });
      b.dataset['valor'] = valor;
      return b;
    };
    const q = buscaMembro.trim().toLowerCase();
    const lista = membros()
      .filter((m) => m.displayName.toLowerCase().includes(q))
      .filter((m) => filtroCargo === '' || m.cargos?.includes(filtroCargo) === true)
      .sort((a, b) => (a.insignia?.blocoPosicao ?? 99999) - (b.insignia?.blocoPosicao ?? 99999) || a.displayName.localeCompare(b.displayName, 'pt-BR'));
    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Membros']),
        el('p', { class: 'settings__subtitle' }, [`${membrosCrus.length} ${membrosCrus.length === 1 ? 'pessoa' : 'pessoas'} no servidor. Escolha uma pessoa para mudar os cargos, o apelido ou moderar.`]),
      ]),
      busca,
      el('div', { class: 'cg-filtros', role: 'group', 'aria-label': 'Filtrar por cargo' }, [
        filtro('', 'Todos'),
        ...normais().map((c) => filtro(c.id, c.nome, c)),
      ]),
      lista.length === 0
        ? el('p', { class: 'settings__help' }, ['Ninguém com isso.'])
        : el('ul', { class: 'cg-mlista', 'aria-label': 'Membros' }, lista.map((m) => {
            const abrir = el('button', { class: 'cg-mlinha__abrir', type: 'button', 'aria-label': `Abrir ${m.displayName}` }, [
              avatarEl(m.initials, 'md', '', m.photo, m.id),
              el('span', { class: 'cg-mlinha__quem' }, [
                el('span', { class: 'cg-mlinha__nome' }, [corDoCargo(el('span', {}, [m.displayName]), m), iconeDoCargo(m)]),
                el('small', {}, [subDaPessoa(m)]),
              ]),
              chipsDeCargos({ membro: m, cargos: normais(), podeEditar: false, aoDar: async () => undefined }),
              iconEl(chevronDownIcon(16), 'cg-mlinha__seta'),
            ]);
            abrir.addEventListener('click', () => abrirPessoa(m.id));
            return el('li', { class: 'cg-mlinha' }, [abrir]);
          })),
    ];
  }

  function emCastigo(m: Member): boolean {
    return m.castigoAte !== undefined && Date.parse(m.castigoAte) > Date.now();
  }

  function subDaPessoa(m: Member): string {
    if (m.id === op.ownerId) return 'Dono do servidor';
    if (emCastigo(m)) return `De castigo até ${hora(m.castigoAte ?? '')}`;
    return m.entrouEm !== undefined ? `Entrou em ${dataCurta(m.entrouEm)}` : '';
  }

  /**
   * 1.0: o PAINEL DA PESSOA (clicar na lista de Membros): cargos, onde
   * aparece e, embaixo, o que eu posso fazer com ela. Só aparece o que a
   * minha permissão deixa; o carteiro confere de novo ao gravar.
   */
  function abrirPessoa(id: string): void {
    const m = membros().find((x) => x.id === id);
    if (m === undefined) return;
    const c = ctx();
    const souEla = m.id === op.eu;
    const abaixo = m.id !== op.ownerId && (souDono || (m.topo ?? 99999) > topo());
    let controle: ModalController | null = null;
    const linha = (icone: string, titulo: string, texto: string, rotulo: string, acao: AcaoDoMembro, perigo = false): HTMLElement => {
      const b = el('button', { class: `cg-pacao__botao${perigo ? ' cg-pacao__botao--perigo' : ''}`, type: 'button' }, [rotulo]);
      b.addEventListener('click', () => {
        controle?.close();
        op.aoModerar?.(m.id, acao);
      });
      return el('div', { class: 'cg-pacao' }, [
        iconEl(icone, 'cg-pacao__icone'),
        el('span', { class: 'cg-pacao__txt' }, [el('b', {}, [titulo]), el('small', {}, [texto])]),
        b,
      ]);
    };
    const comuns: HTMLElement[] = [];
    const perigosas: HTMLElement[] = [];
    if (op.aoModerar !== undefined) {
      if (souEla ? pode(c, op.eu, 'apelido-proprio') : abaixo && pode(c, op.eu, 'apelido-outros')) {
        comuns.push(linha(lapisIcon(18), 'Apelido', m.apelido !== undefined && m.apelido !== '' ? `Agora: ${m.apelido}` : 'Sem apelido neste servidor.', 'Mudar', 'apelido'));
      }
      if (!souEla && abaixo && emCastigo(m) && pode(c, op.eu, 'tirar-castigo')) {
        comuns.push(linha(alertIcon(18), 'De castigo', `Até ${hora(m.castigoAte ?? '')}.`, 'Tirar castigo', 'tirar-castigo'));
      }
      if (!souEla && abaixo && !emCastigo(m) && pode(c, op.eu, 'castigo')) {
        comuns.push(linha(alertIcon(18), 'Castigo', 'Fica sem escrever e sem falar por um tempo.', 'Pôr de castigo', 'castigo'));
      }
      if (!souEla && abaixo && pode(c, op.eu, 'expulsar')) {
        perigosas.push(linha(logoutIcon(18), 'Expulsar', 'Sai do servidor e pode voltar com um convite.', 'Expulsar', 'expulsar', true));
      }
      if (!souEla && abaixo && pode(c, op.eu, 'banir')) {
        perigosas.push(linha(shieldIcon(18), 'Banir', 'Sai e não volta pelo convite até ser desbanida.', 'Banir', 'banir', true));
      }
    }
    const mexeNosCargos = podeDar() && !pessoaAcima(m);
    const corpo = el('div', { class: 'cg-pessoa' }, [
      el('div', { class: 'cg-pessoa__topo' }, [
        avatarEl(m.initials, 'lg', '', m.photo, m.id),
        el('span', { class: 'cg-pessoa__quem' }, [
          el('span', { class: 'cg-pessoa__nome' }, [corDoCargo(el('span', {}, [m.displayName]), m), iconeDoCargo(m)]),
          el('small', {}, [subDaPessoa(m)]),
        ]),
      ]),
      el('h3', { class: 'cg-rotulo' }, ['Cargos']),
      chipsDeCargos({
        membro: m,
        cargos: normais(),
        podeEditar: mexeNosCargos,
        travado: acima,
        aoDar: (cargoId, dar) => darCargo(op.groupId, m.id, cargoId, dar).catch((e) => {
          falhou(e, 'Não deu para mudar o cargo.');
          throw e;
        }),
      }),
      podeDar() && !mexeNosCargos ? el('p', { class: 'settings__help' }, ['Ela está no seu nível ou acima: só dá para ver.']) : null,
      ondeDaPessoa(m),
      comuns.length > 0 ? el('h3', { class: 'cg-rotulo' }, ['Moderação']) : null,
      comuns.length > 0 ? el('div', { class: 'cg-pacoes' }, comuns) : null,
      perigosas.length > 0 ? el('div', { class: 'cg-pacoes cg-pacoes--perigo' }, perigosas) : null,
    ].filter((x): x is HTMLElement => x !== null));
    controle = openModal({ title: 'Membro', body: corpo, confirmLabel: 'Fechar' });
  }

  /* --- REGISTRO e BANIDOS (etapa 4) — a escuta liga na primeira vez que abre --- */

  let linhasDoRegistro: LinhaDoRegistro[] | null = null;
  let pararRegistro: (() => void) | null = null;
  let listaDeBanidos: Banido[] | null = null;
  let pararBanidos: (() => void) | null = null;
  let buscaRegistro = '';
  const nomeDe = (uid: string, guardado: string): string =>
    membrosCrus.find((m) => m.id === uid)?.displayName ?? (guardado || 'Alguém');

  function secaoRegistro(): HTMLElement[] {
    if (pararRegistro === null) {
      pararRegistro = ouvirRegistro(
        op.groupId,
        (l) => {
          linhasDoRegistro = l;
          op.redesenhar();
        },
        (e) => {
          if (!isPermissionDenied(e)) console.error('[registro]', e);
          linhasDoRegistro = [];
          op.redesenhar();
        },
      );
    }
    const busca = el('input', { class: 'cg-busca cg-busca--registro', type: 'search', placeholder: 'Procurar por pessoa ou ação', 'aria-label': 'Procurar no registro' });
    busca.value = buscaRegistro;
    busca.addEventListener('input', () => {
      buscaRegistro = busca.value;
      op.redesenhar();
      const nova = document.querySelector<HTMLInputElement>('.cg-busca--registro');
      nova?.focus();
      nova?.setSelectionRange(nova.value.length, nova.value.length);
    });
    const q = buscaRegistro.trim().toLowerCase();
    const linhas = (linhasDoRegistro ?? []).filter((r) => {
      const t = `${nomeDe(r.quem, r.quemNome)} ${r.acao} ${nomeDe(r.alvo, r.alvoNome)} ${r.detalhe}`.toLowerCase();
      return q === '' || t.includes(q);
    });
    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Registro']),
        el('p', { class: 'settings__subtitle' }, ['Quem fez o quê no servidor: cargos, permissões, castigos, expulsões e banimentos. As últimas 200 ações.']),
      ]),
      busca,
      linhasDoRegistro === null
        ? el('p', { class: 'settings__help' }, ['Carregando…'])
        : linhas.length === 0
          ? el('p', { class: 'settings__help' }, [q === '' ? 'Nada registrado ainda.' : 'Nada com isso.'])
          : el('ul', { class: 'rg-lista', 'aria-label': 'Registro' }, linhas.map((r) => {
              const quem = membrosCrus.find((m) => m.id === r.quem);
              const alvoPessoa = r.alvoNome !== '' || membrosCrus.some((m) => m.id === r.alvo);
              return el('li', { class: 'rg-linha' }, [
                avatarEl(quem?.initials ?? (r.quemNome.slice(0, 2).toUpperCase() || '?'), 'md', '', quem?.photo, r.quem),
                el('span', { class: 'rg-texto' }, [
                  el('span', {}, [
                    el('b', {}, [nomeDe(r.quem, r.quemNome)]),
                    ` ${r.acao} `,
                    alvoPessoa ? el('b', {}, [nomeDe(r.alvo, r.alvoNome)]) : null,
                    r.detalhe !== '' ? el('span', { class: 'rg-detalhe' }, [alvoPessoa ? ` · ${r.detalhe}` : r.detalhe]) : null,
                  ]),
                  el('small', {}, [dataHora(r.em)]),
                ]),
              ]);
            })),
    ];
  }

  function secaoBanidos(): HTMLElement[] {
    if (pararBanidos === null) {
      pararBanidos = ouvirBanidos(
        op.groupId,
        (l) => {
          listaDeBanidos = l;
          op.redesenhar();
        },
        (e) => {
          if (!isPermissionDenied(e)) console.error('[banidos]', e);
          listaDeBanidos = [];
          op.redesenhar();
        },
      );
    }
    const podeDesbanir = pode(ctx(), op.eu, 'desbanir');
    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Banidos']),
        el('p', { class: 'settings__subtitle' }, ['Quem foi banido não entra de novo por convite até ser desbanido.']),
      ]),
      listaDeBanidos === null
        ? el('p', { class: 'settings__help' }, ['Carregando…'])
        : listaDeBanidos.length === 0
          ? el('p', { class: 'settings__help' }, ['Ninguém banido.'])
          : el('ul', { class: 'rg-lista', 'aria-label': 'Banidos' }, listaDeBanidos.map((b) => {
              const desbanir = el('button', { class: 'cg-membro__botao', type: 'button', hidden: !podeDesbanir }, ['Desbanir']);
              desbanir.addEventListener('click', () => {
                desbanir.disabled = true;
                void desbanirPessoa(op.groupId, b.uid)
                  .then(() => showToast(`${b.nome} pode voltar pelo convite.`))
                  .catch((e) => {
                    desbanir.disabled = false;
                    falhou(e, 'Não deu para desbanir.');
                  });
              });
              return el('li', { class: 'rg-linha' }, [
                avatarEl(b.nome.slice(0, 2).toUpperCase(), 'md', '', undefined, b.uid),
                el('span', { class: 'rg-texto' }, [
                  el('b', {}, [b.nome]),
                  el('small', {}, [`Banido por ${nomeDe(b.por, '')} · ${dataHora(b.em)}${b.motivo === '' ? '' : ` · ${b.motivo}`}`]),
                ]),
                desbanir,
              ]);
            })),
    ];
  }

  /* --- COMANDOS PERSONALIZADOS (etapa 6) -------------------------------------- */

  let listaDeComandos: ComandoDoGrupo[] | null = null;
  let pararComandos: (() => void) | null = null;
  /** O comando aberto no formulário ('novo' = criando). */
  let editandoComando: string | null = null;
  /** Sobe a cada formulário aberto: a resposta de um salvar antigo não fecha o formulário novo. */
  let vezDoFormulario = 0;
  let rascunhoComando = { nome: '', descricao: '', resposta: '', cargos: [] as string[] };

  function secaoComandos(): HTMLElement[] {
    if (pararComandos === null) {
      pararComandos = ouvirComandos(
        op.groupId,
        (l) => {
          listaDeComandos = l;
          op.redesenhar();
        },
        (e) => {
          if (!isPermissionDenied(e)) console.error('[comandos]', e);
          listaDeComandos = [];
          op.redesenhar();
        },
      );
    }
    const podeCriar = pode(ctx(), op.eu, 'criar-comandos');
    const podeTodos = pode(ctx(), op.eu, 'gerenciar-comandos');
    const podeMexer = (c: ComandoDoGrupo): boolean => podeTodos || (podeCriar && c.criadoPor === op.eu);
    const abrir = (c: ComandoDoGrupo | null): void => {
      editandoComando = c === null ? 'novo' : c.id;
      vezDoFormulario += 1;
      rascunhoComando = c === null ? { nome: '', descricao: '', resposta: '', cargos: [] } : { nome: c.nome, descricao: c.descricao, resposta: c.resposta, cargos: [...c.cargos] };
      op.redesenhar();
    };
    const novo = el('button', { class: 'cg-criar', type: 'button', hidden: !podeCriar }, ['+ Criar comando']);
    novo.addEventListener('click', () => abrir(null));

    const formulario = (): HTMLElement => {
      const r = rascunhoComando;
      const nome = el('input', { id: 'cmd-nome', class: 'settings__input cg-input', type: 'text', maxlength: 32, placeholder: 'regras', autocomplete: 'off' });
      nome.value = r.nome;
      nome.addEventListener('input', () => (r.nome = nome.value.toLowerCase().replace(/[^a-z0-9-]/g, '')));
      const desc = el('input', { id: 'cmd-desc', class: 'settings__input cg-input', type: 'text', maxlength: 100, placeholder: 'Mostra as regras do servidor', autocomplete: 'off' });
      desc.value = r.descricao;
      desc.addEventListener('input', () => (r.descricao = desc.value));
      const resp = el('textarea', { id: 'cmd-resposta', class: 'settings__input settings__textarea', rows: 5, maxlength: 2000, placeholder: '1. Respeito com todo mundo…' });
      resp.value = r.resposta;
      resp.addEventListener('input', () => (r.resposta = resp.value));
      const quem = el('div', { class: 'cg-chips', role: 'group', 'aria-label': 'Quem pode usar' }, normais().map((c) => {
        const on = r.cargos.includes(c.id);
        const b = el('button', { class: `cg-chip${on ? ' is-on' : ''}`, type: 'button', 'aria-pressed': String(on) }, [bolinhaDoCargo(c), c.nome]);
        b.addEventListener('click', () => {
          r.cargos = on ? r.cargos.filter((x) => x !== c.id) : [...r.cargos, c.id];
          op.redesenhar();
        });
        return b;
      }));
      const salvar = el('button', { class: 'cg-criar', type: 'button' }, ['Salvar comando']);
      const cancelar = el('button', { class: 'cg-botao', type: 'button' }, ['Cancelar']);
      cancelar.addEventListener('click', () => {
        editandoComando = null;
        op.redesenhar();
      });
      salvar.addEventListener('click', () => {
        salvar.disabled = true;
        const id = editandoComando === 'novo' ? null : editandoComando;
        const vez = vezDoFormulario;
        void salvarComando(op.groupId, id, { nome: r.nome, descricao: r.descricao, resposta: r.resposta, cargos: r.cargos })
          .then(() => {
            showToast(`/${r.nome} salvo.`);
            // A lista pode chegar antes da resposta e a pessoa já ter aberto outro.
            if (vez !== vezDoFormulario) return;
            editandoComando = null;
            op.redesenhar();
          })
          .catch((e) => {
            salvar.disabled = false;
            falhou(e, 'Não deu para salvar o comando.');
          });
      });
      return el('div', { class: 'cmd-form' }, [
        el('div', { class: 'cg-campo' }, [el('label', { class: 'cg-rotulo', for: 'cmd-nome' }, ['Nome (o que vem depois do /)']), nome]),
        el('div', { class: 'cg-campo' }, [el('label', { class: 'cg-rotulo', for: 'cmd-desc' }, ['Descrição (aparece na lista do /)']), desc]),
        el('div', { class: 'cg-campo' }, [el('label', { class: 'cg-rotulo', for: 'cmd-resposta' }, ['O que o comando responde']), resp]),
        el('div', { class: 'cg-campo' }, [
          el('span', { class: 'cg-rotulo' }, ['Quem pode usar']),
          quem,
          el('p', { class: 'settings__help' }, [r.cargos.length === 0 ? 'Nenhum cargo marcado: todo mundo pode usar.' : 'Só quem tem um dos cargos marcados.']),
        ]),
        el('div', { class: 'cmd-form__botoes' }, [salvar, cancelar]),
      ]);
    };

    const itens = (listaDeComandos ?? []).map((c) => {
      const editar = el('button', { class: 'cg-acao', type: 'button', title: `Editar /${c.nome}`, 'aria-label': `Editar /${c.nome}`, hidden: !podeMexer(c) }, [iconEl(lapisIcon(15))]);
      editar.addEventListener('click', () => abrir(c));
      const apagar = el('button', { class: 'cg-acao', type: 'button', title: `Apagar /${c.nome}`, 'aria-label': `Apagar /${c.nome}`, hidden: !podeMexer(c) }, [iconEl(trashIcon(15))]);
      apagar.addEventListener('click', () => {
        apagar.disabled = true;
        void apagarComando(op.groupId, c.id)
          .then(() => showToast(`/${c.nome} apagado.`))
          .catch((e) => {
            apagar.disabled = false;
            falhou(e, 'Não deu para apagar o comando.');
          });
      });
      return editandoComando === c.id
        ? formulario()
        : el('li', { class: 'rg-linha' }, [
            el('span', { class: 'rg-texto' }, [
              el('b', {}, [`/${c.nome}`]),
              el('small', {}, [c.descricao || c.resposta.slice(0, 80)]),
            ]),
            el('span', { class: 'cg-acoes' }, [editar, apagar]),
          ]);
    });

    return [
      el('header', { class: 'settings__header' }, [
        el('h2', { class: 'settings__title' }, ['Comandos']),
        el('p', { class: 'settings__subtitle' }, ['Comandos com / só deste servidor (ex.: /regras, /ip). Quem digita "/" na caixa de mensagem vê a lista.']),
      ]),
      novo,
      editandoComando === 'novo' ? formulario() : el('span', { hidden: true }),
      listaDeComandos === null
        ? el('p', { class: 'settings__help' }, ['Carregando…'])
        : listaDeComandos.length === 0 && editandoComando !== 'novo'
          ? el('p', { class: 'settings__help' }, ['Nenhum comando ainda.'])
          : el('ul', { class: 'rg-lista', 'aria-label': 'Comandos' }, itens),
    ];
  }

  return {
    comandos: secaoComandos,
    entrada,
    cargos: () => (tela.tipo === 'editar' ? editor(tela) : lista()),
    membros: secaoMembros,
    registro: secaoRegistro,
    banidos: secaoBanidos,
    sujo,
    async salvar() {
      if (tela.tipo !== 'editar' || rascunho === null || !sujo()) return;
      const c = cargoDe(tela.id);
      if (c === undefined) return;
      if (rascunho.nome.trim() === '' && c.todos !== true) throw new Error('O cargo precisa de um nome.');
      await salvarCargo(op.groupId, c.id, rascunho);
      salvoDoRascunho = { ...rascunho, nome: rascunho.nome.trim(), permissoes: [...rascunho.permissoes] };
      rascunho = { ...salvoDoRascunho, permissoes: [...salvoDoRascunho.permissoes] };
    },
    desfazer() {
      if (salvoDoRascunho !== null) rascunho = { ...salvoDoRascunho, permissoes: [...salvoDoRascunho.permissoes], cor: salvoDoRascunho.cor === null ? null : { ...salvoDoRascunho.cor } };
    },
    parar() {
      pararCargos();
      pararMembros();
      pararRegistro?.();
      pararBanidos?.();
      pararComandos?.();
    },
  };
}

function dataHora(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function hora(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hoje = new Date().toDateString() === d.toDateString();
  return d.toLocaleString('pt-BR', hoje ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function dataCurta(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Imagem do ícone: no máximo 64 px, WebP, guardada no próprio cargo. */
async function imagemPequena(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error('imagem'));
      i.src = url;
    });
    const tela = encolher(img, img.naturalWidth, img.naturalHeight, 64);
    return tela.toDataURL('image/webp', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
