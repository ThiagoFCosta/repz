# Componentes — guia de uso

Um bloco por componente exportado em `design-system/index.ts` (`@ds`). **REPZ** = porte do export do Claude Design (texto do
`components/<Nome>/README.md` original + acréscimos marcados "Repz:"). **Herdado** = componente do sistema anterior (Prisma) que
não tinha equivalente no REPZ: API mantida, visual trocado pelos tokens do REPZ. Guia antigo completo: `docs/legado/prisma-componentes.md`.
Todos os estados de cada um: rota `/design-system`.

## core

### Icon · REPZ

Ícones de linha do REPZ (24px, traço 1.75, `currentColor`).

- Props: `name` (ver `Repz.Icon.names`), `size` (padrão 20), `strokeWidth`, `label` (se o ícone carrega sentido sozinho; vira `aria-label`).
- A cor vem do pai: use `ink`, `ink-muted` ou `flame` no contêiner.
- Não use ícone como decoração de texto corrido nem emoji no lugar de ícone.

- Repz: além dos 27 glifos acima, a extensão Lucide (`ICON_PATHS`, mesmo traço 1.75) cobre o resto (`house`, `history`, `book-open`…). O REPZ tem precedência quando o nome existe nos dois. Prop `label` = rótulo acessível.

### Button · REPZ

Botão de ação em pílula, `control-lg` de altura.

- `variant`: `primary` (gradiente da marca, texto `on-flame`) — no máximo um por tela, para a ação principal; `outline` (fundo `bg` + `glow-flame`, como "Iniciar treino"/"Concluir" das referências) — ação principal em rodapés escuros; `secondary` (`surface-200`); `ghost` (texto `ink-muted`); `danger` (texto `danger` sobre `surface-200`).
- Props: `size` (`sm` = 44px), `block` (largura total, use no rodapé mobile), `iconStart`/`iconEnd`, `disabled`, `loading`, `onClick`.
- Rótulo começa com verbo, caixa de frase, até 3 palavras. Seta `arrow-right` só para avançar em fluxos.
- Não coloque dois `primary` lado a lado; o segundo vira `secondary` ou `ghost`.

- Repz: `loading` mostra o indicador giratório, marca `aria-busy` e bloqueia o clique (o bundle original só marcava `aria-busy`). Sobre o card Hoje (gradiente), a ação principal é `outline`, nunca `primary`.

### IconButton · REPZ

Botão só de ícone, circular, `control-md` (ou `sm` = 36px com área de toque estendida a 44px).

- Props: `icon`, `label` (obrigatório — vira `aria-label` e tooltip), `size`, `tone` (`flame` para enviar/confirmar; `ghost` dentro de linhas de lista), `onClick`.
- Usos: voltar (`chevron-left`), filtros (`sliders`), abrir detalhe (`arrow-up-right`), enviar prompt (`arrow-up`, `tone: 'flame'`).

- Repz: `dot` mostra um ponto flame de notificação. Aceita os atributos de `<button>` (`disabled`, `type`…).

### Chip · REPZ

Pílula selecionável para filtros e escolhas múltiplas (dias de treino, tags do pedido à IA).

- Props: `selected`/`defaultSelected`, `onChange(bool)`, `size` (`lg` = 44px para seleção de dias), `icon`, `toggle={false}` para chip só de ação.
- Selecionado: `flame-tint` + `glow-flame` e `aria-pressed="true"`.
- Para escolha única entre 2–4 opções use `SegmentedControl`; para listas longas (splits Push/Pull/Legs) use um seletor em lista.

### Logo · arquivos do REPZ

Marca REPZ a partir dos arquivos de `assets/logos` (nunca redesenhe). `variant`: `wordmark` (padrão) | `monogram`; `tone`: `white` (fundo escuro, padrão) | `black` (sobre laranja) | `flame` (só sobre `bg`, grande); `size` = altura em px (wordmark com mínimo de 16px ≈ 64px de largura). Usos e área de respiro: `assets/logos/README.md`.

### Avatar · herdado

