# Comprehensive Guide: Publicly Available Datasets & Pre-Trained Models for Price Tag/Shelf Price Extraction

## Executive Summary
This document provides a comprehensive inventory of publicly available datasets and pre-trained models that can be leveraged for price tag and shelf price extraction systems. The resources are organized by category and include licensing information, dataset sizes, and practical notes for bootstrapping a solution.

---

## 1. OCR & TEXT DETECTION DATASETS

### 1.1 General OCR/Text Detection Datasets

#### **SynthText Dataset** ⭐ HIGHLY RELEVANT FOR PRICE TAGS
- **Source**: https://github.com/ankush-me/SynthText
- **Type**: Synthetic text generation framework
- **Size**: ~800,000 synthetic scene-text images available pre-generated
- **What it contains**: Synthetic images of text on natural backgrounds using composition techniques
- **License**: Apache-2.0
- **Key Features**:
  - Generates random scene-text images programmatically
  - Customizable text rendering with various fonts
  - Depth and segmentation information available
  - Supports non-Latin scripts (Chinese, Arabic, Japanese, Korean, etc.)
  - Pre-processed background images included (8,000 images with depth/segmentation)
- **Transfer Relevance**: Excellent for pre-training text detection models before fine-tuning on price tag data
- **Citation**: Gupta et al., CVPR 2016

#### **SVHN (Street View House Numbers)** ⭐ USEFUL FOR PRICE RECOGNITION
- **Source**: http://ufldl.stanford.edu/housenumbers
- **Type**: Real-world digit/number recognition
- **Size**: ~630,000 digit images total
  - Training: 73,257 digits
  - Test: 26,032 digits  
  - Extra: 531,131 additional samples
- **What it contains**: House numbers from Google Street View with character-level bounding boxes
- **Format**: Two versions available:
  1. Original variable-resolution images with bounding boxes
  2. MNIST-like 32×32 cropped digits
- **License**: Non-commercial use only
- **Key Features**:
  - Real-world, unconstrained digit recognition
  - 10 classes (digits 0-9)
  - Character-level annotations
  - Multiple digits per image
- **Transfer Relevance**: Strong for price number recognition (prices are primarily digits + punctuation)
- **Citation**: Netzer et al., NIPS 2011 Workshop

#### **Total-Text Dataset** ⭐ EXCELLENT FOR CURVED TEXT
- **Source**: https://github.com/cs-chan/Total-Text-Dataset
- **Type**: Arbitrary-shaped text detection and recognition
- **Size**: 1,555 images
- **What it contains**: Scene text with three orientations: horizontal, multi-oriented, and curved
- **Annotations**: 
  - Quadrilateral and polygon bounding boxes
  - Text transcriptions
  - Word-level and character-level annotations
- **License**: BSD-3-Clause (contact for commercial use)
- **Key Features**:
  - Diverse text orientations and shapes
  - Includes "do not care" region filtering
  - Pixel-level ground truth available
  - Comprehensive evaluation protocols
- **Transfer Relevance**: Very useful for price tags on curved surfaces (bottles, cylindrical products)
- **Citation**: Ch'ng et al., IJDAR 2020

#### **ArT Dataset (Arbitrary-Shaped Text)** ⭐ COMPREHENSIVE & DIVERSE
- **Source**: https://rrc.cvc.uab.es/?ch=14 (ICDAR 2019 Challenge)
- **Type**: Combined arbitrary-shaped text dataset
- **Size**: 10,166 total images
  - Training: 5,603 images
  - Test: 4,563 images
- **Composition**: Merger of Total-Text + SCUT-CTW1500 + Baidu Curved Scene Text
- **What it contains**: Diverse text shapes (horizontal, multi-oriented, curved)
- **Annotations**: 
  - Quadrilateral and polygon bounding boxes (8, 10, 12 vertices)
  - Text transcriptions
  - Detection, recognition, and spotting task annotations
- **License**: Check challenge page for details
- **Key Features**:
  - ~25% of dataset contains arbitrary-shaped text
  - Large scale for benchmarking
  - Multiple annotation formats
  - Public evaluation platform
- **Transfer Relevance**: State-of-the-art benchmark for diverse text shapes

#### **ICDAR 2019 SROIE (Scanned Receipts OCR)** ⭐⭐ MOST RELEVANT TO PRICE EXTRACTION
- **Source**: https://rrc.cvc.uab.es/?ch=13
- **Type**: Receipt OCR and key information extraction
- **Size**: Large-scale annotated receipt dataset
- **What it contains**: 
  - Scanned receipts and invoices
  - Structured and semi-structured documents
  - Key information annotations (merchant, date, items, prices, totals)
