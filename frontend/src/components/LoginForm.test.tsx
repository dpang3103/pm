import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { LoginForm } from "@/components/LoginForm";
import { ApiError, login } from "@/lib/api";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  login: vi.fn(),
}));

const submit = async () => {
  await userEvent.type(screen.getByLabelText("Username"), "user");
  await userEvent.type(screen.getByLabelText("Password"), "secret");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

describe("LoginForm", () => {
  it("signs in with the entered credentials", async () => {
    vi.mocked(login).mockResolvedValue({ username: "user" });
    const onSignIn = vi.fn();
    render(<LoginForm onSignIn={onSignIn} />);
    await submit();
    expect(login).toHaveBeenCalledWith("user", "secret");
    expect(onSignIn).toHaveBeenCalled();
  });

  it("shows an error when sign-in fails", async () => {
    vi.mocked(login).mockRejectedValue(
      new ApiError(401, "Incorrect username or password")
    );
    const onSignIn = vi.fn();
    render(<LoginForm onSignIn={onSignIn} />);
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incorrect username or password"
    );
    expect(onSignIn).not.toHaveBeenCalled();
  });
});
