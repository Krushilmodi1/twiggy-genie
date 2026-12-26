"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChefHat,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api, API_BASE, streamGenieChat } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { ChatMessage, Conversation, ToolTraceEntry } from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { CartPanel } from "@/components/CartPanel";
import { ToolTracePanel } from "@/components/ToolTracePanel";

const STARTER_PROMPTS = [
  "Order something spicy under ₹300 that arrives in 30 minutes",
  "Find me a light Jain lunch without peanuts",
  "Show vegetarian dinner options under ₹350",
  "What are my usual favourites?",
];

function renderRichText(content: string) {
  // Minimal safe markdown renderer for bold, inline code, and line breaks (zero dangerouslySetInnerHTML)
  const lines = content.split("\n");
  return lines.map((line, i) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <p key={i} className={i > 0 ? "mt-1" : ""}>
        {tokens.map((tok, j) => {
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
        })}
      </p>
    );
  });
}

export default function GenieDashboardPage() {
  const { user, loading, refreshCart } = useAuth();
  const router = useRouter();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [liveTools, setLiveTools] = useState<ToolTraceEntry[]>([]);
  const [liveReply, setLiveReply] = useState("");
  const [llmStatus, setLlmStatus] = useState<{
    genie_provider: string;
    active_model: string | null;
    live_llm_active: boolean;
  } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, liveReply, liveTools, statusText]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setInput("");
    setSending(true);
    setStatusText("Connecting to Twiggy MCP...");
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

      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        {/* Left Sidebar — Conversations */}
        <aside className="hidden flex-col rounded-2xl border border-line bg-surface p-3 shadow-soft lg:col-span-3 lg:flex xl:col-span-2">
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
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <ShieldCheck className="h-3.5 w-3.5 text-veg" />
              Active Safeguards
            </div>
            <p className="mt-1">Diet: <span className="font-semibold text-ink">{user.diet}</span></p>
            <p>Allergens: <span className="font-semibold text-ink">{user.allergens.length ? user.allergens.join(", ") : "None"}</span></p>
            <p>Budget: <span className="font-semibold text-ink">₹{user.default_budget}</span></p>
          </div>
        </aside>

        {/* Center — Streaming Chat */}
        <section className="flex min-h-[68vh] min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-soft lg:col-span-6 xl:col-span-7">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-semibold text-ink">Genie Assistant</h1>
                  {llmStatus && (
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        llmStatus.live_llm_active
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                          : "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200"
                      }`}
                    >
                      {llmStatus.live_llm_active
                        ? `Live ${llmStatus.genie_provider.toUpperCase()} (${llmStatus.active_model || ""})`
                        : "Local MCP Planner (no API key)"}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-ink-subtle">
                  Connected via Remote MCP · {user.city}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={startNewChat}
              className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:text-ink lg:hidden"
            >
              New chat
            </button>
          </div>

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
                <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((p) => (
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
                {messages.map((m) => (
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
                            ? "rounded-tr-sm bg-ink text-white"
                            : "rounded-tl-sm border border-line bg-canvas/70 text-ink"
                        }`}
                      >
                        {m.role === "user" ? m.content : renderRichText(m.content)}
                      </div>
                    </div>
                  </div>
                ))}

                {sending && (
                  <div className="flex justify-start">
                    <div className="w-full max-w-[92%]">
                      {liveTools.length > 0 && <ToolTracePanel tools={liveTools} />}
                      <div className="rounded-2xl rounded-tl-sm border border-line bg-canvas/70 px-4 py-3 text-sm text-ink">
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

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="border-t border-line bg-surface p-3 sm:p-4"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-canvas px-3 py-1.5 focus-within:border-brand focus-within:bg-surface">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
                placeholder="Ask Genie — e.g. spicy veg under ₹300"
                className="flex-1 bg-transparent py-2 text-sm text-ink outline-none placeholder:text-ink-subtle"
              />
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

        {/* Right Panel — Synchronized Cart */}
        <div className="min-w-0 lg:col-span-3">
          <CartPanel
            onOrderPlaced={(orderId) => {
              router.push(`/orders?highlight=${orderId}`);
            }}
          />
        </div>
      </div>
    </div>
  );
}
