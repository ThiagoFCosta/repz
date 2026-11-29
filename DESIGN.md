---
version: alpha
name: REPZ
# Repz: contrato visual e fonte da verdade dos tokens (D57). Substitui o design system do Prisma (o texto antigo está em
# docs/legado/DESIGN-prisma.md). Mudou token aqui, mude também em design-system/tokens/tokens.json e repz.css no mesmo
# commit. Valores e descrições vêm do export do Claude Design (tokens.json); acréscimos do projeto marcados com "Repz:".
description: >-
  App de treino, corpo e dieta (PWA, pt-BR). Visual escuro de verdade, laranja (flame) como energia, números grandes e
  nada de ruído. Cada sessão vira um processo controlado: esforço medido, guiado e entendido. Mobile é o acesso
  principal; o web é completo. Tema único: escuro.
colors:
  # Marca
  primary: "{colors.flame}"
  flame: "#fc4b19"
  flame-mid: "#f97223"
  flame-light: "#f9932a"
  on-flame: "#0a0a0a"
  flame-tint: "rgba(252, 75, 25, 0.14)"
  flame-glow: "rgba(252, 75, 25, 0.45)"
  # Superfícies
  bg: "#050505"
  surface-100: "#0e0e0e"
  surface-200: "#171717"
  surface-300: "#202020"
  overlay: "rgba(0, 0, 0, 0.64)"
  # Texto
  ink: "#ffffff"
  ink-muted: "#a3a3a3"
  ink-subtle: "#8c8c8c"
  # Bordas e foco
  border-subtle: "#262626"
  border-strong: "#666666"
  focus: "{colors.flame-light}"
  # Status (sempre com ícone ou palavra)
  success: "#34d399"
  warning: "#fbbf24"
  danger: "#ff4d6d"
  info: "#60a5fa"
  # Dados
  data-1: "{colors.flame}"
  data-2: "#f5f5f5"
  data-3: "#5c5c5c"
  data-track: "#2a2a2a"
typography:
  display-xl:
    fontFamily: Archivo Expanded
    fontSize: 72px
    fontWeight: 700
    lineHeight: 72px
    letterSpacing: -0.02em
  display-lg:
    fontFamily: Archivo Expanded
    fontSize: 48px
    fontWeight: 600
    lineHeight: 52px
    letterSpacing: -0.02em
  display-md:
    fontFamily: Archivo Expanded
    fontSize: 32px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.01em
  headline:
    fontFamily: Archivo Expanded
    fontSize: 26px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.01em
  title:
    fontFamily: Geist
    fontSize: 20px
    fontWeight: 500
    lineHeight: 26px
  subtitle:
    fontFamily: Geist
    fontSize: 17px
    fontWeight: 500
    lineHeight: 22px
  body:
    fontFamily: Geist
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
  label:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: 500
    lineHeight: 18px
  caption:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
  overline:
    fontFamily: Geist
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.08em
  data-lg:
    fontFamily: Geist Mono
    fontSize: 20px
    fontWeight: 500
    lineHeight: 24px
  data:
    fontFamily: Geist Mono
    fontSize: 15px
    fontWeight: 500
    lineHeight: 20px
  data-sm:
    fontFamily: Geist Mono
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
rounded:
  sm: 10px
  md: 16px
  lg: 24px
  xl: 32px
  full: 9999px
spacing:
  "0-5": 2px
  "1": 4px
  "2": 8px
  "3": 12px
  "4": 16px
  "5": 20px
  "6": 24px
  "8": 32px
  "10": 40px
  "12": 48px
  "16": 64px
  control-sm: 36px
  control-md: 44px
  control-lg: 56px
  tabbar-height: 64px
  sidebar-width: 248px
  content-max: 1200px
  bp-tablet: 768px
  bp-desktop: 1024px
  bp-wide: 1440px
motion:
  press:
    duration: 120ms
    timingFunction: ease
  # Repz: gaveta e bottom sheet
  sheet:
    duration: 320ms
    timingFunction: cubic-bezier(0.16, 1, 0.3, 1)
components:
  button-primary:
    backgroundColor: "{colors.flame}"
    textColor: "{colors.on-flame}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: 56px
    padding: 24px
  button-outline:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: 56px
  button-secondary:
    backgroundColor: "{colors.surface-200}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    height: 56px
  button-secondary-hover:
    backgroundColor: "{colors.surface-300}"
  icon-button:
    backgroundColor: "{colors.surface-200}"
    textColor: "{colors.ink}"
    rounded: "{rounded.full}"
    size: 44px
  chip:
    backgroundColor: "{colors.surface-200}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    height: 36px
  chip-selected:
    backgroundColor: "{colors.flame-tint}"
  text-field:
    backgroundColor: "{colors.surface-200}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    height: 56px
  card:
    backgroundColor: "{colors.surface-100}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: 20px
  routine-card-today:
    backgroundColor: "{colors.flame}"
    textColor: "{colors.on-flame}"
    rounded: "{rounded.xl}"
  set-row:
    backgroundColor: "{colors.surface-100}"
    textColor: "{colors.ink}"
    typography: "{typography.data-lg}"
    rounded: "{rounded.full}"
  tab-bar:
    backgroundColor: "{colors.surface-100}"
    textColor: "{colors.ink-subtle}"
    typography: "{typography.overline}"
    rounded: "{rounded.full}"
    height: 64px
  side-nav:
    backgroundColor: "{colors.surface-100}"
    textColor: "{colors.ink-muted}"
    typography: "{typography.label}"
    width: 248px
