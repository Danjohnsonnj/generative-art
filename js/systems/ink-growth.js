import {
  createGeometry,
  createStroke,
  validateGeometry,
} from "../core/geometry.js";
import { validateParams } from "../core/registry.js";

const TAU = Math.PI * 2;

const paramsSchema = Object.freeze({
  shootCount: {
    type: "number",
    label: "Shoots",
    min: 2,
    max: 10,
    step: 1,
    default: 4,
    group: "Structure",
    order: 10,
    randomize: true,
  },
  maxDepth: {
    type: "number",
    label: "Depth",
    min: 2,
    max: 8,
    step: 1,
    default: 5,
    group: "Structure",
    order: 20,
    randomize: true,
  },
  branchChance: {
    type: "number",
    label: "Branch chance",
    min: 0.15,
    max: 0.95,
    step: 0.05,
    default: 0.55,
    group: "Growth",
    order: 30,
    randomize: true,
  },
  asymmetryBias: {
    type: "number",
    label: "Asymmetry",
    min: 0.55,
    max: 0.9,
    step: 0.05,
    default: 0.72,
    group: "Growth",
    order: 40,
    randomize: true,
  },
  segmentLength: {
    type: "number",
    label: "Segment length",
    min: 0.02,
    max: 0.12,
    step: 0.005,
    default: 0.055,
    group: "Growth",
    order: 50,
    randomize: true,
  },
  curvature: {
    type: "number",
    label: "Curvature",
    min: 0,
    max: 1.2,
    step: 0.05,
    default: 0.45,
    group: "Mark",
    order: 60,
    randomize: true,
  },
  taper: {
    type: "number",
    label: "Taper",
    min: 0.2,
    max: 0.9,
    step: 0.05,
    default: 0.55,
    group: "Mark",
    order: 70,
    randomize: true,
  },
  weight: {
    type: "number",
    label: "Stroke weight",
    min: 0.3,
    max: 2.5,
    step: 0.1,
    default: 1.1,
    group: "Mark",
    order: 80,
    randomize: true,
  },
  blotchChance: {
    type: "number",
    label: "Blotch chance",
    min: 0,
    max: 0.4,
    step: 0.05,
    default: 0.12,
    group: "Composition",
    order: 90,
    randomize: true,
  },
  margin: {
    type: "number",
    label: "Margin",
    min: 0.04,
    max: 0.2,
    step: 0.01,
    default: 0.08,
    group: "Composition",
    order: 100,
    randomize: false,
  },
});

const defaultParams = Object.freeze(
  Object.fromEntries(
    Object.entries(paramsSchema).map(([name, definition]) => [
      name,
      definition.default,
    ]),
  ),
);

const meta = Object.freeze({
  id: "ink-growth",
  version: 1,
  label: "Ink growth",
  description:
    "Sparse asymmetric branching shoots with ink blotches and intentional negative space.",
  irVersion: 1,
  paramsSchema,
  defaultParams,
});

export default meta;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function makeBlotch(rng, centerX, centerY, radius, aspectRatio) {
  const sides = 5 + Math.floor(rng.next() * 3);
  const points = [];

  for (let index = 0; index < sides; index += 1) {
    const angle = (index / sides) * TAU + rng.next() * 0.35;
    const stretch = radius * (0.55 + rng.next() * 0.7);
    points.push({
      x: clamp(centerX + Math.cos(angle) * stretch, 0, aspectRatio),
      y: clamp(centerY + Math.sin(angle) * stretch * 0.75, 0, 1),
      weight: 0.4 + rng.next() * 0.4,
    });
  }

  return createStroke({
    points,
    closed: true,
    fill: true,
    tags: ["blotch"],
  });
}

