import { fill, pluralForm, type TranslationDictionary } from '@lvl/i18n';
import {
  DECLARATION_BUCKETS,
  cockpitFileName,
  declarationCockpitExport,
  inSession,
  projectCockpitExport,
  type DeclarationCockpitData,
  type ProjectCockpit,
} from '@lvl/proof-model';
import type { CockpitExportFile, CockpitExportFormat } from '@lvl/visualizations';

/** Markdown special characters in a name are escaped, so that a name stays a name. */
const md = (text: string) => text.replace(/([\\`*_[\]<>|#])/g, '\\$1');
const code = (text: string) => `\`${text.replace(/`/g, 'ˋ')}\``;

const dateOf = (at: string, locale: 'fr' | 'en') =>
  new Date(at).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB');

/** A readable report of the cockpit of a declaration: only what Lean answered. */
export function declarationReport(
  data: DeclarationCockpitData,
  t: TranslationDictionary,
  locale: 'fr' | 'en',
  now: Date,
): string {
  const c = t.cockpit;
  const r = c.report;
  const lines: string[] = [];
  const name = data.declaration ?? '—';
  lines.push(`# ${fill(r.title, { name: md(name) })}`, '');
  lines.push(`> ${r.source}`, '');
  lines.push(`- **${r.exportedAt}** : ${dateOf(now.toISOString(), locale)}`);
  if (data.project) lines.push(`- **${r.project}** : ${code(data.project)}`);
  if (data.file) lines.push(`- **${r.file}** : ${code(data.file)}`);
  lines.push(`- **${r.declaration}** : ${code(name)}`);
  if (data.flow) {
    lines.push(
      `- **${r.version}** : ${data.flow.documentVersion}${
        data.flow.freshness === 'stale' ? ` (${c.states.stale})` : ''
      }`,
    );
    if (data.flow.dependencies?.leanVersion) {
      lines.push(`- **${r.lean}** : ${data.flow.dependencies.leanVersion}`);
    }
  }
  lines.push('', `## ${r.verdict}`, '');
  lines.push(
    `**${c.verdict.labels[data.verdict.verdict]}** — ${c.verdict.help[data.verdict.verdict]}`,
  );
  if (data.verdict.errorCount !== null) {
    lines.push('', `- ${fill(c.verdict.errors, { count: data.verdict.errorCount })}`);
    lines.push(`- ${fill(c.verdict.warnings, { count: data.verdict.warningCount ?? 0 })}`);
  }
  lines.push(
    data.verdict.axioms === null
      ? `- ${c.verdict.axiomsUnknown}`
      : `- ${c.verdict.axioms} : ${
          data.verdict.axioms.length === 0
            ? r.none
            : data.verdict.axioms.map((axiom) => code(axiom.name)).join(', ')
        }`,
  );

  lines.push('', `## ${r.pipeline}`, '');
  lines.push(`| # | ${c.pipeline.title} | ${c.summary.title} |`, '|---|---|---|');
  data.pipeline.forEach((step, index) => {
    const label =
      step.id === 'dependencies' ? c.pipeline.dependencies : t.flow.stages.labels[step.id];
    lines.push(
      `| ${index + 1} | ${label}${step.isFinal ? ` (${c.pipeline.final})` : ''} | ${c.pipeline.states[step.state]} |`,
    );
  });

  lines.push('', `## ${r.goals}`, '');
  if (data.goals.gap) {
    lines.push(c.goals.gaps[data.goals.gap]);
  } else {
    lines.push(
      `- ${fill(c.goals.initial, { count: data.goals.initial.length })}`,
      `- ${
        data.goals.peak === null
          ? pluralForm(c.goals.peak, 2).replace('{count}', r.notObserved)
          : fill(c.goals.peak, { count: data.goals.peak })
      }`,
      `- ${fill(c.goals.created, { count: data.goals.created.length })}`,
      `- ${fill(c.goals.branchings, { count: data.goals.branchings.length })}`,
      '',
      `| ${c.goals.axisSteps} | ${c.goals.before} | ${c.goals.after} |`,
      '|---|---|---|',
      ...data.goals.points.map(
        (point) =>
          `| ${code(point.label)} | ${point.before ?? r.notObserved} | ${point.after ?? r.notObserved} |`,
      ),
    );
  }

  lines.push('', `## ${r.tactics}`, '');
  if (data.tactics.total === 0) {
    lines.push(c.tactics.none);
  } else {
    lines.push(`| ${c.tactics.byKeyword} | # |`, '|---|---|');
    for (const group of data.tactics.byKeyword) {
      lines.push(`| ${code(group.keyword)} | ${group.stepIds.length} |`);
    }
    lines.push('');
    for (const [outcome, ids] of Object.entries(data.tactics.byOutcome)) {
      if (ids.length > 0) {
        lines.push(
          `- ${c.tactics.outcomes[outcome as keyof typeof c.tactics.outcomes]} : ${ids.length}`,
        );
      }
    }
  }

  lines.push('', `## ${r.dependencies}`, '');
  if (!data.dependencies.analysed) {
    lines.push(c.dependencies.notAnalysed);
  } else {
    lines.push(`| ${r.declaration} | ${c.dependencies.byModule} | sorry |`, '|---|---|---|');
    for (const item of data.dependencies.direct) {
      lines.push(
        `| ${code(item.name)} | ${item.moduleName ? code(item.moduleName) : c.dependencies.thisFile} | ${
          item.usesSorry === null ? '?' : item.usesSorry ? '⚠' : '—'
        } |`,
      );
    }
  }

  lines.push('', `## ${r.chronology}`, '');
  if (data.events.length === 0) {
    lines.push(c.timeline.empty);
  } else {
    for (const event of data.events) {
      const earlier = !inSession(event, data.session);
      const detail = event.detail
        ? (c.history.details as Record<string, string>)[event.detail] &&
          event.kind !== 'error-reported'
          ? (c.history.details as Record<string, string>)[event.detail]
          : code(event.detail)
        : '';
      lines.push(
        `- ${event.at ? dateOf(event.at, locale) : c.timeline.undated} — ${c.timeline.kinds[event.kind]}${
          detail ? ` (${detail})` : ''
        } · ${event.origin === 'observed' ? c.timeline.observed : c.timeline.reconstructed}${
          earlier ? ` · ${r.earlier}` : ''
        }`,
      );
    }
  }

  lines.push('', `## ${r.summary}`, '');
  for (const indicator of data.indicators) {
    lines.push(
      `- ${c.scopes[indicator.scope]} · ${c.indicators[indicator.id]} : ${
        indicator.value === null
          ? c.states[indicator.state]
          : `${indicator.value}${indicator.total !== null ? ` / ${indicator.total}` : ''}`
      }`,
    );
  }
  return `${lines.join('\n')}\n`;
}

/** A readable report of the cockpit of a project. */
export function projectReport(
  data: ProjectCockpit,
  project: string | null,
  t: TranslationDictionary,
  locale: 'fr' | 'en',
  now: Date,
): string {
  const c = t.cockpit;
  const p = c.project;
  const r = c.report;
  const lines: string[] = [];
  lines.push(`# ${fill(r.projectTitle, { name: md(project ?? '—') })}`, '');
  lines.push(`> ${r.source}`, '');
  lines.push(`- **${r.exportedAt}** : ${dateOf(now.toISOString(), locale)}`);
  if (data.leanVersion) lines.push(`- **${r.lean}** : ${data.leanVersion}`);
  if (!data.hasMap) lines.push('', p.noMap);
  else {
    lines.push(
      '',
      `- ${p.figures.files} : ${data.totals.files}`,
      `- ${p.figures.imports} : ${data.totals.importEdges}`,
      `- ${p.figures.headerErrors} : ${data.totals.headerErrors}`,
      `- ${p.figures.missingModules} : ${
        data.totals.missingModules.length > 0
          ? data.totals.missingModules.map(code).join(', ')
          : r.none
      }`,
    );
  }
  lines.push('', `## ${p.declarations.title}`, '', p.declarations.subtitle, '');
  if (data.current.declarations === 0) lines.push(p.declarations.empty);
  else {
    for (const bucket of DECLARATION_BUCKETS) {
      lines.push(`- ${data.current.counts[bucket]} ${p.declarations.buckets[bucket]}`);
    }
  }
  if (data.olderFiles > 0) {
    lines.push('', fill(p.declarations.older, { count: data.olderFiles }));
  }
  lines.push('', `## ${r.files}`, '');
  lines.push(
    `| ${p.table.file} | ${p.table.header} | ${p.table.imports} | ${p.table.importedBy} | ${p.table.declarations} | ${p.table.observed} |`,
    '|---|---|---|---|---|---|',
  );
  for (const row of data.files) {
    const counts = row.counts
      ? DECLARATION_BUCKETS.filter((bucket) => row.counts![bucket] > 0)
          .map((bucket) => `${row.counts![bucket]} ${p.declarations.buckets[bucket]}`)
          .join(', ') || '0'
      : '—';
    const observed = row.observation
      ? row.observation.freshness === 'earlier'
        ? fill(p.table.freshness.earlier, { date: dateOf(row.observation.capturedAt, locale) })
        : p.table.freshness[row.observation.freshness]
      : p.table.freshness.never;
    lines.push(
      `| ${code(row.relativePath)} | ${p.table.headerStates[row.header]} | ${row.imports} | ${row.importedBy} | ${counts} | ${observed} |`,
    );
  }
  lines.push('', `## ${r.followed}`, '');
  if (data.followed.length === 0) lines.push(p.followed.empty);
  for (const declaration of data.followed) {
    lines.push(
      `- ${code(declaration.name)} (${code(declaration.relativePath)}) — ${dateOf(declaration.lastAt, locale)} · ${fill(
        p.followed.events,
        { count: declaration.events },
      )} · ${fill(p.followed.analyses, { count: declaration.analyses })}`,
    );
  }
  return `${lines.join('\n')}\n`;
}

export function buildDeclarationExport(
  data: DeclarationCockpitData,
  t: TranslationDictionary,
  locale: 'fr' | 'en',
) {
  return (format: CockpitExportFormat, now: Date): CockpitExportFile => {
    const base = data.declaration ?? 'declaration';
    return format === 'json'
      ? {
          name: cockpitFileName(base, 'json', now),
          content: `${JSON.stringify(declarationCockpitExport(data, now.toISOString()), null, 2)}\n`,
          type: 'application/json',
        }
      : {
          name: cockpitFileName(base, 'md', now),
          content: declarationReport(data, t, locale, now),
          type: 'text/markdown',
        };
  };
}

export function buildProjectExport(
  data: ProjectCockpit,
  project: string | null,
  t: TranslationDictionary,
  locale: 'fr' | 'en',
) {
  return (format: CockpitExportFormat, now: Date): CockpitExportFile => {
    const base = `projet-${project ?? 'lean'}`;
    return format === 'json'
      ? {
          name: cockpitFileName(base, 'json', now),
          content: `${JSON.stringify(projectCockpitExport(data, project, now.toISOString()), null, 2)}\n`,
          type: 'application/json',
        }
      : {
          name: cockpitFileName(base, 'md', now),
          content: projectReport(data, project, t, locale, now),
          type: 'text/markdown',
        };
  };
}
