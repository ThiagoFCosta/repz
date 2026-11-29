// Tela de consentimento do conector (/oauth/consentir, ARCHITECTURE 11.2): só aceita pedido que volta para o
// Claude. Regra pura; a proteção de verdade está no banco (agente_trava) e na função agente-mcp. Qualquer conta logada
// pode conectar o Claude à PRÓPRIA conta (D41).

// Callbacks oficiais dos apps do Claude (web, desktop e celular)
export const CALLBACKS_DO_CLAUDE: readonly string[] = [
  'https://claude.ai/api/mcp/auth_callback',
  'https://claude.com/api/mcp/auth_callback',
];

// Tira barra final e compara sem diferenciar maiúsculas no endereço (o caminho é exato)
const normalizar = (url: string): string => {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return '';
  }
};

export const ehCallbackDoClaude = (redirectUri: string): boolean => {
  const n = normalizar(redirectUri);
  return n !== '' && CALLBACKS_DO_CLAUDE.some((c) => normalizar(c) === n);
};

export type DecisaoConsentimento = 'pode_aprovar' | 'cliente_desconhecido';

export const decidirConsentimento = (redirectUri: string): DecisaoConsentimento =>
  ehCallbackDoClaude(redirectUri) ? 'pode_aprovar' : 'cliente_desconhecido';

// O que o Claude poderá fazer, mostrado antes de Permitir
export const PERMISSOES_DO_CONECTOR: readonly string[] = [
  'Ler seus treinos, check-ins, cardio, corpo e o plano alimentar vigente.',
  'Preparar plano de treino, plano alimentar e registros (peso, bioimpedância, fita, cardio, sono): nada é gravado sem você dizer "sim".',
  'Deixar avisos no Início e comentários do coach.',
];
