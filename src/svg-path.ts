/**
 * SVG Path to FCM Outline converter
 *
 * Converts SVG path `d` attribute strings into FCM Outline format.
 *
 * @example
 * ```ts
 * const parser = new SvgPathParser({ dpi: 96 });
 * const paths = parser.parse("M 0,0 L 100,0 L 100,100 Z");
 * ```
 */

import { Outline } from "./outline.js";
import { PathShape } from "./path-shape.js";
import { Point } from "./point.js";
import { SegmentBezier } from "./segment-bezier.js";
import { SegmentLine } from "./segment-line.js";

/** Configuration for SVG to FCM conversion */
export interface SvgConfig {
  /** DPI of the SVG (default 96 for web, 72 for Illustrator) */
  dpi: number;
  /** Scale factor (1.0 = no scaling) */
  scale: number;
  /** X offset in mm */
  offsetXMm: number;
  /** Y offset in mm */
  offsetYMm: number;
}

const defaultConfig: SvgConfig = {
  dpi: 96,
  scale: 1.0,
  offsetXMm: 0,
  offsetYMm: 0,
};

/** Represents a parsed SVG subpath */
export interface ParsedSubpath {
  start: Point;
  outline: Outline;
  closed: boolean;
}

/** Error from SVG parsing */
export class SvgParseError extends Error {
  constructor(
    message: string,
    public position: number
  ) {
    super(`SVG parse error at ${position}: ${message}`);
    this.name = "SvgParseError";
  }
}

/** SVG Path parser and converter */
export class SvgPathParser {
  private config: SvgConfig;

  constructor(config: Partial<SvgConfig> = {}) {
    this.config = { ...defaultConfig, ...config };
  }

  /** Convert SVG coordinate to FCM units (hundredths of mm) */
  toFcm(svgValue: number): number {
    const inches = svgValue / this.config.dpi;
    const mm = inches * 25.4 * this.config.scale;
    return Math.round(mm * 100);
  }

  /** Convert SVG point to FCM Point */
  pointToFcm(x: number, y: number): Point {
    return {
      x: this.toFcm(x) + Math.round(this.config.offsetXMm * 100),
      y: this.toFcm(y) + Math.round(this.config.offsetYMm * 100),
    };
  }

  /** Parse an SVG path `d` attribute into FCM PathShapes */
  parse(d: string): PathShape[] {
    const subpaths = this.parseToSubpaths(d);
    return subpaths.map((sp) => ({
      start: sp.start,
      outlines: [sp.outline],
    }));
  }

  /** Parse SVG path into subpaths (more detailed output) */
  parseToSubpaths(d: string): ParsedSubpath[] {
    const tokens = tokenize(d);
    return this.parseTokens(tokens);
  }

