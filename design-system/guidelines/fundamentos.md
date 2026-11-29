# Fundamentos do REPZ

> Texto do `README.md` do export do Claude Design (pasta `REPZ-design-system`, removida após a triagem), com os caminhos
> ajustados para este repositório. Os tokens citados estão em `../../DESIGN.md` e `../tokens/`. Plataformas e pontos de
> quebra: [`plataformas.md`](plataformas.md). Uso de cada componente: [`componentes.md`](componentes.md).

REPZ é um app de treino, corpo e dieta. A interface traz estrutura ao treino: cada sessão vira um processo controlado, em que o esforço é medido, guiado e entendido. Visual escuro, laranja como energia, números grandes e nada de ruído. Mobile é o acesso principal; o web é completo (mesmas funções, mais espaço) — veja a seção **Mobile e Web**.

## Princípios

- **Clareza antes de motivação.** Mostre o próximo passo e o número que importa; nunca frases de efeito no lugar de dados.
- **Um herói por tela.** Uma ação primária (`Button` primary/outline) e no máximo um número em `display-xl` com `glow-hero`.
- **Escuro de verdade.** Tudo vive em `bg` e nas três `surface-*`; o laranja aparece só onde há ação, progresso ou conquista.
- **Toque com folga.** Todo alvo tem ≥ `control-md` (44px); ações de treino ficam no terço inferior da tela, ao alcance do polegar.
- **Funciona offline e com as mãos suadas.** Campos grandes (`control-lg`), confirmação por toque único, nada que dependa de hover.

## Voz e conteúdo

- Português do Brasil, segunda pessoa informal ("você"), frases curtas. Verbo no início dos botões: "Iniciar treino", "Concluir", "Pular descanso", "Gerar com IA".
- Caixa de frase em títulos e botões ("Novo treino", não "Novo Treino"). CAIXA ALTA só em `overline` (rótulos de medidor e segmentos: "MELHOR 18K", "SEMANA").
- Números com unidade separada e menor: `82.6` + `kg`; carga e reps em `mono` ("20 KG", "10 REPS"). Use vírgula decimal no texto corrido ("82,6 kg") e ponto só se o app estiver em inglês.
- Elogio curto e factual na conclusão: "Bom trabalho, {nome}" + "Treino concluído". Sem emoji, sem exclamação em série.
- Termos de academia em português quando houver ("supino", "remada", "série", "descanso"); nomes de split podem ficar em inglês se o usuário preferir (Push/Pull/Legs).

## Cor

- Fundo de tela: `bg`. Cards e linhas de lista: `surface-100` com contorno `border-subtle` e `shadow-card`. Chips, inputs e botões-ícone: `surface-200`; hover/pressed: `surface-300`.
- Texto: `ink` para conteúdo, `ink-muted` para metadados, `ink-subtle` para unidades e placeholder. Todos passam 4.5:1 em `bg` e em todas as surfaces.
- Laranja: `flame` é a cor da marca (ação primária, ativo, check concluído). O **gradiente da marca** vai de `flame-light` (canto superior esquerdo) → `flame-mid` → `flame` a 135°; use só no botão primário, no card "Hoje", em miniaturas concluídas e na barra principal de gráficos.
- Texto sobre qualquer laranja é `on-flame` (quase preto). Branco só em display ≥24px sobre `flame` puro — nunca sobre o gradiente (o lado claro dá 2.3:1). As referências usavam branco no card "Hoje"; o sistema troca por `on-flame` por acessibilidade.
- Seleção: `flame-tint` + `glow-flame` (chip/dia selecionado, campo em edição). Glows são decorativos; o estado também muda texto, borda ou `aria-pressed`.
- Status (`success`, `warning`, `danger`, `info`) sempre com ícone e palavra. `danger` é rosado para não se confundir com `flame`.
- Gráficos: `data-1` (flame/gradiente), `data-2` (claro), `data-3` com **hachura**, trilho `data-track`. Nunca diferencie séries só pela cor.

## Tipografia