- **Annotations**:
  - Text detection bounding boxes
  - Word-level OCR transcriptions
  - Key-value pair extraction (for structured parsing)
- **License**: Competition dataset (check availability)
- **Key Features**:
  - Real-world receipt challenges: poor quality, folding, interference
  - Low resolution and scanning distortion
  - Privacy-sensitive fields blurred
  - Two main tasks: OCR + key information extraction
  - Includes challenging scenarios (complex layouts, small fonts, multiple languages)
- **Transfer Relevance**: HIGHLY RELEVANT - Directly applicable to price extraction tasks
- **Note**: Privacy-aware dataset design with blurred sensitive fields
- **Citation**: Huang et al., ICDAR 2019

#### **CTW1500 (Curved Text Dataset)**
- **Type**: Curved text detection
- **Contains**: 1,500 images of curved text
- **License**: Public
- **Transfer Relevance**: For curved price tags on products

---

## 2. RECEIPT & DOCUMENT OCR DATASETS

#### **ICDAR Document Analysis Datasets**
- **RRC Portal**: https://rrc.cvc.uab.es (Robust Reading Competition)
- **Available Challenges with Data**:
  1. **SROIE 2019**: Receipt OCR (detailed above)
  2. **DocVQA**: Document Visual Question Answering
  3. **ReST 2023**: Responsive Screen Text
  4. **DUDE 2023**: Document Understanding and Digitization
  5. **HierText 2022**: Hierarchical text detection
  6. **LSVT 2019**: Large-scale Street View Text (~1M images)
  7. **ArT 2019**: Arbitrary-shaped text (detailed above)

- **Historical ICDAR Datasets**:
  - IC13, IC15, IC17: Scene text detection/recognition benchmarks
  - COCO-Text: Text in natural images (43K images)

---

## 3. PRE-TRAINED VISION MODELS ON HUGGING FACE

### 3.1 OCR & Text Detection Models

#### **PaddleOCR (Ultra-Complete Suite)** ⭐⭐⭐ RECOMMENDED
- **Source**: https://github.com/PaddlePaddle/PaddleOCR (28k+ stars)
- **Hub**: Models available on Hugging Face and PaddleOCR model zoo
- **Components**:
  1. **Text Detection Module** (multiple architectures):
     - PP-DBNet (real-time, arbitrary-shape)
     - PP-EAST
     - PP-PSE
     - PP-FCE (Fully Convolutional Recognition)
  2. **Text Recognition Module** (CRNN-based)
  3. **Language Support**: 80+ languages
  4. **Specialized Pipelines**:
     - Seal text recognition
     - Layout detection (17+ categories)
     - Formula recognition
     - Handwriting support coming
- **License**: Apache-2.0
- **Pre-trained Models**: Many available with benchmarked performance
- **Key Features**:
  - Production-ready, ultra-fast
  - Mobile & server deployment options
  - Supports curved, arbitrary-shaped text
  - Multi-language support
  - Great documentation
- **Model Sizes**: Ranging from nano (few MB) to large (100+ MB)
- **Use Case Fit**: EXCELLENT - specifically designed for retail/document scenarios

#### **EasyOCR** ⭐⭐ EASY TO USE, PRODUCTION READY
- **Source**: https://github.com/JaidedAI/EasyOCR (28k+ stars)
- **Hub Models**: Available on Hugging Face
- **Components**:
  - Detection: CRAFT (Character Region Awareness For Text)
  - Recognition: CRNN with CTC decoder
- **Language Support**: 80+ languages
- **License**: Apache-2.0
- **Key Features**:
  - Simple Python API
  - Pre-trained models for 80+ languages
  - Beam search decoding
  - Very user-friendly
  - Active community
- **Performance**: Good, but slower than PaddleOCR for some scenarios
- **Use Case Fit**: EXCELLENT - Drop-in solution for getting started

#### **DeepSeek OCR (2024)** ⭐ NEW & ADVANCED
- **Source**: https://huggingface.co/deepseek-ai/DeepSeek-OCR-2
- **Type**: Vision transformer based OCR
- **Key Features**:
  - Modern architecture (Vision Transformer)
  - State-of-the-art accuracy
  - 3B parameter model
  - Supports multiple languages
- **License**: Check repository
- **Use Case Fit**: For high-accuracy scenarios where compute is available

