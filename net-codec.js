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

  function encodeInto(packet, seq, x, y, z, yaw, speed, steer, laps, idx, car) {
    packet[0] = seq;
    packet[1] = x;
    packet[2] = y;
    packet[3] = z;
    packet[4] = yaw;
    packet[5] = speed;
    packet[6] = steer;
    packet[7] = laps;
    // The route index is an integer below 8192. Its fractional part can
    // carry ten exact visual bits without adding a tenth Float32. Strip
    // these before interpolation, crossover checks or ranking.
    const effects=car?((car.brake?1:0)|(car.hb?2:0)|(car.thr>.5?4:0)|(car.onTrack?0:8)|
      (car.vf<-.25?16:0)|(Math.min(15,Math.round(Math.abs(car.vl)/.8))<<5)|(car.boost>0?512:0)):0;
    packet[8] = idx+effects/2048;
    return packet;
  }

  function toSnapshot(data) {
    if (!(data instanceof ArrayBuffer) && !ArrayBuffer.isView(data)) return null;
    const buffer = data instanceof ArrayBuffer ? data : data.buffer;
    const offset = data instanceof ArrayBuffer ? 0 : data.byteOffset;
    if (!buffer || offset % Float32Array.BYTES_PER_ELEMENT || data.byteLength !== SNAPSHOT_SIZE * Float32Array.BYTES_PER_ELEMENT) return null;
    return new Float32Array(buffer, offset, SNAPSHOT_SIZE);
  }

  function angleDelta(to, from) {
    // Constant work even for a corrupt but finite heading.
    let delta = (to - from) % (2 * Math.PI);
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    return delta;
  }

  function createSnapshotBuffer(capacity = 48, options = null) {
    const values = new Float32Array(capacity * SNAPSHOT_SIZE);
    const times = new Float64Array(capacity);
    const effects = new Uint16Array(capacity);
    const tickMs = Number.isFinite(options?.tickMs) && options.tickMs > 0 ? options.tickMs : 0;
    const minDelayMs = Number.isFinite(options?.minDelayMs) ? options.minDelayMs : 32;
    const maxDelayMs = Number.isFinite(options?.maxDelayMs) ? options.maxDelayMs : 130;
    let count = 0;
    let head = -1;
    let lastSeq = -1;
    let latestLap = 0;
    let latestIndex = 0,latestEffects = 0,sampledEffects = 0;
    let offsetInitialized = false;
    let clockOffsetMs = 0;
    let bufferingUntil = 0;
    let priorOffsetMs = -Infinity;
    let lastPlayoutStamp = -Infinity;
    let lastArrivalTime = 0;
    let jitterMs = 0;
    let tickIntervalEstimateMs = tickMs > 0 ? tickMs : 1000 / 30;
    const seqDeltaRing = new Uint16Array(8);
    const seqDeltaSorted = new Uint16Array(8);
    let seqDeltaCount = 0;
    let seqDeltaHead = 0;
    let receivedCount = 0;
    let expectedCount = 0;
    let outOfOrderCount = 0;
    let duplicateCount = 0;
    let backfilledCount = 0, sampledThrough = -Infinity;

    function store(index, packet, time) {
      const base = index * SNAPSHOT_SIZE;
      for (let i = 0; i < SNAPSHOT_SIZE; i++) values[base + i] = packet[i];
      times[index] = time;
      const station = values[base + 8] = Math.floor(packet[8]);
      effects[index] = Math.round((packet[8] - station) * 2048) & 1023;
    }

    // WebRTC snapshots are unordered. A late brake or steering change can
    // still be useful if neither physics nor rendering has entered its gap.
    // Only fill between two known poses, never across a reset or respawn.
    function fillGap(packet, arrivalTime) {
      if (!tickMs || count < 2 || capacity < 3) return false;
      const seq = packet[0];
      let next = head;
      for (let n = 1; n < count; n++) {
        const prev = (next + capacity - 1) % capacity;
        const a = prev * SNAPSHOT_SIZE, b = next * SNAPSHOT_SIZE;
        if (times[prev] < sampledThrough || values[a] === seq) return false;
        if (values[a] < seq) {
          const left = seq - values[a], right = values[b] - seq;
          const stamp = times[prev] + (times[next] - times[prev]) * left / (left + right);
          if (arrivalTime - stamp > maxDelayMs) return false;
          for (let side = 0; side < 2; side++) {
            const base = side ? b : a;
            const reach = 3 + Math.abs(seq - values[base]) * tickMs * .16;
            if ((packet[1] - values[base+1]) ** 2 + (packet[2] - values[base+2]) ** 2 +
                (packet[3] - values[base+3]) ** 2 > reach * reach) return false;
          }
          // Shift the newer tail one slot, evicting only the oldest pose
          // on wrap. Do not change clock, live progress or link freshness.
          for (let i = head; ; i = (i + capacity - 1) % capacity) {
            const dest = (i + 1) % capacity;
            values.copyWithin(dest * SNAPSHOT_SIZE, i * SNAPSHOT_SIZE, (i + 1) * SNAPSHOT_SIZE);
            times[dest] = times[i];
            effects[dest] = effects[i];
            if (i === next) break;
          }
          store(next, packet, stamp);
          head = (head + 1) % capacity;
          count = Math.min(capacity, count + 1);
          receivedCount++;
          backfilledCount++;
          return true;
        }
        next = prev;
      }
      return false;
    }

    function copySample(sampleIndex, out) {
      sampledEffects = effects[sampleIndex];
      const base = sampleIndex * SNAPSHOT_SIZE;
      for (let field = 0; field < SNAPSHOT_SIZE; field++) out[field] = values[base + field];
    }

    function writeBetween(a, b, fraction, out) {
      sampledEffects = effects[fraction < 1 ? a : b];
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
      get latestEffects() { return latestEffects; },
      get sampledEffects() { return sampledEffects; },
      get latestIndex() { return latestIndex; },
      get jitterMs() { return jitterMs; },
      get lastArrivalTime() { return lastArrivalTime; },
      get recommendedDelayMs() {
        // After a stable high-rate window, spend less time buffering. Taper
        // the saving to zero on jittery links or at 60 Hz and below.
        const steady = tickMs && count >= 24
          ? Math.max(0, Math.min(1, (1000 / 60 - tickIntervalEstimateMs) / 6, (6 - jitterMs) / 4))
          : 0;
        const raw = 24 - 12 * steady + jitterMs * 2.5 + tickIntervalEstimateMs * 1.5;
        return Math.max(minDelayMs, Math.min(maxDelayMs, raw));
      },
      get effectiveHz() {
        return tickIntervalEstimateMs > 0 ? Math.round(1000 / tickIntervalEstimateMs) : 0;
      },
      getStats() {
        const expectedTotal = Math.max(receivedCount, Math.round(expectedCount));
        const lost = Math.max(0, expectedTotal - receivedCount);
        return {
          count,
          lastSeq,
          jitterMs,
          recommendedDelayMs: this.recommendedDelayMs,
          effectiveHz: this.effectiveHz,
          receivedCount,
          lostCount: lost,
          lossRatio: expectedTotal > 0 ? lost / expectedTotal : 0,
          outOfOrderCount,
          backfilledCount,
          duplicateCount,
          lastArrivalTime,
        };
      },
      reset(resetProgress = false) {
        count = 0;
        head = -1;
        lastSeq = -1;
        offsetInitialized = false;
        clockOffsetMs = 0;
        bufferingUntil = 0;
        priorOffsetMs = -Infinity;
        lastPlayoutStamp = -Infinity;
        lastArrivalTime = 0;
        jitterMs = 0;
        tickIntervalEstimateMs = tickMs > 0 ? tickMs : 1000 / 30;
        seqDeltaCount = 0;
        seqDeltaHead = 0;
        receivedCount = 0;
        expectedCount = 0;
        outOfOrderCount = 0;
        duplicateCount = 0;
        backfilledCount = 0;
        sampledThrough = -Infinity;
        sampledEffects = latestEffects = 0;
        if (resetProgress) {
          latestLap = 0;
          latestIndex = 0;
        }
      },
      push(snapshot, arrivalTime) {
        if (!snapshot || snapshot.length !== SNAPSHOT_SIZE || !Number.isFinite(arrivalTime)) return false;
        const seq = snapshot[0];
        if (!Number.isSafeInteger(seq) || seq < 0 || seq > 0xffffff) return false;
        if (seq === lastSeq) {
          duplicateCount++;
          return false;
        }
        for (let field = 1; field < SNAPSHOT_SIZE; field++) if (!Number.isFinite(snapshot[field])) return false;
        // Keep malformed packets out of the scene, audio graph and race order.
        if (Math.abs(snapshot[1]) > 1e5 || Math.abs(snapshot[2]) > 1e5 || Math.abs(snapshot[3]) > 1e5 ||
            Math.abs(snapshot[4]) > 1e6 || Math.abs(snapshot[5]) > 500 || Math.abs(snapshot[6]) > 1.01 ||
            !Number.isInteger(snapshot[7]) || Math.abs(snapshot[7]) > 100 || snapshot[8] < 0 || snapshot[8] >= 8192) return false;
        if (seq < lastSeq) {
          outOfOrderCount++;
          return fillGap(snapshot, arrivalTime);
        }

        if (tickMs && count) {
          const gap = (seq - lastSeq) * tickMs, previous = head * SNAPSHOT_SIZE;
          // Suspension breaks the sender-to-receiver clock mapping. A reset or
          // respawn also breaks velocity continuity. Never extrapolate that jump.
          if (gap >= 400 || arrivalTime - lastArrivalTime >= 400) {
            priorOffsetMs = clockOffsetMs;
            count = 0;
            offsetInitialized = false;
            jitterMs = seqDeltaCount = seqDeltaHead = 0;
            tickIntervalEstimateMs = tickMs;
          } else if ((snapshot[1] - values[previous+1]) ** 2 + (snapshot[3] - values[previous+3]) ** 2 >
                     (3 + gap * .16) ** 2) count = 0;
        }

        let playoutTime = arrivalTime;
        if (tickMs > 0) {
          const senderTime = seq * tickMs;
          const rawOffset = arrivalTime - senderTime;
          if (!offsetInitialized) {
            offsetInitialized = true;
            clockOffsetMs = rawOffset;
            bufferingUntil = arrivalTime + minDelayMs;
            playoutTime = arrivalTime;
            expectedCount++;
            receivedCount++;
          } else {
            const seqDelta = seq - lastSeq;
            const prevSenderDelta = seqDelta * tickMs;
            const expectedArrival = clockOffsetMs + senderTime;
            const arrivalError = arrivalTime - expectedArrival;
            // After a suspension, the first packet may be the oldest in a
            // queue. While the initial buffer fills, shift its whole timeline
            // to the earliest observed offset, preserving the tick spacing.
            if (arrivalError < 0 && arrivalTime < bufferingUntil) {
              // When the queue catches up to the old clock, keep its floor.
              // The time spent delivering the batch isn't extra transit time.
              const offset = rawOffset >= priorOffsetMs && rawOffset - priorOffsetMs <= minDelayMs
                ? priorOffsetMs : rawOffset;
              const correction = offset - clockOffsetMs;
              for (let i = 0; i < count; i++) times[(head - i + capacity) % capacity] += correction;
              lastPlayoutStamp += correction;
              clockOffsetMs = offset;
            } else if (arrivalError < 0) {
              // Once playback starts, bound corrections in either direction
              // so a burst can't compress consecutive ticks into a jump.
              clockOffsetMs += Math.max(arrivalError, -prevSenderDelta) * 0.25;
            } else if (arrivalError > 120 && lastArrivalTime - lastPlayoutStamp > 120) {
              // Only follow a large positive shift across separate deliveries.
              const elapsed = Math.max(0, arrivalTime - lastArrivalTime);
              clockOffsetMs += Math.min(elapsed, prevSenderDelta, arrivalError - 60) * 0.25;
            } else {
              clockOffsetMs += Math.min(arrivalError, 20) * 0.005;
            }
            const transitJitter = Math.min(250, Math.abs(arrivalError));
            jitterMs += (transitJitter - jitterMs) * 0.1;

            // Estimate sender cadence using interquartile mean of recent seqDeltas (immune to isolated packet loss & jitter)
            if (seqDelta <= 8) {
              seqDeltaRing[seqDeltaHead] = seqDelta;
              seqDeltaHead = (seqDeltaHead + 1) & 7;
              if (seqDeltaCount < 8) seqDeltaCount++;
              let iqmStride = seqDelta;
              if (seqDeltaCount >= 4) {
                for (let i = 0; i < seqDeltaCount; i++) seqDeltaSorted[i] = seqDeltaRing[i];
                for (let i = 1; i < seqDeltaCount; i++) {
                  const v = seqDeltaSorted[i];
                  let j = i - 1;
                  while (j >= 0 && seqDeltaSorted[j] > v) { seqDeltaSorted[j + 1] = seqDeltaSorted[j]; j--; }
                  seqDeltaSorted[j + 1] = v;
                }
                const lo = seqDeltaCount >> 2;
                const hi = seqDeltaCount - lo;
                let sum = 0;
                for (let i = lo; i < hi; i++) sum += seqDeltaSorted[i];
                iqmStride = sum / Math.max(1, hi - lo);
              }
              // A connection can start capped at 60 or 30 Hz. Seed the
              // estimate at that cadence instead of counting the deliberately
              // skipped ticks as lost packets during the first second.
              if (seqDeltaCount === 1 && (seqDelta === 2 || seqDelta === 4)) {
                tickIntervalEstimateMs = seqDelta * tickMs;
              } else {
                tickIntervalEstimateMs += (iqmStride * tickMs - tickIntervalEstimateMs) * 0.25;
              }
            }
            const estStride = Math.max(1, tickIntervalEstimateMs / tickMs);
            expectedCount += seqDelta / estStride;
            receivedCount++;

            playoutTime = clockOffsetMs + senderTime;
            // Guard against rounding on long-running clocks.
            if (playoutTime <= lastPlayoutStamp) {
              playoutTime = lastPlayoutStamp + 0.25;
            }
          }
          lastPlayoutStamp = playoutTime;
        } else {
          receivedCount++;
          expectedCount++;
        }

        lastArrivalTime = arrivalTime;
        head = (head + 1) % capacity;
        store(head, snapshot, playoutTime);
        count = Math.min(capacity, count + 1);
        lastSeq = seq;
        latestLap = snapshot[7];
        latestIndex = values[head * SNAPSHOT_SIZE + 8];
        latestEffects = effects[head];
        return true;
      },
      sample(targetTime, out, maxExtrapolationMs = tickMs > 0 ? 120 : 150) {
        if (!count || !Number.isFinite(targetTime) || !out || out.length < SNAPSHOT_SIZE) return false;
        sampledThrough = Math.max(sampledThrough, targetTime);
        const oldest = (head - count + 1 + capacity) % capacity;
        if (count === 1 || targetTime <= times[oldest]) {
          copySample(oldest, out);
          return true;
        }
        // Render and collision queries normally target the last few samples.
        // Search backwards so 120 Hz collision sampling skips older history.
        if (targetTime <= times[head]) {
          let next = head;
          for (let n = 1; n < count; n++) {
            const previous = (next - 1 + capacity) % capacity;
            if (targetTime > times[previous]) {
              const span = times[next] - times[previous];
              writeBetween(previous, next, span > 0 ? (targetTime - times[previous]) / span : 0, out);
              return true;
            }
            next = previous;
          }
        }
        const latest = head;
        sampledEffects = effects[latest];
        if (count < 2) { copySample(latest, out); return true; }
        const before = (latest - 1 + capacity) % capacity;
        const rawSpan = times[latest] - times[before];
        const rawExtrap = Math.max(0, Math.min(maxExtrapolationMs, targetTime - times[latest]));
        if (rawSpan <= 0 || rawExtrap <= 0) { copySample(latest, out); return true; }
        const seqDelta = Math.max(1, values[latest * SNAPSHOT_SIZE] - values[before * SNAPSHOT_SIZE]);
        if (tickMs > 0) {
          // Gentle damping beyond 35 ms prevents corner overshoot during brief packet loss
          const dampedExtrap = rawExtrap <= 35 ? rawExtrap : 35 + (rawExtrap - 35) * 0.6;
          const span = Math.max(rawSpan, seqDelta * tickMs);
          const fraction = dampedExtrap / span;
          const av = before * SNAPSHOT_SIZE, bv = latest * SNAPSHOT_SIZE;
          // Contact separation moves the chassis without adding velocity.
          // Preserve the observed direction (including drift and reverse),
          // but never extend that correction faster than the latest speed.
          const dx = values[bv + 1] - values[av + 1], dz = values[bv + 3] - values[av + 3];
          const travel2 = dx * dx + dz * dz, reach = Math.abs(values[bv + 5]) * span / 1000;
          const motion = travel2 > reach * reach ? fraction * reach / Math.sqrt(travel2) : fraction;
          const yawFraction = Math.min(2.5, fraction);
          for (let field = 0; field < SNAPSHOT_SIZE; field++) {
            if (field === 0 || field === 7 || field === 8) out[field] = values[bv + field];
            else if (field === YAW_INDEX) out[field] = values[bv + field] + angleDelta(values[bv + field], values[av + field]) * yawFraction;
            // An impact can change speed in a single tick. Extending that
            // impulse through a gap can drive the engine or steering backwards.
            else if (field === 5 || field === 6) out[field] = values[bv + field];
            else out[field] = values[bv + field] + (values[bv + field] - values[av + field]) * motion;
          }
          return true;
        }
        const span = rawSpan < 10 ? Math.max(rawSpan, seqDelta * (1000 / 30)) : rawSpan;
        const fraction = Math.min(4, rawExtrap / span);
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

  function rankPosition(localLaps, localIndex, remotes, spectatedSlot = null) {
    let position = 1;
    for (let i = 0; i < remotes.length; i++) {
      const remote = remotes[i];
      if (remote.dnf || (spectatedSlot !== null && spectatedSlot === remote.slot)) continue;
      if (remote.done) { position++; continue; }
      const laps = remote.latestLap ?? remote.snapshots?.latestLap;
      const index = remote.latestIndex ?? remote.snapshots?.latestIndex;
      if (Number.isFinite(laps) && Number.isFinite(index) && compareProgress(laps, index, localLaps, localIndex) > 0) position++;
    }
    return position;
  }

  function computeRemoteVelocity(speed, yaw, flags = 0, out = {}) {
    const s = Number.isFinite(speed) ? (flags & 16 ? -speed : speed) : 0;
    const a = Number.isFinite(yaw) ? yaw : 0;
    out.vx = Math.cos(a) * s;
    out.vz = Math.sin(a) * s;
    return out;
  }

  function resolveCarCollision(localCar, remoteCar, both = false) {
    if (!localCar || !remoteCar || localCar.done || remoteCar.done || remoteCar.dnf || remoteCar.paused || remoteCar.disconnected) {
      return { hit: false, relSpeed: 0 };
    }
    const dxCenter = localCar.x - remoteCar.x;
    const dzCenter = localCar.z - remoteCar.z;
    if (dxCenter * dxCenter + dzCenter * dzCenter > 49) {
      return { hit: false, relSpeed: 0 };
    }
    // Project the two oriented footprints. Continuous flanks avoid the
    // alternating normals of the old three overlapping collision circles.
    const a=localCar,b=remoteCar,dx=-dxCenter,dz=-dzCenter;
    const f=Math.cos(a.a),g=Math.sin(a.a),u=Math.cos(b.a),v=Math.sin(b.a);
    const aw=(a.spec?.width||2.1)/2,bw=(b.spec?.width||2.1)/2;
    const al=(a.spec?.length||5.1)/2,bl=(b.spec?.length||5.1)/2;
    let depth=Infinity,nx=0,nz=0;
    function overlaps(x,z){
      const dot=dx*x+dz*z;
      const ra=al*Math.abs(f*x+g*z)+aw*Math.abs(f*z-g*x);
      const rb=bl*Math.abs(u*x+v*z)+bw*Math.abs(u*z-v*x);
      const d=ra+rb-Math.abs(dot);
      // At track-scale coordinates an exactly separated pair can still
      // project a few ulps inside. Do not hit the same peer sample twice.
      if(d<=1e-6)return false;
      if(d<depth){depth=d;const sign=dot<0?-1:1;nx=x*sign;nz=z*sign}
      return true;
    }
    if(!overlaps(f,g)||!overlaps(-g,f)||!overlaps(u,v)||!overlaps(-v,u))return {hit:false,relSpeed:0};
    const vx=a.vx-(b.vx||0),vz=a.vz-(b.vz||0);
    const normal=Math.max(0,vx*nx+vz*nz),tangent=vz*nx-vx*nz;
    const closing=normal/Math.max(.01,Math.hypot(vx,vz));
    const bounce=closing*Math.min(.16,normal*.009);
    const normalImpulse=normal*(1+bounce)*.5;
    const drag=Math.sign(tangent)*Math.min(Math.abs(tangent)*.08,.09*normalImpulse+.016);
    const ix=normalImpulse*nx-drag*nz,iz=normalImpulse*nz+drag*nx;
    // Bound correction of a deep overlap. A peer owns only its own car.
    const move=both?Math.min(.27,Math.max(0,depth-.003)*.43):Math.min(1.12,depth);
    a.x-=nx*move;a.z-=nz*move;a.vx-=ix;a.vz-=iz;
    a.spd=Math.hypot(a.vx,a.vz);
    if(both){
      b.x+=nx*move;b.z+=nz*move;b.vx+=ix;b.vz+=iz;
      b.spd=Math.hypot(b.vx,b.vz);
    }
    // Midpoint of the interval shared along the tangent, including
    // offset bumper hits where the midpoint of car centres is in air.
    const support=(x,z,l,w)=>l*Math.abs(x*nx+z*nz)+w*Math.abs(x*nz-z*nx);
    const line=support(f,g,al,aw)-depth/2;
    const spanA=support(f,g,aw,al),spanB=support(u,v,bw,bl),along=dz*nx-dx*nz;
    const mid=(Math.max(-spanA,along-spanB)+Math.min(spanA,along+spanB))*.5;
    return {hit:true,relSpeed:normal,slide:Math.abs(tangent),nx,nz,
      x:a.x+move*nx+nx*line-nz*mid,z:a.z+move*nz+nz*line+nx*mid};
  }

  function evaluateStartReadiness(players, localUserId, isPeerOpen, localPeerOpen = true, options = null) {
    if (options?.roomStatus && options.roomStatus !== 'lobby') {
      return { canStart: false, reason: 'Race is already starting…' };
    }
    if (!Array.isArray(players) || players.length < 2) {
      return { canStart: false, reason: 'At least 2 players are required to start.' };
    }
    if (options?.readyPending) {
      return { canStart: false, reason: 'Saving ready state…' };
    }
    if (options?.startPending) {
      return { canStart: false, reason: 'Starting race…' };
    }
    if (!localPeerOpen) {
      return { canStart: false, reason: 'Connecting your peer link…' };
    }
    for (let i = 0; i < players.length; i++) {
      const player = players[i];
      if (!player.ready) {
        return { canStart: false, reason: 'Waiting for all players to ready up.' };
      }
      if (player.user_id !== localUserId && !isPeerOpen(player.user_id)) {
        return { canStart: false, reason: `Waiting for P2P connection to ${player.display_name || 'Racer'}.` };
      }
    }
    return { canStart: true, reason: '' };
  }

  function createAdaptiveRateController(options = null) {
    const bufferDropBytes = Number.isFinite(options?.bufferDropBytes) ? options.bufferDropBytes : 4096;
    const bufferWarnBytes = Number.isFinite(options?.bufferWarnBytes) ? options.bufferWarnBytes : 1536;
    const baseCooldownMs = Number.isFinite(options?.baseCooldownMs) ? options.baseCooldownMs : 4000;
    const maxCooldownMs = Number.isFinite(options?.maxCooldownMs) ? options.maxCooldownMs : 16000;
    const peers = new Map();
    let mode = 'adaptive'; // 'adaptive' | 120 | 60 | 30
    let globalMaxHz = 120;

    function getOrCreatePeer(peerId, now = 0) {
      let p = peers.get(peerId);
      if (!p) {
        p = {
          id: peerId,
          targetHz: 120,
          dropsInWindow: 0,
          totalDrops: 0,
          warnStreak: 0,
          bufferedAmount: 0,
          rttMs: null,
          isRelay: false,
          lastEvalAt: now,
          lastSwitchAt: -Infinity,
          lastStepUpAt: -Infinity,
          healthySince: now,
          cooldownMs: baseCooldownMs,
          lastReason: 'init',
        };
        peers.set(peerId, p);
      }
      return p;
    }

    function stepDown(p, reason, now) {
      const next = p.targetHz > 60 ? 60 : p.targetHz > 30 ? 30 : 30;
      if (next === p.targetHz) return false;
      if (now - p.lastStepUpAt < 10000) {
        p.cooldownMs = Math.min(maxCooldownMs, p.cooldownMs * 2);
      }
      p.targetHz = next;
      p.lastSwitchAt = now;
      p.healthySince = now;
      p.dropsInWindow = 0;
      p.warnStreak = 0;
      p.lastReason = reason;
      return true;
    }

    function stepUp(p, now) {
      const next = p.targetHz < 60 ? 60 : p.targetHz < 120 ? 120 : 120;
      if (next === p.targetHz) return false;
      p.targetHz = next;
      p.lastSwitchAt = now;
      p.lastStepUpAt = now;
      p.healthySince = now;
      p.dropsInWindow = 0;
      p.warnStreak = 0;
      p.lastReason = 'recovered';
      return true;
    }

    return {
      bufferDropBytes,
      bufferWarnBytes,
      setMode(nextMode) {
        if (nextMode === 'adaptive' || nextMode === 120 || nextMode === 60 || nextMode === 30) {
          mode = nextMode;
        }
      },
      getMode() { return mode; },
      setGlobalMaxHz(hz) {
        globalMaxHz = hz <= 30 ? 30 : hz <= 60 ? 60 : 120;
      },
      getGlobalMaxHz() { return globalMaxHz; },
      removePeer(peerId) { peers.delete(peerId); },
      clear() { peers.clear(); globalMaxHz = 120; },
      getPeer(peerId) { return peers.get(peerId) || null; },
      getEffectiveHz(peerId) {
        if (mode !== 'adaptive') return mode;
        const p = peers.get(peerId);
        return Math.min(p ? p.targetHz : 120, globalMaxHz);
      },
      shouldSend(peerId, tickIndex, prevTickIndex = null) {
        const hz = this.getEffectiveHz(peerId);
        const divisor = hz >= 120 ? 1 : hz >= 60 ? 2 : 4;
        if (prevTickIndex !== null && prevTickIndex < tickIndex) {
          return Math.floor(tickIndex / divisor) > Math.floor(prevTickIndex / divisor);
        }
        return (tickIndex % divisor) === 0;
      },
      recordDrop(peerId, now, bufferedAmount = 0) {
        const p = getOrCreatePeer(peerId, now);
        p.dropsInWindow++;
        p.totalDrops++;
        p.bufferedAmount = bufferedAmount;
        p.healthySince = now;
        if (mode === 'adaptive' && p.dropsInWindow >= 3 && now - p.lastSwitchAt >= 500) {
          return stepDown(p, 'buffer-drop', now);
        }
        return false;
      },
      updatePeerMetrics(peerId, metrics, now) {
        const p = getOrCreatePeer(peerId, now);
        if (Number.isFinite(metrics?.bufferedAmount)) p.bufferedAmount = metrics.bufferedAmount;
        if (metrics?.rttMs !== undefined) p.rttMs = Number.isFinite(metrics.rttMs) ? metrics.rttMs : null;
        if (typeof metrics?.isRelay === 'boolean') p.isRelay = metrics.isRelay;

        if (mode !== 'adaptive') return false;
        if (now - p.lastEvalAt < 450) return false;
        p.lastEvalAt = now;

        const rtt = p.rttMs;
        const highBuf = p.bufferedAmount >= bufferWarnBytes;
        p.warnStreak = highBuf ? p.warnStreak + 1 : 0;

        let downReason = '';
        if (p.dropsInWindow >= 2) downReason = 'drops';
        else if (p.warnStreak >= 2) downReason = 'bufferedAmount';
        else if (rtt !== null && ((p.targetHz === 120 && rtt >= 180) || (p.targetHz === 60 && rtt >= 300))) downReason = 'high-rtt';
        else if (p.isRelay && rtt !== null && p.targetHz === 120 && rtt >= 140) downReason = 'turn-rtt';

        p.dropsInWindow = 0;

        if (downReason) {
          p.healthySince = now;
          if (now - p.lastSwitchAt >= 500) {
            return stepDown(p, downReason, now);
          }
          return false;
        }

        const rttHealthy = rtt === null || rtt < (p.targetHz === 30 ? 220 : 130);
        const bufHealthy = p.bufferedAmount < Math.min(512, bufferWarnBytes);
        if (!rttHealthy || !bufHealthy) {
          p.healthySince = now;
          return false;
        }

        if (p.targetHz < 120 && now - p.lastSwitchAt >= p.cooldownMs && now - p.healthySince >= p.cooldownMs) {
          const changed = stepUp(p, now);
          if (changed && p.targetHz === 120) p.cooldownMs = baseCooldownMs;
          return changed;
        }
        return false;
      },
    };
  }

  return {
    SNAPSHOT_SIZE,
    createPacket,
    encodeInto,
    toSnapshot,
    createSnapshotBuffer,
    createAdaptiveRateController,
    compareProgress,
    rankPosition,
    computeRemoteVelocity,
    resolveCarCollision,
    evaluateStartReadiness,
  };
});
