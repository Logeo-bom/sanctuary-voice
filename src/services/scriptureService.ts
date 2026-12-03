import { apiUrl } from '../config/apiBase';
export interface ScriptureReference {
  rawMatch: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd?: number;
}

export interface ScriptureData {
  reference: string;
  translation: string;
  text: string;
}

// All 66 canonical books of the Old & New Testaments with English, Cebuano/Bisaya, Tagalog/Filipino,
// Spanish, Portuguese, French, German, and Korean aliases & abbreviations.
export const BIBLE_BOOKS: Record<string, string[]> = {
  // Old Testament (39 Books)
  Genesis: ['genesis', 'gen', '창세기', 'gênesis', 'génesis', 'henesis', 'jenesis'],
  Exodus: ['exodus', 'exo', '출애굽기', 'êxodo', 'éxodo', 'exodo', 'eksodo'],
  Leviticus: ['leviticus', 'lev', '레위기', 'levítico', 'levitico', 'lebitico'],
  Numbers: ['numbers', 'num', '민수기', 'números', 'numeros', 'mga numero', 'bilang'],
  Deuteronomy: ['deuteronomy', 'deut', 'deu', '신명기', 'deuteronômio', 'deuteronomio'],
  Joshua: ['joshua', 'josh', 'jos', '여호수아', 'josué', 'josue', 'husue'],
  Judges: ['judges', 'judg', 'jdg', '사사기', 'juízes', 'jueces', 'mga maghuhukom', 'hukom'],
  Ruth: ['ruth', 'rut', '룻기', 'rute'],
  '1 Samuel': ['1 samuel', '1 sam', '1sam', '사무엘상', '1 samuel'],
  '2 Samuel': ['2 samuel', '2 sam', '2sam', '사무엘하', '2 samuel'],
  '1 Kings': ['1 kings', '1 kgs', '1kgs', '열왕기상', '1 reis', '1 reyes', '1 mga hari', '1 hari'],
  '2 Kings': ['2 kings', '2 kgs', '2kgs', '열왕기하', '2 reis', '2 reyes', '2 mga hari', '2 hari'],
  '1 Chronicles': ['1 chronicles', '1 chr', '1chr', '역대상', '1 crônicas', '1 crónicas', '1 cronicas', '1 kronika'],
  '2 Chronicles': ['2 chronicles', '2 chr', '2chr', '역대하', '2 crônicas', '2 crónicas', '2 cronicas', '2 kronika'],
  Ezra: ['ezra', 'ezr', '에스라', 'esdras'],
  Nehemiah: ['nehemiah', 'neh', '느헤미야', 'neemias', 'nehemías', 'nehemias'],
  Esther: ['esther', 'est', '에스더', 'ester'],
  Job: ['job', '욥기', 'jó'],
  Psalms: ['psalms', 'psalm', 'psa', 'ps', '시편', 'salmos', 'salmo', 'mga salmo', 'awit'],
  Proverbs: ['proverbs', 'proverb', 'prov', 'pro', '잠언', 'provérbios', 'proverbios', 'mga proverbio', 'proverbio', 'mga panultihon', 'panultihon', 'kawikaan'],
  Ecclesiastes: ['ecclesiastes', 'eccl', 'ecc', '전도서', 'eclesiastes', 'eclesiastés', 'ang magwawali', 'mangangaral'],
  'Song of Solomon': ['song of solomon', 'song of songs', 'songs', 'sos', '아가', 'cantares', 'cântico dos cânticos', 'awit ni solomon'],
  Isaiah: ['isaiah', 'isa', '이사야', 'isaías', 'isaias'],
  Jeremiah: ['jeremiah', 'jer', '예레미야', 'jeremias', 'jeremías'],
  Lamentations: ['lamentations', 'lam', '예레미야애가', 'lamentações', 'lamentaciones', 'mga paghilak', 'panaghoy'],
  Ezekiel: ['ezekiel', 'ezek', 'eze', '에스겔', 'ezequiel', 'ezekiel'],
  Daniel: ['daniel', 'dan', '다니엘'],
  Hosea: ['hosea', 'hos', '호세아', 'oseias', 'oseas'],
  Joel: ['joel', 'joe', '요엘'],
  Amos: ['amos', 'amo', '아모스', 'amós'],
  Obadiah: ['obadiah', 'obad', 'oba', '오바댜', 'obadias', 'abdías', 'abdias'],
  Jonah: ['jonah', 'jon', '요나', 'jonas', 'jonás', 'hunas'],
  Micah: ['micah', 'mic', '미가', 'miqueias', 'miqueas', 'mikas'],
  Nahum: ['nahum', 'nah', '나훔', 'naum', 'nahúm'],
  Habakkuk: ['habakkuk', 'hab', '하박국', 'habacuque', 'habacuc', 'habakuk'],
  Zephaniah: ['zephaniah', 'zeph', 'zep', '스바냐', 'sofonias', 'sofonías'],
  Haggai: ['haggai', 'hag', '학개', 'ageu', 'hageo', 'hagai'],
  Zechariah: ['zechariah', 'zech', 'zec', '스가랴', 'zacarias', 'zacarías', 'zakarias'],
  Malachi: ['malachi', 'mal', '말라기', 'malaquias', 'malaquías', 'malakias'],

  // New Testament (27 Books)
  Matthew: ['matthew', 'matt', 'mat', '마태복음', 'mateus', 'mateo'],
  Mark: ['mark', 'mrk', 'mar', '마가복음', 'marcos', 'markos'],
  Luke: ['luke', 'luk', '누가복음', 'lucas', 'lukas'],
  John: ['john', 'jhn', 'joh', '요한복음', 'joão', 'juan'],
  Acts: ['acts', 'act', '사도행전', 'atos', 'hechos', 'mga buhat', 'buhat', 'gawa'],
  Romans: ['romans', 'rom', '로마서', 'romanos', 'mga taga-roma', 'roma'],
  '1 Corinthians': ['1 corinthians', '1 cor', '1cor', '고린도전서', '1 coríntios', '1 corintios', '1 mga taga-corinto', '1 corinto', '1 קור'],
  '2 Corinthians': ['2 corinthians', '2 cor', '2cor', '고린도후서', '2 coríntios', '2 corintios', '2 mga taga-corinto', '2 corinto'],
  Galatians: ['galatians', 'gal', '갈라디아서', 'gálatas', 'galatas', 'mga taga-galacia', 'galacia'],
  Ephesians: ['ephesians', 'eph', '에베소서', 'efésios', 'efesios', 'mga taga-efeso', 'efeso'],
  Philippians: ['philippians', 'phil', 'php', '빌립보서', 'filipenses', 'mga taga-filipos', 'filipos'],
  Colossians: ['colossians', 'col', '골로새서', 'colossenses', 'colosenses', 'mga taga-colosas', 'colosas'],
  '1 Thessalonians': ['1 thessalonians', '1 thess', '1 ths', '데살로니가전서', '1 tessalonicenses', '1 tesalonicenses', '1 mga taga-tesalonica', '1 tesalonica'],
  '2 Thessalonians': ['2 thessalonians', '2 thess', '2 ths', '데살로니가후서', '2 tessalonicenses', '2 tesalonicenses', '2 mga taga-tesalonica', '2 tesalonica'],
  '1 Timothy': ['1 timothy', '1 tim', '1tim', '디모데전서', '1 timóteo', '1 timoteo'],
  '2 Timothy': ['2 timothy', '2 tim', '2tim', '디모데후서', '2 timóteo', '2 timoteo'],
  Titus: ['titus', 'tit', '디도서', 'tito'],
  Philemon: ['philemon', 'phlm', 'phm', '빌레몬서', 'filemom', 'filemón', 'filemon'],
  Hebrews: ['hebrews', 'heb', '히브리서', 'hebreus', 'hebreos', 'mga hebreo', 'hebreo'],
  James: ['james', 'jas', 'jam', '야고보서', 'tiago', 'santiago'],
  '1 Peter': ['1 peter', '1 pet', '1pet', '베드로전서', '1 pedro'],
  '2 Peter': ['2 peter', '2 pet', '2pet', '베드로후서', '2 pedro'],
  '1 John': ['1 john', '1 jhn', '1jn', '요한일서', '1 joão', '1 juan'],
  '2 John': ['2 john', '2 jhn', '2jn', '요한이서', '2 joão', '2 juan'],
  '3 John': ['3 john', '3 jhn', '3jn', '요한삼서', '3 joão', '3 juan'],
  Jude: ['jude', 'jud', '유다서', 'judas', 'hudas'],
  Revelation: ['revelation', 'revelations', 'rev', '요한계시록', 'apocalipse', 'apocalipsis', 'gipadayag', 'pinadayag', 'pahayag'],
};

