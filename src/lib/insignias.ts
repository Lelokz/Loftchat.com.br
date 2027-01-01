/**
 * INSÍGNIAS (0.12.0): as 100, da mais fácil à mais difícil — e (0.12.5) as
 * especiais, que só o criador dá (Exclusiva) ou que são só dele (Especial).
 *
 * Cada uma diz QUAL contador olha (`conta`) e a META (`alvo`): ganha quem tem
 * `n[conta] >= alvo`. Os contadores moram em `insignias/{uid}.n` e só o
 * CARTEIRO mexe neles (carteiro/src/insignias.ts) — o app só mostra. Este
 * arquivo é o mesmo nos dois lados (como lib/permissoes.ts).
 *
 * Os desenhos ficam em components/insignias/desenhos.ts (o carteiro não
 * precisa deles).
 */

export type Raridade = 'comum' | 'incomum' | 'rara' | 'epica' | 'lendaria' | 'mitica' | 'exclusiva' | 'especial';

/** As cromadas (0.12.5): metal com reflexo de arco-íris; a cor do nome que brilha. */
export type Cromo = 'roxo' | 'ouro' | 'prata';

export interface Insignia {
  id: string;
  categoria: string;
  /** Qual desenho (components/insignias/desenhos.ts). */
  icone: string;
  nome: string;
  desc: string;
  raridade: Raridade;
  /** I, II, III… (as que são uma série). */
  nivel?: number;
  /** Só aparece o "?" até ganhar. */
  secreta?: boolean;
  /** O contador (insignias/{uid}.n) e a meta. */
  conta: string;
  alvo: number;
  /** Cromada: o metal da medalha (e do nome de quem tem). */
  cromo?: Cromo;
  /** 0.15.5: insígnia de EVENTO (com o ano) — não conta na coleção, como as especiais. */
  evento?: string;
}

export const RARIDADES: Record<Raridade, { nome: string; a: string; b: string; borda: string; glifo: string; dificuldade: string }> = {
  comum: { nome: 'Comum', a: '#c3cad6', b: '#5b6577', borda: '#e2e8f0', glifo: '#fff', dificuldade: 'fácil' },
  incomum: { nome: 'Incomum', a: '#6ee7a0', b: '#13804a', borda: '#bbf7d0', glifo: '#fff', dificuldade: 'um pouco de esforço' },
  rara: { nome: 'Rara', a: '#7cb8ff', b: '#1d4fd8', borda: '#bfdbfe', glifo: '#fff', dificuldade: 'pra quem usa muito' },
  // 0.12.5: a épica ficou lilás (mais clara), para não confundir com o roxo cromado da Especial.
  epica: { nome: 'Épica', a: '#f0dcff', b: '#b98ae8', borda: '#fbf3ff', glifo: '#4b2470', dificuldade: 'difícil' },
  lendaria: { nome: 'Lendária', a: '#ffe58a', b: '#c47a06', borda: '#fff4c2', glifo: '#4a2a00', dificuldade: 'quase impossível' },
  // 0.15.0: acima da lendária (ideia do Arthur) — rubi em brasa, para as metas de anos.
  mitica: { nome: 'Mítica', a: '#ff9eb4', b: '#a3123d', borda: '#ffd3de', glifo: '#fff', dificuldade: 'pra poucos no mundo' },
  exclusiva: { nome: 'Exclusiva', a: '#f6f9ff', b: '#6f86ad', borda: '#ffffff', glifo: '#24324d', dificuldade: 'só o criador dá' },
  especial: { nome: 'Especial', a: '#e7d2ff', b: '#6a12e8', borda: '#f1e2ff', glifo: '#fff', dificuldade: 'uma só no Loft' },
};

