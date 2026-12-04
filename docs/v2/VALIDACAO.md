# Validação no celular — v2

> Roteiro por marco (docs/v2/PLAN.md). Precisa do app publicado na Netlify (deploy só quando o Thiago pedir) e de
> uma conta convidada no Supabase. O roteiro da v1 (`docs/VALIDACAO.md`) continua valendo para o fluxo de treino.

## V1 · Base

1. Abrir o endereço da Netlify no Chrome do Android: aparece a tela **Entrar** com o logo do Repz.
2. Entrar com o e-mail e a senha do convite. Errar a senha uma vez: aparece "E-mail ou senha incorretos."
3. O Início abre no visual do Prisma, no tema do celular (trocar o tema do sistema e conferir claro e escuro).
4. Barra inferior: Início · Corpo · **Treino** (botão lime no centro) · Dieta · Coach. Corpo, Dieta e Coach mostram
   "em breve".
5. Menu ☰: Histórico, Cardio, Plano de treino, Plano alimentar, Referências e Perfil abrem a tela certa.
6. Plano de treino → importar o PDF do plano (ou colar o texto), revisar e salvar.
7. Fazer um treino curto (2 exercícios, com descanso): registrar séries com RIR + Concluir, ver o resumo.
8. Fechar o app no meio do treino e abrir de novo: o treino continua de onde parou.
9. Modo avião, fechar e abrir o app: abre direto no Início, sem pedir login.
10. Perfil → Sair → Entrar de novo: o plano e o treino feitos continuam lá (os dados ainda ficam só no celular;
    a sincronização com o servidor é o marco V2).
11. Instalar na tela inicial (menu do Chrome → Instalar app) e repetir o passo 9 pelo app instalado.

## V6 · Dieta

1. Dieta (barra inferior) sem plano: aparece "Importar plano alimentar".
2. Importar o PDF do NutriDiet (o de dezembro/2026 em `dados-reais/dieta-dez2026/`): o checklist mostra
   "1 tipo de dia · 6 refeições · 26 itens" e "26 alimentos conferidos", sem avisos.
3. Revisar plano alimentar: cada item com o alimento da TACO; os totais do dia são 1.969 kcal · P 158 g · C 199 g ·
   G 60 g. Tocar em "Trocar" num item, buscar outro alimento e voltar ao original.
4. Salvar: a tela Dieta mostra o donut (1.969 kcal/dia), as notas e as 6 refeições com horário.
5. Tocar em "Arroz" no almoço: aparecem as trocas (cuscuz, batatas, mandioca) com gramas e o aviso de que não
   substituem o nutricionista. Tocar em "Ovo mexido": sem troca automática (esperado).
6. Planos e preferências: incluir "batata" em "Não como" e conferir que as trocas do arroz não mostram mais batata.
7. Em outro aparelho (ou depois de sair e entrar de novo), o plano e a lista "Não como" continuam lá.
8. Com o plano antigo de 4 tipos de dia: no dia de perna, a Dieta abre em "Perna + Bike"; os chips trocam o dia.

## V7 · Conector

### Antes (uma vez, no painel e com o deploy)

1. **Supabase → projeto `repz` → Authentication → OAuth Server:** ligar o OAuth 2.1 Server; *Authorization path* =
   `/oauth/consentir`; ligar *Allow dynamic client registration* (o Claude se registra sozinho). Em Authentication →
   URL Configuration, conferir que o *Site URL* é `https://repz-treino.netlify.app`. A chave JWT já é assimétrica
   (ES256) e a função `agente-mcp` já está publicada.
2. Publicar o app na Netlify (a tela de consentimento mora no app): pedir ao Claude Code "pode publicar".
3. Conferir: `https://ltyhmmqdkenhntalegrt.supabase.co/.well-known/oauth-authorization-server/auth/v1` deixa de
   responder `feature_disabled`.

### Conectar o Claude

1. No Claude (web ou desktop): **Configurações → Conectores → Adicionar conector personalizado**. Nome: `Repz`.
   Endereço: o que aparece em Repz → Perfil → **Agente do Claude** (`…supabase.co/functions/v1/agente-mcp`).
2. **Conectar**: abre o Repz em `/oauth/consentir` (se pedir, entrar com a sua conta). Aparece "Conectar Claude ao
   Repz" com o que ele poderá fazer → **Permitir** → volta para o Claude, conectado.
