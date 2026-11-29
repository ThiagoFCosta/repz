// Dieta (BRIEFING-v2 10; mockup, tela 5). Carregada sob demanda (D45): só este pedaço traz a base de alimentos.
//   /dieta            Hoje: donut do dia, notas, refeições e substituições ao tocar no item
//   /dieta/importar   PDF do NutriDiet → checklist
//   /dieta/revisar    vínculos, gramas estimadas e tipo de dia ↔ sessões
//   /dieta/planos     planos anteriores e "não como"

import { rota } from '../../../app/roteador';
import { HojeDieta } from './Hoje';
import { ImportarDieta } from './Importar';
import { PlanosDieta } from './Planos';
import { RevisarDieta } from './Revisar';

export default function TelaDieta() {
  const sub = rota.value.caminho[0];
  if (sub === 'importar') return <ImportarDieta />;
  if (sub === 'revisar') return <RevisarDieta />;
  if (sub === 'planos') return <PlanosDieta />;
  return <HojeDieta />;
}
