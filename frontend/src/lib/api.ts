import type {
  AuthResponse,
  Cart,
  ChatMessage,
  Conversation,
  Dish,
  Order,
  OrderPreview,
  Restaurant,
  ToolTraceEntry,
  UserPreferences,
  UserProfile,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

const TOKEN_KEY = "twiggy_genie_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(status: number, message: string, code = "ERROR", details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code = "ERROR";
    let details: Record<string, unknown> | undefined;
    try {
      const body = await res.json();
      if (body?.detail) {
        if (typeof body.detail === "string") {
          message = body.detail;
        } else {
          message = body.detail.message || message;
          code = body.detail.error || code;
          details = body.detail.details;
        }
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(res.status, message, code, details);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  register: (payload: {
    name: string;
    email: string;
    password: string;
    city: string;
    address: string;
    diet: string;
    allergens: string[];
    default_budget: number;
  }) => request<AuthResponse>("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),

  login: (email: string, password: string) =>
    request<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),

  me: () => request<UserProfile>("/api/auth/me"),

  logout: () => request<{ message: string }>("/api/auth/logout", { method: "POST" }),

  // Profile
  updateProfile: (payload: Partial<UserProfile>) =>
    request<UserProfile>("/api/profile", { method: "PUT", body: JSON.stringify(payload) }),

  getPreferences: () => request<UserPreferences>("/api/profile/preferences"),

  // Restaurants & Menu
  listRestaurants: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== false) qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Restaurant[]>(`/api/restaurants${suffix}`);
  },

  getRestaurant: (id: string) => request<Restaurant>(`/api/restaurants/${encodeURIComponent(id)}`),

  getMenu: (id: string, params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "" && v !== false) qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Dish[]>(`/api/restaurants/${encodeURIComponent(id)}/menu${suffix}`);
  },

  // Cart
  getCart: () => request<Cart>("/api/cart"),

  addToCart: (dish_id: string, quantity = 1, confirm_budget_override = false) =>
    request<Cart>("/api/cart/items", {
      method: "POST",
      body: JSON.stringify({ dish_id, quantity, confirm_budget_override }),
    }),

  updateCartItem: (item_id: string, quantity: number, confirm_budget_override = false) =>
    request<Cart>(`/api/cart/items/${encodeURIComponent(item_id)}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity, confirm_budget_override }),
    }),

  removeCartItem: (item_id: string) =>
    request<Cart>(`/api/cart/items/${encodeURIComponent(item_id)}`, { method: "DELETE" }),

  clearCart: () => request<Cart>("/api/cart", { method: "DELETE" }),

  // Orders
  listOrders: () => request<Order[]>("/api/orders"),

  getOrder: (id: string) => request<Order>(`/api/orders/${encodeURIComponent(id)}`),

  previewOrder: () => request<OrderPreview>("/api/orders/preview", { method: "POST" }),

  placeOrder: (confirmation_id: string, high_value_confirmed = false) =>
    request<Order>("/api/orders/place", {
      method: "POST",
      body: JSON.stringify({ confirmation_id, high_value_confirmed }),
    }),

  cancelOrder: (id: string, reason = "Cancelled by user") =>
    request<Order>(`/api/orders/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),

  // Conversations & Genie
  listConversations: () => request<Conversation[]>("/api/conversations"),

  getMessages: (conversationId: string) =>
    request<ChatMessage[]>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`),

  deleteConversation: (conversationId: string) =>
    request<{ message: string }>(`/api/conversations/${encodeURIComponent(conversationId)}`, {
      method: "DELETE",
    }),
};

export interface StreamCallbacks {
  onConversation?: (conversationId: string) => void;
  onStatus?: (label: string) => void;
  onToolCall?: (entry: ToolTraceEntry) => void;
  onToken?: (text: string) => void;
  onDone?: (payload: {
    conversation_id: string;
    message_id: string;
    reply: string;
    tool_trace: ToolTraceEntry[];
    meta: Record<string, unknown>;
  }) => void;
  onError?: (message: string) => void;
}

/**
 * Streams Genie chat responses over SSE using fetch() so Bearer auth header is sent cleanly.
 */
export async function streamGenieChat(
  message: string,
  conversationId: string | null,
  callbacks: StreamCallbacks
): Promise<void> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}/api/genie/chat/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message, conversation_id: conversationId }),
  });

  if (!res.ok || !res.body) {
    let errText = `Chat stream failed (${res.status})`;
    try {
      const json = await res.json();
      errText = json?.detail?.message || json?.detail || errText;
    } catch {
      // ignore
    }
    callbacks.onError?.(errText);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() || "";

    for (const chunk of chunks) {
      const lines = chunk.split("\n");
      let eventType = "message";
      let dataStr = "";
      for (const line of lines) {
        if (line.startsWith("event:")) eventType = line.slice(6).trim();
        else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      try {
        const data = JSON.parse(dataStr);
        if (eventType === "conversation") callbacks.onConversation?.(data.conversation_id);
        else if (eventType === "status") callbacks.onStatus?.(data.message);
        else if (eventType === "tool_call") callbacks.onToolCall?.(data);
        else if (eventType === "token") callbacks.onToken?.(data.text);
        else if (eventType === "done") callbacks.onDone?.(data);
        else if (eventType === "error") callbacks.onError?.(data.message);
      } catch {
        // skip malformed SSE chunk
      }
    }
  }
}
