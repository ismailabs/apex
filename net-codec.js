(function attachApexNetCodec(root, factory) {
  const codec = factory();
  if (typeof module === 'object' && module.exports) module.exports = codec;
  if (root) root.APEX_NET_CODEC = codec;
})(typeof globalThis === 'object' ? globalThis : this, function createApexNetCodec() {
  'use strict';
  const SNAPSHOT_SIZE = 9;
  const YAW_INDEX = 4;

  function createPacket() {
    return new Float32Array(SNAPSHOT_SIZE);
  }

  function encodeInto(packet, seq, x, y, z, yaw, speed, steer, laps, idx) {
    packet[0] = seq;
    packet[1] = x;
    packet[2] = y;
    packet[3] = z;
    packet[4] = yaw;
    packet[5] = speed;
    packet[6] = steer;
    packet[7] = laps;
    packet[8] = idx;
    return packet;
  }

  function toSnapshot(data) {
    if (!(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) return null;
    const buffer = data instanceof ArrayBuffer ? data : data.buffer;
    const offset = data instanceof ArrayBuffer ? 0 : data.byteOffset;
    const length = data instanceof ArrayBuffer ? data.byteLength : data.byteLength;
    if (!buffer || offset % Float32Array.BYTES_PER_ELEMENT || length < SNAPSHOT_SIZE * Float32Array.BYTES_PER_ELEMENT) return null;
    return new Float32Array(buffer, offset, SNAPSHOT_SIZE);
  }

  function angleDelta(to, from) {
    let delta = to - from;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    return delta;
  }

  function createSnapshotBuffer(capacity = 10) {
    const values = new Float32Array(capacity * SNAPSHOT_SIZE);
    const times = new Float64Array(capacity);
    let count = 0;
    let head = -1;
    let lastSeq = -1;
    let latestLap = 0;
    let latestIndex = 0;

    function copySample(sampleIndex, out) {
      const base = sampleIndex * SNAPSHOT_SIZE;
      for (let field = 0; field < SNAPSHOT_SIZE; field++) out[field] = values[base + field];
    }

    function writeBetween(a, b, fraction, out) {
      const av = a * SNAPSHOT_SIZE, bv = b * SNAPSHOT_SIZE;
      for (let field = 0; field < SNAPSHOT_SIZE; field++) {
        if (field === 0 || field === 7 || field === 8) out[field] = values[(fraction < 1 ? av : bv) + field];
        else if (field === YAW_INDEX) out[field] = values[av + field] + angleDelta(values[bv + field], values[av + field]) * fraction;
        else out[field] = values[av + field] + (values[bv + field] - values[av + field]) * fraction;
      }
    }

    return {
      capacity,
      values,
      times,
      get count() { return count; },
      get lastSeq() { return lastSeq; },
      get latestLap() { return latestLap; },
      get latestIndex() { return latestIndex; },
      push(snapshot, arrivalTime) {
        if (!snapshot || snapshot.length < SNAPSHOT_SIZE || !Number.isFinite(snapshot[0]) || snapshot[0] <= lastSeq) return false;
        for (let field = 1; field < SNAPSHOT_SIZE; field++) if (!Number.isFinite(snapshot[field])) return false;
        head = (head + 1) % capacity;
        const base = head * SNAPSHOT_SIZE;
        for (let field = 0; field < SNAPSHOT_SIZE; field++) values[base + field] = snapshot[field];
        times[head] = arrivalTime;
        count = Math.min(capacity, count + 1);
        lastSeq = snapshot[0];
        latestLap = snapshot[7];
        latestIndex = snapshot[8];
        return true;
      },
      sample(targetTime, out, maxExtrapolationMs = 150) {
        if (!count || !out || out.length < SNAPSHOT_SIZE) return false;
        const oldest = (head - count + 1 + capacity) % capacity;
        if (count === 1 || targetTime <= times[oldest]) {
          copySample(oldest, out);
          return true;
        }
        let previous = oldest;
        for (let n = 1; n < count; n++) {
          const next = (oldest + n) % capacity;
          if (targetTime <= times[next]) {
            const span = times[next] - times[previous];
            const fraction = span > 0 ? Math.max(0, Math.min(1, (targetTime - times[previous]) / span)) : 0;
            writeBetween(previous, next, fraction, out);
            return true;
          }
          previous = next;
        }
        const latest = head;
        if (count < 2) { copySample(latest, out); return true; }
        const before = (latest - 1 + capacity) % capacity;
        const span = times[latest] - times[before];
        const extrapolation = Math.max(0, Math.min(maxExtrapolationMs, targetTime - times[latest]));
        if (span <= 0 || extrapolation <= 0) { copySample(latest, out); return true; }
        const fraction = extrapolation / span;
        const av = before * SNAPSHOT_SIZE, bv = latest * SNAPSHOT_SIZE;
        for (let field = 0; field < SNAPSHOT_SIZE; field++) {
          if (field === 0 || field === 7 || field === 8) out[field] = values[bv + field];
          else if (field === YAW_INDEX) out[field] = values[bv + field] + angleDelta(values[bv + field], values[av + field]) * fraction;
          else out[field] = values[bv + field] + (values[bv + field] - values[av + field]) * fraction;
        }
        return true;
      },
    };
  }

  function compareProgress(lapsA, indexA, lapsB, indexB) {
    if (lapsA !== lapsB) return lapsA > lapsB ? 1 : -1;
    if (indexA !== indexB) return indexA > indexB ? 1 : -1;
    return 0;
  }

  function rankPosition(localLaps, localIndex, remotes) {
    let position = 1;
    for (let i = 0; i < remotes.length; i++) {
      const remote = remotes[i];
      const laps = remote.latestLap ?? remote.snapshots?.latestLap;
      const index = remote.latestIndex ?? remote.snapshots?.latestIndex;
      if (Number.isFinite(laps) && Number.isFinite(index) && compareProgress(laps, index, localLaps, localIndex) > 0) position++;
    }
    return position;
  }

  return { SNAPSHOT_SIZE, createPacket, encodeInto, toSnapshot, createSnapshotBuffer, compareProgress, rankPosition };
});
