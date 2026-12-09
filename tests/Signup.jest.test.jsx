import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Signup from "../src/components/Signup";

afterEach(cleanup);

test("signup validation prevents an incomplete registration", async () => {
  const user = userEvent.setup();
  const onAccountCreated = jest.fn();
  render(<Signup onAccountCreated={onAccountCreated} />);

  await user.click(screen.getByRole("button", { name: /create account/i }));

  expect(screen.getByText("Full name is required")).toBeInTheDocument();
  expect(screen.getByText("Email or phone number is required")).toBeInTheDocument();
  expect(onAccountCreated).not.toHaveBeenCalled();
});

test("signup displays account API failures clearly", async () => {
  const user = userEvent.setup();
  const onAccountCreated = jest.fn().mockRejectedValue(new Error("Account service is unavailable."));
  render(<Signup onAccountCreated={onAccountCreated} />);

  await user.type(screen.getByLabelText("Full Name"), "Taylor Student");
  await user.type(screen.getByLabelText("Email or Phone Number"), "taylor@example.com");
  await user.type(screen.getByLabelText("College / University"), "Example University");
  await user.type(screen.getByLabelText("Password"), "Strong!1");
  await user.type(screen.getByLabelText("Confirm Password"), "Strong!1");
  await user.click(screen.getByRole("button", { name: /create account/i }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Account service is unavailable.");
  await waitFor(() => expect(screen.getByRole("button", { name: /create account/i })).toBeEnabled());
});
