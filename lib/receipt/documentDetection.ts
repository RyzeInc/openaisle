/**
 * Document Detection for Receipt Scanner
 * 
 * Uses edge detection to identify document boundaries and auto-capture
 * when stable bounds are detected (similar to Apple's document scanner).
 * 
 * Algorithm:
 * 1. Convert frame to grayscale
 * 2. Apply Gaussian blur to reduce noise
 * 3. Use Canny edge detection
 * 4. Find contours and identify the largest quadrilateral
 * 5. Track stability over multiple frames
 * 6. Auto-capture when bounds are stable for N frames
 */

export interface Point {
  x: number;
  y: number;
}

export interface DocumentBounds {
  topLeft: Point;
  topRight: Point;
  bottomRight: Point;
  bottomLeft: Point;
}

export interface DetectionResult {
  detected: boolean;
  bounds: DocumentBounds | null;
  confidence: number; // 0-1
  isStable: boolean;
  stabilityFrames: number;
}

// Constants for detection tuning
const STABILITY_THRESHOLD = 15; // Frames before auto-capture
const MOVEMENT_THRESHOLD = 20; // Pixels - max movement to be considered stable
const MIN_AREA_RATIO = 0.1; // Document must be at least 10% of frame
const MAX_AREA_RATIO = 0.95; // Document can't be more than 95% of frame
const MIN_CONFIDENCE = 0.6; // Minimum confidence to show bounds

/**
 * Document detector class that tracks detection state across frames
 */
export class DocumentDetector {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lastBounds: DocumentBounds | null = null;
  private stabilityCount = 0;
  private frameBuffer: ImageData | null = null;
  
