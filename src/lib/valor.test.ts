import { describe, expect, it } from "vitest";
import { lerValor, mascaraValor, paraValor } from "./valor";

describe("valor", () => {
  it("fills from the cents as you type", () => {
    expect(mascaraValor("9")).toBe("0,09");
    expect(mascaraValor("90")).toBe("0,90");
    expect(mascaraValor("900")).toBe("9,00");
    expect(mascaraValor("90100")).toBe("901,00");
    expect(mascaraValor("123456")).toBe("1.234,56");
    expect(mascaraValor("")).toBe("");
  });
  it("reads back what it shows", () => {
    expect(lerValor("1.234,56")).toBe(1234.56);
    expect(lerValor(paraValor(1784))).toBe(1784);
    expect(lerValor("")).toBeNaN();
  });
});
