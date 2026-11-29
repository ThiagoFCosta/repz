// Boas-vindas com as instruções de instalação (BRIEFING 11): aparece enquanto o app roda no
// navegador e não foi dispensada; o lembrete do Início a reabre.

import {
  boasVindasDispensada,
  dispensarBoasVindas,
  ehIos,
  instalar,
  promptInstalacao,
} from '../../../app/instalacao';
import { Cartao } from '../../componentes/basicos';
import { Button } from '@ds';

function Android() {
  return (
    <Cartao titulo="Android (Chrome)">
      <ol className="passos-instalacao">
        <li>
          Toque no menu <strong aria-label="de três pontos">⋮</strong> no canto de cima.
        </li>
        <li>
          Toque em <strong>Instalar app</strong> (em alguns celulares, “Adicionar à tela inicial”).
        </li>
        <li>Abra o REPZ pelo ícone que apareceu na tela inicial.</li>
      </ol>
    </Cartao>
  );
}

function Iphone() {
  return (
    <Cartao titulo="iPhone (Safari)">
      <ol className="passos-instalacao">
        <li>Abra este link no Safari.</li>
        <li>
          Toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima).
        </li>
        <li>
          Toque em <strong>Adicionar à Tela de Início</strong> e depois em <strong>Adicionar</strong>.
        </li>
        <li>Abra o REPZ pelo ícone que apareceu na tela inicial.</li>
      </ol>
    </Cartao>
  );
}

export function BoasVindas() {
  const reaberta = boasVindasDispensada.value;
  return (
    <main className="shell-conteudo boas-vindas">
      <img className="boas-vindas-icone" src={`${import.meta.env.BASE_URL}icones/icone.svg`} alt="" />
      <h1>{reaberta ? 'Instalar o REPZ' : 'Bem-vindo ao REPZ'}</h1>
      <p>
        Registre cada série, acompanhe a evolução e receba sugestões de carga. Funciona sem internet, e os
        seus dados ficam só neste celular.
      </p>
      <p className="muted">
        Instale na tela inicial: o app abre como um aplicativo, funciona offline na academia e o armazenamento
        fica protegido (no iPhone, um site não instalado pode ter os dados apagados depois de alguns dias sem
        uso).
      </p>

      {promptInstalacao.value && (
        <Button block onClick={() => void instalar()}>
          Instalar app
        </Button>
      )}

      <div className="pilha">
        {ehIos ? [<Iphone key="i" />, <Android key="a" />] : [<Android key="a" />, <Iphone key="i" />]}
      </div>

      <div className="rodape-acao">
        <Button block variant="secondary" onClick={dispensarBoasVindas}>
          {reaberta ? 'Voltar' : 'Continuar no navegador'}
        </Button>
      </div>
    </main>
  );
}
