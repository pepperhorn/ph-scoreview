import { substituteFingerLabels } from '../tab/strings/svg';
import type createVerovioModule from 'verovio/wasm';
import type { VerovioToolkit } from 'verovio/esm';
import type { VerovioFiles } from '../verovio-protocol';
import { attributeOf, buildViewMei, scan, scanBaseline } from '../notation/mei-view';
import { spellBaseline } from '../notation/mei-spelling';
import { injectTab } from '../notation/mei-tab';
import { musicFontOptions } from '../music-fonts';
import { breakLines } from './fit';
import { MM_PER_UNIT, PAPER_SIZES, pageGeometry } from './paper';
import type { PageInput, PageOptions, PagesResult } from './engrave';
import { CHORDS_LABEL_WIDTH, widestChordsMarker } from '../harmony/chord-tab';

type Toolkit = InstanceType<typeof VerovioToolkit>;
/** SVG dimensions are Verovio layout units, while paths/bounding boxes are tenths of a unit. */
function dimensions(svg: string): [number, number] {
  const match = /<svg\b[^>]*viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  if (!match) throw new Error('PDF spike: missing SVG page dimensions.');
  return [Number(match[1]), Number(match[2])];
}
/** Complete measure extents in one coordinate system, across every staff and layer.
 * Staff paths establish barline-to-barline width; glyph boxes add any overhang. Signature
 * changes stay inside their contextual measure, rather than becoming discarded prefixes.
 */
function measureSvg(svg: string) {
  const bars: { left: number; right: number }[] = [];
  const systems: { left: number; right: number; top: number }[] = [];
  const groups: string[][] = [];
  let bar = -1, system = -1, signatureWidth = 0;
  scan(svg, ({ closing, name, attributes, selfClosing }) => {
    if (name === 'g') {
      if (closing) { groups.pop(); return; }
      const classes = (attributeOf(attributes, 'class') || '').split(' ');
      // Bounding-box groups repeat the owning element's class.
      if (!classes.includes('bounding-box')) {
        if (classes.includes('system')) { system = systems.length; systems.push({left:Infinity,right:-Infinity,top:Infinity}); bar = -1; }
        if (classes.includes('measure')) { bar = bars.length; bars.push({left:Infinity,right:-Infinity}); }
      }
      if (!selfClosing) groups.push(classes);
      return;
    }
    if (closing || bar < 0) return;
    const include = (left: number, right: number) => {
      bars[bar].left = Math.min(bars[bar].left,left/10);
      bars[bar].right = Math.max(bars[bar].right,right/10);
      if (system >= 0) {
        systems[system].left = Math.min(systems[system].left,left/10);
        systems[system].right = Math.max(systems[system].right,right/10);
      }
    };
    if (name === 'rect') {
      const x = Number(attributeOf(attributes,'x')), width = Number(attributeOf(attributes,'width'));
      if (Number.isFinite(x) && width > 0) {
        // Staff boxes use the bar's coordinate system and include all of that staff's glyphs.
        // Nested text boxes (e.g. measure numbers) can have local transforms; do not mix them in.
        if (groups.at(-1)?.includes('staff') && groups.at(-1)?.includes('bounding-box')) include(x,x+width);
        if (groups.at(-1)?.some(c => ['clef','keySig','meterSig'].includes(c))) signatureWidth = Math.max(signatureWidth,width/10);
      }
    } else if (name === 'path' && groups.at(-1)?.includes('staff')) {
      const path = /^M([\d.-]+) ([\d.-]+) L([\d.-]+) ([\d.-]+)$/.exec(attributeOf(attributes,'d') || '');
      if (path && path[2] === path[4]) {
        include(Number(path[1]),Number(path[3]));
        if (system >= 0) systems[system].top = Math.min(systems[system].top, Number(path[2]));
      }
    }
  });
  return { bars, systems, signatureWidth };
}

function systemRanges(svg: string) {
  const ranges: { start: number; end: number }[] = [];
  let depth = 0, start = 0;
  scan(svg, tag => {
    if (tag.name !== 'g' || tag.selfClosing) return;
    if (tag.closing) {
      if (depth && --depth === 0) ranges.push({ start, end: tag.index + tag.length });
    } else if (depth) depth++;
    else if (attributeOf(tag.attributes, 'class') === 'system') { start = tag.index; depth = 1; }
  });
  return ranges;
}

