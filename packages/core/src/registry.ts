import { PostkeyError } from "@postkey/utils";
import type { AlgorithmInfo, SignatureAlgorithm } from "./algorithm.js";
import { guardAlgorithm } from "./guard.js";

export interface RegisterOptions {
  /** Required for algorithms whose status is "experimental". */
  readonly allowExperimental?: boolean | undefined;
}

export interface AlgorithmRegistry {
  /** Adds an algorithm. An id can be registered once, so nothing can silently replace an algorithm already in use. */
  registerAlgorithm(algorithm: SignatureAlgorithm, options?: RegisterOptions): void;
  /** Returns the checked algorithm, or throws UNKNOWN_ALGORITHM. There is no default to fall back to. */
  getAlgorithm(id: string): SignatureAlgorithm;
  hasAlgorithm(id: string): boolean;
  /** In registration order. */
  listAlgorithms(): AlgorithmInfo[];
}

/** Each registry is independent. To swap an implementation, register the new one under the same id in a new registry. */
export function createAlgorithmRegistry(): AlgorithmRegistry {
  const algorithms = new Map<string, SignatureAlgorithm>();
  return Object.freeze<AlgorithmRegistry>({
    registerAlgorithm(algorithm, options) {
      const guarded = guardAlgorithm(algorithm);
      const { id, status } = guarded.info;
      if (algorithms.has(id)) throw new PostkeyError("ALGORITHM_ALREADY_REGISTERED", `${id} is already registered`);
      if (status === "experimental" && options?.allowExperimental !== true) {
        throw new PostkeyError("EXPERIMENTAL_ALGORITHM", `${id} is experimental. Pass { allowExperimental: true } to register it`);
      }
      algorithms.set(id, guarded);
    },
    getAlgorithm(id) {
      const algorithm = algorithms.get(id);
      if (!algorithm) throw new PostkeyError("UNKNOWN_ALGORITHM", "No algorithm is registered under this id");
      return algorithm;
    },
    hasAlgorithm: (id) => algorithms.has(id),
    listAlgorithms: () => Array.from(algorithms.values(), ({ info }) => info),
  });
}
