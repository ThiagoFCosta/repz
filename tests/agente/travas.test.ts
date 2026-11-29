// Conferências estáticas do conector (ARCHITECTURE 4.2, 7.2 e 11; D35):
// 1. toda tabela do banco tem a trava `agente_trava` (no laço da migração V1 ou numa política própria);
// 2. a Edge Function só alcança src/dominio (imports relativos com .ts) e pacotes npm: da lista fixa;
// 3. as tabelas que o conector lê existem e estão travadas.

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TABELAS_DE_LEITURA } from '../../src/dominio/agente/modelo';

const RAIZ = resolve(__dirname, '../..');
const MIGRACOES = join(RAIZ, 'supabase/migrations');
const sqls = readdirSync(MIGRACOES)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => ({ f, sql: readFileSync(join(MIGRACOES, f), 'utf8') }));
const tudo = sqls.map((x) => x.sql).join('\n');

// Tabelas que o laço da migração V1 cobre (RLS, permissões, trava e carimbo)
function tabelasDoLaco(): Set<string> {
  const laco = tudo.match(/foreach t in array array\[([\s\S]*?)\] loop/);
  return new Set([...(laco?.[1] ?? '').matchAll(/'(\w+)'/g)].map((m) => m[1]!));
}

describe('trava do conector em todas as tabelas', () => {
  it('cada create table public.X tem agente_trava', () => {
    const laco = tabelasDoLaco();
    expect(tudo).toMatch(/create policy agente_trava on public\.%I as restrictive/);
    const tabelas = [...tudo.matchAll(/create table public\.(\w+)/g)].map((m) => m[1]!);
    expect(tabelas.length).toBeGreaterThan(20);
    for (const t of tabelas)
      expect(
        laco.has(t) || new RegExp(`create policy agente_trava on public\\.${t}\\b`).test(tudo),
        `${t} sem agente_trava`,
      ).toBe(true);
  });

  it('a trava aceita token do conector só com cliente aprovado pelo dono do token (D41)', () => {
    const f = tudo.split('create function public.cliente_oauth_permitido()')[1]!.split('$$;')[0]!;
    expect(f).toMatch(/when \(auth\.jwt\(\) ->> 'client_id'\) is null then true/);
    expect(f).toMatch(
      /c\.user_id = auth\.uid\(\) and c\.client_id = \(auth\.jwt\(\) ->> 'client_id'\) and c\.revogado_em is null/,
    );
    // pelo conector, a lista de clientes é só leitura e a conta não pode ser excluída
    expect(tudo).toMatch(/create policy agente_so_le on public\.agente_clientes as restrictive for insert/);
    expect(tudo.split('create function public.excluir_minha_conta()')[1]).toMatch(
      /if public\.via_conector\(\) then\s+raise exception/,
    );
  });

  it('as tabelas lidas pelo conector existem e estão no laço travado', () => {
    const laco = tabelasDoLaco();
    for (const t of TABELAS_DE_LEITURA) expect(laco.has(t), t).toBe(true);
    for (const t of ['rascunhos', 'avisos', 'comentarios_agente', 'execucoes_rotina', 'agente_clientes'])
      expect(laco.has(t), t).toBe(true);
  });

  it('reservar_rascunho só pega rascunho pendente, no prazo e do próprio usuário', () => {
    // V7 (D60): a versão vigente é a última migração e a reserva sempre vence o last-write-wins
    const ultima = tudo
      .split('create or replace function public.reservar_rascunho(p_id uuid)')
      .at(-1)!
      .split('$$;')[0]!;
    expect(ultima).toMatch(/atualizado_em = greatest\(atualizado_em, now\(\)\)/);
    const f = tudo.split('create function public.reservar_rascunho(p_id uuid)')[1]!.split('$$;')[0]!;
    expect(f).toMatch(
      /user_id = auth\.uid\(\) and confirmado_em is null and descartado_em is null and expira_em > now\(\)/,
    );
  });
});

describe('grafo de imports da Edge Function (D35)', () => {
  const ENTRADA = join(RAIZ, 'supabase/functions/agente-mcp/index.ts');
  const PACOTES = [
    'npm:@modelcontextprotocol/server@2.4.0',
    'npm:@supabase/middleware@1.0.0',
    'npm:@supabase/server@1.9.2',
    'npm:zod@4.6.7',
  ];
  const importsDe = (codigo: string) =>
    [...codigo.matchAll(/(?:^|\n)\s*(?:import|export)[^'"]*?from\s+'([^']+)'/g)].map((m) => m[1]!);

  function alcancados(): Map<string, string> {
    const vistos = new Map<string, string>();
    const fila = [ENTRADA];
    while (fila.length) {
      const arq = fila.pop()!;
      if (vistos.has(arq)) continue;
      const codigo = readFileSync(arq, 'utf8');
      vistos.set(arq, codigo);
      for (const alvo of importsDe(codigo)) if (alvo.startsWith('.')) fila.push(resolve(dirname(arq), alvo));
    }
    vistos.delete(ENTRADA);
    return vistos;
  }

  it('a função só importa os pacotes fixados e src/dominio', () => {
    const entrada = readFileSync(ENTRADA, 'utf8');
    for (const alvo of importsDe(entrada)) {
      if (alvo.startsWith('npm:')) expect(PACOTES, alvo).toContain(alvo);
      else expect(alvo, alvo).toMatch(/^\.\.\/\.\.\/\.\.\/src\/dominio\/.+\.ts$/);
    }
  });

  it('tudo o que ela alcança fica em src/dominio, com imports relativos .ts e sem pacotes', () => {
    const arquivos = alcancados();
    expect(arquivos.size).toBeGreaterThan(10);
    const dominio = join(RAIZ, 'src', 'dominio') + sep;
    for (const [arq, codigo] of arquivos) {
      expect(arq.startsWith(dominio), arq).toBe(true);
      for (const alvo of importsDe(codigo)) {
        expect(alvo, `${arq}: import de pacote ${alvo}`).toMatch(/^\.{1,2}\//);
        expect(alvo, `${arq}: ${alvo} sem .ts`).toMatch(/\.ts$/);
      }
      // nada de relógio, DOM ou crypto implícitos no domínio (ids e "agora" chegam por parâmetro)
      expect(codigo, arq).not.toMatch(
        /\bDate\.now\(|new Date\(\)|crypto\.randomUUID|\bwindow\.|\bdocument\.|localStorage/,
      );
    }
  });
});
