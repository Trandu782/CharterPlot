import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { getDefaultParams } from '@/engine/schema';
import { canonicalizeParams } from '@/engine/url-codec';
import { VISUALIZER_REGISTRY, getVisualizersForTopic } from './registry';
import { LEVEL_1_TOPICS_2027 } from './taxonomy-2027';

describe('curriculum registry and taxonomy-2027 integrity', () => {
  it('has unique visualizer ids and slugs across VISUALIZER_REGISTRY', () => {
    const ids = VISUALIZER_REGISTRY.map((e) => e.definition.id);
    const slugs = VISUALIZER_REGISTRY.map((e) => e.definition.slug);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(VISUALIZER_REGISTRY.length).toBeGreaterThanOrEqual(43);
  });

  it('keeps Volume 1 (quantitative-methods) registry and taxonomy strictly in sync with all 13 live modules', () => {
    const quantRegistry = getVisualizersForTopic('level-1', 'quantitative-methods');
    const quantTopic = LEVEL_1_TOPICS_2027.find((t) => t.slug === 'quantitative-methods');

    expect(quantTopic).toBeDefined();
    expect(quantRegistry).toHaveLength(13);
    expect(quantTopic!.modules).toHaveLength(13);

    const registrySlugs = new Set(quantRegistry.map((e) => e.definition.slug));
    const taxonomySlugs = new Set<string>();

    for (const mod of quantTopic!.modules) {
      expect(mod.status).toBe('live');
      expect(mod.visualizerSlug).toBeDefined();
      expect(registrySlugs.has(mod.visualizerSlug!)).toBe(true);
      taxonomySlugs.add(mod.visualizerSlug!);
    }

    expect(taxonomySlugs.size).toBe(13);
    for (const slug of registrySlugs) {
      expect(taxonomySlugs.has(slug)).toBe(true);
    }
  });

  it('keeps Volume 2 (economics) registry and taxonomy strictly in sync with all 8 live modules', () => {
    const econRegistry = getVisualizersForTopic('level-1', 'economics');
    const econTopic = LEVEL_1_TOPICS_2027.find((t) => t.slug === 'economics');

    expect(econTopic).toBeDefined();
    expect(econRegistry).toHaveLength(8);
    expect(econTopic!.modules).toHaveLength(8);

    const registrySlugs = new Set(econRegistry.map((e) => e.definition.slug));
    const taxonomySlugs = new Set<string>();

    for (const mod of econTopic!.modules) {
      expect(mod.status).toBe('live');
      expect(mod.visualizerSlug).toBeDefined();
      expect(registrySlugs.has(mod.visualizerSlug!)).toBe(true);
      taxonomySlugs.add(mod.visualizerSlug!);
    }

    expect(taxonomySlugs.size).toBe(8);
    for (const slug of registrySlugs) {
      expect(taxonomySlugs.has(slug)).toBe(true);
    }
  });

  it('keeps Volume 3 (corporate-finance) registry and taxonomy strictly in sync with all 8 live modules', () => {
    const corpFinRegistry = getVisualizersForTopic('level-1', 'corporate-finance');
    const corpFinTopic = LEVEL_1_TOPICS_2027.find((t) => t.slug === 'corporate-finance');

    expect(corpFinTopic).toBeDefined();
    expect(corpFinRegistry).toHaveLength(8);
    expect(corpFinTopic!.modules).toHaveLength(8);

    const registrySlugs = new Set(corpFinRegistry.map((e) => e.definition.slug));
    const taxonomySlugs = new Set<string>();

    for (const mod of corpFinTopic!.modules) {
      expect(mod.status).toBe('live');
      expect(mod.visualizerSlug).toBeDefined();
      expect(registrySlugs.has(mod.visualizerSlug!)).toBe(true);
      taxonomySlugs.add(mod.visualizerSlug!);
    }

    expect(taxonomySlugs.size).toBe(8);
    for (const slug of registrySlugs) {
      expect(taxonomySlugs.has(slug)).toBe(true);
    }
  });

  it('keeps Volume 4 (financial-statement-analysis) registry and taxonomy strictly in sync with all 12 live visualizers', () => {
    const fsaRegistry = getVisualizersForTopic('level-1', 'financial-statement-analysis');
    const fsaTopic = LEVEL_1_TOPICS_2027.find((t) => t.slug === 'financial-statement-analysis');

    expect(fsaTopic).toBeDefined();
    expect(fsaRegistry).toHaveLength(12);
    expect(fsaTopic!.modules).toHaveLength(12);

    const registrySlugs = new Set(fsaRegistry.map((e) => e.definition.slug));
    const taxonomySlugs = new Set<string>();

    for (const mod of fsaTopic!.modules) {
      expect(mod.status).toBe('live');
      expect(mod.visualizerSlug).toBeDefined();
      expect(registrySlugs.has(mod.visualizerSlug!)).toBe(true);
      taxonomySlugs.add(mod.visualizerSlug!);
    }

    expect(taxonomySlugs.size).toBe(12);
    for (const slug of registrySlugs) {
      expect(taxonomySlugs.has(slug)).toBe(true);
    }
  });

  it('keeps Volume 5 (equities) registry and taxonomy strictly in sync with all 11 live visualizers', () => {
    const eqRegistry = getVisualizersForTopic('level-1', 'equities');
    const eqTopic = LEVEL_1_TOPICS_2027.find((t) => t.slug === 'equities');

    expect(eqTopic).toBeDefined();
    expect(eqRegistry).toHaveLength(11);
    expect(eqTopic!.modules).toHaveLength(12);

    const registrySlugs = new Set(eqRegistry.map((e) => e.definition.slug));
    const taxonomySlugs = new Set<string>();

    for (const mod of eqTopic!.modules) {
      expect(mod.status).toBe('live');
      expect(mod.visualizerSlug).toBeDefined();
      expect(registrySlugs.has(mod.visualizerSlug!)).toBe(true);
      taxonomySlugs.add(mod.visualizerSlug!);
    }

    expect(taxonomySlugs.size).toBe(11);
    for (const slug of registrySlugs) {
      expect(taxonomySlugs.has(slug)).toBe(true);
    }
  });

  it('keeps Volume 6 (fixed-income) registry and taxonomy strictly in sync with all 12 live visualizers', () => {
    const fiRegistry = getVisualizersForTopic('level-1', 'fixed-income');
    const fiTopic = LEVEL_1_TOPICS_2027.find((t) => t.slug === 'fixed-income');

    expect(fiTopic).toBeDefined();
    expect(fiRegistry).toHaveLength(12);
    expect(fiTopic!.modules).toHaveLength(15);

    const registrySlugs = new Set(fiRegistry.map((e) => e.definition.slug));
    const taxonomySlugs = new Set<string>();

    for (const mod of fiTopic!.modules) {
      expect(mod.status).toBe('live');
      expect(mod.visualizerSlug).toBeDefined();
      expect(registrySlugs.has(mod.visualizerSlug!)).toBe(true);
      taxonomySlugs.add(mod.visualizerSlug!);
    }

    expect(taxonomySlugs.size).toBe(12);
    for (const slug of registrySlugs) {
      expect(taxonomySlugs.has(slug)).toBe(true);
    }
  });

  it('renders valid KaTeX with zero NaN/Infinity across defaults and presets for every live visualizer', () => {
    for (const { definition } of VISUALIZER_REGISTRY) {
      const defaults = getDefaultParams(definition);
      const scenarios = [
        defaults,
        ...definition.presets.map((preset) =>
          canonicalizeParams({ ...defaults, ...preset.params }, definition.parameters),
        ),
      ];

      for (const params of scenarios) {
        const computed = definition.compute(params);
        for (const formula of definition.formulas) {
          const symHtml = katex.renderToString(formula.symbolicLatex, {
            displayMode: true,
            throwOnError: true,
            strict: 'ignore',
            trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
          });
          expect(symHtml.length).toBeGreaterThan(0);

          const subLatex = formula.substitutedLatex(params, computed);
          expect(subLatex).not.toMatch(/NaN|Infinity|undefined/);
          const subHtml = katex.renderToString(subLatex, {
            displayMode: true,
            throwOnError: true,
            strict: 'ignore',
            trust: (ctx) => ctx.command === '\\htmlData' || ctx.command === '\\htmlClass',
          });
          expect(subHtml.length).toBeGreaterThan(0);
        }
      }
    }
  });
});
