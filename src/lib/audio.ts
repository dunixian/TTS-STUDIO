import { jsPDF } from 'jspdf';

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64WavToObjectUrl(base64: string, mimeType = 'audio/wav'): string {
  const bytes = base64ToUint8Array(base64);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\-_\s]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'suara-ai-studio'
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadWavFromBase64(base64: string, projectTitle: string): void {
  const bytes = base64ToUint8Array(base64);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' });
  downloadBlob(blob, `${sanitizeFilename(projectTitle)}.wav`);
}

export function extractPcmFromWavBytes(wavBytes: Uint8Array): {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  pcmBytes: Uint8Array;
} {
  if (
    wavBytes.length < 44 ||
    String.fromCharCode(...wavBytes.subarray(0, 4)) !== 'RIFF' ||
    String.fromCharCode(...wavBytes.subarray(8, 12)) !== 'WAVE'
  ) {
    return { sampleRate: 24000, numChannels: 1, bitsPerSample: 16, pcmBytes: wavBytes };
  }

  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  let offset = 12;
  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let pcmBytes: Uint8Array = new Uint8Array(0);

  while (offset + 8 <= wavBytes.length) {
    const id = String.fromCharCode(...wavBytes.subarray(offset, offset + 4));
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    const end = Math.min(start + size, wavBytes.length);

    if (id === 'fmt ') {
      numChannels = view.getUint16(start + 2, true);
      sampleRate = view.getUint32(start + 4, true);
      bitsPerSample = view.getUint16(start + 14, true);
    } else if (id === 'data') {
      pcmBytes = wavBytes.subarray(start, end);
      break;
    }

    offset = start + size + (size % 2);
  }

  return { sampleRate, numChannels, bitsPerSample, pcmBytes };
}

export function downloadPcmFromWavBase64(base64: string, projectTitle: string): void {
  const wavBytes = base64ToUint8Array(base64);
  const { pcmBytes } = extractPcmFromWavBytes(wavBytes);
  const copy = new Uint8Array(pcmBytes.length);
  copy.set(pcmBytes);
  const blob = new Blob([copy.buffer as ArrayBuffer], { type: 'audio/l16' });
  downloadBlob(blob, `${sanitizeFilename(projectTitle)}.pcm`);
}

export function downloadTxtScript(script: string, projectTitle: string): void {
  const blob = new Blob([script], { type: 'text/plain;charset=utf-8' });
  downloadBlob(blob, `${sanitizeFilename(projectTitle)}.txt`);
}

export function downloadPdfScript(
  title: string,
  script: string,
  metadataLines: string[] = []
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 18;
  const maxWidth = 174;
  let y = 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(title || 'Naskah Audio - SUARA AI STUDIO', margin, y);
  y += 8;

  if (metadataLines.length > 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    for (const line of metadataLines) {
      doc.text(line, margin, y);
      y += 5;
    }
    y += 4;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, 210 - margin, y);
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);

  const lines = doc.splitTextToSize(script || '', maxWidth) as string[];
  for (const line of lines) {
    if (y > 276) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, margin, y);
    y += 6;
  }

  doc.save(`${sanitizeFilename(title)}.pdf`);
}

export function downloadJsonMetadata(data: unknown, projectTitle: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  downloadBlob(blob, `${sanitizeFilename(projectTitle)}.json`);
}

// Web Audio API DSP utilities (Decode, Waveform Peaks, Trim, Fade In/Out, Normalize, Multi-Clip Merge, Encode WAV)
export async function decodeBase64ToAudioBuffer(base64: string): Promise<AudioBuffer> {
  const bytes = base64ToUint8Array(base64);
  const ctx = new AudioContext();
  try {
    const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close();
  }
}

export async function decodeFileToAudioBuffer(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close();
  }
}

export function computeWaveformPeaks(buffer: AudioBuffer, bars = 120): number[] {
  const channel = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channel.length / bars));
  const peaks: number[] = [];

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    const end = Math.min(channel.length, start + blockSize);
    let max = 0;
    for (let j = start; j < end; j++) {
      const abs = Math.abs(channel[j]);
      if (abs > max) max = abs;
    }
    peaks.push(max);
  }
  return peaks;
}

export function audioBufferToWavBase64(buffer: AudioBuffer): string {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2; // 16-bit PCM
  const dataLength = length * numChannels * bytesPerSample;
  const wav = new ArrayBuffer(44 + dataLength);
  const view = new DataView(wav);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return uint8ArrayToBase64(new Uint8Array(wav));
}

