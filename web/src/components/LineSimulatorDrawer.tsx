'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Award,
  Compass,
  ExternalLink,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  SimulatorChatMessage,
  SimulatorQuickReply,
  VarkMode,
} from '@/lib/api';
import { displaySummary, sendWebhookSim } from '@/lib/api';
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
  V: 'สายดูภาพ',
  A: 'สายฟังเล่า',
  R: 'สายอ่านสรุป',
  K: 'สายลองทำจริง',
};

// Both must match the altText written by worker/src/flexMessages.ts.
const PDPA_ALT_MARKER = 'ขอความยินยอมการใช้ข้อมูลส่วนบุคคล (PDPA)';
const WELCOME_ALT_MARKER = 'เครื่องมือเรียนรู้สั้น ๆ ใน 3 นาที';

const MENU_BUTTON =
  'pressable flex min-h-[48px] items-center gap-2 rounded-[14px] border border-line-strong bg-white px-3 py-2 text-left text-sm font-semibold leading-snug text-ink hover:border-brand cursor-pointer';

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
    out.push(displaySummary(obj.text));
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
        label: typeof action.label === 'string' ? displaySummary(action.label) : 'เลือก',
        data: action.data,
        displayText:
          typeof action.displayText === 'string' ? action.displayText : undefined,
        style,
      });
    } else if (action.type === 'uri' && typeof action.uri === 'string') {
      out.push({
        type: 'uri',
        label:
          typeof action.label === 'string' ? displaySummary(action.label) : 'เปิดลิงก์',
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
    return <hr key={key} className="my-1 border-line" />;
  }

  if (node.type === 'text' && typeof node.text === 'string') {
    const color = typeof node.color === 'string' ? node.color : undefined;
    const isBold = node.weight === 'bold';
    const sizeClass =
      node.size === 'xxs'
        ? 'text-xs'
        : node.size === 'sm'
          ? 'text-[15px]'
          : 'text-sm';
    return (
      <p
        key={key}
        style={color ? { color } : undefined}
        className={`${sizeClass} ${isBold ? 'font-bold' : 'font-normal'} break-words leading-relaxed text-ink`}
      >
        {displaySummary(node.text)}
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
        className={bg ? 'space-y-1 rounded-[14px] p-2.5' : 'space-y-1'}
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
      : undefined;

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
      className={`flex flex-col justify-between overflow-hidden rounded-[20px] border border-line bg-white ${
        opts.compact ? 'w-[250px] shrink-0 snap-start' : 'w-full'
      }`}
    >
      <div>
        <div
          style={headerBg ? { backgroundColor: headerBg } : undefined}
          className="space-y-0.5 bg-brand px-3.5 py-3 text-white"
        >
          <p className="text-xs font-bold leading-snug text-accent">
            {uniqueHeader[0] || '1st-ep'}
          </p>
          {uniqueHeader[1] && (
            <p className="break-words text-base font-bold leading-snug">
              {uniqueHeader[1]}
            </p>
          )}
        </div>

        <div className="space-y-2 p-3.5">
          {bodyItems.length > 0 ? (
            bodyItems.map((item, i) =>
              renderFlexBodyBlock(item, `${keyPrefix}-body-${i}`)
            )
          ) : (
            <p className="break-words text-sm leading-relaxed text-ink">{altText}</p>
          )}
        </div>
      </div>

      <div className="space-y-2 px-3 pb-3 pt-1">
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
              className={`pressable inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-[14px] px-3 py-2 text-[15px] font-semibold leading-snug cursor-pointer ${
                btn.style === 'primary'
                  ? 'bg-brand text-white hover:bg-brand-strong'
                  : 'border-[1.5px] border-brand-soft-line bg-white text-brand hover:bg-brand-tint'
              }`}
            >
              <span className="min-w-0 break-words">{btn.label}</span>
              {btn.type === 'uri' && (
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          ))
        ) : (
          <>
            {uniqueFooterTexts.length > 0 && (
              <p className="border-t border-line pb-0.5 pt-2 text-center text-xs text-muted-strong">
                {uniqueFooterTexts.join(' · ')}
              </p>
            )}
            <button
              type="button"
              onClick={opts.onOpenPortfolio}
              className="pressable inline-flex min-h-[48px] w-full items-center justify-center rounded-[14px] border-[1.5px] border-brand-soft-line bg-white px-3 py-2 text-[15px] font-semibold text-brand hover:bg-brand-tint cursor-pointer"
            >
              เปิดคลังผลงาน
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
      ? displaySummary(flex.altText)
      : 'บันทึกการเรียนรู้';

  if (contents.type === 'carousel' && Array.isArray(contents.contents)) {
    const bubbles = contents.contents.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object')
    );
    return (
      <div className="flex snap-x gap-2.5 overflow-x-auto pb-1.5">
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

  return renderFlexBubble(contents, altText, opts, 'single');
}

export function LineSimulatorDrawer({
  open,
  onClose,
  userHash,
  varkMode,
  onVarkUpdated,
  onUserDeleted,
}: LineSimulatorDrawerProps) {
  const router = useRouter();
  const [messages, setMessages] = useState<SimulatorChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  // showModal keeps focus inside, closes on Escape and returns focus afterwards.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const sync = () => {
      const stored = getSimulatorMessages();
      if (stored.length === 0) {
        const now = new Date().toISOString();
        const welcome: SimulatorChatMessage = {
          id: 'welcome_bot',
          sender: 'bot',
          type: 'text',
          text: 'สวัสดี นี่คือ 1st-ep\nพิมพ์เรื่องที่อยากเรียน หรือเลือกจากเมนูด้านล่างได้เลย',
          timestamp: now,
        };
        const pdpaAlt = `${PDPA_ALT_MARKER} · 1st-ep`;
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
            { label: 'อ่านนโยบาย', actionData: 'action=pdpa_policy' },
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
    const timer = setTimeout(() => {
      const reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      scrollEndRef.current?.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [open, messages.length, confirmDelete]);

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
      console.error('Simulated chat request failed', err);
      appendSimulatorMessages([
        {
          id: `err_${Date.now()}`,
          sender: 'system',
          type: 'text',
          text: 'ยังส่งข้อความไม่ได้ ลองอีกครั้งนะ',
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
    if (!trimmed || busy) return;
    setChatInput('');
    handleAction(trimmed, { text: trimmed });
  };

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

  // Keep display utilities off <dialog>: flex or grid would show it while closed.
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="line-sim-title"
      aria-describedby="line-sim-note"
      onClose={() => {
        setConfirmDelete(false);
        onClose();
      }}
      className="mx-auto my-0 h-dvh max-h-none w-full max-w-md bg-surface-2 p-0 text-ink backdrop:bg-black/50"
    >
      {open && (
        <div className="flex h-full flex-col">
          <header className="on-brand flex items-center justify-between gap-2 bg-brand pb-2 pl-4 pr-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-white">
            <div className="min-w-0">
              <h2 id="line-sim-title" className="text-xl font-bold leading-snug">
                1st-ep
              </h2>
              <p id="line-sim-note" className="text-[13px] leading-relaxed">
                แชทจำลอง ใช้แทน LINE จริงตอนทดลอง
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดแชทจำลอง"
              className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] hover:bg-brand-strong cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          <p className="border-b border-line bg-white px-4 py-1.5 text-[13px] leading-relaxed text-muted-strong">
            วิธีเรียนตอนนี้{' '}
            <span className="font-bold text-ink">{VARK_LABELS[varkMode]}</span>
          </p>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3.5 py-4">
            <div role="log" aria-label="ข้อความในแชท" className="space-y-3">
              {messages.map((msg) => {
                if (msg.sender === 'system') {
                  return (
                    <p
                      key={msg.id}
                      className="px-4 text-center text-[13px] leading-relaxed text-muted-strong"
                    >
                      {msg.text}
                    </p>
                  );
                }

                const isUser = msg.sender === 'user';
                const flexAlt =
                  msg.type === 'flex' &&
                  msg.flexMessage &&
                  typeof msg.flexMessage.altText === 'string'
                    ? msg.flexMessage.altText
                    : '';

                if (flexAlt.includes(PDPA_ALT_MARKER)) {
                  return (
                    <PdpaConsentFlexCard
                      key={msg.id}
                      onAccept={() =>
                        handleAction('ยินยอมและไปต่อ', {
                          postbackData: 'action=pdpa_accept',
                        })
                      }
                      onViewPolicy={() =>
                        handleAction('อ่านนโยบายความเป็นส่วนตัว', {
                          postbackData: 'action=pdpa_policy',
                        })
                      }
                    />
                  );
                }

                if (flexAlt.includes(WELCOME_ALT_MARKER)) {
                  return (
                    <WelcomeIntroFlexCard
                      key={msg.id}
                      onStartQuiz={() =>
                        handleAction('หาสไตล์การเรียนของฉัน', {
                          postbackData: 'action=start_vark_quiz',
                        })
                      }
                    />
                  );
                }

                // LINE uses the alt text only in notifications, so the card stands alone.
                if (msg.type === 'flex' && msg.flexMessage) {
                  return (
                    <div key={msg.id}>
                      {renderFlexPreview(msg.flexMessage, {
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
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <p
                      className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed text-ink ${
                        isUser
                          ? 'rounded-br-sm bg-line-green'
                          : 'rounded-bl-sm border border-line bg-white'
                      }`}
                    >
                      {displaySummary(msg.text ?? '')}
                    </p>
                  </div>
                );
              })}

              {busy && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-line bg-white px-3.5 py-2.5 text-[15px] text-muted-strong">
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      <span className="h-1.5 w-1.5 rounded-full bg-muted motion-safe:animate-bounce" style={{ animationDelay: '-0.3s' }} />
                      <span className="h-1.5 w-1.5 rounded-full bg-muted motion-safe:animate-bounce" style={{ animationDelay: '-0.15s' }} />
                      <span className="h-1.5 w-1.5 rounded-full bg-muted motion-safe:animate-bounce" />
                    </span>
                    <span>กำลังตอบ รอสักครู่นะ</span>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Replies */}
            {activeQuickReplies.length > 0 && !busy && (
              <div className="flex flex-wrap gap-2 pt-1">
                {activeQuickReplies.map((qr) => (
                  <button
                    key={qr.actionData}
                    type="button"
                    onClick={() => handleQuickReply(qr)}
                    className="pressable min-h-11 min-w-11 rounded-[14px] border border-line-green-strong bg-white px-3.5 py-2 text-sm font-semibold text-ink hover:bg-line-green cursor-pointer"
                  >
                    {qr.label}
                  </button>
                ))}
              </div>
            )}

            {confirmDelete && (
              <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
                <div role="alert" className="text-[15px] leading-relaxed text-rose-900">
                  <p className="font-bold">ลบข้อมูลทั้งหมดไหม</p>
                  <p className="mt-0.5">
                    ความคืบหน้า สรุป และการตั้งค่าของคุณจะหายไปถาวร กู้คืนไม่ได้
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="pressable min-h-[48px] flex-1 rounded-[14px] border border-rose-200 bg-white px-3 py-2 text-[15px] font-bold text-ink cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleAction('ลบข้อมูลทั้งหมด', {
                        postbackData: 'action=pdpa_delete',
                      })
                    }
                    className="pressable inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-[14px] bg-rose-700 px-3 py-2 text-[15px] font-bold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>ลบถาวร</span>
                  </button>
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          <form
            onSubmit={handleSendText}
            className="flex items-center gap-2 border-t border-line bg-white px-3 py-2"
          >
            <label htmlFor="line-sim-input" className="sr-only">
              ข้อความถึง 1st-ep
            </label>
            <input
              id="line-sim-input"
              type="text"
              autoComplete="off"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="พิมพ์เรื่องที่อยากเรียน"
              className="min-h-11 min-w-0 flex-1 rounded-[14px] border border-muted bg-white px-3.5 text-base text-ink placeholder:text-muted-strong focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-brand"
            />
            <button
              type="submit"
              disabled={busy || !chatInput.trim()}
              aria-label="ส่งข้อความ"
              className="pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-line-green text-ink hover:bg-line-green-strong cursor-pointer disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted-strong"
            >
              <Send className="h-5 w-5" aria-hidden="true" />
            </button>
          </form>

          <nav
            aria-label="เมนูแชท"
            className="grid grid-cols-2 gap-2 border-t border-line bg-surface-2 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2"
          >
            <button
              type="button"
              onClick={() => {
                handleAction('เลือกเรื่อง', {
                  postbackData: 'action=start_mission',
                });
                onClose();
                router.push('/');
              }}
              className={MENU_BUTTON}
            >
              <Compass className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <span>เลือกเรื่อง</span>
            </button>

            <button
              type="button"
              onClick={() => {
                handleAction('คลังผลงาน', {
                  postbackData: 'action=open_portfolio',
                });
                onClose();
                router.push('/portfolio');
              }}
              className={MENU_BUTTON}
            >
              <Award className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <span>คลังผลงาน</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleAction('เปลี่ยนวิธีเรียน', {
                  postbackData: 'action=vark_menu',
                })
              }
              className={MENU_BUTTON}
            >
              <SlidersHorizontal className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <span>เปลี่ยนวิธีเรียน</span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleAction('จัดการข้อมูลของฉัน', {
                  postbackData: 'action=pdpa_menu',
                })
              }
              className={MENU_BUTTON}
            >
              <ShieldCheck className="h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <span>จัดการข้อมูลของฉัน</span>
            </button>
          </nav>
        </div>
      )}
    </dialog>
  );
}
