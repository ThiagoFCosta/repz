# design-system — biblioteca REPZ

Biblioteca de UI do Repz. Contrato visual e fonte da verdade dos tokens: [`../DESIGN.md`](../DESIGN.md).
Vitrine viva com todos os componentes e estados: rota **`/design-system`** (`npm run dev`, só no build de desenvolvimento).

Origem: export do Claude Design "REPZ" (pasta `REPZ-design-system`, extraída de `REPZ-design-system.zip` e removida após a
triagem — D57), portado para React 18 + TypeScript strict + Tailwind v4. Substitui o design system do Prisma que o app usava
desde a v2; o que veio de onde está em "Origem" no fim deste arquivo. Tema único: escuro.

## Mapa

| Pasta / arquivo | O que tem |
|---|---|
| `index.ts` | **API pública** — tudo que o app usa sai daqui. Alias `@ds` (vite.config.ts e tsconfig.json). |
| `tokens/` | `tokens.json` (cópia de máquina dos tokens do `DESIGN.md`, formato do export), `repz.css` (primitivos do REPZ: cores, espaço, raios, tamanhos, tipografia, `@font-face`; classes `.display-xl`…`.data-sm`), `semantic.css` (papéis como `--text-primary`, `--surface-card`, `--radius-card` apontando para os primitivos — ponte para os componentes herdados e o CSS da v1), `motion.css`, `base.css` (padrões de elemento, anel de foco, `.rz-sr`), `tailwind.css` (utilitários do Tailwind v4 mapeados para os tokens; a paleta padrão do Tailwind é **zerada**) e `index.css` (entrada). |
| `fonts/` | Archivo Expanded, Geist e Geist Mono (woff2 variável, OFL; licenças junto). |
| `assets/logos/` | Wordmark REPZ (branco, preto, flame, original) e monograma Z (branco, flame) + `README.md` de uso. |
| `assets/icons/` | 113 SVGs Lucide (ISC) — a extensão sancionada do conjunto de ícones; `components/core/iconPaths.ts` é a cópia tipada. |
| `components/<grupo>/` | Componentes `.tsx` tipados com CSS co-localizado (`Nome.css`, dentro de `@layer components`). Grupos: `core`, `forms`, `data`, `training`, `navigation`, `feedback`, `ai`. |
| `guidelines/` | `fundamentos.md` (princípios, voz, cor, tipo, espaço, acessibilidade, ícones, logo — readme do export), `plataformas.md` (mobile e web, pontos de quebra, mapa de destinos) e `componentes.md` (uso de cada componente). |
| `lint/` | `adherence.oxlintrc.json` (regras de aderência), `adherence.js` (converte para ESLint; usado em `eslint.config.js`) e `css-tokens.mjs` (acusa cor e fonte literais no CSS do app; roda no `npm run lint`). |
| `reference/` | **HTMLs de referência visual** (não são componentes): `index.html` (todos os cards num lugar) e `components/<Nome>.html` (as 19 prévias do export, incluindo a capa `Cover`). Dependências próprias e locais: `tokens.css`, `bundle.css`, `bundle.js` e `index.d.ts` (o bundle original, `window.Repz`) e `vendor/` (React 18.3.1 UMD). |

### Abrir os HTMLs de referência

Duplo clique em `design-system/reference/index.html` (ou em qualquer `reference/components/*.html`): abrem sozinhos, sem
internet. Se o navegador bloquear fontes em `file://`:

```bash
npm run reference   # http://localhost:5174/reference/
```

## Componentes (45)

- **core** — Icon, Button, IconButton, Chip *(REPZ)* · Logo *(arquivos do REPZ)* · Avatar, Badge, Kbd
- **forms** — TextField, SegmentedControl *(REPZ)* · Checkbox, Radio, Switch, Select, MonthPicker
- **data** — StatTile, TickMeter, BalanceBar *(REPZ)* · Delta *(REPZ + herdado)* · Card, ProgressBar, Gauge, DonutChart, Legend, AreaChart, BarChart, DataTable
- **training** — RoutineCard, ExerciseRow, SetRow, NumberStepper, StreakBadge *(REPZ)*
- **navigation** — TabBar, SideNav, StepProgress *(REPZ)* · AppShell, TopBar, Breadcrumb, Tabs
- **feedback** — Dialog, Toast, Tooltip
- **ai** — Composer *(REPZ)* · ChatMessage, PromptCard

*(REPZ)* = porte do export (18). Os demais (27) foram herdados do sistema anterior, sem equivalente no REPZ, e restilizados
com os tokens do REPZ. Classes: `rz-*` nos componentes do REPZ, `pr-*` nos herdados.

## Regras

1. Telas e componentes novos do app **saem desta biblioteca**: `import { Button, Card } from '@ds'`. Nunca importe de
   `design-system/components/**` (o lint acusa).
2. **Nenhum valor de cor, fonte, espaçamento ou raio hardcoded** no app. Use `var(--token)` no CSS ou os utilitários do
   Tailwind mapeados em `tokens/tailwind.css` (`bg-surface-100`, `text-ink-muted`, `rounded-lg`, `p-4`). O lint de aderência
   acusa hex, `px` e fontes fora do sistema em `src/` (TS/TSX pelo ESLint, CSS pelo `css-tokens.mjs`).
