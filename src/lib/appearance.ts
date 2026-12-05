/**
 * APARÊNCIA PESSOAL (proposta A, etapa 5) — como o Loft fica NA MINHA TELA.
 *
 * Mora em `userPrivate/{uid}.appearance` (só eu leio), escutada ao vivo: mudar
 * no PC muda no celular. Uma cópia fica no aparelho (localStorage) só para o
 * app já abrir no tema certo, sem piscar o roxo padrão antes do login.
 *
 * Tudo aqui é LISTA FECHADA, menos a cor de destaque livre — e essa só entra
 * como `#rrggbb`, nunca como texto qualquer dentro do CSS.
 *
 * Os temas em si (as cores) estão em tokens.css, em `:root[data-tema=...]`.
 * Este arquivo só escolhe qual vale e calcula as variantes da cor livre.
 */

export const THEME_IDS = ['noite', 'breu', 'oceano', 'floresta', 'claro', 'natal2026'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const THEME_LABELS: Record<ThemeId, string> = {
  noite: 'Noite (padrão)',
  breu: 'Breu',
  oceano: 'Oceano',
  floresta: 'Floresta',
  claro: 'Claro',
  natal2026: 'Tema de Natal 2026',
};

/** 0.15.5: temas que são prêmio de evento (só aparecem para quem ganhou) → o cosmético. */
export const TEMAS_DE_EVENTO: Partial<Record<ThemeId, string>> = { natal2026: 'tema-natal-2026' };

/**
 * O fundo do chat de cada tema — o mesmo de tokens.css. Só serve para medir
 * o contraste do texto em destaque quando a cor é livre.
 */
const CHAT_DE: Record<ThemeId, string> = {
  noite: '#140f26',
  breu: '#07060b',
  oceano: '#0b1825',
  floresta: '#0c1a15',
  claro: '#faf9fd',
  natal2026: '#0c1914',
};

/** Cores de destaque prontas (além de "a do tema" e da livre). */
export const ACCENT_PRESETS: { label: string; hex: string }[] = [
  { label: 'Roxo', hex: '#7b3fe4' },
  { label: 'Azul', hex: '#2f6fd8' },
  { label: 'Verde', hex: '#1a8562' },
  { label: 'Rosa', hex: '#c2346f' },
  { label: 'Laranja', hex: '#b85c12' },
  { label: 'Vermelho', hex: '#c4323d' },
];

export const APP_FONT_IDS = ['nunito', 'leitura', 'sistema', 'classica'] as const;
export type AppFontId = (typeof APP_FONT_IDS)[number];

export const APP_FONTS: Record<AppFontId, { label: string; family: string }> = {
  nunito: { label: 'Nunito (padrão)', family: 'var(--font-nunito)' },
  leitura: {
    label: 'Leitura fácil',
    family: "'Atkinson Hyperlegible Next', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, 'Noto Color Emoji', sans-serif",
  },
  sistema: { label: 'Do sistema', family: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Color Emoji', sans-serif" },
  classica: { label: 'Clássica', family: "'Lora', Georgia, 'Noto Color Emoji', serif" },
};

/** Tamanho do texto das mensagens, em px. */
export const TEXT_SIZES = [12, 13, 14, 15, 16, 18, 20] as const;
export const DEFAULT_TEXT_SIZE = 14;

export const MESSAGE_STYLES = ['baloes', 'lista'] as const;
export type MessageStyle = (typeof MESSAGE_STYLES)[number];
export const MY_SIDES = ['direita', 'esquerda'] as const;
export type MySide = (typeof MY_SIDES)[number];
/** 0.20: para que lado arrastar a mensagem para responder (celular). */
export const SWIPE_SIDES = ['whatsapp', 'direita', 'esquerda'] as const;
export type SwipeSide = (typeof SWIPE_SIDES)[number];
/** 0.20: onde fica a coluna dos grupos no computador (no celular é sempre o painel). */
export const GROUP_SIDES = ['esquerda', 'cima', 'direita', 'baixo'] as const;
export type GroupSide = (typeof GROUP_SIDES)[number];
export const DENSITIES = ['confortavel', 'compacto'] as const;
export type Density = (typeof DENSITIES)[number];

/** As abas do painel da direita do grupo (o mesmo `AbaDoPainel` do group-panel). */
export const PANEL_TABS = ['agora', 'membros', 'midia', 'fixadas'] as const;
export type PanelTab = (typeof PANEL_TABS)[number];

export interface Appearance {
  theme: ThemeId;
  /** '' = a cor do tema; senão `#rrggbb`. */
  accent: string;
  font: AppFontId;
  textSize: number;
  /** Etapa 5b: balões ou lista; o lado das MINHAS (só nos balões); o ar entre elas. */
  messageStyle: MessageStyle;
  mySide: MySide;
  density: Density;
  /** Etapa 5d: painel da direita escondido no computador; quais abas; qual abre primeiro. */
  panelHidden: boolean;
  panelTabs: PanelTab[];
  panelFirst: PanelTab;
  /** Etapa 8b: o chat da sala de voz no painel da direita (ligado = aparece e carrega). */
  roomChat: boolean;
  /** 0.14.0: barras de rolagem à vista (padrão: escondidas — rola com a roda, o touchpad ou o dedo). */
  scrollbars: boolean;
  /** 0.14.5: modo daltônico (troca as cores que se confundem; as bolinhas já têm forma). */
  daltonico: Daltonico;
  /** 0.17.5 TEMA LIVRE (ideia do Lucas): a cor do FUNDO que a pessoa quiser ('' = a do tema). */
  fundoLivre: string;
  /** 0.20: arrastar para responder — 'whatsapp' = as dos outros para a direita, as minhas para a esquerda. */
  swipe: SwipeSide;
  /** 0.20: lugar dos grupos no computador. */
  groupSide: GroupSide;
}

export const DALTONICOS = ['nao', 'vermelhoVerde', 'azulAmarelo'] as const;
export type Daltonico = (typeof DALTONICOS)[number];

export const DEFAULT_APPEARANCE: Appearance = {
  theme: 'noite',
  accent: '',
  font: 'nunito',
  textSize: DEFAULT_TEXT_SIZE,
  messageStyle: 'baloes',
  mySide: 'direita',
  density: 'confortavel',
  panelHidden: false,
  panelTabs: [...PANEL_TABS],
  panelFirst: 'membros',
  roomChat: true,
  scrollbars: false,
  daltonico: 'nao',
  fundoLivre: '',
  swipe: 'whatsapp',
  groupSide: 'esquerda',
};

const HEX_RE = /^#[0-9a-f]{6}$/;

/** Lê o que veio do banco (ou do aparelho) com cuidado: o que não presta vira o padrão. */
export function parseAppearance(raw: unknown): Appearance {
  if (typeof raw !== 'object' || raw === null) return { ...DEFAULT_APPEARANCE };
  const r = raw as Record<string, unknown>;
  const accent = typeof r['accent'] === 'string' ? r['accent'].toLowerCase() : '';
  const size = r['textSize'];
  return {
    theme: THEME_IDS.includes(r['theme'] as ThemeId) ? (r['theme'] as ThemeId) : 'noite',
    accent: HEX_RE.test(accent) ? accent : '',
    font: APP_FONT_IDS.includes(r['font'] as AppFontId) ? (r['font'] as AppFontId) : 'nunito',
    textSize: TEXT_SIZES.includes(size as (typeof TEXT_SIZES)[number]) ? (size as number) : DEFAULT_TEXT_SIZE,
    messageStyle: MESSAGE_STYLES.includes(r['messageStyle'] as MessageStyle) ? (r['messageStyle'] as MessageStyle) : 'baloes',
    mySide: MY_SIDES.includes(r['mySide'] as MySide) ? (r['mySide'] as MySide) : 'direita',
    density: DENSITIES.includes(r['density'] as Density) ? (r['density'] as Density) : 'confortavel',
    ...painel(r),
    roomChat: r['roomChat'] !== false,
    scrollbars: r['scrollbars'] === true,
    daltonico: DALTONICOS.includes(r['daltonico'] as Daltonico) ? (r['daltonico'] as Daltonico) : 'nao',
    fundoLivre: typeof r['fundoLivre'] === 'string' && HEX_RE.test(r['fundoLivre'].toLowerCase()) ? r['fundoLivre'].toLowerCase() : '',
    swipe: SWIPE_SIDES.includes(r['swipe'] as SwipeSide) ? (r['swipe'] as SwipeSide) : 'whatsapp',
    groupSide: GROUP_SIDES.includes(r['groupSide'] as GroupSide) ? (r['groupSide'] as GroupSide) : 'esquerda',
  };
}

/** As abas na ordem de sempre, sem repetir; nenhuma válida = todas. A primeira tem de estar entre elas. */
function painel(r: Record<string, unknown>): Pick<Appearance, 'panelHidden' | 'panelTabs' | 'panelFirst'> {
  const lidas = Array.isArray(r['panelTabs']) ? [...(r['panelTabs'] as unknown[])] : null;
  // 0.8.0: a aba Mídia nasceu depois. Quem salvou as abas antes dela (sem a
  // marca `panelTabsV`) ganha a aba ligada; depois disso vale o que escolheu.
  if (lidas !== null && r['panelTabsV'] !== 2 && !lidas.includes('midia')) lidas.push('midia');
  const panelTabs = lidas === null ? [...PANEL_TABS] : PANEL_TABS.filter((t) => lidas.includes(t));
  const abas = panelTabs.length === 0 ? [...PANEL_TABS] : panelTabs;
  const primeira = r['panelFirst'] as PanelTab;
  return {
    panelHidden: r['panelHidden'] === true,
    panelTabs: abas,
    panelFirst: abas.includes(primeira) ? primeira : abas.includes('membros') ? 'membros' : abas[0]!,
  };
}

export function sameAppearance(a: Appearance, b: Appearance): boolean {
  return (
    a.theme === b.theme &&
    a.accent === b.accent &&
    a.font === b.font &&
    a.textSize === b.textSize &&
    a.messageStyle === b.messageStyle &&
    a.mySide === b.mySide &&
    a.density === b.density &&
    a.panelHidden === b.panelHidden &&
    a.panelTabs.join() === b.panelTabs.join() &&
    a.panelFirst === b.panelFirst &&
    a.roomChat === b.roomChat &&
    a.scrollbars === b.scrollbars &&
    a.daltonico === b.daltonico &&
    a.fundoLivre === b.fundoLivre &&
    a.swipe === b.swipe &&
    a.groupSide === b.groupSide
  );
}

/* --- contas de cor ------------------------------------------------------- */

type Rgb = [number, number, number];

function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
}

function mix(a: string, b: string, quantoDeB: number): string {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return hex([ar + (br - ar) * quantoDeB, ag + (bg - ag) * quantoDeB, ab + (bb - ab) * quantoDeB]);
}

function luminance(cor: string): number {
  const canal = (v: number): number => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = rgb(cor);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Contraste WCAG entre duas cores (1 a 21). */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

const BRANCO = '#ffffff';
const ESCURO = '#120d1f';

/**
 * As variantes de uma cor de destaque LIVRE, todas com contraste garantido:
 *  - texto/ícone por cima (`on`): branco ou quase-preto, o que ler melhor;
 *  - fundo do botão (`accent`): a cor, escurecida/clareada só se nem branco
 *    nem preto chegarem a 4.5:1 sobre ela;
 *  - hover: um passo na direção que AUMENTA o contraste com o `on`;
 *  - texto em destaque (`text`): a cor puxada para o claro (tema escuro) ou
 *    para o escuro (tema claro) até ler bem sobre o fundo do chat (≥ 4.5:1).
 */
export function accentVariants(cor: string, theme: ThemeId): { accent: string; hover: string; on: string; text: string } {
  let accent = cor;
  let on = contrast(BRANCO, accent) >= contrast(ESCURO, accent) ? BRANCO : ESCURO;
  for (let i = 0; i < 20 && contrast(on, accent) < 4.5; i++) {
    accent = mix(accent, on === BRANCO ? ESCURO : BRANCO, 0.08);
  }
  on = contrast(BRANCO, accent) >= contrast(ESCURO, accent) ? BRANCO : ESCURO;
  const hover = mix(accent, on === BRANCO ? ESCURO : BRANCO, 0.14);
  const fundo = CHAT_DE[theme];
  const alvo = theme === 'claro' ? ESCURO : BRANCO;
  let text = accent;
  for (let i = 0; i < 20 && contrast(text, fundo) < 4.5; i++) text = mix(text, alvo, 0.1);
  return { accent, hover, on, text };
}

/* --- aplicar na tela ----------------------------------------------------- */

const CHAVE_LOCAL = 'loft.aparencia';

/**
 * 0.17.5 TEMA LIVRE: as cores das superfícies a partir de UMA cor de fundo.
 * Fundo escuro → texto claro; fundo claro → texto escuro. As bordas e o
 * "passar o mouse" são a mesma cor um pouco mais clara (ou escura); o texto
 * apagado é puxado até ler bem (4.5:1) sobre o balão.
 */
export const TOKENS_DO_FUNDO = [
  '--surface-rail', '--surface-side', '--surface-chat', '--surface-raised', '--surface-bubble', '--surface-sunken',
  '--video-letterbox', '--surface-hover', '--border', '--border-strong', '--text-primary', '--text-secondary',
  '--text-muted', '--danger-on', '--card-veu-claro', '--card-veu-escuro', '--backdrop',
] as const;

export function coresDoFundo(base: string): { escuro: boolean; cores: Record<(typeof TOKENS_DO_FUNDO)[number], string> } {
  const escuro = luminance(base) < 0.3;
  const longe = escuro ? BRANCO : '#000000';
  const fundo = escuro ? '#000000' : BRANCO;
  const bubble = mix(base, longe, escuro ? 0.1 : 0.06);
  let muted = mix(base, longe, escuro ? 0.6 : 0.58);
  for (let i = 0; i < 20 && contrast(muted, bubble) < 4.5; i++) muted = mix(muted, longe, 0.12);
  let secondary = mix(base, longe, escuro ? 0.7 : 0.68);
  for (let i = 0; i < 20 && contrast(secondary, base) < 5.5; i++) secondary = mix(secondary, longe, 0.12);
  const rail = mix(base, escuro ? '#000000' : '#000000', escuro ? 0.35 : 0.07);
  return {
    escuro,
    cores: {
      '--surface-rail': rail,
      '--surface-side': mix(base, longe, escuro ? 0.04 : 0.03),
      '--surface-chat': base,
      '--surface-raised': mix(base, longe, escuro ? 0.05 : 0.02),
      '--surface-bubble': bubble,
      '--surface-sunken': mix(base, fundo === BRANCO ? '#000000' : '#000000', escuro ? 0.5 : 0.1),
      '--video-letterbox': mix(base, '#000000', 0.6),
      '--surface-hover': mix(base, longe, escuro ? 0.09 : 0.08),
      '--border': mix(base, longe, escuro ? 0.15 : 0.14),
      '--border-strong': mix(base, longe, escuro ? 0.26 : 0.26),
      '--text-primary': escuro ? '#f3f0fa' : '#17121f',
      '--text-secondary': secondary,
      '--text-muted': muted,
      '--danger-on': base,
      '--card-veu-claro': `${base}99`,
      '--card-veu-escuro': `${base}dd`,
      '--backdrop': `${rail}99`,
    },
  };
}

/** Põe a aparência na página inteira (o `<html>`). */
export function applyAppearance(a: Appearance): void {
  const raiz = document.documentElement;
  if (a.theme === 'noite') delete raiz.dataset['tema'];
  else raiz.dataset['tema'] = a.theme;
  // 0.17.5 TEMA LIVRE: o fundo escolhido passa por cima das cores do tema.
  if (a.fundoLivre !== '') {
    const { escuro, cores } = coresDoFundo(a.fundoLivre);
    // As cores dos nomes e o perigo do tema claro valem para fundo claro.
    if (escuro) delete raiz.dataset['tema'];
    else raiz.dataset['tema'] = 'claro';
    for (const [k, v] of Object.entries(cores)) raiz.style.setProperty(k, v);
    raiz.dataset['fundoLivre'] = 'sim';
  } else if (raiz.dataset['fundoLivre'] !== undefined) {
    for (const k of TOKENS_DO_FUNDO) raiz.style.removeProperty(k);
    delete raiz.dataset['fundoLivre'];
  }

  const props = ['--accent', '--accent-hover', '--accent-on', '--accent-text', '--accent-soft', '--accent-gradient'];
  if (a.accent === '') {
    for (const p of props) raiz.style.removeProperty(p);
  } else {
    const v = accentVariants(a.accent, a.theme);
    raiz.style.setProperty('--accent', v.accent);
    raiz.style.setProperty('--accent-hover', v.hover);
    raiz.style.setProperty('--accent-on', v.on);
    raiz.style.setProperty('--accent-text', v.text);
    // O "selecionado": a cor misturada no fundo da coluna do PRÓPRIO tema.
    raiz.style.setProperty('--accent-soft', `color-mix(in srgb, ${v.accent} 24%, var(--surface-side))`);
    raiz.style.setProperty('--accent-gradient', `linear-gradient(180deg, ${mix(v.accent, BRANCO, 0.18)}, ${v.accent})`);
  }

  if (a.font === 'nunito') raiz.style.removeProperty('--font-sans');
  else raiz.style.setProperty('--font-sans', APP_FONTS[a.font].family);

  if (a.textSize === DEFAULT_TEXT_SIZE) raiz.style.removeProperty('--font-size-msg');
  else raiz.style.setProperty('--font-size-msg', `${a.textSize}px`);

  // Jeito das mensagens (message-list.css): sem atributo = o de sempre.
  const marcar = (nome: string, valor: string, padrao: string): void => {
    if (valor === padrao) delete raiz.dataset[nome];
    else raiz.dataset[nome] = valor;
  };
  marcar('mensagens', a.messageStyle, 'baloes');
  // O lado só vale nos balões (na lista, todas ficam à esquerda de qualquer jeito).
  marcar('meuLado', a.messageStyle === 'lista' ? 'direita' : a.mySide, 'direita');
  marcar('densidade', a.density, 'confortavel');
  // 0.20: arrastar para responder (o gesto lê daqui: lib/arrastar-responder.ts).
  marcar('arrastar', a.swipe, 'whatsapp');
  marcar('painel', a.panelHidden ? 'escondido' : 'visivel', 'visivel');
  marcar('barras', a.scrollbars ? 'sim' : 'nao', 'nao');
  marcar('daltonico', a.daltonico, 'nao');
  // 0.20: sem o atributo = a barra de cima (o CSS de sempre); a esquerda é o padrão novo.
  marcar('grupos', a.groupSide, 'cima');
}

/** O que vai para o banco e para o aparelho: a aparência + a marca de que as abas já conhecem a Mídia. */
export function paraGuardar(a: Appearance): Appearance & { panelTabsV: number } {
  return { ...a, panelTabsV: 2 };
}

/** Guarda no aparelho para o próximo carregamento já abrir certo. */
export function rememberAppearance(a: Appearance): void {
  try {
    if (sameAppearance(a, DEFAULT_APPEARANCE)) localStorage.removeItem(CHAVE_LOCAL);
    else localStorage.setItem(CHAVE_LOCAL, JSON.stringify(paraGuardar(a)));
  } catch {
    /* sem armazenamento (aba anônima): só não lembra */
  }
}

/** A que ficou guardada no aparelho (ou o padrão). */
export function rememberedAppearance(): Appearance {
  try {
    const texto = localStorage.getItem(CHAVE_LOCAL);
    return texto === null ? { ...DEFAULT_APPEARANCE } : parseAppearance(JSON.parse(texto));
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

/* --- a da conta × a da prévia --------------------------------------------- */

/*
 * Nas Configurações a pessoa vê a mudança NA HORA, no app inteiro, antes de
 * salvar (prévia). Se a da conta chegar do banco no meio (salvou no celular),
 * ela fica guardada e a prévia continua na tela até ser salva ou desfeita.
 */
let daConta: Appearance = rememberedAppearance();
let previa: Appearance | null = null;

/** Chegou a aparência da conta (banco, ao vivo): guarda no aparelho e aplica. */
export function setAccountAppearance(a: Appearance): void {
  daConta = a;
  rememberAppearance(a);
  applyAppearance(previa ?? a);
}

/** Liga (com a aparência em teste) ou desliga (null) a prévia. */
export function previewAppearance(a: Appearance | null): void {
  previa = a;
  applyAppearance(a ?? daConta);
}

export function accountAppearance(): Appearance {
  return { ...daConta };
}