  constructor() {
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true })!;
  }
  
  /**
   * Process a video frame and detect document bounds
   */
  detectDocument(video: HTMLVideoElement): DetectionResult {
    const { videoWidth: width, videoHeight: height } = video;
    
    if (width === 0 || height === 0) {
      return { detected: false, bounds: null, confidence: 0, isStable: false, stabilityFrames: 0 };
    }
    
    // Set canvas size (use smaller size for performance)
    const scale = Math.min(1, 640 / Math.max(width, height));
    const scaledWidth = Math.floor(width * scale);
    const scaledHeight = Math.floor(height * scale);
    
    this.canvas.width = scaledWidth;
    this.canvas.height = scaledHeight;
    
    // Draw video frame
    this.ctx.drawImage(video, 0, 0, scaledWidth, scaledHeight);
    
    // Get image data
    const imageData = this.ctx.getImageData(0, 0, scaledWidth, scaledHeight);
    
    // Convert to grayscale
    const grayscale = this.toGrayscale(imageData);
    
    // Apply Gaussian blur
    const blurred = this.gaussianBlur(grayscale, scaledWidth, scaledHeight);
    
    // Edge detection (Sobel operator)
    const edges = this.sobelEdgeDetection(blurred, scaledWidth, scaledHeight);
    
    // Find document contour
    const bounds = this.findDocumentContour(edges, scaledWidth, scaledHeight, scale);
    
    if (!bounds) {
      this.stabilityCount = 0;
      this.lastBounds = null;
      return { detected: false, bounds: null, confidence: 0, isStable: false, stabilityFrames: 0 };
    }
    
    // Calculate confidence based on contour quality
    const confidence = this.calculateConfidence(bounds, width, height);
    
    if (confidence < MIN_CONFIDENCE) {
      this.stabilityCount = 0;
      return { detected: false, bounds: null, confidence, isStable: false, stabilityFrames: 0 };
    }
    
    // Check stability
    const isStable = this.checkStability(bounds);
    
    if (isStable) {
      this.stabilityCount++;
    } else {
      this.stabilityCount = Math.max(0, this.stabilityCount - 2);
    }
    
    this.lastBounds = bounds;
    
    return {
      detected: true,
      bounds,
      confidence,
      isStable: this.stabilityCount >= STABILITY_THRESHOLD,
      stabilityFrames: this.stabilityCount,
    };
  }
  
  /**
   * Convert image to grayscale
   */
  private toGrayscale(imageData: ImageData): Uint8Array {
    const { data, width, height } = imageData;
    const gray = new Uint8Array(width * height);
    
    for (let i = 0; i < data.length; i += 4) {
      // Luminance formula
      gray[i / 4] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    }
    
    return gray;
  }
  
  /**
   * Apply 3x3 Gaussian blur
   */
  private gaussianBlur(gray: Uint8Array, width: number, height: number): Uint8Array {
    const kernel = [1, 2, 1, 2, 4, 2, 1, 2, 1];
    const kernelSum = 16;
    const blurred = new Uint8Array(width * height);
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let sum = 0;
        let ki = 0;
        
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            sum += gray[(y + ky) * width + (x + kx)] * kernel[ki++];
          }
        }
        
        blurred[y * width + x] = Math.round(sum / kernelSum);
      }
    }
    
    return blurred;
  }
  
  /**
   * Sobel edge detection
   */
  private sobelEdgeDetection(gray: Uint8Array, width: number, height: number): Uint8Array {
    const edges = new Uint8Array(width * height);
    
    // Sobel kernels
    const sobelX = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
    const sobelY = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let gx = 0, gy = 0;
        let ki = 0;
        
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            const pixel = gray[(y + ky) * width + (x + kx)];
            gx += pixel * sobelX[ki];
            gy += pixel * sobelY[ki];
            ki++;
          }
        }
        
        // Gradient magnitude
        const magnitude = Math.min(255, Math.sqrt(gx * gx + gy * gy));
        edges[y * width + x] = magnitude > 50 ? 255 : 0; // Threshold
      }
    }
    
    return edges;
  }
  
  /**
   * Find the largest quadrilateral contour (document)
   */
  private findDocumentContour(
    edges: Uint8Array, 
    width: number, 
    height: number,
    scale: number
  ): DocumentBounds | null {
    // Use Hough line detection approach - find strong lines
    const lines = this.detectLines(edges, width, height);
    
    if (lines.length < 4) {
      // Fallback: use simple corner detection
      return this.fallbackCornerDetection(edges, width, height, scale);
    }
    
    // Find intersections that form a quadrilateral
    const corners = this.findQuadrilateralFromLines(lines, width, height);
    
    if (!corners) {
      return this.fallbackCornerDetection(edges, width, height, scale);
    }
    
    // Scale corners back to original video size
    return {
      topLeft: { x: corners.topLeft.x / scale, y: corners.topLeft.y / scale },
      topRight: { x: corners.topRight.x / scale, y: corners.topRight.y / scale },
      bottomRight: { x: corners.bottomRight.x / scale, y: corners.bottomRight.y / scale },
      bottomLeft: { x: corners.bottomLeft.x / scale, y: corners.bottomLeft.y / scale },
    };
  }
  
  /**
   * Simple line detection using accumulator
   */
  private detectLines(edges: Uint8Array, width: number, height: number): Array<{ rho: number; theta: number }> {
    const lines: Array<{ rho: number; theta: number; votes: number }> = [];
    const thetaSteps = 180;
    const rhoMax = Math.sqrt(width * width + height * height);
    const accumulator = new Map<string, number>();
    
    // Accumulate votes
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (edges[y * width + x] === 0) continue;
        
        for (let t = 0; t < thetaSteps; t++) {
          const theta = (t * Math.PI) / thetaSteps;
          const rho = Math.round(x * Math.cos(theta) + y * Math.sin(theta));
          const key = `${rho},${t}`;
          accumulator.set(key, (accumulator.get(key) || 0) + 1);
        }
      }
    }
    
    // Find peaks
    const threshold = Math.min(width, height) * 0.3;
    for (const [key, votes] of accumulator) {
      if (votes > threshold) {
        const [rhoStr, tStr] = key.split(",");
        lines.push({
          rho: parseInt(rhoStr),
          theta: (parseInt(tStr) * Math.PI) / thetaSteps,
          votes,
        });
      }
    }
    
    // Sort by votes and take top lines
    lines.sort((a, b) => b.votes - a.votes);
    return lines.slice(0, 20);
  }
  
  /**
   * Find quadrilateral corners from detected lines
   */
  private findQuadrilateralFromLines(
    lines: Array<{ rho: number; theta: number }>,
    width: number,
    height: number
  ): DocumentBounds | null {
    // Group lines into roughly horizontal and vertical
    const horizontal: typeof lines = [];
    const vertical: typeof lines = [];
    
    for (const line of lines) {
      const angle = (line.theta * 180) / Math.PI;
      if (angle < 30 || angle > 150) {
        vertical.push(line);
      } else if (angle > 60 && angle < 120) {
        horizontal.push(line);
      }
    }
    
    if (horizontal.length < 2 || vertical.length < 2) {
      return null;
    }
    
    // Find intersections
    const intersections: Point[] = [];
    
    for (const h of horizontal.slice(0, 4)) {
      for (const v of vertical.slice(0, 4)) {
        const point = this.lineIntersection(h, v);
        if (point && point.x >= 0 && point.x <= width && point.y >= 0 && point.y <= height) {
          intersections.push(point);
        }
      }
    }
    
    if (intersections.length < 4) {
      return null;
    }
    
    // Sort points to form a quadrilateral (clockwise from top-left)
    return this.sortCorners(intersections, width, height);
  }
  
  /**
   * Calculate intersection of two lines in Hesse normal form
   */
  private lineIntersection(
    line1: { rho: number; theta: number },
    line2: { rho: number; theta: number }
  ): Point | null {
    const { rho: r1, theta: t1 } = line1;
    const { rho: r2, theta: t2 } = line2;
    
    const denom = Math.cos(t1) * Math.sin(t2) - Math.sin(t1) * Math.cos(t2);
    if (Math.abs(denom) < 0.001) return null; // Parallel lines
    
    const x = (r1 * Math.sin(t2) - r2 * Math.sin(t1)) / denom;
    const y = (r2 * Math.cos(t1) - r1 * Math.cos(t2)) / denom;
    
    return { x, y };
  }
  
  /**
   * Fallback: simple corner detection using edge density
   */
  private fallbackCornerDetection(
    edges: Uint8Array,
    width: number,
    height: number,
    scale: number
  ): DocumentBounds | null {
    // Find bounding box of edges
    let minX = width, maxX = 0, minY = height, maxY = 0;
    let edgeCount = 0;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (edges[y * width + x] > 0) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          edgeCount++;
        }
      }
    }
    
    // Check if we have enough edges
    const area = (maxX - minX) * (maxY - minY);
    const frameArea = width * height;
    
    if (area < frameArea * MIN_AREA_RATIO || area > frameArea * MAX_AREA_RATIO) {
      return null;
    }
    
    if (edgeCount < 100) {
      return null;
    }
    
    // Add some padding
    const padX = (maxX - minX) * 0.02;
    const padY = (maxY - minY) * 0.02;
    
    return {
      topLeft: { x: (minX - padX) / scale, y: (minY - padY) / scale },
      topRight: { x: (maxX + padX) / scale, y: (minY - padY) / scale },
      bottomRight: { x: (maxX + padX) / scale, y: (maxY + padY) / scale },
      bottomLeft: { x: (minX - padX) / scale, y: (maxY + padY) / scale },
    };
  }
  
  /**
   * Sort corner points to form clockwise quadrilateral
   */
  private sortCorners(points: Point[], width: number, height: number): DocumentBounds | null {
    if (points.length < 4) return null;
    
    // Find center
    const center = points.reduce(
      (acc, p) => ({ x: acc.x + p.x / points.length, y: acc.y + p.y / points.length }),
      { x: 0, y: 0 }
    );
    
    // Sort by angle from center
    const sorted = [...points].sort((a, b) => {
      const angleA = Math.atan2(a.y - center.y, a.x - center.x);
      const angleB = Math.atan2(b.y - center.y, b.x - center.x);
      return angleA - angleB;
    });
    
    // Take first 4 points and assign to corners
    // Start from top-left (smallest x+y sum)
    let startIdx = 0;
    let minSum = Infinity;
    for (let i = 0; i < 4; i++) {
      const sum = sorted[i].x + sorted[i].y;
      if (sum < minSum) {
        minSum = sum;
        startIdx = i;
      }
    }
    
    // Reorder starting from top-left, going clockwise
    const reordered = [
      sorted[startIdx],
      sorted[(startIdx + 1) % 4],
      sorted[(startIdx + 2) % 4],
      sorted[(startIdx + 3) % 4],
    ];
    
    return {
      topLeft: reordered[0],
      topRight: reordered[1],
      bottomRight: reordered[2],
      bottomLeft: reordered[3],
    };
  }
  
  /**
   * Calculate confidence based on shape quality
   */
  private calculateConfidence(bounds: DocumentBounds, frameWidth: number, frameHeight: number): number {
    // Check area ratio
    const area = this.quadrilateralArea(bounds);
    const frameArea = frameWidth * frameHeight;
    const areaRatio = area / frameArea;
    
    if (areaRatio < MIN_AREA_RATIO || areaRatio > MAX_AREA_RATIO) {
      return 0;
    }
    
    // Check aspect ratio (receipts are typically tall)
    const width = Math.max(
      this.distance(bounds.topLeft, bounds.topRight),
      this.distance(bounds.bottomLeft, bounds.bottomRight)
    );
    const height = Math.max(
      this.distance(bounds.topLeft, bounds.bottomLeft),
      this.distance(bounds.topRight, bounds.bottomRight)
    );
    
    const aspectRatio = height / width;
    // Receipts typically have aspect ratio between 1.5 and 4
    const aspectScore = aspectRatio >= 1.2 && aspectRatio <= 5 ? 1 : 0.5;
    
    // Check if roughly rectangular (angles close to 90°)
    const angleScore = this.rectangularityScore(bounds);
    
    return Math.min(1, (areaRatio * 2 + aspectScore + angleScore) / 3);
  }
  
  /**
   * Calculate area of quadrilateral using Shoelace formula
   */
  private quadrilateralArea(bounds: DocumentBounds): number {
    const { topLeft, topRight, bottomRight, bottomLeft } = bounds;
    return Math.abs(
      (topLeft.x * topRight.y - topRight.x * topLeft.y) +
      (topRight.x * bottomRight.y - bottomRight.x * topRight.y) +
      (bottomRight.x * bottomLeft.y - bottomLeft.x * bottomRight.y) +
      (bottomLeft.x * topLeft.y - topLeft.x * bottomLeft.y)
    ) / 2;
  }
  
  /**
   * Calculate distance between two points
   */
  private distance(p1: Point, p2: Point): number {
    return Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);
  }
  
  /**
   * Score how rectangular the quadrilateral is
   */
  private rectangularityScore(bounds: DocumentBounds): number {
    const { topLeft, topRight, bottomRight, bottomLeft } = bounds;
    
    // Calculate angles at each corner
    const angles = [
      this.angleBetweenPoints(bottomLeft, topLeft, topRight),
      this.angleBetweenPoints(topLeft, topRight, bottomRight),
      this.angleBetweenPoints(topRight, bottomRight, bottomLeft),
      this.angleBetweenPoints(bottomRight, bottomLeft, topLeft),
    ];
    
    // Score based on how close to 90° each angle is
    const idealAngle = 90;
    const maxDeviation = 30; // Allow up to 30° deviation
    
    let score = 0;
    for (const angle of angles) {
      const deviation = Math.abs(angle - idealAngle);
      if (deviation <= maxDeviation) {
        score += 1 - deviation / maxDeviation;
      }
    }
    
    return score / 4;
  }
  
  /**
   * Calculate angle at point B formed by points A-B-C
   */
  private angleBetweenPoints(a: Point, b: Point, c: Point): number {
    const ba = { x: a.x - b.x, y: a.y - b.y };
    const bc = { x: c.x - b.x, y: c.y - b.y };
    
    const dot = ba.x * bc.x + ba.y * bc.y;
    const magBA = Math.sqrt(ba.x ** 2 + ba.y ** 2);
    const magBC = Math.sqrt(bc.x ** 2 + bc.y ** 2);
    
    const cosAngle = dot / (magBA * magBC);
    return Math.acos(Math.max(-1, Math.min(1, cosAngle))) * (180 / Math.PI);
  }
  
  /**
   * Check if current bounds are stable compared to last frame
   */
  private checkStability(bounds: DocumentBounds): boolean {
    if (!this.lastBounds) return false;
    
    const corners = ["topLeft", "topRight", "bottomRight", "bottomLeft"] as const;
    
    for (const corner of corners) {
      const current = bounds[corner];
      const last = this.lastBounds[corner];
      const dist = this.distance(current, last);
      
      if (dist > MOVEMENT_THRESHOLD) {
        return false;
      }
    }
    
    return true;
  }
  
  /**
   * Reset detection state
   */
  reset(): void {
    this.lastBounds = null;
    this.stabilityCount = 0;
  }
  
  /**
   * Get stability progress (0-1)
   */
  getStabilityProgress(): number {
    return Math.min(1, this.stabilityCount / STABILITY_THRESHOLD);
  }
}

