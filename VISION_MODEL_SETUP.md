# Local Vision Model Setup Guide

## 🚀 Quick Start (5 minutes)

### 1. Install Dependencies
```bash
npm install
pip install -r ml-pipeline/requirements.txt
```

### 2. Download Pre-trained Models
```bash
node ml-pipeline/scripts/download_models.js
```

This downloads:
- YOLO v8 Nano (~6MB)
- PaddleOCR (~10MB)
- LLaVA Quantized (~50MB)
- Total: ~70MB

### 3. Start Development Server
```bash
npm run dev
```

### 4. Start ML Pipeline Backend (Optional, for training)
```bash
python ml-pipeline/api/inference_server.py
```

---

## 📊 Architecture Overview

```
User Camera Frame
    ↓
├─→ [1] YOLO v8 Nano
│       Detects price tag regions
│       Output: Bounding boxes
    ↓
├─→ [2] PaddleOCR
│       Extracts text from detected regions
│       Output: Raw text
    ↓
├─→ [3] LLaVA (optional)
│       Understands context (total vs unit price)
│       Output: Structured JSON
    ↓
Price Detection Result
{
  "totalPrice": "8.79",
  "unitPrice": "9.16",
  "unitBasis": "oz",
  "confidence": 0.95,
  "inferenceMs": 150
}
```

---

## 📁 File Structure

```
openaisle/
├── lib/
│   ├── visionModel/
│   │   ├── localInference.ts          # Main inference engine
│   │   ├── modelLoader.ts             # Load models
│   │   ├── preprocessing.ts           # Image preprocessing
│   │   └── postprocessing.ts          # Extract structured data
│   └── scanner/
│       └── visionModelEngine.ts        # Scanner integration
│
├── ml-pipeline/
│   ├── api/
│   │   ├── inference_server.py        # FastAPI inference endpoint
│   │   └── routes/
│   │       ├── models.py              # Model management
│   │       └── scans.py               # Data collection
│   │
│   ├── data/
│   │   ├── collect.ts                 # Client-side collection
│   │   ├── schema.ts                  # DuckDB schema
│   │   └── pipeline.py                # Data processing
│   │
│   ├── train/
│   │   ├── finetune_yolo.py          # YOLO fine-tuning
│   │   ├── finetune_paddleocr.py     # PaddleOCR fine-tuning
│   │   └── finetune_llava.py         # LLaVA fine-tuning
│   │
│   ├── scripts/
│   │   ├── download_models.js         # Download pre-trained models
│   │   ├── setup.sh                   # One-time setup
│   │   └── export_models.py           # Export to ONNX/TFLite
│   │
│   ├── models/
│   │   ├── yolo-v8-nano.onnx          # ~6MB
│   │   ├── paddleocr-mobile.onnx      # ~10MB
│   │   ├── llava-quantized.onnx       # ~50MB
│   │   └── metadata.json
│   │
│   └── datasets/
│       ├── sroie/                      # SROIE training data
│       └── production.duckdb           # Your collected scans
│
└── app/
    └── api/
        └── ml/
            ├── models/route.ts         # GET /api/ml/models
            └── scans/route.ts          # POST /api/ml/scans
```

---

## 🔧 Configuration

### Environment Variables (.env.local)

```bash
# Vision Model Backend
NEXT_PUBLIC_VISION_MODE=local          # "local" or "api"
VISION_API_URL=http://localhost:8000   # If using API mode

# Data Collection
VISION_COLLECT_CORRECTIONS=true        # Save user corrections for training
VISION_MIN_CONFIDENCE=0.7              # Only save scans above this confidence

# Model Paths
VISION_MODEL_DIR=./ml-pipeline/models

# ML Pipeline
ML_PIPELINE_PORT=8000
ML_PIPELINE_DEBUG=false
```

---

## 🎯 Usage in Your App

### Option 1: Local Browser Inference (No Server)

```typescript
import { VisionModel } from '@/lib/visionModel/localInference';

const model = new VisionModel();
await model.loadModels();

const result = await model.scanPriceLabel(imageData);
console.log(result);
// {
//   totalPrice: "8.79",
//   unitPrice: "9.16", 
//   unitBasis: "oz",
//   confidence: 0.95,
//   inferenceMs: 150
// }
```

### Option 2: Server-based Inference (Recommended for Training/Updates)

```typescript
const response = await fetch('/api/ml/scans', {
  method: 'POST',
  body: formData, // Contains image
});

const result = await response.json();
```

### Option 3: Integration with Existing Scanner