Circular user avatar with photo or brand-toned initials fallback.

```jsx
<Avatar name="Júlia Mendes" size={40} />
<Avatar name="Júlia Mendes" src={url} ring status="online" />
```

- Initials cycle through ink/flame/mint/gray tones by name.

### Badge · herdado

Status label — transaction status (Concluído/Pendente), plan tags (Premium), card state (Ativo), percentage pills.

```jsx
<Badge tone="success">Concluído</Badge>
<Badge tone="danger">Pendente</Badge>
<Badge tone="inverse" size="sm">Ativo</Badge>
```

- Soft tints only (flame-50 / red-50) with AA text (flame-700 / red-600) — never saturated fills except `brand`/`inverse`.
- Radius 6px; `shape="pill"` for deltas.

### Kbd · herdado

Keyboard-shortcut keycap shown inside search fields (⌘ F).

```jsx
<Kbd>⌘</Kbd><Kbd>F</Kbd>
```

- Geist Mono 11px, 22px square, 1px border.

## forms

### TextField · REPZ

Campo de texto de uma linha com rótulo, dica e erro.

- Props: `label`, `hint`, `placeholder`, `value`/`defaultValue`, `onChange(string)`, `clearable`, `error`, `inputMode` (`decimal` para cargas), `icon`.
- Fundo `surface-200`, contorno `border-strong` (3:1), foco em `flame-light`. Erro em `danger` com ícone e texto — nunca só a borda.
- Rótulo sempre visível; placeholder é exemplo, não instrução.

- Repz: aceita os atributos de `<input>` (`autoComplete`, `required`, `name`, `type="password"`…); `onChange` recebe o texto.

### SegmentedControl · REPZ

Seleção única de período ou visão (Semana · Mês · 6M · Ano).

- Props: `options` `[{value, label}]`, `value`/`defaultValue`, `onChange`, `label` (nome acessível do grupo).
- 2–4 opções, rótulos curtos (renderizados em `overline`). Fica acima do conteúdo que filtra ou fixo no rodapé, como nas referências.

### Checkbox · herdado

Square checkbox — table row selection and settings lists.

```jsx
<Checkbox label="Lembrar deste dispositivo" defaultChecked />
<Checkbox aria-label="Selecionar todos" indeterminate />
```

- Checked = ink fill with flame check.

### Radio · herdado

Round single-choice control — flame fill with an `ink` inner ring when selected (matches card picker).

```jsx
<Radio name="plan" value="m" label="Mensal" defaultChecked />
```

- 20px; for card selection rows use PaymentCardItem instead.

### Switch · herdado

Binary on/off toggle for settings (notifications, card freeze). Intentional addition.

```jsx
<Switch label="Alertas de gastos incomuns" defaultChecked />
```

- On = flame track + ink thumb.

### Select · herdado

Custom dropdown (listbox popover) — period pickers ("Este mês"), category/account filters, model picker.

```jsx
<Select size="sm" options={[{value:'m',label:'Este mês'},{value:'y',label:'Este ano'}]} />
<Select variant="ghost" align="right" options={periods} onChange={setPeriod} />
```

- Keyboard: ↑/↓, Enter, Esc. Click-outside closes.
- Options can carry an `icon` or `imageSrc` (flags).

### MonthPicker · herdado

Seletor de mês global (adição do projeto, Fase 3) — fica na TopBar do app e muda o mês de todas as telas.

```jsx
<MonthPicker value={mes} onChange={setMes} current="2026-10" mode={modo} onModeChange={setModo} />
<MonthPicker size="lg" value={mes} onChange={setMes} min="2025-01" max="2027-12" />
```

- ‹ e › andam um mês (ou um ano no modo `ano`); o rótulo `out/2026` abre a grade de 12 meses com o ano em ‹ 2026 ›.
- `current` marca o mês atual com contorno flame e mostra o botão "Mês atual"; o selecionado fica em flame cheio.
- `onModeChange` mostra o seletor Mês/Ano na grade (visões anuais). `min`/`max` desabilitam o que estiver fora. `align` (start · center · end) posiciona a grade; use `end` perto da borda direita.
- Esc e clique fora fecham. Células com 44px de altura (`--touch-target`); `size="lg"` leva também as setas a 44px.
- Valores sempre `YYYY-MM`; o componente não sabe a data de hoje — quem usa passa `current`. `defaultOpen` abre a grade sem roubar o foco (galeria).

