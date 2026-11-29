// Chaves de exercício equivalentes (apelidos, BRIEFING 6.2): "supino reto c barra" é o mesmo que "supino reto
// barra". Regra pura, usada pelo app (dados/repos/config.ts) e pelo conector (dominio/agente).

export type MapaApelidos = ReadonlyMap<string, { apelidoDe: string | null }>;

// Chave canônica: segue apelidoDe até a raiz (com proteção contra ciclo)
export function canonica(configs: MapaApelidos, chave: string): string {
  const vistas = new Set<string>();
  let atual = chave;
  while (!vistas.has(atual)) {
    vistas.add(atual);
    const prox = configs.get(atual)?.apelidoDe;
    if (!prox) return atual;
    atual = prox;
  }
  return chave; // ciclo: trata como sem vínculo
}

// Todas as chaves que representam o mesmo exercício que `chave`
export function chavesEquivalentes(
  configs: MapaApelidos,
  chave: string,
  conhecidas: Iterable<string>,
): string[] {
  const raiz = canonica(configs, chave);
  const todas = new Set([chave, raiz, ...conhecidas, ...configs.keys()]);
  return [...todas].filter((k) => canonica(configs, k) === raiz);
}
