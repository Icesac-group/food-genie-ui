"use client";
import React from "react";
import DeliveryConfigPanel from "@/components/PageLayout/Admin/DeliveryConfigPanel";
import { AdminPageHeader } from "@/components/PageLayout/Admin/admin-ui";

const AdminSettingsPage = () => {
  return (
    <div>
      <AdminPageHeader
        title="Settings"
        description="Configure promotions and delivery rules that apply to all customer orders."
      />
      <DeliveryConfigPanel />
    </div>
  );
};

export default AdminSettingsPage;