## data

### StatTile · REPZ

Card de métrica com rótulo, número grande e unidade (Peso, Tempo, Volume).

- Props: `label`, `value` (texto ou nó), `unit` (canto inferior direito) ou `inlineUnit`, `delta` + `deltaDirection` (`up`/`down`), `onOpen` (mostra o botão `arrow-up-right`).
- Número em `display-lg`; unidade em `caption` `ink-subtle`. Use em pares (grade de 2 no mobile, 4 no web).
- O ponto laranja de alta tem texto acessível ("alta"); não use só cor para indicar direção.

- Repz: `loading` troca o valor por um traço (aria-busy).

### TickMeter · REPZ

Medidor em ticks verticais — a assinatura visual do REPZ (volume da semana, progresso da rotina).

- Props: `value` (0–1), `total` (nº de ticks, padrão 30), `startLabel`/`endLabel` (em `overline`), `label` (nome acessível), `height`.
- Ticks ativos em `flame-mid`, inativos em `data-track`. Dentro do card Hoje, inverte para `on-flame`.
- Um por bloco; não empilhe vários medidores sem rótulo.

### BalanceBar · REPZ

Barra empilhada de equilíbrio entre grupos musculares (até 3 séries + resto).

- Props: `items` `[{label, value}]` (valores em %).
- Série 1 no gradiente, série 2 em `data-2`, série 3 hachurada (`data-3`) — distinguíveis sem cor. Legenda abaixo com o valor em `display`.
- Mais de 3 grupos: mostre os 3 maiores e um link para o detalhe.

- Repz: sem itens, mostra o trilho vazio e "Sem dados no período".

### Delta · REPZ + herdado

Variação ao lado de um número, no visual do REPZ (ponto `flame` = alta; `surface-300` = queda; texto em `data-sm`). Duas formas: `value` numérico (formata com sinal de menos verdadeiro, `suffix`, `precision`) ou `direction` + `children`. Junta o Delta interno do StatTile do REPZ com o Delta exportado do sistema anterior (que era uma pílula verde/vermelha).

### Card · herdado

The card container — `surface-100`, `border-subtle`, `shadow-card`, `radius-lg`, with optional title row and header actions.

```jsx
<Card title="Fluxo de caixa" actions={<Select size="sm" options={periods} />}>
  <BarChart data={months} />
</Card>
```

- Repz: sobre `bg`; `outline` usa `border-strong`; `tone="brand"` é o gradiente do card Hoje (texto `on-flame`, ações `outline`). Gap entre cards: `space-3` (mobile), `space-6` (web).

### ProgressBar · herdado

Progress/score bar — the two-segment "split" bar for finance score and spending limits.

```jsx
<ProgressBar value={78} height={28} />
<ProgressBar variant="bar" value={45} label="Limite de gastos" valueLabel="45%" />
```

### Gauge · herdado

Medidor em semicírculo com até 5 faixas e ponteiro (adição do projeto, Fase 6) — o investidômetro (02 §12).

```jsx
<Gauge value={0.5448} />
<Gauge value={0.92} size={160} caption="Outubro de 2026" />
<Gauge value={null} />   {/* sem dados: sem ponteiro, "Sem dados" */}
<Gauge value={null} loading />
```

- `value` de 0 a 1; as faixas padrão são as do investidômetro (≤ 22,5% · ≤ 45% · ≤ 55% · ≤ 77,5% · acima), com
  limites inclusivos e o primeiro que couber, igual à planilha. `bands` troca as faixas (até 5, cores `--gauge-1..5`).
