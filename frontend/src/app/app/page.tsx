"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChefHat,
  History,
  MessageSquarePlus,
  Mic,
  MicOff,
  Radio,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api, API_BASE, getStoredToken, streamGenieChat } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatAllergenList, formatDiet } from "@/lib/format";
import type { ChatMessage, Conversation, ToolTraceEntry } from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { CartPanel } from "@/components/CartPanel";
import { ToolTracePanel } from "@/components/ToolTracePanel";

const QUICK_CHIPS = [
  "Preview order",
  "Make it two",
  "Show my cart",
  "My usual",
  "Track latest order",
];

function isConfirmationPrompt(content: string): boolean {
  const lower = content.toLowerCase();
  return (
    (lower.includes("confirm") && (lower.includes("place") || lower.includes("order"))) ||
    lower.includes("second confirmation") ||
    lower.includes("additional confirmation") ||
    lower.includes("reply \"yes") ||
    lower.includes("reply “yes")
  );
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getTimeOfDayPrompts(): { label: string; prompts: string[] } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) {
    return {
      label: "Morning picks",
      prompts: [
        "Quick South Indian breakfast under ₹250",
        "Light veg morning meal that arrives in 30 minutes",
        "Kuch mild aur healthy breakfast batao",
        "What are my usual favourites?",
      ],
    };
  }
  if (hour >= 11 && hour < 16) {
    return {
      label: "Lunchtime picks",
      prompts: [
        "Order something spicy under ₹300 that arrives in 30 minutes",
        "Find me a light Jain lunch without peanuts",
        "High-protein healthy lunch bowl under ₹400",
        "What are my usual favourites?",
      ],
    };
  }
  if (hour >= 16 && hour < 19) {
    return {
      label: "Evening snacks",
      prompts: [
        "Spicy street food snacks under ₹200",
        "Kuch teekha evening snack 250 ke andar",
        "Sweet dessert under ₹200 delivered fast",
        "What are my usual favourites?",
      ],
    };
  }
  return {
    label: "Dinner picks",
    prompts: [
      "Order something spicy under ₹300 that arrives in 30 minutes",
      "Show vegetarian dinner options under ₹350",
      "Comfort North Indian dinner without peanuts",
      "What are my usual favourites?",
    ],
  };
}

