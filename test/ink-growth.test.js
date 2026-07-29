import { validateGeometry } from "../js/core/geometry.js";
import { createRng } from "../js/core/rng.js";
import inkGrowthMeta, { generate } from "../js/systems/ink-growth.js";
import inkTonalMeta, { renderCanvas as renderInkTonal } from "../js/styles/ink-tonal.js";
import cleanVectorMeta, {
  renderCanvas as renderCleanVector,
  renderSVG,
} from "../js/styles/clean-vector.js";

const ASPECT_RATIO = 1.5;
const FIXTURE_SEED = "ink-growth-fixture-v1";

function pointHash(geometry) {
  const serialized = geometry.strokes
    .map((stroke) =>
      stroke.points
        .map((point) =>
          [point.x, point.y, point.weight]
            .map((value) => value.toFixed(6))
            .join(","),
        )
        .join(";"),
    )
    .join("|");

  let hash = 0x811c9dc5;
  for (let index = 0; index < serialized.length; index += 1) {
    hash ^= serialized.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function generateFixture(seed = FIXTURE_SEED, params = inkGrowthMeta.defaultParams) {
  return generate({
    rng: createRng(seed),
    params: { ...params },
    aspectRatio: ASPECT_RATIO,
  });
}

function assertInBounds(assert, geometry) {
  validateGeometry(geometry);

  for (const stroke of geometry.strokes) {
    for (const point of stroke.points) {
      assert.ok(Number.isFinite(point.x));
      assert.ok(Number.isFinite(point.y));
      assert.ok(Number.isFinite(point.weight));
      assert.ok(point.x >= 0 && point.x <= ASPECT_RATIO);
      assert.ok(point.y >= 0 && point.y <= 1);
    }
  }
}

function growthImbalance(geometry) {
  const midline = ASPECT_RATIO / 2;
  let left = 0;
  let right = 0;

  for (const stroke of geometry.strokes) {
    if (!stroke.tags.includes("growth")) {
      continue;
    }

    const averageX =
      stroke.points.reduce((sum, point) => sum + point.x, 0) /
      stroke.points.length;

    if (averageX < midline) {
      left += 1;
    } else {
      right += 1;
    }
  }

  return left - right;
}

function variance(values) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return (
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
  );
}

function extremeParamSets() {
  const schema = inkGrowthMeta.paramsSchema;
  const minParams = {};
  const maxParams = {};

  for (const [name, definition] of Object.entries(schema)) {
    minParams[name] = definition.min ?? definition.default;
    maxParams[name] = definition.max ?? definition.default;
  }

  return [
    { ...inkGrowthMeta.defaultParams },
    minParams,
    maxParams,
    {
      ...inkGrowthMeta.defaultParams,
      shootCount: schema.shootCount.max,
      maxDepth: schema.maxDepth.min,
      blotchChance: schema.blotchChance.max,
    },
    {
      ...inkGrowthMeta.defaultParams,
      shootCount: schema.shootCount.min,
      maxDepth: schema.maxDepth.max,
      branchChance: schema.branchChance.max,
      asymmetryBias: schema.asymmetryBias.max,
    },
  ];
}

export const tests = [
  {
    name: "ink-growth fixture has stable stroke count and point hash",
    fn(assert) {
      const geometry = generateFixture();
      assert.equal(geometry.strokes.length, 16);
      assert.equal(pointHash(geometry), "24cf16e2");
    },
  },
  {
    name: "ink-growth extremes produce finite in-bounds geometry",
    fn(assert) {
      const seeds = ["extreme-a", "extreme-b", "extreme-c"];

      for (const params of extremeParamSets()) {
        for (const seed of seeds) {
          assertInBounds(assert, generateFixture(seed, params));
        }
      }
    },
  },
  {
    name: "ink-growth defaults produce measurable left/right asymmetry",
    fn(assert) {
      const imbalances = [];

      for (let index = 0; index < 12; index += 1) {
        const geometry = generateFixture(`asymmetry-seed-${index}`);
        imbalances.push(growthImbalance(geometry));
      }

      const meanAbsolute =
        imbalances.reduce((sum, value) => sum + Math.abs(value), 0) /
        imbalances.length;

      assert.ok(
        variance(imbalances) > 0,
        "Expected non-zero variance in left/right branch imbalance across seeds",
      );
      assert.ok(
        meanAbsolute >= 1,
        `Expected mean absolute imbalance >= 1, got ${meanAbsolute}`,
      );
    },
  },
  {
    name: "ink-growth IR is renderable by both v1 styles",
    fn(assert) {
      const geometry = generateFixture();

      for (const stroke of geometry.strokes) {
        const supportedOpen = stroke.closed === false && stroke.fill === false;
        const supportedFilled = stroke.closed === true && stroke.fill === true;
        assert.ok(
          supportedOpen || supportedFilled,
          `Unsupported closed/fill combo: ${stroke.closed}/${stroke.fill}`,
        );
      }

      const inkCanvas = document.createElement("canvas");
      const inkCtx = inkCanvas.getContext("2d");
      const inkRendered = renderInkTonal({
        ctx: inkCtx,
        geometry,
        params: { ...inkTonalMeta.defaultParams },
        widthPx: 600,
        heightPx: 400,
      });
      assert.equal(inkRendered.width, 600);
      assert.equal(inkRendered.height, 400);

      const vectorCanvas = document.createElement("canvas");
      const vectorCtx = vectorCanvas.getContext("2d");
      const vectorRendered = renderCleanVector({
        ctx: vectorCtx,
        geometry,
        params: { ...cleanVectorMeta.defaultParams },
        widthPx: 600,
        heightPx: 400,
      });
      assert.equal(vectorRendered.width, 600);
      assert.equal(vectorRendered.height, 400);

      const svg = renderSVG({
        geometry,
        params: { ...cleanVectorMeta.defaultParams },
        widthPx: 600,
        heightPx: 400,
      });
      assert.ok(typeof svg === "string" && svg.includes("<svg"));
      const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
      assert.equal(parsed.querySelector("parsererror"), null);
      assert.ok(parsed.querySelector("path, polygon"));
    },
  },
];
