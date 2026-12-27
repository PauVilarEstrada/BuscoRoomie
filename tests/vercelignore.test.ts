import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

/** Vercel aplica .vercelignore antes del build: no puede excluir nada que este necesite. */
describe(".vercelignore", () => {
  it("no excluye código ni recursos del build", () => {
    const ignored = execFileSync(
      "git",
      ["ls-files", "-ci", "--exclude-from=.vercelignore", "--", "src", "api", "server", "shared", "public", "scripts", "db", "index.html"],
      { encoding: "utf8" },
    );
    expect(ignored).toBe("");
  });
});
