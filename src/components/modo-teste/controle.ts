import { contadorDoEvento, diaDeBrasilia } from '../../lib/eventos';
import type { Evento } from '../../lib/eventos';
import { deJogoDe, diaDeHoje, diariasDe, domingoDe, feitoDe, pega, semanaisDe, textoDoProgresso } from '../../lib/missoes';
import type { Missao } from '../../lib/missoes';
import { aoMudarTeste, emTeste, entrarNoTeste, sairDoTeste } from '../../lib/modo-teste';
import { missaoLiberadaNoApp } from '../../lib/eventos-app';
import {
  completarMissaoDoEventoNoTeste,
  completarMissaoNoTeste,
  diaDoTeste,
  escolherDia,
  escolherEventoNoTeste,
  escolherMoedasNoTeste,
  eventoDoTeste,
  eventosParaTestar,
  moedasDoTeste,
  flocosNoTeste,
  meuEventoNoTeste,
  missoesNoTeste,
  quandoGanharInsigniaNoTeste,
  resetarTeste,
} from '../../lib/modo-teste-dados';
import type { UserProfile } from '../../types/models';
import { comecarTesteComOQueTenho } from '../inicio/dados';
import { mostrarAvisoDeInsignia } from '../insignias/insignias-ui';
import { verAtualizandoNoTeste } from '../atualizando/atualizando';
import { verOQueMudouNoTeste } from '../o-que-mudou/o-que-mudou';
import { faixaDoModoTeste, painelDeTeste } from './ui';
import type { DiaDoTeste, EventoParaTestar, MissaoDoTeste, TelaDeTeste } from './ui';

/**
 * 0.19.5 O MODO DE TESTE NA TELA: a faixa no alto e o painel de teste.
 * `ligarControleDoTeste` uma vez (app.ts); `entrarNoModoTeste` no botão do
 * Painel do Criador.
 */

let faixa: HTMLElement | null = null;
let painel: HTMLElement | null = null;
let painelAberto = false;
let confirmandoReset = false;
let uid = '';

function dias(e: Evento): DiaDoTeste[] {
  const lista: DiaDoTeste[] = [{ id: 'antes', nome: 'Antes', largo: true }];
  // Os dias das caixinhas (o plano: 15 a 25), e "Acabou".
  for (const dia of Object.keys(e.caixas).sort()) lista.push({ id: dia, nome: String(Number(dia.slice(8))) });
  lista.push({ id: 'fim', nome: 'Acabou', largo: true });
  return lista;
}

const dm = (dia: string): string => `${dia.slice(8)}/${dia.slice(5, 7)}`;

/** Os eventos para escolher, com as datas e se já acabou. */
function eventos(): EventoParaTestar[] {
  const hoje = diaDeBrasilia();
  return eventosParaTestar().map((e) => ({
    id: e.id,
    nome: `${e.nome} ${e.ano}`,
    quando: `${dm(e.inicio)} a ${dm(e.fim)} · ${hoje > e.fim ? 'acabou' : hoje >= e.inicio ? 'no ar' : 'marcado'}`,
  }));
}

function verTela(t: TelaDeTeste): void {
  if (t === 'atualizando') verAtualizandoNoTeste();
  else if (t === 'consertado') verOQueMudouNoTeste('janela', 'patch');
  else verOQueMudouNoTeste(t === 'atualizou-aviso' ? 'aviso' : 'janela', 'versao');
}

