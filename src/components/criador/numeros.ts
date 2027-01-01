import { el } from '../../lib/dom';
import { COSMETICO_POR_ID, NOME_DA_MOEDA, textoDeMoedas } from '../../lib/cosmeticos';
import { nomeDaVersao } from '../../lib/painel-criador';
import type { Jeito, PainelDoCriador, Sistema } from '../../lib/painel-criador';

/** Patch 10: as abas Resumo e Economia do Painel do Criador. */

const SISTEMAS: Array<{ id: Sistema; nome: string; cor: string }> = [
  { id: 'windows', nome: 'Windows', cor: '#4aa3ff' },
  { id: 'linux', nome: 'Linux', cor: '#ffc94a' },
  { id: 'macos', nome: 'Mac', cor: '#c9c3dd' },
  { id: 'android', nome: 'Android', cor: '#5fd38a' },
  { id: 'ios', nome: 'iPhone', cor: '#ff8fb1' },
  { id: 'chromeos', nome: 'Chromebook', cor: '#7fd6e0' },
  { id: 'outro', nome: 'Outro', cor: '#8a7fb0' },
];

const JEITOS: Array<{ id: Exclude<Jeito, 'site'>; nome: string; dica: string; cor: string }> = [
  { id: 'programa', nome: 'Programa do PC', dica: 'Windows e Linux', cor: '#a24dff' },
  { id: 'app', nome: 'App do celular', dica: 'Android', cor: '#5fd38a' },
];

const num = (n: number): string => n.toLocaleString('pt-BR');
const pct = (n: number, de: number): string => (de === 0 ? '0%' : `${Math.round((n / de) * 100)}%`);

function numero(rotulo: string, valor: string, nota?: string): HTMLElement {
  return el('div', { class: 'crn-num' }, [
    el('span', { class: 'crn-num__rot' }, [rotulo]),
    el('b', { class: 'crn-num__val' }, [valor]),
    nota !== undefined && el('small', { class: 'crn-num__nota' }, [nota]),
  ]);
}

function cartao(titulo: string, nota: string | null, filhos: Array<HTMLElement | false>): HTMLElement {
  return el('section', { class: 'crn-c' }, [
    el('header', { class: 'crn-c__topo' }, [el('h3', {}, [titulo]), nota !== null && el('span', { class: 'crn-c__nota' }, [nota])]),
    ...filhos,
  ]);
}

function barras(linhas: Array<{ nome: string; dica?: string; n: number; cor: string }>, total: number): HTMLElement {
  const maior = Math.max(1, ...linhas.map((l) => l.n));
  return el(
    'div',
    { class: 'crn-barras' },
    linhas.map((l) =>
      el('div', { class: 'crn-barra' }, [
        el('span', { class: 'crn-barra__nome' }, [l.nome, l.dica !== undefined && el('small', {}, [l.dica])]),
        el('span', { class: 'crn-barra__trilho' }, [el('span', { class: 'crn-barra__cheio', style: `width:${(l.n / maior) * 100}%;--cor:${l.cor}` })]),
        el('span', { class: 'crn-barra__n' }, [el('b', {}, [num(l.n)]), el('small', {}, [pct(l.n, total)])]),
      ]),
    ),
  );
}

function semanas(novas: number[]): HTMLElement {
  const maior = Math.max(1, ...novas);
  const rotulo = (i: number): string => (i === novas.length - 1 ? 'esta' : `${novas.length - 1 - i} sem`);
  return el(
    'div',
    { class: 'crn-sem' },
    novas.map((n, i) =>
      el('div', { class: `crn-sem__col${i === novas.length - 1 ? ' is-agora' : ''}` }, [
        el('span', { class: 'crn-sem__n' }, [num(n)]),
        el('span', { class: 'crn-sem__barra', style: `height:${Math.max(4, (n / maior) * 100)}%` }),
        el('span', { class: 'crn-sem__rot' }, [rotulo(i)]),
      ]),
    ),
  );
}

