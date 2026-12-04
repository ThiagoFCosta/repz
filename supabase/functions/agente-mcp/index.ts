/**
 * Edge Function `agente-mcp` (docs/v2/ARCHITECTURE.md, seção 11): conector MCP (Streamable HTTP) do Claude para o
 * Repz. Mesmo arranjo da função do Prisma (D35, D41), sem cifragem (D43) e sem admin: cada usuário conecta o Claude à
 * PRÓPRIA conta.
 * - `withOAuthProtectedResource` publica `/oauth-protected-resource` e põe o `WWW-Authenticate` no 401 (descoberta);
 * - `withSupabase({ auth: 'user' })` valida o token OAuth (ES256, JWKS do projeto) e entrega um cliente com o token do
 *   próprio usuário: sem `service_role`, o RLS (com a trava `agente_trava`) vale para tudo, então o Claude do Thiago
 *   não lê os dados do irmão;
 * - o portão (src/dominio/agente/portao.ts) confere o `client_id` aprovado pelo dono do token e 60 chamadas/minuto;
 * - leituras, prévias, validação e montagem das linhas são as funções puras de src/dominio (D44): a função só liga;
 * - gravações sempre em dois passos: `preparar_*` guarda o rascunho e devolve a prévia; só `confirmar`, depois do "sim",
 *   reserva o rascunho (RPC) e grava com `origem = 'agente'` (planos) ou 'print'/'manual' (registros, D57);
 * - só texto, sem confirmação: avisos, comentários do coach e a marca de execução das rotinas.
 * Fica para o V8: `auditoria_motor`, `teste_retroativo` e `preparar_parametros_motor` (não registradas aqui).
 * Logs sem valores, nomes ou conteúdo. Publicar com `npx supabase functions deploy agente-mcp --no-verify-jwt --use-api`
 * (a descoberta chega sem token).
 */
import { createMcpHandler, McpServer } from 'npm:@modelcontextprotocol/server@2.4.0';
import { pipeline } from 'npm:@supabase/middleware@1.0.0';
import { withOAuthProtectedResource, withSupabase } from 'npm:@supabase/server@1.9.2';
import { z } from 'npm:zod@4.6.7';
import { hojeNoFuso } from '../../../src/dominio/datas.ts';
import { conferirPortao, LimiteDeChamadas, type ClaimsDoToken } from '../../../src/dominio/agente/portao.ts';
import type { Brutos, Linha, TabelaDeLeitura } from '../../../src/dominio/agente/modelo.ts';
import {
  INSTRUCOES_DO_SERVIDOR,
  montarContexto,
  TABELAS_DO_CONTEXTO,
  textoDoContexto,
} from '../../../src/dominio/agente/contexto.ts';
import {
  avisosPendentes,
  cardio,
  CONJUNTOS_EXPORTACAO,
  corpo,
  dietaVigente,
  exportarDados,
  historicoExercicio,
  NOMES_CONJUNTOS,
  Pendencia,
  prontidao,
  referencias,
  sugestoes,
  TABELAS_DIETA,
  TABELAS_HISTORICO,
  TABELAS_SUGESTOES,
  TABELAS_TREINOS,
  treinos,
  type Resposta,
} from '../../../src/dominio/agente/consultas.ts';
import {
  prepararPlanoAlimentar,
  prepararPlanoTreino,
  prepararRegistro,
  TABELAS_PREPARO,
  type Preparo,
  type TipoRascunho,
} from '../../../src/dominio/agente/rascunhos.ts';
import {
  confirmarRascunho,
  descartarRascunho,
  ErroRascunho,
  guardarRascunho,
  type BancoRascunhos,
  type LinhaRascunho,
} from '../../../src/dominio/agente/executar.ts';
import {
  ALVOS_COMENTARIO,
  ErroTexto,
  gravarComentario,
  registrarAviso,
  registrarExecucao,
  ROTINAS,
  TIPOS_AVISO,
  type BancoTextos,
} from '../../../src/dominio/agente/textos.ts';

const limite = new LimiteDeChamadas(60, 60_000);
const POR_PAGINA = 1000; // limite padrão de linhas por resposta do Supabase
const VERSAO = '0.7.0';

