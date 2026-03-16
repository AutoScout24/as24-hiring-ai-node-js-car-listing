# Technical Implementation Plan: Dynamic Filter Counts

## 1. Architecture Overview

```
  URL params change
        │
        ▼
  CarListings.js ──fetch──► /api/cars (route.js)
        │                        │
        │                  ┌─────┴──────┐
        │                  │ Filter all │
        │                  │   cars     │
        │                  └─────┬──────┘
        │                        │
        │              ┌─────────┼─────────┐
        │              ▼         ▼         ▼
        │         Main results  fuelType  type
        │         (paginated)   facets    facets
        │              └─────────┼─────────┘
        │                        │
        │◄── { cars, facets } ───┘
        │
        ▼
  FilterSidebar.js (receives facets prop)
        │
        ├── Fuel Type: "Petrol (8)" ✓  "CNG (0)" ✗ disabled
        └── Vehicle Type: "SUV (7)" ✓  "Hybrid (0)" ✗ disabled
```

**Key design**: Facets are computed server-side using the "exclude own filter" pattern. The API applies all filters except fuelType to count fuelType facets, and all filters except type to count type facets. This gives users accurate "what if I change this" counts.

## 2. Files to Create

| File | Purpose |
|------|---------|
| `__tests__/api/cars.route.test.js` | API tests for facet counts in response |
| `__tests__/components/FilterSidebar.test.js` | FilterSidebar tests for count display and disabled state |

## 3. Files to Modify

| File | Changes |
|------|---------|
| `app/api/cars/route.js` | Refactor filtering into composable functions; compute facet counts; add `facets` to response |
| `components/CarListings.js` | Store `facets` from API response; pass as prop to `FilterSidebar` |
| `components/FilterSidebar.js` | Accept `facets` prop; display counts in labels; disable zero-count unselected options |

## 4. Implementation Steps (Ordered)

### Step 1: Write API Tests (RED)

**File**: `__tests__/api/cars.route.test.js`

Tests to write:
1. Response includes `facets` object with `fuelType` and `type` keys
2. With no filters: facet counts match total cars per fuelType/type
3. All known values present in facets (including those with 0 count)
4. When `type=SUV` is selected: fuelType facets reflect only SUV cars; type facets are NOT filtered by type
5. When `fuelType=Petrol` is selected: type facets reflect only Petrol cars; fuelType facets are NOT filtered by fuelType
6. When other filters applied (e.g., `category=new`): both facet groups updated accordingly
7. Combined filters: `type=SUV&fuelType=Diesel` — verify cross-filter facet counts

**Approach**: Import the GET handler directly and call it with mock Request objects.

**Known data for assertions** (16 cars total):
- fuelType: Petrol=8, Diesel=5, Electric=3, Hybrid=0, CNG=0
- type: Hatchback=2, Sedan=2, SUV=7, Luxury SUV=1, Electric=3, Hybrid=0

### Step 2: Implement API Facet Logic (GREEN)

**File**: `app/api/cars/route.js`

Refactoring plan:
1. Define known facet values as constants:
   ```js
   const FUEL_TYPES = ["Petrol", "Diesel", "Electric", "Hybrid", "CNG"];
   const VEHICLE_TYPES = ["Hatchback", "Sedan", "SUV", "Luxury SUV", "Electric", "Hybrid"];
   ```

2. Extract individual filter functions:
   ```js
   function applySearchFilter(cars, search) { ... }
   function applyCategoryFilter(cars, category) { ... }
   function applyMakeFilter(cars, make) { ... }
   function applyModelFilter(cars, model) { ... }
   function applyYearFilter(cars, { year, minYear, maxYear }) { ... }
   function applyPriceFilter(cars, { minPrice, maxPrice }) { ... }
   function applyTypeFilter(cars, type) { ... }
   function applyTransmissionFilter(cars, transmission) { ... }
   function applyFuelTypeFilter(cars, fuelType) { ... }
   ```

3. Compute filtered sets:
   ```js
   // Apply all "base" filters (everything except fuelType and type)
   let baseFiltered = applySearchFilter([...carsData.cars], search);
   baseFiltered = applyCategoryFilter(baseFiltered, category);
   baseFiltered = applyMakeFilter(baseFiltered, make);
   // ... etc for model, year, price, transmission

   // For fuelType facets: apply type filter to base, then count by fuelType
   const forFuelFacets = applyTypeFilter(baseFiltered, type);
   const fuelTypeFacets = computeFacetCounts(forFuelFacets, "fuelType", FUEL_TYPES);

   // For type facets: apply fuelType filter to base, then count by type
   const forTypeFacets = applyFuelTypeFilter(baseFiltered, fuelType);
   const typeFacets = computeFacetCounts(forTypeFacets, "type", VEHICLE_TYPES);

   // For main results: apply both
   let filteredCars = applyTypeFilter(baseFiltered, type);
   filteredCars = applyFuelTypeFilter(filteredCars, fuelType);
   ```

