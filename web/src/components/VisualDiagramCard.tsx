'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  GitBranch,
  Network,
  Sparkles,
} from 'lucide-react';
import type {
  AnimationStep,
  DiagramNode,
  MissionTagPayload,
  VisualDiagram,
} from '@/lib/api';

interface VisualDiagramCardProps {
  mission: MissionTagPayload;
  animationSteps?: AnimationStep[];
}

const ROLE_META: Record<
  DiagramNode['role'],
  { label: string; chipClass: string; activeBorder: string }
> = {
  trigger: {
    label: 'จุดเริ่ม',
    chipClass: 'bg-brand/10 text-brand-strong border-brand-line',
    activeBorder: 'border-brand ring-2 ring-brand/20',
  },
  core: {
    label: 'แก่นหลัก',
    chipClass: 'bg-accent-tint text-accent-ink border-accent-line',
    activeBorder: 'border-brand ring-2 ring-brand/25',
  },
  process: {
    label: 'กลไก',
    chipClass: 'bg-surface-2 text-ink border-line',
    activeBorder: 'border-brand ring-2 ring-brand/20',
  },
  outcome: {
    label: 'ผลลัพธ์',
    chipClass: 'bg-brand text-white border-brand',
    activeBorder: 'border-brand ring-2 ring-brand/25',
  },
};

function buildFallbackDiagram(
  mission: MissionTagPayload,
  animationSteps?: AnimationStep[]
): VisualDiagram {
  const title = mission.tags?.['[[TOPIC_TITLE]]'] || 'แผนภาพสรุปแนวคิด';
  if (animationSteps && animationSteps.length >= 3) {
    const roles: DiagramNode['role'][] = ['trigger', 'process', 'core', 'outcome'];
    const nodes: DiagramNode[] = animationSteps.slice(0, 4).map((step, idx) => ({
      id: `n${idx + 1}`,
      label: step.title,
      role: roles[Math.min(idx, roles.length - 1)] ?? 'process',
      detail: step.caption,
    }));
    const edges = nodes.slice(0, -1).map((node, idx) => ({
      from: node.id,
      to: nodes[idx + 1].id,
      label: animationSteps[idx]?.actionLabel,
    }));
    return {
      diagramType: 'flow',
      title: `แผนภาพความเชื่อมโยง: ${title}`,
      centerLabel: title.slice(0, 24),
      nodes,
      edges,
    };
  }

  return {
    diagramType: 'flow',
    title: `แผนภาพความเชื่อมโยง: ${title}`,
    centerLabel: title.slice(0, 24),
    nodes: [
      {
        id: 'n1',
        label: 'จุดเริ่มต้น',
        role: 'trigger',
        detail: mission.tags?.['[[TOPIC_SUBTITLE]]'] || 'ทำความเข้าใจโจทย์และจุดตั้งต้นของเรื่องนี้',
      },
      {
        id: 'n2',
        label: 'แก่นสำคัญ',
        role: 'core',
        detail: mission.tags?.['[[ELI12_ANALOGY]]'] || 'จับหลักการหลักให้เห็นภาพชัดใน 10 วินาที',
      },
      {
        id: 'n3',
        label: 'ทดลองปรับใช้',
        role: 'outcome',
        detail: 'ลองปรับค่าและสังเกตความเปลี่ยนแปลงด้วยตัวเอง',
      },
    ],
    edges: [
      { from: 'n1', to: 'n2', label: 'เข้าใจแก่น' },
      { from: 'n2', to: 'n3', label: 'ลงมือลอง' },
    ],
  };
}

