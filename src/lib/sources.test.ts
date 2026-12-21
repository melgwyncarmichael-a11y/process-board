import { type NewSource, checkFile, checkSource, countWords, sizeLabel } from './sources';

const problem = (name: string, bytes = 1000, taken: string[] = []) => {
  const result = checkFile(name, bytes, taken);
  return 'error' in result ? result.error : result.kind;
};

test.each([
  ['chat.zip', 'chat'],
  ['chat.txt', 'chat'],
  ['offer.msg', 'email'],
  ['REPORT.PDF', 'document'],
  ['tickets.csv', 'document'],
  ['a.b.HEIC', 'screenshot'],
  ['note.opus', 'audio'],
])('%s is first guessed as %s', (name, kind) => {
  expect(problem(name)).toBe(kind);
});

const sheet = "This file type isn't supported. Save it as .xlsx or .csv and add it again. Your other files are fine.";
const writing = "This file type isn't supported. Save it as .docx or .pdf and add it again. Your other files are fine.";
const video = "Video isn't supported. Save the sound as .mp3 or .m4a and add that.";
const other =
  "This file type isn't supported. Add a chat export, email, Word, PDF or Excel file, screenshot or audio file.";

test.each([
  ['Payroll Q3.xlsb', sheet],
  ['Payroll.NUMBERS', sheet],
  ['Notes.pages', writing],
  ['call.mov', video],
  ['setup.exe', other],
  ['README', other],
  ['pdf', other],
  ['trailing.', other],
  ['x.constructor', other],
])('%s says what to do', (name, text) => {
  expect(problem(name)).toBe(text);
});

test('sizes: empty, on the limit, and just over it', () => {
  expect(problem('a.pdf', 0)).toBe('This file is empty. Check it opens on your computer, then add it again.');
  expect(problem('a.pdf', 50_000_000)).toBe('document');
  expect(problem('a.pdf', 50_000_001)).toMatch(/^This file is too large \(50\.1 MB\)\. The limit is 50 MB\./);
  expect(problem('a.pdf', 64_000_000)).toMatch(/\(64 MB\)/);
  expect([1, 999, 812_000, 3_200_000].map(sizeLabel)).toEqual(['1 KB', '1 KB', '812 KB', '3.2 MB']);
});

test('names: the same one twice, however it is typed, and very long ones', () => {
  expect(problem('sop V3.pdf', 1, ['SOP v3.pdf'])).toBe(
    "There's already a source called SOP v3.pdf. Rename the file, or remove the other one first.",
  );
  // The same letters, as macOS and Windows store them.
  expect(problem('Cafe\u0301.pdf', 1, ['Caf\u00e9.pdf'])).toMatch(/already a source/);
  expect(problem(`${'x'.repeat(196)}.pdf`)).toBe('document');
  expect(problem(`${'x'.repeat(197)}.pdf`)).toBe('This name is too long. Use 200 characters or fewer.');
});

const item: NewSource = { name: 'a.pdf', kind: 'document', bytes: 10, whose: 'nobody', people: [] };

test('asks whose words are in it, once the file itself is fine', () => {
  expect(checkSource(item, [], [])).toBeNull();
  expect(checkSource({ ...item, whose: '' }, [], [])).toEqual({ field: 'whose', text: 'Say whose words are in it.' });
  expect(checkSource({ ...item, whose: 'colleagues' }, [], ['raj'])).toMatchObject({ text: 'Choose at least one colleague.' });
  expect(checkSource({ ...item, whose: 'colleagues', people: ['raj', 'priya'] }, [], ['raj'])).toMatchObject({
    field: 'people',
    text: 'Choose colleagues from the list.',
  });
  expect(checkSource({ ...item, name: 'a.exe', whose: '' }, [], [])).toMatchObject({ field: 'file' });
});

test('pasted text needs no file type', () => {
  const pasted = { ...item, name: 'Chat with IT', bytes: undefined, words: 12 };
  expect(checkSource(pasted, [], [])).toBeNull();
  expect(checkSource(pasted, ['chat with it'], [])?.text).toMatch(/Use another title/);
});

test('counts words, also without spaces', () => {
  expect(countWords("  Laptop pls.\nWhich role?  ")).toBe(4);
  expect(countWords('你好世界')).toBeGreaterThan(1);
  expect(countWords(' … ')).toBe(0);
});