3. Código novo consome os **primitivos do REPZ** (`--flame`, `--surface-100`, `--ink-muted`, `--space-4`, `--radius-lg`,
   `--text-body`…). Os papéis de `semantic.css` existem para o que já estava escrito; não crie papel novo lá.
4. Toda lista tem estados vazio, carregando e erro (`DataTable` tem `empty`, `loading` e `error`; `BalanceBar` e `StatTile`
   têm vazio/carregando).

## Como criar um componente novo dentro do sistema

1. Verifique se dá para compor com o que existe (veja `/design-system` e `guidelines/componentes.md`). Componente novo só
   se não der.
2. Crie `components/<grupo>/Nome.tsx` e `Nome.css` com tudo dentro de `@layer components { … }`, classes com prefixo `rz-`
   no padrão BEM (`rz-nome`, `rz-nome--variante`, `rz-nome__parte`). Importe o CSS no `.tsx`.
3. Tipos: `export interface NomeProps` estendendo os atributos HTML do elemento raiz quando fizer sentido; variantes como
   uniões literais; repasse `className` e `...rest`. Ícones com `IconName`. Estado controlado e não controlado
   (`value`/`defaultValue`/`onChange`) como nos componentes do REPZ.
4. Só tokens: nenhuma cor/fonte/raio/espaço literal fora de `tokens/`. Se faltar um token, crie em `tokens/tokens.json` +
   `tokens/repz.css` e registre em `../DESIGN.md` (front matter e seção), no mesmo commit.
5. Estados: hover, active (`scale(var(--press-scale))`), focus-visible (`rz-focusable`), disabled (`--opacity-disabled`) e,
   quando fizer sentido, loading, erro, vazio e selecionado (`aria-pressed`/`aria-selected` + `flame-tint`/`glow-flame`).
   Alvos de toque ≥ `--control-md`.
6. Exporte em `index.ts`, documente em `guidelines/componentes.md` e adicione um bloco na vitrine
   (`src/ui/telas/design-system/TelaDesignSystem.tsx`) com todos os estados (`Estado forcar="hover|active|focus"`).
7. `npm run typecheck && npm run lint && npm run build`.

## Origem (triagem do export)

O dump tinha 77 arquivos (`REPZ/` dentro do zip). Não havia `DESIGN.md` no formato Google Labs/Stitch nem config de lint
de aderência: o `DESIGN.md` da raiz foi reescrito a partir de `tokens.json` + `README.md` do export, e o lint do sistema
anterior foi adaptado ao REPZ.

- **Canônico, portado:** `components/bundle.js` + `components/index.d.ts` (os 18 componentes viraram `.tsx` tipados),
  `components/bundle.css` (dividido em um `.css` por componente), `components/*/README.md` (→ `guidelines/componentes.md`),
  `README.md` (→ `guidelines/fundamentos.md`), `plataformas.md` (→ `guidelines/plataformas.md`), `tokens.json`
  (→ `tokens/tokens.json` e front matter do `DESIGN.md`), `tokens.css` (→ `tokens/repz.css`), `fonts/` (3 woff2 + 2
  licenças), `assets/Logos/` (6 SVGs + README → `assets/logos/`).
- **Referência visual, movida:** `components/*/preview.html` (19, incluindo `Cover`) → `reference/components/`, com
  caminhos ajustados e dependências locais; os `/_blob/<id>` viraram caminhos para `assets/logos/`.
- **Derivado/duplicado, não portado:** `api/components/*.md` (18, gerados a partir do `index.d.ts` + README de cada
  componente), `api/tokens.md` (gerado do `tokens.json`), `api/assets/Logos.md` (cópia do README dos logos com ids do
  armazenamento da ferramenta). `bundle.js`/`bundle.css`/`index.d.ts` ficaram só em `reference/` como dependência das prévias.
- **Interno da ferramenta, descartado:** `manifest.json` (índice, grupos e ids de blob do Claude Design), comentários
  `@dsCard` das prévias e o cabeçalho `@ds-bundle` do bundle.
- **Conflitos com o sistema anterior** (uma versão só sobrevive): Button, IconButton, Chip, Icon, StatTile → REPZ;
  Input → TextField; AIComposer → Composer; BottomNav → TabBar; Sidebar/NavItem → SideNav; Tabs `segmented` →
  SegmentedControl; Delta → visual do REPZ com a API numérica herdada; Logo → arquivos do REPZ. O `Botao`, `Cartao`,
  `Pilula` e `Etiqueta` da v1 (`src/ui/componentes/basicos.tsx`) viraram `Button`, `Card` e `Badge`.
- **Removido do sistema anterior** (identidade do Prisma, sem uso no app): grupo `finance`, `AIOrb`, bandeiras, `ai-orb.png`,
  `logo-mark.svg`, fontes Urbanist/Plus Jakarta Sans/Space Grotesk e o tema claro. Textos antigos em `../docs/legado/`.
