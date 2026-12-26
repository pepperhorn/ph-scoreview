import { runSteps } from './cooperative';

/** Replace nested viewports by their browser-resolved parent-space matrices.
 * svg2pdf otherwise applies Verovio's definition-scale viewBox twice.
 * Capture all matrices before changing the tree; outer page units remain intact.
 */
export function flattenViewports(svg: SVGSVGElement): void {
  const nested = Array.from(svg.querySelectorAll('svg')).map(element => {
    const parent = element.parentElement as unknown as SVGGraphicsElement;
    const own = contentMatrix(element), outer = contentMatrix(parent);
    if (!own || !outer) throw new Error('Could not resolve the PDF SVG viewport.');
    return { element, matrix: outer.inverse().multiply(own) };
  });
  for (const { element, matrix } of nested.reverse()) {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    for (const attribute of Array.from(element.attributes)) {
      if (!['x','y','width','height','viewBox','preserveAspectRatio','transform','xmlns'].includes(attribute.name)) group.setAttribute(attribute.name, attribute.value);
    }
    group.setAttribute('transform', `matrix(${matrix.a} ${matrix.b} ${matrix.c} ${matrix.d} ${matrix.e} ${matrix.f})`);
    group.append(...Array.from(element.childNodes)); element.replaceWith(group);
  }
}

/** Firefox reports a nested SVG's viewport-to-screen matrix without its viewBox
 * transform. A child group reports content-to-screen consistently across engines.
 */
function contentMatrix(element: SVGGraphicsElement): DOMMatrix | null {
  if (element.localName !== 'svg') return element.getScreenCTM();
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  element.appendChild(probe);
  try { return probe.getScreenCTM(); }
  finally { probe.remove(); }
}

/** Ordinary text and music glyphs have different fonts, even within one chord label. */
export function normalizeText(svg: SVGSVGElement): void { runSteps(normalizeTextSteps(svg)); }

/** The same work as normalizeText, paused (`yield`) between text elements. */
export function* normalizeTextSteps(svg: SVGSVGElement): Generator<void> {
  if (svg.querySelector('g.tabGrp[id^="ps-chords-tab-"]')) {
    // Keep measure numbers beside the aligned stave edge within the left margin.
    for (const number of svg.querySelectorAll('g.mNum text[text-anchor="middle"]')) {
      number.setAttribute('text-anchor', 'start');
    }
  }
  for (const direction of svg.querySelectorAll('g.dir[id^="ps-chords-tab-"]')) {
    yield;
    const text = direction.querySelector('text');
    if (!text) continue;
    for (const line of text.querySelectorAll('tspan[font-size]')) {
      const marker = document.createElementNS(svg.namespaceURI, 'text');
      const anchor = line.closest('tspan[x]') ?? text;
      for (const name of ['x', 'y']) marker.setAttribute(name, anchor.getAttribute(name) ?? text.getAttribute(name) ?? '0');
      marker.setAttribute('text-anchor', 'middle');
      marker.setAttribute('font-size', line.getAttribute('font-size')!);
      marker.textContent = line.textContent;
      text.before(marker);
    }
    text.remove();
  }
  for (const spacer of svg.querySelectorAll('g.harm[id^="ps-chords-tab-"][id$="-spacing"]')) spacer.remove();
  for (const text of Array.from(svg.querySelectorAll('text, tspan'))) {
    yield;
    for (const node of Array.from(text.childNodes)) {
      if (node.nodeType !== Node.TEXT_NODE || !/[♯♭♮𝄪𝄫]/u.test(node.textContent || '')) continue;
      const fragment = document.createDocumentFragment();
      let baseline = 0;
      const chord = text.closest('.chord-symbol');
      const size = parseFloat(getComputedStyle(text).fontSize);
      for (const run of (node.textContent || '').split(/([♯♭♮𝄪𝄫])/u).filter(Boolean)) {
        const span = document.createElementNS('http://www.w3.org/2000/svg', 'tspan');
        // jsPDF's text encoder is UTF-16: use equivalent BMP SMuFL double accidentals.
        span.textContent = run === '𝄪' ? '\ue263' : run === '𝄫' ? '\ue264' : run;
        const accidental = /^[♯♭♮𝄪𝄫]$/u.test(run);
        if (accidental) {
          span.style.fontFamily = 'Bravura';
          if (chord) span.style.fontSize = `${size * 1.4}px`;
        }
        if (chord) {
          // Bravura's Unicode sharp is centred on the baseline; its flat sits higher.
          // Centre their enlarged ink on the Poppins capital root instead of using one offset.
          const lift = run === '♯' ? 0.35 : run === '♭' ? 0.165 : 0.12;
          const shift = accidental ? -size * lift : 0;
          if (shift !== baseline) span.setAttribute('dy', String(shift - baseline));
          baseline = shift;
        }
        fragment.appendChild(span);
      }
      node.replaceWith(fragment);
    }
  }
  for (const text of Array.from(svg.querySelectorAll<SVGElement>('text, tspan'))) {
    yield;
    const requested = getComputedStyle(text).fontFamily;
    const ownText = Array.from(text.childNodes).filter(node=>node.nodeType === Node.TEXT_NODE).map(node=>node.textContent).join('');
    const family = /[\ue000-\uf8ff♯♭♮]/.test(ownText) ? requested.includes('Petaluma') ? 'Petaluma' : 'Bravura' : requested.includes('Petaluma Script') ? 'Petaluma Script' : 'Poppins';
    const weight = Number(getComputedStyle(text).fontWeight) >= 600 ? 'bold' : 'normal';
    // Inline CSS wins over presentation attributes, so normalize both consistently.
    for (const [name, value] of [['font-family',family],['font-weight',weight],['font-style','normal']]) {
      text.setAttribute(name,value); text.style.setProperty(name,value);
    }
  }
}