3. Repz → Perfil → Agente do Claude: o cliente "Claude" aparece em "Clientes autorizados". No app do Claude do
   celular, o conector aparece sozinho (mesma conta do Claude).

### O que testar (aceite do V7)

1. No Claude: "Use o Repz: como estou hoje?" → ele chama `contexto` e responde com o plano, a semana do bloco, a
   próxima sessão, a prontidão, o peso e a dieta.
2. "Registre um aviso de teste no Repz" → no Início do celular, depois de sincronizar, aparece **Avisos do coach**
   com o aviso; tocar em **Marcar como lido** e conferir em Coach → Avisos → Mostrar lidos.
3. **Plano de treino:** colar no Claude o bloco `#TREINO-INICIO … #TREINO-FIM` e pedir "importe este plano no Repz".
   Ele mostra a prévia em uma linha e pergunta "Confirma?". Responder **sim** → o plano vira o ativo no app (Plano de
   treino). Repetir o pedido e, em vez de responder no chat, abrir o Início no celular: **Plano novo para revisar →
   Revisar** mostra a mesma prévia e as sessões → **Confirmar**. Depois disso, dizer "sim" no chat é recusado ("já foi
   confirmado").
4. **Print do relógio/balança:** mandar um print com o peso (e a bioimpedância, se tiver) e pedir "registre no
   Repz". Ele mostra a prévia ("Peso 82,4 kg em 28/11 (jejum) · …") e **nada entra antes do sim**: conferir no Corpo
   antes e depois.
5. Comentário: "comente o meu último treino no Repz" → o comentário aparece no Histórico → treino e no Coach.
6. **Revogar** em Perfil → Agente do Claude → o Claude passa a receber "acesso negado"; para voltar, conectar de novo.

### Rotinas agendadas

Criar em Claude → **Agendadas → Nova tarefa → Configurar manualmente**, com o conector **Repz** ligado na tarefa.
Rodar uma vez com **Executar agora** e conferir o card **Rotinas do Claude** no Coach. Horários de dia, como no
Prisma: conectores personalizados podem não carregar em tarefas agendadas com todos os aparelhos em repouso; se uma
rotina falhar, pedir na conversa ("faz a revisão da semana") funciona sempre.

**Repz – revisão semanal** (semanal, domingo, 20h):

```
Você é o coach do meu app de treino Repz (conector "Repz"). Rotina: revisão semanal.

1. Chame contexto e avisos_pendentes.
2. Use treinos (últimos 7 dias), sugestoes, prontidao (14 dias), cardio, corpo e dieta_vigente. Contas só pelas
   ferramentas; se precisar somar, use exportar_dados e some em código.
3. Grave com gravar_comentario (alvo "semana", alvo_id = a data de hoje) um texto de até 8 linhas: treinos feitos
   contra o plano (conte só as sessões da rotação; sessão opcional feita é extra, e não feita não é cobrança), o que subiu ou travou (cite a regra e a referência pela chave), sono e prontidão, cardio contra a
   meta, peso pela média de 7 dias e a tendência (alerta P5 se houver) e 1 a 3 focos para a semana que vem.
4. Se houver algo que mereça atenção já (prontidão baixa vários dias, P5, bloco concluído, medidas atrasadas),
   registrar_aviso com link para a tela (/corpo, /coach, /plano), sem repetir avisos não lidos.
5. Chame registrar_execucao com rotina "revisao_semanal" e um resumo de uma frase.
6. Responda em até 5 linhas com o resumo da semana.

Nunca chame preparar_*, confirmar nem descartar nesta rotina. Não prescreva medicação nem suplementação; na dieta,
mudanças são com o nutricionista.
```

**Repz – lembrete de medidas** (semanal, segunda-feira, 8h):

```
Você é o coach do meu app de treino Repz (conector "Repz"). Rotina: lembrete de medidas.

1. Chame contexto e avisos_pendentes.
2. Se o contexto disser "hora de medir" (21 dias ou mais desde a última medida com fita) e não houver aviso igual
   não lido, registrar_aviso (tipo "medidas", link "/corpo") com uma frase: quais medidas fazer (cintura, abdômen,
   quadril…) e que é para medir em jejum, de manhã.
3. Se não houver pesagem nos últimos 3 dias, um aviso curto (tipo "corpo", link "/corpo") para se pesar em jejum.
4. Chame registrar_execucao com rotina "lembrete_medidas".
5. Responda em uma linha ("Lembrete registrado." ou "Nada a lembrar.").

Nunca chame preparar_* nem confirmar nesta rotina.
```
