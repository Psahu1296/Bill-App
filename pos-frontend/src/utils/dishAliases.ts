/** Words that name the same food. */
const GROUPS = [
  ["tea", "chai"],
  ["roti", "chapati"],
  ["curd", "dahi"],
  ["rice", "chawal"],
  ["egg", "anda"],
  ["chicken", "murga"],
  ["lentil", "dal", "daal"],
  ["bread", "pav"],
  ["water", "pani"],
  ["potato", "aloo"],
  ["cottage cheese", "paneer"],
  ["onion", "pyaz"],
  ["buttermilk", "chaas"],
].map((group) => group.map((phrase) => phrase.split(" ")));

/** Other ways to say the typed words: each known word or phrase swapped for its partners. */
export function aliasQueries(words: string[]): string[][] {
  let queries = [words];
  for (const group of GROUPS) {
    queries = queries.flatMap((query) => {
      for (const phrase of group) {
        // Whole words only, so a half-typed word does not pull in unrelated dishes.
        const at = query.findIndex((_, i) => phrase.every((word, j) => query[i + j] === word));
        if (at === -1) continue;
        const swapped = group
          .filter((other) => other !== phrase)
          .map((other) => [...query.slice(0, at), ...other, ...query.slice(at + phrase.length)]);
        return [query, ...swapped];
      }
      return [query];
    });
  }
  return queries.slice(1);
}
