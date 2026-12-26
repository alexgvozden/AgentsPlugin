#!/usr/bin/env node
/*
  dictation.mjs - lets people speak into the text fields of an HTML page (templates/dictation.js says how it works).

    node dictation.mjs <page.html> [<page.html> ...]

  Review, plan, ideas and research pages, and every page with the comment kit, have it already. It goes before </body>
  between <!-- dictation --> markers and replaces an earlier copy, so running it twice is safe. Import
  injectDictation(html) to use it from a build script. No outside scripts.
*/
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const START = '<!-- dictation -->';
const END = '<!-- /dictation -->';
const JS = readFileSync(new URL('../templates/dictation.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n').trim();

/** Returns html with dictation before </body>, replacing an earlier copy. */
export function injectDictation(html) {
  const block = `${START}\n<script>\n${JS}\n</script>\n${END}`;
  const s = html.indexOf(START);
  const e = html.indexOf(END);
  if (s !== -1 && e > s) return html.slice(0, s) + block + html.slice(e + END.length);
  const i = html.toLowerCase().lastIndexOf('</body>');
  return i === -1 ? `${html}\n${block}\n` : `${html.slice(0, i)}${block}\n${html.slice(i)}`;
}

function main(files) {
  if (!files.length || files.some((f) => f.startsWith('-'))) {
    console.log('usage: node dictation.mjs <page.html> [<page.html> ...]');
    process.exit(files.length ? 0 : 2);
  }
  for (const file of files) {
    writeFileSync(file, injectDictation(readFileSync(file, 'utf8')));
    console.log('dictation: added to ' + file);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
