import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseLotExpiry,
  getNewestLot,
  getDefaultLotId,
  sortLotsByNewest,
} from "../src/lib/lots";
import type { ProductLot } from "../src/lib/types";

describe("lots utility", () => {
  describe("parseLotExpiry", () => {
    it("returns timestamp for valid ISO date string", () => {
      const ts = parseLotExpiry("2028-10-01T00:00:00.000Z");
      assert.equal(ts, new Date("2028-10-01T00:00:00.000Z").getTime());
    });

    it("returns null for null, undefined, or empty string", () => {
      assert.equal(parseLotExpiry(null), null);
      assert.equal(parseLotExpiry(undefined), null);
      assert.equal(parseLotExpiry(""), null);
    });

    it("returns null for invalid date string", () => {
      assert.equal(parseLotExpiry("invalid-date-string"), null);
    });
  });

  describe("getNewestLot and getDefaultLotId edge cases", () => {
    it("handles 0 lots / empty array", () => {
      assert.equal(getNewestLot([]), undefined);
      assert.equal(getDefaultLotId([]), "");
    });

    it("handles null / undefined lots", () => {
      assert.equal(getNewestLot(null), undefined);
      assert.equal(getNewestLot(undefined), undefined);
      assert.equal(getDefaultLotId(null), "");
      assert.equal(getDefaultLotId(undefined), "");
    });

    it("handles 1 lot without expiration date", () => {
      const lots: ProductLot[] = [
        {
          id: "lot-1",
          label: "Lot sans numéro",
          lotNumber: null,
          expiresAt: null,
          price: 1500,
          quantity: 10,
        },
      ];
      assert.equal(getNewestLot(lots)?.id, "lot-1");
      assert.equal(getDefaultLotId(lots), "lot-1");
    });

    it("handles 1 lot with expiration date", () => {
      const lots: ProductLot[] = [
        {
          id: "lot-1",
          label: "Lot 01",
          lotNumber: "01",
          expiresAt: "2029-05-01T00:00:00.000Z",
          price: 2000,
          quantity: 5,
        },
      ];
      assert.equal(getNewestLot(lots)?.id, "lot-1");
      assert.equal(getDefaultLotId(lots), "lot-1");
    });

    it("handles multiple lots with different expiration dates - chooses the latest/newest expiry", () => {
      const lots: ProductLot[] = [
        {
          id: "lot-old",
          label: "Lot 01 (earlier)",
          lotNumber: "01",
          expiresAt: "2027-01-01T00:00:00.000Z",
          price: 1200,
          quantity: 4,
        },
        {
          id: "lot-newest",
          label: "Lot 03 (newest)",
          lotNumber: "03",
          expiresAt: "2030-12-31T00:00:00.000Z",
          price: 1300,
          quantity: 8,
        },
        {
          id: "lot-mid",
          label: "Lot 02 (middle)",
          lotNumber: "02",
          expiresAt: "2028-06-15T00:00:00.000Z",
          price: 1250,
          quantity: 6,
        },
      ];
      const newest = getNewestLot(lots);
      assert.equal(newest?.id, "lot-newest");
      assert.equal(getDefaultLotId(lots), "lot-newest");
    });

    it("handles multiple lots without expiration dates - chooses latest added lot", () => {
      const lots: ProductLot[] = [
        {
          id: "lot-first",
          label: "Lot First",
          lotNumber: null,
          expiresAt: null,
          price: 1000,
          quantity: 3,
        },
        {
          id: "lot-latest",
          label: "Lot Latest",
          lotNumber: null,
          expiresAt: null,
          price: 1000,
          quantity: 7,
        },
      ];
      assert.equal(getNewestLot(lots)?.id, "lot-latest");
      assert.equal(getDefaultLotId(lots), "lot-latest");
    });

    it("handles mixed lots (some with expiry date, some without) - prioritizes lot with newest expiry date", () => {
      const lots: ProductLot[] = [
        {
          id: "lot-no-date",
          label: "Lot sans numéro",
          lotNumber: null,
          expiresAt: null,
          price: 900,
          quantity: 5,
        },
        {
          id: "lot-with-date",
          label: "Lot 01 · 7AE5C3",
          lotNumber: "01",
          expiresAt: "2028-10-01T00:00:00.000Z",
          price: 950,
          quantity: 2,
        },
      ];
      assert.equal(getNewestLot(lots)?.id, "lot-with-date");
      assert.equal(getDefaultLotId(lots), "lot-with-date");
    });

    it("handles multiple lots with identical expiration date - breaks tie with latest lot in list", () => {
      const lots: ProductLot[] = [
        {
          id: "lot-a",
          label: "Lot A",
          lotNumber: "01",
          expiresAt: "2029-05-01T00:00:00.000Z",
          price: 1060,
          quantity: 2,
        },
        {
          id: "lot-b",
          label: "Lot B",
          lotNumber: "02",
          expiresAt: "2029-05-01T00:00:00.000Z",
          price: 1060,
          quantity: 8,
        },
      ];
      assert.equal(getNewestLot(lots)?.id, "lot-b");
    });

    it("prioritizes saleable (in-stock) lots over depleted lots", () => {
      const lots: ProductLot[] = [
        {
          id: "lot-depleted-newer-date",
          label: "Lot Depleted",
          lotNumber: "01",
          expiresAt: "2031-01-01T00:00:00.000Z",
          price: 2500,
          quantity: 0, // out of stock!
        },
        {
          id: "lot-available",
          label: "Lot Available",
          lotNumber: "02",
          expiresAt: "2029-05-01T00:00:00.000Z",
          price: 2500,
          quantity: 5, // in stock!
        },
      ];
      // Should pick the available lot so user can immediately buy/add to cart
      assert.equal(getNewestLot(lots)?.id, "lot-available");
      assert.equal(getDefaultLotId(lots), "lot-available");
    });

    it("falls back cleanly when all lots are depleted (quantity = 0)", () => {
      const lots: ProductLot[] = [
        {
          id: "lot-1",
          label: "Lot 1",
          lotNumber: "01",
          expiresAt: "2028-01-01T00:00:00.000Z",
          price: 1000,
          quantity: 0,
        },
        {
          id: "lot-2",
          label: "Lot 2",
          lotNumber: "02",
          expiresAt: "2029-01-01T00:00:00.000Z",
          price: 1000,
          quantity: 0,
        },
      ];
      // When all are depleted, picks newest among all lots without crashing
      assert.equal(getNewestLot(lots)?.id, "lot-2");
    });
  });

  describe("sortLotsByNewest", () => {
    it("sorts newest saleable lots first", () => {
      const lots: ProductLot[] = [
        {
          id: "depleted-2035",
          label: "Depleted",
          lotNumber: null,
          expiresAt: "2035-01-01T00:00:00.000Z",
          price: 500,
          quantity: 0,
        },
        {
          id: "available-2027",
          label: "Available 2027",
          lotNumber: null,
          expiresAt: "2027-01-01T00:00:00.000Z",
          price: 500,
          quantity: 2,
        },
        {
          id: "available-2029",
          label: "Available 2029",
          lotNumber: null,
          expiresAt: "2029-01-01T00:00:00.000Z",
          price: 500,
          quantity: 10,
        },
        {
          id: "available-no-date",
          label: "Available No Date",
          lotNumber: null,
          expiresAt: null,
          price: 500,
          quantity: 4,
        },
      ];

      const sorted = sortLotsByNewest(lots);
      assert.deepEqual(
        sorted.map((l) => l.id),
        [
          "available-2029",
          "available-2027",
          "available-no-date",
          "depleted-2035",
        ],
      );
    });
  });
});
