export function minIndex<T>(arr: T[], f: (t: T, i: number) => number) {
  return arr.reduce<[number, number]>(
    (p, c, i) => {
      const r = f(c, i);
      return r < p[1] ? [i, r] : p;
    },
    [-1, Infinity],
  )[0];
}

export function assertNever(n: never): never {
  throw new Error(`Unexpected value ${String(n)}`);
}