  private parseTokens(tokens: Token[]): ParsedSubpath[] {
    const subpaths: ParsedSubpath[] = [];
    let currentX = 0;
    let currentY = 0;
    let subpathStartX = 0;
    let subpathStartY = 0;
    let currentSegments: Segment[] = [];
    let hasStart = false;

    let lastControlX = 0;
    let lastControlY = 0;
    let lastCommand = " ";

    let i = 0;
    while (i < tokens.length) {
      const token = tokens[i];

      if (token.type === "command") {
        const cmdChar = token.value;
        const isRelative = cmdChar === cmdChar.toLowerCase();
        const cmdUpper = cmdChar.toUpperCase();

        i += 1;

        switch (cmdUpper) {
          case "M": {
            if (hasStart && currentSegments.length > 0) {
              subpaths.push(this.buildSubpath(subpathStartX, subpathStartY, currentSegments, false));
              currentSegments = [];
            }

            const [x, y, consumed] = this.readPoint(tokens, i, isRelative, currentX, currentY);
            i += consumed;

            subpathStartX = x;
            subpathStartY = y;
            currentX = x;
            currentY = y;
            hasStart = true;

            while (i < tokens.length && tokens[i].type === "number") {
              const [x, y, consumed] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed;
              currentSegments.push({ type: "line", x, y });
              currentX = x;
              currentY = y;
            }
            break;
          }

          case "L": {
            while (i < tokens.length && tokens[i].type === "number") {
              const [x, y, consumed] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed;
              currentSegments.push({ type: "line", x, y });
              currentX = x;
              currentY = y;
            }
            break;
          }

          case "H": {
            while (i < tokens.length && tokens[i].type === "number") {
              let x = this.readNumber(tokens[i]);
              i += 1;
              x = isRelative ? currentX + x : x;
              currentSegments.push({ type: "line", x, y: currentY });
              currentX = x;
            }
            break;
          }

          case "V": {
            while (i < tokens.length && tokens[i].type === "number") {
              let y = this.readNumber(tokens[i]);
              i += 1;
              y = isRelative ? currentY + y : y;
              currentSegments.push({ type: "line", x: currentX, y });
              currentY = y;
            }
            break;
          }

          case "C": {
            while (i < tokens.length && tokens[i].type === "number") {
              const [c1x, c1y, consumed1] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed1;
              const [c2x, c2y, consumed2] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed2;
              const [x, y, consumed3] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed3;

              currentSegments.push({ type: "cubic", c1x, c1y, c2x, c2y, x, y });
              lastControlX = c2x;
              lastControlY = c2y;
              currentX = x;
              currentY = y;
            }
            break;
          }

          case "S": {
            while (i < tokens.length && tokens[i].type === "number") {
              const c1x = lastCommand === "C" || lastCommand === "S" ? 2 * currentX - lastControlX : currentX;
              const c1y = lastCommand === "C" || lastCommand === "S" ? 2 * currentY - lastControlY : currentY;

              const [c2x, c2y, consumed1] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed1;
              const [x, y, consumed2] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed2;

              currentSegments.push({ type: "cubic", c1x, c1y, c2x, c2y, x, y });
              lastControlX = c2x;
              lastControlY = c2y;
              currentX = x;
              currentY = y;
            }
            break;
          }

          case "Q": {
            while (i < tokens.length && tokens[i].type === "number") {
              const [qx, qy, consumed1] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed1;
              const [x, y, consumed2] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed2;

              // Convert quadratic to cubic
              const c1x = currentX + (2 / 3) * (qx - currentX);
              const c1y = currentY + (2 / 3) * (qy - currentY);
              const c2x = x + (2 / 3) * (qx - x);
              const c2y = y + (2 / 3) * (qy - y);

              currentSegments.push({ type: "cubic", c1x, c1y, c2x, c2y, x, y });
              lastControlX = qx;
              lastControlY = qy;
              currentX = x;
              currentY = y;
            }
            break;
          }

          case "T": {
            while (i < tokens.length && tokens[i].type === "number") {
              const qx = lastCommand === "Q" || lastCommand === "T" ? 2 * currentX - lastControlX : currentX;
              const qy = lastCommand === "Q" || lastCommand === "T" ? 2 * currentY - lastControlY : currentY;

              const [x, y, consumed] = this.readPoint(tokens, i, isRelative, currentX, currentY);
              i += consumed;

              const c1x = currentX + (2 / 3) * (qx - currentX);
              const c1y = currentY + (2 / 3) * (qy - currentY);
              const c2x = x + (2 / 3) * (qx - x);
              const c2y = y + (2 / 3) * (qy - y);

              currentSegments.push({ type: "cubic", c1x, c1y, c2x, c2y, x, y });
              lastControlX = qx;
              lastControlY = qy;
              currentX = x;
              currentY = y;
            }
            break;
          }

          case "A": {
            while (i < tokens.length && tokens[i].type === "number") {
              const rx = this.readNumber(tokens[i]);
              const ry = this.readNumber(tokens[i + 1]);
              const xRotation = this.readNumber(tokens[i + 2]);
              const largeArc = this.readNumber(tokens[i + 3]) !== 0;
              const sweep = this.readNumber(tokens[i + 4]) !== 0;
              const [x, y] = this.readPoint(tokens, i + 5, isRelative, currentX, currentY);
              i += 7;

              const arcSegments = arcToBeziers(currentX, currentY, rx, ry, xRotation, largeArc, sweep, x, y);
              currentSegments.push(...arcSegments);
              currentX = x;
              currentY = y;
            }
            break;
          }

          case "Z": {
            if (hasStart && currentSegments.length > 0) {
              if (Math.abs(currentX - subpathStartX) > 0.001 || Math.abs(currentY - subpathStartY) > 0.001) {
                currentSegments.push({ type: "line", x: subpathStartX, y: subpathStartY });
              }

              subpaths.push(this.buildSubpath(subpathStartX, subpathStartY, currentSegments, true));
              currentSegments = [];
            }

            currentX = subpathStartX;
            currentY = subpathStartY;
            hasStart = false;
            break;
          }

          default:
            throw new SvgParseError(`Unknown command: ${cmdChar}`, i);
        }

        lastCommand = cmdUpper;
      } else {
        throw new SvgParseError("Unexpected number without command", i);
      }
    }

    if (hasStart && currentSegments.length > 0) {
      subpaths.push(this.buildSubpath(subpathStartX, subpathStartY, currentSegments, false));
    }

    return subpaths;
  }

