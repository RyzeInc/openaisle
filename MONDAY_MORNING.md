#!/bin/bash
# ml-pipeline/train/MONDAY_MORNING.md
# 
# Your Weekly Self-Improvement Routine
# ====================================
#
# **When:** Every Monday morning (or whenever you want to retrain)
# **Time:** ~2-4 hours (mostly waiting for training)
# **Cost:** $0
#
# This script automatically:
# 1. Downloads all user corrections from the past week
# 2. Fine-tunes the models on your store-specific data
# 3. Exports improved models
# 4. Deploys to production
# 5. Users get better model on next app load

## STEP-BY-STEP GUIDE

### Prerequisites (first time only)

```bash
# Install Python dependencies
pip install requests pillow paddleocr ultralytics torch onnx onnxruntime

# Set up git config for auto-commits
git config user.name "Training Bot"
git config user.email "training@openaisle.local"

# Export your Convex and GitHub tokens
export NEXT_PUBLIC_CONVEX_URL="https://your-convex.convex.cloud"
export APP_URL="https://openaisle.dev"
export GITHUB_TOKEN="ghp_your_token_here"
```

### Run the Training

```bash
# Navigate to repo
cd /path/to/openaisle

# Run the training script
python ml-pipeline/train/monday_morning_finetune.py
```

**That's it!** The script will:

```
📥 Download training data from Convex
📊 Show you stats on corrections collected
🖼️  Prepare images for training
🧠 Fine-tune models (this takes time, get coffee ☕)
📤 Export to ONNX
🚀 Commit to GitHub (triggers Vercel deploy)
```

### What's Happening in the Background

While you wait:

1. **Your Machine (1-2 hours)**
   - YOLO fine-tuning runs (50 epochs)
   - Model improves accuracy
   - Exports to ONNX format

2. **GitHub → Vercel (5-10 minutes)**
   - New model committed
   - Vercel webhook triggers
   - App rebuilds
   - Deployed to production

3. **Your Users (next app load)**
   - Download new version
   - Get better model automatically
   - Improved accuracy in production

### Monitoring

Check training results:

```bash
# See latest training log
cat ml-pipeline/training_logs/training_*.json | tail -30

# See uncommitted changes (what will be deployed)
git status

# See model files to be deployed
ls -lh public/models/
```

### Example Output

```
======================================================================
🤖 OpenAisle Self-Improving ML System
   Monday Morning Training Run: 20260203_090000
======================================================================

📥 Downloading training data from Convex...
✅ Downloaded 87 pending scans
✅ Found 43 corrections (most valuable)

📊 Training Data Summary:
   Total: 87
   Corrections: 43
   Time span: 2026-02-03T09:00:00

🖼️  Preparing 87 images for PaddleOCR...
   ✓ Processed 10 images...
   ✓ Processed 20 images...
   ...
✅ Prepared 87 training images

📦 Preparing YOLO dataset...
   ✓ Saved 20 images...
   ✓ Saved 40 images...
   ✓ Saved 60 images...
   ✓ Saved 80 images...
✅ Saved 87 images

======================================================================
🧠 TRAINING PHASE
======================================================================

🧠 Fine-tuning YOLO v8 on price tags...
   Training YOLO (this takes ~30 minutes)...
   Epoch 1/50: ...
   Epoch 2/50: ...
   ...
✅ YOLO training complete
   Precision: 0.92
   Recall: 0.88

======================================================================
🚀 DEPLOYMENT PHASE
======================================================================

🚀 Committing to GitHub...
   ✓ Copied yolo to public/models/yolo-v2.onnx
✅ Committed and pushed to GitHub
   Vercel will auto-deploy...

📝 Results logged to ml-pipeline/training_logs/training_20260203_090000.json

======================================================================
✅ TRAINING RUN COMPLETE!
   Users will get the improved model on next app load
======================================================================
```

### What Data Gets Collected?

The system only collects:
- **Image** of price tag (stored securely)
- **What model detected** ($12.99)
- **What user corrected to** ($13.99)
- **Store ID** (to learn location-specific variations)
- **Timestamp** (to track trends)

**Privacy:**
- ✅ Data stays in your infrastructure
- ✅ Never sent to third parties
- ✅ Only used for your model training
- ✅ Can be deleted anytime

### Stopping Data Collection

If you don't want to collect data during a period:

```bash
# Disable training data recording in your app
# Edit app/api/training/record-scan/route.ts and return early

# Or just delete the data:
# (This would require a Convex mutation to delete trainingScans table)
```

### Troubleshooting

**"No training data available"**
- Users haven't corrected any prices yet
- Need at least 50 corrections for good training
- Try using the app yourself to generate data

**"Not enough GPU memory"**
- Reduce batch size in `monday_morning_finetune.py`
- Or use smaller models (yolov8n vs yolov8s)
- Or split training into smaller epochs

**"Git push failed"**
- Check GitHub token is valid
- Check network connection
- Manual push: `git push origin main`

**Models not showing improvement**
- Need more diverse training data
- Try collecting 100+ samples before next training
- Look at which stores/conditions are failing

### Performance Expectations

| Week | Samples | Corrections | Accuracy |
|------|---------|------------|----------|
| Week 1 | 0 | 0 | 85% (pre-trained) |
| Week 2 | 50 | 25 | 87% |
| Week 3 | 100 | 45 | 89% |
| Week 4 | 200 | 85 | 91% |
| Month 2 | 500 | 200 | 92% |

Each Monday your model gets better!

### Next Level: Automate with GitHub Actions

In the future, you could:

```yaml
# .github/workflows/monday-training.yml
name: Monday Morning Training
on:
  schedule:
    - cron: '0 8 * * 1'  # Every Monday 8 AM

jobs:
  train:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Set up Python
        uses: actions/setup-python@v4
      - name: Install dependencies
        run: pip install -r ml-pipeline/requirements.txt
      - name: Run training
        env:
          CONVEX_URL: ${{ secrets.CONVEX_URL }}
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        run: python ml-pipeline/train/monday_morning_finetune.py
```

For now, just run it manually Monday mornings!

---

**Questions?** Check the logs:
```bash
cat ml-pipeline/training_logs/training_*.json | jq .
```

**Happy training! 🚀**