- Só a faixa do valor fica opaca; o texto padrão é o rótulo da faixa (`label` substitui). `role="meter"` com o valor e o texto.
- Largura `size` (padrão 240) com `max-width: 100%`: cabe em 360 px.

### DonutChart · herdado

Segmented donut with centered total — expense breakdown by category.

```jsx
<DonutChart label="Despesa total" value="R$ 3.500" segments={[{label:'Moradia',value:60,color:'var(--chart-1)'},{label:'Investimentos',value:15,color:'var(--chart-2)'}]} />
```

- Series order: ink → flame → mint → gray.

### Legend · herdado

Chart legend with square swatches; column mode shows values right-aligned.

```jsx
<Legend items={[{label:'Receita',color:'var(--chart-1)'},{label:'Despesa',color:'var(--chart-2)'}]} />
```

### AreaChart · herdado

Smooth line/area chart with dashed flame crosshair and floating tooltip — wallet growth, cash flow over time.

```jsx
<AreaChart labels={months} series={[{name:'Receita',data:inc,color:'var(--flame-500)'},{name:'Despesa',data:exp,color:'var(--ink-900)',area:false}]} />
```

### BarChart · herdado

Diverging cash-flow bars — income (ink) up, expense (flame) down, hover tooltip.

```jsx
<BarChart height={240} defaultActive={5} data={[{label:'Jan',income:6000,expense:4000}, …]} />
```

- Fluid width; bars cap at 30px. Columns are focusable for keyboard users.

### DataTable · herdado

Transactions table — gray header strip, sortable columns, row selection; reflows to a stacked list in narrow containers.

```jsx
<DataTable selectable rows={txns} columns={[
  {key:'name',header:'Transação',sortable:true,mobile:'primary',render:r=><TxName {...r}/>},
  {key:'date',header:'Data',mobile:'meta'},
  {key:'amount',header:'Valor',align:'right',sortable:true,mobile:'trailing'},
  {key:'status',header:'Status',mobile:'trailing',render:r=><Badge tone="success">Concluído</Badge>},
]} />
```

- Sorting is internal unless `onSortChange` is given (then you sort).
- Container query switch at 520px — keep primary + amount + status on mobile, nothing important lost.
- `mobileLabel` (adição do projeto) põe o cabeçalho antes do valor de uma coluna `meta` na lista estreita, para valores que sozinhos ficariam ambíguos (ex.: "Sua parte R$ 10,00").
- `mobileList={false}` mantém a tabela no container estreito, com rolagem horizontal (matrizes mês a mês, como o fluxo de caixa). `stickyFirstColumn` (adição do projeto) fixa a primeira coluna nessa rolagem.
- `rowTone` (adição do projeto) destaca a linha: `section` (título de seção, fundo rebaixado e fonte maior) ou `total` (negrito com linha acima). As matrizes do app usam para seções recolhíveis e totais.

## training

### RoutineCard · REPZ

Card de rotina/dia de treino; a variante `today` é o destaque laranja do topo de Treinos.

- Props: `title`, `meta` (dias ou grupos musculares), `onOpen`, `onEdit` (mostra `sliders`), `today` + `progress` (0–1, mostra `TickMeter`).
- `today`: gradiente da marca, `radius-xl`, texto `on-flame`. Só um por tela.
- Grade de 2 no mobile, 3–4 no web; título curto (até ~18 caracteres por linha).

- Repz: `done` marca a rotina feita na semana (check + "Feito" em `success`).

### ExerciseRow · REPZ

Linha de exercício numa rotina ou treino em andamento.

- Props: `name`, `meta` ("3 × 10 reps", "15 min"), `image` (miniatura 56px), `done`, `onAdjust` (ajustar séries), `onOpen`.
- Concluído: miniatura vira gradiente com check. A lista rola por trás do botão "Iniciar treino" fixo no rodapé.
- Nome com reticências em uma linha; o detalhe mostra o nome completo.

- Repz: `active` (exercício em andamento, contorno `border-strong`).

### SetRow · REPZ

Linha de série no treino em andamento: número, carga, reps e check.