// Thematic phrase-to-scripture cues so famous sermon quotes (like Malachi 3:10 tithes/windows of heaven)
// automatically surface the corresponding Bible passage even when the preacher quotes the verse without
// explicitly saying the chapter and verse numbers aloud.
const THEMATIC_SCRIPTURE_CUES: Array<{
  keywords: string[];
  minMatches: number;
  ref: ScriptureReference;
}> = [
  {
    keywords: ['ikanapulo', 'ikanapulog', 'halad', 'tambuanan sa langit', 'tithes', 'offerings', 'windows of heaven', 'storehouse'],
    minMatches: 2,
    ref: { rawMatch: 'Malachi 3:10', book: 'Malachi', chapter: 3, verseStart: 10 },
  },
  {
    keywords: ['true vine', 'vinedresser', ' ramas', 'branches', 'abide in me'],
    minMatches: 2,
    ref: { rawMatch: 'John 15:1-5', book: 'John', chapter: 15, verseStart: 1, verseEnd: 5 },
  },
  {
    keywords: ['for god so loved the world', 'only begotten son', 'gihigugma sa dios ang kalibutan'],
    minMatches: 1,
    ref: { rawMatch: 'John 3:16', book: 'John', chapter: 3, verseStart: 16 },
  },
  {
    keywords: ['the lord is my shepherd', 'i shall not want', 'ang ginoo mao ang akong magbalantay'],
    minMatches: 1,
    ref: { rawMatch: 'Psalms 23:1', book: 'Psalms', chapter: 23, verseStart: 1 },
  },
];

