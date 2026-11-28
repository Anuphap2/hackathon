'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Award,
  CheckCircle2,
  Compass,
  ExternalLink,
  MessageCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  SimulatorChatMessage,
  SimulatorQuickReply,
  VarkMode,
} from '@/lib/api';
import { getHealth, sendWebhookSim } from '@/lib/api';
import {
  appendSimulatorMessages,
  clearAllLocalData,
  emitSimUpdate,
  getSimulatorMessages,
  subscribeSimUpdates,
} from '@/lib/liff-client';
import { PdpaConsentFlexCard } from './PdpaConsentFlexCard';
import { WelcomeIntroFlexCard } from './WelcomeIntroFlexCard';

interface LineSimulatorDrawerProps {
  open: boolean;
  onClose: () => void;
  userHash: string;
  varkMode: VarkMode;
  isMock: boolean;
  onVarkUpdated?: (mode: VarkMode) => void;
  onUserDeleted?: () => void;
}

const VARK_LABELS: Record<VarkMode, string> = {
  V: 'Visual · ภาพและแผนภาพ',
  A: 'Aural · ฟังและเล่าเรื่อง',
  R: 'Read · อ่านและสรุป',
  K: 'Kinesthetic · ลงมือทำ',
};

interface ExtractedFlexButton {
  type: 'postback' | 'uri';
  label: string;
  data?: string;
  displayText?: string;
  uri?: string;
  style?: 'primary' | 'secondary' | 'link';
}

function extractFlexTexts(node: unknown, out: string[]): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((child) => extractFlexTexts(child, out));
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.type === 'button') return;
  if (obj.type === 'text' && typeof obj.text === 'string') {
    out.push(obj.text);
  }
  if (Array.isArray(obj.contents)) {
    obj.contents.forEach((child) => extractFlexTexts(child, out));
  }
}

function extractFlexButtons(node: unknown, out: ExtractedFlexButton[]): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((child) => extractFlexButtons(child, out));
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.type === 'button' && obj.action && typeof obj.action === 'object') {
    const action = obj.action as Record<string, unknown>;
    const style =
      obj.style === 'primary' || obj.style === 'secondary' || obj.style === 'link'
        ? obj.style
        : 'secondary';
    if (action.type === 'postback' && typeof action.data === 'string') {
      out.push({
        type: 'postback',
        label: typeof action.label === 'string' ? action.label : 'เลือก',
        data: action.data,
        displayText:
          typeof action.displayText === 'string' ? action.displayText : undefined,
        style,
      });
    } else if (action.type === 'uri' && typeof action.uri === 'string') {
      out.push({
        type: 'uri',
        label: typeof action.label === 'string' ? action.label : 'เปิดลิงก์',
        uri: action.uri,
        style,
      });
    }
    return;
  }
  if (Array.isArray(obj.contents)) {
    obj.contents.forEach((child) => extractFlexButtons(child, out));
  }
  if (obj.body) extractFlexButtons(obj.body, out);
  if (obj.footer) extractFlexButtons(obj.footer, out);
}

function renderFlexBodyBlock(
  node: Record<string, unknown>,
  key: string
): React.ReactNode {
  if (node.type === 'separator') {
    return <hr key={key} className="border-[#D3CFF4] my-1" />;
  }

  if (node.type === 'text' && typeof node.text === 'string') {
    const color = typeof node.color === 'string' ? node.color : '#18181B';
    const isBold = node.weight === 'bold';
    const sizeClass =
      node.size === 'xxs'
        ? 'text-[10px]'
        : node.size === 'sm'
          ? 'text-xs'
          : 'text-[11px]';
    return (
      <p
        key={key}
        style={{ color }}
        className={`${sizeClass} ${isBold ? 'font-bold' : 'font-normal'} leading-relaxed`}
      >
        {node.text}
      </p>
    );
  }

  if (node.type === 'box' && Array.isArray(node.contents)) {
    const bg =
      typeof node.backgroundColor === 'string' ? node.backgroundColor : undefined;
    const children = node.contents.filter(
      (c): c is Record<string, unknown> => Boolean(c && typeof c === 'object')
    );
    return (
      <div
        key={key}
        style={bg ? { backgroundColor: bg } : undefined}
        className={
          bg ? 'rounded-[10px] p-2.5 space-y-1' : 'space-y-1'
        }
      >
        {children.map((child, idx) =>
          renderFlexBodyBlock(child, `${key}-${idx}`)
        )}
      </div>
    );
  }

  return null;
}

