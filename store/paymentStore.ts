import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Checkout preferences only. Cards are vaulted by Square server-side
 * (brand/last4/expiry via GET /payments/cards); raw card numbers/CVV are
 * never stored in the browser. Version 2 migration drops any cards saved
 * by the old raw-card form.
 */
interface PaymentStore {
  selectedPaymentMethod: "cash" | "card";
  needsCutlery: boolean;
  phoneNumber: string;
  setPaymentMethod: (method: "cash" | "card") => void;
  setNeedsCutlery: (needs: boolean) => void;
  setPhoneNumber: (phone: string) => void;
}

export const usePaymentStore = create<PaymentStore>()(
  persist(
    (set) => ({
      selectedPaymentMethod: "cash",
      needsCutlery: false,
      phoneNumber: "",
      setPaymentMethod: (method) => set({ selectedPaymentMethod: method }),
      setNeedsCutlery: (needs) => set({ needsCutlery: needs }),
      setPhoneNumber: (phone) => set({ phoneNumber: phone }),
    }),
    {
      name: "payment-storage",
      version: 2,
      migrate: (persisted: any) => ({
        selectedPaymentMethod: persisted?.selectedPaymentMethod ?? "cash",
        needsCutlery: persisted?.needsCutlery ?? false,
        phoneNumber: persisted?.phoneNumber ?? "",
      }),
    }
  )
);
