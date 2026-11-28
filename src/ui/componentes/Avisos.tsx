// Avisos do coach (V7): o que o Claude deixou no Início, não lidos primeiro. Tocar em "Abrir" vai para o link e
// marca como lido; "Marcar como lido" só tira da lista de não lidos. Os lidos ficam atrás de "Mostrar lidos".

import { useState } from 'react';
import { Button } from '@ds';
import { lerAviso } from '../../app/avisos';
import { avisos } from '../../app/estado';
import { navegar } from '../../app/roteador';
import type { AvisoLocal } from '../../dados/tipos';

const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

function ItemAviso({ a }: { a: AvisoLocal }) {
  const abrir = async () => {
    await lerAviso(a);
    if (a.link) navegar(a.link.replace(/^\/+/, ''));
  };
  return (
    <li className={`aviso-item${a.lidoEm ? ' aviso-lido' : ''}`}>
      <p className="aviso-texto">
        {a.tipo === 'plano_para_revisar' && <strong>Plano novo para revisar. </strong>}
        {a.tipo === 'plano_para_revisar' ? a.texto.replace(/^.*?para revisar: /, '') : a.texto}
      </p>
      <p className="muted pequeno">
        {quando(a.criadoEm)}
        {a.lidoEm ? ' · lido' : ''}
      </p>
      <div className="aviso-acoes">
        {a.link && (
          <Button size="lg" variant={a.lidoEm ? 'secondary' : 'brand'} onClick={() => void abrir()}>
            {a.tipo === 'plano_para_revisar' ? 'Revisar' : 'Abrir'}
          </Button>
        )}
        {!a.lidoEm && (
          <Button size="lg" variant="ghost" onClick={() => void lerAviso(a)}>
            Marcar como lido
          </Button>
        )}
      </div>
    </li>
  );
}

export function ListaAvisos({ limite = 3 }: { limite?: number }) {
  const [verLidos, setVerLidos] = useState(false);
  const todos = avisos.value;
  const naoLidos = todos.filter((a) => !a.lidoEm);
  const lidos = todos.filter((a) => a.lidoEm);
  const [todosNaoLidos, setTodosNaoLidos] = useState(false);
  const mostrar = todosNaoLidos ? naoLidos : naoLidos.slice(0, limite);
  return (
    <div className="pilha">
      {naoLidos.length === 0 && <p className="muted pequeno">Nenhum aviso novo.</p>}
      {mostrar.length > 0 && (
        <ul className="aviso-lista" aria-label="Avisos não lidos">
          {mostrar.map((a) => (
            <ItemAviso key={a.id} a={a} />
          ))}
        </ul>
      )}
      {naoLidos.length > mostrar.length && (
        <Button variant="ghost" size="lg" block onClick={() => setTodosNaoLidos(true)}>
          Ver mais {naoLidos.length - mostrar.length}
        </Button>
      )}
      {lidos.length > 0 && (
        <Button
          variant="ghost"
          size="lg"
          block
          aria-expanded={verLidos}
          onClick={() => setVerLidos(!verLidos)}
        >
          {verLidos ? 'Esconder lidos' : `Mostrar lidos (${lidos.length})`}
        </Button>
      )}
      {verLidos && (
        <ul className="aviso-lista" aria-label="Avisos lidos">
          {lidos.slice(0, 20).map((a) => (
            <ItemAviso key={a.id} a={a} />
          ))}
        </ul>
      )}
    </div>
  );
}