const recusa = (status: 403 | 429) =>
  new Response(JSON.stringify({ error: status === 429 ? 'muitas_chamadas' : 'acesso_negado' }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const SO_LEITURA = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const PREPARO = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const SEM_CONFIRMACAO = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe('AAAA-MM-DD (padrão: hoje). "Ontem" você resolve antes.');
const opc = <T extends z.ZodTypeAny>(t: T) => t.nullable().optional();

// Plano alimentar em JSON (quando o PDF do NutriDiet não serve): forma conferida aqui, regras no domínio
const ITEM = z.object({
  nome: z.string().min(1).max(120).describe('Como o nutricionista escreveu ("Arroz branco")'),
  gramas: opc(z.number()).describe('Gramas; sem gramas, o app estima pela medida caseira'),
  quantidade: opc(z.number()),
  medida: opc(z.string().max(60)).describe('"colher de sopa", "unidade média"'),
  alimento_id: opc(z.string().uuid()).describe('Só se souber o id da base TACO; vazio = o app vincula'),
});
const PLANO_ALIMENTAR = z.object({
  profissional: opc(z.string().max(120)),
  data_consulta: opc(data),
  dias: z
    .array(
      z.object({
        nome: z.string().min(1).max(60).describe('Tipo de dia ("Perna + Bike", "Descanso")'),
        descanso: opc(z.boolean()),
        sessoes: opc(z.array(z.string().max(80))).describe('Sessões do plano de treino que usam este dia'),
        notas: opc(z.array(z.string().max(300))),
        refeicoes: z
          .array(
            z.object({
              nome: z.string().min(1).max(60),
              horario: z.string().describe('HH:MM'),
              itens: z.array(ITEM).min(1).max(40),
            }),
          )
          .min(1)
          .max(12),
      }),
    )
    .min(1)
    .max(10),
});

Deno.serve(
  pipeline(
    [
      withOAuthProtectedResource({ errors: { detailed: false } }),
      withSupabase({ auth: 'user', errors: { detailed: false } }),
    ],
    async (req, { supabase, jwtClaims }) => {
      const portao = await conferirPortao(
        jwtClaims as ClaimsDoToken | null,
        {
          clienteAprovado: async (clientId) => {
            const { data, error } = await supabase
              .from('agente_clientes')
              .select('id')
              .eq('client_id', clientId)
              .is('revogado_em', null)
              .limit(1);
            if (error) throw new Error('cliente');
            return (data ?? []).length > 0;
          },
        },
        limite,
        Date.now(),
      );
      if (!portao.ok) return recusa(portao.status);
      const usuarioId = portao.userId;
      const hoje = hojeNoFuso(new Date());
      const gerarId = () => crypto.randomUUID();

      // Linhas não excluídas, em páginas; cada tabela é lida uma vez por requisição
      const cache = new Map<TabelaDeLeitura, Promise<Linha[]>>();
      const lerTabela = async (tabela: TabelaDeLeitura): Promise<Linha[]> => {
        const linhas: Linha[] = [];
        for (let de = 0; ; de += POR_PAGINA) {
          const { data, error } = await supabase
            .from(tabela)
            .select('*')
            .is('excluido_em', null)
            .order('id')
            .range(de, de + POR_PAGINA - 1);
          if (error) throw new Error('leitura');
          linhas.push(...((data ?? []) as Linha[]));
          if ((data ?? []).length < POR_PAGINA) return linhas;
        }
      };
      const carregar = async (tabelas: readonly TabelaDeLeitura[]): Promise<Brutos> => {
        const pares = await Promise.all(
          tabelas.map(async (t) => {
            if (!cache.has(t)) cache.set(t, lerTabela(t));
            return [t, await cache.get(t)!] as const;
          }),
        );
        return Object.fromEntries(pares) as Brutos;
      };

      const agoraISO = () => new Date().toISOString();
      const banco: BancoRascunhos = {
        async inserirRascunho(r) {
          const { data, error } = await supabase.from('rascunhos').insert(r).select('id').single();
          if (error || !data) throw new Error('rascunho');
          return (data as { id: string }).id;
        },
        async lerRascunho(id) {
          const { data, error } = await supabase
            .from('rascunhos')
            .select('id, tipo, conteudo, previa, avisos, expira_em, confirmado_em, descartado_em, origem')
            .eq('id', id)
            .maybeSingle();
          if (error) throw new Error('rascunho');
          return (data as LinhaRascunho | null) ?? null;
        },
        async reservarRascunho(id) {
          const { data, error } = await supabase.rpc('reservar_rascunho', { p_id: id });
          if (error) throw new Error('reserva');
          return data === true;
        },
        async concluirRascunho(id, resultado) {
          // Sem atualizado_em: o relógio da função pode estar milissegundos atrás do banco (que carimbou a reserva)
          // e o last-write-wins ignoraria a escrita
          const valores = resultado ? { resultado } : { confirmado_em: null };
          const { error } = await supabase.from('rascunhos').update(valores).eq('id', id);
          if (error) throw new Error('rascunho');
        },
        async descartarRascunho(id, agora) {
          const { data, error } = await supabase
            .from('rascunhos')
            .update({ descartado_em: agora })
            .eq('id', id)
            .is('confirmado_em', null)
            .is('descartado_em', null)
            .select('id');
          if (error) throw new Error('rascunho');
          return (data ?? []).length === 1;
        },
        async gravar(tabela, linha) {
          const { error } = await supabase.from(tabela).upsert(linha, { onConflict: 'id' });
          if (error) throw new Error('gravacao');
        },
        async excluir(tabela, id, agora) {
          await supabase.from(tabela).update({ excluido_em: agora, atualizado_em: agora }).eq('id', id);
        },
        // RPC ativar_plano (D65): ativação e continuidade (D64) numa transação só, sem perder para o
        // last-write-wins. Se falhar, nada mudou nos treinos.
        async ativar(tabela, id, _agora, continuidade) {
          const { error } = await supabase.rpc('ativar_plano', {
            p_tabela: tabela,
            p_id: id,
            p_continuidade: continuidade ?? null,
          });
          if (error) throw new Error('ativar');
        },
        async registrarAviso(a) {
          const agora = agoraISO();
          await supabase.from('avisos').insert({
            id: gerarId(),
            tipo: a.tipo,
            texto: a.texto,
            link: a.link,
            chave_dedupe: a.chave,
            criado_em: agora,
            atualizado_em: agora,
          });
        },
        async marcarAvisoLido(chave, agora) {
          await supabase
            .from('avisos')
            .update({ lido_em: agora, atualizado_em: agora })
            .eq('chave_dedupe', chave)
            .is('lido_em', null);
        },
      };

      const textos: BancoTextos = {
        async inserir(tabela, linha) {
          const { error } = await supabase.from(tabela).insert(linha);
          if (error?.code === '23505') return 'duplicado';
          if (error) throw new Error('gravacao');
          return 'ok';
        },
        async comentariosDoAlvo(alvo, alvoId) {
          const { data, error } = await supabase
            .from('comentarios_agente')
            .select('*')
            .eq('alvo', alvo)
            .eq('alvo_id', alvoId)
            .is('excluido_em', null);
          if (error) throw new Error('leitura');
          return (data ?? []) as Linha[];
        },
        async treinoExiste(id) {
          const { data } = await supabase.from('treinos').select('id').eq('id', id).maybeSingle();
          return Boolean(data);
        },
        async planoExiste(id) {
          const { data } = await supabase.from('planos_treino').select('id').eq('id', id).maybeSingle();
          return Boolean(data);
        },
      };

      const texto = (t: string) => [{ type: 'text' as const, text: t }];

      // Resposta da consulta; pendência vira pergunta com opções; outro erro, mensagem genérica (sem dados no log)
      const responder = async (consulta: () => Resposta | Promise<Resposta>) => {
        try {
          const r = await consulta();
          return { content: texto(r.texto), structuredContent: r.dados };
        } catch (e) {
          if (e instanceof Pendencia) {
            const t = `Pendência: ${e.message}${e.opcoes.length ? ` Opções: ${e.opcoes.join(', ')}.` : ''} Pergunte ao usuário.`;
            return { content: texto(t), structuredContent: { pendencia: e.message, opcoes: e.opcoes } };
          }
          if (e instanceof ErroTexto) return { isError: true, content: texto(e.message) };
          console.error('agente-mcp: erro na consulta', e instanceof Error ? e.name : 'desconhecido');
          return { isError: true, content: texto('Não foi possível consultar agora. Tente de novo.') };
        }
      };

      // `preparar_*`: pendências viram perguntas; com rascunho, devolve a prévia para o usuário confirmar
      const preparar = async (tipo: TipoRascunho, montar: (b: Brutos) => Preparo) => {
        try {
          const p = montar(await carregar(TABELAS_PREPARO[tipo]));
          if (!p.ok) {
            const t = [
              'Pendências (pergunte ao usuário e prepare de novo; nada foi guardado):',
              ...p.pendencias.map(
                (x) =>
                  `- ${x.campo}: ${x.mensagem}${x.opcoes?.length ? ` Opções: ${x.opcoes.slice(0, 30).join(', ')}` : ''}`,
              ),
            ].join('\n');
            return { content: texto(t), structuredContent: { pendencias: p.pendencias } };
          }
          const g = await guardarRascunho(banco, p.rascunho, new Date());
          const t = [
            `Prévia: ${p.rascunho.previa}`,
            ...p.rascunho.avisos.map((a) => `Aviso: ${a}`),
            `rascunho_id: ${g.id} (vale 30 min). Mostre a prévia exatamente assim e pergunte "Confirma?". Só chame confirmar depois do "sim" para ESTA prévia.`,
            g.aviso
              ? 'O plano também aparece no Início do app ("Plano novo para revisar"), onde dá para conferir tudo e confirmar.'
              : '',
          ]
            .filter(Boolean)
            .join('\n');
          return {
            content: texto(t),
            structuredContent: {
              rascunho_id: g.id,
              previa: p.rascunho.previa,
              avisos: p.rascunho.avisos,
              expira_em: g.expira_em,
            },
          };
        } catch (e) {
          console.error('agente-mcp: erro ao preparar', e instanceof Error ? e.name : 'desconhecido');
          return { isError: true, content: texto('Não foi possível preparar agora. Nada foi gravado.') };
        }
      };

      const handler = createMcpHandler(
        () => {
          const server = new McpServer(
            { name: 'repz', version: VERSAO },
            { instructions: INSTRUCOES_DO_SERVIDOR },
          );

          // ----- leitura -----

          server.registerTool(
            'contexto',
            {
              title: 'Contexto do Repz',
              description:
                'Chame primeiro em cada conversa: hoje, plano de treino ativo (semana do bloco, sessões, próxima sessão), treino em andamento, últimos treinos, semana, prontidão de hoje, peso (média 7 dias, tendência, alerta P5), dieta vigente, avisos não lidos e a última rotina.',
              inputSchema: z.object({}),
              annotations: SO_LEITURA,
            },
            () =>
              responder(async () => {
                const c = montarContexto(await carregar(TABELAS_DO_CONTEXTO), hoje);
                return { texto: textoDoContexto(c), dados: { ...c } };
              }),
          );

          server.registerTool(
            'treinos',
            {
              title: 'Treinos concluídos',
              description:
                'Treinos concluídos com as séries de trabalho (kg × reps, RIR), do mais recente ao mais antigo. Padrão: últimos 28 dias. Devolve o id de cada treino (para gravar_comentario).',
              inputSchema: z.object({
                de: data.optional(),
                ate: data.optional(),
                limite: z.number().int().min(1).max(60).optional(),
              }),
              annotations: SO_LEITURA,
            },
            async (a) => responder(async () => treinos(await carregar(TABELAS_TREINOS), hoje, a)),
          );

          server.registerTool(
            'historico_exercicio',
            {
              title: 'Histórico de um exercício',
              description:
                'Melhor série, 1RM estimado por semana (deloads marcados), variação em 8 semanas e os últimos treinos de um exercício (apelidos resolvidos), como a tela Histórico.',
              inputSchema: z.object({
                exercicio: z.string().min(2).describe('Nome do exercício ("supino reto barra")'),
              }),
              annotations: SO_LEITURA,
            },
            async (a) => responder(async () => historicoExercicio(await carregar(TABELAS_HISTORICO), a)),
          );

          server.registerTool(
            'sugestoes',
            {
              title: 'Sugestões de carga',
              description:
                'O motor de carga v2 do app (↑ = ↓ !) para a próxima sessão da rotação (ou a pedida), com a prontidão de hoje, a regra que decidiu e as referências; mais o desfecho das últimas sugestões (aceita/editada/ignorada).',
              inputSchema: z.object({
                sessao: z
                  .string()
                  .optional()
                  .describe('Nome da sessão; padrão: a próxima da rotação (a opcional só pelo nome)'),
              }),
              annotations: SO_LEITURA,
            },
            async (a) => responder(async () => sugestoes(await carregar(TABELAS_SUGESTOES), hoje, a)),
          );

          server.registerTool(
            'prontidao',
            {
              title: 'Prontidão e sono',
              description:
                'Check-ins de sono e disposição, a avaliação de cada dia (baixa ou normal) e a média de sono de 14 dias.',
              inputSchema: z.object({ dias: z.number().int().min(1).max(90).optional() }),
              annotations: SO_LEITURA,
            },
            async (a) => responder(async () => prontidao(await carregar(['checkins']), hoje, a)),
          );

          server.registerTool(
            'cardio',
            {
              title: 'Cardio',
              description:
                'Cardio desta semana contra a meta do plano, minutos e sessões por semana e os registros recentes.',
              inputSchema: z.object({ semanas: z.number().int().min(1).max(26).optional() }),
              annotations: SO_LEITURA,
            },
            async (a) => responder(async () => cardio(await carregar(['cardio', 'planos_treino']), hoje, a)),
          );

          server.registerTool(
            'corpo',
            {
              title: 'Corpo',
              description:
                'Peso (média de 7 dias, tendência de 4 semanas, alerta P5 de perda rápida), bioimpedância como tendência e medidas com fita.',
              inputSchema: z.object({}),
              annotations: SO_LEITURA,
            },
            async () =>
              responder(async () =>
                corpo(await carregar(['medicoes_peso', 'medicoes_bio', 'medicoes_fita']), hoje),
              ),
          );

          server.registerTool(
            'dieta_vigente',
            {
              title: 'Dieta vigente',
              description:
                'Plano alimentar vigente: totais por tipo de dia e, para hoje (pelo treino de hoje ou o próximo) ou o tipo pedido, refeições com horário, itens em gramas, notas e a lista "não como".',
              inputSchema: z.object({ tipo_de_dia: z.string().optional() }),
              annotations: SO_LEITURA,
            },
            async (a) => responder(async () => dietaVigente(await carregar(TABELAS_DIETA), hoje, a)),
          );

          server.registerTool(
            'referencias',
            {
              title: 'Referências científicas',
              description:
                'Referências que sustentam as regras do app (chave, citação, DOI, nível de evidência, resumo, o que sustentam). Cite pela chave.',
              inputSchema: z.object({ chave: z.string().optional() }),
              annotations: SO_LEITURA,
            },
            async (a) => responder(() => referencias(a)),
          );

          server.registerTool(
            'exportar_dados',
            {
              title: 'Exportar dados para análise',
              description: `Linhas cruas (500 por página) para análises que as outras ações não cobrem. Conjuntos: ${NOMES_CONJUNTOS.join(', ')}. Some e compare em código.`,
              inputSchema: z.object({
                conjunto: z.enum(NOMES_CONJUNTOS),
                de: data.optional(),
                ate: data.optional(),
                pagina: z.number().int().min(1).optional(),
              }),
              annotations: SO_LEITURA,
            },
            async (a) =>
              responder(async () => exportarDados(await carregar([CONJUNTOS_EXPORTACAO[a.conjunto]]), a)),
          );

          server.registerTool(
            'avisos_pendentes',
            {
              title: 'Avisos já registrados',
              description:
                'Os avisos já registrados (lidos ou não) e a última execução de cada rotina: para a rotina não repetir o que já avisou.',
              inputSchema: z.object({}),
              annotations: SO_LEITURA,
            },
            async () =>
              responder(async () => avisosPendentes(await carregar(['avisos', 'execucoes_rotina']))),
          );

          // ----- só texto, sem confirmação -----

          server.registerTool(
            'registrar_aviso',
            {
              title: 'Registrar aviso',
              description:
                'Cria um aviso no Início do app (não repete um igual ainda não lido). Texto curto; link = caminho do app (/corpo, /dieta, /coach, /historico/treino/<id>). Não precisa de confirmação.',
              inputSchema: z.object({
                tipo: z.enum(TIPOS_AVISO),
                texto: z.string().min(1).max(300),
                link: z.string().max(120).nullable().optional(),
                chave: z
                  .string()
                  .max(200)
                  .nullable()
                  .optional()
                  .describe('Identifica o aviso para não repetir (padrão: tipo + texto)'),
              }),
              annotations: SEM_CONFIRMACAO,
            },
            async (a) =>
              responder(async () => {
                const r = await registrarAviso(textos, a, agoraISO(), gerarId);
                return {
                  texto: r.criado
                    ? 'Aviso registrado.'
                    : 'Já existe um aviso igual ainda não lido: nada a fazer.',
                  dados: r,
                };
              }),
          );

          server.registerTool(
            'gravar_comentario',
            {
              title: 'Gravar comentário do coach',
              description:
                'Comentário do coach num treino (alvo_id = id de `treinos`; aparece no fim do treino e no Histórico), na semana (alvo_id = qualquer dia dela, AAAA-MM-DD; aparece no Coach) ou no bloco (alvo_id = id do plano). Só com números das ferramentas. Substitui o atual; as versões anteriores ficam guardadas. Não precisa de confirmação.',
              inputSchema: z.object({
                alvo: z.enum(ALVOS_COMENTARIO),
                alvo_id: z.string().min(1).max(64),
                texto: z.string().min(1).max(4000),
              }),
              annotations: SEM_CONFIRMACAO,
            },
            async (a) =>
              responder(async () => {
                const r = await gravarComentario(textos, a, agoraISO(), gerarId);
                return { texto: `Comentário gravado (versão ${r.versao}). No app: ${r.link}`, dados: r };
              }),
          );

          server.registerTool(
            'registrar_execucao',
            {
              title: 'Registrar execução da rotina',
              description:
                'Chame no fim de cada rotina agendada (mesmo sem nada a avisar): o Coach mostra a última execução de cada rotina, para uma rotina parada ficar visível.',
              inputSchema: z.object({
                rotina: z.enum(ROTINAS),
                resumo: z.string().max(500).optional().describe('Uma frase do que a rotina fez'),
              }),
              annotations: SEM_CONFIRMACAO,
            },
            async (a) =>
              responder(async () => {
                await registrarExecucao(textos, a, agoraISO(), gerarId);
                return { texto: 'Execução registrada.', dados: { rotina: a.rotina } };
              }),
          );

          // ----- gravações (sempre preparar → prévia → "sim" → confirmar) -----

          server.registerTool(
            'preparar_plano_treino',
            {
              title: 'Preparar plano de treino',
              description:
                'Prévia de um plano de treino no formato TREINO v1 (o mesmo do PDF: #TREINO-INICIO … #TREINO-FIM), lido pelo mesmo parser da importação. "SESSAO: nome [| dia] | opcional" marca uma sessão fora da rotação e da meta da semana. O novo plano vira o ativo; o histórico continua, e os treinos já feitos desde o início do bloco (até hoje) passam para o plano novo, com séries e anotações. Para começar o bloco nesta semana, passe inicio_bloco com a segunda-feira. NÃO grava: devolve rascunho_id e a prévia.',
              inputSchema: z.object({
                texto: z.string().min(20).max(60_000).describe('Bloco TREINO v1 completo'),
                inicio_bloco: data.optional().describe('Início do bloco (padrão: a próxima segunda)'),
              }),
              annotations: PREPARO,
            },
            async (a) => preparar('plano_treino', (b) => prepararPlanoTreino(b, a, hoje, gerarId)),
          );

          server.registerTool(
            'preparar_plano_alimentar',
            {
              title: 'Preparar plano alimentar',
              description:
                'Prévia de um plano alimentar em JSON (tipos de dia → refeições → itens), quando o PDF do NutriDiet não serve. Os alimentos são vinculados à base TACO como na importação. NÃO grava.',
              inputSchema: PLANO_ALIMENTAR,
              annotations: PREPARO,
            },
            async (a) => preparar('plano_alimentar', (b) => prepararPlanoAlimentar(b, a, hoje, gerarId)),
          );

          server.registerTool(
            'preparar_registro',
            {
              title: 'Preparar registro (print ou valor ditado)',
              description:
                'Prévia de peso, bioimpedância, medidas com fita, cardio e sono, lidos de um print do relógio/balança (de_print = true, padrão) ou ditados (de_print = false). NÃO grava: devolve rascunho_id, a prévia e avisos de duplicidade.',
              inputSchema: z.object({
                pesos: z
                  .array(
                    z.object({
                      data: data.optional(),
                      hora: z.string().optional().describe('HH:MM'),
                      kg: z.number(),
                      jejum: z.boolean().optional(),
                    }),
                  )
                  .optional(),
                bio: z
                  .array(
                    z.object({
                      data: data.optional(),
                      gordura_pct: z.number().optional(),
                      massa_gorda_kg: z.number().optional(),
                      musculo_esq_kg: z.number().optional(),
                      agua_pct: z.number().optional(),
                    }),
                  )
                  .optional(),
                fita: z
                  .array(z.object({ data: data.optional(), local: z.string().max(40), cm: z.number() }))
                  .optional(),
                cardio: z
                  .array(
                    z.object({
                      data: data.optional(),
                      tipo: z.string().max(40),
                      minutos: z.number(),
                      fc_media: z.number().optional(),
                      distancia_km: z.number().optional(),
                      kcal: z.number().optional(),
                      esforco: z.number().optional().describe('0 a 10'),
                      nota: z.string().max(300).optional(),
                    }),
                  )
                  .optional(),
                sono: z
                  .array(
                    z.object({
                      data: data.optional(),
                      horas: z.number(),
                      disposicao: z.number().int().optional().describe('1 a 5'),
                    }),
                  )
                  .optional(),
                de_print: z.boolean().optional(),
              }),
              annotations: PREPARO,
            },
            async (a) => preparar('registro', (b) => prepararRegistro(b, a, hoje, gerarId)),
          );

          server.registerTool(
            'confirmar',
            {
              title: 'Confirmar e gravar',
              description:
                'Grava o rascunho exatamente como a prévia mostrada. SÓ chame depois do "sim" explícito do usuário para ESTA prévia; um "sim" não vale para outro rascunho. Rascunho vencido (30 min), já confirmado ou descartado é recusado.',
              inputSchema: z.object({ rascunho_id: z.string().uuid() }),
              annotations: {
                readOnlyHint: false,
                destructiveHint: false,
                idempotentHint: true,
                openWorldHint: false,
              },
            },
            async ({ rascunho_id }) => {
              try {
                const r = await confirmarRascunho(banco, rascunho_id, new Date(), usuarioId);
                return {
                  content: texto(`Gravado: ${r.previa}. Chega no celular na próxima sincronização.`),
                  structuredContent: { tipo: r.tipo, gravados: r.gravados, ativado: r.ativado },
                };
              } catch (e) {
                if (e instanceof ErroRascunho) return { isError: true, content: texto(e.message) };
                console.error('agente-mcp: erro ao confirmar', e instanceof Error ? e.name : 'desconhecido');
                return {
                  isError: true,
                  content: texto(
                    'Não foi possível gravar. O que chegou a entrar foi desfeito. Tente preparar de novo.',
                  ),
                };
              }
            },
          );

          server.registerTool(
            'descartar',
            {
              title: 'Descartar rascunho',
              description: 'Descarta um rascunho (o usuário disse "não" ou mudou de ideia).',
              inputSchema: z.object({ rascunho_id: z.string().uuid() }),
              annotations: {
                readOnlyHint: false,
                destructiveHint: false,
                idempotentHint: true,
                openWorldHint: false,
              },
            },
            async ({ rascunho_id }) => {
              try {
                await descartarRascunho(banco, rascunho_id, new Date());
                return { content: texto('Rascunho descartado. Nada foi gravado.') };
              } catch (e) {
                return {
                  isError: true,
                  content: texto(e instanceof ErroRascunho ? e.message : 'Não foi possível descartar.'),
                };
              }
            },
          );

          return server;
        },
        // Só o tipo do erro: nada de valores, nomes ou tokens no log
        {
          onerror: (e: unknown) =>
            console.error('agente-mcp: erro', e instanceof Error ? e.name : 'desconhecido'),
        },
      );
      return handler.fetch(req);
    },
  ),
);
