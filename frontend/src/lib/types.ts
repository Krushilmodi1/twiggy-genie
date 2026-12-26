export type UserDiet = "veg" | "jain" | "eggetarian" | "nonveg";

export interface UserProfile {
  user_id: string;
  name: string;
  email: string;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  diet: UserDiet;
  allergens: string[];
  default_budget: number;
  created_at: string;
}

export interface AuthResponse {
  token: string;
  token_type: string;
  user: UserProfile;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
  distance_km: number | null;
  eta_minutes: number | null;
  eta_source: string | null;
  matching_dish_count: number | null;
  avg_price: number | null;
  untrusted_data_flagged: boolean;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  allergen_info_known: boolean;
  price: number;
  prep_minutes: number;
  rating: number;
  is_available: boolean;
  stock_qty: number;
  safe_for_user: boolean | null;
  safety_note: string | null;
}

export interface CartItem {
  id: string;
  dish_id: string;
  dish_name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  quantity: number;
  unit_price: number;
  line_total: number;
  prep_minutes: number;
}

export interface Cart {
  restaurant_id: string | null;
  restaurant_name: string | null;
  restaurant_is_open: boolean | null;
  items: CartItem[];
  item_count: number;
  subtotal: number;
  tax: number;
  delivery_fee: number;
  total: number;
  distance_km: number | null;
  eta_minutes: number | null;
  warnings: string[];
}

export interface OrderPreview {
  confirmation_id: string;
  expires_at: string;
  restaurant_id: string;
  restaurant_name: string;
  delivery_address: string;
  items: CartItem[];
  subtotal: number;
  tax: number;
  delivery_fee: number;
  total: number;
  distance_km: number;
  eta_minutes: number;
  requires_high_value_ack: boolean;
  high_value_threshold: number;
  message: string;
}

export interface OrderItem {
  dish_id: string;
  dish_name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  allergens: string[];
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface OrderStatusHistory {
  from_status: string | null;
  to_status: string;
  note: string;
  changed_at: string;
}

export interface Order {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  status: "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
  delivery_address: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  delivery_fee: number;
  total: number;
  eta_minutes: number;
  distance_km: number;
  placed_at: string;
  updated_at: string;
  cancelled_at: string | null;
  cancel_reason: string | null;
  can_cancel: boolean;
  status_history: OrderStatusHistory[];
}

export interface ToolTraceEntry {
  tool: string;
  args: Record<string, unknown>;
  status: "ok" | "error";
  summary: string;
  duration_ms: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  tool_calls?: ToolTraceEntry[] | null;
  meta?: Record<string, unknown> | null;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface UserPreferences {
  restaurants: { id: string; label: string; count: number; last_ordered_at: string }[];
  dishes: { id: string; label: string; count: number; last_ordered_at: string }[];
  cuisines: { id: string; label: string; count: number; last_ordered_at: string }[];
}