/** Os pontos de cor de cada metal (o reflexo) e quanto do arco-íris aparece. */
export const CROMOS: Record<Cromo, { cores: string[]; borda: string; glifo: string; holo: number; brilho: string }> = {
  roxo: { cores: ['#2a0570', '#7a1dff', '#e7d2ff', '#9a3dff', '#3d0a9c', '#b46bff', '#f3e8ff', '#6a12e8'], borda: '#f1e2ff', glifo: '#fff', holo: 0.38, brilho: 'rgb(150 70 255 / 70%)' },
  ouro: { cores: ['#7a4d00', '#e0a419', '#fff6d5', '#d39a12', '#8a5a00', '#ffd76a', '#fffbe9', '#b37a05'], borda: '#fff3c8', glifo: '#4a2c00', holo: 0.22, brilho: 'rgb(255 200 80 / 45%)' },
  prata: { cores: ['#3f5376', '#9fb4d6', '#ffffff', '#8aa1c7', '#4a5d80', '#cfe0ff', '#f6f9ff', '#6f86ad'], borda: '#ffffff', glifo: '#24324d', holo: 0.3, brilho: 'rgb(170 200 255 / 45%)' },
};

/** As que não contam na coleção (ninguém consegue todas): Exclusiva e Especial. */
export function eEspecial(ins: Insignia): boolean {
  return ins.raridade === 'exclusiva' || ins.raridade === 'especial' || ins.evento !== undefined;
}

export const ORDEM_DAS_RARIDADES: Raridade[] = ['comum', 'incomum', 'rara', 'epica', 'lendaria', 'mitica', 'exclusiva', 'especial'];
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export const INSIGNIAS: Insignia[] = [];

function um(categoria: string, id: string, icone: string, nome: string, desc: string, raridade: Raridade, conta: string, alvo = 1, extra: Partial<Insignia> = {}): void {
  INSIGNIAS.push({ categoria, id, icone, nome, desc, raridade, conta, alvo, ...extra });
}

/**
 * Uma série: metas e raridades na ordem. 0.15.0: cada nível tem um NOME
 * PRÓPRIO (pedido do Léo: nada de "Tagarela I, II, III"). O número do nível
 * continua na medalha; os ids não mudam (quem já ganhou continua tendo).
 */
function serie(categoria: string, id: string, icone: string, nomes: string[], conta: string, metas: number[], raridades: Raridade[], texto: (meta: string) => string, escala = 1): void {
  metas.forEach((meta, i) =>
    um(categoria, `${id}${i + 1}`, icone, nomes[i] ?? `${nomes[0]} ${ROMANOS[i]}`, texto(meta.toLocaleString('pt-BR')), raridades[i]!, conta, meta * escala, { nivel: i + 1 }),
  );
}

/**
 * 0.20: um RAMO com os ids escritos à mão. Os que já existiam mantêm o id (quem
 * ganhou continua tendo) e os níveis novos (fácil embaixo, difícil em cima)
 * entram com id próprio. Pedido do Léo: todo ramo com fácil, média e difícil,
 * sem pulo grande entre um nível e o outro.
 */
type Nivel = [id: string, nome: string, meta: number, raridade: Raridade];
function ramo(categoria: string, icone: string, conta: string, niveis: Nivel[], texto: (meta: string, n: number) => string, escala = 1): void {
  niveis.forEach(([id, nome, meta, raridade], i) => um(categoria, id, icone, nome, texto(meta.toLocaleString('pt-BR'), meta), raridade, conta, meta * escala, { nivel: i + 1 }));
}

