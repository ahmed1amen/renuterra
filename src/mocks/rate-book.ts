import data from "./data/rate-book.json";
import type { RateBook } from "./types";

/** Default price-engine assumptions (the current rate book). */
export const RATE_BOOK = data as RateBook;
