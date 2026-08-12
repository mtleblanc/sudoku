export function minIndex<T>(arr: T[], f: (t: T, i: number) => number) {
  return arr.reduce(
    (p, c, i) => {
      const r = f(c, i);
      if (r < p[1]) {
        return [i, r];
      }
      return p;
    },
    [-1, Infinity],
  )[0];
}