function systemReplacement(svg: string, range: { start: number; end: number }, prefix: string,
  position: { left: number; top: number }, scale: number) {
  const markup = svg.slice(range.start, range.end).replace(/href="#([^"]+)"/g, `href="#${prefix}$1"`);
  const defs = svg.match(/<defs>([\s\S]*?)<\/defs>/)?.[1].replace(/id="([^"]+)"/g, `id="${prefix}$1"`) ?? '';
  return { prefix, markup, defs, ...position, scale };
}

function fitChordsSystems(pages: string[], naturalPages: string[], printable: number, lastPage?: string) {
  const wide = naturalPages.flatMap((svg, page) => {
    const { systems } = measureSvg(svg);
    return systemRanges(svg).map((range, index) => {
      const { left, right, top } = systems[index];
      const width = right - Math.min(0, left);
      if (width <= printable) return undefined;
      return systemReplacement(svg, range, `wide-${page}-`, { left, top }, (printable - 1) / width);
    });
  });
  if (lastPage) {
    const range = systemRanges(lastPage).at(-1), position = measureSvg(lastPage).systems.at(-1);
    if (range && position) wide[wide.length - 1] = systemReplacement(lastPage, range, 'tail-', { left: 0, top: position.top }, 1);
  }
  let index = 0;
  return pages.map(svg => {
    const ranges = systemRanges(svg);
    const rows = wide.slice(index, index + ranges.length);
    index += ranges.length;
    if (!rows.some(Boolean)) return svg;
    const { systems } = measureSvg(svg);
    const defs = new Map<string, string>();
    const out: string[] = [];
    let last = 0;
    for (const [i, system] of rows.entries()) {
      if (!system) continue;
      const { start, end } = ranges[i];
      const { left, top, scale, markup, prefix } = system;
      const x = -Math.min(0, left) * 10 * scale;
      const y = systems[i].top - top * scale;
      defs.set(prefix, system.defs);
      out.push(svg.slice(last, start), `<g transform="translate(${x},${y}) scale(${scale})">${markup}</g>`);
      last = end;
    }
    out.push(svg.slice(last));
    return out.join('').replace(/(<svg\b[^>]*>)/, `$1<defs>${[...defs.values()].join('')}</defs>`);
  });
}

