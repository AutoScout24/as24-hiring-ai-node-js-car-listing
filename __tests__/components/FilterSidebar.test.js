import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import FilterSidebar from "@/components/FilterSidebar";

// Override useSearchParams for specific tests
const mockSearchParams = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
  }),
  useSearchParams: () => mockSearchParams,
}));

const mockFacets = {
  fuelType: {
    Petrol: 8,
    Diesel: 5,
    Electric: 3,
    Hybrid: 0,
    CNG: 0,
  },
  type: {
    Hatchback: 2,
    Sedan: 2,
    SUV: 7,
    "Luxury SUV": 1,
    Electric: 3,
    Hybrid: 0,
  },
};

describe("FilterSidebar", () => {
  describe("fuel type counts", () => {
    it("displays count next to fuel type labels", () => {
      render(<FilterSidebar facets={mockFacets} />);

      expect(screen.getByText(/Petrol\s*\(8\)/)).toBeInTheDocument();
      expect(screen.getByText(/Diesel\s*\(5\)/)).toBeInTheDocument();
      expect(screen.getByText(/CNG\s*\(0\)/)).toBeInTheDocument();
    });

    it("disables fuel type options with zero count when not selected", () => {
      render(<FilterSidebar facets={mockFacets} />);

      // CNG has 0 count and is not selected — should be disabled
      const cngCheckbox = screen.getByRole("checkbox", {
        name: /CNG\s*\(0\)/,
      });
      expect(cngCheckbox).toBeDisabled();

      // Petrol has count > 0 — should be enabled
      const petrolCheckbox = screen.getByRole("checkbox", {
        name: /Petrol\s*\(8\)/,
      });
      expect(petrolCheckbox).not.toBeDisabled();
    });
  });

  describe("vehicle type counts", () => {
    it("displays count next to vehicle type labels", () => {
      render(<FilterSidebar facets={mockFacets} />);

      // SUV and Hatchback are unique to vehicle type section
      expect(screen.getByText(/SUV\s*\(7\)/)).toBeInTheDocument();
      expect(screen.getByText(/Hatchback\s*\(2\)/)).toBeInTheDocument();
      // "Hybrid (0)" appears in both sections — verify at least one exists
      const hybridLabels = screen.getAllByText(/Hybrid\s*\(0\)/);
      expect(hybridLabels.length).toBeGreaterThanOrEqual(1);
    });

    it("disables vehicle type options with zero count when not selected", () => {
      render(<FilterSidebar facets={mockFacets} />);

      // "Hybrid (0)" appears in both fuel type and vehicle type
      // Find all disabled Hybrid checkboxes — both should be disabled
      const hybridCheckboxes = screen.getAllByRole("checkbox", {
        name: /Hybrid\s*\(0\)/,
      });
      hybridCheckboxes.forEach((cb) => expect(cb).toBeDisabled());

      // SUV has count > 0 — should be enabled
      const suvCheckbox = screen.getByRole("checkbox", {
        name: /SUV\s*\(7\)/,
      });
      expect(suvCheckbox).not.toBeDisabled();
    });
  });

  describe("graceful degradation", () => {
    it("renders without counts when facets prop is undefined", () => {
      render(<FilterSidebar />);

      // Should render fuel type labels without counts
      expect(screen.getByText("Petrol")).toBeInTheDocument();
      expect(screen.getByText("Diesel")).toBeInTheDocument();

      // All checkboxes should be enabled
      const petrolCheckbox = screen.getByRole("checkbox", { name: /Petrol/ });
      expect(petrolCheckbox).not.toBeDisabled();
    });

    it("renders without counts when facets prop is null", () => {
      render(<FilterSidebar facets={null} />);

      expect(screen.getByText("Petrol")).toBeInTheDocument();
      const petrolCheckbox = screen.getByRole("checkbox", { name: /Petrol/ });
      expect(petrolCheckbox).not.toBeDisabled();
    });
  });
});