/** As missões do painel: as do evento, depois as do Loft (diárias, de jogo, semanais). */
function missoes(e: Evento | null): Array<MissaoDoTeste & { completar: () => void }> {
  const lista: Array<MissaoDoTeste & { completar: () => void }> = [];
  if (e !== null && diaDoTeste() !== 'antes' && diaDoTeste() !== 'fim') {
    const meu = meuEventoNoTeste();
    // Só as já liberadas no dia escolhido (são mais de 100 no evento).
    for (const m of e.missoes.filter((x) => missaoLiberadaNoApp(x, e))) {
      const feito = Math.min(m.alvo, contadorDoEvento(meu, m.conta));
      lista.push({
        id: m.id,
        icone: m.icone,
        nome: m.nome,
        progresso: m.conta.startsWith('recordes.') ? `recorde ${feito}` : `${feito} de ${m.alvo}${m.unidade === 'min' ? ' min' : ''}`,
        feita: meu.pegas.has(m.id),
        completar: () => completarMissaoDoEventoNoTeste(e, m.id),
      });
    }
  }
  const p = missoesNoTeste();
  const hoje = diaDeHoje();
  const doLoft: Missao[] = [...diariasDe(uid, hoje), ...deJogoDe(uid, hoje), ...semanaisDe(uid, domingoDe(hoje))];
  for (const m of doLoft) {
    lista.push({ id: m.id, icone: m.icone, nome: m.nome, progresso: textoDoProgresso(m, feitoDe(m, p)), feita: pega(m, p), completar: () => completarMissaoNoTeste(m) });
  }
  return lista;
}

function desenhar(): void {
  if (!emTeste()) {
    faixa?.remove();
    painel?.remove();
    faixa = null;
    painel = null;
    return;
  }
  const novaFaixa = faixaDoModoTeste({
    painelAberto,
    aoPainel: () => {
      painelAberto = !painelAberto;
      confirmandoReset = false;
      desenhar();
    },
    aoSair: sairDoTeste,
  });
  if (faixa === null) document.body.append(novaFaixa);
  else faixa.replaceWith(novaFaixa);
  faixa = novaFaixa;

  if (!painelAberto) {
    painel?.remove();
    painel = null;
    return;
  }
  const e = eventoDoTeste();
  const lista = missoes(e);
  const rolagem = painel?.querySelector('.mt-painel__rolar')?.scrollTop ?? 0;
  const novo = painelDeTeste({
    moedas: moedasDoTeste(),
    eventos: eventos(),
    evento: e === null ? null : e.id,
    dias: e === null ? [] : dias(e),
    dia: diaDoTeste(),
    flocos: meuEventoNoTeste().flocos,
    missoes: lista,
    confirmandoReset,
    aoMoedas: (m) => escolherMoedasNoTeste(m),
    aoEvento: (id) => escolherEventoNoTeste(id),
    aoDia: (d) => escolherDia(d),
    aoTela: (t) => {
      // A tela aparece por cima de tudo: o painel fecha para ela ficar à vista.
      painelAberto = false;
      desenhar();
      verTela(t);
    },
    aoFlocos: (n) => {
      if (e !== null) flocosNoTeste(n);
    },
    aoCompletar: (id) => {
      for (const m of lista) if (!m.feita && (id === null || m.id === id)) m.completar();
    },
    aoResetar: () => {
      confirmandoReset = true;
      desenhar();
    },
    aoConfirmarReset: (sim) => {
      confirmandoReset = false;
      if (sim) resetarTeste();
      else desenhar();
    },
    aoFechar: () => {
      painelAberto = false;
      desenhar();
    },
  });
  if (painel === null) document.body.append(novo);
  else painel.replaceWith(novo);
  painel = novo;
  novo.querySelector('.mt-painel__rolar')?.scrollTo({ top: rolagem });
}

/** Uma vez, ao montar o app: a faixa e o painel seguem o modo de teste. */
export function ligarControleDoTeste(meuUid: string, _meuPerfil: () => UserProfile | null, aoVerInsignia: () => void): () => void {
  uid = meuUid;
  quandoGanharInsigniaNoTeste((ins) => mostrarAvisoDeInsignia(ins, { onVer: aoVerInsignia }));
  const parar = aoMudarTeste(desenhar);
  const tecla = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape' && painelAberto && emTeste() && document.querySelector('.in-modal, dialog[open]') === null) {
      painelAberto = false;
      desenhar();
    }
  };
  document.addEventListener('keydown', tecla);
  return () => {
    parar();
    document.removeEventListener('keydown', tecla);
  };
}

/** O botão "Entrar no modo de teste" (Painel do Criador). */
export function entrarNoModoTeste(): void {
  if (emTeste()) return;
  comecarTesteComOQueTenho();
  painelAberto = true;
  entrarNoTeste();
}
