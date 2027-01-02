/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ComingSoonPage from "@/app/coming-soon/page";

jest.mock("next/navigation", () => ({
  usePathname: () => "/coming-soon",
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("@/public/images/images", () => ({
  images: () => ({
    homeHero: "hero.jpg", FoodMenu: "food.jpg", buildMenuImg: "build.jpg",
    choosePlanImg: "choose.jpg", cookDeliverImg: "cook.jpg",
    LogoName: "logo.png",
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
      return jsonResponse({ success: true, data: [] });
    });
  });

  it("explains FoodGenie, how it works and the story, not just the form", async () => {
    render(<ComingSoonPage />);

    expect(screen.getAllByText(/launching this spring in Toronto/i).length).toBeGreaterThan(0);

    // Meal strip carousel on the main page: popup dishes first, hidden
    // meals present in the strip. The list is duplicated for the seamless
    // infinite loop, so each dish appears twice.
    expect(screen.getByTestId("meal-strip-carousel")).toBeInTheDocument();
    for (const dish of ["Ewedu Soup", "Okpa", "Beans and Yam", "Bitterleaf Soup", "Jollof Rice", "Egusi Soup", "Afang Soup"]) {
      expect(screen.getAllByText(dish)).toHaveLength(2);
    }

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

    // FAQs from the exact main-site FAQ component/API
    expect(await screen.findByText("When does FoodGenie launch?")).toBeInTheDocument();

    // Main-site footer is on the page, with its legal links
    expect(screen.getAllByRole("link", { name: /privacy policy/i }).at(-1)).toHaveAttribute("href", "/privacy");
    expect(screen.getAllByRole("link", { name: /terms & conditions/i }).at(-1)).toHaveAttribute("href", "/terms");
    expect(screen.getByText(/fresh nigerian meals in toronto/i)).toBeInTheDocument();
  });

  it("every Join the waitlist button opens the modal overlay with the form only", () => {
    render(<ComingSoonPage />);

    const buttons = screen.getAllByRole("button", { name: /join the waitlist/i });
    // Hero, How It Works and footer banner (black final CTA removed Jan 1).
    expect(buttons.length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText(/taste home this spring/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(buttons[0]);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    // Form inside the modal, no carousel inside the popup.
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(dialog.querySelector('[data-testid="meal-strip-carousel"]')).toBeNull();

    // Escape closes it.
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // A different button (footer banner, last one) opens it too, and the
    // close button dismisses it.
    fireEvent.click(buttons[buttons.length - 1]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /close waitlist form/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("footer links go somewhere real on the waitlist page", () => {
    const { container } = render(<ComingSoonPage />);

    // Main-site routes are gated pre-launch (middleware rewrites them to
    // the top of this page), so footer links must use in-page anchors
    // whose sections exist, or public routes (contact/legal).
    const expected: Record<string, string> = {
      "Browse Meals": "#join",
      "How It Works": "#how-it-works",
      "About Us": "#what-is-foodgenie",
      "Our Story": "#our-story",
      "Contact Us": "/contact",
      FAQs: "#faqs",
      "Privacy Policy": "/privacy",
      "Terms & Conditions": "/terms",
      "Cookie Policy": "/cookies",
      "Refund Policy": "/refund",
    };
    for (const [label, href] of Object.entries(expected)) {
      // Desktop + mobile footer both render each link.
      const links = screen.getAllByRole("link", { name: label });
      expect(links.length).toBeGreaterThanOrEqual(2);
      for (const link of links) expect(link).toHaveAttribute("href", href);
      if (href.startsWith("#")) {
        expect(container.querySelector(href)).not.toBeNull();
      }
    }

    // No dead placeholder links anywhere on the page.
    expect(container.querySelectorAll('a[href="#"]')).toHaveLength(0);
    // Careers has no reachable page pre-launch, so it is not in the
    // waitlist footer.
    expect(screen.queryByRole("link", { name: "Careers" })).not.toBeInTheDocument();
    // Instagram points at the real account.
    for (const link of screen.getAllByRole("link", { name: "Instagram" })) {
      expect(link).toHaveAttribute(
        "href",
        "https://www.instagram.com/thefoodgenie.ca"
      );
    }
  });
});
