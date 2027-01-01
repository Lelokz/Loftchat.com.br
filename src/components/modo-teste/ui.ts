import './modo-teste.css';

import { el, iconEl } from '../../lib/dom';
import { alvoIcon, calendarioIcon, certoIcon, closeIcon, gearIcon, moedaIcon, playIcon, rotateIcon, sparkleIcon, tuboIcon } from '../../lib/icons';

/**
 * 0.19.5 AS PEÇAS DO MODO DE TESTE (só a conta do criador): a faixa no alto,
 * o painel de teste, o aviso no lugar da caixa de mensagem e os cartões do
 * Painel do Criador (Modo de teste + Lançar o evento).
 */

function botao(texto: (string | HTMLElement)[], classe: string, aoClicar: () => void, rotulo?: string): HTMLButtonElement {
  const b = el('button', { class: `mt-btn ${classe}`, type: 'button', 'aria-label': rotulo }, texto) as HTMLButtonElement;
  b.addEventListener('click', aoClicar);
  return b;
}

/* ----------------------------------- a faixa ----------------------------------- */

export function faixaDoModoTeste(opcoes: { painelAberto: boolean; aoPainel: () => void; aoSair: () => void }): HTMLElement {
  return el('div', { class: 'mt-faixa', role: 'status', 'aria-label': 'Modo de teste ligado' }, [
    el('span', { class: 'mt-faixa__selo' }, [iconEl(tuboIcon(14)), 'MODO DE TESTE']),
    el('span', { class: 'mt-faixa__txt' }, ['Nada aqui é salvo e ninguém vê. Sair volta tudo como estava.']),
    botao([iconEl(gearIcon(15)), el('span', { class: 'mt-btn__longo' }, ['Painel de teste'])], opcoes.painelAberto ? 'is-on' : '', opcoes.aoPainel, 'Painel de teste'),
    botao(['Sair', el('span', { class: 'mt-btn__longo' }, [' do modo de teste'])], 'mt-btn--cheio', opcoes.aoSair, 'Sair do modo de teste'),
  ]);
}

/* ------------------------------- o painel de teste ------------------------------- */

export interface DiaDoTeste {
  id: string;
  nome: string;
  largo?: boolean;
}

export interface MissaoDoTeste {
  id: string;
  icone: string;
  nome: string;
  progresso: string;
  feita: boolean;
}

export interface EventoParaTestar {
  id: string;
  nome: string;
  /** "15/12 a 30/12 · acabou" */
  quando: string;
}

export type TelaDeTeste = 'atualizou-janela' | 'atualizou-aviso' | 'consertado' | 'atualizando';

export interface PainelDeTeste {
  moedas: 'infinitas' | 'zero';
  eventos: EventoParaTestar[];
  /** O evento sendo testado (null = nenhum). */
  evento: string | null;
  dias: DiaDoTeste[];
  dia: string;
  flocos: number;
  missoes: MissaoDoTeste[];
  confirmandoReset: boolean;
  aoMoedas: (m: 'infinitas' | 'zero') => void;
  aoEvento: (id: string) => void;
  aoDia: (id: string) => void;
  aoFlocos: (n: number) => void;
  aoCompletar: (id: string | null) => void;
  aoTela: (t: TelaDeTeste) => void;
  aoResetar: () => void;
  aoConfirmarReset: (sim: boolean) => void;
  aoFechar: () => void;
}