  private readNumber(token: Token): number {
    if (token.type !== "number") {
      throw new SvgParseError(`Expected number, got command '${token.value}'`, 0);
    }
    return token.numValue!;
  }

  private readPoint(
    tokens: Token[],
    index: number,
    isRelative: boolean,
    currentX: number,
    currentY: number
  ): [number, number, number] {
    if (index + 1 >= tokens.length) {
      throw new SvgParseError("Not enough values for point", index);
    }

    let x = this.readNumber(tokens[index]);
    let y = this.readNumber(tokens[index + 1]);

    if (isRelative) {
      x = currentX + x;
      y = currentY + y;
    }

    return [x, y, 2];
  }

  private buildSubpath(startX: number, startY: number, segments: Segment[], closed: boolean): ParsedSubpath {
    const start = this.pointToFcm(startX, startY);
    const hasBeziers = segments.some((s) => s.type === "cubic");

    let outline: Outline;

    if (hasBeziers) {
      const bezierSegments: SegmentBezier[] = segments.map((seg) => {
        if (seg.type === "line") {
          const end = this.pointToFcm(seg.x, seg.y);
          return { control1: end, control2: end, end };
        } else {
          return {
            control1: this.pointToFcm(seg.c1x, seg.c1y),
            control2: this.pointToFcm(seg.c2x, seg.c2y),
            end: this.pointToFcm(seg.x, seg.y),
          };
        }
      });
      outline = { type: "Bezier", segments: bezierSegments };
    } else {
      const lineSegments: SegmentLine[] = segments.map((seg) => {
        if (seg.type !== "line") throw new Error("Unexpected segment type");
        return { end: this.pointToFcm(seg.x, seg.y) };
      });
      outline = { type: "Line", segments: lineSegments };
    }

    return { start, outline, closed };
  }
}

type Segment = { type: "line"; x: number; y: number } | { type: "cubic"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number };

type Token = { type: "command"; value: string } | { type: "number"; value: string; numValue: number };

function tokenize(d: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < d.length) {
    const c = d[i];

    if (" \t\n\r,".includes(c)) {
      i++;
      continue;
    }

    if ("MmLlHhVvCcSsQqTtAaZz".includes(c)) {
      tokens.push({ type: "command", value: c });
      i++;
      continue;
    }

    if ("-+.0123456789".includes(c)) {
      let numStr = "";

      if (c === "-" || c === "+") {
        numStr += c;
        i++;
      }

      while (i < d.length && d[i] >= "0" && d[i] <= "9") {
        numStr += d[i];
        i++;
      }

      if (i < d.length && d[i] === ".") {
        numStr += ".";
        i++;
        while (i < d.length && d[i] >= "0" && d[i] <= "9") {
          numStr += d[i];
          i++;
        }
      }

      if (i < d.length && (d[i] === "e" || d[i] === "E")) {
        numStr += d[i];
        i++;
        if (i < d.length && (d[i] === "-" || d[i] === "+")) {
          numStr += d[i];
          i++;
        }
        while (i < d.length && d[i] >= "0" && d[i] <= "9") {
          numStr += d[i];
          i++;
        }
      }

      const numValue = parseFloat(numStr);
      if (isNaN(numValue)) {
        throw new SvgParseError(`Invalid number: ${numStr}`, i);
      }
      tokens.push({ type: "number", value: numStr, numValue });
      continue;
    }

    throw new SvgParseError(`Unexpected character: '${c}'`, i);
  }

  return tokens;
}

