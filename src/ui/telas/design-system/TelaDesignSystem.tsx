// Vitrine do design system REPZ (rota /design-system, só no build de desenvolvimento — docs/v2/ARCHITECTURE.md, seção 6).
// Mostra os tokens, os assets e todos os componentes do @ds com os estados: padrão, hover, active, focus (forçados
// pela classe .ds-forcar-*), disabled, loading, erro, vazio e selecionado. O REPZ tem um tema só (escuro).

import { useState, type ReactNode } from 'react';
import {
  AppShell,
  AreaChart,
  Avatar,
  Badge,
  BalanceBar,
  BarChart,
  Breadcrumb,
  Button,
  Card,
  ChatMessage,
  Checkbox,
  Chip,
  Composer,
  DataTable,
  Delta,
  Dialog,
  DonutChart,
  ExerciseRow,
  Gauge,
  Icon,
  IconButton,
  ICON_NAMES,
  Kbd,
  Legend,
  Logo,
  MonthPicker,
  NumberStepper,
  ProgressBar,
  PromptCard,
  Radio,
  REPZ_ICON_NAMES,
  RoutineCard,
  SegmentedControl,
  Select,
  SetRow,
  SideNav,
  StatTile,
  StepProgress,
  StreakBadge,
  Switch,
  TabBar,
  Tabs,
  TextField,
  TickMeter,
  Toast,
  Tooltip,
  TopBar,
  type ButtonVariant,
} from '@ds';
import tokens from '../../../../design-system/tokens/tokens.json';
import logoWhite from '../../../../design-system/assets/logos/repz-wordmark-white.svg';
import logoBlack from '../../../../design-system/assets/logos/repz-wordmark-black.svg';
import logoFlame from '../../../../design-system/assets/logos/repz-wordmark-flame.svg';
import monoWhite from '../../../../design-system/assets/logos/repz-monogram-z-white.svg';
import monoFlame from '../../../../design-system/assets/logos/repz-monogram-z-flame.svg';
import './galeria.css';

const SECOES = [
  ['cores', 'Cores'],
  ['tipo', 'Tipografia'],
  ['espaco', 'Espaço, raio e profundidade'],
  ['marca', 'Logos e ícones'],
  ['acoes', 'Ações'],
  ['selecao', 'Seleção e entrada'],
  ['dados', 'Dados'],
  ['treino', 'Treino'],
  ['navegacao', 'Navegação'],
  ['feedback', 'Feedback e IA'],
  ['padroes', 'Padrões de tela'],
] as const;