- Três famílias: `display` (Archivo Expanded — larga e geométrica, ecoa o logotipo), `sans` (Geist) para interface e texto, `mono` (Geist Mono) para carga, reps e timers.
- `display-xl` só para o número-herói (streak, resumo); `display-lg` em StatTile e cronômetro; `display-md` em métricas secundárias; `headline` é o título de tela (um por tela).
- Interface: `title` em cards, `subtitle` em linhas de lista, `body` no texto, `label` em botões e chips, `caption` para metadados em `ink-muted`, `overline` em CAIXA ALTA.
- Números que mudam ao vivo usam `font-variant-numeric: tabular-nums` (já aplicado no `NumberStepper`).
- Fontes: arquivos variáveis em `design-system/fonts/` (OFL), carregados por `tokens/repz.css`. Archivo Expanded é uma instância do Archivo variável fixada em largura 125.

## Espaço, forma e profundidade

- Grade de 4px: `space-1`…`space-16`. Margem lateral: `space-4` no mobile, `space-6` no tablet, `space-8` no desktop. Padding de card `space-4`/`space-5`; gap entre cards `space-3` (mobile) e `space-6` (web).
- Raios generosos: `radius-md` em linhas e inputs, `radius-lg` em cards, `radius-xl` no card Hoje e em sheets, `radius-full` em botões, chips, segmentos e tab bar. Nada de cantos retos.
- Profundidade por luz, não por sombra pesada: `shadow-card` (brilho fino no topo), `glow-flame` em botões de contorno, `glow-hero` atrás de conquistas.
- Movimento: 120ms ease em hover/pressed, escala 0.98 no toque; respeite `prefers-reduced-motion` (os componentes já desligam).

## Acessibilidade

- Foco visível em tudo: anel `focus` de 2px com 2px de offset (classe `rz-focusable`).
- Contraste: texto ≥4.5:1, ícones e contornos de controle ≥3:1 (`border-strong` em inputs). Controles desabilitados usam `opacity-disabled` e não são o único caminho.
- Medidores (`TickMeter`, `BalanceBar`, `StepProgress`) expõem `role` e valores para leitores de tela; o check de série anuncia "Série concluída".
- Suporte a fonte maior do sistema: layouts quebram linha, não cortam; números-herói podem reduzir um degrau.

## Iconografia

- Ícones de linha, grade 24px, traço 1.75, pontas arredondadas, cor `currentColor` — `Icon` traz o conjunto (`REPZ_ICON_NAMES` + a extensão Lucide em `ICON_NAMES`).
- **Substituto sinalizado:** não veio conjunto de ícones da marca; os ícones foram desenhados no estilo das referências (próximos ao Lucide). Para ícones novos, use Lucide com traço 1.75.
- Sem emoji na interface. Ícone sozinho só em botão com `label` (vira `aria-label`).

## Logotipo

- Use os arquivos de `assets/logos` (componente `Logo`) (wordmark REPZ e monograma Z), nunca redesenhe. Em fundo escuro: `repz-wordmark-white.svg`; em laranja ou claro: `repz-wordmark-black.svg`.
- Área de respiro: a altura do "E" em volta; tamanho mínimo 72px de largura (web) / 64px (mobile). O monograma Z é para ícone do app, favicon e o topo do `StreakBadge`.
- O vetor original tem pequenos ruídos de vetorização (respingos no "R" e no "Z"). Eles foram mantidos fiéis ao arquivo enviado; peça uma vetorização limpa antes de impressão ou tamanhos grandes.

## Usando os componentes

- No app: `import { Button, SetRow } from '@ds'` (componentes TSX em `design-system/components/`). O `bundle.js` original
  (`window.Repz`, React 18 global) ficou só como dependência dos HTMLs de `design-system/reference/`.
- Tela-tipo mobile: `headline` no topo, conteúdo em cards `surface-100`, ação primária fixa no rodapé (`Button` outline ou primary, `block`) e `TabBar` flutuante.
- Fluxo de treino: `RoutineCard` → lista de `ExerciseRow` → `SetRow` + `NumberStepper` → tela de conclusão com `StreakBadge` e `StatTile`.
