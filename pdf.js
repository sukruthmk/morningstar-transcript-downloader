// pdf.js — dependency-free PDF writer for the Morningstar Transcript Copy extension.
//
// Exposes globalThis.MsTranscriptPdf.createPdf(doc) -> Blob, where
//   doc = { title: string, subtitle: string, entries: [{ speaker, text }] }.
//
// Output: PDF 1.4, US Letter, built-in Helvetica / Helvetica-Bold only,
// ASCII-only bytes so xref offsets equal JS string lengths.
(function () {
  'use strict';

  var PAGE_W = 612;
  var PAGE_H = 792;
  var MARGIN = 54;
  var CONTENT_W = PAGE_W - MARGIN * 2; // 504
  var TOP_Y = PAGE_H - MARGIN; // 738
  var BOTTOM_Y = MARGIN; // 54
  var FOOTER_Y = 30;

  // Adobe AFM widths (units per 1000) for codes 32..126, in order.
  var REG_ASCII = [
    278, 278, 355, 556, 556, 889, 667, 191, // 32-39
    333, 333, 389, 584, 278, 333, 278, 278, // 40-47
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, // 48-57
    278, 278, 584, 584, 584, 556, 1015, // 58-64
    667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, // 65-80
    778, 722, 667, 611, 722, 667, 944, 667, 667, 611, // 81-90
    278, 278, 278, 469, 556, 333, // 91-96
    556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, // 97-112
    556, 333, 500, 278, 556, 500, 722, 500, 500, 500, // 113-122
    334, 260, 334, 584 // 123-126
  ];
  var BOLD_ASCII = [
    278, 333, 474, 556, 556, 889, 722, 238, // 32-39
    333, 333, 389, 584, 278, 333, 278, 278, // 40-47
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, // 48-57
    333, 333, 584, 584, 584, 611, 975, // 58-64
    722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, // 65-80
    778, 722, 667, 611, 722, 667, 944, 667, 667, 611, // 81-90
    333, 278, 333, 584, 556, 333, // 91-96
    556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, // 97-112
    611, 389, 556, 333, 611, 556, 722, 556, 556, 500, // 113-122
    389, 280, 389, 584 // 123-126
  ];

  // WinAnsi bytes 128..255 widths for Helvetica regular.
  var REG_EXT = {
    128: 556, 130: 183, 131: 556, 132: 355, 133: 778, 134: 556, 135: 556,
    136: 333, 137: 889, 138: 667, 139: 333, 140: 1015, 142: 611,
    145: 183, 146: 183, 147: 355, 148: 355, 149: 278, 150: 556, 151: 556,
    152: 333, 153: 1015, 154: 500, 155: 333, 156: 722, 158: 500, 159: 667,
    160: 278, 161: 333, 162: 556, 163: 556, 164: 556, 165: 556, 166: 556,
    167: 556, 168: 333, 169: 737, 170: 400, 171: 556, 172: 584, 173: 333,
    174: 737, 175: 333, 176: 400, 177: 584, 178: 333, 179: 333, 180: 333,
    181: 556, 182: 556, 183: 278, 184: 333, 185: 333, 186: 400, 187: 556,
    188: 889, 189: 889, 190: 889, 191: 556,
    192: 667, 193: 667, 194: 667, 195: 667, 196: 667, 197: 667, 198: 1000,
    199: 722, 200: 667, 201: 667, 202: 667, 203: 667, 204: 278, 205: 278,
    206: 278, 207: 278, 208: 722, 209: 722, 210: 778, 211: 778, 212: 778,
    213: 778, 214: 778, 215: 584, 216: 778, 217: 722, 218: 722, 219: 722,
    220: 722, 221: 667, 222: 667, 223: 556,
    224: 556, 225: 556, 226: 556, 227: 556, 228: 556, 229: 556, 230: 889,
    231: 500, 232: 556, 233: 556, 234: 556, 235: 556, 236: 222, 237: 222,
    238: 222, 239: 222, 240: 556, 241: 556, 242: 556, 243: 556, 244: 556,
    245: 556, 246: 556, 247: 584, 248: 556, 249: 556, 250: 556, 251: 556,
    252: 556, 253: 500, 254: 556, 255: 500
  };

  function widthFor(byte, bold) {
    if (bold && byte >= 32 && byte <= 126) return BOLD_ASCII[byte - 32];
    if (!bold && byte >= 32 && byte <= 126) return REG_ASCII[byte - 32];
    if (bold && REG_EXT[byte] != null) return REG_EXT[byte];
    if (!bold && REG_EXT[byte] != null) return REG_EXT[byte];
    return 556;
  }

  // Windows-1252 byte for the 0x80-0x9F punctuation range.
  var EXTRA = {
    '€': 128, '‚': 130, 'ƒ': 131, '„': 132, '…': 133,
    '†': 134, '‡': 135, 'ˆ': 136, '‰': 137, 'Š': 138,
    '‹': 139, 'Œ': 140, 'Ž': 142, '‘': 145, '’': 146,
    '“': 147, '”': 148, '•': 149, '–': 150, '—': 151,
    '˜': 152, '™': 153, 'š': 154, '›': 155, 'œ': 156,
    'ž': 158, 'Ÿ': 159
  };

  function encodeOne(ch) {
    if (ch.length !== 1) return null;
    var code = ch.charCodeAt(0);
    if (code < 128) return code;
    if (code >= 160 && code <= 255) return code;
    var b = EXTRA[ch];
    return b == null ? null : b;
  }

  // Convert text to Windows-1252 bytes. Characters outside Windows-1252
  // lose their accents via NFKD; anything still not representable becomes '?'.
  function textToBytes(str) {
    var out = [];
    var s = String(str == null ? '' : str);
    for (var ch of s) {
      var b = encodeOne(ch);
      if (b != null) {
        out.push(b);
        continue;
      }
      var decomp = ch.normalize('NFKD').replace(/[̀-ͯ]/g, '');
      if (!decomp) {
        out.push(63); // '?'
        continue;
      }
      for (var dch of decomp) {
        var b2 = encodeOne(dch);
        out.push(b2 == null ? 63 : b2);
      }
    }
    return out;
  }

  function bytesWidth(bytes, bold, size) {
    var w = 0;
    for (var i = 0; i < bytes.length; i++) w += widthFor(bytes[i], bold);
    return (w * size) / 1000;
  }

  // Escape bytes for a PDF literal string. Everything stays ASCII so that
  // JS string length equals byte length (keeps xref offsets correct).
  function escapeBytes(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i];
      if (b === 40) { s += '\\('; continue; }
      if (b === 41) { s += '\\)'; continue; }
      if (b === 92) { s += '\\\\'; continue; }
      if (b < 32 || b > 126) {
        s += '\\' + b.toString(8).padStart(3, '0');
        continue;
      }
      s += String.fromCharCode(b);
    }
    return s;
  }

  function hexStr(str) {
    var s = String(str == null ? '' : str);
    var h = 'FEFF';
    for (var i = 0; i < s.length; i++) {
      h += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
    }
    return '<' + h + '>';
  }

  function fmtNum(v) {
    return String(Math.round(v * 100) / 100);
  }

  // Greedy word wrap of one paragraph (no newlines) into lines of bytes.
  // Words wider than the line are split by character.
  function wrapParagraph(para, bold, size, maxWidth) {
    var clean = String(para).replace(/[\t\f\v\r]/g, ' ');
    var words = clean.split(' ').filter(function (w) { return w.length > 0; });
    var spaceW = (widthFor(32, bold) * size) / 1000;
    var lines = [];
    var curBytes = [];
    var curW = 0;
    function flush() {
      lines.push(curBytes);
      curBytes = [];
      curW = 0;
    }
    function appendItems(items) {
      for (var i = 0; i < items.length; i++) {
        var bs = items[i].bs;
        for (var k = 0; k < bs.length; k++) curBytes.push(bs[k]);
        curW += items[i].w;
      }
    }
    words.forEach(function (word) {
      var items = [];
      var ww = 0;
      for (var ch of word) {
        var bs = textToBytes(ch);
        var w = bytesWidth(bs, bold, size);
        items.push({ bs: bs, w: w });
        ww += w;
      }
      if (ww > maxWidth) {
        if (curBytes.length) flush();
        for (var i = 0; i < items.length; i++) {
          if (curBytes.length && curW + items[i].w > maxWidth) flush();
          var ibs = items[i].bs;
          for (var k = 0; k < ibs.length; k++) curBytes.push(ibs[k]);
          curW += items[i].w;
        }
      } else {
        if (curBytes.length && curW + spaceW + ww > maxWidth) flush();
        if (curBytes.length) {
          curBytes.push(32);
          curW += spaceW;
        }
        appendItems(items);
      }
    });
    flush();
    return lines;
  }

  function creationDateStr() {
    function p(n) {
      return String(n).padStart(2, '0');
    }
    var d = new Date();
    return (
      'D:' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
      p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds())
    );
  }

  function createPdf(doc) {
    doc = doc || {};
    var title = String(doc.title == null ? '' : doc.title);
    var subtitle = String(doc.subtitle == null ? '' : doc.subtitle);
    var entries = Array.isArray(doc.entries) ? doc.entries : [];

    // Layout: pages of lines { bold, size, leading, gray, x, y, bytes }.
    var pages = [[]];
    var y = TOP_Y;
    function newPage() {
      pages.push([]);
      y = TOP_Y;
    }
    function addLine(bold, size, leading, gray, bytes) {
      var page = pages[pages.length - 1];
      if (page.length > 0) y -= leading;
      if (y < BOTTOM_Y + 2) {
        newPage();
        page = pages[pages.length - 1];
      }
      page.push({ bold: bold, size: size, leading: leading, gray: gray, x: MARGIN, y: y, bytes: bytes });
    }

    // Header.
    wrapParagraph(title, true, 16, CONTENT_W).forEach(function (b) {
      addLine(true, 16, 20, 0, b);
    });
    if (subtitle) {
      wrapParagraph(subtitle, false, 11, CONTENT_W).forEach(function (b) {
        addLine(false, 11, 15, 0.4, b);
      });
    }
    y -= 16; // gap after the header

    // Entries.
    entries.forEach(function (en, idx) {
      if (idx > 0) y -= 11; // gap between entries
      var speaker = en && en.speaker ? String(en.speaker) : '';
      var text = en && en.text ? String(en.text) : '';
      var spLines = speaker ? wrapParagraph(speaker, true, 11, CONTENT_W) : [];
      var paras = text.split('\n');
      var bodyBlocks = paras.map(function (p) {
        return wrapParagraph(p, false, 10.5, CONTENT_W);
      });

      // Keep each speaker name on the same page as the first speech line.
      var firstBody = null;
      for (var i = 0; i < bodyBlocks.length; i++) {
        if (bodyBlocks[i].length) {
          firstBody = bodyBlocks[i][0];
          break;
        }
      }
      if (spLines.length && firstBody) {
        var need = 15 * spLines.length + 14.5;
        var page = pages[pages.length - 1];
        if (page.length > 0 && y - need < BOTTOM_Y) newPage();
      }

      spLines.forEach(function (b) {
        addLine(true, 11, 15, 0, b);
      });
      bodyBlocks.forEach(function (block, bi) {
        if (bi > 0) y -= 5; // gap between paragraphs
        block.forEach(function (b) {
          addLine(false, 10.5, 14.5, 0, b);
        });
      });
    });

    // Footer (added after layout, when the page count is known).
    var total = pages.length;
    pages.forEach(function (page, pi) {
      var label = 'Page ' + (pi + 1) + ' of ' + total;
      var bytes = textToBytes(label);
      var w = bytesWidth(bytes, false, 8);
      page.push({ bold: false, size: 8, leading: 8, gray: 0.4, x: (PAGE_W - w) / 2, y: FOOTER_Y, bytes: bytes });
    });

    // Content streams.
    var streams = pages.map(function (page) {
      var s = '';
      page.forEach(function (L) {
        s += 'BT /' + (L.bold ? 'F2' : 'F1') + ' ' + L.size + ' Tf ' +
          (L.gray ? '0.4 g' : '0 g') + ' 1 0 0 1 ' + fmtNum(L.x) + ' ' + fmtNum(L.y) +
          ' Tm (' + escapeBytes(L.bytes) + ') Tj ET\n';
      });
      return s;
    });

    // Objects: Catalog, Pages, F1, F2, Info, then content+page per page.
    var objs = {};
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    var kids = [];
    for (var i = 0; i < total; i++) kids.push((7 + 2 * i) + ' 0 R');
    objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + total + ' >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    var infoTitle = subtitle ? title + ', ' + subtitle : title;
    objs[5] = '<< /Title ' + hexStr(infoTitle) +
      ' /Producer ' + hexStr('Morningstar Transcript Copy') +
      ' /CreationDate ' + hexStr(creationDateStr()) + ' >>';
    streams.forEach(function (st, si) {
      var cnum = 6 + 2 * si;
      var pnum = 7 + 2 * si;
      objs[cnum] = '<< /Length ' + st.length + ' >>\nstream\n' + st + 'endstream';
      objs[pnum] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ' +
        '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + cnum + ' 0 R >>';
    });

    var max = 5 + 2 * total;
    var pdf = '%PDF-1.4\n';
    var offsets = [0];
    for (var n = 1; n <= max; n++) {
      offsets[n] = pdf.length;
      pdf += n + ' 0 obj\n' + objs[n] + '\nendobj\n';
    }
    var xrefPos = pdf.length;
    pdf += 'xref\n0 ' + (max + 1) + '\n0000000000 65535 f \n';
    for (n = 1; n <= max; n++) {
      pdf += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += 'trailer\n<< /Size ' + (max + 1) + ' /Root 1 0 R /Info 5 0 R >>\n' +
      'startxref\n' + xrefPos + '\n%%EOF';

    return new Blob([pdf], { type: 'application/pdf' });
  }

  var api = { createPdf: createPdf };
  globalThis.MsTranscriptPdf = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