/* --- Conversa ------------------------------------------------------------- */
um('Conversa', 'primeira', 'primeira', 'Primeira mensagem', 'Mandou a primeira mensagem.', 'comum', 'mensagens');
ramo('Conversa', 'tagarela', 'mensagens', [['tagarela1', 'Papo Solto', 100, 'comum'], ['tagarela2', 'Tagarela', 1000, 'incomum'], ['tagarela3', 'Língua de Trapo', 5000, 'rara'], ['tagarela4', 'Rádio Pirata', 20000, 'epica'], ['tagarela_50mil', 'Microfone Aberto', 50000, 'lendaria'], ['tagarela5', 'Lenda do Chat', 100000, 'mitica']], (m) => `${m} mensagens.`);
serie('Conversa', 'semfolga', 'semfolga', ['Semana Cheia', 'Mês sem Faltar', 'Cem Dias de Papo', 'Ano Inteiro'], 'diasSeguidos', [7, 30, 100, 365], ['incomum', 'rara', 'epica', 'mitica'], (m) => `Conversou ${m} dias seguidos.`);
ramo('Conversa', 'coruja', 'madrugada', [['coruja_10', 'Olhos Abertos', 10, 'comum'], ['coruja', 'Coruja', 50, 'incomum'], ['coruja_250', 'Rei da Madrugada', 250, 'rara']], (m) => `${m} mensagens entre 2h e 5h.`);
ramo('Conversa', 'madrugador', 'cedo', [['madrugador_10', 'Cedinho', 10, 'comum'], ['madrugador', 'Madrugador', 50, 'incomum'], ['madrugador_250', 'Galo do Grupo', 250, 'rara']], (m) => `${m} mensagens entre 5h e 7h.`);
ramo('Conversa', 'respondao', 'respostas', [['respondao_50', 'Sempre Responde', 50, 'comum'], ['respondao', 'Respondão', 500, 'incomum'], ['respondao_2500', 'Réplica Infinita', 2500, 'rara']], (m) => `Respondeu ${m} mensagens.`);
ramo('Conversa', 'editor', 'editadas', [['editor_10', 'Corretor', 10, 'comum'], ['editor', 'Editor', 100, 'incomum'], ['editor_1000', 'Revisor Chefe', 1000, 'rara']], (m) => `Editou ${m} mensagens.`);
ramo('Conversa', 'fixador', 'fixadas', [['fixador_5', 'Alfinete', 5, 'comum'], ['fixador', 'Fixador', 25, 'incomum'], ['fixador_100', 'Mural do Grupo', 100, 'rara']], (m) => `Fixou ${m} mensagens.`);
ramo('Conversa', 'carteiro', 'encaminhadas', [['carteiro_10', 'Repassador', 10, 'comum'], ['carteiro', 'Carteiro', 50, 'incomum'], ['carteiro_500', 'Agência dos Correios', 500, 'rara']], (m) => `Encaminhou ${m} mensagens.`);

/* --- Mídia ----------------------------------------------------------------- */
ramo('Mídia', 'fotografo', 'fotos', [['fotografo1', 'Clique Rápido', 10, 'comum'], ['fotografo2', 'Olho de Lince', 100, 'incomum'], ['fotografo3', 'Paparazzi', 1000, 'rara'], ['fotografo4', 'Galeria de Arte', 5000, 'epica']], (m) => `${m} fotos.`);
ramo('Mídia', 'cineasta', 'videos', [['cineasta1', 'Diretor Estreante', 10, 'comum'], ['cineasta2', 'Cineasta', 100, 'incomum'], ['cineasta3', 'Hollywood', 500, 'rara']], (m) => `${m} vídeos.`);
serie('Mídia', 'locutor', 'locutor', ['Alô, Microfone', 'Locutor', 'Podcaster'], 'audios', [10, 100, 1000], ['comum', 'incomum', 'rara'], (m) => `${m} áudios.`);
ramo('Mídia', 'arquivista', 'arquivos', [['arquivista_10', 'Pasta Aberta', 10, 'comum'], ['arquivista', 'Arquivista', 50, 'incomum'], ['arquivista_250', 'Biblioteca', 250, 'rara']], (m) => `Mandou ${m} arquivos.`);
ramo('Mídia', 'figurinheiro', 'figurinhas', [['figurinheiro_10', 'Colador', 10, 'comum'], ['figurinheiro1', 'Figurinheiro', 50, 'incomum'], ['figurinheiro2', 'Álbum Completo', 500, 'rara']], (m) => `${m} figurinhas.`);
ramo('Mídia', 'fantasma', 'unicas', [['fantasma', 'Fantasma', 10, 'comum'], ['fantasma_50', 'Assombração', 50, 'incomum'], ['fantasma_200', 'Casa Mal-Assombrada', 200, 'rara']], (m) => `${m} visualizações únicas.`);
ramo('Mídia', 'leitor', 'transcricoes', [['leitor_5', 'Ouvido Curioso', 5, 'comum'], ['leitor', 'Leitor de lábios', 25, 'incomum'], ['leitor_100', 'Legendador', 100, 'rara']], (m) => `${m} transcrições.`);
ramo('Mídia', 'gifeiro', 'gifs', [['gifeiro_10', 'Animado', 10, 'comum'], ['gifeiro', 'Gifeiro', 100, 'incomum'], ['gifeiro_1000', 'Rei do GIF', 1000, 'rara']], (m) => `Mandou ${m} GIFs.`);

