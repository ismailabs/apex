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
  define('jesko','Koenigsegg','5.0 L V8 Twin Turbo',8,true,4.61,2.03,1.21,2.7,1495,.57,955,8500,395,[91,126,163,202,240,284,330,375,428]);
  define('gt3rs','Porsche','4.0 L Flat-six',6,false,4.572,1.9,1.322,2.457,1525,.62,386,9000,296,[86,136,181,218,251,282,311]);
  define('svj','Lamborghini','6.5 L V12',12,false,4.943,2.098,1.136,2.7,1725,.57,566,8700,350,[92,142,191,239,281,324,380]);
  define('valkyrie','Aston Martin','6.5 L V12 Hybrid',12,false,4.5,1.965,1.07,2.77,1345,.57,865,11100,355,[106,150,197,247,292,332,371]);
  define('m720s','McLaren','4.0 L V8 Twin Turbo Hybrid',8,true,4.543,1.93,1.196,2.67,1495,.58,530,8500,341,[93,142,192,240,284,322,368]);
  profiles.mp44.openWheel=true;
  for(const id of ['w11','rb20','w16']){
    define(id,id==='rb20'?'Red Bull Racing':id==='w11'?'Aston Martin':'Mercedes-AMG','1.6 L V6 Turbo Hybrid',6,true,
      5.46,2,1.15,3.6,798,.60,735,12500,335,[87,129,174,213,252,289,321,348]);
    profiles[id].openWheel=true;
  }
  define('499p','Ferrari','3.0 L V6 Twin Turbo Hybrid',6,true,5,2,1.15,3.148,1030,.55,500,8500,340,[102,144,184,223,263,302,348]);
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
    const target=Math.max(speed/m.gears[gear-1],m.idle/m.limit+.35*c.load*Math.max(0,1-speed/65));
    c.rpm+=(Math.min(target,1)*m.limit-c.rpm)*Math.min(1,dt*32);
    c.ax+=((c.vf-before)/dt-c.ax)*Math.min(1,dt*12);
    c.ay=-c.vl*(c.grip||0);
    c.steerAngle=c.st*(.42-Math.min(c.spd,70)*.0032);
  }
  return {profiles,telemetry,reset};
})();
if(typeof module!=='undefined')module.exports=Dynamics;
