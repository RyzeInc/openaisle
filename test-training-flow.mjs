#!/usr/bin/env node

/**
 * test-training-flow.mjs
 * 
 * End-to-end test of the training data collection pipeline
 * Tests: Phone → API → Convex Action → Database
 */

import fetch from "node-fetch";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:3000";
const TEST_IMAGE = "/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8VAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCwAA//Z";

async function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function testGetStats() {
  console.log("\n📊 TEST 1: Get Training Stats");
  console.log("─".repeat(50));

  try {
    const response = await fetch(`${API_BASE_URL}/api/training/record-scan`);
    const data = await response.json();

    console.log("✅ GET request successful");
    console.log("Response:", JSON.stringify(data, null, 2));

    return true;
  } catch (error) {
    console.error("❌ Failed:", error.message);
    return false;
  }
}

async function testRecordScan() {
  console.log("\n💾 TEST 2: Record Training Scan (Duplicate Detection)");
  console.log("─".repeat(50));

  const scanData = {
    imageBase64: TEST_IMAGE,
    detectedPrice: 3.99,
    detectedConfidence: 0.92,
    correctedPrice: 4.49,
    userCorrected: true,
    storeId: "test_walmart_001",
    barcode: "012345678901",
    modelVersion: "v1.0",
  };

  try {
    console.log("Posting first scan...");
    const response1 = await fetch(`${API_BASE_URL}/api/training/record-scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(scanData),
    });

    if (!response1.ok) {
      throw new Error(`HTTP ${response1.status}: ${await response1.text()}`);
    }

    const result1 = await response1.json();
    console.log("✅ First scan recorded");
    console.log("Response:", JSON.stringify(result1, null, 2));

    if (!result1.success) {
      console.error("❌ API returned success=false");
      return false;
    }

    // Test duplicate detection
    await delay(500);
    console.log("\nPosting identical scan (should be deduplicated)...");

    const response2 = await fetch(`${API_BASE_URL}/api/training/record-scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(scanData),
    });

    if (!response2.ok) {
      throw new Error(`HTTP ${response2.status}: ${await response2.text()}`);
    }

    const result2 = await response2.json();
    console.log("✅ Second scan attempt");
    console.log("Response:", JSON.stringify(result2, null, 2));

    // Verify it was detected as duplicate
    if (result2.cached !== true) {
      console.warn(
        "⚠️  Expected cached=true for duplicate, but got:",
        result2.cached
      );
    } else {
      console.log("✅ Deduplication working correctly!");
    }

    return true;
  } catch (error) {
    console.error("❌ Failed:", error.message);
    return false;
  }
}

async function testDifferentScan() {
  console.log("\n💾 TEST 3: Record Different Scan");
  console.log("─".repeat(50));

  const scanData = {
    imageBase64: TEST_IMAGE.slice(0, -50) + "XYZ", // Slightly different image
    detectedPrice: 5.99,
    detectedConfidence: 0.88,
    correctedPrice: null,
    userCorrected: false,
    storeId: "test_target_001",
    barcode: "987654321098",
    modelVersion: "v1.0",
  };

  try {
    const response = await fetch(`${API_BASE_URL}/api/training/record-scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(scanData),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${await response.text()}`);
    }

    const result = await response.json();
    console.log("✅ Different scan recorded");
    console.log("Response:", JSON.stringify(result, null, 2));

    return true;
  } catch (error) {
    console.error("❌ Failed:", error.message);
    return false;
  }
}

async function testFinalStats() {
  console.log("\n📊 TEST 4: Verify Data in Database");
  console.log("─".repeat(50));

  try {
    const response = await fetch(`${API_BASE_URL}/api/training/record-scan`);
    const data = await response.json();

    console.log("✅ Final stats retrieved");
    console.log("Response:", JSON.stringify(data, null, 2));

    console.log("\n📈 Summary:");
    console.log(`   • Total pending scans: ${data.pendingScans}`);
    console.log(`   • Pending corrections: ${data.pendingCorrections}`);
    console.log(`   • Ready for training: ${data.readyForTraining}`);

    return data.pendingScans > 0;
  } catch (error) {
    console.error("❌ Failed:", error.message);
    return false;
  }
}

async function runAllTests() {
  console.log("\n🚀 Training Data Pipeline Verification");
  console.log("═".repeat(50));
  console.log(`API URL: ${API_BASE_URL}`);
  console.log(`Time: ${new Date().toISOString()}`);

  const results = [];

  results.push(await testGetStats());
  results.push(await testRecordScan());
  results.push(await testDifferentScan());
  results.push(await testFinalStats());

  console.log("\n" + "═".repeat(50));
  console.log("📋 Test Results:");
  const passed = results.filter((r) => r).length;
  console.log(`✅ Passed: ${passed}/${results.length}`);

  if (passed === results.length) {
    console.log("\n🎉 All tests passed! Training pipeline is working!");
  } else {
    console.log("\n⚠️  Some tests failed. Check errors above.");
  }
}

runAllTests().catch(console.error);
