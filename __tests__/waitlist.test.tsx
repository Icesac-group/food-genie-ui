/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  buildWaitlistSource, filterWaitlist, importWaitlist, joinWaitlist,
  listWaitlist, parseWaitlistCsv, waitlistToCsv, normalizeWaitlistEntry,
} from "@/lib/api/waitlist";
import WaitlistForm from "@/components/PageLayout/Home/WaitlistForm";
import Hero from "@/components/PageLayout/Home/Hero";
import AdminWaitlistPage from "@/app/(web)/admin/waitlist/page";

jest.mock("next/navigation", () => ({
  usePathname: () => "/home",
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

function lastFetchBody() {
  const call = fetchMock.mock.calls[fetchMock.mock.calls.length - 1];
  return { url: call[0] as string, body: JSON.parse(call[1].body) };
}

describe("buildWaitlistSource", () => {
  it("carries placement, page and UTM tracking params", () => {
    expect(
      buildWaitlistSource("hero", "/home", "?utm_source=instagram&utm_medium=social&utm_campaign=spring-launch&other=1")
    ).toBe("hero:/home?utm_source=instagram&utm_medium=social&utm_campaign=spring-launch");
  });

  it("is just placement:page without tracking params", () => {
    expect(buildWaitlistSource("footer", "/meals", "")).toBe("footer:/meals");
  });
});

describe("joinWaitlist", () => {
  it("POSTs { name, email, source, consent: true } to /waitlist", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: true, data: { email: "ada@example.com", alreadyOnWaitlist: false } }, 201)
    );
    const result = await joinWaitlist({
      name: "Ada", email: " Ada@Example.com ", source: "hero:/home", consent: true,
    });
    const { url, body } = lastFetchBody();
    expect(url).toBe("/api/proxy/waitlist");
    expect(body).toEqual({
      name: "Ada", email: "ada@example.com", source: "hero:/home", consent: true,
    });
    expect(result.alreadyOnWaitlist).toBe(false);
  });

  it("omits an empty name and reports alreadyOnWaitlist", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: true, data: { email: "ada@example.com", alreadyOnWaitlist: true } })
    );
    const result = await joinWaitlist({ email: "ada@example.com", source: "footer:/home", consent: true });
    expect(lastFetchBody().body).not.toHaveProperty("name");
    expect(result.alreadyOnWaitlist).toBe(true);
  });

  it("treats a 409 'already on the waitlist' as already, not an error", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ message: "Email is already on the waitlist" }, 409)
    );
    const result = await joinWaitlist({ email: "ada@example.com", source: "hero:/home", consent: true });
    expect(result.alreadyOnWaitlist).toBe(true);
  });

  it("still throws real errors", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "consent is required" }, 400));
    await expect(
      joinWaitlist({ email: "ada@example.com", source: "hero:/home", consent: true })
    ).rejects.toThrow(/consent is required/);
  });
});

describe("WaitlistForm", () => {
  beforeEach(() => {
    window.history.pushState({}, "", "/home?utm_source=instagram&utm_campaign=spring");
  });

  it("requires consent before submitting", async () => {
    const user = userEvent.setup();
    render(<WaitlistForm placement="hero" />);
    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.selectOptions(screen.getByLabelText(/meals per week/i), "5-7");
    await user.selectOptions(screen.getByLabelText(/weekly budget/i), "$80-119");
    await user.click(screen.getByRole("button", { name: /join the waitlist/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/consent/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("joins with name optional, source tracking, and shows confirmation without a count", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: true, data: { email: "ada@example.com", alreadyOnWaitlist: false } }, 201)
    );
    const user = userEvent.setup();
    render(<WaitlistForm placement="hero" />);
    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.selectOptions(screen.getByLabelText(/meals per week/i), "5-7");
    await user.selectOptions(screen.getByLabelText(/weekly budget/i), "$80-119");
    await user.click(screen.getByLabelText(/yes, email me/i));
    await user.click(screen.getByRole("button", { name: /join the waitlist/i }));

    expect(await screen.findByText(/you're on the list/i)).toBeInTheDocument();
    expect(screen.getByText(/launching|launches in Toronto this spring/i)).toBeInTheDocument();
    expect(screen.queryByText(/thousands|#\d+ in line|people ahead/i)).not.toBeInTheDocument();
    const { body } = lastFetchBody();
    expect(body).toEqual({
      email: "ada@example.com",
      mealsPerWeek: "5-7",
      weeklyBudget: "$80-119",
      source: "hero:/home?utm_source=instagram&utm_campaign=spring",
      utmSource: "instagram",
      utmCampaign: "spring",
      consent: true,
    });
  });

  it("shows the already-on-the-list state for a repeat signup", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: true, data: { email: "ada@example.com", alreadyOnWaitlist: true } })
    );
    const user = userEvent.setup();
    render(<WaitlistForm placement="footer" />);
    await user.type(screen.getByLabelText(/name/i), "Ada");
    await user.type(screen.getByLabelText(/^email$/i), "ada@example.com");
    await user.selectOptions(screen.getByLabelText(/meals per week/i), "2-4");
    await user.selectOptions(screen.getByLabelText(/weekly budget/i), "$50-79");
    await user.click(screen.getByLabelText(/yes, email me/i));
    await user.click(screen.getByRole("button", { name: /join the waitlist/i }));

    expect(await screen.findByText(/already on the list/i)).toBeInTheDocument();
    expect(lastFetchBody().body.name).toBe("Ada");
    expect(lastFetchBody().body.source).toContain("footer:/home");
  });
});

describe("home hero", () => {
  it("announces launching this spring in Toronto with the waitlist form", () => {
    render(<Hero />);
    expect(screen.getByText(/launching this spring in Toronto/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /join the waitlist/i })).toBeInTheDocument();
    expect(screen.queryByText(/thousands/i)).not.toBeInTheDocument();
  });

  it("mirrors the popup: meal carousel and exact survey options", async () => {
    const user = userEvent.setup();
    render(<Hero />);
    // Carousel leads with the popup dishes and advances.
    expect(screen.getByText("Ewedu Soup")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /next meal/i }));
    expect(screen.getByText("Okpa")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /show beans and yam/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /show bitterleaf soup/i })).toBeInTheDocument();

    const meals = screen.getByLabelText(/meals per week/i) as HTMLSelectElement;
    expect([...meals.options].map((o) => o.value)).toEqual(["", "2-4", "5-7", "8-10"]);
    const budget = screen.getByLabelText(/weekly budget/i) as HTMLSelectElement;
    // Exact popup ranges; no invented $120-159 option.
    expect([...budget.options].map((o) => o.value)).toEqual(
      ["", "$50-79", "$80-119", "$160-219"]
    );
  });
});

