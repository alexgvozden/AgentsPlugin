#!/usr/bin/env node
/*
  comment-kit.mjs - add inline comment boxes and a "Copy comments" button to any HTML page.

    node comment-kit.mjs <page.html> [--header "Plan: <path>"] [--key <storage key>] [--out <file>]

  Every point on the page gets an id and a comment box below it:
    - h2 and h3 headings: the number their text starts with ("4", "4.6"), else their id;
      each heading has a one-line box under it, always shown;
    - list items, table body rows and blocks (.step, figure, .frame, .phase, .box, .card,
      .chat, blockquote, details) under a heading: the heading's id plus a letter
      ("4.6a", "4.6b"); a small chip with the id opens their box;
    - anything with data-cid="<id>" takes that id.
  Skipped: anything inside .q, .ui, [data-nocomment], forms (elements holding a textarea,
  input or select), nav, pre and code; a list item inside another point; a block whose
  list items are points.

  Comments are kept in the browser (localStorage) until copied, so a reload loses nothing.
  The copy holds the header (CMT_HEADER, default "Page: <title>"), then the lines of
  CMT_EXTRA() if the page defines it (its own answers), then one line per comment:
    4.6b: <comment> (on "<first words of the point>")
  A page with its own sticky bar marks it data-cmt-bar: its button (or [data-cmt-copy])
  copies everything and [data-cmt-count] shows the count; else the kit adds a bar.

  The kit goes before </body> between <!-- comment-kit --> markers and replaces an earlier
  copy, so running it twice is safe. Import injectCommentKit(html, opts) to use it from a
  build script. No outside scripts or fonts.
*/
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CSS = `
.cmt-chip{font:600 11px/1.6 system-ui,"Segoe UI",sans-serif;color:#5a6b86;background:#fff;border:1px solid #d9dee8;border-radius:999px;padding:0 7px;margin-left:6px;cursor:pointer;vertical-align:middle;white-space:nowrap;letter-spacing:0;text-transform:none}
.cmt-chip:hover,.cmt-chip:focus-visible{border-color:var(--blue,#1447c0);color:var(--blue,#1447c0);outline:none}
.cmt-chip.has{background:var(--rust,#b4532a);border-color:var(--rust,#b4532a);color:#fff}
figcaption .cmt-chip{margin-left:4px}
.cmt-box{margin:6px 0 10px;text-align:left}
.cmt-box[hidden],.cmt-row[hidden]{display:none}
.cmt-box textarea{display:block;width:100%;box-sizing:border-box;font:14px/1.45 system-ui,"Segoe UI",sans-serif;color:#0b1b3a;padding:6px 9px;border:1px dashed #c9d0dc;border-radius:8px;background:#fffdf9;resize:vertical;min-height:34px;height:34px}
.cmt-box textarea:focus{outline:2px solid var(--blue,#1447c0);outline-offset:0;border-style:solid}
.cmt-box.has textarea{border:1px solid var(--rust,#b4532a);background:#fff7f2}
.cmt-head{margin-top:4px}
.cmt-row td{padding-top:0!important;background:transparent!important}
.cmt-bar{position:fixed;right:12px;bottom:12px;z-index:50;display:flex;gap:10px;align-items:center;background:#0b1b3a;color:#fff;padding:8px 8px 8px 14px;border-radius:12px;box-shadow:0 6px 24px rgba(11,27,58,.25);font:14px system-ui,"Segoe UI",sans-serif}
.cmt-bar button{background:#fff;color:#0b1b3a;border:0;border-radius:8px;padding:7px 12px;font-weight:700;cursor:pointer;font-size:14px}
.cmt-out{display:none;width:100%;box-sizing:border-box;min-height:120px;margin:10px 0;font:13px/1.4 ui-monospace,Consolas,monospace;padding:8px;border:1px solid #d9dee8;border-radius:8px;background:#fff;color:#0b1b3a}
.cmt-out.show{display:block}
@media (max-width:760px){.cmt-bar{left:8px;right:8px;bottom:8px;justify-content:space-between}}
@media print{.cmt-chip,.cmt-box:not(.has),.cmt-bar,.cmt-out{display:none!important}}
`;

