/** Domain errors whose messages are safe to show to the user. */
export class IssueDomainError extends Error {}

export class IssueNotFoundError extends IssueDomainError {
  constructor() {
    super("This issue no longer exists.");
  }
}

export class InvalidReferenceError extends IssueDomainError {
  constructor(what: "assignee" | "cycle" | "label") {
    super(`That ${what} no longer exists. Refresh and try again.`);
  }
}
