import { describe, expect, it } from "vitest";

import { mapGithubProfile, splitFullName } from "@/lib/github-profile";

describe("splitFullName", () => {
  it("splits first name and last name", () => {
    expect(splitFullName("Ada Lovelace")).toEqual({ firstName: "Ada", lastName: "Lovelace" });
  });

  it("keeps compound last names together", () => {
    expect(splitFullName("Feyo Chávez López")).toEqual({ firstName: "Feyo", lastName: "Chávez López" });
  });

  it("handles a single name", () => {
    expect(splitFullName("Linus")).toEqual({ firstName: "Linus", lastName: null });
  });

  it("collapses extra whitespace", () => {
    expect(splitFullName("  Grace   Hopper ")).toEqual({ firstName: "Grace", lastName: "Hopper" });
  });

  it("returns nulls for missing names", () => {
    expect(splitFullName(null)).toEqual({ firstName: null, lastName: null });
    expect(splitFullName("   ")).toEqual({ firstName: null, lastName: null });
  });
});

describe("mapGithubProfile", () => {
  it("maps professional profile fields", () => {
    expect(
      mapGithubProfile({
        id: 123,
        login: "AdaL",
        name: "Ada Lovelace",
        email: "Ada@Example.com",
        avatar_url: "https://avatars.githubusercontent.com/u/123",
        company: " Analytical Engines ",
        location: "London",
        bio: "",
      }),
    ).toEqual({
      id: "123",
      name: "Ada Lovelace",
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.com",
      image: "https://avatars.githubusercontent.com/u/123",
      githubLogin: "adal",
      company: "Analytical Engines",
      location: "London",
      bio: null,
    });
  });

  it("falls back to the login when the profile has no name", () => {
    const user = mapGithubProfile({ id: 1, login: "octocat", name: null, email: null });
    expect(user.name).toBe("octocat");
    expect(user.firstName).toBeNull();
    expect(user.email).toBeNull();
  });
});
