import './evento.css';

import { avatarEl, el } from '../../lib/dom';
import { COSMETICO_POR_ID, NOME_DA_MOEDA } from '../../lib/cosmeticos';
import { adesivoSolto, comVisual } from '../../lib/cosmeticos-ui';
import { caixasDo, chaveDaCaixa, diaDeBrasilia } from '../../lib/eventos';
import type { Evento, Premio } from '../../lib/eventos';
import { abrirCaixa, completarEvento, mandarPontos, ouvirMeuEvento, recordesDe, resgatarMissao, testeDeEvento } from '../../lib/eventos-app';
import type { MeuEvento } from '../../lib/eventos-app';
import { POR_ID } from '../../lib/insignias';
import { medalha } from '../insignias/insignias-ui';
import { showToast } from '../toast/toast';
import { jogarPegaPresente } from './pega-presente';

/**
 * 0.15.5 A TELA DO EVENTO SAZONAL (o primeiro: Natal no Loft 2026). Abre pelo
 * botão do evento na barra de cima. Quatro partes: as caixinhas do
 * calendário, as missões, o mini-jogo (com o placar dos amigos) e o prêmio
 * final (a insígnia com o ano).
 */
export interface OpcoesDoEvento {
  uid: string;
  evento: Evento;
  /** Os amigos (uid → nome e foto), para o placar. */
  amigos: Array<{ uid: string; nome: string; initials: string; photo?: string | undefined }>;
  meuNome: string;
}

let aberto: (() => void) | null = null;

/** Um prêmio em palavras e com a amostra (moedas e/ou o cosmético). */
function premioEl(p: Premio): HTMLElement {
  const partes: HTMLElement[] = [];
  if (p.cosmetico !== undefined) {
    const c = COSMETICO_POR_ID.get(p.cosmetico);
    if (c !== undefined) {
      const amostra =
        c.tipo === 'adesivo'
          ? adesivoSolto(c.emoji ?? '⭐')
          : c.tipo === 'tema'
            ? el('span', { class: 'ev-premio__tema', 'aria-hidden': 'true' }, ['🎨'])
            : comVisual(avatarEl('', 'md', 'ev-premio__foto'), c.tipo === 'moldura' ? { moldura: c.id } : { aura: c.id });
      partes.push(el('span', { class: 'ev-premio__item' }, [amostra, el('span', {}, [c.nome])]));
    }
  }
  if ((p.moedas ?? 0) > 0) partes.push(el('span', { class: 'ev-premio__moedas' }, [`${NOME_DA_MOEDA.simbolo} ${p.moedas}`]));
  return el('span', { class: 'ev-premio' }, partes);
}

function textoDoPremio(p: Premio): string {
  const c = p.cosmetico === undefined ? undefined : COSMETICO_POR_ID.get(p.cosmetico);
  return [c?.nome, (p.moedas ?? 0) > 0 ? `${p.moedas} ${NOME_DA_MOEDA.varios}` : undefined].filter(Boolean).join(' + ');
}

