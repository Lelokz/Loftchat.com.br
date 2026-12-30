import './modo-teste.css';

import { el } from '../../lib/dom';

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
    el('span', { class: 'mt-faixa__selo' }, ['🧪 MODO DE TESTE']),
    el('span', { class: 'mt-faixa__txt' }, ['Nada aqui é salvo e ninguém vê. Sair volta tudo como estava.']),
    botao(['🛠️', el('span', { class: 'mt-btn__longo' }, ['Painel de teste'])], opcoes.painelAberto ? 'is-on' : '', opcoes.aoPainel, 'Painel de teste'),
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

export interface PainelDeTeste {
  /** O nome do evento (ou null quando não há evento marcado). */
  evento: string | null;
  dias: DiaDoTeste[];
  dia: string;
  flocos: number;
  missoes: MissaoDoTeste[];
  confirmandoReset: boolean;
  aoDia: (id: string) => void;
  aoFlocos: (n: number) => void;
  aoCompletar: (id: string | null) => void;
  aoResetar: () => void;
  aoConfirmarReset: (sim: boolean) => void;
  aoFechar: () => void;
}

export function painelDeTeste(p: PainelDeTeste): HTMLElement {
  const sec = (titulo: string, extra: string | null, filhos: Array<HTMLElement | false>): HTMLElement =>
    el('section', { class: 'mt-sec' }, [el('h4', {}, [titulo, extra !== null && el('small', {}, [extra])]), ...filhos]);

  const dias = el(
    'div',
    { class: 'mt-dias', role: 'radiogroup', 'aria-label': 'Dia do evento no teste' },
    p.dias.map((d) => {
      const b = el('button', { class: `mt-dia${d.largo === true ? ' mt-dia--largo' : ''}${d.id === p.dia ? ' is-on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(d.id === p.dia), 'data-dia': d.id }, [d.nome]);
      b.addEventListener('click', () => p.aoDia(d.id));
      return b;
    }),
  );

  const faltam = p.missoes.filter((m) => !m.feita).length;
  const missoes = p.missoes.map((m) =>
    el('div', { class: 'mt-m', 'data-missao': m.id }, [
      el('i', { 'aria-hidden': 'true' }, [m.icone]),
      el('span', {}, [m.nome, el('small', {}, [m.progresso])]),
      m.feita ? el('b', { class: 'mt-m__ok' }, ['✓ feita']) : botao(['Completar'], '', () => p.aoCompletar(m.id)),
    ]),
  );

  const reset = p.confirmandoReset
    ? el('div', { class: 'mt-confirma', role: 'alert' }, [
        el('span', {}, ['Zerar tudo do teste e começar do zero?']),
        botao(['Zerar tudo'], 'mt-btn--perigo mt-btn--cheio', () => p.aoConfirmarReset(true)),
        botao(['Não'], '', () => p.aoConfirmarReset(false)),
      ])
    : botao(['↺ Resetar tudo'], 'mt-btn--perigo', p.aoResetar);

  const fechar = el('button', { class: 'mt-painel__x', type: 'button', 'aria-label': 'Fechar o painel de teste' }, ['✕']);
  fechar.addEventListener('click', p.aoFechar);

  return el('aside', { class: 'mt-painel', role: 'dialog', 'aria-label': 'Painel de teste' }, [
    el('div', { class: 'mt-painel__topo' }, [el('span', { 'aria-hidden': 'true' }, ['🛠️']), el('b', {}, ['Painel de teste']), fechar]),
    el('div', { class: 'mt-painel__rolar' }, [
      sec('Loft Coins', null, [el('div', { class: 'mt-infinito' }, ['∞', el('small', {}, ['infinitas: compre o que quiser'])])]),
      p.evento === null
        ? sec('Evento', null, [el('p', {}, ['Nenhum evento marcado agora.'])])
        : sec(`Dia do evento · ${p.evento}`, null, [dias]),
      p.evento !== null &&
        sec('Flocos ❄', null, [
          el('div', { class: 'mt-linha' }, [
            el('span', { class: 'mt-flocos' }, [`❄ ${p.flocos.toLocaleString('pt-BR')}`]),
            botao(['+50'], '', () => p.aoFlocos(50)),
            botao(['+200'], '', () => p.aoFlocos(200)),
            botao(['+500'], '', () => p.aoFlocos(500)),
          ]),
        ]),
      sec('Missões', faltam === 0 ? 'todas feitas' : `${faltam} faltando`, [
        ...missoes,
        faltam > 0 && el('div', { class: 'mt-linha', style: 'margin-top:6px' }, [botao(['Completar todas'], '', () => p.aoCompletar(null))]),
      ]),
      sec('Começar de novo', null, [el('p', { style: 'margin-bottom:10px' }, ['Zera moedas gastas, itens, visual, flocos, trilha, caixinhas, missões e recordes do teste.']), reset]),
    ]),
  ]);
}

/* ------------------------- o aviso no lugar da caixa de mensagem ------------------------- */

export function avisoSemMandar(aoSair: () => void): HTMLElement {
  return el('div', { class: 'mt-sem-mandar', role: 'status' }, [
    el('i', { 'aria-hidden': 'true' }, ['🧪']),
    el('span', {}, ['No modo de teste dá para ler, mas não para mandar mensagem.']),
    botao(['Sair do modo de teste'], 'mt-btn--cheio', aoSair),
  ]);
}

/* --------------------------- os cartões do Painel do Criador --------------------------- */

export function cartaoDoModoTeste(ligado: boolean, aoAlternar: () => void): HTMLElement {
  return el('section', { class: 'cri__c cri__c--ferramenta', style: '--g:#ffb020', 'data-ferramenta': 'modo-teste' }, [
    el('div', { class: 'cri__icone', 'aria-hidden': 'true' }, ['🧪']),
    el('div', { class: 'cri__miolo' }, [
      el('h3', {}, ['Modo de teste', el('span', { class: `cri__tag ${ligado ? 'cri__tag--teste' : 'cri__tag--fora'}` }, [ligado ? 'ligado' : 'desligado'])]),
      el('p', {}, ['Um Loft só seu, para testar o que chegou antes de todo mundo:']),
      el('ul', { class: 'cri__lista' }, [
        el('li', {}, ['Loft Coins infinitas: compre e use qualquer cosmético.']),
        el('li', {}, ['O evento liberado em qualquer dia, com os jogos, caixinhas, trilha e missões.']),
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