// --- Spoken numbers ---------------------------------------------------------------------------
// Speech recognition often writes references as words ("John three sixteen", "Juan tres dyes-sais",
// "Juan kapitulo tulo bersikulo napulo ug unom"), so they are turned into digits before matching.
// Covers English, the Spanish-derived numbers common in Bisaya, and native Cebuano numbers.
const UNIT_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  uno: 1, una: 1, dos: 2, tres: 3, kwatro: 4, kuwatro: 4, cuatro: 4, singko: 5, sinko: 5, cinco: 5,
  sais: 6, seis: 6, siyete: 7, syete: 7, siete: 7, otso: 8, ocho: 8, nuwebe: 9, nueve: 9,
  usa: 1, duha: 2, tulo: 3, upat: 4, lima: 5, unom: 6, pito: 7, walo: 8, siyam: 9,
};
// Words for 10 can take a following unit ("dyes sais" = 16, "napulo ug unom" = 16).
const TEN_WORDS: Record<string, number> = { ten: 10, dyes: 10, diyes: 10, diez: 10, napulo: 10 };
const TEEN_WORDS: Record<string, number> = {
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19,
  onse: 11, once: 11, dose: 12, doce: 12, trese: 13, trece: 13, katorse: 14, catorce: 14, kinse: 15,
  quince: 15, dyesisais: 16, disisais: 16, dieciseis: 16, dieciséis: 16, dyesisiyete: 17,
  disisiyete: 17, disisyete: 17, diecisiete: 17, dyesiotso: 18, disiotso: 18, dieciocho: 18,
  dyesinuwebe: 19, disinuwebe: 19, diecinueve: 19,
};
const TENS_WORDS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  beinte: 20, bente: 20, baynte: 20, veinte: 20, trenta: 30, treinta: 30, kwarenta: 40, cuarenta: 40,
  singkwenta: 50, cincuenta: 50, sesenta: 60, sisenta: 60, setenta: 70, sitenta: 70, otsenta: 80,
  ochenta: 80, nobenta: 90, noventa: 90,
  kawhaan: 20, katloan: 30, 'kap-atan': 40, kapatan: 40, 'kalim-an': 50, kaliman: 50,
  'kan-uman': 60, kanuman: 60, kapitoan: 70, kawaloan: 80, kasiyaman: 90,
};
const HUNDRED_AFTER_UNIT = new Set(['hundred', 'gatos']);
const HUNDRED_ALONE: Record<string, number> = { siyento: 100, ciento: 100, cien: 100 };
const NUMBER_JOINERS = new Set(['and', 'y', 'ug', 'i']);
// Book-number prefixes: "First John", "Unang Juan", "Ikaduhang Corinto".
const ORDINAL_WORDS: Record<string, number> = {
  first: 1, second: 2, third: 3, unang: 1, ikaduhang: 2, ikaduha: 2, ikatulong: 3, ikatulo: 3,
};

