import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FindPGs from "../src/components/FindPGs";

const listings = [
  {
    id: "pg-1",
    name: "North Campus House",
    location: "Patiala",
    price: 9200,
    room: "Double",
    type: "Boys PG",
    rating: 4.2,
    reviews: 10,
    distance: "Near campus",
    amenities: ["Wi-Fi"],
    image: "",
  },
  {
    id: "pg-2",
    name: "Green View",
    location: "Rajpura",
    price: 7200,
    room: "Single",
    type: "Girls PG",
    rating: 4.8,
    reviews: 12,
    distance: "Near campus",
    amenities: ["Laundry"],
    image: "",
  },
  {
    id: "pg-3",
    name: "City Rooms",
    location: "Patiala",
    price: 11200,
    room: "Double",
    type: "Co-living",
    rating: 4.5,
    reviews: 8,
    distance: "Near campus",
    amenities: ["Parking"],
    image: "",
  },
];

function renderFindPGs(overrides = {}) {
  return render(
    <FindPGs
      userName="Student"
      savedPGs={[]}
      onToggleSaved={() => {}}
      listings={listings}
      persistenceKey={`test:${Math.random()}`}
      {...overrides}
    />
  );
}

function visiblePropertyNames() {
  return screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("sorting changes the listing order by price and rating", async () => {
  const user = userEvent.setup();
  renderFindPGs();
  const sort = screen.getByRole("combobox", { name: "Sort properties" });

  expect(visiblePropertyNames()).toEqual(["North Campus House", "Green View", "City Rooms"]);
  await user.selectOptions(sort, "price-low-high");
  expect(visiblePropertyNames()).toEqual(["Green View", "North Campus House", "City Rooms"]);

  await user.selectOptions(sort, "price-high-low");
  expect(visiblePropertyNames()).toEqual(["City Rooms", "North Campus House", "Green View"]);

  await user.selectOptions(sort, "highest-rated");
  expect(visiblePropertyNames()).toEqual(["Green View", "City Rooms", "North Campus House"]);
});

test("search, budget, room, and PG type filters compose and clear together", async () => {
  const user = userEvent.setup();
  renderFindPGs();
  const search = screen.getByPlaceholderText("Search by PG name or location...");

  await user.type(search, "patiala");
  expect(visiblePropertyNames()).toHaveLength(3);
  await user.click(screen.getByRole("button", { name: "Search" }));
  expect(visiblePropertyNames()).toEqual(["North Campus House", "City Rooms"]);

  await user.selectOptions(screen.getByRole("combobox", { name: "Budget" }), "₹8,000 - ₹10,000");
  await user.selectOptions(screen.getByRole("combobox", { name: "Room Type" }), "Double");
  await user.selectOptions(screen.getByRole("combobox", { name: "PG Type" }), "Boys PG");
  expect(visiblePropertyNames()).toEqual(["North Campus House"]);

  await user.click(screen.getByRole("button", { name: "Clear Filters" }));
  expect(visiblePropertyNames()).toHaveLength(3);
  expect(search).toHaveValue("");
});

test("a newly created listing without optional distance or amenities can be opened and booked", async () => {
  const user = userEvent.setup();
  const newListing = { ...listings[1], distance: undefined, amenities: undefined };
  const onBook = jest.fn();
  renderFindPGs({ listings: [newListing], onBook });

  await user.click(screen.getByRole("button", { name: /view details/i }));
  expect(screen.getByRole("heading", { name: "Green View", level: 1 })).toBeInTheDocument();
  expect(screen.getByText(/located rajpura/i)).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: /request to book/i }));
  expect(onBook).toHaveBeenCalledWith(newListing);
});