#### **CRAFT (Character Region Awareness For Text)** ⭐⭐ DETECTION ONLY
- **Source**: https://github.com/clovaai/CRAFT-pytorch (3.4k stars)
- **Purpose**: Text detection only (not recognition)
- **Components**:
  - Character-level text detection
  - Affinity-based grouping
  - Arbitrary-shape polygon detection
- **License**: MIT
- **Pre-trained Models**:
  - General model (SynthText + IC13 + IC17)
  - IC15-specific model
  - LinkRefiner for sentence-level refinement
- **Key Features**:
  - Highly accurate character detection
  - Polygon-based output
  - Well-established baseline
- **Citation**: Baek et al., CVPR 2019

#### **DBNet / DBNet++** ⭐⭐ REAL-TIME DETECTION
- **Source**: https://github.com/MhLiao/DB (2.2k stars)
- **Purpose**: Real-time arbitrary-shape text detection
- **Architecture**: Differentiable Binarization
- **Pre-trained Models**:
  - SynthText pre-trained (for transfer learning)
  - IC15, IC17, TD500, TotalText fine-tuned versions
  - Pretrained ResNet18 and ResNet50 backbones
- **License**: MIT
- **Key Features**:
  - State-of-the-art real-time performance
  - Arbitrary-shape text support
  - ONNX export capability
  - Integrated into OpenCV, WeChat OCR, PaddleOCR
- **Citation**: Liao et al., AAAI 2020 & TPAMI 2022

#### **Tesseract OCR** ⭐ LEGACY BUT RELIABLE
- **Source**: https://github.com/UB-Mannheim/tesseract (4.1k stars)
- **Type**: Hybrid OCR engine (legacy + LSTM-based)
- **Language Support**: 100+ languages
- **License**: Apache-2.0
- **Key Features**:
  - Two OCR modes: Legacy (v3) and LSTM (v4)
  - Unicode support
  - Multiple output formats (text, hOCR, PDF, TSV, ALTO)
  - Command-line and library APIs
- **Limitations**: 
  - Slower than modern deep learning approaches
  - Requires pre-processing
  - Better for document OCR than scene text
- **Use Case Fit**: Good as fallback or for specific language support

#### **Ultralytics YOLOv8** (For Custom Detection)
- **Source**: https://github.com/ultralytics/yolov8 (on Hugging Face)
- **Purpose**: Object detection framework (can be fine-tuned for price tags)
- **Key Features**:
  - State-of-the-art detection architecture
  - Fast inference
  - Active community
- **Transfer Relevance**: Can be fine-tuned to detect price tag regions before OCR

---

## 4. SPECIALIZED RETAIL/GROCERY DATASETS

*Note: Very few public datasets exist specifically for retail shelf analysis. However, these adjacent resources are valuable:*

#### **Google Open Images Dataset V7**
- **Size**: 9M+ images
- **Contains**: Objects, scenes, text in natural images
- **Relevant**: Has subset of food/retail product images
- **License**: CC licenses (check per image)
- **Transfer Relevance**: Background pre-training for product images

#### **COCO Dataset** (Common Objects in Context)
- **Size**: 330K images, 1.5M object instances
- **Contains**: 80 object categories including food items
- **License**: CC BY 4.0
- **Transfer Relevance**: General scene understanding pre-training

---

## 5. OPEN-SOURCE COMPUTER VISION PROJECTS FOR RETAIL

### 5.1 Shelf/Product Detection Projects

#### **Retail-Specific Implementations**
- Most retail shelf analysis is proprietary (Google Lens, Microsoft Computer Vision, AWS Rekognition)
- **Academic Projects with Code**:
  - Planogram compliance checking research
  - Shelf stock management systems
  - Few published on GitHub with commercial restrictions

#### **Text-in-Retail Transfer Projects**
1. **Price Matching Algorithms**: Most patent-protected
2. **Invoice/Receipt Processing**: See SROIE dataset above
3. **Pharmacy Label Reading**: Health-specific projects exist

---

## 6. SPECIALIZED MODELS ON HUGGING FACE

### 6.1 Document Layout & Region Detection

#### **PP-DocLayout (PaddleOCR)**
- **Purpose**: Document layout detection
- **Categories**: 17+ document elements (text, images, tables, headers, footers, etc.)
- **Pre-trained**: Yes, on PaddleOCR's self-built document dataset
- **Performance**: 75.2 mAP on PaddleOCR benchmark

#### **Layout Detection Models** (Multiple options)
- Based on object detection frameworks (YOLO, Faster R-CNN, etc.)
- Can identify regions of interest before OCR