4. Add helper:
   ```js
   function computeFacetCounts(cars, field, knownValues) {
     const counts = {};
     knownValues.forEach(v => { counts[v] = 0; });
     cars.forEach(car => {
       if (counts.hasOwnProperty(car[field])) {
         counts[car[field]]++;
       }
     });
     return counts;
   }
   ```

5. Include facets in response:
   ```js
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
   ```

### Step 3: Write FilterSidebar Tests (RED)

**File**: `__tests__/components/FilterSidebar.test.js`

Tests to write:
1. Renders fuel type options with counts: "Petrol (8)"
2. Renders vehicle type options with counts: "SUV (7)"
3. Zero-count unselected option is disabled
4. Selected option with zero count is NOT disabled (can deselect)
5. Graceful rendering when `facets` prop is undefined (no counts shown, all enabled)
6. Counts update when facets prop changes

**Mock setup**: Use jest.setup.js patterns for `useRouter`/`useSearchParams`. Pass `facets` as prop.

### Step 4: Update FilterSidebar Component (GREEN)

**File**: `components/FilterSidebar.js`

Changes:
1. Add `facets` prop: `function FilterSidebar({ handleClose, facets })`

2. Modify Fuel Type rendering (lines ~717-734):
   ```jsx
   {fuelTypes.map((type) => {
     const count = facets?.fuelType?.[type.name];
     const isSelected = selectedFuelType.includes(type.name);
     const isDisabled = count === 0 && !isSelected;
     return (
       <FormControlLabel
         key={type.name}
         disabled={isDisabled}
         control={
           <Checkbox
             checked={isSelected}
             onChange={() => handleFuelTypeChange(type.name)}
             size="small"
             disabled={isDisabled}
           />
         }
         label={
           <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
             {type.icon}
             <Typography variant="body2">
               {type.name}{count != null ? ` (${count})` : ""}
             </Typography>
           </Box>
         }
       />
     );
   })}
   ```

3. Apply identical pattern to Vehicle Type rendering (lines ~759-776)

4. Disabled styling: MUI `FormControlLabel` with `disabled` prop automatically greys out the label and checkbox.

### Step 5: Wire Up CarListings (GREEN)

**File**: `components/CarListings.js`

Changes:
1. Add state: `const [facets, setFacets] = useState(null);`

2. In fetchCars, store facets from response:
   ```js
   const data = await response.json();
   setCars(data.cars);
   setFacets(data.facets || null);
   ```

3. Pass facets to FilterSidebar (two locations — desktop sidebar and mobile drawer):
   ```jsx
   <FilterSidebar handleClose={toggleDrawer} facets={facets} />
   ```

### Step 6: Refactor & Verify

- Run all tests: `npm test`
- Manual verification in browser
- Check mobile drawer renders counts correctly
- Verify no layout shifts when counts appear

## 5. Configuration Changes

None required.

## 6. Testing Strategy

### Unit Tests — API (`__tests__/api/cars.route.test.js`)
| Test Case | Scenario |
|-----------|----------|
| Returns facets in response | No filters applied |
| All known values present | Including zero-count values (Hybrid, CNG) |
| fuelType facets exclude fuelType filter | Select fuelType=Petrol, verify fuelType facets ignore that selection |
| type facets exclude type filter | Select type=SUV, verify type facets ignore that selection |
| Cross-filter interaction | type=SUV affects fuelType counts |
| Other filters affect facets | category=new reduces both facet counts |
| Combined filters | Multiple filters applied simultaneously |

### Unit Tests — FilterSidebar (`__tests__/components/FilterSidebar.test.js`)
| Test Case | Scenario |
|-----------|----------|
| Counts displayed | "Petrol (8)" in fuel type label |
| Zero-count disabled | CNG (0) checkbox is disabled |
| Selected zero-count enabled | Selected option with 0 count remains clickable |
| No facets graceful | facets=undefined renders normally without counts |
| Both filter sections | Vehicle type also shows counts |

### Edge Cases
- All options in a group have 0 count (all disabled except selected)
- Data has vehicle types not in known list (e.g., "Luxury Sedan") — ignored in facets
- Empty search results — all facets show 0

## 7. Dependencies

No new dependencies required. All changes use existing:
- Next.js API routes
- React props
- MUI `FormControlLabel` `disabled` prop

## 8. Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| API refactoring breaks existing filter behavior | High | Comprehensive API tests written first; existing response shape preserved |
| Facet computation adds latency | Low | In-memory JSON with 16 cars; negligible overhead |
| Layout shift when counts appear | Medium | Counts always shown (even "(0)"), consistent label width |
| "Luxury Sedan" in data not in known types | Low | Only known values appear in facets; data values not in list are silently ignored |
| Mobile drawer doesn't receive facets | Medium | Both desktop and mobile FilterSidebar instances receive same facets prop |