function growSegment(rng, start, heading, length, curvature, weight, aspectRatio) {
  const steps = 4 + Math.floor(rng.next() * 3);
  const points = [{ x: start.x, y: start.y, weight }];
  let x = start.x;
  let y = start.y;
  let angle = heading;
  const stepLength = length / steps;

  for (let stepIndex = 0; stepIndex < steps; stepIndex += 1) {
    angle += (rng.next() - 0.5) * curvature * 0.55;
    x = clamp(x + Math.cos(angle) * stepLength, 0, aspectRatio);
    y = clamp(y + Math.sin(angle) * stepLength, 0, 1);
    const progress = (stepIndex + 1) / steps;
    points.push({
      x,
      y,
      weight: weight * (1 - progress * 0.35),
    });
  }

  return {
    stroke: createStroke({ points, tags: ["growth"] }),
    tip: { x, y },
    heading: angle,
  };
}

export function generate({ rng, params, aspectRatio }) {
  validateParams(meta.paramsSchema, params);

  if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) {
    throw new RangeError("aspectRatio must be a positive finite number");
  }

  if (typeof rng?.next !== "function") {
    throw new TypeError("rng must provide a next() function");
  }

  const xMargin = Math.min(params.margin, aspectRatio * 0.25);
  const yMargin = Math.min(params.margin, 0.25);
  const usableWidth = aspectRatio - xMargin * 2;
  const strokes = [];
  const queue = [];

  for (let shootIndex = 0; shootIndex < params.shootCount; shootIndex += 1) {
    const spacingNoise = (rng.next() - 0.5) * 0.35;
    const t =
      (shootIndex + 0.35 + rng.next() * 0.3 + spacingNoise) / params.shootCount;
    const x = xMargin + clamp(t, 0.05, 0.95) * usableWidth;
    const y = 1 - yMargin - rng.next() * 0.08;
    const heading = -Math.PI / 2 + (rng.next() - 0.5) * 0.7;

    queue.push({
      x,
      y,
      heading,
      depth: 0,
      weight: params.weight * (0.85 + rng.next() * 0.3),
    });
  }

  while (queue.length > 0) {
    const node = queue.shift();
    const depthRatio = node.depth / Math.max(1, params.maxDepth);
    const length =
      params.segmentLength * (1 - depthRatio * params.taper * 0.65) *
      (0.75 + rng.next() * 0.5);
    const grown = growSegment(
      rng,
      node,
      node.heading,
      length,
      params.curvature,
      node.weight,
      aspectRatio,
    );

    strokes.push(grown.stroke);

    if (rng.next() < params.blotchChance * (1 - depthRatio * 0.5)) {
      const blotchRadius =
        params.segmentLength * (0.35 + rng.next() * 0.45) * (1 - depthRatio * 0.4);
      strokes.push(
        makeBlotch(rng, grown.tip.x, grown.tip.y, blotchRadius, aspectRatio),
      );
    }

    if (node.depth >= params.maxDepth) {
      continue;
    }

    // Prefer pruning early so the default look keeps negative space.
    if (rng.next() > params.branchChance * (1 - depthRatio * 0.35)) {
      continue;
    }

    const childWeight = node.weight * (1 - params.taper * 0.28);
    const preferLeft = rng.next() < params.asymmetryBias;
    const primarySign = preferLeft ? -1 : 1;
    const primarySpread = 0.35 + rng.next() * 0.55;

    queue.push({
      x: grown.tip.x,
      y: grown.tip.y,
      heading: grown.heading + primarySign * primarySpread,
      depth: node.depth + 1,
      weight: childWeight,
    });

    // Second child is rarer and usually on the opposite side, keeping trees uneven.
    if (rng.next() < params.branchChance * 0.45) {
      const secondarySign = -primarySign;
      const secondarySpread = 0.25 + rng.next() * 0.4;
      queue.push({
        x: grown.tip.x,
        y: grown.tip.y,
        heading: grown.heading + secondarySign * secondarySpread,
        depth: node.depth + 1,
        weight: childWeight * 0.85,
      });
    }
  }

  return validateGeometry(createGeometry(strokes));
}
