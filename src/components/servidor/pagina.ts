import { avatarEl, el, iconEl } from '../../lib/dom';
import { controllerIcon, menuIcon, peopleIcon, pessoaMaisIcon, etiquetaIcon, speakerIcon } from '../../lib/icons';
import { haQuantoTempo } from '../../lib/jogando';
import type { Jogando } from '../../lib/jogando';
import type { ChannelId, MemberId } from '../../types/models';
import { cartaoDosEventos } from '../eventos-grupo/eventos-grupo';
import type { AcoesDosEventos, DadosDosEventos } from '../eventos-grupo/eventos-grupo';
import { capaDoJogo } from '../jogos/jogos-ui';
import { fotoDoServidor, quantosOnline } from './capa';
import type { CaraDoServidor } from './capa';

/** Uma sala de voz com gente dentro. */
export interface SalaComGente {
  id: ChannelId;
  nome: string;
  estouAqui: boolean;
  pessoas: { uid: MemberId; displayName: string; initials: string; photo?: string | undefined; transmitindo: boolean }[];
}

export interface PaginaDados {
  servidor: CaraDoServidor & { description?: string | undefined };
  online: number;
  membros: number;
  salas: SalaComGente[];
  /** A sala que o botão oferece quando ninguém está em call (null = não posso entrar em nenhuma). */
  salaVazia: { id: ChannelId; nome: string } | null;
  jogando: { uid: MemberId; nome: string; initials: string; photo?: string | undefined; jogo: Jogando }[];
  podeConvidar: boolean;
  temCargosLivres: boolean;
  eventos: DadosDosEventos;
}

export interface PaginaAcoes {
  onEntrar: (canal: ChannelId) => void;
  onConvidar: () => void;
  onMeusCargos: () => void;
  onAbrirCanais: () => void;
  onAbrirMembros: () => void;
  eventos: AcoesDosEventos;
}

export interface PaginaPartes {
  element: HTMLElement;
  callBarSlot: HTMLElement;
  atualizar: (dados: PaginaDados) => void;
}

function nomes(lista: string[]): string {
  if (lista.length <= 1) return lista[0] ?? '';
  if (lista.length > 3) return `${lista.slice(0, 2).join(', ')} e mais ${lista.length - 2}`;
  return `${lista.slice(0, -1).join(', ')} e ${lista[lista.length - 1]!}`;
}

function botao(texto: string, icone: string | null, aoClicar: () => void, forte = false): HTMLElement {
  const b = el('button', { class: `servidor__botao${forte ? ' servidor__botao--forte' : ''}`, type: 'button' }, [icone !== null && iconEl(icone), texto]);
  b.addEventListener('click', aoClicar);
  return b;
}

function cartao(icone: string, titulo: string, filhos: HTMLElement[]): HTMLElement {
  return el('section', { class: 'servidor__cartao', 'aria-label': titulo }, [el('h2', {}, [iconEl(icone), titulo]), ...filhos]);
}

/**
 * 1.0 PÁGINA DO SERVIDOR: banner, descrição, quem está em call e quem está
 * jogando (o que antes ficava na aba "Agora" do painel da direita).
 */
