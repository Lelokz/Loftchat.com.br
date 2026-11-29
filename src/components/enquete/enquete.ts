import './enquete.css';

import { avatarEl, el } from '../../lib/dom';
import { encerrarEnquete, votarNaEnquete } from '../../lib/firestore';
import {
  contar,
  MAX_OPCAO,
  MAX_OPCOES,
  MAX_PERGUNTA,
  MIN_OPCOES,
  porcentagem,
  PRAZOS,
  terminou,
  textoDoPrazo,
  vencedoras,
} from '../../lib/enquetes';
import type { Enquete, EnqueteNova } from '../../lib/enquetes';
import { openModal } from '../modal/modal';
import { showToast } from '../toast/toast';
import type { Member, MemberId, MessageBase } from '../../types/models';

/**
 * ENQUETES NO CHAT (0.18.5, maquete aprovada em 29/11).
 *
 * - O cartão: "📊 Enquete", a pergunta, uma barra por opção (porcentagem e
 *   as carinhas de quem votou), a minha com ✓; embaixo "N votos · termina em…"
 *   e "Ver votos". Encerrada: a que ganhou leva 🏆.
 * - Clicar numa opção vota; clicar de novo na minha tira. Com "várias
 *   respostas", cada clique marca/desmarca. Dá pra mudar até terminar.
 * - Criar: "+" → Enquete (ou /enquete no grupo).
 */

export interface CtxEnquete {
  eu: MemberId;
  tipo: 'pv' | 'grupo';
  pessoas: Map<MemberId, Member>;
}

/* O app liga as permissões do grupo aberto (no PV, sempre pode). */
let podeVotarNoCanal: (canal: string) => boolean = () => true;
let podeEncerrarNoCanal: (canal: string) => boolean = () => false;
export function definirPermissoesDeEnquete(p: { votar: (canal: string) => boolean; encerrarDosOutros: (canal: string) => boolean }): void {
  podeVotarNoCanal = p.votar;
  podeEncerrarNoCanal = p.encerrarDosOutros;
}

function podeVotar(ctx: CtxEnquete, canal: string | undefined): boolean {
  return ctx.tipo === 'pv' || canal === undefined || podeVotarNoCanal(canal);
}

function podeEncerrar(m: MessageBase, ctx: CtxEnquete, canal: string | undefined): boolean {
  if (m.authorId === ctx.eu) return true;
  return ctx.tipo === 'grupo' && canal !== undefined && podeEncerrarNoCanal(canal);
}

function rosto(uid: string, ctx: CtxEnquete): HTMLElement {
  const p = ctx.pessoas.get(uid);
  return avatarEl(p?.initials ?? '?', 'xs', 'enquete__rosto', p?.photo, uid);
}

function nome(uid: string, ctx: CtxEnquete): string {
  if (uid === ctx.eu) return `${ctx.pessoas.get(uid)?.displayName ?? 'Você'} (você)`;
  return ctx.pessoas.get(uid)?.displayName ?? 'Alguém';
}

function mudarVoto(m: MessageBase, e: Enquete, ctx: CtxEnquete, opcao: number): void {
  const minhas = e.votos[ctx.eu] ?? [];
  let novas: number[];
  if (e.multipla) novas = minhas.includes(opcao) ? minhas.filter((n) => n !== opcao) : [...minhas, opcao].sort((a, b) => a - b);
  else novas = minhas.includes(opcao) ? [] : [opcao];
  void votarNaEnquete(ctx.tipo, m.id, ctx.eu, novas).catch(() => showToast('Não deu para votar. Tente de novo.'));
}