function Secao({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return (
    <section id={id} className="ds-secao" aria-labelledby={`${id}-t`}>
      <h2 id={`${id}-t`} className="headline">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Bloco({ nome, origem, children }: { nome: string; origem?: 'REPZ' | 'herdado'; children: ReactNode }) {
  return (
    <div className="ds-bloco">
      <h3 className="title">
        {nome} {origem ? <span className="ds-origem overline">{origem}</span> : null}
      </h3>
      {children}
    </div>
  );
}

function Estado({ rotulo, children, forcar }: { rotulo: string; children: ReactNode; forcar?: 'hover' | 'active' | 'focus' }) {
  return (
    <div className="ds-estado">
      <span className="overline ds-rotulo">{rotulo}</span>
      <div className={forcar ? `ds-forcar-${forcar}` : undefined}>{children}</div>
    </div>
  );
}

const ESTADOS_FORCADOS = [
  ['padrão', undefined],
  ['hover', 'hover'],
  ['active', 'active'],
  ['focus', 'focus'],
] as const;

type Token = { name: string; value: Record<string, string>; usage?: string };

export default function TelaDesignSystem() {
  const [dialogo, setDialogo] = useState(false);
  const [seg, setSeg] = useState('semana');
  const [carga, setCarga] = useState(20);
  const [editando, setEditando] = useState<'weight' | 'reps' | null>('weight');
  const [mes, setMes] = useState('2026-11');
  const [nav, setNav] = useState('treinos');
  const cores = tokens.color.tokens as Token[];
  return (
    <div className="ds">
      <header className="ds-topo">
        <Logo size={28} />
        <div>
          <h1 className="headline">Design system</h1>
          <p className="caption ds-sub">
            Tokens: DESIGN.md · biblioteca: design-system/ · tema único: escuro (tokens.json → themes: [dark])
          </p>
        </div>
      </header>
      <nav className="ds-indice" aria-label="Seções">
        {SECOES.map(([id, nome]) => (
          <a key={id} href={`#${id}`} className="label">
            {nome}
          </a>
        ))}
      </nav>

      <Secao id="cores" titulo="Cores">
        <div className="ds-grade-cores">
          {cores.map((t) => (
            <div key={t.name} className="ds-cor">
              <span className="ds-amostra" style={{ background: `var(--${t.name})` }} />
              <code className="data-sm">--{t.name}</code>
              <span className="caption ds-sub">{t.value.dark}</span>
              <span className="caption ds-uso">{t.usage}</span>
            </div>
          ))}
        </div>
        <div className="ds-gradiente">
          <span className="label">Gradiente da marca (135°: flame-light → flame-mid → flame)</span>
        </div>
      </Secao>

      <Secao id="tipo" titulo="Tipografia">
        {(
          [
            ['display-xl', '16'],
            ['display-lg', '82.6'],
            ['display-md', '1:24:08'],
            ['headline', 'Treinos da semana'],
            ['title', 'Supino reto'],
            ['subtitle', 'Remada curvada'],
            ['body', 'Mostre o próximo passo e o número que importa.'],
            ['label', 'Iniciar treino'],
            ['caption', '3 × 10 reps · 60 s de descanso'],
            ['overline', 'Melhor 18k'],
            ['data-lg', '20 KG'],
            ['data', '10 REPS'],
            ['data-sm', '01:30'],
          ] as const
        ).map(([estilo, ex]) => (
          <div key={estilo} className="ds-tipo">
            <code className="data-sm ds-sub">.{estilo}</code>
            <span className={estilo}>{ex}</span>
          </div>
        ))}
      </Secao>

      <Secao id="espaco" titulo="Espaço, raio e profundidade">
        <div className="ds-linha">
          {['0-5', '1', '2', '3', '4', '5', '6', '8', '10', '12', '16'].map((s) => (
            <div key={s} className="ds-espaco">
              <span className="ds-barra-espaco" style={{ width: `var(--space-${s})` }} />
              <code className="data-sm">space-{s}</code>
            </div>
          ))}
        </div>
        <div className="ds-linha">
          {['sm', 'md', 'lg', 'xl', 'full'].map((r) => (
            <div key={r} className="ds-raio" style={{ borderRadius: `var(--radius-${r})` }}>
              <code className="data-sm">radius-{r}</code>
            </div>
          ))}
        </div>
        <div className="ds-linha">
          {['shadow-card', 'glow-flame', 'glow-hero'].map((s) => (
            <div key={s} className="ds-sombra" style={{ boxShadow: `var(--${s})` }}>
              <code className="data-sm">{s}</code>
            </div>
          ))}
        </div>
      </Secao>

      <Secao id="marca" titulo="Logos e ícones">
        <div className="ds-linha">
          <div className="ds-logo">
            <img src={logoWhite} alt="REPZ, wordmark branco" height={28} />
            <span className="caption">wordmark-white · bg</span>
          </div>
          <div className="ds-logo ds-logo--flame">
            <img src={logoBlack} alt="REPZ, wordmark preto" height={28} />
            <span className="caption">wordmark-black · sobre laranja</span>
          </div>
          <div className="ds-logo">
            <img src={logoFlame} alt="REPZ, wordmark laranja" height={28} />
            <span className="caption">wordmark-flame · só em bg, grande</span>
          </div>
          <div className="ds-logo ds-logo--flame">
            <img src={monoWhite} alt="Monograma Z branco" height={40} />
            <span className="caption">monogram-z-white · ícone</span>
          </div>
          <div className="ds-logo">
            <img src={monoFlame} alt="Monograma Z laranja" height={40} />
            <span className="caption">monogram-z-flame · favicon</span>
          </div>
        </div>
        <Bloco nome={`Icon — ${REPZ_ICON_NAMES.length} glifos REPZ`} origem="REPZ">
          <div className="ds-icones">
            {REPZ_ICON_NAMES.map((n) => (
              <span key={n} className="ds-icone" title={n}>
                <Icon name={n} size={24} />
                <span className="caption">{n}</span>
              </span>
            ))}
          </div>
        </Bloco>
        <Bloco nome={`Extensão Lucide — ${ICON_NAMES.length - REPZ_ICON_NAMES.length} glifos (traço 1.75)`}>
          <div className="ds-icones ds-icones--densos">
            {ICON_NAMES.slice(REPZ_ICON_NAMES.length).map((n) => (
              <span key={n} className="ds-icone" title={n}>
                <Icon name={n} size={20} />
                <span className="caption">{n}</span>
              </span>
            ))}
          </div>
        </Bloco>
      </Secao>

      <Secao id="acoes" titulo="Ações">
        <Bloco nome="Button" origem="REPZ">
          {(['primary', 'outline', 'secondary', 'ghost', 'danger'] as ButtonVariant[]).map((v) => (
            <div key={v} className="ds-linha ds-linha--estados">
              <code className="data-sm ds-sub ds-var">{v}</code>
              {ESTADOS_FORCADOS.map(([r, f]) => (
                <Estado key={r} rotulo={r} forcar={f}>
                  <Button variant={v}>Iniciar treino</Button>
                </Estado>
              ))}
              <Estado rotulo="disabled">
                <Button variant={v} disabled>
                  Salvar
                </Button>
              </Estado>
              <Estado rotulo="loading">
                <Button variant={v} loading>
                  Salvando
                </Button>
              </Estado>
            </div>
          ))}
          <div className="ds-linha">
            <Estado rotulo="sm + ícone">
              <Button size="sm" variant="outline" iconEnd="arrow-right">
                Próximo
              </Button>
            </Estado>
            <Estado rotulo="sm + iconStart">
              <Button size="sm" variant="secondary" iconStart="sparkles">
                Gerar com IA
              </Button>
            </Estado>
            <Estado rotulo="block">
              <div className="ds-largo">
                <Button block iconStart="plus" variant="secondary">
                  Adicionar exercício
                </Button>
              </div>
            </Estado>
          </div>
        </Bloco>
        <Bloco nome="IconButton" origem="REPZ">
          <div className="ds-linha ds-linha--estados">
            {ESTADOS_FORCADOS.map(([r, f]) => (
              <Estado key={r} rotulo={r} forcar={f}>
                <IconButton icon="sliders" label="Ajustar" />
              </Estado>
            ))}
            <Estado rotulo="disabled">
              <IconButton icon="sliders" label="Ajustar" disabled />
            </Estado>
            <Estado rotulo="sm">
              <IconButton icon="arrow-up-right" size="sm" label="Abrir" />
            </Estado>
            <Estado rotulo="flame">
              <IconButton icon="arrow-up" tone="flame" label="Enviar" />
            </Estado>
            <Estado rotulo="ghost">
              <IconButton icon="chevron-right" tone="ghost" label="Abrir" />
            </Estado>
            <Estado rotulo="dot">
              <IconButton icon="calendar" label="Agenda" dot />
            </Estado>
          </div>
        </Bloco>
      </Secao>

      <Secao id="selecao" titulo="Seleção e entrada">
        <Bloco nome="Chip" origem="REPZ">
          <div className="ds-linha ds-linha--estados">
            {ESTADOS_FORCADOS.map(([r, f]) => (
              <Estado key={r} rotulo={r} forcar={f}>
                <Chip>Seg</Chip>
              </Estado>
            ))}
            <Estado rotulo="selecionado">
              <Chip defaultSelected>Ter</Chip>
            </Estado>
            <Estado rotulo="disabled">
              <Chip disabled>Qua</Chip>
            </Estado>
            <Estado rotulo="lg + ícone">
              <Chip size="lg" icon="dumbbell">
                Peito
              </Chip>
            </Estado>
            <Estado rotulo="ação (toggle=false)">
              <Chip toggle={false} icon="plus">
                Tag
              </Chip>
            </Estado>
          </div>
        </Bloco>
        <Bloco nome="SegmentedControl" origem="REPZ">
          <div className="ds-largo">
            <SegmentedControl
              label="Período"
              value={seg}
              onChange={setSeg}
              options={[
                { value: 'semana', label: 'Semana' },
                { value: 'mes', label: 'Mês' },
                { value: '6m', label: '6M' },
                { value: 'ano', label: 'Ano', disabled: true },
              ]}
            />
          </div>
        </Bloco>
        <Bloco nome="TextField" origem="REPZ">
          <div className="ds-grade-2">
            <TextField label="Nome do treino" placeholder="Ex.: Push A" hint="Aparece no card Hoje" />
            <TextField label="Busca" icon="search" defaultValue="Supino" clearable />
            <div className="ds-forcar-focus">
              <TextField label="Em foco" defaultValue="82,6" inputMode="decimal" />
            </div>
            <TextField label="Carga" defaultValue="abc" error="Use só números" inputMode="decimal" />
            <TextField label="Desabilitado" defaultValue="Bloqueado" disabled />
          </div>
        </Bloco>
        <Bloco nome="Checkbox · Radio · Switch" origem="herdado">
          <div className="ds-linha">
            <Checkbox label="Padrão" />
            <Checkbox label="Marcado" defaultChecked />
            <Checkbox label="Indeterminado" indeterminate />
            <Checkbox label="Inválido" invalid />
            <Checkbox label="Desabilitado" disabled />
          </div>
          <div className="ds-linha">
            <Radio name="ds-r" value="a" label="Opção A" defaultChecked />
            <Radio name="ds-r" value="b" label="Opção B" />
            <Radio name="ds-r2" value="c" label="Desabilitado" disabled />
            <Switch label="Manter tela acesa" defaultChecked />
            <Switch label="Desligado" />
            <Switch label="Desabilitado" disabled size="sm" />
          </div>
        </Bloco>
        <Bloco nome="Select · MonthPicker" origem="herdado">
          <div className="ds-linha">
            <Select
              label="Tipo de dia"
              defaultValue="treino"
              options={[
                { value: 'treino', label: 'Dia de treino', icon: 'dumbbell' },
                { value: 'descanso', label: 'Descanso', icon: 'timer' },
              ]}
            />
            <Select label="Vazio" options={[]} placeholder="Sem opções" emptyLabel="Nada aqui" />
            <Select label="Inválido" invalid options={[{ value: 'a', label: 'A' }]} placeholder="Escolha" />
            <Select label="Desabilitado" disabled options={[{ value: 'a', label: 'A' }]} defaultValue="a" />
            <MonthPicker value={mes} onChange={setMes} />
          </div>
        </Bloco>
        <Bloco nome="Composer" origem="REPZ">
          <div className="ds-grade-2">
            <Composer chips={['Hipertrofia', '4x por semana']} />
            <Composer defaultValue="Treino de 40 min" busy />
            <Composer disabled placeholder="Sem conexão" />
          </div>
        </Bloco>
      </Secao>

      <Secao id="dados" titulo="Dados">
        <Bloco nome="StatTile + Delta" origem="REPZ">
          <div className="ds-grade-3">
            <StatTile label="Peso" value="82.6" inlineUnit="kg" delta="0,4" deltaDirection="down" onOpen={() => undefined} />
            <StatTile label="Volume" value="18k" unit="kg" delta="+6" deltaDirection="up" />
            <StatTile label="Tempo" value="—" unit="min" loading />
          </div>
          <div className="ds-linha">
            <Delta value={1.78} suffix="%" precision={2} />
            <Delta value={-3} suffix=" kg" />
            <Delta direction="up">+6</Delta>
          </div>
        </Bloco>
        <Bloco nome="TickMeter" origem="REPZ">
          <div className="ds-grade-2">
            <TickMeter value={0.62} startLabel="Volume" endLabel="Melhor 18k" />
            <TickMeter value={0} startLabel="0%" endLabel="Vazio" label="Sem treinos" />
          </div>
        </Bloco>
        <Bloco nome="BalanceBar" origem="REPZ">
          <div className="ds-grade-2">
            <BalanceBar
              items={[
                { label: 'Peito', value: 42 },
                { label: 'Ombros', value: 31 },
                { label: 'Tríceps', value: 18 },
              ]}
            />
            <BalanceBar items={[]} />
          </div>
        </Bloco>
        <Bloco nome="Card" origem="herdado">
          <div className="ds-grade-3">
            <Card title="Padrão" subtitle="surface-100">
              <p className="body">Conteúdo do card.</p>
            </Card>
            <Card tone="brand" title="Hoje (brand)" subtitle="gradiente da marca">
              <Button variant="outline" size="sm">
                Iniciar
              </Button>
            </Card>
            <Card tone="subtle" outline interactive title="Interativo + outline" />
          </div>
        </Bloco>
        <Bloco nome="Badge" origem="herdado">
          <div className="ds-linha">
            {(['neutral', 'brand', 'tint', 'success', 'warning', 'danger', 'info', 'outline', 'inverse'] as const).map((t) => (
              <Badge key={t} tone={t} icon={t === 'success' ? 'check' : undefined} dot={t === 'danger'}>
                {t}
              </Badge>
            ))}
          </div>
        </Bloco>
        <Bloco nome="ProgressBar · Gauge · DonutChart · Legend" origem="herdado">
          <div className="ds-grade-3">
            <ProgressBar value={64} label="Proteína" valueLabel="128 / 200 g" />
            <Gauge value={0.72} label="Prontidão" valueLabel="72" />
            <Gauge value={null} loading label="Carregando" />
            <DonutChart
              value="1.840"
              label="kcal"
              segments={[
                { label: 'Proteína', value: 30, color: 'var(--data-1)' },
                { label: 'Carbo', value: 45, color: 'var(--data-2)' },
                { label: 'Gordura', value: 25, color: 'var(--data-3)' },
              ]}
            />
            <Legend
              items={[
                { label: 'Proteína', color: 'var(--data-1)', value: '30%' },
                { label: 'Carbo', color: 'var(--data-2)', value: '45%' },
                { label: 'Gordura', color: 'var(--data-3)', value: '25%' },
              ]}
            />
          </div>
        </Bloco>
        <Bloco nome="AreaChart · BarChart" origem="herdado">
          <div className="ds-grade-2">
            <AreaChart
              labels={['S1', 'S2', 'S3', 'S4', 'S5', 'S6']}
              series={[{ name: 'Peso', data: [84, 83.6, 83.1, 82.9, 82.8, 82.6], color: 'var(--data-1)', area: true }]}
              min={80}
              max={86}
              ticks={3}
              height={180}
            />
            <BarChart
              seriesLabels={{ income: 'Planejado', expense: 'Feito' }}
              data={[
                { label: 'Seg', income: 12, expense: 10 },
                { label: 'Qua', income: 14, expense: 14 },
                { label: 'Sex', income: 12, expense: 8 },
              ]}
              max={16}
              ticks={4}
              height={180}
            />
          </div>
        </Bloco>
        <Bloco nome="DataTable" origem="herdado">
          <DataTable
            columns={[
              { key: 'ex', header: 'Exercício', mobile: 'primary' },
              { key: 'kg', header: 'Carga', align: 'right', sortable: true },
            ]}
            rows={[
              { id: '1', ex: 'Supino reto', kg: '80 kg' },
              { id: '2', ex: 'Remada curvada', kg: '70 kg' },
            ]}
            rowKey="id"
          />
          <div className="ds-grade-3">
            <DataTable columns={[{ key: 'a', header: 'Vazio' }]} rows={[]} empty="Nenhum treino ainda" />
            <DataTable columns={[{ key: 'a', header: 'Carregando' }]} rows={[]} loading />
            <DataTable columns={[{ key: 'a', header: 'Erro' }]} rows={[]} error="Falha ao sincronizar" />
          </div>
        </Bloco>
      </Secao>

      <Secao id="treino" titulo="Treino">
        <Bloco nome="RoutineCard" origem="REPZ">
          <div className="ds-grade-3">
            <RoutineCard today title="Push A" meta="6 exercícios · ~55 min" progress={0.4} />
            <RoutineCard title="Pull A" meta="5 exercícios" onEdit={() => undefined} />
            <RoutineCard title="Legs" meta="Feito na terça" done />
          </div>
        </Bloco>
        <Bloco nome="ExerciseRow" origem="REPZ">
          <div className="ds-coluna">
            <ExerciseRow name="Supino reto" meta="3 × 10 reps" onAdjust={() => undefined} onOpen={() => undefined} />
            <ExerciseRow name="Crucifixo" meta="3 × 12 reps" active onOpen={() => undefined} />
            <ExerciseRow name="Desenvolvimento" meta="Concluído" done onOpen={() => undefined} />
          </div>
        </Bloco>
        <Bloco nome="SetRow" origem="REPZ">
          <div className="ds-coluna">
            <SetRow index={1} weight={18} reps={10} defaultDone />
            <SetRow index={2} weight={20} reps={10} active editing={editando} onEdit={setEditando} />
            <SetRow index={3} weight={20} reps={8} />
            <SetRow index={4} weight={20} reps={8} disabled />
          </div>
        </Bloco>
        <Bloco nome="NumberStepper" origem="REPZ">
          <div className="ds-grade-2">
            <NumberStepper value={carga} onChange={setCarga} step={2.5} min={0} unit="KG" label="Carga" />
            <NumberStepper defaultValue={10} unit="REPS" label="Repetições" disabled />
          </div>
        </Bloco>
        <Bloco nome="StreakBadge" origem="REPZ">
          <div className="ds-linha ds-streaks">
            <StreakBadge days={16} />
            <StreakBadge days={4} size="sm" />
          </div>
        </Bloco>
      </Secao>

      <Secao id="navegacao" titulo="Navegação">
        <Bloco nome="TabBar" origem="REPZ">
          <TabBar value={nav} onChange={setNav} />
        </Bloco>
        <Bloco nome="SideNav" origem="REPZ">
          <div className="ds-sidenav">
            <SideNav
              defaultValue="progresso"
              items={[
                { id: 'treinos', label: 'Treinos', icon: 'grid' },
                { id: 'progresso', label: 'Progresso', icon: 'progress', badge: '3' },
                { id: 'agenda', label: 'Agenda', icon: 'calendar' },
                { id: 'dieta', label: 'Dieta', icon: 'food' },
              ]}
              footer={
                <Button block iconStart="plus">
                  Novo treino
                </Button>
              }
            />
          </div>
        </Bloco>
        <Bloco nome="StepProgress" origem="REPZ">
          <div className="ds-linha">
            <StepProgress total={4} current={0} />
            <StepProgress total={4} current={2} />
          </div>
        </Bloco>
        <Bloco nome="Tabs · Breadcrumb" origem="herdado">
          <Tabs
            aria-label="Visões"
            defaultValue="a"
            items={[
              { value: 'a', label: 'Exercícios' },
              { value: 'b', label: 'Histórico' },
              { value: 'c', label: 'Notas', disabled: true },
            ]}
          />
          <Tabs variant="pill" defaultValue="b" items={[{ value: 'a', label: 'Kg' }, { value: 'b', label: 'Reps' }]} />
          <Breadcrumb items={[{ label: 'Plano', onClick: () => undefined }, { label: 'Push A' }]} />
        </Bloco>
        <Bloco nome="AppShell · TopBar" origem="herdado">
          <div className="ds-shell">
            <AppShell
              sidebar={<SideNav />}
              topbar={<TopBar title={<Logo size={18} />} search={false} user={{ name: 'Thiago' }} desktopActions={<span />} />}
              bottomNav={<TabBar />}
            >
              <p className="body">Conteúdo da tela</p>
            </AppShell>
          </div>
        </Bloco>
      </Secao>

      <Secao id="feedback" titulo="Feedback e IA">
        <Bloco nome="Toast" origem="herdado">
          <div className="ds-grade-2">
            <Toast tone="success" title="Treino salvo" description="18 séries registradas" action={<Button size="sm" variant="ghost">Desfazer</Button>} />
            <Toast tone="warning" title="Descanso acabando" />
            <Toast tone="danger" title="Falha ao sincronizar" onClose={() => undefined} />
            <Toast tone="info" title="Dica do coach" description="Aumente 2,5 kg no supino" />
          </div>
        </Bloco>
        <Bloco nome="Tooltip · Dialog · Avatar · Kbd" origem="herdado">
          <div className="ds-linha">
            <Tooltip content="RIR = repetições na reserva" open>
              <Badge tone="outline">RIR</Badge>
            </Tooltip>
            <Button variant="secondary" onClick={() => setDialogo(true)}>
              Abrir diálogo
            </Button>
            <Avatar name="Thiago Costa" ring status="online" size={44} />
            <Avatar name="Raul" size={44} />
            <Kbd>N</Kbd>
          </div>
          <Dialog
            open={dialogo}
            onClose={() => setDialogo(false)}
            title="Excluir rotina?"
            description="Os treinos já feitos continuam no histórico."
            footer={
              <>
                <Button variant="secondary" onClick={() => setDialogo(false)}>
                  Cancelar
                </Button>
                <Button variant="danger" onClick={() => setDialogo(false)}>
                  Excluir
                </Button>
              </>
            }
          />
        </Bloco>
        <Bloco nome="ChatMessage · PromptCard" origem="herdado">
          <div className="ds-coluna">
            <ChatMessage role="user" time="09:12">
              Monta um treino de peito de 40 min?
            </ChatMessage>
            <ChatMessage time="09:12" actions>
              Push A com 5 exercícios, 3 × 10, descanso de 90 s.
            </ChatMessage>
            <ChatMessage pending />
            <ChatMessage error="Não foi possível gerar. Tente de novo.">Gerando…</ChatMessage>
          </div>
          <div className="ds-grade-2">
            <PromptCard icon="sparkles" title="Gerar treino com IA" description="A partir dos seus dias livres" cta="Começar" />
            <PromptCard title="Revisão da semana" description="Disponível no domingo" disabled />
          </div>
        </Bloco>
      </Secao>

      <Secao id="padroes" titulo="Padrões de tela">
        <p className="body ds-sub">
          Templates de composição (guidelines/plataformas.md): tela-tipo mobile e o fluxo de treino.
        </p>
        <div className="ds-padroes">
          <div className="ds-celular" aria-label="Treinos (mobile)">
            <h3 className="headline">Treinos</h3>
            <RoutineCard today title="Push A" meta="6 exercícios" progress={0.62} />
            <div className="ds-grade-2">
              <RoutineCard title="Pull A" meta="5 exercícios" />
              <RoutineCard title="Legs" meta="6 exercícios" />
            </div>
            <div className="ds-celular-rodape">
              <TabBar />
            </div>
          </div>
          <div className="ds-celular" aria-label="Treino em andamento (mobile)">
            <span className="overline ds-sub">Exercício 2 de 6</span>
            <h3 className="headline">Supino reto</h3>
            <div className="ds-coluna">
              <SetRow index={1} weight={20} reps={10} defaultDone />
              <SetRow index={2} weight={20} reps={10} active editing="weight" />
            </div>
            <NumberStepper defaultValue={20} step={2.5} unit="KG" label="Carga" />
            <div className="ds-celular-rodape ds-linha">
              <Button variant="ghost">Pular descanso</Button>
              <Button variant="outline" iconEnd="arrow-right">
                Próximo
              </Button>
            </div>
          </div>
          <div className="ds-celular ds-celular--centro" aria-label="Treino concluído (mobile)">
            <StreakBadge days={16} />
            <p className="title">Bom trabalho, Thiago</p>
            <p className="caption ds-sub">Treino concluído</p>
            <div className="ds-grade-2">
              <StatTile label="Tempo" value="54" unit="min" />
              <StatTile label="Volume" value="12k" unit="kg" />
            </div>
            <Button block>Concluir</Button>
          </div>
        </div>
      </Secao>
    </div>
  );
}