function renderInlineTokens(text: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, j) => {
    if (tok.startsWith("**") && tok.endsWith("**")) {
      return (
        <strong key={j} className="font-semibold text-ink">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`")) {
      return (
        <code
          key={j}
          className="rounded border border-line bg-canvas px-1 py-0.5 font-mono text-[11px] text-ink"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={j}>{tok}</React.Fragment>;
  });
}

function renderRichText(content: string) {
  // Minimal safe markdown renderer for headings, bullets, bold, and inline code (zero dangerouslySetInnerHTML)
  const lines = content.split("\n");
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-1.5" />;

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      return (
        <p key={i} className={`${i > 0 ? "mt-2.5" : ""} text-sm font-semibold text-ink`}>
          {renderInlineTokens(headingMatch[1])}
        </p>
      );
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      return (
        <div key={i} className="mt-1 flex items-start gap-2 pl-1">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
          <p className="min-w-0 flex-1">{renderInlineTokens(bulletMatch[1])}</p>
        </div>
      );
    }

    return (
      <p key={i} className={i > 0 ? "mt-1" : ""}>
        {renderInlineTokens(line)}
      </p>
    );
  });
}

export default function GenieDashboardPage() {
  const { user, cart, loading, refreshCart } = useAuth();
  const router = useRouter();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [liveTools, setLiveTools] = useState<ToolTraceEntry[]>([]);
  const [liveReply, setLiveReply] = useState("");
  const [liveOrderConnected, setLiveOrderConnected] = useState(false);
  const [orderBanner, setOrderBanner] = useState<{ orderId: string; text: string } | null>(null);
  const [mobileChatsOpen, setMobileChatsOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [llmStatus, setLlmStatus] = useState<{
    genie_provider: string;
    active_model: string | null;
    live_llm_active: boolean;
  } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const starterGroup = useMemo(() => getTimeOfDayPrompts(), []);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setVoiceSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setLlmStatus({
            genie_provider: d.genie_provider,
            active_model: d.active_model ?? null,
            live_llm_active: Boolean(d.live_llm_active),
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  // G3: Push live order status updates directly into the Genie chat via SSE
  useEffect(() => {
    if (!user) return;
    const token = getStoredToken();
    if (!token) return;

    const es = new EventSource(
      `${API_BASE}/api/orders/events/stream?token=${encodeURIComponent(token)}`
    );
    es.addEventListener("connected", () => setLiveOrderConnected(true));
    es.addEventListener("order_status", (e) => {
      try {
        const data = JSON.parse(e.data) as {
          order_id?: string;
          status?: string;
          message?: string;
        };
        const orderId = data.order_id || "order";
        const statusLabel = (data.status || "UPDATED").replaceAll("_", " ");
        const text = data.message || `Order ${orderId} is now ${statusLabel}.`;

        setOrderBanner({ orderId, text });
        setMessages((prev) => [
          ...prev,
          {
            id: `live-ord-${orderId}-${data.status || Date.now()}-${Date.now()}`,
            role: "system",
            content: text,
            meta: { order_id: orderId, status: data.status },
            created_at: new Date().toISOString(),
          },
        ]);
        window.setTimeout(() => {
          setOrderBanner((cur) => (cur?.text === text ? null : cur));
        }, 7000);
      } catch {
        // ignore malformed event payload
      }
    });
    es.onerror = () => setLiveOrderConnected(false);

    return () => {
      es.close();
      setLiveOrderConnected(false);
    };
  }, [user]);

  const loadConversations = useCallback(async () => {
    try {
      const list = await api.listConversations();
      setConversations(list);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (user) loadConversations();
  }, [user, loadConversations]);

  const openConversation = async (id: string) => {
    setActiveConvId(id);
    setMobileChatsOpen(false);
    try {
      const msgs = await api.getMessages(id);
      setMessages(msgs);
    } catch {
      setMessages([]);
    }
  };

  const startNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setLiveReply("");
    setLiveTools([]);
    setStatusText(null);
    setMobileChatsOpen(false);
  };

  const handleDeleteConv = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.deleteConversation(id);
      if (activeConvId === id) startNewChat();
      await loadConversations();
    } catch {
      // ignore
    }
  };

  const toggleVoiceInput = () => {
    if (sending) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, liveReply, liveTools, statusText]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setInput("");
    setSending(true);
    setStatusText("Finding the best options...");
    setLiveTools([]);
    setLiveReply("");

    const optimisticUser: ChatMessage = {
      id: `tmp-${Date.now()}`,
      role: "user",
      content,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);

    let finalConvId = activeConvId;

    await streamGenieChat(content, activeConvId, {
      onConversation: (cid) => {
        finalConvId = cid;
        setActiveConvId(cid);
      },
      onStatus: (label) => setStatusText(label),
      onToolCall: (entry) => {
        setStatusText(entry.summary);
        setLiveTools((prev) => [...prev, entry]);
      },
      onToken: (chunk) => {
        setStatusText(null);
        setLiveReply((prev) => prev + chunk);
      },
      onDone: (payload) => {
        setMessages((prev) => [
          ...prev,
          {
            id: payload.message_id,
            role: "assistant",
            content: payload.reply,
            tool_calls: payload.tool_trace,
            meta: payload.meta,
            created_at: new Date().toISOString(),
          },
        ]);
        setLiveReply("");
        setLiveTools([]);
        setStatusText(null);
        setSending(false);
        if (payload.conversation_id) finalConvId = payload.conversation_id;
        setActiveConvId(finalConvId);
        refreshCart();
        loadConversations();
      },
      onError: (msg) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            content: `Sorry, something went wrong: ${msg}`,
            created_at: new Date().toISOString(),
          },
        ]);
        setLiveReply("");
        setLiveTools([]);
        setStatusText(null);
        setSending(false);
      },
    });
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-muted">
        Loading Genie...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />

      {mobileChatsOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="flex-1 bg-ink/40"
            onClick={() => setMobileChatsOpen(false)}
          />
          <div className="flex w-72 max-w-[82vw] flex-col border-l border-line bg-surface p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold text-ink">Recent Chats</span>
              <button
                type="button"
                onClick={() => setMobileChatsOpen(false)}
                className="rounded-lg p-1 text-ink-muted hover:text-ink"
                aria-label="Close chats"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={startNewChat}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-3 py-2.5 text-xs font-semibold text-brand"
            >
              <MessageSquarePlus className="h-4 w-4" />
              New order chat
            </button>
            <div className="flex-1 space-y-1 overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="px-2 py-4 text-xs text-ink-subtle">No previous conversations yet.</p>
              ) : (
                conversations.map((c) => {
                  const active = c.id === activeConvId;
                  return (
                    <div
                      key={c.id}
                      onClick={() => openConversation(c.id)}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                        active
                          ? "bg-brand-soft font-semibold text-brand"
                          : "text-ink-muted hover:bg-canvas hover:text-ink"
                      }`}
                    >
                      <span className="truncate">{c.title}</span>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteConv(c.id, e)}
                        className="shrink-0 text-ink-subtle hover:text-nonveg"
                        aria-label="Delete conversation"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        {/* Left Sidebar — Conversations */}
        <aside className="hidden flex-col rounded-2xl border border-line bg-surface p-3 shadow-soft lg:sticky lg:top-20 lg:col-span-3 lg:flex lg:max-h-[calc(100vh-6rem)] xl:col-span-2">
          <button
            type="button"
            onClick={startNewChat}
            className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-brand-border bg-brand-soft px-3 py-2.5 text-xs font-semibold text-brand transition hover:bg-brand hover:text-white"
          >
            <MessageSquarePlus className="h-4 w-4" />
            New order chat
          </button>

          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
            Recent Chats
          </p>
          <div className="flex-1 space-y-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="px-2 py-4 text-xs text-ink-subtle">No previous conversations yet.</p>
            ) : (
              conversations.map((c) => {
                const active = c.id === activeConvId;
                return (
                  <div
                    key={c.id}
                    onClick={() => openConversation(c.id)}
                    className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                      active ? "bg-brand-soft font-semibold text-brand" : "text-ink-muted hover:bg-canvas hover:text-ink"
                    }`}
                  >
                    <span className="truncate">{c.title}</span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteConv(c.id, e)}
                      className="hidden shrink-0 text-ink-subtle hover:text-nonveg group-hover:block"
                      aria-label="Delete conversation"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-3 rounded-xl border border-line bg-canvas p-3 text-[11px] text-ink-muted">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-ink">
                <ShieldCheck className="h-3.5 w-3.5 text-veg" />
                Active Safeguards
              </div>
              <Link href="/profile" className="text-[10px] font-bold text-brand hover:underline">
                Edit
              </Link>
            </div>
            <p className="mt-1.5">
              Diet: <span className="font-semibold text-ink">{formatDiet(user.diet)}</span>
            </p>
            <p className="mt-0.5">
              Allergens:{" "}
              <span className="font-semibold text-ink">
                {user.allergens.length ? formatAllergenList(user.allergens) : "None"}
              </span>
            </p>
            <p className="mt-0.5">
              Budget: <span className="font-semibold text-ink">₹{user.default_budget}</span>
            </p>
          </div>
        </aside>

        {/* Center — Streaming Chat */}
        <section className="flex min-h-[68vh] min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft lg:col-span-6 lg:max-h-[calc(100vh-6rem)] xl:col-span-7">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-sm font-semibold text-ink">Genie Assistant</h1>
                  {llmStatus && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {llmStatus.live_llm_active ? "Online" : "Ready"}
                    </span>
                  )}
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-ink-subtle">
                  <span className="truncate">Your food assistant · {user.city}</span>
                  {liveOrderConnected && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-emerald-700">
                      <Radio className="h-3 w-3" />
                      Live tracking
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileChatsOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                aria-label="Recent chats"
              >
                <History className="h-3.5 w-3.5" />
                Chats
              </button>
              <button
                type="button"
                onClick={startNewChat}
                className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
              >
                New
              </button>
            </div>
          </div>

          {orderBanner && (
            <div className="flex items-center justify-between gap-3 border-b border-brand-border bg-brand-soft px-4 py-2 text-xs text-brand">
              <div className="flex min-w-0 items-center gap-2 font-medium">
                <Radio className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{orderBanner.text}</span>
              </div>
              <Link
                href={`/orders?highlight=${encodeURIComponent(orderBanner.orderId)}`}
                className="shrink-0 font-semibold underline hover:text-brand-hover"
              >
                Track
              </Link>
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
            {messages.length === 0 && !sending ? (
              <div className="mx-auto flex max-w-lg flex-col items-center justify-center py-10 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                  <ChefHat className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-bold text-ink">
                  What are you craving, {user.name.split(" ")[0]}?
                </h2>
                <p className="mt-1.5 text-sm text-ink-muted">
                  I’ll discover open restaurants in {user.city}, check your dietary & allergy rules,
                  and ask for explicit confirmation before placing any order.
                </p>
                <p className="mt-5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                  {starterGroup.label}
                </p>
                <div className="mt-2 grid w-full gap-2 sm:grid-cols-2">
                  {starterGroup.prompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sendMessage(p)}
                      className="rounded-xl border border-line bg-canvas px-3.5 py-3 text-left text-xs font-medium text-ink transition hover:border-brand-border hover:bg-brand-soft/50"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((m) => {
                  if (m.role === "system") {
                    const orderId =
                      typeof m.meta?.order_id === "string" ? m.meta.order_id : null;
                    return (
                      <div key={m.id} className="flex justify-center">
                        <div className="inline-flex max-w-[92%] items-center gap-2 rounded-2xl border border-brand-border bg-brand-soft/70 px-3.5 py-2 text-xs font-medium text-ink">
                          <Radio className="h-3.5 w-3.5 shrink-0 text-brand" />
                          <span>{m.content}</span>
                          {orderId && (
                            <Link
                              href={`/orders?highlight=${encodeURIComponent(orderId)}`}
                              className="shrink-0 font-semibold text-brand hover:underline"
                            >
                              View
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  }

                  const isLastAssistant =
                    !sending &&
                    m.role === "assistant" &&
                    m.id === messages[messages.length - 1]?.id;
                  const showConfirmButtons = isLastAssistant && isConfirmationPrompt(m.content);

                  return (
                    <div
                      key={m.id}
                      className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div className={`max-w-[88%] ${m.role === "user" ? "" : "w-full max-w-[92%]"}`}>
                        {m.role === "assistant" && m.tool_calls && m.tool_calls.length > 0 && (
                          <ToolTracePanel tools={m.tool_calls} />
                        )}
                        <div
                          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                            m.role === "user"
                              ? "rounded-tr-sm bg-ink text-white shadow-soft"
                              : "rounded-tl-sm border border-line bg-canvas/80 text-ink"
                          }`}
                        >
                          {m.role === "user" ? m.content : renderRichText(m.content)}
                        </div>

                        {showConfirmButtons && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => sendMessage("Yes, confirm and place the order")}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-white shadow-soft transition hover:bg-brand-hover"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Yes, confirm & place
                            </button>
                            <button
                              type="button"
                              onClick={() => sendMessage("No, keep it in my cart for now")}
                              className="rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink-muted transition hover:border-line-strong hover:text-ink"
                            >
                              No, keep in cart
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="flex justify-start">
                    <div className="w-full max-w-[92%]">
                      {liveTools.length > 0 && <ToolTracePanel tools={liveTools} />}
                      <div className="rounded-2xl rounded-tl-sm border border-line bg-canvas/80 px-4 py-3 text-sm text-ink">
                        {liveReply ? (
                          renderRichText(liveReply)
                        ) : (
                          <div className="flex items-center gap-2 text-xs text-ink-muted">
                            <span className="inline-flex gap-1">
                              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-brand" />
                              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-brand" />
                              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-brand" />
                            </span>
                            <span>{statusText || "Thinking..."}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* Quick-action follow-up chips */}
          {messages.length > 0 && !sending && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-line bg-canvas/60 px-3 py-2 sm:px-4">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendMessage(chip)}
                  className="shrink-0 rounded-full border border-line bg-surface px-3 py-1 text-[11px] font-semibold text-ink-muted transition hover:border-brand-border hover:bg-brand-soft hover:text-brand"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="border-t border-line bg-surface p-3 sm:p-4"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-line-strong bg-surface px-3 py-1.5 shadow-soft focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/10">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
                placeholder={
                  listening
                    ? "Listening... speak your order"
                    : "Ask Genie — e.g. spicy veg under ₹300"
                }
                className="flex-1 bg-transparent py-2 text-sm text-ink outline-none placeholder:text-ink-subtle"
              />
              {voiceSupported && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={sending}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
                    listening
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-canvas text-ink-muted hover:text-ink"
                  }`}
                  aria-label={listening ? "Stop voice input" : "Start voice input"}
                  title={listening ? "Stop listening" : "Voice order (en-IN)"}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white transition hover:bg-brand-hover disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </section>

        {/* Right Panel — Synchronized Cart (desktop) */}
        <div className="hidden min-w-0 lg:sticky lg:top-20 lg:col-span-3 lg:block lg:max-h-[calc(100vh-6rem)]">
          <CartPanel
            onOrderPlaced={(orderId) => {
              if (!liveOrderConnected) {
                setMessages((prev) => [
                  ...prev,
                  {
                    id: `placed-${orderId}-${Date.now()}`,
                    role: "system",
                    content: `Order ${orderId} placed! Live status updates will appear right here.`,
                    meta: { order_id: orderId, status: "PLACED" },
                    created_at: new Date().toISOString(),
                  },
                ]);
              }
            }}
          />
        </div>
      </div>

      {/* Mobile Floating Cart Pill & Drawer */}
      {cart && cart.item_count > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-30 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-ink px-5 py-3.5 text-sm font-bold text-white shadow-elevated"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-amber-300" />
              {cart.item_count} item{cart.item_count > 1 ? "s" : ""} · ₹{cart.total.toFixed(0)}
            </span>
            <span className="text-amber-300">Open cart →</span>
          </button>
        </div>
      )}

      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
          <div className="flex-1 bg-ink/50" onClick={() => setMobileCartOpen(false)} />
          <div className="max-h-[84vh] overflow-y-auto rounded-t-3xl bg-surface p-2 shadow-2xl">
            <div className="flex items-center justify-end px-2 pt-1">
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="rounded-full p-1.5 text-ink-muted hover:bg-canvas hover:text-ink"
                aria-label="Close cart"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <CartPanel
              onOrderPlaced={(orderId) => {
                setMobileCartOpen(false);
                if (!liveOrderConnected) {
                  setMessages((prev) => [
                    ...prev,
                    {
                      id: `placed-${orderId}-${Date.now()}`,
                      role: "system",
                      content: `Order ${orderId} placed! Live status updates will appear right here.`,
                      meta: { order_id: orderId, status: "PLACED" },
                      created_at: new Date().toISOString(),
                    },
                  ]);
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
