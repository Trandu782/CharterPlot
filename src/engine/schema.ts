export type CFALevel = 'level-1' | 'level-2' | 'level-3';
export type AccessTier = 'free' | 'pro';
export type ChartViewMode = 'primary-2d' | 'heatmap-2d' | 'surface-3d';

export interface CurriculumRef {
  level: CFALevel;
  curriculumYear: 2027;
  volumeNumber: number;
  topicSlug: string;
  topicTitle: string;
  learningModules: Array<{
    number: number;
    title: string;
  }>;
  losKeywords: string[];
  accessTier: AccessTier;
}

export type NumberFormatKind =
  | 'percent'
  | 'bps'
  | 'currency'
  | 'decimal'
  | 'years'
  | 'ratio';

export interface ParameterSpec<TParams extends Record<string, number>> {
  id: keyof TParams & string;
  label: string;
  symbolLatex: string;
  varKey: string;
  colorRole?: 'accent' | 'series-a' | 'series-b' | 'neutral';
  unit?: string;
  /** Multiplier for display when underlying value is a decimal (e.g. 100 for percent). */
  displayScale?: number;
  format: NumberFormatKind;
  precision: number;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  /** Optional discrete choices; renders a segmented radio group instead of a slider. */
  options?: Array<{ value: number; label: string }>;
  dynamicBounds?: (current: TParams) => { min?: number; max?: number; reason?: string };
  group: string;
}

export interface FormulaSpec<TParams extends Record<string, number>, TComputed> {
  id: string;
  title: string;
  symbolicLatex: string;
  substitutedLatex: (params: TParams, computed: TComputed) => string;
  linkedVars: Array<{
    varKey: string;
    label: string;
    meaning: string;
    colorRole?: 'accent' | 'series-a' | 'series-b' | 'neutral';
  }>;
}

export interface KpiSpec<TComputed> {
  id: string;
  label: string;
  format: NumberFormatKind;
  precision: number;
  getValue: (computed: TComputed) => number;
  getDeltaLabel?: (
    computed: TComputed,
  ) => { text: string; tone: 'positive' | 'negative' | 'neutral' } | null;
}

export interface PresetSpec<TParams extends Record<string, number>> {
  id: string;
  label: string;
  tag: string;
  params: Partial<TParams>;
  intuitionNote: string;
}

export interface StoryStepSpec<TParams extends Record<string, number>> {
  id: string;
  stepIndex: number;
  title: string;
  body: string;
  params?: Partial<TParams>;
  activeOverlays?: string[];
  highlightVarKey?: string;
}

export interface DynamicAnnotation {
  id: string;
  x: number;
  y: number;
  label: string;
  detail?: string;
  tone: 'accent' | 'positive' | 'negative' | 'neutral';
}

export interface VisualizerDefinition<
  TParams extends Record<string, number> = Record<string, number>,
  TComputed = unknown,
> {
  id: string;
  slug: string;
  schemaVersion: number;
  title: string;
  subtitle: string;
  curriculum: CurriculumRef;
  supportedViews: ChartViewMode[];
  parameters: Array<ParameterSpec<TParams>>;
  formulas: Array<FormulaSpec<TParams, TComputed>>;
  kpis: Array<KpiSpec<TComputed>>;
  presets: Array<PresetSpec<TParams>>;
  storySteps: Array<StoryStepSpec<TParams>>;
  compute: (params: TParams) => TComputed;
  getAnnotations?: (params: TParams, computed: TComputed) => DynamicAnnotation[];
}

export function getDefaultParams<TParams extends Record<string, number>>(
  def: VisualizerDefinition<TParams, unknown>,
): TParams {
  const result: Record<string, number> = {};
  for (const param of def.parameters) {
    result[param.id] = param.defaultValue;
  }
  return result as TParams;
}

export function formatNumber(
  value: number,
  format: NumberFormatKind,
  precision = 2,
): string {
  if (!Number.isFinite(value)) return '—';

  switch (format) {
    case 'percent':
      return `${(value * 100).toFixed(precision)}%`;
    case 'bps': {
      const sign = value > 0 ? '+' : '';
      return `${sign}${value.toFixed(precision)} bps`;
    }
    case 'currency': {
      const sign = value < 0 ? '-' : '';
      return `${sign}$${Math.abs(value).toFixed(precision)}`;
    }
    case 'years':
      return `${value.toFixed(precision)} yrs`;
    case 'ratio':
      return `${value.toFixed(precision)}x`;
    case 'decimal':
    default:
      return value.toFixed(precision);
  }
}

export function buildModuleKey(ref: CurriculumRef): string {
  const levelCode =
    ref.level === 'level-1' ? 'L1' : ref.level === 'level-2' ? 'L2' : 'L3';
  const lm = ref.learningModules[0]?.number ?? 0;
  return `${ref.curriculumYear}:${levelCode}:V${ref.volumeNumber}:LM${lm}`;
}
