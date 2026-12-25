'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDown, GitBranch, Network } from 'lucide-react';
import type {
  AnimationStep,
  DiagramNode,
  MissionTagPayload,
  VisualDiagram,
} from '@/lib/api';
import { LESSON_CARD } from '@/components/LessonStages';

interface VisualDiagramCardProps {
  mission: MissionTagPayload;
  animationSteps?: AnimationStep[];
}

const ROLE_LABEL: Record<DiagramNode['role'], string> = {
  trigger: 'จุดเริ่ม',
  core: 'แก่นหลัก',
  process: 'กลไก',
  outcome: 'ผลลัพธ์',
};

const MAX_HUB_NODES = 5;

/** Where each line from the centre ends, in percent of the map. */
function hubLineEnds(count: number) {
  const centerY = count > 4 ? 37 : 50;
  const ends = [
    { x: 25, y: 12 },
    { x: 75, y: 12 },
    { x: count === 3 ? 50 : 25, y: count > 4 ? 63 : 88 },
    { x: 75, y: count > 4 ? 63 : 88 },
    { x: 50, y: 90 },
  ];
  return { centerY, ends: ends.slice(0, count) };
}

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
      title: 'แต่ละส่วนเชื่อมกันอย่างไร',
      centerLabel: title,
      nodes,
      edges,
    };
  }

  return {
    diagramType: 'flow',
    title: 'แต่ละส่วนเชื่อมกันอย่างไร',
    centerLabel: title,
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

  const hubNodes = diagram.nodes.slice(0, MAX_HUB_NODES);
  const hubLines = hubLineEnds(hubNodes.length);
  const nodeButtonClass = (isSelected: boolean) =>
    isSelected
      ? 'border-brand bg-brand text-white'
      : 'border-line bg-white text-ink hover:border-brand-soft-line';

  const renderHubNode = (node: DiagramNode, idx: number) => {
    const isSelected = node.id === activeNode?.id;
    const isAloneInRow = idx >= 2 && idx % 2 === 0 && idx === hubNodes.length - 1;
    return (
      <button
        key={node.id}
        type="button"
        aria-pressed={isSelected}
        onClick={() => setSelectedNodeId(node.id)}
        className={`pressable min-h-[60px] rounded-2xl border-[1.5px] px-3 py-2 text-center text-[13px] font-semibold leading-normal cursor-pointer ${
          isAloneInRow ? 'col-span-2 mx-auto w-1/2' : ''
        } ${nodeButtonClass(isSelected)}`}
      >
        {idx + 1}. {node.label}
      </button>
    );
  };

  return (
    <section className={`${LESSON_CARD} space-y-4`}>
      <div>
        <h3 className="text-base font-semibold leading-normal text-ink">{diagram.title}</h3>
        <p className="text-[13px] text-muted-strong">แตะแต่ละส่วนเพื่ออ่านคำอธิบาย</p>
      </div>

      <div role="group" aria-label="เลือกแบบแผนภาพ" className="grid grid-cols-2 gap-2">
        {(
          [
            { id: 'flow', label: 'ตามลำดับ', icon: GitBranch },
            { id: 'hub', label: 'แผนที่ความคิด', icon: Network },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={viewMode === id}
            onClick={() => setViewMode(id)}
            className={`pressable inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[14px] px-3 text-[13px] font-semibold cursor-pointer ${
              viewMode === id ? 'bg-brand-tint text-brand-strong' : 'text-muted-strong hover:bg-surface-2'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {viewMode === 'flow' ? (
        <ol className="lesson-fade">
          {diagram.nodes.map((node, idx) => {
            const isSelected = node.id === activeNode?.id;
            const edgeLabel = diagram.edges.find((edge) => edge.from === node.id)?.label;
            return (
              <li key={node.id}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`pressable flex min-h-[52px] w-full items-center gap-3 rounded-2xl border-[1.5px] px-4 py-2 text-left cursor-pointer ${nodeButtonClass(isSelected)}`}
                >
                  <span className="text-[15px] font-bold">{idx + 1}</span>
                  <span className="min-w-0 flex-1 text-[15px] font-semibold leading-normal">{node.label}</span>
                  <span className={`shrink-0 text-xs ${isSelected ? 'text-white' : 'text-muted-strong'}`}>
                    {ROLE_LABEL[node.role] ?? ROLE_LABEL.process}
                  </span>
                </button>
                {idx < diagram.nodes.length - 1 && (
                  <p className="flex items-center justify-center gap-1.5 py-1.5 text-xs text-muted-strong">
                    <ArrowDown className="h-4 w-4 text-brand" aria-hidden="true" />
                    {edgeLabel}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="lesson-fade relative">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            {hubLines.ends.map((end, idx) => (
              <line
                key={hubNodes[idx].id}
                x1="50"
                y1={hubLines.centerY}
                x2={end.x}
                y2={end.y}
                stroke={
                  hubNodes[idx].id === activeNode?.id ? 'var(--color-brand)' : 'var(--color-brand-line)'
                }
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          <div className="relative grid grid-cols-2 gap-x-3 gap-y-6">
            {hubNodes.slice(0, 2).map((node, idx) => renderHubNode(node, idx))}
            <p className="col-span-2 mx-auto flex min-h-[44px] max-w-[85%] items-center rounded-3xl bg-brand-tint px-4 py-2 text-center text-[13px] font-bold leading-normal text-brand-strong">
              {diagram.centerLabel || diagram.title}
            </p>
            {hubNodes.slice(2).map((node, idx) => renderHubNode(node, idx + 2))}
          </div>
        </div>
      )}

      {activeNode && (
        <div aria-live="polite" className="border-t border-line pt-3">
          <div key={activeNode.id} className="lesson-fade">
            <h4 className="text-base font-semibold leading-normal text-ink">{activeNode.label}</h4>
            <p className="mt-1 text-[15px] leading-[1.65] text-ink-2">{activeNode.detail}</p>
          </div>
        </div>
      )}
    </section>
  );
}
