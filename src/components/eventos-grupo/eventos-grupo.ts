import './eventos-grupo.css';

import { el } from '../../lib/dom';
import { MAX_DESCRICAO, MAX_TITULO, apagarEvento, criarEvento, responder, textoDoQuando } from '../../lib/eventos-grupo';
import type { EventoDoGrupo, Resposta } from '../../lib/eventos-grupo';
import { openModal } from '../modal/modal';
import { showToast } from '../toast/toast';

/**
 * 0.17.5 EVENTOS DE GRUPO — a faixa na coluna de canais ("📅 Hoje, 21:00 ·
 * Ranked") e a janela com a lista, as respostas (Vou / Talvez / Não vou) e o
 * "+ Marcar evento".
 */
export interface OpcoesDosEventos {
  groupId: string;
  eu: string;
  /** Posso apagar qualquer evento (dono do grupo). */
  souDono: boolean;
  eventos: EventoDoGrupo[];
  /** Os canais de voz (para "onde"). */
  salas: Array<{ id: string; nome: string }>;
  /** Nome de cada pessoa (para "quem vai"). */
  nomeDe: (uid: string) => string;
  /** Entrar na sala do evento. */
  entrarNaSala: (canal: string) => void;
}

/** A faixa na coluna de canais (o próximo evento, ou "Marcar evento"). */
export function faixaDosEventos(op: OpcoesDosEventos): HTMLElement {
  const proximo = op.eventos[0];
  const b = el('button', { class: 'evg-faixa', type: 'button' }, [
    el('span', { class: 'evg-faixa__icone', 'aria-hidden': 'true' }, ['📅']),
    proximo === undefined
      ? el('span', { class: 'evg-faixa__txt' }, [el('b', {}, ['Eventos']), el('small', {}, ['Marcar uma jogatina'])])
      : el('span', { class: 'evg-faixa__txt' }, [
          el('b', {}, [proximo.titulo]),
          el('small', {}, [`${textoDoQuando(proximo.quando)} · ${Object.values(proximo.respostas).filter((r) => r === 'vou').length} vão${op.eventos.length > 1 ? ` · +${op.eventos.length - 1}` : ''}`]),
        ]),
  ]);
  b.addEventListener('click', () => abrirEventos(op));
  return b;
}

function linhaDoEvento(e: EventoDoGrupo, op: OpcoesDosEventos, fechar: () => void): HTMLElement {
  const minha = e.respostas[op.eu];
  const contagem = (r: Resposta): number => Object.values(e.respostas).filter((x) => x === r).length;
  const vao = Object.entries(e.respostas).filter(([, r]) => r === 'vou').map(([u]) => op.nomeDe(u));
  const botao = (r: Resposta, rotulo: string): HTMLElement => {
    const b = el('button', { class: `evg-resp${minha === r ? ' is-on' : ''}`, type: 'button', 'aria-pressed': String(minha === r) }, [`${rotulo} · ${contagem(r)}`]);
    b.addEventListener('click', () => {
      void responder(e.id, op.eu, minha === r ? null : r).catch(() => showToast('Não deu para responder.'));
    });
    return b;
  };
  const sala = op.salas.find((s) => s.id === e.canal);
  const começa = Date.parse(e.quando);
  const agora = Date.now();
  const acoes: HTMLElement[] = [botao('vou', 'Vou'), botao('talvez', 'Talvez'), botao('nao', 'Não vou')];
  if (sala !== undefined && começa - agora < 30 * 60_000) {
    const entrar = el('button', { class: 'evg-entrar', type: 'button' }, [`🔊 Entrar em ${sala.nome}`]);
    entrar.addEventListener('click', () => {
      fechar();
      op.entrarNaSala(sala.id);
    });
    acoes.push(entrar);
  }
  if (e.criador === op.eu || op.souDono) {
    const apagar = el('button', { class: 'evg-apagar', type: 'button', title: 'Apagar o evento' }, ['Apagar']);
    apagar.addEventListener('click', () => void apagarEvento(e.id).catch(() => showToast('Não deu para apagar.')));
    acoes.push(apagar);
  }
  return el('li', { class: 'evg-item', 'data-evento': e.id }, [
    el('div', { class: 'evg-item__topo' }, [
      el('b', {}, [e.titulo]),
      el('span', { class: 'evg-item__quando' }, [textoDoQuando(e.quando)]),
    ]),
    (e.jogo !== '' || sala !== undefined) && el('small', { class: 'evg-item__onde' }, [[e.jogo !== '' ? `🎮 ${e.jogo}` : '', sala !== undefined ? `🔊 ${sala.nome}` : ''].filter(Boolean).join(' · ')]),
    e.descricao !== '' && el('p', { class: 'evg-item__desc' }, [e.descricao]),
    vao.length > 0 && el('small', { class: 'evg-item__quem' }, [`Vão: ${vao.slice(0, 6).join(', ')}${vao.length > 6 ? ` e mais ${vao.length - 6}` : ''}`]),
    el('div', { class: 'evg-item__acoes' }, acoes),
  ]);
}