function arcToBeziers(
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  xRotation: number,
  largeArc: boolean,
  sweep: boolean,
  x2: number,
  y2: number
): Segment[] {
  if (Math.abs(x1 - x2) < 1e-10 && Math.abs(y1 - y2) < 1e-10) {
    return [];
  }

  if (Math.abs(rx) < 1e-10 || Math.abs(ry) < 1e-10) {
    return [{ type: "line", x: x2, y: y2 }];
  }

  rx = Math.abs(rx);
  ry = Math.abs(ry);

  const phi = (xRotation * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;

  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const sqrtLambda = Math.sqrt(lambda);
    rx *= sqrtLambda;
    ry *= sqrtLambda;
  }

  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const x1p2 = x1p * x1p;
  const y1p2 = y1p * y1p;

  let sq = Math.max(0, (rx2 * ry2 - rx2 * y1p2 - ry2 * x1p2) / (rx2 * y1p2 + ry2 * x1p2));
  sq = Math.sqrt(sq);

  if (largeArc === sweep) {
    sq = -sq;
  }

  const cxp = (sq * rx * y1p) / ry;
  const cyp = (-sq * ry * x1p) / rx;

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  const theta1 = angle(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dtheta = angle((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);

  if (!sweep && dtheta > 0) {
    dtheta -= 2 * Math.PI;
  } else if (sweep && dtheta < 0) {
    dtheta += 2 * Math.PI;
  }

  const nCurves = Math.ceil(Math.abs(dtheta) / (Math.PI / 2));
  const dthetaPerCurve = dtheta / nCurves;

  const segments: Segment[] = [];
  let currentTheta = theta1;

  for (let j = 0; j < nCurves; j++) {
    const thetaEnd = currentTheta + dthetaPerCurve;

    const t = Math.tan(dthetaPerCurve / 4);
    const alpha = (Math.sin(dthetaPerCurve) * (Math.sqrt(4 + 3 * t * t) - 1)) / 3;

    const cosT1 = Math.cos(currentTheta);
    const sinT1 = Math.sin(currentTheta);
    const cosT2 = Math.cos(thetaEnd);
    const sinT2 = Math.sin(thetaEnd);

    const p1x = cx + rx * cosPhi * cosT1 - ry * sinPhi * sinT1;
    const p1y = cy + rx * sinPhi * cosT1 + ry * cosPhi * sinT1;

    const p2x = cx + rx * cosPhi * cosT2 - ry * sinPhi * sinT2;
    const p2y = cy + rx * sinPhi * cosT2 + ry * cosPhi * sinT2;

    const dx1 = -rx * cosPhi * sinT1 - ry * sinPhi * cosT1;
    const dy1 = -rx * sinPhi * sinT1 + ry * cosPhi * cosT1;

    const dx2 = -rx * cosPhi * sinT2 - ry * sinPhi * cosT2;
    const dy2 = -rx * sinPhi * sinT2 + ry * cosPhi * cosT2;

    segments.push({
      type: "cubic",
      c1x: p1x + alpha * dx1,
      c1y: p1y + alpha * dy1,
      c2x: p2x - alpha * dx2,
      c2y: p2y - alpha * dy2,
      x: p2x,
      y: p2y,
    });

    currentTheta = thetaEnd;
  }

  return segments;
}

function angle(ux: number, uy: number, vx: number, vy: number): number {
  const dot = ux * vx + uy * vy;
  const len = Math.sqrt(ux * ux + uy * uy) * Math.sqrt(vx * vx + vy * vy);
  let a = Math.acos(Math.max(-1, Math.min(1, dot / len)));

  if (ux * vy - uy * vx < 0) {
    a = -a;
  }

  return a;
}
