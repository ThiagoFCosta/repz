// Perfil → Agente do Claude (ARCHITECTURE 11.2): endereço do conector, clientes autorizados por esta conta e
// "Revogar" (as sessões e os refresh tokens do Claude caem e a trava do banco passa a recusar). Só online.

import { useEffect, useState } from 'react';
import { Button, Card } from '@ds';
import { ErroRemoto, remoto } from '../../../remoto';
import type { ClienteAgente } from '../../../remoto/tipos';

export const URL_CONECTOR = `${(import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? ''}/functions/v1/agente-mcp`;

type Estado =
  { fase: 'carregando' } | { fase: 'erro'; mensagem: string } | { fase: 'pronto'; clientes: ClienteAgente[] };

export function CartaoAgente() {
  const [estado, setEstado] = useState<Estado>({ fase: 'carregando' });
  const [revogando, setRevogando] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const carregar = () =>
    remoto
      .clientesAgente()
      .then((clientes) => setEstado({ fase: 'pronto', clientes }))
      .catch((e) =>
        setEstado({
          fase: 'erro',
          mensagem:
            e instanceof ErroRemoto
              ? `${e.message} A lista aparece com internet.`
              : 'Não foi possível carregar.',
        }),
      );
  useEffect(() => {
    void carregar();
  }, []);

  const revogar = async (c: ClienteAgente) => {
    setRevogando(c.id);
    try {
      await remoto.revogarClienteAgente(c);
      await carregar();
    } catch (e) {
      setEstado({
        fase: 'erro',
        mensagem: e instanceof ErroRemoto ? e.message : 'Não foi possível revogar.',
      });
    } finally {
      setRevogando(null);
    }
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(URL_CONECTOR);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <Card
      aria-label="Agente do Claude"
      title="Agente do Claude"
      subtitle="O Claude lê seus dados e prepara registros; nada é gravado sem o seu sim"
    >
      <div className="pilha">
        <p className="pequeno">
          No Claude: Configurações → Conectores → Adicionar conector personalizado, com este endereço:
        </p>
        <p className="agente-url pequeno" aria-label="Endereço do conector">
          {URL_CONECTOR}
        </p>
        <Button variant="secondary" size="lg" block onClick={() => void copiar()}>
          {copiado ? 'Endereço copiado' : 'Copiar endereço'}
        </Button>
        <h3 className="rotulo">Clientes autorizados</h3>
        {estado.fase === 'carregando' && <p className="muted pequeno">Carregando…</p>}
        {estado.fase === 'erro' && <p className="muted pequeno">{estado.mensagem}</p>}
        {estado.fase === 'pronto' &&
          (estado.clientes.length ? (
            <ul className="aviso-lista" aria-label="Clientes autorizados">
              {estado.clientes.map((c) => (
                <li key={c.id} className="aviso-item">
                  <p className="aviso-texto">
                    <strong>{c.nome || 'Cliente sem nome'}</strong>
                  </p>
                  <p className="muted pequeno">
                    autorizado em {new Date(c.autorizadoEm).toLocaleDateString('pt-BR')}
                  </p>
                  <div className="aviso-acoes">
                    <Button
                      variant="secondary"
                      size="lg"
                      loading={revogando === c.id}
                      disabled={revogando !== null}
                      onClick={() => void revogar(c)}
                    >
                      Revogar
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted pequeno">Nenhum cliente autorizado.</p>
          ))}
      </div>
    </Card>
  );
}