const JS = String.raw`(function(){
if(window.__cmtKit)return;window.__cmtKit=1;
var D=document,root=D.querySelector('[data-comment-root]')||D.querySelector('main')||D.body;
var SKIP='.q,.ui,[data-nocomment],nav,pre,code,script,style,svg,.cmt-box,.cmt-bar,[data-cmt-bar],.msg';
var HEAD='h2,h3',LEAF='li,tbody tr,[data-cid]',BLOCK='.step,figure,.frame,.phase,.box,.card,.chat,blockquote,details';
function skipped(el){return !!(el.closest(SKIP)||el.querySelector('textarea,input,select')||el.closest('[hidden]'));}
var cands=[].filter.call(root.querySelectorAll(HEAD+','+LEAF+','+BLOCK),function(el){return !skipped(el);});
var isLeaf=function(el){return el.matches(LEAF);},isHead=function(el){return el.matches(HEAD);};
var leaves=cands.filter(function(el){return !isHead(el)&&isLeaf(el);});
var pts=[],set=new Set();
cands.forEach(function(el){
  if(isHead(el)){pts.push({el:el,head:1});return;}
  var a=el.parentElement;while(a&&a!==root){if(set.has(a))return;a=a.parentElement;}
  if(!isLeaf(el)&&leaves.some(function(l){return el.contains(l);}))return;
  set.add(el);pts.push({el:el});
});
function letters(n){var s='';n++;while(n>0){n--;s=String.fromCharCode(97+n%26)+s;n=Math.floor(n/26);}return s;}
function clean(t){return (t||'').replace(/\s+/g,' ').trim();}
function label(el){var c=el.cloneNode(true);[].forEach.call(c.querySelectorAll('.cmt-chip,.cmt-box,script,style'),function(x){x.remove();});
  var t=clean((el.matches('figure')&&(el.querySelector('figcaption')||{}).textContent)||(el.matches('tr')&&el.children.length>1?[].map.call(el.children,function(x){return clean(x.textContent);}).slice(0,2).join(' · '):c.textContent))||clean((el.querySelector('img')||{}).alt);
  return t.length>60?t.slice(0,57).replace(/\s\S*$/,'')+'…':t;}
var cur='0',n=0,hc=0,used={};
pts.forEach(function(p){var el=p.el,id=el.getAttribute('data-cid');
  if(p.head){if(!id){var m=clean(el.textContent).match(/^(\d+(?:\.\d+)*)(?=[.\s):]|$)/);id=m?m[1]:(el.id||'h'+(++hc));}cur=id;n=0;}
  else if(!id){id=cur+(/[a-z]$/i.test(cur)?'-':'')+letters(n++);}
  while(used[id])id+='+';used[id]=1;p.id=id;p.label=label(el);});
var KEY='cmt:'+(window.CMT_KEY||location.pathname),store={};
try{store=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(store));}catch(e){}}
function grow(t){t.style.height='auto';t.style.height=Math.max(34,t.scrollHeight+2)+'px';}
pts.forEach(function(p){var el=p.el;
  var chip=D.createElement('button');chip.type='button';chip.className='cmt-chip';chip.textContent='💬 '+p.id;chip.title='Comment on '+p.id;
  var box=D.createElement('div');box.className='cmt-box'+(p.head?' cmt-head':'');
  var ta=D.createElement('textarea');ta.rows=1;ta.placeholder=p.head?'Comment on '+p.id+' (optional)':'Comment on '+p.id;ta.setAttribute('aria-label','Comment on '+p.id);
  box.appendChild(ta);p.ta=ta;p.chip=chip;p.box=box;
  var wrap=box;
  if(el.matches('tr')){var cells=el.children.length||1,cell=el.firstElementChild||el;cell.appendChild(D.createElement('br'));cell.appendChild(chip);chip.style.marginLeft='0';
    var tr=D.createElement('tr'),td=D.createElement('td');tr.className='cmt-row';td.colSpan=cells;td.appendChild(box);tr.appendChild(td);el.after(tr);wrap=tr;}
  else if(p.head){el.appendChild(chip);el.after(box);}
  else{(el.matches('figure')&&el.querySelector('figcaption')||el).appendChild(chip);el.appendChild(box);}
  p.wrap=wrap;
  var v=store[p.id]||'';ta.value=v;
  function mark(){var has=!!ta.value.trim();chip.classList.toggle('has',has);box.classList.toggle('has',has);}
  if(!p.head&&!v.trim())wrap.hidden=true;chip.setAttribute('aria-expanded',String(!wrap.hidden));
  mark();if(v)setTimeout(function(){grow(ta);},0);
  chip.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();
    if(p.head||wrap.hidden){wrap.hidden=false;chip.setAttribute('aria-expanded','true');ta.focus();}
    else if(!ta.value.trim()){wrap.hidden=true;chip.setAttribute('aria-expanded','false');}else ta.focus();});
  ta.addEventListener('input',function(){var t=ta.value;if(t.trim())store[p.id]=t;else delete store[p.id];save();mark();grow(ta);count();});
});
function lines(){var out=[];pts.forEach(function(p){var v=clean(p.ta.value);if(v)out.push(p.id+': '+v+(p.label?' (on "'+p.label+'")':''));});return out;}
function text(){var L=[window.CMT_HEADER||('Page: '+(D.title||location.pathname))];
  if(typeof window.CMT_EXTRA==='function'){[].concat(window.CMT_EXTRA()||[]).forEach(function(l){if(l)L.push(l);});}
  return L.concat(lines()).join('\n');}
var bar=D.querySelector('[data-cmt-bar]'),btn,cnt,out=D.createElement('textarea');out.className='cmt-out';out.readOnly=true;out.setAttribute('aria-label','Copied text');
if(bar){btn=bar.querySelector('[data-cmt-copy]')||bar.querySelector('button');cnt=bar.querySelector('[data-cmt-count]');bar.after(out);}
else{bar=D.createElement('div');bar.className='cmt-bar';bar.setAttribute('data-cmt-bar','');cnt=D.createElement('span');btn=D.createElement('button');btn.type='button';btn.textContent='Copy comments';
  bar.appendChild(cnt);bar.appendChild(btn);D.body.appendChild(bar);root.appendChild(out);D.body.style.paddingBottom='72px';}
var label0=btn?btn.textContent:'';
function count(){var k=lines().length;if(cnt)cnt.textContent=k+(k===1?' comment':' comments');if(btn)btn.textContent=label0;}
if(btn){btn.onclick=null;btn.addEventListener('click',function(e){e.preventDefault();var t=text();out.value=t;out.classList.add('show');
  function done(){btn.textContent='Copied, paste it in the chat';}
  function fall(){out.focus();out.select();try{if(D.execCommand('copy'))done();}catch(x){}}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,fall);else fall();});}
count();
window.CMT={text:text,lines:lines,points:pts.map(function(p){return {id:p.id,label:p.label};})};
})();`;

