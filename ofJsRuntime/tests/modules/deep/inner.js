import { count, increase } from "../counter.js";
export * as counter from "../counter";
export const seen = () => count;
export const meta = import.meta;
export { increase };
export function draw() { throw Error("only the callbacks of the main file count"); }
