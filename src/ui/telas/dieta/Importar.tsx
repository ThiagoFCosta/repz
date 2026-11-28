// Importar plano alimentar (BRIEFING-v2 10.1): PDF do NutriDiet lido no celular → checklist → revisão.

import { useRef, type ChangeEvent } from 'react';
import { Button, Card } from '@ds';
import { importacaoDieta, importarPdfDieta } from '../../../app/importacao-dieta';
import { navegar } from '../../../app/roteador';
import type { EstruturaPlanoAlimentar } from '../../../dominio/dieta/plano';
import { Cabecalho, ItemChecklist } from '../../componentes/basicos';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function contar(e: EstruturaPlanoAlimentar) {
  const itens = e.dias.flatMap((d) => d.refeicoes.flatMap((r) => r.itens));
  return {
    refeicoes: e.dias.reduce((s, d) => s + d.refeicoes.length, 0),
    itens: itens.length,
    conferidos: itens.filter((i) => i.vinculo === 'padrao' || i.vinculo === 'seu').length,
    parecidos: itens.filter((i) => i.vinculo === 'aproximado').length,
    semVinculo: itens.filter((i) => !i.alimentoId).length,
    estimados: itens.filter((i) => i.gramasEstimadas).length,
    semGramas: itens.filter((i) => i.gramas == null).length,
  };
}

export function ImportarDieta() {
  const entrada = useRef<HTMLInputElement>(null);
  const imp = importacaoDieta.value;
  const e = imp?.estrutura;
  const n = e ? contar(e) : null;
  const vazio = e && (!e.dias.length || !n!.itens);

  const escolher = (ev: ChangeEvent<HTMLInputElement>) => {
    const arq = ev.currentTarget.files?.[0];
    ev.currentTarget.value = '';
    if (arq) void importarPdfDieta(arq);
  };

  return (
    <section className="dieta">
      <Cabecalho titulo="Importar plano alimentar" voltar="dieta" />
      <p className="muted">
        Selecione o PDF do plano alimentar exportado do NutriDiet. O app lê tudo no celular e calcula as
        calorias pela TACO; nada é enviado antes de você revisar e salvar.
      </p>
      <Button size="lg" onClick={() => entrada.current?.click()} disabled={imp?.etapa === 'lendo'}>
        Selecionar PDF
      </Button>
      <input
        ref={entrada}
        type="file"
        accept="application/pdf,.pdf"
        className="oculto"
        aria-label="Arquivo PDF do plano alimentar"
        onChange={escolher}
      />

      {imp && (
        <Card>
          <p className="arquivo-nome">{imp.arquivoNome}</p>
          <ul className="checklist">
            {imp.etapa === 'lendo' && <ItemChecklist estado="pendente">Lendo o PDF…</ItemChecklist>}
            {imp.erroLeitura && <ItemChecklist estado="erro">{imp.erroLeitura}</ItemChecklist>}
            {e && n && (
              <>
                <ItemChecklist estado="ok">Texto lido no celular, sem internet</ItemChecklist>
                <ItemChecklist estado={vazio ? 'erro' : 'ok'}>
                  {vazio
                    ? 'Nenhuma refeição encontrada: confira se é o PDF do NutriDiet'
                    : `${plural(e.dias.length, 'tipo de dia', 'tipos de dia')} · ${plural(n.refeicoes, 'refeição', 'refeições')} · ${plural(n.itens, 'item', 'itens')}`}
                </ItemChecklist>
                {!vazio && (
                  <ItemChecklist estado={n.semVinculo || n.parecidos ? 'aviso' : 'ok'}>
                    {plural(n.conferidos, 'alimento conferido', 'alimentos conferidos')}
                    {n.parecidos ? ` · ${plural(n.parecidos, 'parecido', 'parecidos')} para confirmar` : ''}
                    {n.semVinculo ? ` · ${n.semVinculo} sem vínculo` : ''}
                  </ItemChecklist>
                )}
                {n.estimados + n.semGramas > 0 && (
                  <ItemChecklist estado="aviso">
                    {n.estimados ? `${plural(n.estimados, 'item', 'itens')} com peso estimado` : ''}
                    {n.estimados && n.semGramas ? ' · ' : ''}
                    {n.semGramas ? `${n.semGramas} sem gramas para preencher` : ''}
                  </ItemChecklist>
                )}
              </>
            )}
          </ul>
        </Card>
      )}

      {e && !vazio && (
        <div className="rodape-acao">
          <Button size="lg" block onClick={() => navegar('dieta/revisar')}>
            Revisar plano alimentar
          </Button>
        </div>
      )}
    </section>
  );
}