function isNumberWord(w: string): boolean {
  return w in UNIT_WORDS || w in TEN_WORDS || w in TEEN_WORDS || w in TENS_WORDS || HUNDRED_AFTER_UNIT.has(w) || w in HUNDRED_ALONE;
}

/** Parses a spoken number starting at words[i]; returns its value and the index after it. */
function parseSpokenNumber(words: string[], i: number): { value: number; next: number } | null {
  let j = i;
  let total = 0;
  let found = false;

  // Hundreds: "one hundred", "usa ka gatos", "siyento".
  if (words[j] in UNIT_WORDS) {
    const afterKa = words[j + 1] === 'ka' ? j + 2 : j + 1;
    if (HUNDRED_AFTER_UNIT.has(words[afterKa])) {
      total = UNIT_WORDS[words[j]] * 100;
      j = afterKa + 1;
      found = true;
    }
  } else if (words[j] in HUNDRED_ALONE) {
    total = HUNDRED_ALONE[words[j]];
    j += 1;
    found = true;
  }
  if (found && NUMBER_JOINERS.has(words[j]) && words[j + 1] !== undefined && isNumberWord(words[j + 1])) j += 1;

  // Tens and units: "twenty one", "beinte y uno", "dyes sais", "napulo ug unom", "sixteen", "tres".
  const w = words[j];
  if (w in TENS_WORDS || w in TEN_WORDS) {
    let part = w in TENS_WORDS ? TENS_WORDS[w] : TEN_WORDS[w];
    j += 1;
    const unitAt = NUMBER_JOINERS.has(words[j]) ? j + 1 : j;
    if (words[unitAt] in UNIT_WORDS) {
      part += UNIT_WORDS[words[unitAt]];
      j = unitAt + 1;
    }
    return { value: total + part, next: j };
  }
  if (w in TEEN_WORDS) return { value: total + TEEN_WORDS[w], next: j + 1 };
  if (w in UNIT_WORDS) return { value: total + UNIT_WORDS[w], next: j + 1 };
  return found ? { value: total, next: j } : null;
}

/**
 * Lower-cases a caption and rewrites spoken numbers and book-number prefixes as digits, so
 * "First John chapter three verse sixteen" and "Juan tres dyes-sais" can be matched as references.
 * Only used for detection; captions themselves are never changed.
 */