export async function processAudioBufferDsp(
  source: AudioBuffer,
  options: {
    trimStartSec: number;
    trimEndSec: number;
    fadeInSec: number;
    fadeOutSec: number;
    normalize: boolean;
    gain: number;
  }
): Promise<AudioBuffer> {
  const sampleRate = source.sampleRate;
  const numChannels = source.numberOfChannels;
  const startSample = Math.max(0, Math.floor(options.trimStartSec * sampleRate));
  const endSample = Math.min(source.length, Math.floor(options.trimEndSec * sampleRate));
  const frameCount = Math.max(1, endSample - startSample);

  const offline = new OfflineAudioContext(numChannels, frameCount, sampleRate);
  const outBuffer = offline.createBuffer(numChannels, frameCount, sampleRate);

  let peak = 0;
  for (let ch = 0; ch < numChannels; ch++) {
    const src = source.getChannelData(ch);
    const dst = outBuffer.getChannelData(ch);
    for (let i = 0; i < frameCount; i++) {
      const val = src[startSample + i] * options.gain;
      dst[i] = val;
      const abs = Math.abs(val);
      if (abs > peak) peak = abs;
    }
  }

  // Peak normalization to -1 dBFS (0.891)
  if (options.normalize && peak > 0.001) {
    const normFactor = 0.891 / peak;
    for (let ch = 0; ch < numChannels; ch++) {
      const dst = outBuffer.getChannelData(ch);
      for (let i = 0; i < frameCount; i++) {
        dst[i] = Math.max(-1, Math.min(1, dst[i] * normFactor));
      }
    }
  }

  // Linear/sine-shaped fade in & fade out
  const fadeInSamples = Math.min(frameCount, Math.floor(options.fadeInSec * sampleRate));
  const fadeOutSamples = Math.min(frameCount, Math.floor(options.fadeOutSec * sampleRate));

  for (let ch = 0; ch < numChannels; ch++) {
    const dst = outBuffer.getChannelData(ch);
    for (let i = 0; i < fadeInSamples; i++) {
      dst[i] *= i / Math.max(1, fadeInSamples);
    }
    for (let i = 0; i < fadeOutSamples; i++) {
      const idx = frameCount - 1 - i;
      if (idx >= 0) {
        dst[idx] *= i / Math.max(1, fadeOutSamples);
      }
    }
  }

  return outBuffer;
}

export async function mergeAudioBuffersWithGap(
  buffers: AudioBuffer[],
  gapMs: number
): Promise<AudioBuffer> {
  if (buffers.length === 0) {
    throw new Error('Tidak ada audio untuk digabungkan.');
  }

  const targetRate = 24000;
  const targetChannels = Math.max(...buffers.map((b) => b.numberOfChannels));
  const gapSec = Math.max(0, gapMs / 1000);

  // Resample every clip cleanly to targetRate via OfflineAudioContext
  const resampled: AudioBuffer[] = [];
  for (const buf of buffers) {
    if (buf.sampleRate === targetRate && buf.numberOfChannels === targetChannels) {
      resampled.push(buf);
      continue;
    }
    const targetLen = Math.max(1, Math.ceil(buf.duration * targetRate));
    const offline = new OfflineAudioContext(targetChannels, targetLen, targetRate);
    const src = offline.createBufferSource();
    src.buffer = buf;
    src.connect(offline.destination);
    src.start(0);
    resampled.push(await offline.startRendering());
  }

  const gapSamples = Math.round(gapSec * targetRate);
  const totalSamples =
    resampled.reduce((sum, b) => sum + b.length, 0) + gapSamples * Math.max(0, resampled.length - 1);

  const ctx = new OfflineAudioContext(targetChannels, Math.max(1, totalSamples), targetRate);
  const merged = ctx.createBuffer(targetChannels, Math.max(1, totalSamples), targetRate);

  let writeOffset = 0;
  for (let i = 0; i < resampled.length; i++) {
    const clip = resampled[i];
    for (let ch = 0; ch < targetChannels; ch++) {
      const srcData = clip.getChannelData(Math.min(ch, clip.numberOfChannels - 1));
      merged.getChannelData(ch).set(srcData, writeOffset);
    }
    writeOffset += clip.length + (i < resampled.length - 1 ? gapSamples : 0);
  }

  return merged;
}

export function splitLongTextBySentences(text: string, maxChars = 1400): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  if (normalized.length <= maxChars) return [normalized];

  const paragraphs = normalized.split(/\n{2,}/);
  const chunks: string[] = [];
  let current = '';

  const pushCurrent = () => {
    if (current.trim()) {
      chunks.push(current.trim());
      current = '';
    }
  };

  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      if ((current + '\n\n' + para).trim().length <= maxChars) {
        current = current ? `${current}\n\n${para}` : para;
      } else {
        pushCurrent();
        current = para;
      }
      continue;
    }

    // Split long paragraph by sentence boundaries
    const sentences = para.match(/[^.!?]+[.!?]+[\s"”']*|[^.!?]+$/g) || [para];
    for (const sentence of sentences) {
      if (sentence.length > maxChars) {
        // Fallback hard split by word boundaries
        pushCurrent();
        const words = sentence.split(/\s+/);
        let wordBuf = '';
        for (const w of words) {
          if ((wordBuf + ' ' + w).trim().length > maxChars) {
            if (wordBuf.trim()) chunks.push(wordBuf.trim());
            wordBuf = w;
          } else {
            wordBuf = wordBuf ? `${wordBuf} ${w}` : w;
          }
        }
        if (wordBuf.trim()) current = wordBuf.trim();
      } else if ((current + ' ' + sentence).trim().length <= maxChars) {
        current = current ? `${current} ${sentence.trim()}` : sentence.trim();
      } else {
        pushCurrent();
        current = sentence.trim();
      }
    }
  }

  pushCurrent();
  return chunks;
}