- Props: `index`, `weight`, `reps`, `done`/`defaultDone`, `onDoneChange`, `active` (série atual), `editing` (`'weight'`|`'reps'`) e `onEdit(campo)` para abrir o `NumberStepper`.
- Tocar carga ou reps abre o ajuste (bottom sheet no mobile, painel no web); o check grande conclui e inicia o descanso.
- Valores em `mono`; unidades KG/REPS em `overline`.

- Repz: `disabled` bloqueia edição e check.

### NumberStepper · REPZ

Seletor de carga/reps com número gigante e vizinhos esmaecidos (estilo roda).

- Props: `value`/`defaultValue`, `onChange`, `step` (1 para reps, 0.5/1/2.5 para kg), `min`, `max`, `unit`, `label`.
- Teclado: ↑/→ soma, ↓/← subtrai. Botões −/+ com 56px de alvo. No relógio, a coroa digital controla o mesmo valor.
- Mostre sempre a unidade; não use para valores sem limite claro.

- Repz: `disabled`; os botões −/+ desabilitam no `min`/`max`.

### StreakBadge · REPZ

Cápsula de sequência ("16 dias") com brilho — o momento de conquista.

- Props: `days`, `label` (padrão "dias"), `size` (`sm`), `markSrc` (monograma Z branco de `assets/Logos`).
- Número no gradiente da marca em `display`, `glow-hero` atrás. Use na tela de treino concluído e no topo de Progresso — uma vez por tela.

- Repz: a marca padrão é o monograma Z de `assets/logos` (`markSrc={null}` remove).

## navigation

### TabBar · REPZ

Navegação inferior flutuante do mobile.

- Props: `items` `[{id, label, icon}]` (3–5), `value`/`defaultValue`, `onChange`.
- Padrão: Treinos (`grid`), Progresso (`progress`), Agenda (`calendar`). Ativo: fundo `surface-300` e ícone `flame`, `aria-current="page"`.
- Fica `space-4` acima da área segura; some durante o treino em andamento. A partir de `bp-desktop` é substituída por `SideNav`.

- Repz: itens flexíveis (cabem 5 destinos em 360px); o app usa Início · Corpo · Treino · Dieta · Coach.

### SideNav · REPZ

Navegação lateral do web (≥ `bp-desktop`), com todos os destinos.

- Props: `items` `[{id, label, icon, badge?}]`, `value`/`defaultValue`, `onChange`, `logoSrc` (wordmark branco), `footer` (ex.: `Button` "Novo treino").
- Largura `sidebar-width`, fundo `surface-100`. Mesmos destinos do mobile + Exercícios, Dieta e Corpo.

- Repz: `onClose` mostra o botão de fechar (gaveta do AppShell no mobile); `logo` troca a marca do topo. Substitui o `Sidebar`/`NavItem` anteriores.

### StepProgress · REPZ

Indicador de etapas em traços para assistentes (criar treino, onboarding).

- Props: `total`, `current` (índice a partir de 0).
- Etapa atual em traço longo `ink`; feitas em `ink-subtle`; futuras em `data-track`. Fica no rodapé à esquerda, com `Próximo` à direita.

### AppShell · herdado

Responsive admin layout — sidebar column + top bar + scrolling content; under 1024px (container width) the sidebar becomes a drawer.

```jsx
<div style={{height:'100vh'}}>
  <AppShell sidebar={<SideNav onClose={…} …/>} topbar={<TopBar onMenuClick={()=>setOpen(true)} …/>} drawerOpen={open} onDrawerClose={()=>setOpen(false)}>
    …page…
  </AppShell>
</div>
```

- Uses container queries (`container-name: prisma-shell`) so it also works inside device frames.
- Give the parent an explicit height.
- `bottomNav` (adição do projeto): barra inferior mostrada só abaixo de 1024px de container (use `TabBar`).

### TopBar · herdado

Page header — title + quoted description, ⌘F search, settings/help, avatar; collapses to hamburger + circle buttons inside a narrow AppShell.