/* --- Reações --------------------------------------------------------------- */
serie('Reações', 'reator', 'reator', ['Dedinho Ligeiro', 'Reator', 'Chuva de Emojis'], 'reacoesDadas', [100, 1000, 10000], ['comum', 'incomum', 'epica'], (m) => `Deu ${m} reações.`);
serie('Reações', 'querido', 'querido', ['Gente Boa', 'Querido do Grupo', 'Ídolo'], 'reacoesRecebidas', [100, 1000, 10000], ['incomum', 'rara', 'epica'], (m) => `Recebeu ${m} reações.`);
um('Reações', 'emojis', 'emojis', 'Paleta de emojis', 'Usou 100 emojis diferentes.', 'incomum', 'emojisDiferentes', 100);
um('Reações', 'viral', 'viral', 'Viral', 'Uma mensagem com 10 reações.', 'rara', 'viral');
um('Reações', 'unanimidade', 'unanimidade', 'Unanimidade', 'Todo mundo de um servidor de 5+ reagiu.', 'epica', 'unanimidade');

/* --- Voz e vídeo (minutos) -------------------------------------------------- */
um('Voz e vídeo', 'chamada', 'chamada', 'Primeira chamada', 'Entrou numa chamada.', 'comum', 'minutosVoz');
serie('Voz e vídeo', 'vozativa', 'vozativa', ['Alô, Alô', 'Voz Ativa', 'Sempre na Call', 'Morador da Call', 'Dono da Frequência'], 'minutosVoz', [1, 10, 50, 200, 1000], ['comum', 'incomum', 'rara', 'epica', 'lendaria'], (m) => `${m} h em sala de voz.`, 60);
ramo('Voz e vídeo', 'ampulheta', 'maiorCallMin', [['maratonacall_2h', 'Papo Longo', 2, 'comum'], ['maratonacall', 'Maratona de call', 5, 'incomum'], ['maratonacall_10h', 'Call Sem Fim', 10, 'rara']], (m) => `${m} h seguidas numa chamada.`, 60);
ramo('Voz e vídeo', 'camera', 'minutosCamera', [['camera_1h', 'Rosto na Tela', 1, 'comum'], ['camera', 'Câmera ligada', 10, 'incomum'], ['camera_50h', 'Estrela da Webcam', 50, 'rara']], (m) => `${m} h de câmera.`, 60);
ramo('Voz e vídeo', 'apresentador', 'telas', [['apresentador_5', 'Olha Isso', 5, 'comum'], ['apresentador', 'Apresentador', 20, 'incomum'], ['apresentador_100', 'Palestrante', 100, 'rara']], (m) => `Compartilhou a tela ${m} vezes.`);
ramo('Voz e vídeo', 'telefonista', 'ligacoes', [['telefonista_5', 'Alô?', 5, 'comum'], ['telefonista', 'Telefonista', 50, 'incomum'], ['telefonista_250', 'Central Telefônica', 250, 'rara']], (m) => `${m} ligações no privado.`);
um('Voz e vídeo', 'salacheia', 'salacheia', 'Sala cheia', 'Chamada com 8 pessoas.', 'epica', 'salaCheia');
um('Voz e vídeo', 'callnoite', 'callnoite', 'Call da madrugada', 'Em chamada entre 3h e 5h.', 'incomum', 'callNoite');