export function VisualDiagramCard({
  mission,
  animationSteps,
}: VisualDiagramCardProps) {
  const diagram = useMemo<VisualDiagram>(() => {
    const tagged = mission.tags?.['[[VISUAL_DIAGRAM]]'];
    if (tagged && tagged.nodes?.length >= 3) {
      return tagged;
    }
    return buildFallbackDiagram(mission, animationSteps);
  }, [mission, animationSteps]);

  const [viewMode, setViewMode] = useState<'flow' | 'hub'>(() =>
    diagram.diagramType === 'hub' ? 'hub' : 'flow'
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    () => diagram.nodes[0]?.id || 'n1'
  );

  const activeNode =
    diagram.nodes.find((n) => n.id === selectedNodeId) || diagram.nodes[0];

  const hubPositions = [
    { x: 75, y: 42 },
    { x: 245, y: 42 },
    { x: 75, y: 168 },
    { x: 245, y: 168 },
    { x: 160, y: 192 },
  ];

  return (
    <section className="bg-white rounded-2xl p-4 border border-line shadow-xs space-y-3.5">
      {/* Header + Diagram Mode Switcher */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold text-ink flex items-center gap-1.5">
            <Network className="w-4 h-4 text-brand shrink-0" />
            <span className="truncate">{diagram.title}</span>
          </div>
          <p className="text-[11px] text-muted mt-0.5">
            แตะที่แต่ละกล่องในแผนภาพเพื่อดูคำอธิบายเชื่อมโยง
          </p>
        </div>

        <div
          className="inline-flex rounded-xl bg-surface-2 p-0.5 border border-line shrink-0"
          role="group"
          aria-label="สลับมุมมองแผนภาพ"
        >
          <button
            type="button"
            onClick={() => setViewMode('flow')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
              viewMode === 'flow'
                ? 'bg-white text-brand-strong shadow-2xs'
                : 'text-muted-strong hover:text-ink'
            }`}
          >
            <GitBranch className="w-3 h-3" />
            <span>Flow</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('hub')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
              viewMode === 'hub'
                ? 'bg-white text-brand-strong shadow-2xs'
                : 'text-muted-strong hover:text-ink'
            }`}
          >
            <Network className="w-3 h-3" />
            <span>Mind Map</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: Flowchart / Cause-Effect Connected Diagram */}
      {viewMode === 'flow' ? (
        <div className="bg-surface rounded-xl border border-line p-3 space-y-1.5">
          {diagram.nodes.map((node, idx) => {
            const isSelected = node.id === activeNode?.id;
            const roleMeta = ROLE_META[node.role] || ROLE_META.process;
            const edgeOut =
              diagram.edges.find((e) => e.from === node.id) ||
              (idx < diagram.nodes.length - 1
                ? { from: node.id, to: diagram.nodes[idx + 1].id }
                : undefined);

            return (
              <React.Fragment key={node.id}>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`w-full text-left rounded-xl border bg-white p-3 transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                    isSelected
                      ? roleMeta.activeBorder
                      : 'border-line hover:border-brand/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'bg-brand text-white'
                          : 'bg-surface-2 text-ink'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-xs font-bold text-ink leading-snug">
                      {node.label}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0 ${roleMeta.chipClass}`}
                  >
                    {roleMeta.label}
                  </span>
                </button>

                {edgeOut && idx < diagram.nodes.length - 1 && (
                  <div className="flex items-center justify-center gap-1.5 py-0.5 text-[10px] font-semibold text-brand-strong">
                    <ArrowDown className="w-3.5 h-3.5 text-brand" />
                    {edgeOut.label && (
                      <span className="rounded-full bg-brand/8 border border-brand-line px-2 py-0.5">
                        {edgeOut.label}
                      </span>
                    )}
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      ) : (
        /* VIEW 2: Interactive SVG Mind-Map / Hub Diagram */
        <div className="bg-surface rounded-xl border border-line p-3 space-y-2.5">
          <div className="relative w-full">
            <svg
              viewBox="0 0 320 210"
              className="w-full h-auto block"
              role="img"
              aria-label={diagram.title}
            >
              <defs>
                <marker
                  id="diagram-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--color-brand)" />
                </marker>
              </defs>

              {/* Radial Connectors from Center (160, 105) to Nodes */}
              {diagram.nodes.slice(0, 5).map((node, idx) => {
                const pos = hubPositions[idx] || hubPositions[0];
                const isSelected = node.id === activeNode?.id;
                return (
                  <line
                    key={`line-${node.id}`}
                    x1="160"
                    y1="105"
                    x2={pos.x}
                    y2={pos.y}
                    stroke={isSelected ? 'var(--color-brand)' : 'var(--color-brand-line)'}
                    strokeWidth={isSelected ? 2.5 : 1.75}
                    strokeDasharray={isSelected ? undefined : '4 3'}
                    markerEnd="url(#diagram-arrow)"
                  />
                );
              })}

              {/* Center Hub Circle */}
              <g>
                <rect
                  x="105"
                  y="83"
                  width="110"
                  height="44"
                  rx="14"
                  fill="var(--color-brand)"
                />
                <text
                  x="160"
                  y="109"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10.5"
                  fontWeight="700"
                >
                  {(diagram.centerLabel || diagram.title).slice(0, 18)}
                </text>
              </g>

              {/* Surrounding Interactive Nodes */}
              {diagram.nodes.slice(0, 5).map((node, idx) => {
                const pos = hubPositions[idx] || hubPositions[0];
                const isSelected = node.id === activeNode?.id;
                const boxW = 124;
                const boxH = 42;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pos.x - boxW / 2}
                      y={pos.y - boxH / 2}
                      width={boxW}
                      height={boxH}
                      rx="11"
                      fill={isSelected ? 'var(--color-accent-tint)' : '#FFFFFF'}
                      stroke={isSelected ? 'var(--color-brand)' : 'var(--color-line-strong)'}
                      strokeWidth={isSelected ? 2 : 1.2}
                    />
                    <text
                      x={pos.x}
                      y={pos.y - 3}
                      textAnchor="middle"
                      fill="var(--color-brand-strong)"
                      fontSize="8.5"
                      fontWeight="700"
                    >
                      {`${idx + 1}. ${(ROLE_META[node.role] || ROLE_META.process).label}`}
                    </text>
                    <text
                      x={pos.x}
                      y={pos.y + 11}
                      textAnchor="middle"
                      fill="var(--color-ink)"
                      fontSize="9.5"
                      fontWeight="700"
                    >
                      {node.label.length > 17
                        ? `${node.label.slice(0, 16)}…`
                        : node.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Node quick-select pills for accessibility & small-screen precision */}
          <div className="flex flex-wrap gap-1.5">
            {diagram.nodes.map((node, idx) => {
              const isSelected = node.id === activeNode?.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-brand text-white'
                      : 'bg-white border border-line text-ink hover:border-brand/50'
                  }`}
                >
                  {idx + 1}. {node.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Node Explanation Callout */}
      {activeNode && (
        <div className="rounded-xl bg-brand/6 border border-brand-line p-3 flex items-start gap-2.5">
          <Sparkles className="w-4 h-4 text-brand shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <span className="text-[11px] font-bold text-brand-strong block">
              {activeNode.label} ({(ROLE_META[activeNode.role] || ROLE_META.process).label})
            </span>
            <p className="text-xs text-ink leading-relaxed">{activeNode.detail}</p>
          </div>
        </div>
      )}
    </section>
  );
}