---

# REPZ — contrato visual

Este arquivo é o **contrato visual e a fonte da verdade dos tokens** do Repz. A implementação vive em `design-system/`
(tokens em `design-system/tokens/` — `tokens.json` é a cópia de máquina deste front matter e `repz.css` as variáveis CSS —,
componentes em `design-system/components/`, mapa em `design-system/README.md`). Se um valor mudar, mude aqui **e** no
token correspondente, no mesmo commit. Vitrine viva de tudo: rota `/design-system` (`npm run dev`).

## Overview

REPZ traz estrutura ao treino: cada sessão vira um processo controlado, em que o esforço é medido, guiado e entendido.
Visual escuro, laranja como energia, números grandes e nada de ruído.

- **Clareza antes de motivação.** Mostre o próximo passo e o número que importa; nunca frases de efeito no lugar de dados.
- **Um herói por tela.** Uma ação primária (`Button` primary ou outline) e no máximo um número em `display-xl` com `glow-hero`.
- **Escuro de verdade.** Tudo vive em `bg` e nas três `surface-*`; o laranja aparece só onde há ação, progresso ou conquista.
- **Toque com folga.** Todo alvo tem ≥ `control-md` (44px); ações de treino ficam no terço inferior da tela.
- **Funciona offline e com as mãos suadas.** Campos grandes (`control-lg`), confirmação por toque único, nada que dependa de hover.
- Repz: **tema único.** O REPZ não define tema claro (`tokens.json → themes: [dark]`); o app não segue mais o tema do sistema.

## Colors

- Fundo de tela: `bg`. Cards e linhas de lista: `surface-100` com contorno `border-subtle` e `shadow-card`. Chips, inputs e
  botões-ícone: `surface-200`; hover/pressed: `surface-300`.
- Texto: `ink` no conteúdo, `ink-muted` em metadados, `ink-subtle` em unidades e placeholder. Todos passam 4.5:1 em `bg` e
  em todas as surfaces.
- **Flame** é a cor da marca (ação primária, ativo, check concluído). O **gradiente da marca** vai de `flame-light` (canto
  superior esquerdo) → `flame-mid` → `flame` a 135°; só no botão primário, no card "Hoje", em miniaturas concluídas e na
  barra principal de gráficos.
- Texto sobre qualquer laranja é `on-flame` (quase preto). Branco só em display ≥ 24px sobre `flame` puro — nunca sobre o
  gradiente (o lado claro dá 2.3:1).
- Seleção: `flame-tint` + `glow-flame` (chip/dia selecionado, campo em edição). Glows são decorativos; o estado também
  muda texto, borda ou `aria-pressed`.
- Status (`success`, `warning`, `danger`, `info`) sempre com ícone e palavra. `danger` é rosado para não se confundir com
  `flame`. `info` (azul) só para dicas do agente.
- Gráficos: `data-1` (flame/gradiente), `data-2` (claro), `data-3` com **hachura**, trilho `data-track`. Nunca diferencie
  séries só pela cor.
- Repz: **sugestões de carga** ↑ aumentar = `flame`; = manter = neutro (`surface-200`/`ink-muted`); ↓ reduzir = `warning`;
  ! atenção = `warning` com ícone. O laranja da marca nunca significa "queda".
- Repz: papéis semânticos (`--text-primary`, `--surface-card`, `--chart-1`…) existem em `tokens/semantic.css` só como ponte
  para componentes herdados e o CSS da v1; cada um aponta para um primitivo acima. Código novo usa os primitivos.

## Typography

- Três famílias: `display` (**Archivo Expanded** — larga e geométrica, ecoa o logotipo), `sans` (**Geist**) para interface
  e texto, `mono` (**Geist Mono**) para carga, reps e timers. Arquivos variáveis em `design-system/fonts/` (OFL), servidos
  localmente. Archivo Expanded é uma instância do Archivo variável fixada em largura 125.
- `display-xl` só para o número-herói (streak, resumo); `display-lg` em StatTile e cronômetro; `display-md` em métricas
  secundárias; `headline` é o título de tela (um por tela).
