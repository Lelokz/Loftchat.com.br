/*
 * ATALHOS (1.0, Configurações → Atalhos). As teclas valem até com um jogo na
 * frente: o uiohook-napi (MIT, binários prontos para Windows e Linux) escuta
 * o teclado do sistema todo e, diferente do globalShortcut do Electron, avisa
 * quando a tecla é SOLTA — o "Apertar para falar" precisa disso. A tecla não
 * é roubada: o jogo continua recebendo.
 *
 * As escolhas ficam neste PC, em atalhos.json. A página recebe 'loft:atalho'
 * ({ acao, fase: 'aperta' | 'solta' }) e faz o resto (microfone, sala...).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);

export const ACOES = ['mic', 'falar', 'surdo', 'sons', 'atender', 'desligar'];
const PADRAO = {
  quando: 'sempre',
  soltar: '200',
  teclas: {
    mic: { k: 50, ctrl: true, shift: true, alt: false, meta: false, nome: 'Ctrl+Shift+M' },
    falar: null,
    surdo: { k: 32, ctrl: true, shift: true, alt: false, meta: false, nome: 'Ctrl+Shift+D' },
    sons: null,
    atender: null,
    desligar: null,
  },
};

let hook = null;
let nomes = null;
let ligado = false;
let atalhos = structuredClone(PADRAO);
let capturando = null;
const apertadas = new Set();

function carregarHook() {
  if (hook !== null) return hook;
  try {
    const m = require('uiohook-napi');
    hook = m.uIOhook;
    nomes = new Map(Object.entries(m.UiohookKey).map(([nome, k]) => [k, nome]));
  } catch (erro) {
    console.error('Atalhos indisponíveis neste computador.', erro);
    hook = false;
  }
  return hook;
}

/** Tem como escutar o teclado aqui? (no Wayland puro só vale com o Loft na frente do XWayland) */
export function atalhosDisponiveis() {
  return carregarHook() !== false;
}

