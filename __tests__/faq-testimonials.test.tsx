/**
 * @jest-environment jsdom
 */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import FAQ from "@/components/globals/Faq";
import Testimonials from "@/components/PageLayout/Home/Testimonials";
import TestimonialsBanner from "@/components/PageLayout/AboutUs/TestimonialsBanner";
import { getFaqs, normalizeFaqs } from "@/lib/api/faq";
import { getTestimonials, normalizeTestimonials } from "@/lib/api/testimonials";

jest.mock("@/public/images/images", () => ({
  images: () => ({ FoodMenu: "/food-menu.jpg" }),
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: (props: any) => <img alt={props.alt} />,
}));

const mockFetchJson = (payload: any, ok = true, status = 200) => {
  (fetch as jest.Mock).mockResolvedValue({
    ok,
    status,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  });
};

const groupedFaqs = {
  "General Information": [
    { _id: "f2", question: "Second?", answer: "Second answer.", order: 2, isActive: true },
    { _id: "f1", question: "First?", answer: "First answer.", order: 1, isActive: true },
    { _id: "f3", question: "Hidden?", answer: "Hidden answer.", order: 3, isActive: false },
  ],
  Delivery: [{ _id: "f4", question: "Where?", answer: "Toronto.", order: 1, isActive: true }],
};

const testimonialList = [
  { _id: "t2", name: "Ada Lovelace", role: "Nurse", location: "Scarborough", content: "Tastes like home.", rating: 4, order: 2 },
  { _id: "t1", name: "Bola Ade", location: "Brampton", content: "Best jollof.", rating: 5, order: 1 },
];

describe("faq api", () => {
  it("normalises grouped payloads, wrapped or not, sorted and active-only", () => {
    for (const payload of [groupedFaqs, { success: true, data: groupedFaqs }]) {
      const result = normalizeFaqs(payload);
      expect(Object.keys(result)).toEqual(["General Information", "Delivery"]);
      expect(result["General Information"].map((f) => f.question)).toEqual(["First?", "Second?"]);
    }
    expect(normalizeFaqs({ success: true, data: {} })).toEqual({});
    expect(normalizeFaqs(null)).toEqual({});
  });

  it("fetches /faq through the proxy path", async () => {
    mockFetchJson({ success: true, data: groupedFaqs });
    await expect(getFaqs()).resolves.toHaveProperty("Delivery");
    expect((fetch as jest.Mock).mock.calls[0][0]).toBe("/api/proxy/faq");
  });
});

describe("testimonials api", () => {
  it("normalises lists, wrapped or not, sorted by order", () => {
    for (const payload of [testimonialList, { success: true, data: testimonialList }]) {
      expect(normalizeTestimonials(payload).map((t) => t._id)).toEqual(["t1", "t2"]);
    }
    expect(normalizeTestimonials({ success: true, data: [] })).toEqual([]);
    expect(normalizeTestimonials(undefined)).toEqual([]);
  });

  it("fetches /testimonials through the proxy path", async () => {
    mockFetchJson(testimonialList);
    await expect(getTestimonials()).resolves.toHaveLength(2);
    expect((fetch as jest.Mock).mock.calls[0][0]).toBe("/api/proxy/testimonials");
  });
});

describe("FAQ component", () => {
  it("renders dynamic categories/questions and switches category", async () => {
    mockFetchJson({ success: true, data: groupedFaqs });
    render(<FAQ />);
    expect(await screen.findByText("First?")).toBeInTheDocument();
    expect(screen.getByText("First answer.")).toBeInTheDocument();
    expect(screen.queryByText(/lorem ipsum/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Delivery/ }));
    expect(await screen.findByText("Where?")).toBeInTheDocument();
  });

  it("shows a graceful error, not placeholder copy", async () => {
    mockFetchJson({ message: "nope" }, false, 500);
    render(<FAQ />);
    expect(await screen.findByText(/couldn't load our FAQs/i)).toBeInTheDocument();
    expect(screen.queryByText(/lorem ipsum/i)).not.toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    mockFetchJson({ success: true, data: {} });
    render(<FAQ />);
    expect(await screen.findByText(/No frequently asked questions/i)).toBeInTheDocument();
  });
});

describe("Testimonials components", () => {
  it("renders real testimonials with rating and attribution", async () => {
    mockFetchJson({ success: true, data: testimonialList });
    render(<Testimonials />);
    expect(await screen.findByText("Best jollof.")).toBeInTheDocument();
    expect(screen.getByText("Bola Ade")).toBeInTheDocument();
    expect(screen.getByLabelText("Rated 5 out of 5")).toBeInTheDocument();
    expect(screen.getByText("Nurse, Scarborough")).toBeInTheDocument();
  });

  it("hides the section when empty", async () => {
    mockFetchJson([]);
    const { container } = render(<Testimonials />);
    await waitForEmpty(container);
    expect(container).toBeEmptyDOMElement();
  });

  it("hides the section on error", async () => {
    mockFetchJson({ message: "nope" }, false, 500);
    const { container } = render(<Testimonials />);
    await waitForEmpty(container);
    expect(container).toBeEmptyDOMElement();
  });

  it("banner renders quotes from the API and hides when empty", async () => {
    mockFetchJson(testimonialList);
    const { unmount } = render(<TestimonialsBanner />);
    expect((await screen.findAllByText("Best jollof.")).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bola Ade, Brampton/).length).toBeGreaterThan(0);
    unmount();

    mockFetchJson([]);
    const { container } = render(<TestimonialsBanner />);
    await waitForEmpty(container);
    expect(container).toBeEmptyDOMElement();
  });
});

// Wait until the async fetch settles and the section hides itself.
async function waitForEmpty(container: HTMLElement) {
  await waitFor(() => expect(container).toBeEmptyDOMElement());
}
