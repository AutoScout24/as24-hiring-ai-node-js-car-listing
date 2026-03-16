/**
 * @jest-environment node
 */
import { GET } from "@/app/api/cars/route";

// Helper to create a mock Request with query params
function createRequest(params = {}) {
  const url = new URL("http://localhost:3000/api/cars");
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, value);
  });
  return new Request(url.toString());
}

describe("GET /api/cars", () => {
  describe("facets in response", () => {
    it("returns facets object with fuelType and type keys", async () => {
      const response = await GET(createRequest());
      const data = await response.json();

      expect(data).toHaveProperty("facets");
      expect(data.facets).toHaveProperty("fuelType");
      expect(data.facets).toHaveProperty("type");
    });

    it("returns correct fuelType counts with no filters", async () => {
      const response = await GET(createRequest());
      const data = await response.json();

      expect(data.facets.fuelType).toEqual({
        Petrol: 8,
        Diesel: 5,
        Electric: 3,
        Hybrid: 0,
        CNG: 0,
      });
    });

    it("returns correct vehicle type counts with no filters", async () => {
      const response = await GET(createRequest());
      const data = await response.json();

      expect(data.facets.type).toEqual({
        Hatchback: 2,
        Sedan: 2,
        SUV: 7,
        "Luxury SUV": 1,
        Electric: 3,
        Hybrid: 0,
      });
    });

    it("includes all known values even when count is 0", async () => {
      const response = await GET(createRequest());
      const data = await response.json();

      expect(data.facets.fuelType).toHaveProperty("CNG", 0);
      expect(data.facets.fuelType).toHaveProperty("Hybrid", 0);
      expect(data.facets.type).toHaveProperty("Hybrid", 0);
    });

    it("fuelType facets exclude fuelType filter (show counts as if fuelType not applied)", async () => {
      const withoutFilter = await GET(createRequest());
      const dataWithout = await withoutFilter.json();

      const withFilter = await GET(createRequest({ fuelType: "Petrol" }));
      const dataWith = await withFilter.json();

      // fuelType facets should be identical whether fuelType filter is on or off
      expect(dataWith.facets.fuelType).toEqual(dataWithout.facets.fuelType);
    });

    it("type facets exclude type filter (show counts as if type not applied)", async () => {
      const withoutFilter = await GET(createRequest());
      const dataWithout = await withoutFilter.json();

      const withFilter = await GET(createRequest({ type: "SUV" }));
      const dataWith = await withFilter.json();

      // type facets should be identical whether type filter is on or off
      expect(dataWith.facets.type).toEqual(dataWithout.facets.type);
    });

    it("type filter affects fuelType facets (cross-filter interaction)", async () => {
      const response = await GET(createRequest({ type: "SUV" }));
      const data = await response.json();

      // fuelType counts should only reflect cars that are SUVs
      const totalFuelCount = Object.values(data.facets.fuelType).reduce(
        (a, b) => a + b,
        0
      );
      expect(totalFuelCount).toBe(8); // 7 SUVs + 1 Luxury SUV (includes match)
    });

    it("fuelType filter affects type facets (cross-filter interaction)", async () => {
      const response = await GET(createRequest({ fuelType: "Diesel" }));
      const data = await response.json();

      // type counts should only reflect cars that are Diesel
      const totalTypeCount = Object.values(data.facets.type).reduce(
        (a, b) => a + b,
        0
      );
      expect(totalTypeCount).toBe(5); // 5 Diesel cars in dataset
    });

    it("other filters (category) affect both facet groups", async () => {
      const allResponse = await GET(createRequest());
      const allData = await allResponse.json();

      const filteredResponse = await GET(createRequest({ category: "new" }));
      const filteredData = await filteredResponse.json();

      const allFuelTotal = Object.values(allData.facets.fuelType).reduce(
        (a, b) => a + b,
        0
      );
      const filteredFuelTotal = Object.values(
        filteredData.facets.fuelType
      ).reduce((a, b) => a + b, 0);

      expect(filteredFuelTotal).toBeLessThanOrEqual(allFuelTotal);
      expect(filteredFuelTotal).toBeGreaterThan(0);
    });

    it("combined type and fuelType filters compute facets correctly", async () => {
      const response = await GET(
        createRequest({ type: "SUV", fuelType: "Diesel" })
      );
      const data = await response.json();

      // fuelType facets: filtered by type=SUV only (fuelType excluded)
      const fuelTotal = Object.values(data.facets.fuelType).reduce(
        (a, b) => a + b,
        0
      );
      // type facets: filtered by fuelType=Diesel only (type excluded)
      const typeTotal = Object.values(data.facets.type).reduce(
        (a, b) => a + b,
        0
      );

      expect(fuelTotal).toBe(8); // 7 SUVs + 1 Luxury SUV (includes match)
      expect(typeTotal).toBe(5); // 5 Diesel cars total
    });

    it("facets reflect total across all pages, not just current page", async () => {
      const response = await GET(createRequest({ page: "1", limit: "2" }));
      const data = await response.json();

      // Even with limit=2, facet counts should reflect all matching cars
      const fuelTotal = Object.values(data.facets.fuelType).reduce(
        (a, b) => a + b,
        0
      );
      expect(fuelTotal).toBe(16); // All 16 cars
    });
  });

  describe("existing functionality preserved", () => {
    it("still returns cars, total, page, totalPages", async () => {
      const response = await GET(createRequest());
      const data = await response.json();

      expect(data).toHaveProperty("cars");
      expect(data).toHaveProperty("total");
      expect(data).toHaveProperty("page");
      expect(data).toHaveProperty("totalPages");
      expect(Array.isArray(data.cars)).toBe(true);
    });

    it("filtering by type still works for main results", async () => {
      const response = await GET(createRequest({ type: "SUV" }));
      const data = await response.json();

      expect(data.totalResults).toBe(8); // 7 SUVs + 1 Luxury SUV (includes match)
      data.cars.forEach((car) => {
        expect(car.type.toLowerCase()).toContain("suv");
      });
    });

    it("filtering by fuelType still works for main results", async () => {
      const response = await GET(createRequest({ fuelType: "Electric" }));
      const data = await response.json();

      expect(data.totalResults).toBe(3);
      data.cars.forEach((car) => {
        expect(car.fuelType.toLowerCase()).toContain("electric");
      });
    });
  });
});
