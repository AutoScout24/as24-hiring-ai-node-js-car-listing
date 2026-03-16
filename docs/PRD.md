# PRD: Dynamic Filter Counts for Fuel Type & Vehicle Type

## 1. Overview
- **Goal**: Show users how many cars match each filter option in the Fuel Type and Vehicle Type filters, and prevent selection of options with zero results — improving filter discoverability and reducing dead-end searches.
- **Users**: Car buyers browsing and filtering the car listings.
- **Success Metrics**:
  - Users no longer encounter empty result sets caused by selecting zero-match filter options
  - Filter counts update dynamically as other filters change
  - No additional API round-trips (counts included in existing response)

## 2. User Stories

- **US-1**: As a car buyer, I want to see the number of available cars next to each Fuel Type option (e.g., "Petrol (5)") so that I know how many results I'll get before selecting it.
- **US-2**: As a car buyer, I want to see the number of available cars next to each Vehicle Type option (e.g., "SUV (4)") so that I can make informed filter choices.
- **US-3**: As a car buyer, I want filter options with zero available cars to be visually disabled so that I don't waste time selecting filters that return no results.
- **US-4**: As a car buyer, I want to be able to deselect a previously selected filter option even if it currently shows zero count, so that I'm not stuck with an unremovable filter.

## 3. Functional Requirements

| ID | Requirement | Priority | Notes |
|----|-------------|----------|-------|
| FR-1 | API returns facet counts for `fuelType` and `type` fields in the `/api/cars` response | Must | Counts computed after applying all filters EXCEPT the facet's own filter (faceted search pattern) |
| FR-2 | Fuel Type filter options display count in parentheses: `"Petrol (5)"` | Must | Count reflects cars matching all other active filters |
| FR-3 | Vehicle Type filter options display count in parentheses: `"SUV (4)"` | Must | Count reflects cars matching all other active filters |
| FR-4 | Filter options with count of 0 that are NOT currently selected are disabled (greyed out, non-clickable) | Must | Prevents dead-end filter selections |
| FR-5 | Filter options with count of 0 that ARE currently selected remain enabled | Must | User must be able to deselect to unblock results |
| FR-6 | Counts update dynamically when any filter changes (price, year, brand, category, etc.) | Must | Facets recalculated on every API call |
| FR-7 | FilterSidebar receives facet data from the CarListings component via props | Must | Avoids duplicate API calls |
| FR-8 | Counts display correctly on both desktop sidebar and mobile drawer | Must | Responsive behavior preserved |

## 4. Non-Functional Requirements

| ID | Requirement | Target |
|----|-------------|--------|
| NFR-1 | No additional API calls introduced | 0 extra requests — facets included in existing `/api/cars` response |
| NFR-2 | API response time not significantly impacted | < 10ms added overhead (in-memory JSON filtering) |
| NFR-3 | UI does not flash or re-layout when counts update | Smooth transitions, no layout shift |

## 5. API Contract

### Modified: `GET /api/cars`

**Request**: No changes to query parameters.

**Response** (new `facets` field added):

```json
{
  "cars": [ ... ],
  "total": 16,
  "totalResults": 8,
  "page": 1,
  "totalPages": 1,
  "facets": {
    "fuelType": {
      "Petrol": 5,
      "Diesel": 3,
      "Electric": 1,
      "Hybrid": 0,
      "CNG": 0
    },
    "type": {
      "Hatchback": 2,
      "Sedan": 3,
      "SUV": 4,
      "Luxury SUV": 1,
      "Electric": 1,
      "Hybrid": 0
    }
  }
}
```

**Facet computation logic**:
- `facets.fuelType`: Count cars matching ALL active filters EXCEPT `fuelType`. Group by each fuel type value.
- `facets.type`: Count cars matching ALL active filters EXCEPT `type`. Group by each vehicle type value.
- All known values must appear in the facets object, even if count is 0.

**Known values** (hardcoded, matching FilterSidebar):
- Fuel Types: `["Petrol", "Diesel", "Electric", "Hybrid", "CNG"]`
- Vehicle Types: `["Hatchback", "Sedan", "SUV", "Luxury SUV", "Electric", "Hybrid"]`

## 6. Data Model Changes

No data model changes required. The car objects in `data/cars.json` already contain `fuelType` and `type` fields.

## 7. Error Handling

| Scenario | Expected Behavior |
|----------|-------------------|
| API fails to compute facets | Return response without `facets` field; FilterSidebar renders without counts (graceful degradation) |
| Facet data is missing for a filter value | Display option without count, keep it enabled |
| All options in a filter group have count 0 | All unselected options disabled; user can still reset filters via "Reset All Filters" button |

## 8. Acceptance Criteria

- [ ] **AC-1**: Fuel Type filter options show count in parentheses (e.g., "Petrol (5)")
- [ ] **AC-2**: Vehicle Type filter options show count in parentheses (e.g., "SUV (4)")
- [ ] **AC-3**: Selecting a Vehicle Type filter updates Fuel Type counts (and vice versa)
- [ ] **AC-4**: Selecting any other filter (price, year, brand, category, etc.) updates both Fuel Type and Vehicle Type counts
- [ ] **AC-5**: Filter options with count 0 are visually disabled (greyed out) when not selected
- [ ] **AC-6**: A selected filter option with count 0 remains clickable for deselection
- [ ] **AC-7**: Resetting all filters restores original counts
- [ ] **AC-8**: Counts display correctly in mobile filter drawer
- [ ] **AC-9**: API response includes `facets` object with correct counts
- [ ] **AC-10**: No additional API calls are made — facets come from the existing `/api/cars` response

## 9. Out of Scope

- Filter counts for Category, Brand, Transmission, Kilometers, Price, or Year filters
- Animated count transitions
- Caching or memoization of facet data
- Server-side rendering of filter counts

## 10. Open Questions

- **Q1**: Should the count include the total across all pages, or only the current page? **Recommendation**: Total across all pages (more useful for filter decisions).
- **Q2**: Should we show "(0)" explicitly or hide the count when zero? **Recommendation**: Show "(0)" explicitly — it communicates "no results" more clearly than hiding the number.