let abertoAgora: { atualizar: (op: OpcoesDosEventos) => void } | null = null;

/** Quando os eventos mudam com a janela aberta, ela atualiza junto. */
export function atualizarEventosAbertos(op: OpcoesDosEventos): void {
  abertoAgora?.atualizar(op);
}

function abrirEventos(op: OpcoesDosEventos): void {
  const lista = el('ul', { class: 'evg-lista' });
  let atual = op;
  let modal: { close(): void } | null = null;
  const desenhar = (): void => {
    lista.replaceChildren(
      ...(atual.eventos.length === 0
        ? [el('li', { class: 'evg-vazio' }, ['Nenhum evento marcado. Que tal uma jogatina?'])]
        : atual.eventos.map((e) => linhaDoEvento(e, atual, () => modal?.close()))),
    );
  };
  desenhar();
  const marcar = el('button', { class: 'evg-marcar', type: 'button' }, ['+ Marcar evento']);
  marcar.addEventListener('click', () => {
    modal?.close();
    abrirMarcar(op);
  });
  modal = openModal({
    title: 'Eventos do servidor',
    body: el('div', { class: 'evg' }, [marcar, lista]),
    confirmLabel: 'Fechar',
    onClose: () => {
      abertoAgora = null;
    },
  });
  abertoAgora = {
    atualizar: (novo) => {
      atual = novo;
      desenhar();
    },
  };
}

function abrirMarcar(op: OpcoesDosEventos): void {
  const titulo = el('input', { class: 'evg-campo', type: 'text', maxlength: String(MAX_TITULO), placeholder: 'Ex.: Ranked de Valorant', 'aria-label': 'O que vai ser' }) as HTMLInputElement;
  const amanha = new Date(Date.now() + 86_400_000);
  const dataPadrao = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, '0')}-${String(amanha.getDate()).padStart(2, '0')}`;
  const dia = el('input', { class: 'evg-campo', type: 'date', value: dataPadrao, 'aria-label': 'Dia' }) as HTMLInputElement;
  const hora = el('input', { class: 'evg-campo', type: 'time', value: '21:00', 'aria-label': 'Hora' }) as HTMLInputElement;
  const jogo = el('input', { class: 'evg-campo', type: 'text', maxlength: '80', placeholder: 'Jogo (opcional)', 'aria-label': 'Jogo' }) as HTMLInputElement;
  const sala = el('select', { class: 'evg-campo', 'aria-label': 'Sala de voz' }, [
    el('option', { value: '' }, ['Sem sala de voz']),
    ...op.salas.map((s) => el('option', { value: s.id }, [`🔊 ${s.nome}`])),
  ]) as HTMLSelectElement;
  const descricao = el('textarea', { class: 'evg-campo', maxlength: String(MAX_DESCRICAO), rows: '3', placeholder: 'Detalhes (opcional)', 'aria-label': 'Detalhes' }) as HTMLTextAreaElement;
  openModal({
    title: 'Marcar evento',
    body: el('div', { class: 'evg-form' }, [
      el('label', {}, ['O que vai ser', titulo]),
      el('div', { class: 'evg-form__linha' }, [el('label', {}, ['Dia', dia]), el('label', {}, ['Hora', hora])]),
      el('label', {}, ['Jogo', jogo]),
      el('label', {}, ['Onde', sala]),
      el('label', {}, ['Detalhes', descricao]),
    ]),
    confirmLabel: 'Marcar',
    busyLabel: 'Marcando…',
    initialFocus: titulo,
    onConfirm: async (c) => {
      const quando = new Date(`${dia.value}T${hora.value || '21:00'}`);
      if (titulo.value.trim() === '') {
        c.setError('Diga o que vai ser.');
        return;
      }
      if (Number.isNaN(quando.getTime()) || quando.getTime() < Date.now() - 60_000) {
        c.setError('Escolha um dia e uma hora que ainda não passaram.');
        return;
      }
      try {
        await criarEvento({ groupId: op.groupId, titulo: titulo.value, quando: quando.toISOString(), descricao: descricao.value, jogo: jogo.value, canal: sala.value }, op.eu);
        c.close();
        showToast('Evento marcado! O servidor foi avisado.');
      } catch {
        c.setError('Não deu para marcar. Confira a internet.');
      }
    },
  });
}
