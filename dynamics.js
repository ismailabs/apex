// The shared driving model lives in index.html. These specifications are
// used for the garage, geometry, contact dimensions and engine sound only.
const Dynamics=(()=>{
  const profiles={};
  function define(id,make,engine,cyl,turbo,length,width,height,base,mass,rear,kw,limit,top,gears){
    const reach=(length-width)/2;
    profiles[id]={id,make,engine,cyl,turbo,length,width,height,base,mass,rear,kw,limit,top,gears,
      points:[-reach,0,reach],idle:cyl===6&&turbo?2800:950};
  }
  define('mp44','Ferrari','1.6 L V6 Turbo Hybrid',6,true,4.394,2.15,.96,2.875,610,.60,503,12500,335,[113,157,202,249,296,348]);
  define('laferrari','Ferrari','6.3 L V12 Hybrid',12,false,4.702,1.992,1.116,2.65,1585,.59,708,9250,350,[96,143,192,238,278,324,374]);
  define('chiron','Bugatti','8.0 L W16 Quad Turbo',16,true,4.544,2.038,1.212,2.711,1995,.56,1103,6700,420,[106,154,208,263,322,384,452]);
  // Contact envelopes and shift points are game tuning values in SI and km/h.
  define('jesko','Koenigsegg','5.0 L V8 Twin Turbo',8,true,4.845,2.03,1.21,2.7,1420,.57,1195,8500,395,[91,126,163,202,240,284,330,375,428]);
  define('gt3rs','Porsche','4.2 L Flat-six',6,false,4.83,2.03,1.33,2.507,1240,.62,456,9400,305,[90,137,182,229,271,319]);
  define('m4gt3','BMW','3.0 L Inline-six Twin Turbo',6,true,5.02,2.04,1.33,2.917,1300,.52,434,7500,290,[92,134,176,213,254,302]);
  define('rb17','Red Bull','4.5 L V10 Hybrid',10,false,5.2,2.11,1.17,3.04,900,.56,895,15000,350,[100,145,193,240,285,328,390]);
  define('solus','McLaren','5.2 L V10',10,false,4.96,2.06,1.16,2.94,1000,.57,618,10000,322,[94,132,173,213,251,291,344]);
  define('f80','Ferrari','3.0 L V6 Twin Turbo Hybrid',6,true,4.84,2.06,1.138,2.665,1525,.58,883,9200,350,[84,119,158,200,243,283,324,375]);
  define('z06gt3','Chevrolet','5.5 L V8',8,false,4.7,2.05,1.22,2.722,1280,.56,447,8600,300,[90,134,181,225,266,315]);
  define('svj','Lamborghini','6.5 L V12',12,false,4.943,2.098,1.136,2.7,1725,.57,566,8700,350,[92,142,191,239,281,324,380]);
  define('valkyrie','Aston Martin','6.5 L V12 Hybrid',12,false,4.5,1.965,1.07,2.77,1345,.57,865,11100,355,[106,150,197,247,292,332,371]);
  define('m720s','McLaren','4.0 L V8 Twin Turbo Hybrid',8,true,4.543,1.93,1.196,2.67,1495,.58,530,8500,341,[93,142,192,240,284,322,368]);
  // The electric concept uses estimated dimensions and a single reduction.
  define('terzo','Lamborghini','Four electric wheel motors',0,false,4.86,2.12,1.08,3.02,1450,.52,900,18000,360,[360]);
  // Four-motor EVs share the single-speed telemetry and sound path. Final
  // reduction, axle offset and weight distribution are game approximations.
  define('evija','Lotus','Quad electric motors',0,false,4.459,2,1.122,2.68,1894,.55,1500,18000,350,[350]);
  define('neverar','Rimac','Quad electric motors',0,false,4.75,1.986,1.208,2.745,2265,.52,1571,18000,412,[412]);
  define('owl','Aspark','Quad electric motors',0,false,4.792,1.935,1,2.757,2050,.55,1456,15000,413,[413]);
  define('fulminea','Estrema','Quad electric motors',0,false,4.683,2.052,1.148,2.79,1500,.54,1500,18000,350,[350]);
  for(const id of ['terzo','evija','neverar','owl','fulminea'])Object.assign(profiles[id],{electric:true,idle:0});
  define('bolide','Bugatti','8.0 L W16 Quad Turbo',16,true,4.76,2,1.01,2.75,1240,.58,1361,7100,390,[86,136,186,232,282,327,390]);
  define('huayra','Pagani','6.0 L V12-R Evo',12,false,5.18,2.077,1.164,2.792,1060,.56,662,9200,350,[98,145,196,249,302,350]);
  profiles.mp44.openWheel=true;
  for(const id of ['w11','rb20','w16']){
    define(id,id==='rb20'?'Red Bull Racing':id==='w11'?'Aston Martin':'Mercedes-AMG','1.6 L V6 Turbo Hybrid',6,true,
      5.46,2,1.15,3.6,798,.60,735,12500,335,[87,129,174,213,252,289,321,348]);
    profiles[id].openWheel=true;
  }
  define('499p','Ferrari','3.0 L V6 Twin Turbo Hybrid',6,true,5,2,1.15,3.148,1030,.55,500,8500,340,[102,144,184,223,263,302,348]);
  // Visual front-wheel lock, independent of the steering and yaw simulation.
  function wheelAngle(steer,speed){
    const turn=Math.max(-1,Math.min(1,steer));
    return turn*(1.25-.25*Math.abs(turn))*(.58-.004*Math.min(70,Math.abs(speed)));
  }
  function reset(c){
    c.gear=1;c.rpm=c.spec.idle;c.shiftTime=c.ax=c.ay=c.load=c.steerAngle=0;
  }
  // Read the result of each physics tick. These values animate the model,
  // drive the tachometer and give each engine its own automatic shift sound.
  function telemetry(c,dt,before){
    const m=c.spec,speed=Math.abs(c.vf)*3.6;
    if(!c.gear)reset(c);
    c.shiftTime=Math.max(0,c.shiftTime-dt);
    let gear=c.gear;
    if(speed>m.gears[gear-1]&&gear<m.gears.length)gear++;
    else if(gear>1&&speed<m.gears[gear-2]*.84)gear--;
    if(gear!==c.gear){c.gear=gear;c.shiftTime=.075}
    c.load=c.thr;
    const target=m.electric?speed/m.gears[0]:Math.max(speed/m.gears[gear-1],m.idle/m.limit+.35*c.load*Math.max(0,1-speed/65));
    c.rpm+=(Math.min(target,1)*m.limit-c.rpm)*Math.min(1,dt*32);
    c.ax+=((c.vf-before)/dt-c.ax)*Math.min(1,dt*12);
    c.ay=-c.vl*(c.grip||0);
    c.steerAngle=wheelAngle(c.st,c.spd);
  }
  // World-only collision envelopes. These never enter the selectable roster.
  const street=Object.fromEntries([
    ['sedan',5.02,1.96,1.53,1620],['suv',5.18,2.06,1.93,2340],['coupe',4.77,1.98,1.39,1550],
    ['pickup',5.94,2.08,1.94,2580],['van',6.08,2.08,2.73,3150],['truck',9.4,2.53,3.72,8200],
    ['lorry',16.48,2.55,4,22400],['coach',12.25,2.54,3.59,13200]
  ].map(([id,length,width,height,mass])=>[id,{id,length,width,height,mass,inertia:mass*(length**2+width**2)/12}]));
  return {profiles,street,telemetry,reset,wheelAngle};
})();
if(typeof module!=='undefined')module.exports=Dynamics;
