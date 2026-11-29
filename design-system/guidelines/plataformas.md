# Mobile e Web

> Do export do REPZ (`plataformas.md`). Repz: no app, a `TabBar` tem Início · Corpo · Treino · Dieta · Coach e o menu ☰
> (gaveta com `SideNav`) leva às telas secundárias (BRIEFING-v2, seção 12); o mapa abaixo é o das referências.

O REPZ é desenhado mobile-first e escala para tablet e web sem perder nenhuma função. A regra: **mesmas funções em todo lugar; o que muda é quanto cabe na tela de uma vez.**

## Pontos de quebra

| Faixa | Navegação | Layout | Margem |
|---|---|---|---|
| < `bp-tablet` (celular) | `TabBar` flutuante embaixo (3–5 destinos) | 1 coluna; cards em grade de 2 só para `RoutineCard`/`StatTile` | `space-4` |
| `bp-tablet` – `bp-desktop` | `TabBar` | 2 colunas de cards | `space-6` |
| ≥ `bp-desktop` (web) | `SideNav` fixa (`sidebar-width`) com todos os destinos | mestre-detalhe; conteúdo até `content-max` | `space-8` |
| ≥ `bp-wide` | `SideNav` | 3 painéis (lista · detalhe · histórico/IA) | `space-8` |

## Mapa de destinos

- Mobile `TabBar`: **Treinos · Progresso · Agenda** (padrão das referências). Exercícios, Dieta, Corpo e Configurações ficam acessíveis pelo avatar no topo de Treinos e por atalhos nos cards — nunca escondidos só no web.
- Web `SideNav`: Treinos, Progresso, Agenda, Exercícios, Dieta, Corpo, com "Novo treino" fixo no rodapé.

## Como cada tela se adapta

- **Treinos:** mobile mostra card Hoje + grade 2×N de rotinas. Web: card Hoje largo no topo, rotinas em grade de 3–4, e ao abrir uma rotina o detalhe aparece à direita (sem trocar de página).
- **Treino em andamento:** mobile é tela cheia — nome do exercício, `SetRow`s, `NumberStepper` em bottom sheet ao tocar carga/reps, `Pular descanso` + `Próximo` no rodapé. Web: lista de exercícios à esquerda, série ativa ao centro e histórico do exercício à direita; atalhos de teclado (↑/↓ ajusta carga, Enter conclui série, N próximo).
- **Progresso:** mobile empilha `TickMeter`, `StatTile`s e `BalanceBar` com `SegmentedControl` de período. Web coloca os mesmos blocos em grade e permite gráficos maiores com tooltip.
- **Criar treino (IA ou manual):** mobile é um assistente em etapas com `StepProgress` e `Próximo` no rodapé. Web mostra as etapas lado a lado com prévia viva do plano.
- **Apple Watch / relógio:** só execução — exercício atual, carga/reps grandes, check e timer. Mesmos tokens, `display-lg` para números.

## Regras de interação

- Nada depende de hover: toda ação visível no web também existe por toque no mobile.
- Ações destrutivas pedem confirmação em bottom sheet (mobile) ou diálogo (web).
- Formulários longos salvam rascunho automaticamente; o app funciona offline e sincroniza depois.
- Safe areas do iOS/Android respeitadas: `TabBar` fica `space-4` acima do indicador de home.