const MODIFICADORES = new Set(['Ctrl', 'CtrlRight', 'Shift', 'ShiftRight', 'Alt', 'AltRight', 'Meta', 'MetaRight']);
const NOMES_BONITOS = { Ctrl: 'Ctrl', Shift: 'Shift', Alt: 'Alt', Meta: 'Win', Space: 'Espaço', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', CapsLock: 'Caps Lock', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };

function nomeDaTecla(k) {
  const n = nomes.get(k) ?? `Tecla ${k}`;
  return NOMES_BONITOS[n] ?? n.replace(/^Numpad/, 'Num ');
}

function valida(t) {
  return t !== null && typeof t === 'object' && Number.isInteger(t.k) && typeof t.nome === 'string';
}

export function lerAtalhos(pasta) {
  try {
    const salvo = JSON.parse(readFileSync(join(pasta, 'atalhos.json'), 'utf8'));
    if (['sempre', 'loft'].includes(salvo.quando)) atalhos.quando = salvo.quando;
    if (['0', '200', '500'].includes(salvo.soltar)) atalhos.soltar = salvo.soltar;
    for (const a of ACOES) {
      if (salvo.teclas?.[a] === null) atalhos.teclas[a] = null;
      else if (valida(salvo.teclas?.[a])) atalhos.teclas[a] = salvo.teclas[a];
    }
  } catch {
    // Primeira vez (ou arquivo estragado): o padrão.
  }
  return atalhos;
}

function gravar(pasta) {
  try {
    writeFileSync(join(pasta, 'atalhos.json'), JSON.stringify(atalhos, null, 1));
  } catch (erro) {
    console.error('Não deu para gravar os atalhos.', erro);
  }
}

const mesmaCombinacao = (t, e) => t.k === e.keycode && t.ctrl === e.ctrlKey && t.shift === e.shiftKey && t.alt === e.altKey && t.meta === e.metaKey;

/** Liga ou desliga a escuta: só escuta se tem alguma tecla escolhida (ou capturando). */
function ajustarEscuta() {
  if (carregarHook() === false) return;
  const precisa = capturando !== null || ACOES.some((a) => atalhos.teclas[a] !== null);
  if (precisa === ligado) return;
  try {
    if (precisa) hook.start();
    else hook.stop();
    ligado = precisa;
  } catch (erro) {
    console.error('Não deu para ligar os atalhos.', erro);
  }
}

/**
 * @param {{ pasta: string, mandar: (acao: string, fase: string) => void, naFrente: () => boolean }} jeito
 */
export function ligarAtalhos({ pasta, mandar, naFrente }) {
  lerAtalhos(pasta);
  if (carregarHook() === false) return null;

  const aoApertar = (e) => {
    if (capturando !== null) {
      const nome = nomes.get(e.keycode);
      if (nome === 'Escape') return capturando(null);
      if (nome === 'Backspace' && !e.ctrlKey && !e.shiftKey && !e.altKey) return capturando('tirar');
      if (MODIFICADORES.has(nome)) return;
      const partes = [e.ctrlKey && 'Ctrl', e.shiftKey && 'Shift', e.altKey && 'Alt', e.metaKey && 'Win', nomeDaTecla(e.keycode)].filter(Boolean);
      return capturando({ k: e.keycode, ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey, meta: e.metaKey, nome: partes.join('+') });
    }
    // Segurar a tecla repete o keydown: só a primeira vale.
    if (apertadas.has(e.keycode)) return;
    if (atalhos.quando === 'loft' && !naFrente()) return;
    for (const a of ACOES) {
      const t = atalhos.teclas[a];
      if (t !== null && mesmaCombinacao(t, e)) {
        apertadas.add(e.keycode);
        mandar(a, 'aperta');
      }
    }
  };
  const aoSoltar = (e) => {
    if (!apertadas.delete(e.keycode)) return;
    for (const a of ACOES) {
      const t = atalhos.teclas[a];
      if (t === null || t.k !== e.keycode) continue;
      // "Ao soltar a tecla, o microfone fecha": o tempinho é daqui.
      if (a === 'falar' && atalhos.soltar !== '0') setTimeout(() => mandar(a, 'solta'), Number(atalhos.soltar));
      else mandar(a, 'solta');
    }
  };
  hook.on('keydown', aoApertar);
  hook.on('keyup', aoSoltar);
  // Nos testes (Xvfb não entrega tecla falsa para a escuta): a tecla entra direto aqui.
  if (process.env.LOFT_ATALHOS_TESTE === '1') {
    globalThis.__loftTecla = (tipo, e) => (tipo === 'aperta' ? aoApertar : aoSoltar)({ ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...e });
  }
  ajustarEscuta();

  return {
    ver: () => ({ ...atalhos, teclas: { ...atalhos.teclas } }),
    mudar(chave, valor) {
      if (chave === 'quando' && ['sempre', 'loft'].includes(valor)) atalhos.quando = valor;
      else if (chave === 'soltar' && ['0', '200', '500'].includes(valor)) atalhos.soltar = valor;
      else return null;
      gravar(pasta);
      return this.ver();
    },
    /** Espera a próxima tecla. Esc cancela; Backspace tira a tecla da ação. */
    capturar(acao) {
      if (!ACOES.includes(acao)) return Promise.resolve(null);
      capturando?.(null);
      return new Promise((resolver) => {
        const limite = setTimeout(() => capturando?.(null), 15_000);
        capturando = (tecla) => {
          clearTimeout(limite);
          capturando = null;
          if (tecla === 'tirar') atalhos.teclas[acao] = null;
          else if (tecla !== null) {
            // A mesma tecla em outra ação sai de lá (uma tecla, uma ação).
            for (const a of ACOES) if (atalhos.teclas[a] !== null && atalhos.teclas[a].nome === tecla.nome) atalhos.teclas[a] = null;
            atalhos.teclas[acao] = tecla;
          }
          if (tecla !== null) gravar(pasta);
          ajustarEscuta();
          resolver(this.ver());
        };
        ajustarEscuta();
      });
    },
    parar() {
      if (ligado) hook.stop();
      ligado = false;
    },
  };
}