export function renderPagina(inicial: PaginaDados, acoes: PaginaAcoes): PaginaPartes {
  const rolagem = el('div', { class: 'servidor__rolagem scroll-area' });
  const callBarSlot = el('div', { class: 'chat__callbar-slot' });
  const element = el('main', { class: 'chat servidor-pagina', 'aria-label': 'Página do servidor' }, [rolagem, callBarSlot]);
  let chave = '';

  function emCall(d: PaginaDados): HTMLElement {
    if (d.salas.length === 0) {
      const sala = d.salaVazia;
      return cartao(speakerIcon(18), 'Em call agora', [
        el('p', { class: 'servidor__vazio' }, ['Ninguém em call. Que tal chamar a turma?']),
        ...(sala === null ? [] : [botao(`Entrar em ${sala.nome}`, null, () => acoes.onEntrar(sala.id))]),
      ]);
    }
    return cartao(
      speakerIcon(18),
      'Em call agora',
      d.salas.map((s) => {
        const aoVivo = s.pessoas.find((p) => p.transmitindo);
        return el('div', { class: 'servidor__sala', 'data-sala': s.id }, [
          el('div', { class: 'servidor__linha' }, [
            el('div', { class: 'servidor__texto' }, [
              el('strong', {}, [s.nome, aoVivo !== undefined && el('span', { class: 'servidor__ao-vivo' }, ['AO VIVO'])]),
              el('small', {}, [aoVivo === undefined ? nomes(s.pessoas.map((p) => p.displayName)) : `${aoVivo.displayName} está transmitindo`]),
            ]),
            el(
              'span',
              { class: 'servidor__rostos' },
              s.pessoas.slice(0, 4).map((p) => el('span', { title: p.displayName, 'data-profile-uid': p.uid, tabindex: 0 }, [avatarEl(p.initials, 'md', '', p.photo, p.uid)])),
            ),
          ]),
          botao(s.estouAqui ? 'Voltar para a call' : aoVivo === undefined ? 'Entrar na call' : 'Assistir', null, () => acoes.onEntrar(s.id), true),
        ]);
      }),
    );
  }

  function atualizar(d: PaginaDados): void {
    // Só redesenha quando algo da página mudou: redesenhar à toa soltava o botão no meio do clique.
    const nova = JSON.stringify([d, d.jogando.map((p) => haQuantoTempo(p.jogo.desde))]);
    if (nova === chave) return;
    chave = nova;
    const topo = rolagem.scrollTop;
    const s = d.servidor;
    const canais = el('button', { class: 'servidor__gaveta', type: 'button', title: 'Abrir canais', 'aria-label': 'Abrir canais' }, [iconEl(menuIcon(20))]);
    canais.classList.add('chat__mobile-button', 'chat__mobile-button--left');
    canais.addEventListener('click', acoes.onAbrirCanais);
    const membros = el('button', { class: 'servidor__gaveta chat__mobile-button', type: 'button', title: 'Abrir membros', 'aria-label': 'Abrir membros' }, [iconEl(peopleIcon(20))]);
    membros.addEventListener('click', acoes.onAbrirMembros);
    rolagem.replaceChildren(
      el('div', { class: 'servidor__miolo' }, [
        el('div', { class: 'servidor__capa servidor__capa--aberta' }, [canais, membros]),
        el('div', { class: 'servidor__topo' }, [
          fotoDoServidor(s),
          el('div', { class: 'servidor__acoes' }, [
            d.temCargosLivres && botao('Meus cargos', etiquetaIcon(17), acoes.onMeusCargos),
            d.podeConvidar && botao('Convidar', pessoaMaisIcon(17), acoes.onConvidar, true),
          ]),
        ]),
        el('div', { class: 'servidor__nome' }, [
          el('h1', {}, [s.name]),
          s.description !== undefined && s.description !== '' && el('p', {}, [s.description]),
          el('div', { class: 'servidor__online' }, quantosOnline(d.online, d.membros)),
        ]),
        el('div', { class: 'servidor__cartoes' }, [
          cartaoDosEventos(d.eventos, acoes.eventos),
          emCall(d),
          d.jogando.length > 0 &&
            cartao(controllerIcon(18), 'Jogando agora', d.jogando.map((p) =>
              el('div', { class: 'servidor__linha servidor__jogando', 'data-profile-uid': p.uid, tabindex: 0 }, [
                avatarEl(p.initials, 'md', '', p.photo, p.uid),
                el('div', { class: 'servidor__texto' }, [el('strong', {}, [p.nome]), el('small', {}, [`${p.jogo.nome} · ${haQuantoTempo(p.jogo.desde)}`])]),
                capaDoJogo(p.jogo, 36, 48),
              ]),
            )),
        ]),
      ]),
    );
    rolagem.scrollTop = topo;
  }
  atualizar(inicial);
  return { element, callBarSlot, atualizar };
}
