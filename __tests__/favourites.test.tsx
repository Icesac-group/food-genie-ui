/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

// ── http mock (favourites API goes through lib/api/http) ────────────────────
const mockHttp = jest.fn();
let mockToken: string | null = null;
jest.mock("@/lib/api/http", () => ({
  http: (...args: any[]) => mockHttp(...args),
  unwrap: (payload: any) =>
    payload && typeof payload === "object" && "data" in payload
      ? payload.data
      : payload,
  getAccessToken: () => mockToken,
}));

jest.mock("next/navigation", () => ({
  usePathname: () => "/meals",
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), refresh: jest.fn() }),
}));

jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: any) => {
    const { fill, priority, sizes, ...rest } = props;
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...rest} src={typeof rest.src === "string" ? rest.src : "/img.png"} />;
  },
}));

jest.mock("@/public/images/images", () => ({
  images: () => ({ FoodMenu: "/food.png", logo: "/logo.png" }),
}));

import {
  parseFavourites,
  parseInsights,
  parseSuggestions,
  reasonLabel,
} from "@/lib/api/favourites";
import FavouriteButton from "@/components/favourites/FavouriteButton";
import PickedForYou from "@/components/favourites/PickedForYou";
import FavouritesPage from "@/app/(web)/account/favourites/page";
import { useFavouritesStore } from "@/store/favouritesStore";

const jollof = {
  _id: "m1",
  name: "Jollof Rice",
  price: 1800,
  category: "Rice",
  description: "Smoky party jollof",
};
const egusi = {
  _id: "m2",
  name: "Egusi Soup",
  price: 2000,
  category: "Soups",
  description: "Rich and nutty",
};

function fakeJwt(role = "customer") {
  const payload = btoa(
    JSON.stringify({ email: "ada@example.com", role, sub: "u1", exp: 4102444800 })
  );
  return `header.${payload}.signature`;
}

beforeEach(() => {
  mockHttp.mockReset();
  mockToken = null;
  window.localStorage.clear();
  useFavouritesStore.setState({ ids: [], loaded: false, loading: false });
});

describe("defensive parsers", () => {
  it("parses favourites as {meal, createdAt} entries and as bare meals", () => {
    expect(
      parseFavourites([{ meal: jollof, createdAt: "2027-01-01" }, egusi]).map(
        (e) => e.meal._id
      )
    ).toEqual(["m1", "m2"]);
    expect(parseFavourites({ favourites: [{ meal: jollof }] })).toHaveLength(1);
    expect(parseFavourites(null)).toEqual([]);
    expect(parseFavourites([{ meal: "m9" }])).toEqual([]);
  });

  it("parses suggestions with reasons and honours optedOut", () => {
    const result = parseSuggestions({
      suggestions: [{ meal: jollof, score: 0.9, reasons: ["favourite"] }],
      optedOut: false,
    });
    expect(result.suggestions[0].reasons).toEqual(["favourite"]);
    expect(parseSuggestions({ suggestions: [{ meal: jollof }], optedOut: true }))
      .toEqual({ suggestions: [], optedOut: true });
    expect(parseSuggestions([{ meal: egusi, reason: "Weekly special" }])
      .suggestions[0].reasons).toEqual(["Weekly special"]);
  });

  it("parses admin insights and sorts by count", () => {
    const insights = parseInsights({
      mostFavourited: [
        { meal: egusi, count: 3 },
        { meal: jollof, count: 9 },
      ],
      mostOrdered: [{ meal: jollof, quantity: 40, orders: 25 }],
    });
    expect(insights.mostFavourited.map((r) => r.meal._id)).toEqual(["m1", "m2"]);
    expect(insights.mostOrdered[0]).toMatchObject({ count: 40, orders: 25 });
    expect(parseInsights(null)).toEqual({ mostFavourited: [], mostOrdered: [] });
  });

  it("humanises reason codes and passes human copy through", () => {
    expect(reasonLabel("favourite")).toBe("One of your favourites");
    expect(reasonLabel("weekly_special")).toBe("Weekly special");
    expect(reasonLabel("Because you ordered Egusi Soup")).toBe(
      "Because you ordered Egusi Soup"
    );
  });
});

describe("FavouriteButton", () => {
  it("prompts guests to sign in, preserving the return path", async () => {
    render(<FavouriteButton mealId="m1" mealName="Jollof Rice" />);
    fireEvent.click(
      screen.getByRole("button", { name: "Save Jollof Rice to favourites" })
    );
    expect(await screen.findByText("Sign in to save favourites")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?next=%2Fmeals"
    );
    expect(mockHttp).not.toHaveBeenCalled();
  });

  it("toggles optimistically for signed-in users and posts to the API", async () => {
    mockToken = fakeJwt();
    window.localStorage.setItem("accessToken", mockToken);
    mockHttp.mockImplementation((endpoint: string, options?: any) => {
      if (endpoint === "/favourites" && !options) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: {} });
    });
    render(<FavouriteButton mealId="m1" mealName="Jollof Rice" />);
    const button = await screen.findByRole("button", {
      name: "Save Jollof Rice to favourites",
    });
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "false"));
    fireEvent.click(button);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Remove Jollof Rice from favourites" })
      ).toHaveAttribute("aria-pressed", "true")
    );
    expect(mockHttp).toHaveBeenCalledWith("/favourites/m1", { method: "POST" });
  });

  it("rolls back when the API call fails", async () => {
    mockToken = fakeJwt();
    window.localStorage.setItem("accessToken", mockToken);
    useFavouritesStore.setState({ ids: ["m1"], loaded: true });
    mockHttp.mockRejectedValue(new Error("404"));
    render(<FavouriteButton mealId="m1" mealName="Jollof Rice" />);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Remove Jollof Rice from favourites",
      })
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Remove Jollof Rice from favourites" })
      ).toHaveAttribute("aria-pressed", "true")
    );
  });
});

