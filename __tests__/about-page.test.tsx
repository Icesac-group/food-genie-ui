import { render, screen } from "@testing-library/react";
import AboutUsSection from "@/components/PageLayout/AboutUs/AboutUsSection";
jest.mock("@/public/images/images", () => ({ images: () => ({ FoodMenu: "x", cookDeliverImg: "y", buildMenuImg: "z" }) }));
jest.mock("next/image", () => ({ __esModule: true, default: (p:any) => <img alt={p.alt} /> }));
describe("About page", () => {
  it("renders hero, story, pillars and CTA without fabricated claims", () => {
    render(<AboutUsSection />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/home-style Nigerian meals/i);
    expect(screen.getByText(/Too busy to cook/i)).toBeInTheDocument();
    expect(screen.getAllByText(/minimum of 3 meals/i)[0]).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Build Your Week/i })).toHaveAttribute("href", "/subscribe");
    expect(screen.queryByText(/hundreds of Nigerians/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Go to Dashboard/i)).not.toBeInTheDocument();
  });
});
