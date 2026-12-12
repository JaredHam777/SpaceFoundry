const tau = Math.PI * 2;

// A layered contact sound: the initial strike, the mass settling, then
// inharmonic vibration of the metal housing. All envelopes decay in seconds.
function strike(samples, rate, time, frequency, level, decay) {
  const start = Math.round(time*rate);
  const end = Math.min(samples.length, start + Math.ceil(7*decay*rate));
  for (let i=start; i<end; i++) {
    const t = (i-start)/rate;
    const phase = tau*frequency*t;
    const attack = Math.min(1,t*1700);
    const body = Math.sin(phase + 2.8*(1-Math.exp(-175*t))) * Math.exp(-2*t/decay);
    const ring = Math.sin(phase*2.73) + .55*Math.sin(phase*4.13) + .31*Math.sin(phase*7.26);
    const click = (Math.random()*2-1)*Math.exp(-480*t);
    samples[i] += attack*level*(.7*body + .18*ring*Math.exp(-t/decay) + .55*click);
  }
}

// Short pneumatic release with a moving cutoff.
function vent(samples, rate, time, duration, level) {
  const start = Math.round(time*rate);
  const count = Math.floor(duration*rate);
  let pressure = 0;
  for (let i=0; i<count; i++) {
    const u = i/count;
    const filter = 1-Math.exp(-tau*(3400-2900*u)/rate);
    pressure += ((Math.random()*2-1) - pressure)*filter;
    samples[start+i] += pressure*level*Math.min(1,u*22)*(1-u)**1.5;
  }
}

function motor(samples, rate) {
  // Integer cycles over two seconds keep the FM carrier and beating
  // harmonics phase-continuous as the playback speed follows thrust.
  for (let i=0;i<samples.length;i++) {
    const phase = tau*i/rate;
    const field = .7*Math.sin(phase*120) + .25*Math.sin(phase*5);
    samples[i] = .48*Math.sin(phase*80 + field)
      + .28*Math.sin(phase*161.5 + .48*field)
      + .13*Math.sin(phase*241 + 1.25*field)
      + .05*Math.sin(phase*400 + 1.9*field);
  }
}

function torch(samples, rate) {
  let arc = 0, hiss = 0;
  for (let i=0;i<samples.length;i++) {
    const phase = tau*i/rate;
    if (Math.random() < 43/rate) arc = .25 + .75*Math.random();
    arc *= Math.exp(-290/rate);
    hiss += ((Math.random()*2-1)-hiss)*(1-Math.exp(-tau*4900/rate));
    samples[i] = (.22+.63*arc)*hiss + .12*Math.sin(phase*105 + 2.5*Math.sin(phase*210));
  }
}

// Render once per cue and reuse the buffer. No new audio nodes per frame.
export function synthesize(name, rate) {
  const duration = {
    burn:4, maneuver:2, motor:2, torch:2, impact:.94, build:1.45, delete:1.1, hatch:1.25,
    reset:.65, blocked:.45, open:.27, close:.28, select:.16, view:.19,
  }[name];
  if (!duration) return null;
  const data = new Float32Array(Math.ceil(rate*duration));
  const hit = (t,f,level,decay) => strike(data,rate,t,f,level,decay);
  const air = (t,length,level) => vent(data,rate,t,length,level);
  switch (name) {
    case "burn": {
      let bass=0,airflow=0;
      for(let i=0;i<data.length;i++) {
        const phase=tau*i/rate;
        const noise=Math.random()*2-1;
        bass+=(noise-bass)*(1-Math.exp(-tau*93/rate));
        airflow+=(noise-airflow)*(1-Math.exp(-tau*1470/rate));
        data[i]=Math.tanh(bass*1.45+airflow*.32+.29*Math.sin(phase*42+.7*Math.sin(phase*2))+.18*Math.sin(phase*64));
      }
      break;
    }
    case "maneuver": {
      let n=0;
      for(let i=0;i<data.length;i++) {
        n+=((Math.random()*2-1)-n)*.32;
        data[i]=n*.52+.12*Math.sin(tau*i/rate*330);
      }
      break;
    }
    case "motor": motor(data,rate); break;
    case "torch": torch(data,rate); break;
    case "impact": hit(0,86,.43,.13); hit(.012,181,.12,.09); break;
    case "open": hit(0,420,.12,.014); air(.009,.11,.075); hit(.074,172,.11,.026); break;
    case "close": air(0,.08,.057); hit(.041,138,.14,.031); hit(.065,355,.07,.015); break;
    case "select": hit(0,322,.12,.017); hit(.023,495,.06,.011); break;
    case "view": hit(0,239,.083,.022); air(.008,.12,.064); break;
    case "reset": air(0,.26,.117); hit(.11,122,.19,.068); hit(.16,307,.055,.033); break;
    case "blocked": hit(0,103,.16,.04); hit(.108,97,.145,.035); break;
    case "hatch": hit(0,146,.18,.05); air(.055,.65,.16); hit(.62,88,.22,.082); break;
    case "build":
      hit(0,64,.39,.18);
      air(.029,.46,.18);
      for (const t of [.087,.15,.198]) hit(t,278,.12,.037);
      hit(.306,99,.27,.153);
      hit(.313,207,.124,.09);
      break;
    case "delete":
      hit(0,116,.21,.065);
      for (let j=0;j<5;j++) hit(.035+j*.041,421-j*53,.095,.024);
      air(.14,.69,.19);
      hit(.35,71,.17,.095);
      break;
  }
  return data;
}