```jsx
<TopBar title="Início" subtitle="“Acompanhe suas finanças com insights de IA.”" user={{name:'Júlia Mendes'}} onMenuClick={openDrawer} />
```

- 72px desktop / 60px mobile. Responds to the `prisma-shell` container, not the viewport.
- `search={false}` esconde a busca do desktop (adição do projeto, para telas sem busca).

### Breadcrumb · herdado

Page-level breadcrumb in heading scale ("Visão geral / Detalhes do saldo").

```jsx
<Breadcrumb items={[{label:'Visão geral',onClick:back},{label:'Detalhes do saldo'}]} />
```

- Ancestors gray regular, current ink semibold.

### Tabs · herdado

Tab switcher — underline for in-card views (Receita/Despesa, Carteira/Investimento). Seleção única de período/visão: `SegmentedControl`.

```jsx
<Tabs block items={[{value:'in',label:'Receita',meta:'(R$ 4.800)'},{value:'out',label:'Despesa',meta:'(R$ 3.500)'}]} defaultValue="out" />
```

- Arrow keys move between tabs. Horizontal overflow scrolls on small screens.

## feedback

### Dialog · herdado

Modal dialog — centered on desktop, bottom sheet under 560px; blurred ink scrim, Esc to close.

```jsx
<Dialog open={open} onClose={close} title="Enviar dinheiro" description="Revise antes de confirmar."
  footer={<><Button variant="secondary" onClick={close}>Cancelar</Button><Button>Confirmar</Button></>}>…</Dialog>
```

### Toast · herdado

Transient notification card — confirmations, AI alerts, errors. Position it yourself (top-right desktop, top-center mobile).

```jsx
<Toast tone="success" title="Transferência enviada" description="R$ 250,00 para Marina Costa" onClose={dismiss} />
```

### Tooltip · herdado

Hover/focus hint bubble — ink by default, light variant for data.

```jsx
<Tooltip content="Exportar CSV"><IconButton icon="download" label="Exportar" /></Tooltip>
```

## ai

### Composer · REPZ

Caixa de pedido para o agente de IA ("Gerar treino com IA").

- Props: `placeholder`, `value`/`defaultValue`, `onChange`, `chips` (contexto já escolhido: split, local, dias), `onSubmit(texto)`, `label`.
- O envio é um `IconButton` `flame`. A resposta da IA aparece acima como cards de dia (`RoutineCard`), editáveis antes de salvar.
- Sempre ofereça o caminho manual ao lado ("Ou monte manualmente").

- Repz: `busy` (envio em andamento) e `disabled`; o envio fica desabilitado com o campo vazio. Substitui o `AIComposer` anterior.

### ChatMessage · herdado

Conversation bubble — user (ink, right) or assistant (`surface-100` + monograma Z sobre flame, left), with typing state. Intentional addition.

```jsx
<ChatMessage role="user">Quanto gastei com mercado?</ChatMessage>
<ChatMessage actions time="14:02">Você gastou R$ 1.240 em setembro…</ChatMessage>
```

### PromptCard · herdado

Example-prompt card on the assistant empty state ("Acompanhar fluxo de caixa — Saiba mais →").

```jsx
<PromptCard title="Detectar transações incomuns" description="Alertas instantâneos para cobranças suspeitas." onClick={…} />
```

## Removidos na troca para o REPZ

- Substituídos pelo equivalente do REPZ: `Button`, `IconButton`, `Chip`, `Icon` (o conjunto Lucide virou extensão do Icon do REPZ), `StatTile` → versões REPZ; `Input` → `TextField`; `AIComposer` → `Composer`; `BottomNav` → `TabBar`; `Sidebar`/`NavItem` → `SideNav`; variante `segmented` de `Tabs` → `SegmentedControl`.
- Identidade do Prisma sem lugar no Repz (nenhum uso no app): grupo `finance` (`BalanceCard`, `CreditCard`, `CurrencySelect`, `PaymentCardItem`, bandeiras) e `AIOrb` (orbe verde; o avatar do coach no `ChatMessage` virou o monograma Z). Estão no histórico do git e em `docs/legado/`.
