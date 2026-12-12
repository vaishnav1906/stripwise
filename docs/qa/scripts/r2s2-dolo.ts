// F-21 diagnosis: what brand words does the reader take from the Dolo 650 mock-up text?
import { data } from "../../../src/lib/data";
import { findBrandWords, correctWord, catalogVocabulary } from "../../../src/lib/stripText";
const vocab = catalogVocabulary(data.catalog);
const text = "Dolo-650\nParacetamol Tablets IP 650 mg\nEach uncoated tablet contains:\nParacetamol IP 650 mg\nMicro Labs Limited, Bengaluru\nM.R.P. Rs. 33.60 for 15 Tablets";
console.log("brand words:", findBrandWords(text, vocab), "| 'dolo' corrected to:", correctWord("dolo", vocab), "| in vocab:", vocab.words.has("dolo"));
