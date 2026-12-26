'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { DiagramNode, MissionTagPayload, VisualDiagram } from '@/lib/api';

/** The lesson's own diagram, or one built from what the lesson does have. */
export function getLessonDiagram(mission: MissionTagPayload): VisualDiagram {
  const tagged = mission.tags?.['[[VISUAL_DIAGRAM]]'];
  if (tagged && tagged.nodes?.length >= 3) return tagged;

  const animationSteps = mission.tags?.['[[ANIMATION_STEPS]]'];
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

/** The steps joined by one line. The step that is open tells its story right under its name. */
export function LessonDiagram({ diagram }: { diagram: VisualDiagram }) {
  const [openId, setOpenId] = useState<string | null>(diagram.nodes[0]?.id ?? null);

  return (
    <ol>
      {diagram.nodes.map((node, idx) => {
        const isOpen = node.id === openId;
        const isLast = idx === diagram.nodes.length - 1;
        const detailId = `diagram-${node.id}`;
        return (
          <li key={node.id} className="relative">
            {!isLast && (
              <span aria-hidden="true" className="absolute bottom-[-12px] left-[13px] top-[40px] w-0.5 bg-brand-soft-line" />
            )}
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={detailId}
              onClick={() => setOpenId(isOpen ? null : node.id)}
              className="pressable flex min-h-[52px] w-full items-start gap-3 py-3 text-left cursor-pointer"
            >
              <span
                aria-hidden="true"
                className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                  isOpen ? 'bg-brand text-white' : 'bg-brand-tint text-brand-strong'
                }`}
              >
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1 text-base font-semibold leading-[1.75] text-ink">
                <span className={isOpen ? 'marker' : undefined}>{node.label}</span>
              </span>
              <ChevronDown
                className={`lesson-chevron mt-1 h-5 w-5 shrink-0 text-muted-strong ${isOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            <p id={detailId} hidden={!isOpen} className="lesson-fade pb-3 pl-10 pr-8 text-[15px] leading-[1.65] text-ink-2">
              {node.detail}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
