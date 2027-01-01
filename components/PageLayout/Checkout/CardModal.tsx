"use client";
import React, { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import SquarePaymentSection, { SquarePaymentHandle } from "@/components/payments/SquarePaymentSection";
import { saveCard } from "@/lib/api/payments";

interface CardModalProps { open: boolean; onOpenChange: (open: boolean) => void }

/**
 * Add a card on file. The card is entered into Square's secure form and
 * vaulted by Square (Customers + Cards API); FoodGenie stores only
 * brand/last4/expiry. Saving is explicit: pressing Save is the consent.
 */
const CardModal = ({ open, onOpenChange }: CardModalProps) => {
  const squareRef = useRef<SquarePaymentHandle>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const choice = await squareRef.current!.getPaymentChoice();
      if (!choice.sourceId) { toast.error("Enter a new card to save it"); return; }
      await saveCard(choice.sourceId, choice.verificationToken);
      toast.success("Card saved with Square for future orders");
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message || "Could not save card");
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] p-0 gap-0">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="font-campton text-[#222021] text-lg font-medium">
            Add a card
          </DialogTitle>
        </DialogHeader>
        <div className="p-6">
          <div className="mb-6 p-4 bg-[#F5F5F5] rounded-lg border border-[#E0E0E0]">
            <p className="font-campton text-[#868686] text-sm text-center">
              Your card is saved securely by Square for future orders.
              FoodGenie never sees or stores your card number.
            </p>
          </div>
          {open && <SquarePaymentSection ref={squareRef} idPrefix="addcard" />}
          <Button disabled={saving} onClick={handleSave}
            className="w-full bg-[#FF7C36] hover:bg-[#FF6B1F] active:bg-[#FF5500] text-white font-campton py-6 text-base rounded-lg mt-4">
            {saving ? "Saving…" : "Save card with Square"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CardModal;