describe("admin waitlist data", () => {
  const entriesPayload = {
    success: true,
    data: {
      total: 2,
      entries: [
        { _id: "1", name: "Ada Lovelace", email: "ada@example.com", source: "hero:/home?utm_source=instagram", consent: true, createdAt: "2027-01-01T12:00:00Z" },
        { _id: "2", email: "bola@example.com", source: "footer:/meals", consent: true, createdAt: "2027-01-02T12:00:00Z" },
      ],
    },
  };

  it("lists entries newest first with the reported total", async () => {
    fetchMock.mockResolvedValue(jsonResponse(entriesPayload));
    const result = await listWaitlist();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/proxy/waitlist/admin");
    expect(result.total).toBe(2);
    expect(result.entries.map((e) => e.email)).toEqual(["bola@example.com", "ada@example.com"]);
  });

  it("searches name, email and source", () => {
    const entries = entriesPayload.data.entries.map(normalizeWaitlistEntry);
    expect(filterWaitlist(entries, "ada")).toHaveLength(1);
    expect(filterWaitlist(entries, "instagram")).toHaveLength(1);
    expect(filterWaitlist(entries, "example.com")).toHaveLength(2);
    expect(filterWaitlist(entries, "nobody")).toHaveLength(0);
  });

  it("exports CSV with header, escaping and formula-injection guard", () => {
    const csv = waitlistToCsv([
      normalizeWaitlistEntry({ name: '=HYPERLINK("x")', email: "ada@example.com", mealsPerWeek: "5-7", weeklyBudget: "$80-119", source: "hero:/home", utmSource: "instagram", utmMedium: "social", utmCampaign: "spring", consent: true, createdAt: "2027-01-01T12:00:00Z" }),
      normalizeWaitlistEntry({ name: "Bola, B.", email: "bola@example.com", consent: false }),
    ]);
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe("name,email,meals_per_week,weekly_budget,source,utm_source,utm_medium,utm_campaign,consent,joined_at");
    expect(lines[1]).toContain("'=HYPERLINK");
    expect(lines[1]).toContain("ada@example.com,5-7,$80-119,hero:/home,instagram,social,spring,yes");
    expect(lines[2]).toContain('"Bola, B."');
    expect(lines[2]).toContain(",no,");
  });
});

