import { carregado, erroFatal } from '../app/estado';
import { useSinais } from '../app/sinal';
import { rota, type Aba } from '../app/roteador';
import { lazy, Suspense, type ReactNode } from 'react';
import { mostrarBoasVindas } from '../app/instalacao';
import { Cartao } from './componentes/basicos';
import { AppShell } from './layout/AppShell';
import { AbaTreino } from './telas/treino/AbaTreino';
import { TelaPlano } from './telas/plano/TelaPlano';
import { TelaHistorico } from './telas/historico/TelaHistorico';
import { BoasVindas } from './telas/boas-vindas/BoasVindas';
import { TelaInicio } from './telas/inicio/TelaInicio';
import { EmBreve } from './telas/EmBreve';
import { TelaLogin } from './telas/login/TelaLogin';
import { TelaPerfil } from './telas/perfil/TelaPerfil';
import { TelaReferencias } from './telas/referencias/TelaReferencias';
import { TelaCorpo } from './telas/corpo/TelaCorpo';
import { definindoSenha, usuarioAtual } from '../app/sessao';
import { TelaDefinirSenha } from './telas/login/TelaDefinirSenha';

// Dieta sob demanda (D45): traz a base de alimentos (TACO) e o leitor de PDF só quando a tela abre
const TelaDieta = lazy(() => import('./telas/dieta/TelaDieta'));
const Dieta = () => (
  <Suspense fallback={<p className="muted">Carregando…</p>}>
    <TelaDieta />
  </Suspense>
);

// Vitrine do design system (/design-system): só no build de desenvolvimento, sem login (docs/v2/ARCHITECTURE.md, seção 6)
const TelaDesignSystem = import.meta.env.DEV
  ? lazy(() => import('./telas/design-system/TelaDesignSystem'))
  : null;

// Coach sob demanda (D45): revisão, avisos, comentários, rotinas e a revisão de rascunhos do Claude
const TelaCoach = lazy(() => import('./telas/coach/TelaCoach'));
const Coach = () => (
  <Suspense fallback={<p className="muted">Carregando…</p>}>
    <TelaCoach />
  </Suspense>
);

// Consentimento do conector (/oauth/consentir): fora da moldura e carregado à parte (ARCHITECTURE 11.2)
const TelaConsentir = lazy(() => import('./telas/oauth/TelaConsentir'));
const emConsentimento = () =>
  typeof location !== 'undefined' && location.pathname.startsWith('/oauth/consentir');

const TELAS: Partial<Record<Aba, () => ReactNode>> = {
  dieta: Dieta,
  coach: Coach,
  inicio: TelaInicio,
  treino: AbaTreino,
  historico: TelaHistorico,
  plano: TelaPlano,
  perfil: TelaPerfil,
  referencias: TelaReferencias,
  corpo: TelaCorpo,
};

export function App() {
  // Qualquer sinal alterado redesenha a árvore (D34)
  useSinais();
  if (TelaDesignSystem && location.pathname.startsWith('/design-system'))
    return (
      <Suspense fallback={null}>
        <TelaDesignSystem />
      </Suspense>
    );
  if (erroFatal.value)
    return (
      <main className="shell-conteudo">
        <Cartao className="cartao-erro">{erroFatal.value}</Cartao>
      </main>
    );
  if (usuarioAtual.value === undefined) return null;
  if (usuarioAtual.value === null) return <TelaLogin />;
  if (definindoSenha.value) return <TelaDefinirSenha />;
  if (emConsentimento())
    return (
      <Suspense fallback={null}>
        <TelaConsentir />
      </Suspense>
    );
  if (!carregado.value) return null;
  // Fora do app instalado, até ser dispensada (BRIEFING 11)
  if (mostrarBoasVindas.value) return <BoasVindas />;
  const aba = rota.value.aba;
  const Tela = TELAS[aba];
  return <AppShell>{Tela ? <Tela /> : <EmBreve aba={aba} />}</AppShell>;
}
