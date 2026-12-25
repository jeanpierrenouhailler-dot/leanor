import React from 'react';
import { AlertTriangle, ArrowRight, BookOpen, Info, XCircle } from 'lucide-react';
import type { FlowDictionary } from '@lvl/i18n';
import { MathExpression } from '@lvl/math-renderer';
import type {
  DocumentRange,
  FlowEdge,
  FlowNode,
  ProjectGraph,
  ValidationFlow,
} from '@lvl/proof-model';
import { Button } from '@lvl/ui';
import type { DisclosureLevel } from '../ProofStateView';
import {
  dependencyOf,
  fill,
  FlowStatusBadge,
  isGroup,
  kindLabel,
  nodeTitle,
  OUTCOME_STYLES,
  readingOf,
  relationLabel,
  usageLabel,
} from './presentation';
import type { FlowSelection } from './types';

export interface FlowInspectorProps {
  flow: ValidationFlow | ProjectGraph;
  selection: FlowSelection | null;
  onSelect: (selection: FlowSelection) => void;
  onShowInCode: (range: DocumentRange) => void;
  onOpenWorkbench: (range: DocumentRange) => void;
  onOpenNode?: (node: FlowNode) => void;
  headingRef?: React.Ref<HTMLHeadingElement>;
  level: DisclosureLevel;
  /** Content the app adds to the details of a node, such as an AI explanation. */
  nodeExtra?: (node: FlowNode) => React.ReactNode;
  t: FlowDictionary;
}

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="border-t border-slate-200 dark:border-slate-800 px-4 py-3">
    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1.5">{title}</h3>
    <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{children}</div>
  </section>
);

const CodeBlock: React.FC<{ code: string }> = ({ code }) => (
  <pre className="max-h-56 overflow-auto rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 font-mono text-xs text-slate-900 dark:text-slate-100">
    {code}
  </pre>
);

const linkTitle = (node: FlowNode, t: FlowDictionary) =>
  node.kind === 'validation' ? kindLabel(node, t) : nodeTitle(node, t);

const formatPosition = (file: string | null, range: DocumentRange) =>
  `${file ?? ''}:${range.start.line + 1}:${range.start.character + 1}`;

/** As Lean counts them: from zero. */
const formatRange = ({ start, end }: DocumentRange) =>
  `${start.line}:${start.character}-${end.line}:${end.character}`;

