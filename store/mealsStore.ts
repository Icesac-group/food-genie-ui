import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Meal } from "@/lib/data/mealsData";
import { addToCart as addToCartApi, clearCart as clearCartApi } from "@/lib/api/cart";
import { getAccessToken } from "@/lib/api/http";

export type FulfillmentMethod = "delivery" | "pickup";

export interface CartItem {
  meal: Meal;
  quantity: number;
  preferences?: string;
  id: string;
}

interface MealsStore {
  cart: CartItem[];
  fulfillmentMethod: FulfillmentMethod;
  setFulfillmentMethod: (method: FulfillmentMethod) => void;
  addToCart: (meal: Meal, quantity: number, preferences?: string) => void;
  removeFromCart: (cartItemId: string) => void;
  updateCartItemQuantity: (cartItemId: string, quantity: number) => void;
  updateCartItemPreferences: (cartItemId: string, preferences?: string) => void;
  clearCart: () => void;
  getCartTotal: () => number;
  getCartSubtotal: () => number;
  getCartItemsCount: () => number;
  getDeliveryFee: () => number;
}

export const useMealsStore = create<MealsStore>()(
  persist(
    (set, get) => ({
      cart: [],
      fulfillmentMethod: "delivery" as FulfillmentMethod,

      setFulfillmentMethod: (method) => set({ fulfillmentMethod: method }),

      addToCart: (meal: any, quantity, preferences) => {
        // Mirror to the backend cart when signed in (POST /cart); guests keep
        // the local cart only. Preferences have no backend field yet.
        if (getAccessToken() && meal?._id) {
          addToCartApi(meal._id, quantity).catch((e) => console.error("Backend cart sync failed:", e));
        }
        set((state) => {
          // Add new item with preferences
          const newItem: CartItem = {
            meal,
            quantity,
            preferences: preferences || undefined, // Ensure it's stored
            id: `${meal._id}-${Date.now()}`,
          };

          return {
            cart: [...state.cart, newItem],
          };
        });
      },

      removeFromCart: (cartItemId) => {
        set((state) => ({
          cart: state.cart.filter((item) => item.id !== cartItemId),
        }));
      },

      updateCartItemQuantity: (cartItemId, quantity) => {
        if (quantity <= 0) {
          set((state) => ({
            cart: state.cart.filter((item) => item.id !== cartItemId),
          }));
          return;
        }
        set((state) => ({
          cart: state.cart.map((item) =>
            item.id === cartItemId ? { ...item, quantity } : item
          ),
        }));
      },

      updateCartItemPreferences: (cartItemId, preferences) => {
        set((state) => ({
          cart: state.cart.map((item) =>
            item.id === cartItemId ? { ...item, preferences } : item
          ),
        }));
      },

      clearCart: () => {
        if (getAccessToken()) clearCartApi().catch(() => {});
        set({ cart: [] });
      },

      getCartSubtotal: () => {
        const state = get();
        return state.cart.reduce(
          (total, item) => total + item.meal.price * item.quantity,
          0
        );
      },

      getDeliveryFee: () => {
        // Mirrors the server rule in OrdersService: pickup free,
        // delivery $3.99, free at 5+ meals.
        if (get().fulfillmentMethod === "pickup") return 0;
        return get().getCartItemsCount() >= 5 ? 0 : 399;
      },

      getCartTotal: () => {
        const state = get();
        return state.getCartSubtotal() + state.getDeliveryFee();
      },

      getCartItemsCount: () => {
        const state = get();
        return state.cart.reduce((count, item) => count + item.quantity, 0);
      },
    }),
    {
      name: "cart-storage",
    }
  )
);
