export const bindings = {
  forward:["Forward","KeyW"], back:["Reverse","KeyS"], left:["Strafe left","KeyA"], right:["Strafe right","KeyD"],
  up:["Ascend","Space"], down:["Descend","ControlLeft"], lookUp:["Look up","ArrowUp"], lookDown:["Look down","ArrowDown"],
  turnLeft:["Turn left","ArrowLeft"], turnRight:["Turn right","ArrowRight"],
  view:["Change view","KeyV"], reset:["Reset core","KeyR"],
  build:["Build menu","KeyQ"], edit:["Edit mode","KeyF"], interact:["Interact","KeyE"],
  mission:["Mission control","KeyT"], music:["Music","KeyM"], effects:["Effects","KeyN"], pause:["Pause","Tab"],
};

const keyName = code => code.replace(/^Key|^Arrow/,"").replace("Control","Ctrl ").replace("Shift","Shift ");
const allowed = /^(Key[A-Z]|Tab|Space|Control(Left|Right)|Shift(Left|Right)|Arrow(Left|Right|Up|Down))$/;
const storageKey = "foundry.controls.v1";

export class Input {
  constructor() {
    this.keys = new Set();
    this.defaults();
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if(saved?.pause==="KeyP" && !Object.values(saved).includes("Tab")) saved.pause="Tab";
      const codes = Object.keys(bindings).map(action => saved?.[action]);
      if (saved && !saved.mission) {
        codes[Object.keys(bindings).indexOf("mission")]=saved.mission=[..."tyuiopasdfghjklzxcvbnmqwer"].map(k=>"Key"+k.toUpperCase()).find(code=>!codes.includes(code));
      }
      if (codes.every(code => allowed.test(code)) && new Set(codes).size === codes.length) this.map = saved;
    } catch { /* Local storage is optional. */ }
    addEventListener("keyup", e => this.keys.delete(e.code));
    addEventListener("blur", () => this.keys.clear());
  }

  defaults() {
    this.map = Object.fromEntries(Object.entries(bindings).map(([action,[,code]])=>[action,code]));
  }

  save() {
    try { localStorage.setItem(storageKey,JSON.stringify(this.map)); } catch {}
  }

  action(code) { return Object.keys(bindings).find(name => this.map[name] === code); }
  label(name) { return keyName(this.map[name]); }

  assign(action, code) {
    if (!allowed.test(code)) return false;
    const other = this.action(code);
    if (other) this.map[other] = this.map[action];
    this.map[action] = code;
    this.save();
    return true;
  }

  get intent() {
    const axis = (a,b) => Number(this.keys.has(this.map[a])) - Number(this.keys.has(this.map[b]));
    return {forward:axis("forward","back"), strafe:axis("right","left"), up:axis("up","down"),
      pitch:axis("lookUp","lookDown"), yaw:axis("turnLeft","turnRight")};
  }
}
