/* @ds-bundle: {"format":4,"namespace":"Repz","components":[{"name":"Icon"},{"name":"Button"},{"name":"IconButton"},{"name":"Chip"},{"name":"SegmentedControl"},{"name":"TextField"},{"name":"Composer"},{"name":"StatTile"},{"name":"TickMeter"},{"name":"BalanceBar"},{"name":"RoutineCard"},{"name":"ExerciseRow"},{"name":"SetRow"},{"name":"NumberStepper"},{"name":"StreakBadge"},{"name":"TabBar"},{"name":"SideNav"},{"name":"StepProgress"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;
  var useState = React.useState;

  function cx() {
    var out = [];
    for (var i = 0; i < arguments.length; i++) { if (arguments[i]) out.push(arguments[i]); }
    return out.join(' ');
  }
  function useMaybeControlled(value, defaultValue, onChange) {
    var st = useState(defaultValue);
    var controlled = value !== undefined;
    var current = controlled ? value : st[0];
    function set(next) { if (!controlled) st[1](next); if (onChange) onChange(next); }
    return [current, set];
  }

  /* Line icons, 24px grid, 1.75 stroke, round caps. */
  var PATHS = {
    'chevron-left': 'M15 18l-6-6 6-6',
    'chevron-right': 'M9 18l6-6-6-6',
    'arrow-up-right': 'M7 17L17 7M8 7h9v9',
    'arrow-right': 'M5 12h14M13 6l6 6-6 6',
    'arrow-up': 'M12 19V5M6 11l6-6 6 6',
    'arrow-down': 'M12 5v14M6 13l6 6 6-6',
    'chevrons-up': 'M7 13l5-5 5 5M7 18l5-5 5 5',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    x: 'M6 6l12 12M18 6L6 18',
    sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
    grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    progress: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5',
    sparkles: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
    info: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 11v5M12 8h.01',
    alert: 'M12 4l9 16H3zM12 10v4M12 17h.01',
    star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    share: 'M4 12v7h16v-7M12 3v12M7 8l5-5 5 5',
    dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    chart: 'M5 20V10M12 20V4M19 20v-7',
    food: 'M7 3v8a2 2 0 0 0 2 2v8M11 3v8M17 3c-2 0-3 2-3 5s1 4 3 4v9',
    search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
    timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M9 2h6',
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'
  };

  function Icon(p) {
    var size = p.size || 20;
    return h('svg', {
      className: cx('rz-icon', p.className), width: size, height: size, viewBox: '0 0 24 24',
      fill: 'none', stroke: 'currentColor', strokeWidth: p.strokeWidth || 1.75,
      strokeLinecap: 'round', strokeLinejoin: 'round',
      'aria-hidden': p.label ? undefined : 'true', role: p.label ? 'img' : undefined, 'aria-label': p.label
    }, h('path', { d: PATHS[p.name] || PATHS.info }));
  }
  Icon.names = Object.keys(PATHS);

  function Button(p) {
    var variant = p.variant || 'primary';
    return h('button', {
      type: p.type || 'button', className: cx('rz-btn rz-focusable', 'rz-btn--' + variant, p.size === 'sm' && 'rz-btn--sm', p.block && 'rz-btn--block', p.className),
      disabled: p.disabled, onClick: p.onClick, 'aria-busy': p.loading ? 'true' : undefined
    },
      p.iconStart ? h(Icon, { name: p.iconStart, size: 18 }) : null,
      p.children,
      p.iconEnd ? h(Icon, { name: p.iconEnd, size: 18 }) : null
    );
  }

  function IconButton(p) {
    return h('button', {
      type: 'button', className: cx('rz-iconbtn rz-focusable', p.size === 'sm' && 'rz-iconbtn--sm', p.tone && 'rz-iconbtn--' + p.tone, p.className),
      'aria-label': p.label, title: p.label, onClick: p.onClick, disabled: p.disabled
    }, h(Icon, { name: p.icon, size: p.size === 'sm' ? 16 : 20 }));
  }

  function Chip(p) {
    var s = useMaybeControlled(p.selected, !!p.defaultSelected, p.onChange);
    return h('button', {
      type: 'button', className: cx('rz-chip rz-focusable', p.size === 'lg' && 'rz-chip--lg', p.className),
      'aria-pressed': p.toggle === false ? undefined : String(!!s[0]),
      onClick: function () { if (p.toggle !== false) s[1](!s[0]); if (p.onClick) p.onClick(); }
    }, p.icon ? h(Icon, { name: p.icon, size: 16 }) : null, p.children);
  }

  function SegmentedControl(p) {
    var opts = p.options || [];
    var s = useMaybeControlled(p.value, p.defaultValue !== undefined ? p.defaultValue : (opts[0] && opts[0].value), p.onChange);
    return h('div', { className: cx('rz-seg', p.className), role: 'tablist', 'aria-label': p.label },
      opts.map(function (o) {
        return h('button', {
          key: o.value, type: 'button', role: 'tab', className: 'rz-seg__item rz-focusable',
          'aria-selected': String(s[0] === o.value), onClick: function () { s[1](o.value); }
        }, o.label);
      }));
  }

  var fieldSeq = 0;
  function TextField(p) {
    var idRef = React.useRef(null);
    if (!idRef.current) { fieldSeq += 1; idRef.current = p.id || ('rz-field-' + fieldSeq); }
    var id = idRef.current;
    var s = useMaybeControlled(p.value, p.defaultValue || '', p.onChange);
    var describedBy = p.error ? id + '-err' : (p.hint ? id + '-hint' : undefined);
    return h('div', { className: cx('rz-field', p.className) },
      p.label ? h('label', { className: 'rz-field__label', htmlFor: id }, p.label) : null,
      p.hint ? h('div', { className: 'rz-field__hint', id: id + '-hint' }, p.hint) : null,
      h('div', { className: cx('rz-field__box', p.error && 'rz-field__box--error') },
        p.icon ? h(Icon, { name: p.icon, size: 18, className: 'rz-field__lead' }) : null,
        h('input', {
          id: id, className: 'rz-field__input', value: s[0], placeholder: p.placeholder, inputMode: p.inputMode, type: p.type || 'text',
          'aria-invalid': p.error ? 'true' : undefined, 'aria-describedby': describedBy,
          onChange: function (e) { s[1](e.target.value); }
        }),
        p.clearable && s[0] ? h(IconButton, { icon: 'x', size: 'sm', label: 'Limpar', onClick: function () { s[1](''); } }) : null
      ),
      p.error ? h('div', { className: 'rz-field__error', id: id + '-err', role: 'alert' }, h(Icon, { name: 'alert', size: 14 }), p.error) : null
    );
  }

  function Composer(p) {
    var s = useMaybeControlled(p.value, p.defaultValue || '', p.onChange);
    return h('form', {
      className: cx('rz-composer', p.className),
      onSubmit: function (e) { e.preventDefault(); if (p.onSubmit) p.onSubmit(s[0]); }
    },
      h('textarea', {
        className: 'rz-field__input', rows: p.rows || 2, value: s[0], placeholder: p.placeholder || 'Descreva o treino que você quer',
        'aria-label': p.label || 'Pedido para a IA', onChange: function (e) { s[1](e.target.value); }
      }),
      h('div', { className: 'rz-composer__row' },
        (p.chips || []).map(function (c) { return h(Chip, { key: c, defaultSelected: true }, c); }),
        h(IconButton, { icon: 'arrow-up', tone: 'flame', label: 'Enviar', className: 'rz-composer__send', onClick: function () { if (p.onSubmit) p.onSubmit(s[0]); } })
      ));
  }

  function Delta(p) {
    var down = p.direction === 'down';
    return h('span', { className: cx('rz-delta', down && 'rz-delta--down') },
      h('span', { className: 'rz-delta__dot' }, h(Icon, { name: down ? 'arrow-down' : 'chevrons-up', size: 11, strokeWidth: 2.25 })),
      p.children ? h('span', null, p.children) : null,
      h('span', { className: 'rz-sr' }, down ? 'queda' : 'alta'));
  }

  function StatTile(p) {
    return h('div', { className: cx('rz-card rz-stat', p.className) },
      h('div', { className: 'rz-stat__head' },
        h('span', { className: 'rz-stat__label' }, p.label),
        p.onOpen ? h(IconButton, { icon: 'arrow-up-right', size: 'sm', label: 'Abrir ' + p.label, onClick: p.onOpen }) : null),
      h('div', { className: 'rz-stat__foot' },
        h('span', { className: 'rz-stat__value' }, p.value),
        p.inlineUnit ? h('span', { className: 'rz-stat__unit' }, p.inlineUnit) : null,
        p.delta !== undefined ? h(Delta, { direction: p.deltaDirection }, p.delta) : null,
        p.unit ? h('span', { className: 'rz-stat__unit rz-stat__unit--end' }, p.unit) : null));
  }

  function TickMeter(p) {
    var total = p.total || 30;
    var on = Math.round(total * Math.max(0, Math.min(1, p.value || 0)));
    var ticks = [];
    for (var i = 0; i < total; i++) ticks.push(h('span', { key: i, className: cx('rz-ticks__tick', i < on && 'rz-ticks__tick--on') }));
    return h('div', { className: cx('rz-ticks', p.className), role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round((p.value || 0) * 100), 'aria-label': p.label || 'Progresso' },
      h('div', { className: 'rz-ticks__bar', style: p.height ? { height: p.height } : undefined }, ticks),
      (p.startLabel || p.endLabel) ? h('div', { className: 'rz-ticks__labels' }, h('span', null, p.startLabel), h('span', null, p.endLabel)) : null);
  }

  function BalanceBar(p) {
    var items = (p.items || []).slice(0, 3);
    var sum = items.reduce(function (a, b) { return a + b.value; }, 0) || 1;
    var keyStyle = ['linear-gradient(90deg, var(--flame-light), var(--flame))', 'var(--data-2)', 'repeating-linear-gradient(90deg, var(--data-3) 0 2px, transparent 2px 4px)'];
    return h('div', { className: cx('rz-balance', p.className) },
      h('div', { className: 'rz-balance__bar', role: 'img', 'aria-label': items.map(function (it) { return it.label + ' ' + it.value + '%'; }).join(', ') },
        items.map(function (it, i) { return h('span', { key: i, className: 'rz-balance__seg rz-balance__seg--' + (i + 1), style: { flex: it.value / sum } }); }),
        h('span', { className: 'rz-balance__seg rz-balance__seg--rest', style: { flex: 'none', width: 32 } })),
      h('div', { className: 'rz-balance__legend' }, items.map(function (it, i) {
        return h('div', { key: i, className: 'rz-balance__item' },
          h('div', { className: 'rz-balance__name' }, it.label),
          h('div', { className: 'rz-balance__val' }, h('span', { className: 'rz-balance__key', style: { background: keyStyle[i] } }), it.value + '%'));
      })));
  }

  function RoutineCard(p) {
    if (p.today) {
      return h('button', { type: 'button', className: cx('rz-card rz-routine rz-routine--today rz-focusable', p.className), onClick: p.onOpen },
        h('div', { className: 'rz-routine__actions', style: { justifyContent: 'space-between', alignItems: 'center' } },
          h('span', { className: 'rz-routine__eyebrow' }, 'Hoje', h(Icon, { name: 'sparkles', size: 14 })),
          h(Icon, { name: 'arrow-up-right', size: 18 })),
        h('div', { className: 'rz-routine__today-grid' },
          h('div', null, h('h3', { className: 'rz-routine__title' }, p.title), h('div', { className: 'rz-routine__meta' }, p.meta)),
          h(TickMeter, { value: p.progress || 0, total: 18, startLabel: Math.round((p.progress || 0) * 100) + '%', endLabel: 'Concluído', label: 'Progresso da semana' })));
    }
    return h('div', { className: cx('rz-card rz-routine', p.className) },
      h('div', { className: 'rz-routine__actions' },
        p.onEdit ? h(IconButton, { icon: 'sliders', size: 'sm', label: 'Editar ' + p.title, onClick: p.onEdit }) : null,
        h(IconButton, { icon: 'arrow-up-right', size: 'sm', label: 'Abrir ' + p.title, onClick: p.onOpen })),
      h('div', null, h('h3', { className: 'rz-routine__title' }, p.title), h('div', { className: 'rz-routine__meta' }, p.meta)));
  }

  function ExerciseRow(p) {
    return h('div', { className: cx('rz-exrow', p.className) },
      h('div', { className: cx('rz-exrow__thumb', p.done && 'rz-exrow__thumb--done') },
        p.done ? h(Icon, { name: 'check', size: 22, label: 'Concluído' }) : (p.image ? h('img', { src: p.image, alt: '' }) : h(Icon, { name: 'dumbbell', size: 22 }))),
      h('div', { className: 'rz-exrow__body' }, h('div', { className: 'rz-exrow__name' }, p.name), h('div', { className: 'rz-exrow__meta' }, p.meta)),
      h('div', { className: 'rz-exrow__actions' },
        p.onAdjust ? h(IconButton, { icon: 'sliders', size: 'sm', tone: 'ghost', label: 'Ajustar ' + p.name, onClick: p.onAdjust }) : null,
        h(IconButton, { icon: 'chevron-right', size: 'sm', tone: 'ghost', label: 'Abrir ' + p.name, onClick: p.onOpen })));
  }

  function SetRow(p) {
    var done = useMaybeControlled(p.done, !!p.defaultDone, p.onDoneChange);
    var editing = p.editing;
    return h('div', { className: cx('rz-set', done[0] && 'rz-set--done', p.active && 'rz-set--active', p.className), role: 'group', 'aria-label': 'Série ' + p.index },
      h('span', { className: 'rz-set__num', 'aria-hidden': 'true' }, p.index),
      h('button', { type: 'button', className: 'rz-set__field rz-focusable', 'aria-pressed': String(editing === 'weight'), 'aria-label': 'Carga ' + p.weight + ' quilos', onClick: function () { if (p.onEdit) p.onEdit('weight'); } },
        h('span', { className: 'rz-set__value' }, p.weight), h('span', { className: 'rz-set__unit' }, 'KG')),
      h('button', { type: 'button', className: 'rz-set__field rz-focusable', 'aria-pressed': String(editing === 'reps'), 'aria-label': p.reps + ' repetições', onClick: function () { if (p.onEdit) p.onEdit('reps'); } },
        h('span', { className: 'rz-set__value' }, p.reps), h('span', { className: 'rz-set__unit' }, 'REPS')),
      h('button', { type: 'button', className: 'rz-set__check rz-focusable', 'aria-pressed': String(!!done[0]), 'aria-label': done[0] ? 'Série concluída' : 'Concluir série', onClick: function () { done[1](!done[0]); } },
        h(Icon, { name: 'check', size: 20 })));
  }

  function NumberStepper(p) {
    var step = p.step || 1;
    var s = useMaybeControlled(p.value, p.defaultValue || 0, p.onChange);
    var v = s[0];
    function fmt(n) { return String(Math.round(n * 100) / 100); }
    function bump(d) { var n = v + d; if (p.min !== undefined && n < p.min) n = p.min; if (p.max !== undefined && n > p.max) n = p.max; s[1](n); }
    return h('div', { className: cx('rz-stepper', p.className), role: 'spinbutton', 'aria-valuenow': v, 'aria-label': p.label || 'Valor', tabIndex: 0,
      onKeyDown: function (e) { if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); bump(step); } if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); bump(-step); } } },
      h('button', { type: 'button', className: 'rz-stepper__btn rz-focusable', 'aria-label': 'Diminuir', tabIndex: -1, onClick: function () { bump(-step); } }, h(Icon, { name: 'minus', size: 22 })),
      h('div', { className: 'rz-stepper__wheel', 'aria-hidden': 'true' },
        h('div', { className: 'rz-stepper__ghost rz-stepper__ghost--top' }, fmt(v + step)),
        h('div', { className: 'rz-stepper__value' }, fmt(v)),
        h('div', { className: 'rz-stepper__ghost' }, fmt(v - step)),
        p.unit ? h('div', { className: 'rz-stepper__unit' }, p.unit) : null),
      h('button', { type: 'button', className: 'rz-stepper__btn rz-focusable', 'aria-label': 'Aumentar', tabIndex: -1, onClick: function () { bump(step); } }, h(Icon, { name: 'plus', size: 22 })));
  }

  function StreakBadge(p) {
    return h('div', { className: cx('rz-streak', p.size === 'sm' && 'rz-streak--sm', p.className), role: 'img', 'aria-label': p.days + ' ' + (p.label || 'dias') + ' seguidos' },
      p.markSrc ? h('img', { className: 'rz-streak__mark', src: p.markSrc, alt: '' }) : h('span', { style: { height: 28 } }),
      h('span', { className: 'rz-streak__num' }, p.days),
      h('span', { className: 'rz-streak__label' }, p.label || 'dias'));
  }

  var DEFAULT_TABS = [
    { id: 'treinos', label: 'Treinos', icon: 'grid' },
    { id: 'progresso', label: 'Progresso', icon: 'progress' },
    { id: 'agenda', label: 'Agenda', icon: 'calendar' }
  ];
  function TabBar(p) {
    var items = p.items || DEFAULT_TABS;
    var s = useMaybeControlled(p.value, p.defaultValue || items[0].id, p.onChange);
    return h('nav', { className: cx('rz-tabbar', p.className), 'aria-label': 'Navegação principal' },
      items.map(function (it) {
        var cur = s[0] === it.id;
        return h('button', { key: it.id, type: 'button', className: 'rz-tabbar__item rz-focusable', 'aria-current': cur ? 'page' : undefined, onClick: function () { s[1](it.id); } },
          h(Icon, { name: it.icon, size: 22 }), h('span', { className: 'rz-tabbar__text' }, it.label));
      }));
  }

  var DEFAULT_NAV = [
    { id: 'treinos', label: 'Treinos', icon: 'grid' },
    { id: 'progresso', label: 'Progresso', icon: 'progress' },
    { id: 'agenda', label: 'Agenda', icon: 'calendar' },
    { id: 'exercicios', label: 'Exercícios', icon: 'dumbbell' },
    { id: 'dieta', label: 'Dieta', icon: 'food' },
    { id: 'corpo', label: 'Corpo', icon: 'heart' }
  ];
  function SideNav(p) {
    var items = p.items || DEFAULT_NAV;
    var s = useMaybeControlled(p.value, p.defaultValue || items[0].id, p.onChange);
    return h('nav', { className: cx('rz-sidenav', p.className), 'aria-label': 'Navegação principal' },
      p.logoSrc ? h('img', { className: 'rz-sidenav__logo', src: p.logoSrc, alt: 'REPZ' }) : null,
      h('div', { className: 'rz-sidenav__list' }, items.map(function (it) {
        var cur = s[0] === it.id;
        return h('button', { key: it.id, type: 'button', className: 'rz-sidenav__item rz-focusable', 'aria-current': cur ? 'page' : undefined, onClick: function () { s[1](it.id); } },
          h(Icon, { name: it.icon, size: 20 }), it.label, it.badge ? h('span', { className: 'rz-sidenav__badge' }, it.badge) : null);
      })),
      p.footer ? h('div', { className: 'rz-sidenav__foot' }, p.footer) : null);
  }

  function StepProgress(p) {
    var dashes = [];
    for (var i = 0; i < p.total; i++) dashes.push(h('span', { key: i, className: cx('rz-steps__dash', i === p.current && 'rz-steps__dash--on', i < p.current && 'rz-steps__dash--done') }));
    return h('div', { className: cx('rz-steps', p.className), role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': p.total, 'aria-valuenow': p.current + 1, 'aria-label': 'Etapa ' + (p.current + 1) + ' de ' + p.total }, dashes);
  }

  window.Repz = {
    Icon: Icon, Button: Button, IconButton: IconButton, Chip: Chip, SegmentedControl: SegmentedControl,
    TextField: TextField, Composer: Composer, StatTile: StatTile, TickMeter: TickMeter, BalanceBar: BalanceBar,
    RoutineCard: RoutineCard, ExerciseRow: ExerciseRow, SetRow: SetRow, NumberStepper: NumberStepper,
    StreakBadge: StreakBadge, TabBar: TabBar, SideNav: SideNav, StepProgress: StepProgress
  };
})();