### 6.2 Table & Structured Data

#### **Table Detection & Extraction Models**
- **PaddleOCR**: Table cell detection module
- **Hugging Face**: Various table detection models
- **Relevance**: For structured price lists, catalogs

---

## 7. SYNTHETIC DATA GENERATION

### 7.1 For Custom Price Tag Datasets

#### **TextRecognitionDataGenerator** ⭐ EASY SYNTHETIC GENERATION
- **Source**: https://github.com/Belval/TextRecognitionDataGenerator
- **Purpose**: Generates synthetic text images for OCR training
- **Features**:
  - Custom background images
  - Various fonts and sizes
  - Distortions, blur, contrast variations
  - Configurable text
- **Use Case**: Generate price tag variations for fine-tuning

#### **TextSynthesis Frameworks**
1. **SynthText** (detailed in Section 1.1)
2. **Rosetta** (Facebook/Meta research)
3. **Diff-Text** (Differentiable text rendering)

---

## 8. RECOMMENDED BOOTSTRAP STRATEGY

### Phase 1: Start with Pre-trained Models
1. **Use EasyOCR or PaddleOCR out-of-the-box** for initial system
2. **Select based on**:
   - Deployment environment (edge vs. cloud)
   - Language requirements
   - Speed vs. accuracy tradeoff

### Phase 2: Fine-tune on Your Data
1. **Combine these datasets**:
   - SROIE (receipt OCR baseline)
   - SVHN (digit recognition)
   - Total-Text or ArT (diverse orientations)
   - Synthetic SynthText (background diversity)

2. **Training approach**:
   - Start with SynthText pre-training
   - Fine-tune on SROIE
   - Final fine-tune on small manually-annotated price tag dataset

### Phase 3: Custom Dataset Creation
1. **Collect your own price tag images** (~500-1000 minimum)
2. **Use TextRecognitionDataGenerator** to create synthetic variations
3. **Fine-tune final model** on your specific retail environment

---

## 9. COMPREHENSIVE RESOURCE TABLE

| Resource | Type | Size | License | Key Use |
|----------|------|------|---------|---------|
| SynthText | Dataset | 800K images | Apache-2.0 | Pre-training base |
| SVHN | Dataset | 630K digits | Non-commercial | Price digit recognition |
| Total-Text | Dataset | 1.5K images | BSD-3 | Curved/arbitrary text |
| ArT Dataset | Dataset | 10.2K images | ICDAR | Diverse text benchmark |
| SROIE 2019 | Dataset | Large-scale | Check | **Price-like document OCR** |
| PaddleOCR | Models | 80+ langs | Apache-2.0 | **Production-ready OCR** |
| EasyOCR | Models | 80+ langs | Apache-2.0 | **Easy-to-use OCR** |
| DeepSeek OCR-2 | Model | 3B params | Check | Modern architecture |
| CRAFT | Model | Detection-only | MIT | Character detection |
| DBNet++ | Model | Real-time | MIT | **Real-time detection** |
| Tesseract | Model | 100+ langs | Apache-2.0 | Legacy OCR fallback |
| TextGenerator | Tool | N/A | Apache-2.0 | Synthetic data |

---

## 10. DATASET CHARACTERISTICS MATRIX

```
DATASET SUITABILITY FOR PRICE TAG EXTRACTION

Characteristic: Digit Recognition (Price Numbers)
  - SVHN: ⭐⭐⭐⭐⭐ (Specialized for this)
  - SROIE: ⭐⭐⭐⭐ (Contains prices)
  - Total-Text: ⭐⭐ (General text)
  - SynthText: ⭐⭐⭐ (Customizable)

Characteristic: Retail Document Format
  - SROIE: ⭐⭐⭐⭐⭐ (Receipt/invoice)
  - Total-Text: ⭐⭐⭐ (Scene text)
  - ArT: ⭐⭐⭐ (Diverse shapes)
  - SVHN: ⭐ (House numbers)

Characteristic: Curved/Tilted Text
  - ArT: ⭐⭐⭐⭐⭐
  - Total-Text: ⭐⭐⭐⭐⭐
  - CTW1500: ⭐⭐⭐⭐
  - SROIE: ⭐⭐ (Usually flat)
  - SVHN: ⭐⭐

Characteristic: Scale Diversity
  - SynthText: ⭐⭐⭐⭐⭐ (Highly customizable)
  - ArT: ⭐⭐⭐⭐
  - SROIE: ⭐⭐⭐
  - Total-Text: ⭐⭐⭐
  - SVHN: ⭐⭐ (Fixed size variants)

Characteristic: Low Quality/Noise
  - SROIE: ⭐⭐⭐⭐⭐ (Real scanned docs)
  - Total-Text: ⭐⭐⭐⭐ (Real scenes)
  - ArT: ⭐⭐⭐⭐
  - SVHN: ⭐⭐⭐ (Good quality)
  - SynthText: ⭐ (Clean synthetic)
```