/* --- Amigos e grupos -------------------------------------------------------- */
serie('Amigos e servidores', 'enturmado', 'enturmado', ['Primeiro Parça', 'Turminha', 'Enturmado', 'Popular'], 'amigos', [1, 5, 10, 25], ['comum', 'incomum', 'rara', 'epica'], (m) => `${m} ${m === '1' ? 'amigo' : 'amigos'}.`);
// 0.16.0: o foguinho de amizade (o maior que a pessoa já teve).
serie('Amigos e servidores', 'foguinho', 'foguinho', ['Faísca', 'Chama Acesa', 'Fogueira', 'Fogo Eterno'], 'maiorFoguinho', [7, 30, 100, 365], ['incomum', 'rara', 'epica', 'mitica'], (m) => `Foguinho de ${m} dias com um amigo.`);
um('Amigos e servidores', 'anfitriao', 'anfitriao', 'Anfitrião', 'Criou um servidor.', 'comum', 'gruposCriados');
serie('Amigos e servidores', 'fundador', 'fundador', ['Fundador', 'Prefeito', 'Rei do Pedaço'], 'maiorGrupo', [5, 15, 50], ['incomum', 'rara', 'lendaria'], (m) => `Seu servidor chegou a ${m} pessoas.`);
// 0.20: até 5 (o limite de convites por conta que vem aí).
ramo('Amigos e servidores', 'convidador', 'convidados', [['convidador_1', 'Porta Aberta', 1, 'comum'], ['convidador_3', 'Chamou a Galera', 3, 'incomum'], ['convidador', 'Convidador', 5, 'rara']], (m, n) => `${m} ${n === 1 ? 'pessoa entrou' : 'pessoas entraram'} pelo seu convite.`);
um('Amigos e servidores', 'arquiteto', 'arquiteto', 'Arquiteto', 'Servidor com 10 canais.', 'incomum', 'maisCanais', 10);
um('Amigos e servidores', 'moderador', 'moderador', 'Moderador', 'Tem um cargo que modera.', 'incomum', 'modera');

/* --- Jogos (o PC vê; minutos) ----------------------------------------------- */
um('Jogos', 'jogador', 'jogador', 'Jogador', 'Primeiro jogo que o PC viu.', 'comum', 'minutosJogo');
um('Jogos', 'perfilgamer', 'perfilgamer', 'Perfil gamer', 'Favorito e 5 de "ultimamente".', 'comum', 'perfilGamer');
serie('Jogos', 'horas', 'horas', ['Aquecendo', 'Viciadinho', 'Sem Dormir', 'Mil Horas', 'Lenda Gamer'], 'minutosJogo', [10, 100, 500, 1000, 5000], ['comum', 'incomum', 'rara', 'epica', 'mitica'], (m) => `${m} h jogando.`, 60);
serie('Jogos', 'colecionador', 'colecionador', ['Estante Cheia', 'Colecionador', 'Acervo Infinito'], 'jogosDiferentes', [10, 50, 150], ['incomum', 'rara', 'epica'], (m) => `${m} jogos diferentes.`);
serie('Jogos', 'maratona', 'maratona', ['Tarde Inteira', 'Madrugada Adentro', 'Sem Pausa'], 'maiorJogatinaMin', [4, 8, 12], ['incomum', 'rara', 'epica'], (m) => `${m} h seguidas no mesmo jogo.`, 60);
ramo('Jogos', 'dupla', 'maiorDuplaMin', [['dupla_10h', 'Parceiro de Jogo', 10, 'incomum'], ['dupla', 'Dupla dinâmica', 50, 'rara'], ['dupla_200h', 'Inseparáveis', 200, 'epica']], (m) => `${m} h no mesmo jogo junto com um amigo.`, 60);
um('Jogos', 'esquadrao', 'esquadrao', 'Esquadrão', '4 do servidor no mesmo jogo, juntos.', 'rara', 'esquadrao');
ramo('Jogos', 'fiel', 'maiorJogoMin', [['fiel_10h', 'Gostou do Jogo', 10, 'comum'], ['fiel', 'Fiel', 100, 'rara'], ['fiel_500h', 'Devoto', 500, 'epica']], (m) => `${m} h num jogo só.`, 60);
ramo('Jogos', 'naolarga', 'mesmoJogoDias', [['naolarga_7', 'Semana do Jogo', 7, 'incomum'], ['naolarga', 'Não larga', 30, 'rara'], ['naolarga_100', 'Casado com o Jogo', 100, 'epica']], (m) => `O mesmo jogo ${m} dias seguidos.`);
um('Jogos', 'explorador', 'explorador', 'Explorador', 'Jogos de 4 lojas diferentes.', 'rara', 'lojas', 4);
um('Jogos', 'diaum', 'diaum', 'Dia um', 'Jogou no dia do lançamento.', 'rara', 'diaUm');

