/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import NotFound, { metadata } from "@/app/not-found";

jest.mock("@/public/images/images", () => ({
  images: () => ({ logo: "logo.png" }),
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: (p: any) => <img alt={p.alt} src={typeof p.src === "string" ? p.src : "img"} />,
}));

describe("branded 404 page (#55)", () => {
  it("shows the logo, a meal image and the FoodGenie line", () => {
    render(<NotFound />);
    expect(screen.getByAltText("FoodGenie")).toBeInTheDocument();
    expect(
      screen.getByAltText(/Party jollof rice with grilled chicken/)
    ).toBeInTheDocument();
    expect(screen.getByText(/FoodGenie said eat properly/)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /not on the menu/i })
    ).toBeInTheDocument();
  });

  it("links Home, Join the waitlist and First Chop", () => {
    render(<NotFound />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(
      screen.getByRole("link", { name: "Join the waitlist" })
    ).toHaveAttribute("href", "https://waitlist.foodgeniemeals.ca");
    expect(
      screen.getByRole("link", { name: /First Chop/ })
    ).toHaveAttribute("href", "/first-chop");
  });

  it("is noindex with a single-suffix title via the root template", () => {
    expect(metadata.title).toBe("Page not found");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
