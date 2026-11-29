import type * as React from 'react';

export type IconName = 'chevron-left' | 'chevron-right' | 'arrow-up-right' | 'arrow-right' | 'arrow-up' | 'arrow-down' | 'chevrons-up' | 'plus' | 'minus' | 'check' | 'x' | 'sliders' | 'grid' | 'calendar' | 'progress' | 'sparkles' | 'info' | 'alert' | 'star' | 'share' | 'dumbbell' | 'user' | 'chart' | 'food' | 'search' | 'timer' | 'heart';

/** Line icon, 24px grid, 1.75 stroke, currentColor. */
export interface IconProps { name: IconName; size?: number; strokeWidth?: number; label?: string; className?: string }
export declare function Icon(props: IconProps): React.ReactElement;

/** Pill action button. One primary per screen. */
export interface ButtonProps { variant?: 'primary' | 'outline' | 'secondary' | 'ghost' | 'danger'; size?: 'md' | 'sm'; block?: boolean; iconStart?: IconName; iconEnd?: IconName; disabled?: boolean; loading?: boolean; type?: 'button' | 'submit'; onClick?: () => void; children?: React.ReactNode; className?: string }
export declare function Button(props: ButtonProps): React.ReactElement;

/** Circular icon-only button; label is required (aria-label). */
export interface IconButtonProps { icon: IconName; label: string; size?: 'md' | 'sm'; tone?: 'flame' | 'ghost'; disabled?: boolean; onClick?: () => void; className?: string }
export declare function IconButton(props: IconButtonProps): React.ReactElement;

/** Toggleable pill for filters and multi-select. */
export interface ChipProps { selected?: boolean; defaultSelected?: boolean; onChange?: (selected: boolean) => void; onClick?: () => void; toggle?: boolean; size?: 'md' | 'lg'; icon?: IconName; children?: React.ReactNode; className?: string }
export declare function Chip(props: ChipProps): React.ReactElement;

/** Single choice between 2–4 short options. */
export interface SegmentedControlProps { options: { value: string; label: string }[]; value?: string; defaultValue?: string; onChange?: (value: string) => void; label?: string; className?: string }
export declare function SegmentedControl(props: SegmentedControlProps): React.ReactElement;

/** Single-line text field with label, hint and error. */
export interface TextFieldProps { label?: string; hint?: string; placeholder?: string; value?: string; defaultValue?: string; onChange?: (value: string) => void; clearable?: boolean; error?: string; inputMode?: 'text' | 'decimal' | 'numeric'; type?: string; icon?: IconName; id?: string; className?: string }
export declare function TextField(props: TextFieldProps): React.ReactElement;

/** Prompt box for the AI agent, with context chips and a send button. */
export interface ComposerProps { placeholder?: string; value?: string; defaultValue?: string; onChange?: (value: string) => void; onSubmit?: (value: string) => void; chips?: string[]; rows?: number; label?: string; className?: string }
export declare function Composer(props: ComposerProps): React.ReactElement;

/** Metric card: label, big number, unit, optional delta and open action. */
export interface StatTileProps { label: string; value: React.ReactNode; unit?: string; inlineUnit?: string; delta?: React.ReactNode; deltaDirection?: 'up' | 'down'; onOpen?: () => void; className?: string }
export declare function StatTile(props: StatTileProps): React.ReactElement;

/** Vertical-tick meter — REPZ's signature progress display. */
export interface TickMeterProps { value: number; total?: number; startLabel?: string; endLabel?: string; label?: string; height?: number; className?: string }
export declare function TickMeter(props: TickMeterProps): React.ReactElement;

/** Stacked muscle-group balance bar (max 3 series). */
export interface BalanceBarProps { items: { label: string; value: number }[]; className?: string }
export declare function BalanceBar(props: BalanceBarProps): React.ReactElement;

/** Routine / training-day card; `today` is the orange highlight. */
export interface RoutineCardProps { title: string; meta?: string; today?: boolean; progress?: number; onOpen?: () => void; onEdit?: () => void; className?: string }
export declare function RoutineCard(props: RoutineCardProps): React.ReactElement;

/** Exercise list row with thumbnail, sets × reps and actions. */
export interface ExerciseRowProps { name: string; meta?: string; image?: string; done?: boolean; onAdjust?: () => void; onOpen?: () => void; className?: string }
export declare function ExerciseRow(props: ExerciseRowProps): React.ReactElement;

/** One set during a live workout: number, weight, reps, check. */
export interface SetRowProps { index: number; weight: number | string; reps: number | string; done?: boolean; defaultDone?: boolean; onDoneChange?: (done: boolean) => void; active?: boolean; editing?: 'weight' | 'reps' | null; onEdit?: (field: 'weight' | 'reps') => void; className?: string }
export declare function SetRow(props: SetRowProps): React.ReactElement;

/** Big-number stepper (wheel look) for weight and reps. */
export interface NumberStepperProps { value?: number; defaultValue?: number; onChange?: (value: number) => void; step?: number; min?: number; max?: number; unit?: string; label?: string; className?: string }
export declare function NumberStepper(props: NumberStepperProps): React.ReactElement;

/** Glowing streak capsule ("16 dias"). */
export interface StreakBadgeProps { days: number; label?: string; size?: 'md' | 'sm'; markSrc?: string; className?: string }
export declare function StreakBadge(props: StreakBadgeProps): React.ReactElement;

/** Floating bottom navigation for mobile. */
export interface TabBarProps { items?: { id: string; label: string; icon: IconName }[]; value?: string; defaultValue?: string; onChange?: (id: string) => void; className?: string }
export declare function TabBar(props: TabBarProps): React.ReactElement;

/** Web side navigation (≥1024px). */
export interface SideNavProps { items?: { id: string; label: string; icon: IconName; badge?: string }[]; value?: string; defaultValue?: string; onChange?: (id: string) => void; logoSrc?: string; footer?: React.ReactNode; className?: string }
export declare function SideNav(props: SideNavProps): React.ReactElement;

/** Dash step indicator for wizards. */
export interface StepProgressProps { total: number; current: number; className?: string }
export declare function StepProgress(props: StepProgressProps): React.ReactElement;

declare global { interface Window { Repz: { Icon: typeof Icon; Button: typeof Button; IconButton: typeof IconButton; Chip: typeof Chip; SegmentedControl: typeof SegmentedControl; TextField: typeof TextField; Composer: typeof Composer; StatTile: typeof StatTile; TickMeter: typeof TickMeter; BalanceBar: typeof BalanceBar; RoutineCard: typeof RoutineCard; ExerciseRow: typeof ExerciseRow; SetRow: typeof SetRow; NumberStepper: typeof NumberStepper; StreakBadge: typeof StreakBadge; TabBar: typeof TabBar; SideNav: typeof SideNav; StepProgress: typeof StepProgress } } }