self.onmessage = async ({ data }: MessageEvent<{ input: PageInput; opts: PageOptions; files: VerovioFiles }>) => {
  let tk: Toolkit | undefined;
  try {
    const { input, opts, files } = data;
    const paper = PAPER_SIZES[opts.paper];
    if (!paper) throw new Error('Unknown PDF paper size.');
    // Validate even an empty score before starting WASM.
    breakLines([], 1, opts.maxBars);
    const [wasm, api] = await Promise.all([import(/* @vite-ignore */ files.module), import(/* @vite-ignore */ files.toolkit)]);
    const module = await (wasm.default as typeof createVerovioModule)();
    api.enableLogToBuffer(1, module);
    const ToolkitClass = api.VerovioToolkit as typeof VerovioToolkit;
    tk = new ToolkitClass(module);
    const load = (text: string, options: Record<string, unknown>) => {
      tk!.resetOptions(); tk!.setOptions({ xmlIdChecksum: true, ...options });
      if (!tk!.loadData(text)) throw new Error('Could not engrave the PDF notation.');
    };
    const common = { font: opts.font || 'Bravura', fontFallback: 'Bravura', header: 'none', footer: 'none',
      svgAdditionalAttribute: ['staff@n'], svgViewBox: true, scale: 100, smuflTextFont: 'none', ...musicFontOptions(opts.font === 'Petaluma' ? 'Petaluma' : 'Bravura'),
      spacingStaff: opts.spacingStaff ?? 12, spacingSystem: 12 + Math.ceil((opts.annotationRoom ?? 0) / 9), };
    load(input.data, { ...common, breaks: 'none' });
    let mei = tk.getMEI();
    const view = input.view ?? { breakEvery: 0, hiddenStaves: [], chordSymbols: true };
    const chordTab = view.tab?.chords;
    const chordsLabel = chordTab ? CHORDS_LABEL_WIDTH : 0;
    mei = await spellBaseline(mei, view.spelling, async (text, transpose) => {
      load(text, { ...common, breaks: 'none', ...transpose }); return tk!.getMEI();
    });
    if (view.tab) mei = injectTab(mei, view.tab);
    const count = scanBaseline(mei).measureIds.length;
    if (!count) {
      const width = Math.round(paper.width / MM_PER_UNIT), height = Math.round(paper.height / MM_PER_UNIT);
      self.postMessage({ value: { pages: [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"></svg>`], lines: [], shrunk: false } satisfies PagesResult });
      return;
    }
    // Measure once in context: no system breaks, no justification, all visible staves.
    load(buildViewMei(mei, { ...view, breakBefore: [], breakEvery: 0 }), {
      ...common, breaks: 'none', pageWidth: 100000, pageHeight: 60000,
      pageMarginLeft: 0, pageMarginRight: 0, pageMarginTop: 0, pageMarginBottom: 0,
      noJustification: true, adjustPageWidth: true, adjustPageHeight: true, svgBoundingBoxes: true,
    });
    const naturalSvg = substituteFingerLabels(tk.renderToSVG(1));
    const measured = measureSvg(naturalSvg);
    if (measured.bars.length !== count) throw new Error('PDF spike: contextual measure count differs.');
    const naturalHeight = dimensions(naturalSvg)[1];
    // Bar 0 already contains the opening clef/key/meter: reserve no opening prefix again
    // on line 0. Later lines need the repeated prefix. Contextual changes stay in their bars.
    // signatureWidth is the widest single signature; the natural preflight absorbs any sum.
    // The preflight measures stave geometry. Reserve half a full Poppins marker box
    // beyond that geometry at each end of a line.
    const markerAllowance = chordTab ? widestChordsMarker(chordTab) : 0;
    let firstOverhead = chordsLabel + markerAllowance;
    let overhead = 120 + measured.signatureWidth + firstOverhead;
    let geometry = pageGeometry(opts.paper, naturalHeight, overhead);
    const widths = measured.bars.map((bar, index) => Math.max(1, bar.right - bar.left, chordTab?.measures[index]?.minWidth ?? 0));
    if (widths.some(width => !Number.isFinite(width))) throw new Error('PDF spike: missing contextual bar extents.');
    const pageOptions = {
      ...common, breaks: 'line', pageWidth: geometry.pageWidth, pageHeight: geometry.pageHeight,
      pageMarginLeft: geometry.margin, pageMarginRight: geometry.margin,
      pageMarginTop: geometry.margin + Math.round((opts.headingMm ?? 0) / MM_PER_UNIT / geometry.scale), pageMarginBottom: geometry.margin + Math.ceil(opts.annotationRoom ?? 0),
      adjustPageWidth: false, adjustPageHeight: false,
    };
    let lines: PagesResult['lines'] = [], plannedMei = '', naturalPages: string[] = [];
    // Encoded mode is essential here: line mode still width-fits systems even with
    // noJustification, so its extents depend on the requested page width.
    // A new system can repeat a clef/key or add a cautionary signature at the preceding line's
    // end. Observe that extra width in unstretched planned systems and increase the shared
    // per-line reserve before re-planning. Bar measurements always come from the one context pass.
    for (let attempt = 0; ; attempt++) {
      const printable = geometry.pageWidth - 2 * geometry.margin;
      const firstEnd = breakLines(widths, Math.max(1, printable-firstOverhead), opts.maxBars)[1] ?? count;
      const starts = [0, ...breakLines(widths.slice(firstEnd), geometry.capacity, opts.maxBars).map(index=>index+firstEnd)];
      lines = starts.map((start,i)=>({start,count:(starts[i+1] ?? count)-start,width:0}));
      plannedMei = buildViewMei(mei, { ...view, breakBefore: starts });
      load(plannedMei, { ...pageOptions, breaks: 'encoded', noJustification: true, svgBoundingBoxes: true });
      naturalPages = Array.from({length:tk.getPageCount()},(_,i)=>substituteFingerLabels(tk!.renderToSVG(i+1)));
      const naturalLines = naturalPages.flatMap(svg => measureSvg(svg).systems);
      if (naturalLines.length !== lines.length) throw new Error('PDF spike: natural system count differs.');
      let needed = overhead, neededFirst = firstOverhead, overflow = false;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        line.width = naturalLines[i].right - Math.min(0,naturalLines[i].left);
        const content = widths.slice(line.start,line.start+line.count).reduce((a,b)=>a+b,0);
        // A genuinely oversize bar has its own line, per breakLines' contract.
        if (line.count > 1 && line.width > printable+2) {
          overflow = true;
          if (i === 0) neededFirst = Math.max(neededFirst,line.width-content+2);
          else needed = Math.max(needed,line.width-content+2);
        }
      }
      if (!overflow) break;
      if (attempt >= count || (needed <= overhead && neededFirst <= firstOverhead)) throw new Error('PDF spike: could not fit natural system widths.');
      overhead = needed;
      firstOverhead = neededFirst;
      geometry = pageGeometry(opts.paper,naturalHeight,overhead);
    }
    const printable = geometry.pageWidth - 2 * geometry.margin;
    const widthFit = !!chordTab && lines.some(line => line.width > printable);
    if (widthFit) {
      // The preflight boxes are measurement markup. The replacement needs drawable systems.
      load(plannedMei, { ...pageOptions, breaks: 'encoded', noJustification: true });
      naturalPages = Array.from({ length: tk.getPageCount() }, (_, i) => substituteFingerLabels(tk!.renderToSVG(i + 1)));
    }
    load(plannedMei, widthFit ? { ...pageOptions, breaks: 'encoded', minLastJustification: 0 } : pageOptions);
    const justified = Array.from({ length: Math.max(1, tk.getPageCount()) }, (_, i) => substituteFingerLabels(tk!.renderToSVG(i + 1)));
    let lastPage: string | undefined;
    if (chordTab && lines.length > 1 && lines.at(-1)!.width <= printable &&
      scanBaseline(mei).staffDefs.some(def => !view.hiddenStaves.includes(def.n))) {
      // Preserve the authored final line's endpoint, even where Verovio leaves it short.
      const { chords, ...tab } = view.tab!;
      const hiddenView = { ...view, tab: { ...tab, generate: tab.generate.filter(n => n !== chords?.staff) }, breakBefore: lines.map(line => line.start) };
      load(buildViewMei(mei, hiddenView), pageOptions);
      const hidden = measureSvg(tk.renderToSVG(tk.getPageCount())).systems.at(-1);
      const shown = measureSvg(justified.at(-1)!).systems.at(-1);
      if (hidden && shown && lines.at(-1)!.width + markerAllowance <= hidden.right && Math.abs(shown.right - hidden.right) > 1) {
        load(plannedMei, { ...pageOptions, breaks: 'encoded', minLastJustification: 0,
          pageWidth: Math.round(hidden.right + 2 * geometry.margin) });
        lastPage = substituteFingerLabels(tk.renderToSVG(tk.getPageCount()));
      }
    }
    const pages = widthFit || lastPage ? fitChordsSystems(justified, naturalPages, printable, lastPage) : justified;
    // Check actual membership, not just the number of systems: breaks must survive pagination.
    const actual: number[] = [];
    for (const svg of pages) {
      let system = -1;
      scan(svg, ({ closing, name, attributes }) => {
        if (closing || name !== 'g') return;
        const classes = (attributeOf(attributes, 'class') || '').split(' ');
        if (classes.includes('system')) { system = actual.length; actual.push(0); }
        if (classes.includes('measure') && system >= 0) actual[system]++;
      });
    }
    if (count && (actual.length !== lines.length || actual.some((n,i) => n !== lines[i].count))) {
      throw new Error(`PDF spike: encoded system breaks were not honoured (${actual.join(',')}).`);
    }
    const shrunk = geometry.scale < 1 || widthFit;
    self.postMessage({ value: { pages, lines, shrunk } satisfies PagesResult });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : String(error) });
  } finally { tk?.destroy(); }
};
