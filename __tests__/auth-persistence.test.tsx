/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import RegisterStep from "@/components/PageLayout/Subscription/RegisterStep";
import { useSubscriptionStore } from "@/store/subscriptionStore";

const mockProfile = jest.fn();
jest.mock("@/lib/api/auth", () => ({
  login: jest.fn(), register: jest.fn(), logout: jest.fn(),
  getStoredUser: () => null,
  getCurrentUser: (...a: any[]) => mockProfile(...a),
}));

describe("checkout auth persistence", () => {
  beforeEach(() => { localStorage.clear(); useSubscriptionStore.setState({ currentStep: 2 }); });
  it("signed-in admin skips Register, no interstitial or form", async () => {
    localStorage.setItem("accessToken", "tok");
    mockProfile.mockResolvedValue({ id: "1", name: "Admin", email: "admin@test.ca", role: "admin" });
    render(<RegisterStep />);
    await waitFor(() => expect(useSubscriptionStore.getState().currentStep).toBe(3));
    expect(screen.queryByText(/You're signed in/)).toBeNull();
    expect(screen.queryByText("Create Your Account")).toBeNull();
  });
  it("guest still sees sign-up form", async () => {
    mockProfile.mockResolvedValue(null);
    render(<RegisterStep />);
    await waitFor(() => expect(screen.getByText("Create Your Account")).toBeTruthy());
  });
});