- Interface: `title` em cards, `subtitle` em linhas de lista, `body` no texto, `label` em botões e chips, `caption` em
  metadados (`ink-muted`), `overline` em CAIXA ALTA.
- Números que mudam ao vivo usam `font-variant-numeric: tabular-nums`.
- Web desktop: `body` 16/24 e `headline` 32; `display-xl` até 96.

## Layout

- Grade de 4px: `space-1`…`space-16`. Margem lateral: `space-4` no mobile, `space-6` no tablet, `space-8` no desktop.
  Padding de card `space-4`/`space-5`; gap entre cards `space-3` (mobile) e `space-6` (web).
- Pontos de quebra: `bp-tablet` 768 (2 colunas), `bp-desktop` 1024 (TabBar vira SideNav, mestre-detalhe), `bp-wide` 1440
  (3 painéis). Conteúdo até `content-max`. Detalhes por tela: `design-system/guidelines/plataformas.md`.
- Mobile: `headline` no topo, conteúdo em cards `surface-100`, ação primária fixa no rodapé (`Button` block) e `TabBar`
  flutuante `space-4` acima do indicador de home (safe areas respeitadas).

## Elevation & Depth

Profundidade por luz, não por sombra pesada: `shadow-card` (brilho fino no topo + sombra escura) em cards e na tab bar,
`glow-flame` em botões de contorno e seleção, `glow-hero` atrás de conquistas (um por tela). Overlay: `overlay` (preto 64%)
atrás de modais e bottom sheets.

## Shapes

Raios generosos: `radius-sm` (10) em miniaturas e checkbox, `radius-md` (16) em linhas e inputs, `radius-lg` (24) em
cards, `radius-xl` (32) no card Hoje e em sheets, `radius-full` em botões, chips, segmentos, tab bar e botões-ícone.
Nada de cantos retos.

## Motion & Micro-interaction

120ms `ease` em hover/pressed, escala 0.98 no toque (`--press-scale`); gaveta e sheet em 320ms. Respeita
`prefers-reduced-motion` (durações a zero, sem escala).

## Voice & Content Strategy

- Português do Brasil, "você", frases curtas. Verbo no início dos botões: "Iniciar treino", "Concluir", "Pular descanso".
- Caixa de frase em títulos e botões ("Novo treino"). CAIXA ALTA só em `overline` ("MELHOR 18K", "SEMANA").
- Números com unidade separada e menor: `82.6` + `kg`; carga e reps em mono ("20 KG", "10 REPS"). Vírgula decimal no texto
  corrido ("82,6 kg").
- Elogio curto e factual na conclusão: "Bom trabalho, {nome}" + "Treino concluído". Sem emoji, sem exclamação em série.
- Termos de academia em português ("supino", "remada", "série", "descanso").

## Components

A biblioteca tem **45 componentes**: os **18 do REPZ** — Icon, Button, IconButton, Chip, SegmentedControl, TextField,
Composer, StatTile, TickMeter, BalanceBar, RoutineCard, ExerciseRow, SetRow, NumberStepper, StreakBadge, TabBar, SideNav,
StepProgress — e **27 herdados** do sistema anterior, restilizados com estes tokens (Avatar, Badge, Kbd, Logo, Checkbox,
Radio, Switch, Select, MonthPicker, Card, Delta, ProgressBar, Gauge, DonutChart, Legend, AreaChart, BarChart, DataTable,
AppShell, TopBar, Breadcrumb, Tabs, Dialog, Toast, Tooltip, ChatMessage, PromptCard). Uso de cada um:
`design-system/guidelines/componentes.md`. Todos os estados (padrão, hover, active, focus, disabled, loading, erro,
vazio, selecionado) estão na rota `/design-system`.

- Foco visível em tudo: anel `focus` de 2px com 2px de offset (`rz-focusable`).
- Ícones de linha, grade 24px, traço 1.75, `currentColor`: 27 glifos do REPZ + extensão Lucide no mesmo traço.
- Logotipo: só os arquivos de `design-system/assets/logos` (wordmark branco em fundo escuro, preto sobre laranja; monograma
  Z para ícone do app, favicon e topo do `StreakBadge`). Mínimo 64px de largura no mobile, 72px no web.

## Do's and Don'ts

- **Faça:** importe componentes de `@ds`; use tokens (`var(--…)` no CSS, utilitários mapeados no Tailwind como
  `bg-surface-100`, `text-ink-muted`, `rounded-lg`, `p-4`); um herói e uma ação primária por tela; estados vazio,
  carregando e erro em toda lista; contraste ≥ 4.5:1 em texto e ≥ 3:1 em contornos de controle.
- **Não faça:** cor hex, `px`, fonte ou raio escritos à mão no código do app (o lint de aderência acusa); texto branco sobre
  o gradiente; laranja como cor de erro ou de queda; diferenciar séries só pela cor; emoji na interface; redesenhar ou
  recolorir o logo; tema claro improvisado.
