// API pública do design system REPZ. Importe sempre daqui (`@ds`), nunca de components/** —
// a regra de lint de aderência (design-system/lint) acusa imports internos.
// Componentes marcados "REPZ" vêm do export do Claude Design; os demais foram herdados do sistema anterior
// (Prisma) e restilizados com os tokens do REPZ (ver README.md → Origem).

// core
export { Icon, ICON_NAMES, REPZ_ICON_NAMES, type IconProps, type IconName } from './components/core/Icon'; // REPZ
export { Button, type ButtonProps, type ButtonVariant } from './components/core/Button'; // REPZ
export { IconButton, type IconButtonProps } from './components/core/IconButton'; // REPZ
export { Chip, type ChipProps } from './components/core/Chip'; // REPZ
export { Logo, type LogoProps } from './components/core/Logo'; // arquivos do REPZ
export { Avatar, type AvatarProps } from './components/core/Avatar';
export { Badge, type BadgeProps, type BadgeTone } from './components/core/Badge';
export { Kbd, type KbdProps } from './components/core/Kbd';
export { ICON_PATHS } from './components/core/iconPaths';
export { REPZ_ICON_PATHS } from './components/core/repzIcons';
export { cx } from './components/core/cx';

// forms
export { TextField, type TextFieldProps } from './components/forms/TextField'; // REPZ
export { SegmentedControl, type SegmentedControlProps, type SegmentedOption } from './components/forms/SegmentedControl'; // REPZ
export { Checkbox, type CheckboxProps } from './components/forms/Checkbox';
export { MonthPicker, type MonthPickerProps, type MonthPickerMode } from './components/forms/MonthPicker';
export { Radio, type RadioProps } from './components/forms/Radio';
export { Select, type SelectProps, type SelectOption } from './components/forms/Select';
export { Switch, type SwitchProps } from './components/forms/Switch';

// data
export { StatTile, type StatTileProps } from './components/data/StatTile'; // REPZ
export { TickMeter, type TickMeterProps } from './components/data/TickMeter'; // REPZ
export { BalanceBar, type BalanceBarProps, type BalanceItem } from './components/data/BalanceBar'; // REPZ
export { Delta, type DeltaProps } from './components/data/Delta'; // REPZ (visual) + API herdada
export { Card, type CardProps } from './components/data/Card';
export { AreaChart, type AreaChartProps, type AreaSeries } from './components/data/AreaChart';
export { BarChart, type BarChartProps, type BarDatum } from './components/data/BarChart';
export { DataTable, type DataTableProps, type DataColumn, type SortState } from './components/data/DataTable';
export { DonutChart, type DonutChartProps, type DonutSegment } from './components/data/DonutChart';
export { Gauge, gaugeBandIndex, GAUGE_BANDS_INVESTIDOMETRO, type GaugeProps, type GaugeBand } from './components/data/Gauge';
export { Legend, type LegendProps, type LegendItem } from './components/data/Legend';
export { ProgressBar, type ProgressBarProps } from './components/data/ProgressBar';

// training (REPZ)
export { RoutineCard, type RoutineCardProps } from './components/training/RoutineCard';
export { ExerciseRow, type ExerciseRowProps } from './components/training/ExerciseRow';
export { SetRow, type SetRowProps } from './components/training/SetRow';
export { NumberStepper, type NumberStepperProps } from './components/training/NumberStepper';
export { StreakBadge, type StreakBadgeProps } from './components/training/StreakBadge';

// navigation
export { TabBar, type TabBarProps, type TabBarItem } from './components/navigation/TabBar'; // REPZ
export { SideNav, type SideNavProps, type SideNavItem } from './components/navigation/SideNav'; // REPZ
export { StepProgress, type StepProgressProps } from './components/navigation/StepProgress'; // REPZ
export { AppShell, type AppShellProps } from './components/navigation/AppShell';
export { TopBar, type TopBarProps } from './components/navigation/TopBar';
export { Breadcrumb, type BreadcrumbProps, type BreadcrumbItem } from './components/navigation/Breadcrumb';
export { Tabs, type TabsProps, type TabItem } from './components/navigation/Tabs';

// feedback
export { Dialog, type DialogProps } from './components/feedback/Dialog';
export { Toast, type ToastProps, type ToastTone } from './components/feedback/Toast';
export { Tooltip, type TooltipProps } from './components/feedback/Tooltip';

// ai
export { Composer, type ComposerProps } from './components/ai/Composer'; // REPZ
export { ChatMessage, type ChatMessageProps } from './components/ai/ChatMessage';
export { PromptCard, type PromptCardProps } from './components/ai/PromptCard';
