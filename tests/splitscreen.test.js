// Run from the repo root: node tests/splitscreen.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'index.html'), 'utf8');
const m = html.match(/\/\*SPLIT-SCREEN-LOGIC-START\*\/([\s\S]*?)\/\*SPLIT-SCREEN-LOGIC-END\*\//);
assert(m, 'split-screen logic markers missing');

const {
 SPLIT_MIN_W,
 SPLIT_MIN_H,
 isSplitViewportOk,
 resolveSplitDeviceChange,
 splitKeyboardInput,splitDefaults,validSplitKeys
} = new Function(m[1] + ';return{SPLIT_MIN_W,SPLIT_MIN_H,isSplitViewportOk,resolveSplitDeviceChange,splitKeyboardInput,splitDefaults,validSplitKeys}')();

// 1. Viewport minimum 1024 x 560 CSS pixels (desktop & scaled laptop friendly)
assert.strictEqual(SPLIT_MIN_W, 1024);
assert.strictEqual(SPLIT_MIN_H, 560);
assert.strictEqual(isSplitViewportOk(1024, 560), true, 'exact minimum should be allowed');
assert.strictEqual(isSplitViewportOk(1358, 636), true, 'scaled 1080p desktop viewport should be allowed');
assert.strictEqual(isSplitViewportOk(1920, 1080), true, 'larger viewport should be allowed');
assert.strictEqual(isSplitViewportOk(1023, 560), false, 'width below 1024 must be blocked');
assert.strictEqual(isSplitViewportOk(1024, 559), false, 'height below 560 must be blocked');
assert.strictEqual(isSplitViewportOk(800, 600), false, 'small window must be blocked');

// 2. Controller assignment conflict prevention
assert.deepStrictEqual(resolveSplitDeviceChange(['kbd', 'kbd'], 0, 'gp:0'), ['gp:0', 'kbd']);
assert.deepStrictEqual(resolveSplitDeviceChange(['gp:0', 'kbd'], 1, 'gp:1'), ['gp:0', 'gp:1']);
assert.deepStrictEqual(resolveSplitDeviceChange(['gp:0', 'gp:1'], 1, 'gp:0'), ['kbd', 'gp:0'], 'assigning gp:0 to P2 must unassign it from P1');
assert.deepStrictEqual(resolveSplitDeviceChange(['gp:0', 'gp:1'], 0, 'gp:1'), ['gp:1', 'kbd'], 'assigning gp:1 to P1 must unassign it from P2');
assert.deepStrictEqual(resolveSplitDeviceChange(['gp:0', 'kbd'], 1, 'kbd'), ['gp:0', 'kbd'], 'both players may not share a gamepad, but kbd is always valid');

// 3. Isolated P1 / P2 keyboard controls
{
 const k = { KeyW: 1, KeyD: 1, Space: 1, ArrowDown: 1, ArrowLeft: 1, ShiftRight: 1 };
 const p1 = splitKeyboardInput(k, 0);
 const p2 = splitKeyboardInput(k, 1);
 assert.deepStrictEqual(p1, { th: 1, br: 0, st: 1, rate: 0, hb: true });
 assert.deepStrictEqual(p2, { th: 0, br: 1, st: -1, rate: 0, hb: true });
}
{
 const k = { ArrowUp: 1, ArrowRight: 1 };
 const p1 = splitKeyboardInput(k, 0);
 const p2 = splitKeyboardInput(k, 1);
 assert.deepStrictEqual(p1, { th: 0, br: 0, st: 0, rate: 0, hb: false }, 'P2 keys must not move P1');
 assert.deepStrictEqual(p2, { th: 1, br: 0, st: 1, rate: 0, hb: false }, 'P2 keys move P2');
}

{
 const changed=[{...splitDefaults[0],gas:'KeyI'},splitDefaults[1]];
 assert(validSplitKeys(changed));
 assert.equal(splitKeyboardInput({KeyI:1},0,changed).th,1);
 assert.equal(splitKeyboardInput({KeyW:1},0,changed).th,0);
 for(const gas of ['KeyF','KeyM','Escape','ArrowUp','Space','',null])assert(!validSplitKeys([{...splitDefaults[0],gas},splitDefaults[1]]));
 assert(validSplitKeys(splitDefaults));
}

// 4. Required DOM hooks present (independent player maps, keyboard settings section)
for (const id of ['modeSingleBtn', 'modeSplitBtn', 'splitSetup', 'p1InputSel', 'p2InputSel', 'carListP2', 'splitRivals', 'model2', 'prevP2', 'nextP2', 'hudP2', 'map', 'map2', 'splitDivider', 'splitResizeWarn', 'splitEnd', 'keyboardSection', 'mirSingleChk', 'mirP1Chk', 'mirP2Chk']) {
 assert(html.includes(`id="${id}"`), `Missing DOM element #${id}`);
}
assert(html.includes('drawMapFor(map2C,map2X,map2Base,map2T,pl2)'), 'P2 follow view must use the second car');
assert(!html.includes('id="mirrorQuality"'), '#mirrorQuality setting should be removed');

console.log('split-screen tests passed');
