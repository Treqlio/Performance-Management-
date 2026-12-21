import { z } from "zod";

// Without this, zod tests whether it may compile validators with `eval`,
// which the CSP blocks and reports. Import `z` from here, not from "zod".
z.config({ jitless: true });

export { z };