The system automatically detects and uses the local vision model if available:

```typescript
// In your ScanTab component
const engine = createScannerEngine("vision-model");
await engine.start({
  videoElement,
  kind: "price",
  highPerformance: {
    targetScansPerSecond: 4,
    enableROITracking: true,
  }
});
```

---

## 📈 Training & Fine-Tuning

### Phase 1: Prepare Data (1-2 weeks)

Collect scans from your stores:
```bash
# Data automatically saved when users correct prices
# Location: ml-pipeline/datasets/production.duckdb
# Query: SELECT * FROM scans WHERE corrected_price IS NOT NULL;
```

### Phase 2: Fine-tune Models (2-4 hours)

```bash
# Fine-tune YOLO on your price tag images
python ml-pipeline/train/finetune_yolo.py --epochs 50 --data production.duckdb

# Fine-tune PaddleOCR
python ml-pipeline/train/finetune_paddleocr.py --epochs 100

# Fine-tune LLaVA for your store's context
python ml-pipeline/train/finetune_llava.py --lora-rank 8
```

### Phase 3: Export & Deploy

```bash
# Export fine-tuned models
python ml-pipeline/scripts/export_models.py --format onnx

# Copy to ml-pipeline/models/ directory
cp models/*.onnx ml-pipeline/models/
```

---

## 📊 Monitoring Performance

### Real-time Metrics

```typescript
import { getVisionMetrics } from '@/lib/visionModel/localInference';

const metrics = getVisionMetrics();
console.log({
  fps: metrics.fps,                      // Frames per second
  avgInferenceMs: metrics.avgLatencyMs,  // Average latency
  successRate: metrics.successRate,      // % of successful detections
  totalScans: metrics.totalScans,        // Total processed
});
```

### MLflow Dashboard (Training)

```bash
mlflow ui
# Open http://localhost:5000 in your browser
```

---

## 🚨 Troubleshooting

### Models not loading?
```bash
# Check if models exist
ls -la ml-pipeline/models/

# Re-download if missing
node ml-pipeline/scripts/download_models.js
```

### Inference slow?
- Reduce image size (ROI tracking helps)
- Use YOLO v8 Nano instead of larger variants
- Enable quantization

### Out of memory?
- Use TensorFlow Lite instead of ONNX Runtime
- Enable model quantization
- Reduce batch size

### Training not improving?
- Collect more data (>1000 images)
- Use SROIE dataset for pre-training
- Adjust learning rate
- Check MLflow dashboard for metrics

---

## 📚 Resources

### Models & Datasets
- **YOLO v8**: https://github.com/ultralytics/ultralytics
- **PaddleOCR**: https://github.com/PaddlePaddle/PaddleOCR
- **LLaVA**: https://github.com/haotian-liu/LLaVA
- **SROIE**: https://rrc.cvc.uab.es/?ch=13

### Tools
- **MLflow**: https://mlflow.org/docs/
- **ONNX Runtime**: https://onnxruntime.ai/docs/
- **DuckDB**: https://duckdb.org/docs/

### Infrastructure
- **Ollama** (local LLM): https://ollama.com/
- **LocalAI** (inference server): https://github.com/go-skynet/LocalAI

---

## 🎓 Next Steps

1. **Immediate (Today)**: Download models, test inference
2. **This Week**: Collect 50-100 price tag images from your stores
3. **Next Week**: Start fine-tuning on your data
4. **Month 1**: Have custom model running in production
5. **Month 2+**: Continuous improvement with more data

---

## 💡 Pro Tips

### Performance Optimization
- **ROI Tracking**: Once a price is found, focus next frames on that region
- **Confidence Threshold**: Only save/use high-confidence results
- **Batch Processing**: Process multiple frames together
- **Model Quantization**: Reduces size by 75% with ~5% accuracy drop

### Data Collection Best Practices
- Capture variety: different angles, lighting, stores, brands
- Diverse fonts: handwritten, stylized, standard price tags
- Edge cases: low light, reflections, partially obscured prices
- Ground truth: user corrections are your training labels

### Scaling
- **Phase 1**: Single model, browser inference
- **Phase 2**: Fine-tuned models for specific stores
- **Phase 3**: Store-specific models deployed server-side
- **Phase 4**: Ensemble of models for maximum accuracy

---

## 📞 Support

For issues or questions:
1. Check the troubleshooting section
2. Review model-specific documentation
3. Check MLflow experiments for training metrics
4. Monitor `/api/ml/models` endpoint for model status

Happy scanning! 🚀