/** Botões lado a lado, um escolhido (Loft Coins, evento, dia). */
function escolha<T extends string>(rotulo: string, classe: string, itens: Array<{ id: T; filhos: (string | HTMLElement)[]; largo?: boolean }>, atual: string, aoEscolher: (id: T) => void): HTMLElement {
  return el(
    'div',
    { class: classe, role: 'radiogroup', 'aria-label': rotulo },
    itens.map((i) => {
      const b = el('button', { class: `mt-op${i.largo === true ? ' mt-op--largo' : ''}${i.id === atual ? ' is-on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(i.id === atual), 'data-op': i.id }, i.filhos);
      b.addEventListener('click', () => aoEscolher(i.id));
      return b;
    }),
  );
}

export function painelDeTeste(p: PainelDeTeste): HTMLElement {
  const sec = (icone: string, titulo: string, extra: string | null, filhos: Array<HTMLElement | false>): HTMLElement =>
    el('section', { class: 'mt-sec' }, [el('h4', {}, [iconEl(icone), el('span', {}, [titulo]), extra !== null && el('small', {}, [extra])]), ...filhos]);

  /* Loft Coins */
  const moedas = sec(moedaIcon(16), 'Loft Coins', null, [
    escolha('Loft Coins do teste', 'mt-ops mt-ops--2', [
      { id: 'infinitas' as const, filhos: [el('b', {}, ['∞']), el('span', {}, ['Infinitas']), el('small', {}, ['compre o que quiser'])] },
      { id: 'zero' as const, filhos: [el('b', {}, ['0']), el('span', {}, ['Zeradas']), el('small', {}, ['veja o "faltam moedas"'])] },
    ], p.moedas, p.aoMoedas),
  ]);

  /* Evento */
  const eventoAtual = p.eventos.find((e) => e.id === p.evento);
  const evento = sec(calendarioIcon(16), 'Evento', null, [
    p.eventos.length === 0
      ? el('p', {}, ['Nenhum evento criado ainda.'])
      : escolha('Evento do teste', 'mt-ops mt-ops--lista', p.eventos.map((e) => ({ id: e.id, filhos: [el('span', {}, [e.nome]), el('small', {}, [e.quando])] })), p.evento ?? '', p.aoEvento),
    eventoAtual !== undefined && el('p', { class: 'mt-rotulo' }, ['Dia do evento']),
    eventoAtual !== undefined && escolha('Dia do evento no teste', 'mt-dias', p.dias.map((d) => ({ id: d.id, filhos: [d.nome], ...(d.largo === true ? { largo: true } : {}) })), p.dia, p.aoDia),
    eventoAtual !== undefined &&
      el('div', { class: 'mt-linha mt-linha--flocos' }, [
        el('span', { class: 'mt-flocos' }, [el('b', {}, [p.flocos.toLocaleString('pt-BR')]), ' flocos']),
        botao(['+50'], '', () => p.aoFlocos(50)),
        botao(['+200'], '', () => p.aoFlocos(200)),
        botao(['+500'], '', () => p.aoFlocos(500)),
      ]),
  ]);

  /* Missões */
  const feitas = p.missoes.filter((m) => m.feita).length;
  const missoes = sec(alvoIcon(16), 'Missões', `${feitas} de ${p.missoes.length} feitas`, [
    el('div', { class: 'mt-barra', role: 'presentation' }, [el('i', { style: `width:${p.missoes.length === 0 ? 0 : Math.round((feitas / p.missoes.length) * 100)}%` })]),
    el(
      'div',
      { class: 'mt-ms' },
      p.missoes.map((m) =>
        el('div', { class: `mt-m${m.feita ? ' is-feita' : ''}`, 'data-missao': m.id }, [
          el('span', {}, [m.nome, el('small', {}, [m.progresso])]),
          m.feita ? el('b', { class: 'mt-m__ok' }, [iconEl(certoIcon(14)), 'feita']) : botao(['Completar'], 'mt-btn--peq', () => p.aoCompletar(m.id)),
        ]),
      ),
    ),
    feitas < p.missoes.length && el('div', { class: 'mt-linha' }, [botao(['Completar todas'], 'mt-btn--cheio', () => p.aoCompletar(null))]),
  ]);

  /* As telas da atualização (1.0) */
  const tela = (id: TelaDeTeste, titulo: string, sub: string): HTMLElement => {
    const b = el('button', { class: 'mt-tela', type: 'button', 'data-tela': id }, [el('span', {}, [el('b', {}, [titulo]), el('small', {}, [sub])]), iconEl(playIcon(14))]);
    b.addEventListener('click', () => p.aoTela(id));
    return b;
  };
  const telas = sec(sparkleIcon(16), 'Telas da atualização', null, [
    el('p', { class: 'mt-dica' }, ['Ver como cada uma aparece pra todo mundo, sem atualizar de verdade.']),
    el('div', { class: 'mt-telas' }, [
      tela('atualizando', 'Atualizando o Loft', 'a tela que baixa sozinha ao abrir'),
      tela('atualizou-janela', 'O Loft atualizou', 'a janela com as novidades'),
      tela('atualizou-aviso', 'O Loft atualizou · aviso', 'só o aviso no canto'),
      tela('consertado', 'O Loft foi consertado', 'depois de um patch'),
    ]),
  ]);

  /* Começar de novo */
  const reset = p.confirmandoReset
    ? el('div', { class: 'mt-confirma', role: 'alert' }, [
        el('span', {}, ['Zerar tudo do teste e começar do zero?']),
        botao(['Zerar tudo'], 'mt-btn--perigo mt-btn--cheio', () => p.aoConfirmarReset(true)),
        botao(['Não'], '', () => p.aoConfirmarReset(false)),
      ])
    : botao([iconEl(rotateIcon(14)), 'Começar de novo'], 'mt-btn--perigo', p.aoResetar);
  const recomecar = sec(rotateIcon(16), 'Começar de novo', null, [el('p', { class: 'mt-dica' }, ['Volta itens, visual, flocos, trilha, caixinhas, missões e recordes ao começo do teste.']), reset]);

  const fechar = el('button', { class: 'mt-painel__x', type: 'button', 'aria-label': 'Fechar o painel de teste' }, [iconEl(closeIcon(16))]);
  fechar.addEventListener('click', p.aoFechar);

  return el('aside', { class: 'mt-painel', role: 'dialog', 'aria-label': 'Painel de teste' }, [
    el('div', { class: 'mt-painel__topo' }, [
      el('span', { class: 'mt-painel__ic' }, [iconEl(tuboIcon(20))]),
      el('div', { class: 'mt-painel__nome' }, [el('b', {}, ['Painel de teste']), el('small', {}, ['Um Loft só seu. Nada aqui é salvo.'])]),
      fechar,
    ]),
    el('div', { class: 'mt-painel__rolar' }, [moedas, evento, missoes, telas, recomecar]),
  ]);
}

/* ------------------------- o aviso no lugar da caixa de mensagem ------------------------- */

export function avisoSemMandar(aoSair: () => void): HTMLElement {
  return el('div', { class: 'mt-sem-mandar', role: 'status' }, [
    iconEl(tuboIcon(18)),
    el('span', {}, ['No modo de teste dá para ler, mas não para mandar mensagem.']),
    botao(['Sair do modo de teste'], 'mt-btn--cheio', aoSair),
  ]);
}

/* --------------------------- os cartões do Painel do Criador --------------------------- */

export function cartaoDoModoTeste(ligado: boolean, aoAlternar: () => void): HTMLElement {
  return el('section', { class: 'cri__c cri__c--ferramenta', style: '--g:#ffb020', 'data-ferramenta': 'modo-teste' }, [
    el('div', { class: 'cri__icone', 'aria-hidden': 'true' }, [iconEl(tuboIcon(34))]),
    el('div', { class: 'cri__miolo' }, [
      el('h3', {}, ['Modo de teste', el('span', { class: `cri__tag ${ligado ? 'cri__tag--teste' : 'cri__tag--fora'}` }, [ligado ? 'ligado' : 'desligado'])]),
      el('p', {}, ['Um Loft só seu, para testar o que chegou antes de todo mundo:']),
      el('ul', { class: 'cri__lista' }, [
        el('li', {}, ['Loft Coins infinitas (ou zeradas): compre e use qualquer cosmético.']),
        el('li', {}, ['Qualquer evento, até um que já acabou, em qualquer dia, com jogos, caixinhas, trilha e missões.']),
        el('li', {}, ['As telas da atualização, sem precisar atualizar.']),
        el('li', {}, ['Nada é salvo e ninguém vê. Sair (ou fechar o Loft) volta tudo como estava.']),
      ]),
      el('div', { class: 'cri__acoes' }, [botao([ligado ? 'Sair do modo de teste' : 'Entrar no modo de teste'], 'mt-btn--cheio mt-btn--grande', aoAlternar)]),
    ]),
  ]);
}

export interface CartaoDoEvento {
  icone: string;
  nome: string;
  /** "15/12 a 30/12". */
  datas: string;
  /** 'marcado' = começa sozinho na data; 'tirado' = o criador tirou do ar durante o evento. */
  estado: 'marcado' | 'noar' | 'tirado';
  /** "15/12". */
  comeca: string;
  /** Enquanto o pedido vai ao carteiro. */
  ocupado?: boolean;
  confirmando: 'lancar' | 'tirar' | null;
  aoLancar: () => void;
  aoTirar: () => void;
  aoConfirmar: (sim: boolean) => void;
}

export function cartaoDoEvento(c: CartaoDoEvento): HTMLElement {
  const noAr = c.estado === 'noar';
  let acoes: Array<HTMLElement | false>;
  if (c.confirmando !== null) {
    acoes = [
      el('div', { class: 'mt-confirma', role: 'alert', style: 'margin-top:0' }, [
        el('span', {}, [c.confirmando === 'lancar' ? `Começar ${c.nome} agora, para todo mundo?` : `Tirar ${c.nome} do ar de vez? O evento acaba para todo mundo: some do Início, da Loja, de Eventos e de Missões, e não volta.`]),
        botao([c.confirmando === 'lancar' ? 'Começar' : 'Tirar do ar'], c.confirmando === 'lancar' ? 'mt-btn--cheio' : 'mt-btn--perigo mt-btn--cheio', () => c.aoConfirmar(true)),
        botao(['Não'], '', () => c.aoConfirmar(false)),
      ]),
    ];
  } else if (noAr) {
    acoes = [
      botao(['Tirar do ar'], 'mt-btn--perigo', c.aoTirar),
    ];
  } else {
    acoes = [botao([c.estado === 'tirado' ? 'Voltar pro ar' : 'Começar agora'], 'mt-btn--cheio mt-btn--grande', c.aoLancar), el('small', {}, [`Data marcada: ${c.datas}`])];
  }
  return el('section', { class: 'cri__c cri__c--ferramenta', style: `--g:${noAr ? '#2fbf71' : '#e43b44'}`, 'data-ferramenta': 'evento' }, [
    el('div', { class: 'cri__icone', 'aria-hidden': 'true' }, [c.icone]),
    el('div', { class: 'cri__miolo' }, [
      el('h3', {}, [c.nome, el('span', { class: `cri__tag ${noAr ? 'cri__tag--noar' : 'cri__tag--fora'}` }, [noAr ? 'no ar' : c.estado === 'tirado' ? 'fora do ar' : `começa em ${c.comeca}`])]),
      el('p', {}, [
        noAr
          ? 'Todo mundo está vendo o evento. Se algo quebrar, dá para tirar do ar aqui.'
          : c.estado === 'tirado'
            ? 'Você tirou o evento do ar. Ele só volta quando você apertar.'
            : `Começa sozinho em ${c.comeca}, à meia-noite. O botão é só para começar antes.`,
      ]),
      el('div', { class: `cri__acoes${c.ocupado === true ? ' is-ocupado' : ''}` }, acoes),
    ]),
  ]);
}