export const FlowInspector: React.FC<FlowInspectorProps> = ({
  flow,
  selection,
  onSelect,
  onShowInCode,
  onOpenWorkbench,
  onOpenNode,
  headingRef,
  level,
  nodeExtra,
  t,
}) => {
  const i = t.inspector;
  const nodeById = (id: string) => flow.nodes.find((node) => node.id === id);
  const node = selection?.type === 'node' ? nodeById(selection.id) : undefined;
  const edge =
    selection?.type === 'edge' ? flow.edges.find((e) => e.id === selection.id) : undefined;
  const element = node ?? edge;

  const heading = (text: string) => (
    <h2
      ref={headingRef}
      tabIndex={-1}
      className="text-sm font-semibold break-words text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"
    >
      {text}
    </h2>
  );

  const nodeLink = (target: FlowNode | undefined) =>
    target ? (
      <button
        type="button"
        onClick={() => onSelect({ type: 'node', id: target.id })}
        className="max-w-full truncate align-bottom font-mono text-blue-700 dark:text-blue-300 underline underline-offset-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        {linkTitle(target, t)}
      </button>
    ) : null;

  const edgeLink = (item: FlowEdge, other: FlowNode | undefined, isIncoming: boolean) => {
    const name = <span className="truncate font-mono">{other ? linkTitle(other, t) : ''}</span>;
    const relation = <span className="shrink-0 font-medium">{relationLabel(item, t)}</span>;
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => onSelect({ type: 'edge', id: item.id })}
          className="w-full flex items-center gap-1.5 rounded px-1 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          {isIncoming ? name : relation}
          {isIncoming ? relation : null}
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {isIncoming ? null : name}
        </button>
      </li>
    );
  };

  const coverage = (flow.coverage ?? []).filter((entry) => entry.count > 0 || entry.total);
  const covered =
    coverage.length > 0 ? (
      <Section title={t.coverageTitle}>
        <ul className="list-disc pl-4 space-y-1" data-testid="map-coverage">
          {coverage.map((entry) => (
            <li key={entry.id}>
              {t.coverage[entry.id]
                .replace('{count}', String(entry.count))
                .replace('{total}', String(entry.total ?? entry.count))}
            </li>
          ))}
        </ul>
      </Section>
    ) : null;

  const limits =
    flow.limitations.length > 0 ? (
      <Section title={i.limits}>
        <ul className="list-disc pl-4 space-y-1">
          {flow.limitations.map((limitation) => (
            <li key={limitation}>{t.limitations[limitation]}</li>
          ))}
        </ul>
      </Section>
    ) : null;

  if (!element) {
    return (
      <div>
        <div className="px-4 py-3">
          {heading(i.title)}
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {i.empty}
          </p>
        </div>
        {covered}
        {limits}
      </div>
    );
  }

  const diagnostics = node
    ? flow.diagnostics.filter((diagnostic) => node.diagnosticIds.includes(diagnostic.id))
    : [];
  const incoming = node ? flow.edges.filter((e) => e.to === node.id) : [];
  const outgoing = node ? flow.edges.filter((e) => e.from === node.id) : [];
  const dependency = node ? dependencyOf(node) : undefined;
  const target = node && 'scope' in flow ? flow.targets[node.id] : undefined;
  const signature = node && 'signatureText' in node ? node.signatureText : null;
  const isDiscovery = level === 'discovery';
  const readingNote = (
    <div
      role="note"
      className="m-4 mt-1 rounded-md border border-violet-300 dark:border-violet-800 p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
    >
      <p className="flex items-center gap-1.5 font-semibold text-violet-700 dark:text-violet-300">
        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
        {t.statuses.pedagogical} · {i.reading}
      </p>
      <p className="mt-1">{readingOf(flow, node, t)}</p>
    </div>
  );
  /** Folded for beginners, never removed. */
  const technical = (
    <>
      {node && incoming.length + outgoing.length > 0 ? (
        <Section title={i.relations}>
          {incoming.length > 0 ? (
            <>
              <p className="font-medium">{i.incoming}</p>
              <ul>{incoming.map((e) => edgeLink(e, nodeById(e.from), true))}</ul>
            </>
          ) : null}
          {outgoing.length > 0 ? (
            <>
              <p className="font-medium mt-1">{i.outgoing}</p>
              <ul>{outgoing.map((e) => edgeLink(e, nodeById(e.to), false))}</ul>
            </>
          ) : null}
        </Section>
      ) : null}

      <Section title={i.provenance}>
        <p className="font-medium">{t.provenance[element.provenance.category]}</p>
        <p>{t.rules[element.provenance.rule]}</p>
        <p>
          {i.sources} : {element.provenance.sources.map((source) => t.sources[source]).join(', ')}
        </p>
        <p>
          {i.confidence} : {t.confidence[element.confidence]}
        </p>
        <p>
          {fill('scope' in flow && flow.scope === 'project' ? i.readAt : i.version, {
            version: element.documentVersion,
            time: new Date(element.capturedAt).toLocaleTimeString(),
          })}
        </p>
      </Section>

      {node?.kind === 'step' && node.leanDocumentation ? (
        <Section title={i.leanDoc}>
          <p className="max-h-48 overflow-auto whitespace-pre-wrap break-words">
            {node.leanDocumentation}
          </p>
        </Section>
      ) : null}
    </>
  );
  const rawData: [string, string | null][] =
    level === 'expert'
      ? [
          ['id', element.id],
          ['kind', element.kind],
          ['mvarId', node?.kind === 'goal' ? node.mvarId : null],
          ['status', `${element.status} (${element.statusReason})`],
          ['rule', element.provenance.rule],
          ['sources', element.provenance.sources.join(', ')],
          ['range', node?.range ? formatRange(node.range) : null],
          ['documentVersion', String(element.documentVersion)],
          ['capturedAt', element.capturedAt],
        ]
      : [];

  return (
    <div>
      <div className="px-4 py-3">
        <p className="text-[11px] text-slate-600 dark:text-slate-400">
          {node ? kindLabel(node, t) : t.kinds.relation}
        </p>
        <div className={node ? 'font-mono [&_h2]:[font-family:inherit]' : ''}>
          {heading(
            node
              ? node.kind === 'validation'
                ? node.label
                : nodeTitle(node, t)
              : relationLabel(edge!, t),
          )}
        </div>
        <div className="mt-2">
          <FlowStatusBadge status={element.status} t={t} />
          <p className="mt-0.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            {t.reasons[element.statusReason]}
          </p>
        </div>
        {node && target && onOpenNode ? (
          <Button size="sm" variant="primary" className="mt-3" onClick={() => onOpenNode(node)}>
            {target.declaration ? i.openDeclaration : i.openFile}
          </Button>
        ) : null}
      </div>

      {isDiscovery ? readingNote : null}

      {edge ? (
        <Section title={t.kinds.relation}>
          <p className="truncate">
            {i.from} : {nodeLink(nodeById(edge.from))}
          </p>
          <p className="truncate">
            {i.to} : {nodeLink(nodeById(edge.to))}
          </p>
          {edge.names ? (
            <>
              <p className="mt-1.5 font-medium">
                {edge.kind === 'import' ? i.importedModules : i.usedConstants}
              </p>
              <ul className="space-y-0.5">
                {edge.names.map((name) => (
                  <li key={name} className="break-words font-mono">
                    {name}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </Section>
      ) : null}

      {node?.kind === 'goal' ? (
        <Section title={i.goalState}>
          <p className="mb-2">{t.lifecycles[node.lifecycle]}</p>
          {node.userName ? (
            <p className="mb-2">
              {i.goalCase} : <code className="font-mono">{node.userName}</code>
            </p>
          ) : null}
          <p className="font-medium">{i.hypotheses}</p>
          {node.hypotheses.length === 0 ? (
            <p>{i.noHypotheses}</p>
          ) : (
            <ul className="mb-2 space-y-0.5">
              {node.hypotheses.map((hypothesis) => (
                <li
                  key={`${hypothesis.names.join(' ')}:${hypothesis.typeText}`}
                  className="break-words"
                >
                  <MathExpression
                    expression={`${hypothesis.names.join(' ')} : ${hypothesis.typeText}${
                      hypothesis.valueText ? ` := ${hypothesis.valueText}` : ''
                    }`}
                  />
                </li>
              ))}
            </ul>
          )}
          <p className="font-medium">{i.target}</p>
          <p className="break-words">
            <MathExpression expression={`⊢ ${node.targetText}`} />
          </p>
        </Section>
      ) : null}

      {node?.kind === 'step' ? (
        <Section title={i.effect}>
          <p>{t.effects[node.effect]}</p>
          {node.goalsBefore !== null && node.goalsAfter !== null ? (
            <p>{fill(i.goalsCount, { before: node.goalsBefore, after: node.goalsAfter })}</p>
          ) : null}
          {node.enclosing.length > 0 ? (
            <p>
              {i.enclosing} : <code className="font-mono">{node.enclosing.join(' › ')}</code>
            </p>
          ) : null}
          {node.rangeIsExact ? null : <p>{i.approximateRange}</p>}
        </Section>
      ) : null}

      {dependency ? (
        <Section title={i.usage}>
          <p>{usageLabel(dependency, t)}</p>
          <p className="break-words">
            {i.declaredIn} :{' '}
            <code className="font-mono">{dependency.moduleName ?? i.thisFile}</code>
          </p>
        </Section>
      ) : null}

      {node?.kind === 'validation' && node.axioms ? (
        <Section title={i.axioms}>
          {node.axioms.length === 0 ? (
            <p>{i.noAxioms}</p>
          ) : (
            <ul className="space-y-0.5">
              {node.axioms.map((axiom) => (
                <li key={axiom.name} className="break-words">
                  <code className="font-mono">{axiom.name}</code>{' '}
                  <span className={axiom.standard ? '' : OUTCOME_STYLES.failed.text}>
                    ({axiom.standard ? i.standardAxiom : i.otherAxiom})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : null}

      {node?.kind === 'validation' ? (
        <Section title={i.checks}>
          <ul className="space-y-1.5">
            {node.checks.map((check) => {
              const { icon: Icon, text } = OUTCOME_STYLES[check.outcome];
              return (
                <li key={check.id} className="flex items-start gap-1.5">
                  <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${text}`} aria-hidden="true" />
                  <span>
                    {t.checks[check.id]} :{' '}
                    <span className={`font-medium ${text}`}>{t.outcomes[check.outcome]}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null}

      {signature ? (
        <Section title={i.signature}>
          <CodeBlock code={signature} />
        </Section>
      ) : null}

      {node?.range ? (
        <Section title={i.code}>
          <p className="mb-1.5 break-all">
            {i.position} :{' '}
            <code className="font-mono">{formatPosition(node.filePath, node.range)}</code>
          </p>
          {node.code ? <CodeBlock code={node.code} /> : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onShowInCode(node.range!)}>
              {i.showInCode}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onOpenWorkbench(node.range!)}>
              {i.openWorkbench}
            </Button>
          </div>
        </Section>
      ) : null}

      {node && !dependency && !isGroup(node) ? (
        <Section title={i.diagnostics}>
          {diagnostics.length === 0 ? (
            <p>{i.noDiagnostics}</p>
          ) : (
            <ul className="space-y-2">
              {diagnostics.map((diagnostic) => {
                const tone = diagnostic.severity === 'error' ? 'error' : 'warning';
                const Icon =
                  tone === 'error'
                    ? XCircle
                    : diagnostic.severity === 'warning'
                      ? AlertTriangle
                      : Info;
                return (
                  <li key={diagnostic.id} className="flex items-start gap-1.5">
                    <Icon
                      className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                        tone === 'error'
                          ? 'text-red-700 dark:text-red-300'
                          : 'text-amber-800 dark:text-amber-300'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="font-medium">{t.statuses[tone]}</span>{' '}
                      {diagnostic.range.start.line + 1}:{diagnostic.range.start.character + 1}
                      <span className="block font-mono whitespace-pre-wrap break-words">
                        {diagnostic.message}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      ) : null}

      {isDiscovery ? (
        <>
          <Section title={i.provenance}>
            <p>{t.provenance[element.provenance.category]}</p>
          </Section>
          <details className="border-t border-slate-200 dark:border-slate-800">
            <summary className="px-4 py-3 text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600">
              {i.technicalDetails}
            </summary>
            {technical}
          </details>
        </>
      ) : (
        technical
      )}

      {isDiscovery ? null : readingNote}

      {/* After everything Lean reported, never mixed with it. */}
      {node && nodeExtra ? nodeExtra(node) : null}

      {rawData.length > 0 ? (
        <Section title={i.rawData}>
          <dl className="space-y-1">
            {rawData.map(([name, value]) =>
              value === null ? null : (
                <div key={name}>
                  <dt className="inline font-medium">{name} </dt>
                  <dd className="inline break-all font-mono">{value}</dd>
                </div>
              ),
            )}
          </dl>
        </Section>
      ) : null}

      {covered}
      {limits}
    </div>
  );
};
