// Self-check: npx tsx apps/web/src/lib/pagination.check.ts
import assert from "node:assert/strict";
import { pageCount, pageNumber, pagesToShow } from "./pagination";

assert.equal(pageNumber("3"), 3);
for (const bad of ["0", "-1", "1.5", "abc", "", "1e9", "99999999", null, undefined]) assert.equal(pageNumber(bad), 1, String(bad));
assert.deepEqual([pageCount(0, 20), pageCount(20, 20), pageCount(21, 20)], [1, 1, 2]);
assert.deepEqual(pagesToShow(1, 1), [1]);
assert.deepEqual(pagesToShow(1, 6), [1, 2, null, 6]);
assert.deepEqual(pagesToShow(4, 7), [1, 2, 3, 4, 5, 6, 7]);
assert.deepEqual(pagesToShow(6, 12), [1, null, 5, 6, 7, null, 12]);
assert.deepEqual(pagesToShow(12, 12), [1, null, 11, 12]);
console.log("pagination ok");
