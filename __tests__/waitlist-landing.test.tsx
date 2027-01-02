/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import ComingSoonPage from "@/app/coming-soon/page";

jest.mock("next/navigation", () => ({
  usePathname: () => "/coming-soon",
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/public/images/images", () => ({
  images: () => ({
    homeHero: "hero.jpg", FoodMenu: "food.jpg", buildMenuImg: "build.jpg",
    choosePlanImg: "choose.jpg", cookDeliverImg: "cook.jpg",
  }),
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: (p: any) => <img alt={p.alt} />,
}));

const fetchMock = fetch as jest.Mock;

function jsonResponse(body: any, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

describe("waitlist landing content", () => {
  beforeEach(() => {
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).includes("/faq")) {
        return jsonResponse({
          success: true,
          data: [
            {
              category: "General",
              faqs: [
                {
                  question: "When does FoodGenie launch?",
                  answer: "Launching this spring in Toronto.",
                },
              ],
            },
          ],
        });
      }
      // Meals endpoint: empty keeps the popup carousel dishes.
      return jsonResponse({ success: true, data: [] });
    });
  });

  it("explains FoodGenie, how it works and the story, not just the form", async () => {
    render(<ComingSoonPage />);

    expect(screen.getAllByText(/launching this spring in Toronto/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /join the waitlist/i })).toBeInTheDocument();

    // What FoodGenie is + promise
    expect(screen.getByRole("heading", { name: /what is foodgenie/i })).toBeInTheDocument();
    expect(screen.getByText(/authentic nigerian recipes/i)).toBeInTheDocument();

    // How It Works steps carried from the main site
    expect(screen.getByRole("heading", { name: /how it works/i })).toBeInTheDocument();
    expect(screen.getByText("Build Your Week")).toBeInTheDocument();
    expect(screen.getByText("We Cook Fresh")).toBeInTheDocument();
    expect(screen.getByText("Delivered to You")).toBeInTheDocument();
    expect(screen.getByText("Heat and Enjoy")).toBeInTheDocument();

    // Our Story + pillars carried from About Us
    expect(screen.getByText(/too busy to cook\. too far from home/i)).toBeInTheDocument();
    expect(screen.getByText("Convenience")).toBeInTheDocument();
    expect(screen.getByText("Community")).toBeInTheDocument();
    expect(screen.getByText("Culture")).toBeInTheDocument();

    // FAQs from the FAQ API
    expect(await screen.findByText("When does FoodGenie launch?")).toBeInTheDocument();

    // Legal links stay on the landing
    expect(screen.getAllByRole("link", { name: /privacy/i }).at(-1)).toHaveAttribute("href", "/privacy");
    expect(screen.getAllByRole("link", { name: /terms/i }).at(-1)).toHaveAttribute("href", "/terms");
  });
});