/* --- Tempo de casa ----------------------------------------------------------- */
um('Tempo de casa', 'pioneiro', 'pioneiro', 'Pioneiro', 'Entrou no beta.', 'lendaria', 'pioneiro');
serie('Tempo de casa', 'aniversario', 'aniversario', ['Um Ano de Casa', 'Dois Anos de Casa', 'Veterano', 'Patrimônio do Loft'], 'anos', [1, 2, 3, 5], ['rara', 'epica', 'lendaria', 'mitica'], (m) => `${m} ${m === '1' ? 'ano' : 'anos'} de conta.`);
ramo('Tempo de casa', 'fielloft', 'diasAtivos', [['fielloft_30', 'Morador', 30, 'incomum'], ['fielloft', 'Fiel ao Loft', 100, 'rara'], ['fielloft_365', 'Coração do Loft', 365, 'epica']], (m) => `Usou o Loft em ${m} dias.`);
um('Tempo de casa', 'estiloso', 'estiloso', 'Estiloso', 'Perfil completo.', 'comum', 'perfilCompleto');

/* --- Especiais (dadas à mão, ver ESPECIAIS no carteiro) ---------------------- */
um('Especiais', 'criador', 'criador', 'Criador do Loftchat', 'Fez o Loftchat. Só existe uma.', 'especial', 'esp_criador', 1, { cromo: 'roxo' });
um('Especiais', 'confidente', 'confidente', 'Confidente', 'Amigo de confiança do criador.', 'exclusiva', 'esp_confidente', 1, { cromo: 'ouro' });
// O id continua "testador" (é o mesmo de antes); o nome novo é Linha de Frente.
um('Especiais', 'testador', 'linhadefrente', 'Linha de Frente', 'Testou o Loftchat no beta, com bug e tudo.', 'exclusiva', 'esp_testador', 1, { cromo: 'prata' });
// 0.13.0: conta bug CONFIRMADO pelo Reportar bug (Configurações), não reporte mandado.
serie('Especiais', 'bug', 'bug', ['Caçador de Bugs', 'Exterminador', 'Dedetizador Lendário'], 'bugs', [1, 5, 15], ['rara', 'epica', 'lendaria'], (m) => `${m} ${m === '1' ? 'bug confirmado' : 'bugs confirmados'}.`);
um('Especiais', 'primeiros', 'primeiros', 'Primeiros 10', 'Uma das 10 primeiras contas.', 'mitica', 'primeiros');
um('Especiais', 'lancamento', 'lancamento', 'Lançamento 1.0', 'Estava no Loft no dia da 1.0.', 'lendaria', 'esp_lancamento');

/* --- Eventos (0.15.5): uma por evento, com o ano ------------------------------ */
// 0.19.5: o Natal 2026 tem 3 níveis (na trilha de flocos: 50, 500 e 1200 ❄).
um('Eventos', 'natal2026', 'natal', 'Natal 2026', 'Juntou 50 flocos no Natal no Loft 2026.', 'incomum', 'evt_natal2026', 1, { evento: 'natal2026', nivel: 1 });
um('Eventos', 'natal2026b', 'natal', 'Espírito de Natal 2026', 'Juntou 500 flocos no Natal no Loft 2026.', 'epica', 'evt_natal2026', 2, { evento: 'natal2026', nivel: 2 });
um('Eventos', 'natal2026c', 'natal', 'Lenda do Natal 2026', 'Juntou 1.200 flocos no Natal no Loft 2026.', 'lendaria', 'evt_natal2026', 3, { evento: 'natal2026', nivel: 3 });
um('Eventos', 'treno2026', 'treno', 'Piloto de Trenó 2026', 'Chegou a 500 presentes na sacola na Corrida do Trenó.', 'lendaria', 'evt_treno2026', 1, { evento: 'natal2026' });