describe("Google Sheets CSV import parsing", () => {
  it("parses a Sheets export, skipping invalid and duplicate rows", () => {
    const parsed = parseWaitlistCsv(
      [
        "Timestamp,Email Address,Full Name,How did you hear about us",
        '2027-01-01,ada@example.com,"Ada, A.",Instagram',
        "2027-01-01,not-an-email,Bad Row,",
        "2027-01-02,ADA@example.com,Duplicate,",
        "2027-01-03,bola@example.com,,Friend",
      ].join("\n")
    );
    expect(parsed.skipped).toBe(2);
    expect(parsed.rows).toEqual([
      { name: "Ada, A.", email: "ada@example.com", source: "import:Instagram", consent: true },
      { email: "bola@example.com", source: "import:Friend", consent: true },
    ]);
  });

  it("picks up meals_per_week, weekly_budget and utm columns when present", () => {
    const parsed = parseWaitlistCsv(
      [
        "email,name,meals_per_week,weekly_budget,utm_source,utm_medium,utm_campaign",
        "ada@example.com,Ada,5-7,$80-119,instagram,social,spring-launch",
        "bola@example.com,Bola,3,$100,google,,",
      ].join("\n")
    );
    expect(parsed.rows[0]).toMatchObject({
      mealsPerWeek: "5-7", weeklyBudget: "$80-119",
      utmSource: "instagram", utmMedium: "social", utmCampaign: "spring-launch",
    });
    // Values outside the popup options are dropped, the row still imports.
    expect(parsed.rows[1].mealsPerWeek).toBeUndefined();
    expect(parsed.rows[1].weeklyBudget).toBeUndefined();
    expect(parsed.rows[1].utmSource).toBe("google");
  });

  it("rejects a file with no email column", () => {
    expect(() => parseWaitlistCsv("name,phone\nAda,123")).toThrow(/email column/i);
  });

  it("POSTs { csv } to the import endpoint and maps duplicate/skipped counts", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          success: true,
          data: { imported: 11, duplicates: 2, skipped: 0, totalRows: 13, errors: [] },
        },
        201
      )
    );
    const rows = Array.from({ length: 13 }, (_, i) => ({
      name: i === 0 ? "Ada, A." : `Person ${i + 1}`,
      email: `person${i + 1}@example.com`,
      source: "import:google-sheets-csv",
      consent: true as const,
    }));
    const result = await importWaitlist(rows);
    expect(result).toEqual({ imported: 11, alreadyOnWaitlist: 2, failed: 0 });

    const { url, body } = lastFetchBody();
    expect(url).toContain("/waitlist/admin/import");
    expect(body.entries).toBeUndefined();
    expect(typeof body.csv).toBe("string");
    const lines = body.csv.trim().split("\r\n");
    expect(lines[0]).toBe(
      "name,email,meals_per_week,weekly_budget,source,utm_source,utm_medium,utm_campaign,consent"
    );
    expect(lines).toHaveLength(14);
    expect(lines[1]).toContain('"Ada, A.",person1@example.com');
    expect(lines[13]).toContain("person13@example.com");
    expect(lines[13]).toContain(",yes");
  });

  it("falls back to per-row joins when there is no import endpoint", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ message: "Not Found (404)" }, 404))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { alreadyOnWaitlist: false } }, 201))
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { alreadyOnWaitlist: true } }));
    const result = await importWaitlist([
      { email: "ada@example.com", source: "import:google-sheets-csv", consent: true },
      { email: "bola@example.com", source: "import:google-sheets-csv", consent: true },
    ]);
    expect(result).toEqual({ imported: 1, alreadyOnWaitlist: 1, failed: 0 });
  });
});

describe("admin waitlist page", () => {
  it("shows count, list, search and the Sheets import note", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        success: true,
        data: {
          total: 2,
          entries: [
            { _id: "1", name: "Ada Lovelace", email: "ada@example.com", mealsPerWeek: "5-7", weeklyBudget: "$80-119", source: "hero:/home", utmSource: "instagram", utmMedium: "social", utmCampaign: "spring", consent: true, createdAt: "2027-01-01T12:00:00Z" },
            { _id: "2", name: "Bola B", email: "bola@example.com", mealsPerWeek: "2-4", weeklyBudget: "$50-79", source: "footer:/meals", consent: true, createdAt: "2027-01-02T12:00:00Z" },
          ],
        },
      })
    );
    const user = userEvent.setup();
    render(<AdminWaitlistPage />);

    expect(await screen.findByText(/2 people on the Toronto launch waitlist/i)).toBeInTheDocument();
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    expect(screen.getByText("bola@example.com")).toBeInTheDocument();
    expect(screen.getByText("5-7")).toBeInTheDocument();
    expect(screen.getByText("$80-119")).toBeInTheDocument();
    expect(screen.getByText("instagram / social / spring")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /export csv/i })).toBeEnabled();
    expect(screen.getByText(/import from google sheets/i)).toBeInTheDocument();
    expect(screen.getByText(/file → download/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search waitlist/i), "bola");
    await waitFor(() => expect(screen.queryByText("ada@example.com")).not.toBeInTheDocument());
    expect(screen.getByText("bola@example.com")).toBeInTheDocument();
  });

  it("previews a chosen CSV and requires the consent confirmation to import", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ success: true, data: { total: 0, entries: [] } }));
    const user = userEvent.setup();
    const { container } = render(<AdminWaitlistPage />);
    await screen.findByText(/no waitlist signups yet/i);

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const csv = "email,name\nada@example.com,Ada\nbad-row,Broken\n";
    const file = new File([csv], "waitlist.csv", { type: "text/csv" });
    // jsdom's File has no .text() yet; browsers do.
    Object.defineProperty(file, "text", { value: async () => csv });
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByText(/found/i)).toHaveTextContent(/1 person to import/i);
    const importButton = screen.getByRole("button", { name: /import 1 person/i });
    expect(importButton).toBeDisabled();
    await user.click(screen.getByLabelText(/i confirm everyone/i));
    expect(importButton).toBeEnabled();
  });
});
