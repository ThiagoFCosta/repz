// Consentimento do conector do Claude (ARCHITECTURE 11.2), em /oauth/consentir: o OAuth Server do Supabase manda
// para cá com `authorization_id`. Fora da moldura do app e carregada à parte (não pesa no Início). Sem sessão, o App
// mostra o login antes e volta para cá. Qualquer conta conecta o Claude à PRÓPRIA conta (D41); só aceita pedido
// que volta para o Claude. Ao Permitir, o cliente entra na lista da conta antes da aprovação no Supabase.

import { useEffect, useState } from 'react';
import { Button, Card, Icon, Logo } from '@ds';
import { decidirConsentimento, PERMISSOES_DO_CONECTOR } from '../../../dominio/agente/consentimento';
import { ErroRemoto, remoto } from '../../../remoto';
import { usuarioAtual } from '../../../app/sessao';

type Estado =
  | { fase: 'carregando' }
  | { fase: 'pedido'; clienteId: string; clienteNome: string; redirectUri: string }
  | { fase: 'voltando' }
  | { fase: 'negado' }
  | { fase: 'erro'; mensagem: string };

const voltarPara = (url: string) => window.location.assign(url);

export default function TelaConsentir() {
  const autorizacao = new URLSearchParams(location.search).get('authorization_id') ?? '';
  const [estado, setEstado] = useState<Estado>({ fase: 'carregando' });
  const [ocupado, setOcupado] = useState<'permitir' | 'negar' | null>(null);

  useEffect(() => {
    if (!autorizacao) {
      setEstado({
        fase: 'erro',
        mensagem: 'Este link não tem um pedido de autorização. Volte ao Claude e tente conectar de novo.',
      });
      return;
    }
    let vivo = true;
    remoto
      .pedidoOAuth(autorizacao)
      .then((p) => {
        if (!vivo) return;
        if (p.tipo === 'pronto') {
          setEstado({ fase: 'voltando' });
          voltarPara(p.redirectUrl);
        } else setEstado({ fase: 'pedido', ...p });
      })
      .catch((e) => {
        if (vivo)
          setEstado({
            fase: 'erro',
            mensagem: e instanceof ErroRemoto ? e.message : 'Não foi possível abrir o pedido.',
          });
      });
    return () => {
      vivo = false;
    };
  }, [autorizacao]);

  const negar = async () => {
    setOcupado('negar');
    try {
      const url = await remoto.negarOAuth(autorizacao);
      if (url) return voltarPara(url);
      setEstado({ fase: 'negado' });
    } catch {
      setEstado({ fase: 'negado' });
    } finally {
      setOcupado(null);
    }
  };

  const permitir = async (p: Extract<Estado, { fase: 'pedido' }>) => {
    setOcupado('permitir');
    try {
      const url = await remoto.aprovarOAuth(autorizacao, {
        clienteId: p.clienteId,
        nome: p.clienteNome || 'Claude',
      });
      setEstado({ fase: 'voltando' });
      voltarPara(url);
    } catch (e) {
      setEstado({
        fase: 'erro',
        mensagem:
          e instanceof ErroRemoto ? e.message : 'Não foi possível concluir. Volte ao Claude e tente de novo.',
      });
    } finally {
      setOcupado(null);
    }
  };

  return (
    <main className="login consentir">
      <Logo size={32} />
      <Card padding="lg">
        <div className="pilha">
          {estado.fase === 'carregando' && <p className="muted">Conferindo o pedido…</p>}
          {estado.fase === 'voltando' && <p className="muted">Voltando para o Claude…</p>}
          {estado.fase === 'negado' && (
            <>
              <h1>Pedido negado</h1>
              <p className="muted">Nada foi liberado. Pode fechar esta página.</p>
            </>
          )}
          {estado.fase === 'erro' && (
            <>
              <h1>Não foi possível continuar</h1>
              <p role="alert">{estado.mensagem}</p>
            </>
          )}
          {estado.fase === 'pedido' && (
            <Pedido
              p={estado}
              ocupado={ocupado}
              permitir={() => void permitir(estado)}
              negar={() => void negar()}
            />
          )}
        </div>
      </Card>
    </main>
  );
}

function Pedido({
  p,
  ocupado,
  permitir,
  negar,
}: {
  p: { clienteNome: string; redirectUri: string };
  ocupado: 'permitir' | 'negar' | null;
  permitir: () => void;
  negar: () => void;
}) {
  const pode = decidirConsentimento(p.redirectUri) === 'pode_aprovar';
  const nome = p.clienteNome || 'Cliente sem nome';
  return (
    <>
      <h1>Conectar {nome} ao Repz</h1>
      <p className="muted pequeno">Conta: {usuarioAtual.value?.email}</p>
      {pode ? (
        <ul className="consentir-lista">
          {PERMISSOES_DO_CONECTOR.map((t) => (
            <li key={t}>
              <Icon name="check" size={18} />
              <span>{t}</span>
            </li>
          ))}
          <li>
            <Icon name="shield-check" size={18} />
            <span>Só a sua conta: o Claude não vê os dados de outras pessoas.</span>
          </li>
          <li>
            <Icon name="settings" size={18} />
            <span>Dá para revogar a qualquer momento em Perfil → Agente do Claude.</span>
          </li>
        </ul>
      ) : (
        <p className="login-erro" role="alert">
          Este pedido não volta para o app do Claude. Por segurança, só dá para negar.
        </p>
      )}
      {pode && (
        <Button
          variant="brand"
          size="lg"
          block
          raised
          loading={ocupado === 'permitir'}
          disabled={ocupado !== null}
          onClick={permitir}
        >
          Permitir
        </Button>
      )}
      <Button
        variant="secondary"
        size="lg"
        block
        loading={ocupado === 'negar'}
        disabled={ocupado !== null}
        onClick={negar}
      >
        Negar
      </Button>
    </>
  );
}