export function normalizeSpokenReference(text: string): string {
  const tokens = text
    .toLowerCase()
    .replace(/\b(\d+)(?:st|nd|rd|th)\b/g, '$1')
    .replace(/\bika-?(?=\d)/g, '')
    .split(/(\s+|[,;:.!?()"“”]+)/);

  // Split hyphenated number compounds ("twenty-one", "dyes-sais", "beinte-uno") into words.
  const items: string[] = [];
  for (const token of tokens) {
    if (!token) continue;
    const parts = token.split('-');
    if (parts.length > 1 && !(token in TENS_WORDS) && parts.every((p) => isNumberWord(p))) {
      parts.forEach((p, idx) => {
        if (idx > 0) items.push(' ');
        items.push(p);
      });
    } else {
      items.push(token);
    }
  }

  // Work on the words only (whitespace kept aside) so multi-word numbers can be parsed.
  const out: string[] = [];
  let k = 0;
  while (k < items.length) {
    const item = items[k];
    if (/^\s+$/.test(item) || /^[,;:.!?()"“”]+$/.test(item)) {
      out.push(item);
      k += 1;
      continue;
    }
    const isUnaNga = item === 'una' && items[k + 2] === 'nga';
    if (item in ORDINAL_WORDS || isUnaNga) {
      out.push(String(isUnaNga ? 1 : ORDINAL_WORDS[item]));
      // "una nga Juan" / "ikaduha nga Corinto": drop the linker so "1 Juan" matches.
      if (items[k + 1] && /^\s+$/.test(items[k + 1]) && items[k + 2] === 'nga') k += 2;
      k += 1;
      continue;
    }
    // Collect the following words (skipping single spaces) to try a multi-word number.
    const words: string[] = [];
    const wordIdx: number[] = [];
    for (let m = k; m < items.length && words.length < 6; m++) {
      if (/^\s+$/.test(items[m])) continue;
      if (/^[,;:.!?()"“”]+$/.test(items[m])) break;
      words.push(items[m]);
      wordIdx.push(m);
    }
    const parsed = isNumberWord(item) ? parseSpokenNumber(words, 0) : null;
    if (parsed && parsed.next > 0) {
      out.push(String(parsed.value));
      k = wordIdx[parsed.next - 1] + 1;
      continue;
    }
    out.push(item);
    k += 1;
  }
  return out.join('');
}

export function detectScriptureReferences(text: string): ScriptureReference[] {
  if (!text || text.length < 4) return [];

  const clean = normalizeSpokenReference(text);

  // 1. Explicit Book + Chapter + Verse citation (English, Cebuano "kapitulo/bersikulo",
  //    Spanish/Portuguese, Korean), numbers either as digits or spoken words.
  const chapterTokens = '(?:chapters?|kapitulo|kap|capítulo|capitulo|ch)?';
  const verseWords = '(?:verses?|bersikulo|bersiculo|versikulo|ber|berso|versículo|versiculo|v|vv)';
  const verseTokens = `(?:\\s*[:.,]\\s*(?:${verseWords}\\s*)?|\\s*${verseWords}\\s*|\\s+|장\\s*)`;
  const rangeTokens = '(?:\\s*[-~–]\\s*|\\s+(?:to|through|thru|until|hangtod|hangtud|hasta|ngadto sa)\\s+)';

  // Every match from every book, then the earliest (and longest) wins where matches overlap, so
  // "1 Juan 3:16" is 1 John, not John.
  const candidates: Array<ScriptureReference & { index: number; length: number }> = [];
  for (const [canonicalBook, aliases] of Object.entries(BIBLE_BOOKS)) {
    for (const alias of aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(
        `(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}])\\s*${chapterTokens}\\s*(\\d{1,3})${verseTokens}(\\d{1,3})(?:${rangeTokens}(\\d{1,3}))?`,
        'iu'
      );
      const match = clean.match(pattern);
      if (!match || match.index === undefined) continue;
      const chapter = parseInt(match[1], 10);
      const verseStart = parseInt(match[2], 10);
      const verseEnd = match[3] ? parseInt(match[3], 10) : undefined;
      if (chapter > 0 && verseStart > 0) {
        candidates.push({
          rawMatch: match[0],
          book: canonicalBook,
          chapter,
          verseStart,
          ...(verseEnd && verseEnd > verseStart ? { verseEnd } : {}),
          index: match.index,
          length: match[0].length,
        });
        break;
      }
    }
  }

  candidates.sort((a, b) => a.index - b.index || b.length - a.length);
  const results: ScriptureReference[] = [];
  let coveredUntil = -1;
  for (const { index, length, ...ref } of candidates) {
    if (index < coveredUntil) continue;
    results.push(ref);
    coveredUntil = index + length;
  }

  // 2. If no explicit number citation was spoken, check for unmistakable famous scripture quotes
  if (results.length === 0) {
    for (const cue of THEMATIC_SCRIPTURE_CUES) {
      const matchedCount = cue.keywords.filter((kw) => clean.includes(kw.toLowerCase())).length;
      if (matchedCount >= cue.minMatches) {
        results.push(cue.ref);
        break;
      }
    }
  }

  return results;
}

export async function fetchScriptureVerse(ref: ScriptureReference, targetLang: string): Promise<ScriptureData | null> {
  const query = `${ref.book} ${ref.chapter}:${ref.verseStart}${ref.verseEnd ? `-${ref.verseEnd}` : ''}`;
  try {
    const res = await fetch(`https://bible-api.com/${encodeURIComponent(query)}?translation=web`);
    if (res.ok) {
      const data = await res.json();
      if (data?.text) {
        const englishText = data.text.replace(/\s+/g, ' ').trim();
        const baseTarget = (targetLang || 'en').toLowerCase().split('-')[0];

        // If the listener's target language is not English, translate the verse into their language
        if (baseTarget && baseTarget !== 'en') {
          try {
            const trRes = await fetch(apiUrl('/api/translate'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: englishText,
                sl: 'en',
                tl: targetLang,
              }),
            });
            if (trRes.ok) {
              const trData = await trRes.json();
              if (trData?.translatedText) {
                return {
                  reference: data.reference || query,
                  translation: `WEB · ${targetLang.toUpperCase()}`,
                  text: trData.translatedText.trim(),
                };
              }
            }
          } catch {
            // Fall through to English WEB text
          }
        }

        return {
          reference: data.reference || query,
          translation: 'World English Bible',
          text: englishText,
        };
      }
    }
  } catch {
    // Graceful fallback
  }

  return {
    reference: query,
    translation: targetLang.toUpperCase(),
    text: `Scripture passage referenced: ${query}`,
  };
}

/** Stable label for a reference, e.g. "John 3:16" or "Matthew 5:3-12". */
export function scriptureRefKey(ref: Pick<ScriptureReference, 'book' | 'chapter' | 'verseStart' | 'verseEnd'>): string {
  return `${ref.book} ${ref.chapter}:${ref.verseStart}${ref.verseEnd ? `-${ref.verseEnd}` : ''}`;
}

/**
 * Detects a reference in the newest caption clip. Speech is cut into short clips, so a reference
 * like "Juan kapitulo tres… | …bersikulo dyes-sais" can be split across two; when the new clip has
 * none on its own, the previous clip's text is joined in front. References found in the previous
 * clip alone are ignored here (they were already handled when that clip arrived).
 */
export function detectScriptureInClip(currentTexts: string[], previousTexts: string[] = []): ScriptureReference | null {
  for (const text of currentTexts) {
    const own = detectScriptureReferences(text);
    if (own.length > 0) return own[0];
  }
  for (let i = 0; i < previousTexts.length && i < currentTexts.length; i++) {
    const previous = previousTexts[i];
    if (!previous) continue;
    const alreadySeen = new Set(detectScriptureReferences(previous).map(scriptureRefKey));
    const joined = detectScriptureReferences(`${previous} ${currentTexts[i]}`);
    const fresh = joined.find((ref) => !alreadySeen.has(scriptureRefKey(ref)));
    if (fresh) return fresh;
  }
  return null;
}

/** One run of caption text: either plain text, or a tappable scripture reference. */
export interface ScriptureTextPart {
  text: string;
  ref?: ScriptureReference;
}

let aliasMatcherCache: { regex: RegExp; aliasToBook: Map<string, string> } | null = null;
function getAliasMatcher(): { regex: RegExp; aliasToBook: Map<string, string> } {
  if (aliasMatcherCache) return aliasMatcherCache;
  const aliasToBook = new Map<string, string>();
  const aliases: string[] = [];
  for (const [book, bookAliases] of Object.entries(BIBLE_BOOKS)) {
    for (const alias of bookAliases) {
      aliasToBook.set(alias.toLowerCase(), book);
      aliases.push(alias);
    }
  }
  // Longest aliases first so "1 john" wins over "john" where both could match.
  aliases.sort((a, b) => b.length - a.length);
  const escaped = aliases.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(
    `(?<![\\p{L}\\p{N}])(${escaped.join('|')})\\s*(\\d{1,3})\\s*[:.]\\s*(\\d{1,3})(?:\\s*[-–~]\\s*(\\d{1,3}))?`,
    'giu'
  );
  aliasMatcherCache = { regex, aliasToBook };
  return aliasMatcherCache;
}

/**
 * Splits caption text into plain runs and tappable scripture references, so a reference written
 * inside the caption itself (e.g. "John 3:16") can be tapped to open the passage - complementing
 * the separate 📖 marker. Conservative on purpose: it only links literal "Book chapter:verse"
 * forms (digits with a : or . separator) found verbatim in this exact text, so it never shifts or
 * mangles the caption. Spoken forms the app detects are still covered by the 📖 marker.
 */
export function linkifyScripture(text: string): ScriptureTextPart[] {
  if (!text) return [{ text: text || '' }];
  const { regex, aliasToBook } = getAliasMatcher();
  regex.lastIndex = 0;
  const parts: ScriptureTextPart[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const book = aliasToBook.get(match[1].toLowerCase());
    const chapter = parseInt(match[2], 10);
    const verseStart = parseInt(match[3], 10);
    const verseEnd = match[4] ? parseInt(match[4], 10) : undefined;
    if (!book || !(chapter > 0) || !(verseStart > 0)) continue;
    if (match.index > lastIndex) parts.push({ text: text.slice(lastIndex, match.index) });
    parts.push({
      text: match[0],
      ref: {
        rawMatch: match[0],
        book,
        chapter,
        verseStart,
        ...(verseEnd && verseEnd > verseStart ? { verseEnd } : {}),
      },
    });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) parts.push({ text: text.slice(lastIndex) });
  if (parts.length === 0) parts.push({ text });
  return parts;
}