function renderFlexBubble(
  bubble: Record<string, unknown>,
  altText: string,
  opts: {
    compact?: boolean;
    onOpenPortfolio: () => void;
    onPostback: (label: string, data: string) => void;
    onOpenUri: (uri: string) => void;
  },
  keyPrefix = 'bubble'
) {
  const headerTexts: string[] = [];
  const footerTexts: string[] = [];
  const buttons: ExtractedFlexButton[] = [];

  if (bubble.header) extractFlexTexts(bubble.header, headerTexts);
  if (bubble.footer) extractFlexTexts(bubble.footer, footerTexts);
  extractFlexButtons(bubble, buttons);

  const uniqueHeader = Array.from(new Set(headerTexts));
  const uniqueFooterTexts = Array.from(new Set(footerTexts));

  const headerObj =
    bubble.header && typeof bubble.header === 'object'
      ? (bubble.header as Record<string, unknown>)
      : null;
  const headerBg =
    typeof headerObj?.backgroundColor === 'string'
      ? headerObj.backgroundColor
      : '#3A00F8';

  const bodyObj =
    bubble.body && typeof bubble.body === 'object'
      ? (bubble.body as Record<string, unknown>)
      : null;
  const bodyItems = Array.isArray(bodyObj?.contents)
    ? bodyObj.contents.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object')
      )
    : [];

  return (
    <div
      key={keyPrefix}
      className={`rounded-2xl border border-[#E5E7F5] bg-white shadow-sm overflow-hidden flex flex-col justify-between ${
        opts.compact ? 'w-[238px] shrink-0 snap-start' : 'w-full'
      }`}
    >
      <div>
        <div
          style={{ backgroundColor: headerBg }}
          className="px-3.5 py-3 text-white space-y-0.5"
        >
          <p className="text-[11px] font-bold text-[#FFF839] leading-snug">
            {uniqueHeader[0] || '1ST-EP'}
          </p>
          {uniqueHeader[1] && (
            <p className="text-sm font-bold text-white leading-snug">
              {uniqueHeader[1]}
            </p>
          )}
        </div>

        <div className="p-3.5 space-y-2">
          {bodyItems.length > 0 ? (
            bodyItems.map((item, i) =>
              renderFlexBodyBlock(item, `${keyPrefix}-body-${i}`)
            )
          ) : (
            <p className="text-xs text-[#52525B]">{altText}</p>
          )}
        </div>
      </div>

      <div className="px-3 pb-3 pt-1 space-y-1.5">
        {buttons.length > 0 ? (
          buttons.map((btn, idx) => (
            <button
              key={`${keyPrefix}-btn-${idx}`}
              type="button"
              onClick={() => {
                if (btn.type === 'postback' && btn.data) {
                  opts.onPostback(btn.displayText || btn.label, btn.data);
                } else if (btn.type === 'uri' && btn.uri) {
                  opts.onOpenUri(btn.uri);
                }
              }}
              className={`w-full inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                btn.style === 'primary'
                  ? 'bg-[#3A00F8] text-white hover:bg-[#2900CC]'
                  : 'bg-[#F4F5FB] border border-[#D3CFF4] text-[#18181B] hover:border-[#3A00F8] hover:text-[#3A00F8]'
              }`}
            >
              <span className="truncate">{btn.label}</span>
              {btn.type === 'uri' && <ExternalLink className="w-3 h-3 shrink-0" />}
            </button>
          ))
        ) : (
          <>
            {uniqueFooterTexts.length > 0 && (
              <p className="text-[10px] text-[#52525B] text-center border-t border-[#D3CFF4] pt-2 pb-0.5">
                {uniqueFooterTexts.join(' · ')}
              </p>
            )}
            <button
              type="button"
              onClick={opts.onOpenPortfolio}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#F4F5FB] border border-[#D3CFF4] px-3 py-2 text-xs font-semibold text-[#3A00F8] hover:border-[#3A00F8] hover:bg-[#ECEAF8] transition-colors cursor-pointer"
            >
              <span>เปิดคลัง Skill Proof</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function renderFlexPreview(
  flex: Record<string, unknown>,
  opts: {
    onOpenPortfolio: () => void;
    onPostback: (label: string, data: string) => void;
    onOpenUri: (uri: string) => void;
  }
) {
  const contents = (
    flex.type === 'flex' && flex.contents && typeof flex.contents === 'object'
      ? flex.contents
      : flex
  ) as Record<string, unknown>;

  const altText =
    typeof flex.altText === 'string'
      ? flex.altText
      : 'Verified Micro-Artifact';

  if (altText.includes('ขอความยินยอมการใช้ข้อมูลส่วนบุคคล (PDPA)')) {
    return (
      <div className="mt-1.5">
        <PdpaConsentFlexCard
          onAccept={() =>
            opts.onPostback('ยินยอมและดำเนินการต่อ', 'action=pdpa_accept')
          }
          onViewPolicy={() =>
            opts.onPostback('ดูนโยบาย PDPA', 'action=pdpa_policy')
          }
        />
      </div>
    );
  }

  if (altText.includes('1st-ep (SparkStep)')) {
    return (
      <div className="mt-1.5">
        <WelcomeIntroFlexCard
          onStartQuiz={() =>
            opts.onPostback(
              'เริ่มแบบทดสอบ ค้นหาสไตล์การเรียนรู้',
              'action=start_vark_quiz'
            )
          }
        />
      </div>
    );
  }

  if (contents.type === 'carousel' && Array.isArray(contents.contents)) {
    const bubbles = contents.contents.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object')
    );
    return (
      <div className="mt-1.5 flex gap-2.5 overflow-x-auto pb-1.5 snap-x">
        {bubbles.map((bubble, idx) =>
          renderFlexBubble(
            bubble,
            altText,
            { ...opts, compact: true },
            `carousel-${idx}`
          )
        )}
      </div>
    );
  }

  return (
    <div className="mt-1.5">
      {renderFlexBubble(contents, altText, opts, 'single')}
    </div>
  );
}

export function LineSimulatorDrawer({
  open,
  onClose,
  userHash,
  varkMode,
  isMock,
  onVarkUpdated,
  onUserDeleted,
}: LineSimulatorDrawerProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<SimulatorChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pushCalls, setPushCalls] = useState<number>(0);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const sync = () => {
      const stored = getSimulatorMessages();
      if (stored.length === 0) {
        const now = new Date().toISOString();
        const welcome: SimulatorChatMessage = {
          id: 'welcome_bot',
          sender: 'bot',
          type: 'text',
          text: 'สวัสดี! นี่คือเพื่อนคู่เรียน 1st-ep (SparkStep) บน LINE OA Simulator\nระบบใช้ Reply-Only 100% (Push = 0 = ฿0) กด Rich Menu ด้านล่างเพื่อลองสลับ VARK หรือจัดการข้อมูล PDPA ได้ทันที',
          timestamp: now,
        };
        const pdpaAlt =
          'ขอความยินยอมการใช้ข้อมูลส่วนบุคคล (PDPA) · 1st-ep (SparkStep)';
        const pdpaFlex: SimulatorChatMessage = {
          id: 'welcome_pdpa_flex',
          sender: 'bot',
          type: 'flex',
          text: pdpaAlt,
          flexMessage: {
            type: 'flex',
            altText: pdpaAlt,
            contents: { type: 'bubble' },
          },
          quickReplies: [
            { label: 'ยินยอมและไปต่อ', actionData: 'action=pdpa_accept' },
            { label: 'ดูนโยบาย PDPA', actionData: 'action=pdpa_policy' },
          ],
          timestamp: now,
        };
        setMessages([welcome, pdpaFlex]);
      } else {
        setMessages(stored);
      }
    };

    sync();
    return subscribeSimUpdates(() => {
      sync();
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    getHealth()
      .then((h) => {
        if (typeof h.pushCalls === 'number') {
          setPushCalls(h.pushCalls);
        }
      })
      .catch(() => {
        // Ignore transient offline health check in drawer
      });
    setTimeout(() => {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [open, messages.length]);

  const handleAction = async (
    label: string,
    payload: { action?: string; postbackData?: string; text?: string }
  ) => {
    if (busy) return;
    setBusy(true);
    setConfirmDelete(false);

    const userMsg: SimulatorChatMessage = {
      id: `u_${Date.now()}`,
      sender: 'user',
      type: payload.text ? 'text' : 'postback',
      text: label,
      timestamp: new Date().toISOString(),
    };
    appendSimulatorMessages([userMsg]);

    try {
      const res = await sendWebhookSim({
        userHash,
        ...payload,
      });

      if (typeof res.pushCalls === 'number') {
        setPushCalls(res.pushCalls);
      }

      if (res.replies && res.replies.length > 0) {
        appendSimulatorMessages(res.replies);
      }

      if (res.updatedVarkMode) {
        emitSimUpdate({ varkMode: res.updatedVarkMode });
        onVarkUpdated?.(res.updatedVarkMode);
      }

      if (res.deletedUser || res.deleted) {
        clearAllLocalData();
        onUserDeleted?.();
        onClose();
        router.push('/onboarding');
      }
    } catch (err) {
      appendSimulatorMessages([
        {
          id: `err_${Date.now()}`,
          sender: 'system',
          type: 'text',
          text:
            err instanceof Error
              ? `ไม่สามารถเชื่อมต่อ LINE Webhook: ${err.message}`
              : 'ไม่สามารถเชื่อมต่อ LINE Webhook ได้',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickReply = (qr: SimulatorQuickReply) => {
    if (qr.actionData === 'action=pdpa_delete') {
      setConfirmDelete(true);
      return;
    }
    handleAction(qr.label, { postbackData: qr.actionData });
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    setChatInput('');
    handleAction(trimmed, { text: trimmed });
  };

  if (!open) return null;

  // Find quickReplies on the latest bot turn (supports multi-message bot replies)
  const lastMsg = messages[messages.length - 1];
  let activeQuickReplies: SimulatorQuickReply[] = [];
  if (lastMsg?.sender === 'bot') {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const m = messages[i];
      if (m.sender !== 'bot') break;
      if (m.quickReplies && m.quickReplies.length > 0) {
        activeQuickReplies = m.quickReplies;
        break;
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="LINE OA Simulator"
    >
      <div className="w-full max-w-md h-dvh flex flex-col bg-[#EDF1F5] shadow-2xl border-x border-[#D4DAE2]">
        {/* LINE OA Top Bar */}
        <div className="bg-[#232A36] text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#06C755] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-bold truncate">SparkStep OA</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#06C755]/20 border border-[#06C755]/50 px-2 py-0.5 text-[10px] font-semibold text-[#5DF294]">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  {isMock ? 'Mock Mode' : 'Live LIFF'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 truncate">
                Reply-Only 100% (Push = {pushCalls} = ฿0)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด LINE Simulator"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active VARK Status Strip */}
        <div className="bg-[#FAF8F5] border-b border-[#E7E1D4] px-4 py-2 flex items-center justify-between text-xs">
          <span className="text-[#52525B] font-medium">โหมดปัจจุบัน:</span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/15 text-[#92400E] px-2.5 py-0.5 font-semibold">
            <Sparkles className="w-3 h-3 text-[#F59E0B]" />
            {VARK_LABELS[varkMode]}
          </span>
        </div>

        {/* Chat Timeline */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3">
          {messages.map((msg) => {
            if (msg.sender === 'system') {
              return (
                <div key={msg.id} className="flex justify-center">
                  <span className="rounded-full bg-black/10 px-3 py-1 text-[11px] text-[#3F3F46] text-center">
                    {msg.text}
                  </span>
                </div>
              );
            }

            const isUser = msg.sender === 'user';
            const flexAlt =
              msg.type === 'flex' &&
              msg.flexMessage &&
              typeof msg.flexMessage.altText === 'string'
                ? msg.flexMessage.altText
                : '';
            const isPdpaConsent = flexAlt.includes(
              'ขอความยินยอมการใช้ข้อมูลส่วนบุคคล (PDPA)'
            );
            const isWelcomeIntro =
              !isPdpaConsent && flexAlt.includes('1st-ep (SparkStep)');

            if (isPdpaConsent) {
              return (
                <div key={msg.id} className="flex flex-col items-start">
                  <div className="w-full max-w-[96%]">
                    <PdpaConsentFlexCard
                      onAccept={() =>
                        handleAction('ยินยอมและดำเนินการต่อ', {
                          postbackData: 'action=pdpa_accept',
                        })
                      }
                      onViewPolicy={() =>
                        handleAction('ดูนโยบาย PDPA', {
                          postbackData: 'action=pdpa_policy',
                        })
                      }
                    />
                  </div>
                </div>
              );
            }

            if (isWelcomeIntro) {
              return (
                <div key={msg.id} className="flex flex-col items-start">
                  <div className="w-full max-w-[96%]">
                    <WelcomeIntroFlexCard
                      onStartQuiz={() =>
                        handleAction('เริ่มแบบทดสอบ ค้นหาสไตล์การเรียนรู้', {
                          postbackData: 'action=start_vark_quiz',
                        })
                      }
                    />
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`${
                    msg.type === 'flex' ? 'w-full max-w-[95%]' : 'max-w-[85%]'
                  } rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line shadow-xs ${
                    isUser
                      ? 'bg-[#06C755] text-white rounded-br-sm'
                      : 'bg-white text-[#18181B] border border-[#E2E8F0] rounded-bl-sm'
                  }`}
                >
                  {msg.text && <p>{msg.text}</p>}
                  {msg.type === 'flex' &&
                    msg.flexMessage &&
                    renderFlexPreview(msg.flexMessage, {
                      onOpenPortfolio: () => {
                        onClose();
                        router.push('/portfolio');
                      },
                      onPostback: (label, data) => {
                        if (data === 'action=pdpa_delete') {
                          setConfirmDelete(true);
                          return;
                        }
                        handleAction(label, { postbackData: data });
                      },
                      onOpenUri: (uri) => {
                        try {
                          const parsed = new URL(uri);
                          if (
                            parsed.hostname === 'miniapp.line.me' ||
                            parsed.hostname === 'liff.line.me'
                          ) {
                            const parts = parsed.pathname.split('/').filter(Boolean);
                            const localPath = parts.length > 1
                              ? `/${parts.slice(1).join('/')}${parsed.search}`
                              : '/mission';
                            onClose();
                            router.push(localPath);
                            return;
                          }
                        } catch {
                          if (uri.startsWith('/')) {
                            onClose();
                            router.push(uri);
                            return;
                          }
                        }
                        window.open(uri, '_blank', 'noopener,noreferrer');
                      },
                    })}
                </div>
              </div>
            );
          })}

          {busy && (
            <div className="flex items-start">
              <div className="rounded-2xl rounded-bl-sm bg-white border border-[#E2E8F0] px-3.5 py-2.5 text-xs text-[#52525B] flex items-center gap-2 shadow-xs">
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#06C755] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#06C755] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#06C755] animate-bounce" />
                </span>
                <span>กำลังค้นข้อมูลจริงและสร้างบทเรียน...</span>
              </div>
            </div>
          )}

          {/* Quick Replies */}
          {activeQuickReplies.length > 0 && !busy && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeQuickReplies.map((qr) => (
                <button
                  key={qr.actionData}
                  type="button"
                  onClick={() => handleQuickReply(qr)}
                  className="rounded-full bg-white border border-[#06C755] px-3 py-1.5 text-xs font-semibold text-[#05A847] hover:bg-[#06C755] hover:text-white transition-colors shadow-xs cursor-pointer"
                >
                  {qr.label}
                </button>
              ))}
            </div>
          )}

          {/* PDPA Art.33 Delete Confirmation inside Simulator */}
          {confirmDelete && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 space-y-2.5">
              <div className="flex items-start gap-2 text-red-800">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold">ยืนยันการลบข้อมูลทันที (PDPA มาตรา 33)</p>
                  <p className="text-red-700 mt-0.5">
                    โปรไฟล์ VARK และ Skill Proof ทั้งหมดใน D1 และเบราว์เซอร์จะถูกลบถาวร
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleAction('ยืนยันลบข้อมูลทั้งหมด', {
                      postbackData: 'action=pdpa_delete',
                    })
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ลบข้อมูลทันที</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-xl bg-white border border-red-200 px-3 py-2 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Text Input */}
        <form
          onSubmit={handleSendText}
          className="bg-white border-t border-[#D8E0E8] px-3 py-2 flex items-center gap-2"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="พิมพ์คุยกับ SparkStep (Reply-Only)..."
            className="flex-1 rounded-full bg-[#F4F6F8] px-3.5 py-2 text-xs text-[#18181B] placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#06C755]/40"
          />
          <button
            type="submit"
            disabled={busy || !chatInput.trim()}
            aria-label="ส่งข้อความ"
            className="w-8 h-8 rounded-full bg-[#06C755] text-white flex items-center justify-center disabled:opacity-40 hover:bg-[#05A847] transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* LINE OA Rich Menu (4-tile grid) */}
        <div className="bg-[#FAF8F5] border-t border-[#E7E1D4] p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#71717A] px-1 mb-1.5">
            LINE Rich Menu (4 ปุ่มหลัก)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                handleAction('เริ่มภารกิจ 3 นาที', {
                  postbackData: 'action=start_mission',
                });
                onClose();
                router.push('/');
              }}
              className="flex items-center gap-2 rounded-xl border border-[#E7E1D4] bg-white px-3 py-2.5 text-left hover:border-[#06C755] transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-[#06C755]/12 text-[#06C755] flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#18181B] truncate">
                  เริ่มภารกิจ 3 นาที
                </p>
                <p className="text-[10px] text-[#71717A] truncate">เปิดหน้าหลัก</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                handleAction('คลัง Skill Proof', {
                  postbackData: 'action=open_portfolio',
                });
                onClose();
                router.push('/portfolio');
              }}
              className="flex items-center gap-2 rounded-xl border border-[#E7E1D4] bg-white px-3 py-2.5 text-left hover:border-[#F59E0B] transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-[#F59E0B]/15 text-[#D97706] flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#18181B] truncate">
                  คลัง Skill Proof
                </p>
                <p className="text-[10px] text-[#71717A] truncate">
                  ดูการ์ดผลงาน
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                handleAction('เปลี่ยนโหมด VARK', {
                  postbackData: 'action=vark_menu',
                })
              }
              className="flex items-center gap-2 rounded-xl border border-[#E7E1D4] bg-white px-3 py-2.5 text-left hover:border-[#06C755] transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-[#18181B]/8 text-[#18181B] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#18181B] truncate">
                  เปลี่ยนโหมด VARK
                </p>
                <p className="text-[10px] text-[#71717A] truncate">
                  Quick Reply V/A/R/K
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                handleAction('จัดการข้อมูล & PDPA', {
                  postbackData: 'action=pdpa_menu',
                })
              }
              className="flex items-center gap-2 rounded-xl border border-[#E7E1D4] bg-white px-3 py-2.5 text-left hover:border-red-400 transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#18181B] truncate">
                  จัดการข้อมูล & PDPA
                </p>
                <p className="text-[10px] text-[#71717A] truncate">
                  มาตรา 19 & 33
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
