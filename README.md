# Kulaktan Kulağa

**Paste several versions of the same story. See who copied whom, what changed on the way, and how far each change travelled.**

[Türkçe](README.tr.md)

*Kulaktan kulağa*, "from ear to ear", is the Turkish name of the telephone game.

![Tin-can telephones joined by strings. The headline reads "3 metres became 13 metres on the way"; the cans that carry the wrong number are red](docs/tr.png)

(The story and the outlets are invented.)

Open `index.html`; there is nothing to install. The page is in Turkish and English, and your texts never leave the browser. No AI service is involved.

## What it shows

- **The family tree.** Which text was most likely copied from which, with doubtful links and second sources marked as such.
- **The spread.** Play it and watch the story, and each mistake in it, travel from can to can.
- **What changed.** Numbers (3 → 13), reversed meaning (*yasaklanmadı* → *yasaklandı*), lost doubt ("may", "about"), "some" → "all", altered quotes, dropped sources. For each: where it began and who passed it on.
- **The journey of a sentence.** Click any sentence to see every earlier form of it.
- **Honest bars.** The same number in every source, from zero. "Rose from 400 to 500, up 50 percent" is checked against its own numbers.

## The hard parts

**Shared mistakes show kinship.** Ten copies of one text look almost alike, so overall similarity says little about who copied whom. If two texts both say 13 metres where the rest say 3, they belong together. This is how biologists and manuscript scholars build family trees; here a new word costs twice what a kept word earns.

**Similar is not copied.** Two reporters at one press conference print the same quotation. Words inside quotation marks count for little when deciding whether a text was copied at all.

**One syllable can turn a sentence round.** In Turkish *yasaklandı* is "was banned" and *yasaklanmadı* is "was not banned". A comparison that treats them as the same word misses the largest change in the story.

**A sentence can skip a generation,** or come from a second source, so each one is traced on its own and not only along the tree.

**Without clock times, direction is mostly unknowable.** Two texts look the same from both sides. The page then says that it does not know which came first, unless one credits the other.

## How well it works

`npm run bench` copies synthetic texts down random family trees and tries to recover them ([full output](bench/results.txt)). Eight texts per family, 200 families per row:

| Changes per copy | Parent found | When the link is not marked doubtful | Marked doubtful |
|---|---|---|---|
| 0 (nothing to go on) | 57% | 100% | 63% |
| 1 | 87% | 100% | 21% |
| 2 | 96% | 100% | 8% |
| 4 | 99% | 100% | 2% |

Unrelated texts made from the same small vocabulary were wrongly linked in 43 of 1,400 cases. These texts contain the kinds of change the program looks for. Real news is messier, and it has **not** been measured on real articles yet.

## Limits

- A string means "most likely from here". Two outlets may both have used one agency text that is not in your list.
- The first can is the first among the texts you gave, not necessarily where the story began.
- It does not know which version is true. A change can be a correction.
- It misses texts that were rewritten from start to finish.
- The word lists for doubt and sources are short, and exist only for Turkish and English.

## Related work

The idea of a family tree for texts is old: see [On the Reconstruction of Text Phylogeny Trees](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5167249/). [phylo](https://github.com/karmabhutia-joey/phylo) does it for contracts, [SourceTrace](https://github.com/BurnMeDown-AI/SourceTrace) follows one statistic through its citations, and [Churnalist](https://github.com/Neil2813/Churnalist) uses AI agents to find articles and compare their claims. This project works only on the texts you give it, without a server or a model, and pays attention to Turkish.

## Use the engine

```js
const K = require('./kulaktan.js');
const r = K.analyze([{ name: 'A', time: '2026-01-05 09:00', text: '…' }, { name: 'B', time: '2026-01-05 11:00', text: '…' }]);
r.nodes[1];   // { parent: 0, sure: 'likely' | 'maybe', others, second, share, directed }
r.changes;    // [{ type: 'number', from: '3', to: '13', doc: 1, carriers: [1] }]
```

`npm test` runs the tests. MIT licence.
