// Exportar e restaurar backup (BRIEFING 9.9 e 10), na tela Plano e dados e, sem plano, em Importar.

import { useRef, useState, type ChangeEvent } from 'react';
import { dataBR } from '../../../dominio/datas';
import type { ModoRestauracao } from '../../../dados/backup';
import {
  exportarBackup,
  exportarCsv,
  exportarPdf,
  lerBackup,
  restaurando,
  restaurar,
  type BackupLido,
} from '../../../app/dados';
import { mostrarAviso, treinoAberto } from '../../../app/estado';
import { navegar } from '../../../app/roteador';
import { Cartao } from '../../componentes/basicos';
import { Button } from '@ds';
import { Folha } from '../../componentes/Folha';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const mensagem = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function CartaoExportar() {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const executar = async (qual: string, acao: () => Promise<void>) => {
    setOcupado(qual);
    try {
      await acao();
    } catch (e) {
      console.error(e);
      mostrarAviso(`Não foi possível exportar: ${mensagem(e)}`);
    } finally {
      setOcupado(null);
    }
  };
  return (
    <Cartao titulo="Exportar">
      <div className="pilha pilha-justa">
        <Button
          variant="secondary"
          block
          disabled={!!ocupado}
          onClick={() => void executar('pdf', exportarPdf)}
        >
          {ocupado === 'pdf' ? 'Gerando PDF…' : 'Histórico em PDF'}
        </Button>
        <Button
          variant="secondary"
          block
          disabled={!!ocupado}
          onClick={() => void executar('csv', exportarCsv)}
        >
          Planilha CSV
        </Button>
        <Button block disabled={!!ocupado} onClick={() => void executar('backup', exportarBackup)}>
          Backup completo (.json)
        </Button>
      </div>
      <p className="muted pequeno">
        O backup guarda tudo: planos, treinos, cardio e ajustes. Guarde o arquivo fora do celular (e-mail,
        Drive) para trocar de aparelho ou recuperar os dados.
      </p>
    </Cartao>
  );
}

const hora = (iso: string) => `${dataBR(iso.slice(0, 10))} às ${iso.slice(11, 16)}`;

function FolhaRestaurar({ lido, aoFechar }: { lido: BackupLido; aoFechar: () => void }) {
  const [etapa, setEtapa] = useState<'escolher' | ModoRestauracao>('escolher');
  const [erro, setErro] = useState<string | null>(null);
  const { resumo: r, perdas } = lido;
  const perdeAlgo = perdas.treinos + perdas.cardio > 0;

  const confirmar = async (modo: ModoRestauracao) => {
    setErro(null);
    try {
      const a = await restaurar(lido.backup, modo);
      aoFechar();
      mostrarAviso(
        modo === 'substituir'
          ? 'Backup restaurado.'
          : `Dados mesclados: ${plural(a.treinos, 'treino novo', 'treinos novos')}, ${plural(a.cardio, 'cardio novo', 'cardios novos')}.`,
      );
      navegar('');
    } catch (e) {
      console.error(e);
      setErro(mensagem(e));
    }
  };

  return (
    <Folha titulo="Restaurar backup" aoFechar={aoFechar}>
      <p className="arquivo-nome">{lido.nomeArquivo}</p>
      <ul className="lista-simples pequeno" aria-label="Conteúdo do backup">
        <li>Feito em {hora(r.exportadoEm)}</li>
        {r.planoAtivo && <li>Plano ativo: {r.planoAtivo}</li>}
        <li>
          {plural(r.treinos, 'treino', 'treinos')} ({plural(r.series, 'série', 'séries')}) ·{' '}
          {plural(r.cardio, 'cardio', 'cardios')} · {plural(r.planos, 'plano', 'planos')}
        </li>
        {r.periodo && (
          <li>
            De {dataBR(r.periodo.de)} a {dataBR(r.periodo.ate)}
          </li>
        )}
      </ul>

      {treinoAberto.value ? (
        <p className="erro-texto">
          Há um treino em andamento. Conclua ou descarte o treino antes de restaurar um backup.
        </p>
      ) : etapa === 'escolher' ? (
        <div className="pilha">
          <Button variant="secondary" block onClick={() => setEtapa('mesclar')}>
            Mesclar com os dados deste celular
          </Button>
          <Button variant="danger" block onClick={() => setEtapa('substituir')}>
            Substituir tudo
          </Button>
        </div>
      ) : etapa === 'mesclar' ? (
        <>
          <p>
            Acrescenta o que está no backup e falta neste celular. Nada daqui é apagado nem alterado; itens
            excluídos aqui depois do backup voltam.
          </p>
          <div className="pilha">
            <Button block disabled={restaurando.value} onClick={() => void confirmar('mesclar')}>
              Mesclar dados
            </Button>
            <Button variant="ghost" block onClick={() => setEtapa('escolher')}>
              Voltar
            </Button>
          </div>
        </>
      ) : (
        <>
          <p>Apaga os dados deste celular e deixa tudo igual ao backup.</p>
          {perdeAlgo ? (
            <p className="erro-texto">
              {plural(perdas.treinos, 'treino', 'treinos')} e {plural(perdas.cardio, 'cardio', 'cardios')}{' '}
              deste celular não estão no backup e serão perdidos. Se quiser guardá-los, faça um backup antes
              ou escolha Mesclar.
            </p>
          ) : (
            <p className="muted pequeno">Tudo o que está neste celular também está no backup.</p>
          )}
          <div className="pilha">
            <Button
              variant="danger"
              block
              disabled={restaurando.value}
              onClick={() => void confirmar('substituir')}
            >
              Apagar e substituir tudo
            </Button>
            <Button variant="ghost" block onClick={() => setEtapa('escolher')}>
              Voltar
            </Button>
          </div>
        </>
      )}
      {erro && <p className="erro-texto">{erro}</p>}
    </Folha>
  );
}

export function CartaoRestaurar({ titulo = 'Restaurar backup' }: { titulo?: string }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [lido, setLido] = useState<BackupLido | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const escolher = async (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.currentTarget as HTMLInputElement;
    const f = el.files?.[0];
    el.value = '';
    if (!f) return;
    setErro(null);
    try {
      setLido(await lerBackup(f));
    } catch (err) {
      setErro(mensagem(err));
    }
  };

  return (
    <Cartao titulo={titulo} className={erro ? 'cartao-erro' : ''}>
      <p className="muted pequeno">
        Escolha um arquivo treino-backup-….json. Antes de gravar, o app mostra o que tem nele.
      </p>
      <Button variant="secondary" block onClick={() => entrada.current?.click()}>
        Escolher arquivo de backup
      </Button>
      <input
        ref={entrada}
        type="file"
        accept=".json,application/json"
        className="oculto"
        aria-label="Arquivo de backup"
        onChange={(e) => void escolher(e)}
      />
      {erro && <p>{erro}</p>}
      {lido && <FolhaRestaurar lido={lido} aoFechar={() => setLido(null)} />}
    </Cartao>
  );
}