export function abrirEvento(op: OpcoesDoEvento): void {
  aberto?.();
  const e = op.evento;
  let meu: MeuEvento = { caixas: new Set(), missoes: {}, recorde: 0, resgatou: new Set(), completou: false };
  let recordes = new Map<string, number>();
  const ocupado = new Set<string>();

  const veu = el('div', { class: 'ev-veu' });
  const neve = el('div', { class: 'ev-neve', 'aria-hidden': 'true' }, Array.from({ length: 36 }, (_, i) =>
    el('i', { style: `left:${(i * 29) % 100}%;animation-delay:${-(i * 0.7) % 9}s;animation-duration:${7 + (i % 5)}s;--tam:${3 + (i % 4)}px` }),
  ));
  const corpo = el('div', { class: 'ev-corpo' });
  const fecharBtn = el('button', { class: 'ev-fechar', type: 'button', 'aria-label': 'Fechar' }, ['×']);
  const caixa = el('div', { class: 'ev', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${e.nome} ${e.ano}`, tabindex: -1 }, [neve, fecharBtn, corpo]);

  function fechar(): void {
    parar();
    document.removeEventListener('keydown', tecla, true);
    veu.remove();
    caixa.remove();
    if (aberto === fechar) aberto = null;
  }
  const tecla = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape' && document.querySelector('.pp') === null) {
      ev.stopPropagation();
      fechar();
    }
  };
  fecharBtn.addEventListener('click', fechar);
  veu.addEventListener('click', fechar);

  const hoje = diaDeBrasilia();
  const fim = new Date(`${e.fim}T23:59:59-03:00`).getTime();
  const diasFaltam = Math.max(0, Math.ceil((fim - Date.now()) / 86_400_000));

  function secaoCaixas(): HTMLElement {
    const grade = el(
      'ol',
      { class: 'ev-caixas' },
      caixasDo(e).map(({ dia, premio }) => {
        const chave = chaveDaCaixa(dia);
        const aberta = meu.caixas.has(chave);
        const chegou = testeDeEvento() || dia <= hoje;
        const b = el(
          'button',
          {
            class: `ev-caixa${aberta ? ' is-aberta' : ''}${chegou ? '' : ' is-fechada'}${dia === hoje ? ' is-hoje' : ''}`,
            type: 'button',
            'data-dia': dia,
            'aria-label': aberta ? `Dia ${Number(dia.slice(8))}: ${textoDoPremio(premio)}` : chegou ? `Abrir a caixinha do dia ${Number(dia.slice(8))}` : `Dia ${Number(dia.slice(8))}: ainda não chegou`,
          },
          [
            el('span', { class: 'ev-caixa__dia' }, [String(Number(dia.slice(8)))]),
            aberta ? premioEl(premio) : el('span', { class: 'ev-caixa__icone', 'aria-hidden': 'true' }, [chegou ? '🎁' : '🔒']),
          ],
        ) as HTMLButtonElement;
        b.disabled = aberta || !chegou || ocupado.has(chave);
        b.addEventListener('click', () => {
          ocupado.add(chave);
          desenhar();
          void abrirCaixa(dia)
            .then((p) => showToast(`Caixinha do dia ${Number(dia.slice(8))}: ${textoDoPremio(p)}!`))
            .catch((err: unknown) => showToast(err instanceof Error ? err.message : 'Não deu agora.'))
            .finally(() => {
              ocupado.delete(chave);
              desenhar();
            });
        });
        return el('li', {}, [b]);
      }),
    );
    return el('section', { class: 'ev-secao' }, [
      el('h3', {}, ['Calendário de presentes']),
      el('p', { class: 'ev-sub' }, ['Uma caixinha por dia até o Natal. Perdeu um dia? Dá para abrir depois.']),
      grade,
    ]);
  }

  function secaoMissoes(): HTMLElement {
    const todas = e.missoes.every((m) => meu.resgatou.has(m.id));
    const lista = el(
      'ul',
      { class: 'ev-missoes' },
      e.missoes.map((m) => {
        const feito = Math.min(m.alvo, m.conta === 'recorde' ? meu.recorde : (meu.missoes[m.conta] ?? 0));
        const pegou = meu.resgatou.has(m.id);
        const pronto = feito >= m.alvo;
        let acao: HTMLElement;
        if (pegou) acao = el('span', { class: 'ev-missao__ok' }, ['✓ Pego']);
        else if (pronto) {
          const b = el('button', { class: 'ev-botao', type: 'button' }, [ocupado.has(m.id) ? 'Pegando…' : 'Pegar prêmio']) as HTMLButtonElement;
          b.disabled = ocupado.has(m.id);
          b.addEventListener('click', () => {
            ocupado.add(m.id);
            desenhar();
            void resgatarMissao(m.id)
              .then((p) => showToast(`${m.nome}: ${textoDoPremio(p)}!`))
              .catch((err: unknown) => showToast(err instanceof Error ? err.message : 'Não deu agora.'))
              .finally(() => {
                ocupado.delete(m.id);
                desenhar();
              });
          });
          acao = b;
        } else acao = el('span', { class: 'ev-missao__conta' }, [m.conta === 'minutosCall' ? `${feito} de ${m.alvo} min` : `${feito} de ${m.alvo}`]);
        return el('li', { class: `ev-missao${pegou ? ' is-pega' : pronto ? ' is-pronta' : ''}`, 'data-missao': m.id }, [
          el('div', { class: 'ev-missao__txt' }, [el('b', {}, [m.nome]), el('small', {}, [m.desc]), el('div', { class: 'ev-barra' }, [el('i', { style: `width:${Math.round((feito / m.alvo) * 100)}%` })])]),
          premioEl(m.premio),
          acao,
        ]);
      }),
    );
    const ins = POR_ID.get(e.insignia);
    let final: HTMLElement;
    if (meu.completou) final = el('p', { class: 'ev-final__txt' }, ['Você completou o evento! A insígnia já está no seu perfil.']);
    else if (todas) {
      const b = el('button', { class: 'ev-botao ev-botao--grande', type: 'button' }, ['Pegar a insígnia do evento']) as HTMLButtonElement;
      b.disabled = ocupado.has('final');
      b.addEventListener('click', () => {
        ocupado.add('final');
        desenhar();
        void completarEvento()
          .then(() => showToast(`Você completou o ${e.nome} ${e.ano}!`))
          .catch((err: unknown) => showToast(err instanceof Error ? err.message : 'Não deu agora.'))
          .finally(() => {
            ocupado.delete('final');
            desenhar();
          });
      });
      final = b;
    } else final = el('p', { class: 'ev-final__txt' }, ['Complete as 4 missões para ganhar a insígnia do evento.']);
    return el('section', { class: 'ev-secao' }, [
      el('h3', {}, ['Missões']),
      lista,
      el('div', { class: `ev-final${meu.completou ? ' is-feito' : ''}` }, [
        ins === undefined ? el('span') : medalha(ins, 56, meu.completou ? 'tem' : 'falta'),
        el('div', {}, [el('b', {}, [ins?.nome ?? e.nome]), el('small', {}, [`+ ${textoDoPremio(e.premioFinal)}`]), final]),
      ]),
    ]);
  }

  function secaoJogo(): HTMLElement {
    const jogar = el('button', { class: 'ev-botao ev-botao--grande', type: 'button' }, ['Jogar']);
    jogar.addEventListener('click', () => {
      const tela = jogarPegaPresente(e.jogo.segundos, (pontos) => {
        if (pontos === null) return;
        void mandarPontos(pontos)
          .then((r) => showToast(r.novo ? `Novo recorde: ${pontos} pontos! 🎉` : `${pontos} pontos (seu recorde: ${r.recorde}).`))
          .catch((err: unknown) => showToast(err instanceof Error ? err.message : 'Não deu para salvar os pontos.'))
          .finally(() => {
            window.setTimeout(() => tela.remove(), 900);
            void atualizarPlacar();
          });
      });
      caixa.append(tela);
    });
    const placar = [
      { uid: op.uid, nome: `${op.meuNome} (você)`, recorde: meu.recorde },
      ...op.amigos.map((a) => ({ uid: a.uid, nome: a.nome, recorde: recordes.get(a.uid) ?? 0 })),
    ]
      .filter((p) => p.recorde > 0)
      .sort((a, b) => b.recorde - a.recorde)
      .slice(0, 10);
    return el('section', { class: 'ev-secao ev-jogo' }, [
      el('h3', {}, [`🛷 ${e.jogo.nome}`]),
      el('p', { class: 'ev-sub' }, [e.jogo.desc]),
      el('div', { class: 'ev-jogo__linha' }, [jogar, el('span', { class: 'ev-jogo__recorde' }, [`Seu recorde: ${meu.recorde}`])]),
      el('span', { class: 'settings__label' }, ['Placar dos amigos']),
      placar.length === 0
        ? el('p', { class: 'ev-sub' }, ['Ninguém jogou ainda. Seja o primeiro!'])
        : el('ol', { class: 'ev-placar' }, placar.map((p, i) => el('li', { class: p.uid === op.uid ? 'is-eu' : '' }, [el('span', {}, [`${i + 1}º`]), el('span', {}, [p.nome]), el('b', {}, [String(p.recorde)])]))),
    ]);
  }

  function desenhar(): void {
    corpo.replaceChildren(
      el('header', { class: 'ev-topo' }, [
        el('span', { class: 'ev-topo__emoji', 'aria-hidden': 'true' }, [e.emoji]),
        el('div', {}, [
          el('h2', {}, [`${e.nome} ${e.ano}`]),
          el('p', {}, [diasFaltam <= 1 ? 'Último dia do evento!' : `Faltam ${diasFaltam} dias · até ${Number(e.fim.slice(8))}/12`]),
        ]),
      ]),
      el('div', { class: 'ev-colunas' }, [el('div', {}, [secaoCaixas(), secaoJogo()]), secaoMissoes()]),
    );
  }

  async function atualizarPlacar(): Promise<void> {
    recordes = await recordesDe(
      op.amigos.map((a) => a.uid),
      e,
    ).catch(() => recordes);
    if (caixa.isConnected) desenhar();
  }

  const parar = ouvirMeuEvento(op.uid, e, (m) => {
    meu = m;
    desenhar();
  });
  document.addEventListener('keydown', tecla, true);
  desenhar();
  void atualizarPlacar();
  document.body.append(veu, caixa);
  caixa.focus();
  aberto = fechar;
}

/** O botão do evento na barra de cima (só enquanto está no ar). */
export function botaoDoEvento(e: Evento, aoAbrir: () => void): HTMLElement {
  const b = el('button', { class: 'ev-pilula', type: 'button', title: `${e.nome} ${e.ano}` }, [
    el('span', { 'aria-hidden': 'true' }, [e.emoji]),
    el('span', { class: 'ev-pilula__nome' }, [e.nome]),
  ]);
  b.addEventListener('click', aoAbrir);
  return b;
}
