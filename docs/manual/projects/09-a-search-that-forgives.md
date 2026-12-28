# Project 9: A search that forgives

**In short:** a small search engine that finds what people *mean*: without accents, with typing mistakes, and in Arabic.

**Size:** a weekend for the first half, a week for all of it. **Language:** TypeScript; a second time in C if you like it. **You need first:** nothing but strings and arrays. **In the site:** [chapter 7](../07-rooms-of-words.md).

## What you are building

A package with one function, and a page to try it on:

```ts
const search = createSearch(books, { fields: { title: 3, author: 1 } });
search('مدرسه');    // finds مدرسة الحياة
search('lerning');  // finds The Art of Learning
```

Every hit says how good it is and which letters matched, so that the page can mark them.

## The idea

Three steps, and each can be made better alone:

1. **Fold.** Make things that people see as the same really the same: `É` becomes `e`, `أ` becomes `ا`.
2. **Find.** Which entries hold the words?
3. **Rank.** Which of them did the person probably mean?

The third decides whether a search feels clever. Most people work on the second.

## Build it in this order

1. **Contains.** Lower case, then `includes`, over a list of 100 books. *Check:* you have a useful search after ten minutes.
2. **Fold.**

   ```js
   const fold = (text) => text.normalize('NFKD')
     .replace(/\p{M}/gu, '')            // every mark
     .replace(/\u0640/g, '')            // tatweel
     .replace(/\u0671/g, '\u0627')      // alef wasla: alef
     .replace(/\u0649/g, '\u064A')      // alef maksura: yaa
     .replace(/\u0629/g, '\u0647')      // taa marbuta: haa
     .toLowerCase();
   ```

   `NFKD` takes a letter apart into the letter and its marks, and `\p{M}` is every mark: accents, tashkeel, and the hamza over an alef. The rest is Arabic by hand: tatweel, alef wasla, alef maksura, taa marbuta. *Check:* `أحمد` finds `احمد`, and `مَدْرَسَة` finds `مدرسه`.
3. **Words.** Cut the query at spaces. Every word has to be somewhere. *Check:* `learning art` finds *The Art of Learning*.
4. **Rank.** Points for a word at the start of the title, then at the start of any word, then anywhere. More for the title than for the author. More when the query covers most of the title. Write ten queries with the answer you want *before* choosing the numbers.
5. **Mark the letters.** You found them in the *folded* text, but show the *original*, and folding changes lengths: `ﬁ` is one sign and becomes two letters. Keep, for each folded letter, where it came from. *Check:* a word with tashkeel is marked with its tashkeel.
6. **Mistakes.** *Edit distance* counts the letters to add, remove or change. Allow none for short words, one from four letters, two from eight. A hit with a mistake always ranks under one without.
7. **The Arabic article.** `النظرات` and `نظرات` are one word with "the" in front, and so are `والنظرات` and `بالنظرات`. Take such beginnings off, but only if at least three letters stay, and rank the exact form higher. *Check:* `الله` and `ألم` are still whole.
8. **Fast.** Up to now you compare with every entry. Measure with 100, 10,000 and 100,000. Then turn it round: a table from each *word* to the entries that hold it, an **inverted index**. Kept as a prefix tree, it also answers "begins with", and the tree makes step 6 fast: whole branches fall away when they already have too many mistakes.
9. **The box people type in.** Arrow keys, Enter, Escape, and a screen reader that says how many were found. This is harder than the engine.

## Traps

- **Unicode length.** `text[i]` can be half an emoji. Go through `Array.from(text)`.
- **Folding too much.** In German, `ö` and `o` make different words, and in Arabic taa marbuta and haa can too. So folding decides what is *found*, and exact writing decides what is *first*.
- **Forgiving too much.** With two mistakes allowed, `cat` finds half the dictionary.
- **Building the index while someone types.** Do it once, before.

## How you know it works

A table is worth more than any opinion: thirty queries, the entry you expect, and the place it came in. Print the average of `1 / place` (it is called *mean reciprocal rank*). Change a number in step 4 and look at whether it rises.

**Done when:** it is a package with no dependencies, a page where people can try it, and that table in the README.

## Make it yours

Persian, Urdu or Sorani Kurdish, which write some letters differently again. Search inside whole notes with a few words around the hit. The engine in C, over your own notes, as a command in the terminal.

**For your portfolio:** a small package that does Arabic properly, with a page to try and a table that proves it, is a rare thing to be able to show from this region.

## Then compare with the site

`src/site/search/search.ts` does steps 1 to 5 in under 90 lines, and stops there. It does not know step 6: `lerning` finds nothing. It finds `نظرات` inside `النظرات` by luck, because the letters are there. And it looks at every entry, which is right for a shelf: with 20,000 made-up books, a query took about 23 milliseconds when this page was written. Where is your line?

## Sources, in this order

- [Introduction to Information Retrieval](https://nlp.stanford.edu/IR-book/), Manning, Raghavan and Schütze, free online: chapters 1 and 2 for the index and the words, 3 for mistakes, 6 for ranking.
- [How to write a spelling corrector](https://www.norvig.com/spell-correct.html), Peter Norvig: step 6 in half a page.
- [Fast and easy Levenshtein distance using a trie](https://stevehanov.ca/blog/index.php?id=114), Steve Hanov: step 6 and step 8 together.
- [Improving stemming for Arabic information retrieval](https://maroo.cs.umass.edu/pub/web/getpdf.php?id=249), Larkey and others: step 7, with measurements. The short version is the rules of [Lucene's Arabic analyser](https://lucenenet.apache.org/docs/4.8.0-beta00017/api/analysis-common/Lucene.Net.Analysis.Ar.html).
- [How MiniSearch works](https://lucaongaro.eu/blog/2019/01/30/minisearch-client-side-fulltext-search-engine.html) and its [design document](https://github.com/lucaong/minisearch/blob/master/DESIGN_DOCUMENT.md): step 8, by someone who published exactly such a package.
- [The combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/): step 9.
