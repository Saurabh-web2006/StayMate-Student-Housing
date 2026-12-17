import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Signup from "../src/components/Signup";

afterEach(cleanup);

test("signup shows required field messages when submitted empty", async () => {
  const user = userEvent.setup();
  const onAccountCreated = jest.fn();
  render(<Signup onAccountCreated={onAccountCreated} />);

  await user.click(screen.getByRole("button", { name: /create account/i }));

  expect(screen.getByText("Full name is required")).toBeInTheDocument();
  expect(screen.getByText("Email or phone number is required")).toBeInTheDocument();
  expect(onAccountCreated).not.toHaveBeenCalled();
});
