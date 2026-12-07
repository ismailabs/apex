// Run from the repo root: node tests/camera.test.js
const fs=require('fs'),path=require('path'),assert=require('assert');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','index.html'),'utf8');
const m=html.match(/\/\*CAMERA-MATH-START\*\/([\s\S]*?)\/\*CAMERA-MATH-END\*\//);
assert(m,'camera math markers missing');
const {CAM_CHASE,CAM_COCKPIT,CAM_ORDER,CAMN,nextCam,lookAngle,ledCount,mirrorTierDown,mirrorRects,splitMirrorRects}=
 new Function(m[1]+';return{CAM_CHASE,CAM_COCKPIT,CAM_ORDER,CAMN,nextCam,lookAngle,ledCount,mirrorTierDown,mirrorRects,splitMirrorRects}')();

// camera cycle visits every mode once and wraps (Chase cam and Cockpit only)
{let c=CAM_CHASE;const seen=[];for(let i=0;i<CAM_ORDER.length;i++){seen.push(c);c=nextCam(c)}
 assert.strictEqual(c,CAM_CHASE,'cycle must wrap');assert.deepStrictEqual([...seen].sort(),[...CAM_ORDER].sort());
 assert.strictEqual(CAM_ORDER.length,2);
 assert.strictEqual(nextCam(99),CAM_ORDER[0],'unknown mode recovers');
 assert.strictEqual(CAMN[CAM_CHASE],'Chase cam');assert.strictEqual(CAMN[CAM_COCKPIT],'Cockpit')}

// look-behind curve: 0 -> 0, 1 -> PI, monotonic, clamped
assert.strictEqual(lookAngle(0),0);assert(Math.abs(lookAngle(1)-Math.PI)<1e-9);
assert.strictEqual(lookAngle(-1),0);assert(Math.abs(lookAngle(2)-Math.PI)<1e-9);
{let p=-1;for(let t=0;t<=1.0001;t+=.05){const v=lookAngle(t);assert(v>=p-1e-9);p=v}}

// LEDs
assert.strictEqual(ledCount(0),0);assert.strictEqual(ledCount(100),15);assert.strictEqual(ledCount(150),15);
assert.strictEqual(ledCount(-5),0);assert.strictEqual(ledCount(NaN),0);assert.strictEqual(ledCount(50),8);

// tier step-down
assert.strictEqual(mirrorTierDown('high'),'low');assert.strictEqual(mirrorTierDown('low'),'off');assert.strictEqual(mirrorTierDown('off'),'off');

// mirror layout: inside the viewport, no overlaps, on desktop and phone sizes
const inside=(r,W,H)=>r.x>=0&&r.y>=0&&r.x+r.w<=W&&r.y+r.h<=H;
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
for(const [W,H,mob] of [[1920,1080,false],[1366,768,false],[1280,600,false],[844,390,true],[640,360,true],[568,320,true]]){
 const R=mirrorRects(W,H,mob);
 for(const k of['c','l','r'])assert(inside(R[k],W,H),`${k} outside ${W}x${H}`);
 assert(!overlap(R.c,R.l)&&!overlap(R.c,R.r)&&!overlap(R.l,R.r),`overlap at ${W}x${H}`);
}
// split-screen mirror layout: P1 in top half, P2 in bottom half, below PLAYER badges
for(const [W,H] of [[1920,1080],[1366,768],[1024,560]]){
 const hBot=Math.floor(H/2),hTop=H-hBot;
 const S=splitMirrorRects(W,H);
 assert(inside(S.p1,W,hTop),`p1 outside top half at ${W}x${H}`);
 assert(S.p1.y>=38,`p1 overlaps PLAYER 1 badge at ${W}x${H}`);
 assert(S.p2.x>=0&&S.p2.x+S.p2.w<=W&&S.p2.y>=hTop+38&&S.p2.y+S.p2.h<=H,`p2 invalid in bottom half at ${W}x${H}`);
}
console.log('camera tests passed');
