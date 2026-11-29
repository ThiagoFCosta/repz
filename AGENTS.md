# AGENTS.md — Repz

Instruções para agentes de código (Claude Code lê via `CLAUDE.md`, que importa este arquivo). Produto e regras de negócio
não moram aqui: estão nos documentos abaixo. Responda e escreva em português do Brasil.

## O projeto

PWA offline-first de treino, corpo, dieta e coach: React 18 + TypeScript strict + Vite 8 + Tailwind v4, Dexie (IndexedDB),
Supabase (sincronização e conector MCP), React Router 7. Node 24.

| Assunto                              | Onde                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------- |
| Produto (v2) e regras                | `BRIEFING-v2.md` (a v1 em `BRIEFING.md`)                                          |
| Arquitetura, camadas, sync, Supabase | `docs/v2/ARCHITECTURE.md` (v1: `docs/ARCHITECTURE.md`)                            |
| Decisões numeradas (D32+)            | `docs/v2/DECISOES.md` — toda mudança de regra ou teste da v1 registra o motivo lá |
| Marcos e validação                   | `docs/v2/PLAN.md`, `docs/v2/VALIDACAO.md`                                         |
| Contrato visual e tokens             | `DESIGN.md` (raiz)                                                                |
| Biblioteca de UI                     | `design-system/README.md`                                                         |

## Comandos

```bash
npm run dev          # http://localhost:5173 (vitrine do design system em /design-system)
npm run typecheck
npm run lint         # ESLint (camadas + aderência ao DS) + CSS do app sem cor/fonte literal + Prettier
npm test             # Vitest (npm run test:cobertura exige 95% em src/dominio)
npm run build && npm run check:dist
npm run test:e2e     # Playwright contra o build, remoto em memória (VITE_REMOTO=memoria)
npm run reference    # HTMLs de referência visual do design system
```

## Regras de código

- Camadas (lint `import-x/no-restricted-paths`): `src/dominio` é puro (sem React, Dexie, Supabase, `window`) e usa imports
  com extensão `.ts` (a Edge Function importa direto); `dados` não importa `app`/`ui`; `app` não importa `ui`.
- Nada é gravado sem passar pelo domínio; o app funciona offline e sincroniza depois.

## Design system

- **`DESIGN.md` na raiz, versionado, é o contrato visual e a fonte da verdade dos tokens** (formato DESIGN.md do Google
  Labs/Stitch). Token mudou: mude `DESIGN.md`, `design-system/tokens/tokens.json` e `design-system/tokens/repz.css` no
  mesmo commit.
- **Componentes novos saem da biblioteca em `design-system/`**, importados de `@ds` (nunca de `design-system/components/**`).
  Componente específico do Repz que não cabe na biblioteca vai em `src/ui/componentes/`, montado com componentes do `@ds`.
- **Nenhum valor de cor, fonte, espaçamento ou raio hardcoded** no código do app: `var(--token)` no CSS, utilitários do
  Tailwind mapeados em `design-system/tokens/tailwind.css`. O lint acusa hex, `px` e fontes fora do sistema.
- Tema único escuro; marca laranja (`--flame`); texto sobre laranja é `--on-flame`. Fontes: Archivo Expanded, Geist e Geist Mono.

### Mapa da biblioteca (`design-system/`)

| Pasta                                      | O que tem                                                                                                                   |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`                                 | API pública (`@ds`)                                                                                                         |
| `tokens/`                                  | `tokens.json`, `repz.css` (primitivos), `semantic.css` (ponte para código antigo), `motion.css`, `base.css`, `tailwind.css` |
| `components/<grupo>/`                      | `core`, `forms`, `data`, `training`, `navigation`, `feedback`, `ai` — `.tsx` + `.css` co-localizado                         |
| `fonts/`, `assets/logos/`, `assets/icons/` | fontes woff2, logos oficiais, extensão Lucide dos ícones                                                                    |
| `guidelines/`                              | `fundamentos.md`, `plataformas.md`, `componentes.md`                                                                        |
| `lint/`                                    | regras de aderência (ESLint) e checagem do CSS                                                                              |
| `reference/`                               | **HTMLs de referência visual** do export (abrem sozinhos: `reference/index.html`) — não são componentes                     |

### Criar um componente novo

Siga "Como criar um componente novo dentro do sistema" em `design-system/README.md`: `components/<grupo>/Nome.tsx` +
`Nome.css` em `@layer components` com classes `rz-*`, tipos com variantes em uniões literais, só tokens, todos os estados
(hover, active, focus-visible, disabled e, quando couber, loading, erro, vazio, selecionado), exporte em `index.ts`,
documente em `guidelines/componentes.md`, adicione à vitrine `/design-system` e rode typecheck, lint e build.