/** O cartão da enquete dentro do balão. */
export function renderEnquete(m: MessageBase, ctx: CtxEnquete): HTMLElement {
  const e = m.enquete!;
  const canal = (m as { channelId?: string }).channelId;
  const acabou = terminou(e);
  const { porOpcao, pessoas } = contar(e);
  const ganhou = acabou ? vencedoras(e) : [];
  const minhas = e.votos[ctx.eu] ?? [];
  const votar = !acabou && podeVotar(ctx, canal);

  const opcoes = e.opcoes.map((texto, i) => {
    const quem = porOpcao[i] ?? [];
    const pct = porcentagem(quem.length, pessoas);
    const minha = minhas.includes(i);
    const venceu = ganhou.includes(i);
    const b = el(
      'button',
      {
        class: `enquete__opcao${minha ? ' is-minha' : ''}${venceu ? ' is-vencedora' : ''}`,
        type: 'button',
        'aria-pressed': String(minha),
        'aria-label': `${texto}: ${quem.length} ${quem.length === 1 ? 'voto' : 'votos'}, ${pct}%${minha ? ', seu voto' : ''}`,
        'data-opcao': String(i),
      },
      [
        el('span', { class: 'enquete__barra', style: `width:${pct}%` }),
        el('span', { class: 'enquete__marca', 'aria-hidden': 'true' }, [minha ? '✓' : '']),
        el('span', { class: 'enquete__texto' }, [texto, venceu ? ' 🏆' : '']),
        el('span', { class: 'enquete__rostos', 'aria-hidden': 'true' }, quem.slice(0, 3).map((u) => rosto(u, ctx))),
        el('span', { class: 'enquete__pct' }, [`${pct}%`]),
      ],
    );
    if (votar) b.addEventListener('click', () => mudarVoto(m, e, ctx, i));
    else b.disabled = true;
    return b;
  });

  const dica = acabou
    ? 'Encerrada · resultado final'
    : `${e.multipla ? 'Escolha uma ou mais' : 'Escolha uma'} · dá pra mudar o voto`;
  const verVotos = el('button', { class: 'enquete__ver', type: 'button' }, ['Ver votos']);
  verVotos.addEventListener('click', () => abrirVotos(m, ctx));
  const encerrar =
    !acabou && podeEncerrar(m, ctx, canal)
      ? (() => {
          const b = el('button', { class: 'enquete__encerrar', type: 'button' }, ['Encerrar']);
          b.addEventListener('click', () => {
            openModal({
              title: 'Encerrar enquete?',
              description: 'Ninguém mais vai poder votar. O resultado fica como está agora.',
              body: el('div'),
              confirmLabel: 'Encerrar',
              busyLabel: 'Encerrando…',
              onConfirm: async (c) => {
                c.setBusy(true);
                try {
                  await encerrarEnquete(ctx.tipo, m.id);
                  c.close();
                } catch {
                  c.setBusy(false);
                  c.setError('Não deu para encerrar. Tente de novo.');
                }
              },
            });
          });
          return b;
        })()
      : false;

  return el('div', { class: `enquete${acabou ? ' is-encerrada' : ''}${e.multipla ? ' is-multipla' : ''}`, 'data-enquete': m.id }, [
    el('span', { class: 'enquete__tag' }, ['📊 Enquete']),
    el('p', { class: 'enquete__pergunta' }, [m.body]),
    el('p', { class: 'enquete__dica' }, [dica]),
    el('div', { class: 'enquete__opcoes', role: 'group', 'aria-label': m.body }, opcoes),
    el('div', { class: 'enquete__pe' }, [
      el('span', { class: 'enquete__info' }, [
        el('b', {}, [`${pessoas} ${pessoas === 1 ? 'voto' : 'votos'}`]),
        ` · ${textoDoPrazo(e)}`,
      ]),
      encerrar,
      verVotos,
    ]),
  ]);
}

/** "Votos": quem votou em quê. */
export function abrirVotos(m: MessageBase, ctx: CtxEnquete): void {
  const e = m.enquete!;
  const { porOpcao, pessoas } = contar(e);
  const corpo = el(
    'div',
    { class: 'enquete-votos' },
    e.opcoes.map((texto, i) => {
      const quem = porOpcao[i] ?? [];
      const resumo = quem.length === 0 ? 'ninguém' : `${quem.length} ${quem.length === 1 ? 'voto' : 'votos'} · ${porcentagem(quem.length, pessoas)}%`;
      return el('section', { class: 'enquete-votos__opcao' }, [
        el('h3', {}, [el('span', {}, [texto]), el('small', {}, [resumo])]),
        ...quem.map((u) => el('div', { class: 'enquete-votos__pessoa' }, [rosto(u, ctx), nome(u, ctx)])),
      ]);
    }),
  );
  openModal({ title: 'Votos', description: m.body, body: corpo, confirmLabel: 'Fechar' });
}

/**
 * "Criar enquete": pergunta, 2 a 10 opções (arrasta pelo ⋮⋮ para mudar a
 * ordem), várias respostas e o prazo. `aoMandar` grava a mensagem.
 */
