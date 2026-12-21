import { describe, expect, it } from "vitest";
import { linkBuscaPastaDrive } from "./pasta-drive";

describe("linkBuscaPastaDrive", () => {
  it("monta a busca do Drive pelo nome entre aspas", () => {
    expect(linkBuscaPastaDrive("Maria  da Silva")).toBe(
      "https://drive.google.com/drive/search?q=%22Maria%20da%20Silva%22",
    );
  });

  it("não monta link sem nome", () => {
    expect(linkBuscaPastaDrive("  ")).toBeNull();
    expect(linkBuscaPastaDrive(null)).toBeNull();
  });
});
