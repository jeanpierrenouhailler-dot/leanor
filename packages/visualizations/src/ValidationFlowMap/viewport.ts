export interface FlowViewport {
  x: number;
  y: number;
  scale: number;
}

export interface FlowSize {
  width: number;
  height: number;
}

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 2;
const PADDING = 24;
/** Part of the map that always stays reachable while panning. */
const KEEP_VISIBLE = 80;

const clampScale = (scale: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export function clampViewport(view: FlowViewport, content: FlowSize, size: FlowSize): FlowViewport {
  const clamp = (value: number, contentLength: number, available: number) =>
    Math.min(available - KEEP_VISIBLE, Math.max(KEEP_VISIBLE - contentLength * view.scale, value));
  return {
    scale: view.scale,
    x: clamp(view.x, content.width, size.width),
    y: clamp(view.y, content.height, size.height),
  };
}

/** Whole map in the window; `minScale` keeps the text readable at first sight. */
export function fitViewport(content: FlowSize, size: FlowSize, minScale = MIN_SCALE): FlowViewport {
  const scale = clampScale(
    Math.max(
      minScale,
      Math.min(
        1,
        (size.width - 2 * PADDING) / content.width,
        (size.height - 2 * PADDING) / content.height,
      ),
    ),
  );
  return {
    scale,
    x: (size.width - content.width * scale) / 2,
    y: Math.max(PADDING, (size.height - content.height * scale) / 2),
  };
}

/** Puts a node at the top centre, where the reading starts. */
export function focusTop(
  node: { x: number; y: number },
  nodeWidth: number,
  size: FlowSize,
  scale: number,
): FlowViewport {
  return {
    scale,
    x: size.width / 2 - (node.x + nodeWidth / 2) * scale,
    y: PADDING - node.y * scale,
  };
}

/** Zooms while keeping the point under the pointer in place. */
export function zoomAt(
  view: FlowViewport,
  factor: number,
  point: { x: number; y: number },
): FlowViewport {
  const scale = clampScale(view.scale * factor);
  const ratio = scale / view.scale;
  return {
    scale,
    x: point.x - (point.x - view.x) * ratio,
    y: point.y - (point.y - view.y) * ratio,
  };
}

/** Smallest move that brings a box fully into the window. */
export function revealBox(
  view: FlowViewport,
  box: { x: number; y: number; width: number; height: number },
  size: FlowSize,
): FlowViewport {
  const shift = (start: number, length: number, available: number) => {
    if (start < PADDING || length > available - 2 * PADDING) {
      return PADDING - start;
    }
    return Math.min(0, available - PADDING - (start + length));
  };
  return {
    scale: view.scale,
    x: view.x + shift(view.x + box.x * view.scale, box.width * view.scale, size.width),
    y: view.y + shift(view.y + box.y * view.scale, box.height * view.scale, size.height),
  };
}
