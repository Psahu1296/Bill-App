import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuickEntry, pickVariant, searchDishes } from "../src/utils/quickEntry";
import type { Dish } from "../src/types";

const dish = (name: string, sizes: string[], extra: Partial<Dish> = {}): Dish => ({
  _id: name, name, image: "", type: "veg", category: "sabji",
  variants: sizes.map((size, i) => ({ size, price: (i + 1) * 10 })),
  isAvailable: true, isFrequent: false, isOnlineAvailable: true, numberOfOrders: 0, ...extra,
});
const entry = (quantity: number, size: string | null, text: string) => ({ quantity, size, text });

test("quantity before or after the name", () => {
  assert.deepEqual(parseQuickEntry("15 roti"), entry(15, null, "roti"));
  assert.deepEqual(parseQuickEntry("  roti   15 "), entry(15, null, "roti"));
});

test("size words", () => {
  for (const raw of ["2 half dal", "2 dal half", "2 dal h", "2 HALF dal"]) {
    assert.deepEqual(parseQuickEntry(raw), entry(2, "Half", "dal"), raw);
  }
  assert.deepEqual(parseQuickEntry("dal full"), entry(1, "Full", "dal"));
  assert.deepEqual(parseQuickEntry("f dal"), entry(1, "Full", "dal"));
});

test("size only as a whole word with other text left", () => {
  assert.deepEqual(parseQuickEntry("fish"), entry(1, null, "fish"));
  assert.deepEqual(parseQuickEntry("half"), entry(1, null, "half"));
  assert.deepEqual(parseQuickEntry("2 h"), entry(2, null, "h"));
  assert.deepEqual(parseQuickEntry("constructor dal"), entry(1, null, "constructor dal"));
});

test("quantity stays within 1..200 and defaults to 1", () => {
  assert.equal(parseQuickEntry("roti").quantity, 1);
  assert.equal(parseQuickEntry("0 roti").quantity, 1);
  assert.equal(parseQuickEntry("500 roti").quantity, 200);
});

test("a lone number has no text", () => {
  assert.deepEqual(parseQuickEntry("15"), entry(15, null, ""));
  assert.deepEqual(parseQuickEntry(""), entry(1, null, ""));
});

test("search matches word prefixes of available dishes only", () => {
  const menu = [
    dish("Dal Fry", ["Half", "Full"]),
    dish("Egg bhurji (2 pc)", ["Regular"]),
    dish("Dal Tadka", ["Full"], { isAvailable: false }),
  ];
  const names = (text: string) => searchDishes(menu, text).map((d) => d.name);
  assert.deepEqual(names("DA fr"), ["Dal Fry"]);
  assert.deepEqual(names("al"), []);
  assert.deepEqual(names("pc"), ["Egg bhurji (2 pc)"]);
  assert.deepEqual(names("dal"), ["Dal Fry"]);
  assert.deepEqual(names(""), []);
});

test("search order: starts with text, then most ordered, then name", () => {
  const menu = [
    dish("Jeera Dal", ["Full"], { numberOfOrders: 99 }),
    dish("Dal Tadka", ["Full"], { numberOfOrders: 1 }),
    dish("Dal Makhani", ["Full"], { numberOfOrders: 5 }),
    dish("Dal Fry", ["Full"], { numberOfOrders: 1 }),
  ];
  assert.deepEqual(searchDishes(menu, "dal").map((d) => d.name),
    ["Dal Makhani", "Dal Fry", "Dal Tadka", "Jeera Dal"]);
});

test("asked size must exist", () => {
  const dal = dish("Dal Fry", ["Half", "Full"]);
  assert.equal(pickVariant(dal, "half")?.size, "Half");
  assert.equal(pickVariant(dish("Roti", ["Regular"]), "Half"), undefined);
});

test("default size: only, Full, Regular, first", () => {
  assert.equal(pickVariant(dish("Roti", ["Large"]), null)?.size, "Large");
  assert.equal(pickVariant(dish("Dal", ["Half", "Full"]), null)?.size, "Full");
  assert.equal(pickVariant(dish("Tea", ["Small", "Regular"]), null)?.size, "Regular");
  assert.equal(pickVariant(dish("Egg", ["Single", "Half"]), null)?.size, "Single");
});

test("search finds a dish by its other name, after the direct hits", () => {
  const menu = [
    dish("Paneer Masala", ["Full"], { numberOfOrders: 9 }),
    dish("Cottage cheese roll", ["Full"]),
    dish("Masala Chai", ["Regular"]),
    dish("Anda Chawal", ["Full"]),
    dish("Daal Fry", ["Full"], { numberOfOrders: 50 }),
    dish("Dal Tadka", ["Full"]),
  ];
  const names = (text: string) => searchDishes(menu, text).map((d) => d.name);
  assert.deepEqual(names("tea"), ["Masala Chai"]);
  assert.deepEqual(names("egg rice"), ["Anda Chawal"]);
  assert.deepEqual(names("paneer"), ["Paneer Masala", "Cottage cheese roll"]);
  assert.deepEqual(names("cottage cheese"), ["Cottage cheese roll", "Paneer Masala"]);
  assert.deepEqual(names("dal"), ["Dal Tadka", "Daal Fry"]);
  assert.deepEqual(names("te"), []);
});
