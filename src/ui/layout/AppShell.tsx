// Moldura do app no design system REPZ (D57): topo com menu ☰, TabBar flutuante
// Início · Corpo · Treino · Dieta · Coach e a gaveta do menu (SideNav) com as telas secundárias.

import { useState, type ReactNode } from 'react';
import {
  AppShell as Moldura,
  Button,
  Logo,
  SideNav,
  TabBar,
  TopBar,
  type SideNavItem,
  type TabBarItem,
} from '@ds';
import { aplicarAtualizacao, atualizacaoDisponivel } from '../../app/pwa';
import { aviso, preferencias, treinoAberto } from '../../app/estado';
import { navegar, rota, type Aba } from '../../app/roteador';
import { SeloOffline } from '../componentes/SeloOffline';

const BARRA: (TabBarItem & { destino: string; aba: Aba })[] = [
  { id: 'inicio', label: 'Início', icon: 'house', destino: '', aba: 'inicio' },
  { id: 'corpo', label: 'Corpo', icon: 'heart', destino: 'corpo', aba: 'corpo' },
  { id: 'treino', label: 'Treino', icon: 'dumbbell', destino: 'treino', aba: 'treino' },
  { id: 'dieta', label: 'Dieta', icon: 'food', destino: 'dieta', aba: 'dieta' },
  { id: 'coach', label: 'Coach', icon: 'sparkles', destino: 'coach', aba: 'coach' },
];

// Menu ☰ (BRIEFING-v2, seção 12). Cardio abre o registro; Configurações e Plano alimentar entram nos marcos V1/V6.
const MENU: SideNavItem[] = [
  { id: 'historico', label: 'Histórico', icon: 'history' },
  { id: 'treino/cardio', label: 'Cardio', icon: 'timer' },
  { id: 'plano', label: 'Plano de treino', icon: 'clipboard' },
  { id: 'dieta', label: 'Plano alimentar', icon: 'food' },
  { id: 'referencias', label: 'Referências', icon: 'book-open' },
  { id: 'perfil', label: 'Perfil', icon: 'user' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [menuAberto, setMenuAberto] = useState(false);
  const r = rota.value;
  const ativo = r.aba === 'treino' && r.caminho[0] === 'cardio' ? null : r.aba;
  const ir = (destino: string) => {
    setMenuAberto(false);
    navegar(destino);
  };
  const nome = preferencias.value.nomeExibicao ?? 'Repz';
  return (
    <Moldura
      drawerOpen={menuAberto}
      onDrawerClose={() => setMenuAberto(false)}
      // A gaveta só existe aberta: fechada, os itens do menu não entram na árvore de acessibilidade
      sidebar={
        menuAberto && (
          // aside nomeado como o Sidebar anterior (os E2E e leitores de tela acham o menu por ele); a nav interna é "Menu"
          <aside aria-label="Navegação principal" className="repz-gaveta">
            <SideNav
              label="Menu"
              items={MENU}
              value={r.aba === 'treino' && r.caminho[0] === 'cardio' ? 'treino/cardio' : r.aba}
              onChange={ir}
              onClose={() => setMenuAberto(false)}
            />
          </aside>
        )
      }
      topbar={
        <TopBar
          className="repz-topo"
          title={<Logo size={20} />}
          search={false}
          onMenuClick={() => setMenuAberto(true)}
          mobileActions={<SeloOffline />}
          desktopActions={<span />}
          user={{ name: nome }}
        />
      }
      bottomNav={
        <TabBar
          items={BARRA}
          value={ativo ?? ''}
          onChange={(id) => ir(BARRA.find((b) => b.id === id)?.destino ?? '')}
        />
      }
    >
      {children}
      {/* Nunca atualiza no meio de um treino (BRIEFING seção 11) */}
      {atualizacaoDisponivel.value && !treinoAberto.value && (
        <div className="banner" role="status">
          <span>Atualização disponível</span>
          <Button size="sm" onClick={() => void aplicarAtualizacao()}>
            Atualizar
          </Button>
        </div>
      )}
      {aviso.value && (
        <div className="banner banner-aviso" role="status">
          {aviso.value}
        </div>
      )}
    </Moldura>
  );
}
