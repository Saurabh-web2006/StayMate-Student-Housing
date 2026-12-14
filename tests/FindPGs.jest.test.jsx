import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FindPGs from "../src/components/FindPGs";

test("integration: search input filters real PG listings by location", async () => {
  const user = userEvent.setup();
  render(
    <FindPGs
      savedPGs={[]}
      onToggleSaved={() => {}}
      listings={[
        { id: "1", name: "Campus House", location: "Patiala", price: 9000 },
        { id: "2", name: "Green Rooms", location: "Rajpura", price: 7000 },
      ]}
      persistenceKey="test:find-pgs"
    />
  );

  await user.type(screen.getByPlaceholderText("Search by PG name or location..."), "Patiala");
  await user.click(screen.getByRole("button", { name: "Search" }));

  expect(screen.getByRole("heading", { name: "Campus House" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Green Rooms" })).not.toBeInTheDocument();
});
