import { NextResponse } from "next/server";
import carsData from "@/data/cars.json";

const FUEL_TYPES = ["Petrol", "Diesel", "Electric", "Hybrid", "CNG"];
const VEHICLE_TYPES = [
  "Hatchback",
  "Sedan",
  "SUV",
  "Luxury SUV",
  "Electric",
  "Hybrid",
];

function applySearchFilter(cars, search) {
  if (!search) return cars;
  const searchLower = search.toLowerCase();
  return cars.filter(
    (car) =>
      car.make.toLowerCase().includes(searchLower) ||
      car.model.toLowerCase().includes(searchLower) ||
      (car.type && car.type.toLowerCase().includes(searchLower)) ||
      (car.city && car.city.toLowerCase().includes(searchLower)) ||
      (car.description && car.description.toLowerCase().includes(searchLower))
  );
}

function applyCategoryFilter(cars, category) {
  if (!category) return cars;
  const categoryValues = category.split(",").map((c) => c.toLowerCase());
  return cars.filter((car) =>
    categoryValues.includes(car.category?.toLowerCase())
  );
}

function applyMakeFilter(cars, make) {
  if (!make) return cars;
  const makeValues = make.split(",").map((m) => m.toLowerCase());
  return cars.filter((car) =>
    makeValues.some((m) => car.make.toLowerCase().includes(m))
  );
}

function applyModelFilter(cars, model) {
  if (!model) return cars;
  const modelValues = model.split(",").map((m) => m.toLowerCase());
  return cars.filter((car) =>
    modelValues.some((m) => car.model.toLowerCase().includes(m))
  );
}

function applyYearFilter(cars, { year, minYear, maxYear }) {
  let result = cars;
  if (year) {
    result = result.filter((car) => car.year === parseInt(year));
  }
  if (minYear && maxYear) {
    result = result.filter(
      (car) => car.year >= parseInt(minYear) && car.year <= parseInt(maxYear)
    );
  } else if (minYear) {
    result = result.filter((car) => car.year >= parseInt(minYear));
  } else if (maxYear) {
    result = result.filter((car) => car.year <= parseInt(maxYear));
  }
  return result;
}

function applyPriceFilter(cars, { minPrice, maxPrice }) {
  let result = cars;
  if (minPrice) {
    result = result.filter((car) => car.price >= parseInt(minPrice));
  }
  if (maxPrice) {
    result = result.filter((car) => car.price <= parseInt(maxPrice));
  }
  return result;
}

function applyTypeFilter(cars, type) {
  if (!type) return cars;
  const typeValues = type.split(",").map((t) => t.toLowerCase());
  return cars.filter((car) =>
    typeValues.some((t) => car.type.toLowerCase().includes(t))
  );
}

function applyTransmissionFilter(cars, transmission) {
  if (!transmission) return cars;
  const transmissionValues = transmission
    .split(",")
    .map((t) => t.toLowerCase());
  return cars.filter((car) =>
    transmissionValues.some((t) =>
      car.transmission.toLowerCase().includes(t)
    )
  );
}

function applyFuelTypeFilter(cars, fuelType) {
  if (!fuelType) return cars;
  const fuelTypeValues = fuelType.split(",").map((f) => f.toLowerCase());
  return cars.filter((car) =>
    fuelTypeValues.some((f) => car.fuelType.toLowerCase().includes(f))
  );
}

function computeFacetCounts(cars, field, knownValues) {
  const counts = {};
  knownValues.forEach((v) => {
    counts[v] = 0;
  });
  cars.forEach((car) => {
    if (car[field] && counts.hasOwnProperty(car[field])) {
      counts[car[field]]++;
    }
  });
  return counts;
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page")) || 1;
    const limit = parseInt(searchParams.get("limit")) || 12;
    const make = searchParams.get("make");
    const model = searchParams.get("model");
    const year = searchParams.get("year");
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const type = searchParams.get("type");
    const transmission = searchParams.get("transmission");
    const fuelType = searchParams.get("fuelType");
    const minYear = searchParams.get("minYear");
    const maxYear = searchParams.get("maxYear");
    const sortBy = searchParams.get("sortBy") || "price";
    const sortOrder = searchParams.get("sortOrder") || "asc";
    const search = searchParams.get("search");
    const category = searchParams.get("category");

    // Apply all base filters (everything except fuelType and type)
    let baseFiltered = applySearchFilter([...carsData.cars], search);
    baseFiltered = applyCategoryFilter(baseFiltered, category);
    baseFiltered = applyMakeFilter(baseFiltered, make);
    baseFiltered = applyModelFilter(baseFiltered, model);
    baseFiltered = applyYearFilter(baseFiltered, { year, minYear, maxYear });
    baseFiltered = applyPriceFilter(baseFiltered, { minPrice, maxPrice });
    baseFiltered = applyTransmissionFilter(baseFiltered, transmission);

    // Compute facets: each excludes its own filter but includes the other
    const forFuelFacets = applyTypeFilter(baseFiltered, type);
    const fuelTypeFacets = computeFacetCounts(
      forFuelFacets,
      "fuelType",
      FUEL_TYPES
    );

    const forTypeFacets = applyFuelTypeFilter(baseFiltered, fuelType);
    const typeFacets = computeFacetCounts(forTypeFacets, "type", VEHICLE_TYPES);

    // Apply both filters for main results
    let filteredCars = applyTypeFilter(baseFiltered, type);
    filteredCars = applyFuelTypeFilter(filteredCars, fuelType);

    // Apply sorting
    if (sortBy) {
      filteredCars.sort((a, b) => {
        let aValue = a[sortBy];
        let bValue = b[sortBy];

        // Handle string vs number comparison
        if (typeof aValue === "string" && typeof bValue === "string") {
          aValue = aValue.toLowerCase();
          bValue = bValue.toLowerCase();
        }

        if (sortOrder === "asc") {
          return aValue > bValue ? 1 : -1;
        } else {
          return aValue < bValue ? 1 : -1;
        }
      });
    }

    // Apply pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedCars = filteredCars.slice(startIndex, endIndex);

    return NextResponse.json({
      cars: paginatedCars,
      total: filteredCars.length,
      totalResults: filteredCars.length,
      page,
      totalPages: Math.ceil(filteredCars.length / limit),
      facets: {
        fuelType: fuelTypeFacets,
        type: typeFacets,
      },
    });
  } catch (error) {
    console.error("Error in cars API:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