const START = '<!-- comment-kit -->';
const END = '<!-- /comment-kit -->';

/** Returns html with the kit before </body>, replacing an earlier copy. */
export function injectCommentKit(html, opts = {}) {
  const cfg = [];
  if (opts.header) cfg.push(`window.CMT_HEADER=window.CMT_HEADER||${JSON.stringify(opts.header)};`);
  if (opts.key) cfg.push(`window.CMT_KEY=window.CMT_KEY||${JSON.stringify(opts.key)};`);
  const block = `${START}\n<style>${CSS}</style>\n<script>${cfg.join('')}\n${JS}</script>\n${END}`;
  const s = html.indexOf(START);
  const e = html.indexOf(END);
  if (s !== -1 && e > s) return html.slice(0, s) + block + html.slice(e + END.length);
  const i = html.toLowerCase().lastIndexOf('</body>');
  return i === -1 ? html + '\n' + block + '\n' : html.slice(0, i) + block + '\n' + html.slice(i);
}

function main(argv) {
  const args = argv.slice(2);
  const opts = {};
  let file = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--header') opts.header = args[++i];
    else if (a === '--key') opts.key = args[++i];
    else if (a === '--out') opts.out = args[++i];
    else if (a === '-h' || a === '--help') file = null;
    else if (!file) file = a;
  }
  if (!file) {
    console.log('usage: node comment-kit.mjs <page.html> [--header "Plan: <path>"] [--key <storage key>] [--out <file>]');
    process.exit(args.length ? 0 : 2);
  }
  const html = readFileSync(file, 'utf8');
  const out = opts.out || file;
  writeFileSync(out, injectCommentKit(html, opts));
  console.log('comment-kit: added to ' + out);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv);