export function abrirCriarEnquete(perguntaInicial: string, aoMandar: (pergunta: string, enquete: EnqueteNova) => Promise<void>): void {
  const pergunta = el('input', {
    class: 'criar-enquete__campo',
    type: 'text',
    maxlength: MAX_PERGUNTA,
    placeholder: 'Ex.: Sábado à noite, a gente joga o quê?',
    'aria-label': 'Pergunta',
  }) as HTMLInputElement;
  pergunta.value = perguntaInicial.slice(0, MAX_PERGUNTA);

  const lista = el('div', { class: 'criar-enquete__opcoes' });
  const mais = el('button', { class: 'criar-enquete__mais', type: 'button' }, ['+ Adicionar opção']);

  function renumerar(): void {
    const linhas = [...lista.children] as HTMLElement[];
    linhas.forEach((linha, i) => {
      const campo = linha.querySelector('input')!;
      campo.placeholder = `Opção ${i + 1}`;
      campo.setAttribute('aria-label', `Opção ${i + 1}`);
      (linha.querySelector('.criar-enquete__tirar') as HTMLButtonElement).disabled = linhas.length <= MIN_OPCOES;
    });
    mais.hidden = linhas.length >= MAX_OPCOES;
  }

  function linhaDeOpcao(valor = ''): HTMLElement {
    const alca = el('span', { class: 'criar-enquete__alca', 'aria-hidden': 'true', title: 'Arraste para mudar a ordem' }, ['⋮⋮']);
    const campo = el('input', { class: 'criar-enquete__campo', type: 'text', maxlength: MAX_OPCAO }) as HTMLInputElement;
    campo.value = valor;
    const tirar = el('button', { class: 'criar-enquete__tirar', type: 'button', 'aria-label': 'Tirar opção' }, ['✕']);
    const linha = el('div', { class: 'criar-enquete__opcao' }, [alca, campo, tirar]);
    tirar.addEventListener('click', () => {
      if (lista.children.length <= MIN_OPCOES) return;
      linha.remove();
      renumerar();
    });
    // Arrastar pela alça (mouse e dedo): a linha troca de lugar com a vizinha que passar.
    alca.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      alca.setPointerCapture(ev.pointerId);
      linha.classList.add('is-arrastando');
      const mover = (mv: PointerEvent): void => {
        for (const outra of [...lista.children] as HTMLElement[]) {
          if (outra === linha) continue;
          const r = outra.getBoundingClientRect();
          if (mv.clientY > r.top && mv.clientY < r.bottom) {
            const antes = mv.clientY < r.top + r.height / 2;
            lista.insertBefore(linha, antes ? outra : outra.nextSibling);
            renumerar();
            break;
          }
        }
      };
      const soltar = (): void => {
        linha.classList.remove('is-arrastando');
        alca.removeEventListener('pointermove', mover);
        alca.removeEventListener('pointerup', soltar);
        alca.removeEventListener('pointercancel', soltar);
      };
      alca.addEventListener('pointermove', mover);
      alca.addEventListener('pointerup', soltar);
      alca.addEventListener('pointercancel', soltar);
    });
    return linha;
  }

  for (let i = 0; i < 3; i++) lista.append(linhaDeOpcao());
  renumerar();
  mais.addEventListener('click', () => {
    if (lista.children.length >= MAX_OPCOES) return;
    const nova = linhaDeOpcao();
    lista.append(nova);
    renumerar();
    nova.querySelector('input')!.focus();
  });

  const multipla = el('input', { type: 'checkbox', class: 'criar-enquete__chave-input' }) as HTMLInputElement;
  const chave = el('label', { class: 'criar-enquete__linha' }, [
    el('span', {}, ['Várias respostas', el('small', {}, ['Cada pessoa pode marcar mais de uma'])]),
    multipla,
    el('span', { class: 'criar-enquete__chave', 'aria-hidden': 'true' }),
  ]);

  let prazo = PRAZOS[1]!.ms;
  const chips = PRAZOS.map((p) => {
    const b = el('button', { class: 'criar-enquete__prazo', type: 'button', 'aria-pressed': String(p.ms === prazo) }, [p.rotulo]);
    b.addEventListener('click', () => {
      prazo = p.ms;
      for (const c of chips) c.setAttribute('aria-pressed', String(c === b));
    });
    return b;
  });

  const corpo = el('div', { class: 'criar-enquete' }, [
    el('label', { class: 'criar-enquete__rotulo' }, ['Pergunta', pergunta]),
    el('div', { class: 'criar-enquete__rotulo' }, [el('span', {}, ['Opções']), lista]),
    mais,
    chave,
    el('div', { class: 'criar-enquete__rotulo' }, [
      el('span', {}, ['Termina em']),
      el('div', { class: 'criar-enquete__prazos', role: 'group', 'aria-label': 'Termina em' }, chips),
    ]),
  ]);

  openModal({
    title: 'Criar enquete',
    description: `Até ${MAX_OPCOES} opções. Todo mundo vê quem votou em quê.`,
    body: corpo,
    confirmLabel: 'Mandar enquete',
    busyLabel: 'Mandando…',
    initialFocus: perguntaInicial === '' ? pergunta : (lista.querySelector('input') as HTMLInputElement),
    onConfirm: async (c) => {
      const texto = pergunta.value.trim();
      const opcoes = ([...lista.querySelectorAll('input')] as HTMLInputElement[]).map((i) => i.value.trim()).filter((t) => t !== '');
      if (texto === '') return c.setError('Escreva a pergunta.');
      if (opcoes.length < MIN_OPCOES) return c.setError(`Escreva pelo menos ${MIN_OPCOES} opções.`);
      if (new Set(opcoes.map((o) => o.toLowerCase())).size < opcoes.length) return c.setError('Tem duas opções iguais.');
      c.setError('');
      c.setBusy(true);
      try {
        await aoMandar(texto, { opcoes, multipla: multipla.checked, fimMs: prazo === 0 ? 0 : Date.now() + prazo });
        c.close();
      } catch (erro) {
        c.setBusy(false);
        c.setError(erro instanceof Error && erro.message !== '' ? erro.message : 'Não deu para mandar a enquete. Tente de novo.');
      }
    },
  });
}