/* --- Secretas ----------------------------------------------------------------- */
const S = { secreta: true };
um('Secretas', 'virada', 'virada', 'Virada', 'Mensagem à meia-noite do Ano Novo.', 'epica', 'virada', 1, S);
um('Secretas', 'parabens', 'parabens', 'Parabéns, Loft', 'Conversou no aniversário do Loftchat.', 'rara', 'parabens', 1, S);
um('Secretas', 'risada', 'risada', 'Risada épica', 'Uma mensagem com 50 "k".', 'incomum', 'risada', 1, S);
um('Secretas', 'boanoite', 'boanoite', 'Boa noite', 'Disse "boa noite" 100 vezes.', 'incomum', 'boaNoite', 100, S);
// 0.16.0: o primeiro aniversário com o Loft (o presente do dia).
um('Secretas', 'parabensvoce', 'parabens', 'Parabéns pra você', 'Fez aniversário com o Loft.', 'rara', 'aniversarioNoLoft', 1, S);
um('Secretas', 'q404', 'q404', '4:04', 'Mensagem às 4h04.', 'incomum', 'q404', 1, S);
um('Secretas', 'colecao', 'colecao', 'Colecionadora', 'Ganhou 50 insígnias.', 'epica', '_ganhas', 50, S);
um('Secretas', 'completo', 'completo', 'Completo', 'Ganhou todas as outras.', 'mitica', '_ganhas', 99, S);
// "Todas as outras" = as normais (as especiais não entram na conta).
INSIGNIAS.find((i) => i.id === 'completo')!.alvo = INSIGNIAS.filter((i) => !eEspecial(i) && i.id !== 'completo').length;

export const POR_ID: ReadonlyMap<string, Insignia> = new Map(INSIGNIAS.map((i) => [i.id, i]));
export const CATEGORIAS: string[] = [...new Set(INSIGNIAS.map((i) => i.categoria))];

/** Quantas das normais (sem as especiais) estão nesta lista de ids. */
export function normaisGanhas(ids: Iterable<string>): number {
  return [...ids].filter((id) => POR_ID.get(id) !== undefined && !eEspecial(POR_ID.get(id)!)).length;
}

/** As que a pessoa ganha com estes contadores (fora as que já tem). */
export function novasInsignias(n: Record<string, number>, tem: ReadonlySet<string>): string[] {
  const novas: string[] = [];
  const ganhas = new Set(tem);
  // Duas passadas: "Colecionadora" e "Completo" contam as ganhas agora também.
  for (let volta = 0; volta < 2; volta += 1) {
    for (const ins of INSIGNIAS) {
      if (ganhas.has(ins.id)) continue;
      const valor = ins.conta === '_ganhas' ? [...ganhas].filter((id) => id !== ins.id && POR_ID.get(id) !== undefined && !eEspecial(POR_ID.get(id)!)).length : (n[ins.conta] ?? 0);
      if (valor >= ins.alvo) {
        ganhas.add(ins.id);
        novas.push(ins.id);
      }
    }
  }
  return novas;
}

/** "12.840 / 20.000" (as de minutos viram horas). Null = não tem contagem para mostrar. */
export function progresso(ins: Insignia, n: Record<string, number>, ganhas: number): { atual: number; alvo: number; texto: string; falta: string } | null {
  if (ins.alvo <= 1) return null;
  const emHoras = /Min$|^minutos/.test(ins.conta);
  const bruto = ins.conta === '_ganhas' ? ganhas : (n[ins.conta] ?? 0);
  const atual = Math.min(emHoras ? Math.floor(bruto / 60) : bruto, emHoras ? ins.alvo / 60 : ins.alvo);
  const alvo = emHoras ? ins.alvo / 60 : ins.alvo;
  const f = (x: number): string => x.toLocaleString('pt-BR');
  const sufixo = emHoras ? ' h' : '';
  return { atual, alvo, texto: `${f(atual)}${sufixo} / ${f(alvo)}${sufixo}`, falta: `faltam ${f(Math.max(0, alvo - atual))}${sufixo}` };
}