---

## 11. QUICK START CODE SNIPPETS

### Using EasyOCR
```python
import easyocr
reader = easyocr.Reader(['en'])
results = reader.readtext('price_tag.jpg')
for (bbox, text, confidence) in results:
    if confidence > 0.5:
        print(f"Text: {text}, Confidence: {confidence}")
```

### Using PaddleOCR
```python
from paddleocr import PaddleOCR
ocr = PaddleOCR(use_angle_cls=True, lang='en')
result = ocr.ocr('price_tag.jpg', cls=True)
for line in result:
    for word_info in line:
        text, confidence = word_info[-2], word_info[-1]
        print(f"Text: {text}, Confidence: {confidence}")
```

### Fine-tuning with Custom Data
```python
# Use PaddleOCR training framework
# Or EasyOCR's training pipeline based on deep-text-recognition-benchmark
# Or transfer learning with Tesseract training
```

---

## 12. IMPLEMENTATION RECOMMENDATIONS

### For MVP (Minimum Viable Product)
- **Use**: EasyOCR or PaddleOCR off-the-shelf
- **Data**: Combine SROIE + SVHN knowledge
- **Time**: 1-2 weeks

### For Production (Optimized System)
1. **Detection**: Fine-tuned DBNet++ or CRAFT
2. **Recognition**: PaddleOCR or EasyOCR fine-tuned on SROIE
3. **Post-processing**: Custom regex for price format validation
4. **Data**: Combine SROIE + SynthText + SVHN + your custom data
5. **Time**: 2-3 months

### For Specialized Retail Deployments
1. **Pre-training**: SynthText + SROIE
2. **Fine-tuning**: Your retail price tags (500-1000 images)
3. **Deployment**: PaddleOCR for mobile/edge, or full pipeline for server
4. **Time**: 3-6 months including data collection

---

## 13. LICENSING SUMMARY

| License | Datasets | Models |
|---------|----------|--------|
| Apache-2.0 | SynthText | PaddleOCR, EasyOCR, Tesseract |
| BSD-3-Clause | Total-Text | |
| MIT | | CRAFT, DBNet++ |
| CC-BY-4.0 | COCO, Open Images | |
| Non-commercial | SVHN | |
| Check ICDAR | ArT, SROIE, others | |

**Important**: Always check current licensing when using datasets/models

---

## 14. REFERENCES & LINKS

### Key Repositories
- **PaddleOCR**: https://github.com/PaddlePaddle/PaddleOCR
- **EasyOCR**: https://github.com/JaidedAI/EasyOCR
- **CRAFT**: https://github.com/clovaai/CRAFT-pytorch
- **DBNet**: https://github.com/MhLiao/DB
- **SynthText**: https://github.com/ankush-me/SynthText
- **Total-Text**: https://github.com/cs-chan/Total-Text-Dataset

### Dataset Hubs
- **Hugging Face Datasets**: https://huggingface.co/datasets
- **Hugging Face Models**: https://huggingface.co/models
- **ICDAR Robust Reading**: https://rrc.cvc.uab.es
- **Kaggle Datasets**: https://www.kaggle.com/datasets
- **Stanford**: http://ufldl.stanford.edu/housenumbers (SVHN)

### Academic Papers
- Gupta et al., CVPR 2016 - SynthText
- Baek et al., CVPR 2019 - CRAFT
- Liao et al., AAAI 2020 - DBNet
- Ch'ng et al., IJDAR 2020 - Total-Text
- Huang et al., ICDAR 2019 - SROIE

---

## 15. FINAL NOTES

1. **No single dataset is perfect** - Combination approach is best
2. **Transfer learning is key** - Start with general OCR models, fine-tune for your domain
3. **SROIE dataset is closest match** for price extraction without manual annotation
4. **Real data matters** - Always collect and annotate your own price tag samples
5. **Modern models (2023+)** like DeepSeek are improving rapidly - check for latest releases

---

*Last Updated: February 2026*
*Research compiled from: Hugging Face Hub, GitHub, ICDAR Challenges, Academic Repositories*
