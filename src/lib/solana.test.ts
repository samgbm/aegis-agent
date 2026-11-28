import { describe, expect, it } from "vitest";
import { lamportsToSol, sumTokenBalance, type ParsedTokenAccount } from "./solana";

function tokenAccount(uiAmountString: string | null | undefined): ParsedTokenAccount {
  return { account: { data: { parsed: { info: { tokenAmount: { uiAmountString } } } } } };
}

describe("lamportsToSol", () => {
  it("converts lamports to SOL", () => {
    expect(lamportsToSol(0)).toBe(0);
    expect(lamportsToSol(500_000_000)).toBe(0.5);
    expect(lamportsToSol(2_345_678_901)).toBeCloseTo(2.345678901, 9);
  });
});

describe("sumTokenBalance", () => {
  it("is zero when the wallet has no token account for the mint", () => {
    expect(sumTokenBalance([])).toBe(0);
  });

  it("sums the balance across several token accounts", () => {
    expect(sumTokenBalance([tokenAccount("10.5"), tokenAccount("0.25")])).toBe(10.75);
  });

  it("ignores accounts whose data is missing or not parsed", () => {
    const unparsed: ParsedTokenAccount = { account: { data: {} } };

    expect(sumTokenBalance([tokenAccount("3"), tokenAccount(null), unparsed])).toBe(3);
    expect(sumTokenBalance([tokenAccount("not-a-number"), tokenAccount("2")])).toBe(2);
  });
});