export function abaResumo(d: PainelDoCriador): HTMLElement {
  const p = d.pessoas;
  const a = d.aparelhos;
  const sempre: Sistema[] = ['windows', 'linux', 'android', 'ios'];
  const sistemas = SISTEMAS.filter((s) => sempre.includes(s.id) || (a.sistemas[s.id] ?? 0) > 0).map((s) => ({ nome: s.nome, n: a.sistemas[s.id] ?? 0, cor: s.cor }));
  const jeitos = JEITOS.map((j) => ({ nome: j.nome, dica: j.dica, n: a.jeitos[j.id] ?? 0, cor: j.cor }));
  const totalVersoes = d.versoes.reduce((s, v) => s + v.pessoas, 0);
  const atual = d.versoes[0]?.versao;

  return el('div', { class: 'crn' }, [
    el('div', { class: 'crn-nums' }, [
      numero('Pessoas no Loft', num(p.total), 'contas criadas'),
      numero('Entraram hoje', num(p.hoje), pct(p.hoje, p.total)),
      numero('Nesta semana', num(p.semana), pct(p.semana, p.total)),
      numero('Neste mês', num(p.mes), pct(p.mes, p.total)),
    ]),
    el('div', { class: 'crn-grade' }, [
      cartao('Sistemas', `${num(a.pessoas)} pessoas com aparelho anotado`, [barras(sistemas, a.pessoas)]),
      cartao('Como usam', 'quem usa mais de um conta nos dois', [barras(jeitos, a.pessoas)]),
      cartao('Contas novas', 'últimas 8 semanas', [semanas(p.novas)]),
      d.origem !== undefined &&
        cartao('De onde vieram', `${num(d.origem.comprados)} convites comprados · ${num(d.origem.pagos)} prêmios pagos`, [
          barras(
            [
              { nome: 'Convite de amigo', n: d.origem.convite, cor: '#b08aff' },
              { nome: 'Cadastro direto', dica: 'site, loja de apps', n: d.origem.direto, cor: '#5b8cff' },
              { nome: 'Antes dos convites', dica: 'até a 1.0', n: d.origem.antes, cor: '#6f6599' },
            ],
            p.total,
          ),
        ]),
      cartao('Versões', 'a última que cada um abriu', [
        el(
          'div',
          { class: 'crn-ver' },
          d.versoes.slice(0, 5).map((v) =>
            el('div', { class: `crn-ver__l${v.versao === atual ? ' is-atual' : ''}` }, [
              el('span', {}, [nomeDaVersao(v.versao), v.versao === atual && el('em', {}, ['mais nova'])]),
              el('b', {}, [num(v.pessoas)]),
              el('small', {}, [pct(v.pessoas, totalVersoes)]),
            ]),
          ),
        ),
      ]),
    ]),
    el('p', { class: 'crn-rodape' }, ['Só contagens: o Loft anota o sistema (Windows, Linux, Mac, Android, iPhone) e se é app, programa ou site — nunca o modelo do aparelho. Os aparelhos começaram a ser contados em 11/12/2026.']),
  ]);
}

export function abaEconomia(d: PainelDoCriador): HTMLElement {
  const e = d.economia;
  const maior = Math.max(1, ...e.maisVendidos.map((v) => v.vendas));
  return el('div', { class: 'crn' }, [
    el('div', { class: 'crn-nums crn-nums--3' }, [
      numero('Com o pessoal agora', num(e.circulando), `${NOME_DA_MOEDA.varios}, somando o saldo de todo mundo`),
      numero('Gastos na Loja', num(e.gastos), `${NOME_DA_MOEDA.varios}, desde que a Loja abriu`),
      numero('Itens vendidos', num(e.vendidos), 'compras com moedas'),
    ]),
    cartao('Mais vendidos', null, [
      el(
        'ol',
        { class: 'crn-top' },
        e.maisVendidos.slice(0, 8).map((v, i) => {
          const c = COSMETICO_POR_ID.get(v.id);
          return el('li', { class: 'crn-top__l' }, [
            el('span', { class: 'crn-top__pos' }, [String(i + 1)]),
            el('span', { class: 'crn-top__nome' }, [c?.nome ?? v.id, el('small', {}, [c === undefined ? '' : `${tipoDe(c.tipo)} · ${c.como.tipo === 'loja' ? textoDeMoedas(c.como.preco) : ''}`])]),
            el('span', { class: 'crn-barra__trilho' }, [el('span', { class: 'crn-barra__cheio', style: `width:${(v.vendas / maior) * 100}%;--cor:#e0a419` })]),
            el('b', { class: 'crn-top__n' }, [`${num(v.vendas)}×`]),
          ]);
        }),
      ),
    ]),
  ]);
}

function tipoDe(t: string): string {
  return ({ moldura: 'Moldura', aura: 'Aura', adesivo: 'Adesivo', tema: 'Tema', fundo: 'Fundo do cartão', efeito: 'Efeito no nome', som: 'Som' } as Record<string, string>)[t] ?? t;
}