describe("PickedForYou", () => {
  it("renders suggestion cards with reason chips for signed-in users", async () => {
    mockToken = fakeJwt();
    window.localStorage.setItem("accessToken", mockToken);
    mockHttp.mockImplementation((endpoint: string) => {
      if (endpoint.startsWith("/meals/suggestions")) {
        return Promise.resolve({
          data: [
            { meal: jollof, score: 0.9, reasons: ["favourite", "weekly_special"] },
            { meal: egusi, score: 0.7, reasons: ["ordered_before"] },
          ],
        });
      }
      return Promise.resolve({ data: [{ meal: jollof }] });
    });
    render(<PickedForYou />);
    expect(await screen.findByText("Picked for you")).toBeInTheDocument();
    expect(screen.getByText("Jollof Rice")).toBeInTheDocument();
    expect(screen.getByText("One of your favourites")).toBeInTheDocument();
    expect(screen.getByText("Weekly special")).toBeInTheDocument();
    expect(screen.getByText("You've ordered this before")).toBeInTheDocument();
  });

  it("renders nothing for guests, when opted out, or on API failure", async () => {
    const { container, unmount } = render(<PickedForYou />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    unmount();

    mockToken = fakeJwt();
    window.localStorage.setItem("accessToken", mockToken);
    mockHttp.mockResolvedValue({
      data: { suggestions: [{ meal: jollof }], optedOut: true },
    });
    const second = render(<PickedForYou />);
    await waitFor(() => expect(second.container).toBeEmptyDOMElement());
    second.unmount();

    mockHttp.mockRejectedValue(new Error("Request failed (404)"));
    const third = render(<PickedForYou />);
    await waitFor(() => expect(third.container).toBeEmptyDOMElement());
  });
});

describe("FavouritesPage", () => {
  it("lists favourites, shows privacy copy, and PATCHes the opt-out toggle", async () => {
    mockToken = fakeJwt();
    window.localStorage.setItem("accessToken", mockToken);
    mockHttp.mockImplementation((endpoint: string, options?: any) => {
      if (endpoint === "/favourites" && !options) {
        return Promise.resolve({ data: [{ meal: jollof, createdAt: "2027-01-01" }] });
      }
      if (endpoint.startsWith("/meals/suggestions")) {
        return Promise.resolve({ data: { suggestions: [], optedOut: false } });
      }
      return Promise.resolve({ data: {} });
    });
    render(<FavouritesPage />);
    expect(await screen.findByText("Your favourites")).toBeInTheDocument();
    expect(await screen.findByText("Jollof Rice")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Suggestions use only your favourites and orders. Turn off anytime."
      )
    ).toBeInTheDocument();

    const toggle = screen.getByRole("switch", {
      name: "Picked for you suggestions",
    });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "false"));
    expect(mockHttp).toHaveBeenCalledWith("/favourites/preferences", {
      method: "PATCH",
      body: JSON.stringify({ suggestionsOptOut: true }),
    });
  });

  it("shows the empty state and asks guests to sign in", async () => {
    mockToken = fakeJwt();
    window.localStorage.setItem("accessToken", mockToken);
    mockHttp.mockImplementation((endpoint: string) =>
      endpoint.startsWith("/meals/suggestions")
        ? Promise.resolve({ data: { suggestions: [], optedOut: false } })
        : Promise.resolve({ data: [] })
    );
    const { unmount } = render(<FavouritesPage />);
    expect(await screen.findByText("No favourites yet")).toBeInTheDocument();
    unmount();

    mockToken = null;
    window.localStorage.clear();
    render(<FavouritesPage />);
    expect(
      await screen.findByText("Sign in to see your favourites")
    ).toBeInTheDocument();
  });

  it("clear-all asks for confirmation before deleting", async () => {
    mockToken = fakeJwt();
    window.localStorage.setItem("accessToken", mockToken);
    mockHttp.mockImplementation((endpoint: string, options?: any) => {
      if (endpoint === "/favourites" && !options) {
        return Promise.resolve({ data: [{ meal: jollof }] });
      }
      if (endpoint.startsWith("/meals/suggestions")) {
        return Promise.resolve({ data: { suggestions: [], optedOut: true } });
      }
      return Promise.resolve({ data: {} });
    });
    render(<FavouritesPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Clear all/ }));
    expect(screen.getByText("Clear all favourites?")).toBeInTheDocument();
    expect(mockHttp).not.toHaveBeenCalledWith("/favourites", { method: "DELETE" });
    fireEvent.click(screen.getByRole("button", { name: "Yes, clear all" }));
    await waitFor(() =>
      expect(mockHttp).toHaveBeenCalledWith("/favourites", { method: "DELETE" })
    );
    expect(await screen.findByText("No favourites yet")).toBeInTheDocument();
  });
});
