"use client";

import React, { useState } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import { API_BASE } from "@/lib/api";

interface McpQuickConnectProps {
  token?: string | null;
  dark?: boolean;
}

export function McpQuickConnect({ token, dark = false }: McpQuickConnectProps) {
  const [tab, setTab] = useState<"claude" | "cursor" | "inspector" | "curl">("claude");
  const [copied, setCopied] = useState(false);

  const mcpUrl = `${API_BASE}/mcp`;
  const tokenDisplay = token || "<YOUR_BEARER_TOKEN>";

  const snippets: Record<typeof tab, { label: string; code: string; caption: string }> = {
    claude: {
      label: "Claude / JSON",
      caption: "Paste into claude_desktop_config.json or any Streamable HTTP MCP client.",
      code: JSON.stringify(
        {
          mcpServers: {
            "twiggy-genie": {
              url: mcpUrl,
              headers: {
                Authorization: `Bearer ${tokenDisplay}`,
              },
            },
          },
        },
        null,
        2
      ),
    },
    cursor: {
      label: "Cursor",
      caption: "Add to ~/.cursor/mcp.json to order and test guardrails straight from Cursor.",
      code: JSON.stringify(
        {
          mcpServers: {
            twiggy: {
              type: "streamable-http",
              url: mcpUrl,
              headers: {
                Authorization: `Bearer ${tokenDisplay}`,
              },
            },
          },
        },
        null,
        2
      ),
    },
    inspector: {
      label: "MCP Inspector",
      caption: "Run locally, choose Streamable HTTP, paste the endpoint and Bearer header.",
      code: `npx @modelcontextprotocol/inspector\n\n# Transport: Streamable HTTP\n# URL:       ${mcpUrl}\n# Header:    Authorization: Bearer ${tokenDisplay}`,
    },
    curl: {
      label: "Mint Eval Token",
      caption: "Every call creates a fresh isolated user and returns a unique Bearer token.",
      code: `curl -s -X POST ${API_BASE}/api/eval/token \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "diet": "veg",\n    "allergens": ["peanuts"],\n    "city": "Bengaluru",\n    "budget": 500\n  }'`,
    },
  };

  const current = snippets[tab];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl border ${
        dark
          ? "border-stone-700 bg-stone-900 text-stone-100"
          : "border-line bg-ink text-stone-100 shadow-card"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 px-3 py-2.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-1">
          <Terminal className="mr-1 h-3.5 w-3.5 shrink-0 text-amber-400" />
          {(Object.keys(snippets) as Array<keyof typeof snippets>).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setTab(k);
                setCopied(false);
              }}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                tab === k
                  ? "bg-stone-700 text-white"
                  : "text-stone-400 hover:bg-stone-800 hover:text-stone-200"
              }`}
            >
              {snippets[k].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 text-[11px] font-semibold text-stone-200 transition hover:bg-stone-700"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>

      <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed text-stone-200">
        <code>{current.code}</code>
      </pre>
      <div className="border-t border-stone-800 bg-stone-950/60 px-4 py-2 text-[11px] text-stone-400">
        {current.caption}
      </div>
    </div>
  );
}
