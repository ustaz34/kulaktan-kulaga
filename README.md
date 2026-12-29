# Kulaktan Kulağa

**Paste several versions of the same story. See who copied whom, what changed on the way, and how far each change travelled.**

**[Open the site](https://ustaz34.github.io/kulaktan-kulaga/)** · [Türkçe](README.tr.md)

*Kulaktan kulağa*, "from ear to ear", is the Turkish name of the telephone game.

![Tin-can telephones joined by strings. The headline reads "3 metres became 13 metres on the way"; the cans that carry the wrong number are red](docs/tr.png)

(The story and the outlets are invented.)

## The site that runs itself

Several times an hour a robot reads the RSS feeds of Turkish news sites, matches reports of the same event and compares them. Whoever opens the site finds the day's stories ready: how many sites used the same text, and which word or number changed on the way.

The robot runs on GitHub Actions (`robot/`); there is no server. The site goes live once **Settings → Pages → Source: GitHub Actions** is chosen. It obeys robots.txt and does not press sites that refuse it. Article texts are not published: only links, times and short pieces of the sentences that changed. The feeds are listed in `robot/feeds.json`.

`robot/check.js` plants mistakes in copies of the real articles it has read and counts what is found; the site shows the current figures. On 29 December 2026: changed numbers 92%, reversed meaning 99%, lost doubt 88%, "some" to "all" 93%, with 2 false alarms in 400 harmless copies. This measures mistakes of the planted kinds, not every way a story can change.

That day it found one real reversal: one outlet wrote that a right was not removed by there *being* a post (*bulunmasının*), another by there *not being* one (*bulunmamasının*). Serious changes are rare. Ten sites printing one text is not.

## Other ways to use it

**The extension finds the articles for you.** Type an event, or press the button on a news article. It searches the news, opens up to 14 reports of the same event and draws the map.

1. [Download the code](https://github.com/ustaz34/kulaktan-kulaga/archive/refs/heads/main.zip) and unzip it.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the `extension` folder.
3. Press its button. The first search asks for permission to read other sites; without it no article can be opened.

![The extension: a search box above the map](docs/extension.png)

**The page works on texts you paste.** Open `index.html`; nothing to install. An ordinary page is not allowed to read other sites, which is why it cannot search.

Both are in Turkish and English. No AI service and no server of ours is involved. The extension sends your search words to Bing News (its RSS feed) and opens the articles it lists, without your cookies; it stores nothing.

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

**Everyone quoting one agency is not everyone copying each other.** Five earthquake reports read alike because all five retell the same official record. Loose likeness is drawn as doubtful or not at all, and a shared institution is named.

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

Unrelated texts made from the same small vocabulary were never linked (0 of 1,400). These texts contain the kinds of change the program looks for. Real news is messier. The reading and comparing were tried by hand on five Turkish reports of one earthquake (December 2026): text, time and source came out right on all five, no false change was reported, and it noticed that all five cite the same agency. That is a check, not a measurement.

## Limits

- The extension misses sites that block it, need a login or build the text with scripts. It says how many it could not use.
- The search depends on Bing's news feed, which may change or stop.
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

`npm test` runs the tests; `npm run test:browser` loads the extension into Chrome with pretend news sites. After changing the page or the engine, run `npm run build`. MIT licence.
