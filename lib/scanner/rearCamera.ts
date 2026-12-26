// lib/scanner/rearCamera.ts
//
// Opens the back camera that can focus on something held close.
//
// On the Pro iPhones (13 Pro onward) the browser's default back camera is the
// main lens, which can't focus nearer than roughly 15-20 cm, so a barcode held
// close is a blur. Those phones also list a combined camera that switches to
// the close-focus lens by itself. Prefer it when it's there.

/** Best first. Matched against iOS's camera names. */
const CLOSE_FOCUS_CAMERAS = [/back triple camera/i, /back dual wide camera/i];

const SIZE: MediaTrackConstraints = {
  width: { ideal: 1920 },
  height: { ideal: 1080 },
  frameRate: { ideal: 30, max: 60 },
};

export function pickCloseFocusCamera(
  devices: Pick<MediaDeviceInfo, "kind" | "label" | "deviceId">[],
): string | null {
  for (const name of CLOSE_FOCUS_CAMERAS) {
    const match = devices.find((d) => d.kind === "videoinput" && d.deviceId && name.test(d.label));
    if (match) return match.deviceId;
  }
  return null;
}

const openDefault = () =>
  navigator.mediaDevices.getUserMedia({
    video: { ...SIZE, facingMode: { ideal: "environment" } },
    audio: false,
  });

export async function openRearCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("This browser can't open the camera. Try Safari or Chrome.");
  }

  // Camera names stay hidden until permission is granted, so open first and
  // look for a better lens second.
  const stream = await openDefault();
  try {
    const wanted = pickCloseFocusCamera(await navigator.mediaDevices.enumerateDevices());
    const current = stream.getVideoTracks()[0]?.getSettings().deviceId;
    if (!wanted || wanted === current) return stream;

    // iOS allows one live camera at a time, so let go before switching.
    stream.getTracks().forEach((t) => t.stop());
    return await navigator.mediaDevices.getUserMedia({
      video: { ...SIZE, deviceId: { exact: wanted } },
      audio: false,
    });
  } catch (err) {
    console.warn("[Camera] Couldn't switch lens, using the default:", err);
    if (stream.getVideoTracks()[0]?.readyState === "live") return stream;
    return openDefault();
  }
}
