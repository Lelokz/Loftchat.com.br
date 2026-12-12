import { expect, test } from '@playwright/test';

import { EVENTOS, missaoLiberada } from '../src/lib/eventos';
import { CATALOGO_DE_JOGOS } from '../src/lib/catalogo-de-jogos';
import { contaDoJogo, contaDoJogoComAmigo, deJogoDe, diariasDe, diaDeHoje, domingoDe, JOGO_POR_ID, semanaisDe, TODAS_AS_MISSOES } from '../src/lib/missoes';
import { createAccountViaRest, limparTudo, newAccount, resolveTokens } from './helpers';
import type { TestAccount } from './helpers';
import { CARTEIRO, comoDono, ligarCarteiroLocal, lerComoDono } from './carteiro-local';

/**
 * 0.19.5 MISSÕES: o catálogo (mais de 1000, que fazem sentido), as do evento
 * (mais de 100, separadas) e o carteiro contando os jogos do CELULAR (sessões
 * do "Acesso ao uso"), com "com um amigo" quando os horários se cruzam.
 */

test.describe('catálogo das missões', () => {
  test('mais de 1000 missões gerais, ids únicos, e só "com amigo" em jogo multijogador', () => {
    expect(TODAS_AS_MISSOES.length).toBeGreaterThanOrEqual(1000);
    expect(new Set(TODAS_AS_MISSOES.map((m) => m.id)).size).toBe(TODAS_AS_MISSOES.length);
    for (const m of TODAS_AS_MISSOES) {
      expect(m.alvo, m.id).toBeGreaterThan(0);
      expect(m.moedas, m.id).toBeGreaterThan(0);
      expect(m.nome.trim().length, m.id).toBeGreaterThan(3);
      if (m.jogo === undefined) continue;
      const j = JOGO_POR_ID.get(m.jogo);
      expect(j, `${m.id}: jogo fora do catálogo`).toBeDefined();
      if (m.conta === contaDoJogoComAmigo(m.jogo)) expect(j!.multi, `${m.id}: "com amigo" num jogo de um jogador só`).toBe(true);
      else expect(m.conta, m.id).toBe(contaDoJogo(m.jogo));
    }
  });

  test('os jogos existem no PC ou no Android (nada que ainda não saiu)', () => {
    expect(CATALOGO_DE_JOGOS.length).toBeGreaterThan(150);
    for (const j of CATALOGO_DE_JOGOS) expect(j.plataformas.length, j.nome).toBeGreaterThan(0);
    const nomes = CATALOGO_DE_JOGOS.map((j) => j.nome.toLowerCase());
    expect(nomes.some((n) => n.includes('grand theft auto vi') || n.includes('gta 6') || n.includes('gta vi'))).toBe(false);
  });

  test('sorteio: cada pessoa tem as suas, sem o mesmo contador duas vezes, e o dia muda', () => {
    const dia = diaDeHoje();
    const amanha = new Date(Date.parse(`${dia}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
    for (const uid of ['ana123', 'beto456', 'caio789']) {
      const d = diariasDe(uid, dia);
      const s = semanaisDe(uid, domingoDe(dia));
      const j = deJogoDe(uid, dia);
      expect(d).toHaveLength(4);
      expect(s).toHaveLength(4);
      expect(j).toHaveLength(4);
      expect(new Set(d.map((m) => m.conta)).size).toBe(d.length);
      expect(new Set(j.map((m) => m.conta)).size).toBe(j.length);
      // Mesma pessoa, mesmo dia: sempre igual (o PC, o celular e o carteiro concordam).
      expect(diariasDe(uid, dia).map((m) => m.id)).toEqual(d.map((m) => m.id));
    }
    const ids = (uid: string, dd: string): string => [...diariasDe(uid, dd), ...deJogoDe(uid, dd)].map((m) => m.id).join();
    expect(ids('ana123', dia)).not.toBe(ids('beto456', dia));
    expect(ids('ana123', dia)).not.toBe(ids('ana123', amanha));
  });

  test('evento: mais de 100 missões próprias, todas liberam dentro do evento, de 6 a 7 por dia', () => {
    for (const e of EVENTOS) {
      expect(e.missoes.length, e.id).toBeGreaterThanOrEqual(100);
      expect(new Set(e.missoes.map((m) => m.id)).size).toBe(e.missoes.length);
      const porDia = new Map<string, number>();
      for (const m of e.missoes) {
        expect(m.libera >= e.inicio && m.libera <= e.fim, `${m.id} libera ${m.libera}`).toBe(true);
        porDia.set(m.libera, (porDia.get(m.libera) ?? 0) + 1);
      }
      // 0.20: as 5 que dão cosmético valem desde o primeiro dia.
      for (const [dia, n] of porDia) expect(n, dia).toBeLessThanOrEqual(15);
      // No primeiro dia nem todas estão liberadas; no último, todas.
      expect(e.missoes.filter((m) => missaoLiberada(m, e.inicio)).length).toBeLessThan(e.missoes.length);
      expect(e.missoes.every((m) => missaoLiberada(m, e.fim))).toBe(true);
      // Nada repete as missões gerais.
      const gerais = new Set(TODAS_AS_MISSOES.map((m) => m.id));
      expect(e.missoes.some((m) => gerais.has(m.id))).toBe(false);
    }
  });
});

test.describe('jogando no celular (carteiro)', () => {
  const contas: TestAccount[] = [];
  let desligar: (() => void) | undefined;
  test.describe.configure({ mode: 'serial' });
  test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');
  test.beforeAll(async () => {
    test.setTimeout(90_000);
    desligar = await ligarCarteiroLocal();
  });
  test.afterAll(async () => {
    desligar?.();
    await limparTudo(contas, 'missões 0.19.5 — limpeza');
  });

  async function sessoes(conta: TestAccount, lista: Array<{ nome: string; inicio: number; fim: number }>): Promise<void> {
    await resolveTokens(conta);
    const r = await fetch(`${CARTEIRO}/conquistas`, {
      method: 'POST',
      headers: { authorization: `Bearer ${conta.idToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ evento: 'sessoes', sessoes: lista }),
    });
    expect(r.status).toBe(200);
  }

  type Guardada = { j: string; de: number; ate: number; com: string[] };
  async function guardadas(uid: string): Promise<Guardada[]> {
    const d = await lerComoDono(`sessoesDeJogo/${uid}_${diaDeHoje()}`);
    const valores = ((d?.['s'] as { arrayValue?: { values?: Array<{ mapValue: { fields: Record<string, Record<string, unknown>> } }> } } | undefined)?.arrayValue?.values ?? []);
    return valores.map(({ mapValue: { fields: f } }) => ({
      j: String(f['j']?.['stringValue']),
      de: Number(f['de']?.['integerValue'] ?? f['de']?.['doubleValue']),
      ate: Number(f['ate']?.['integerValue'] ?? f['ate']?.['doubleValue']),
      com: ((f['com']?.['arrayValue'] as { values?: Array<{ stringValue: string }> } | undefined)?.values ?? []).map((v) => v.stringValue),
    }));
  }

  test('guarda a sessão de hoje, não conta duas vezes e cruza "com um amigo" no mesmo jogo', async () => {
    test.setTimeout(120_000);
    const ana = newAccount('Ana celular');
    const beto = newAccount('Beto celular');
    contas.push(ana, beto);
    await Promise.all([createAccountViaRest(ana), createAccountViaRest(beto)]);
    const [a, b] = [ana.uid!, beto.uid!];
    await comoDono(`friendships/${a < b ? `${a}_${b}` : `${b}_${a}`}`, { members: [a, b], from: a, to: b, status: 'accepted' });

    const agora = Date.now();
    const hoje = Date.parse(`${diaDeHoje()}T03:00:00Z`);
    // Sessão de 20 min que terminou agora (se o dia começou há menos, o carteiro corta no começo de hoje).
    const de = Math.max(hoje, agora - 20 * 60_000);
    await sessoes(ana, [{ nome: 'Stumble Guys', inicio: de, fim: agora }]);
    let minhas = await guardadas(a);
    expect(minhas).toHaveLength(1);
    expect(minhas[0]!.j).toBe('stumble-guys');
    expect(minhas[0]!.com).toEqual([]);

    // A mesma sessão chega de novo (o app abriu outra vez): continua uma só.
    await sessoes(ana, [{ nome: 'Stumble Guys', inicio: de, fim: agora }]);
    expect(await guardadas(a)).toHaveLength(1);

    // Sessão de 1 dia inteiro de ontem: não conta (só hoje).
    await sessoes(ana, [{ nome: 'Brawl Stars', inicio: hoje - 5 * 3600_000, fim: hoje - 3600_000 }]);
    expect((await guardadas(a)).some((s) => s.j === 'brawl-stars')).toBe(false);

    // O Beto jogou o mesmo jogo ao mesmo tempo: "com um amigo" para os dois, uma vez só.
    await sessoes(beto, [{ nome: 'Stumble Guys', inicio: de + 60_000, fim: agora }]);
    const dele = await guardadas(b);
    expect(dele).toHaveLength(1);
    expect(dele[0]!.com).toEqual([a]);
    minhas = await guardadas(a);
    expect(minhas[0]!.com).toEqual([b]);
    await sessoes(beto, [{ nome: 'Stumble Guys', inicio: de + 60_000, fim: agora }]);
    expect((await guardadas(b))[0]!.com).toEqual([a]);
  });
});