/**
 * Perspective correction - warp detected quadrilateral to rectangle
 */
export function perspectiveCorrect(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  sourceImage: HTMLVideoElement | HTMLImageElement,
  bounds: DocumentBounds
): string {
  const { topLeft, topRight, bottomRight, bottomLeft } = bounds;
  
  // Calculate output dimensions (use largest edge lengths)
  const outputWidth = Math.max(
    Math.sqrt((topRight.x - topLeft.x) ** 2 + (topRight.y - topLeft.y) ** 2),
    Math.sqrt((bottomRight.x - bottomLeft.x) ** 2 + (bottomRight.y - bottomLeft.y) ** 2)
  );
  const outputHeight = Math.max(
    Math.sqrt((bottomLeft.x - topLeft.x) ** 2 + (bottomLeft.y - topLeft.y) ** 2),
    Math.sqrt((bottomRight.x - topRight.x) ** 2 + (bottomRight.y - topRight.y) ** 2)
  );
  
  canvas.width = Math.round(outputWidth);
  canvas.height = Math.round(outputHeight);
  
  // For simplicity, use canvas transform (not true perspective, but good approximation)
  // A true perspective transform would require matrix math
  ctx.drawImage(
    sourceImage,
    topLeft.x,
    topLeft.y,
    topRight.x - topLeft.x,
    bottomLeft.y - topLeft.y,
    0,
    0,
    outputWidth,
    outputHeight
  );
  
  return canvas.toDataURL("image/jpeg", 0.92);
}
