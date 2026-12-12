import { chapters, voiceRecordingsEnabled } from "../sim/Story.js";
import "./story.css";

const root=import.meta.env.BASE_URL+"story/";
const names={dot:"Dot  /  Nursery model 7",alma:"Alma  /  Lumen Council",martin:"Martin Vega  /  Mission Control",kit:"Kit  /  Local voice",hive:"Earth Hive  /  Vega simulation",archive:"Martin Vega  /  Recording"};

export class Radio {
  constructor(c,focus) {
    this.c=c;
    this.focus=focus;
    this.el=document.createElement("aside");
    this.el.id="radio";
    this.el.hidden=true;
    document.body.append(this.el);
    this.el.onclick=e=>{
      const action=e.target.closest("button")?.dataset.radio;
      if(action==="next") this.next();
      if(action==="skip") this.finish();
      if(action==="repeat") this.render();
      if(voiceRecordingsEnabled && action==="voice") {
        const story=c.state.story;
        story.muted=!story.muted;
        this.render();
      }
    };
    document.addEventListener("visibilitychange",()=>this.suspend(document.hidden));
  }
  suspend(value) {
    this.paused=value;
    if(value) this.audio?.pause();
    else if(this.audio && !this.audio.ended) this.audio.play().catch(()=>{});
  }
  update(blocked) {
    const story=this.c.state.story;
    if(!story || document.hidden) return;
    if(!this.id) {
      if(!blocked && story.read<story.log.length) this.show(story.log[story.read]);
      return;
    }
    if(!this.modal) {
      this.el.hidden=blocked;
      if(blocked!==this.paused) this.suspend(blocked);
      if(blocked) return;
      if(story.log.length>story.read+1) return this.finish();
    }
    const now=performance.now();
    if(this.id==="gate" && this.index===2) return; // Let the player pull the receipt.
    if(this.audio?.ended || now>=this.deadline && (!this.audio || this.audio.paused || this.audio.error || !this.audio.currentTime)) {
      if(!this.at) this.at=now+650;
      if(now>=this.at && (!this.modal || this.index+1<this.lines.length)) this.next();
    }
  }
  show(id,replay=false) {
    if(!this.c.state.story.log.includes(id)) return;
    this.audio?.pause();
    this.id=id;
    this.replay=replay;
    this.index=replay?0:this.c.state.story.line;
    this.lines=chapters[id][3];
    this.modal=replay || id!=="earth" && id!=="flare" && !id.startsWith("field_");
    this.el.hidden=false;
    this.el.classList.toggle("cinema",this.modal);
    if(this.modal) this.focus(true);
    this.render();
  }
  render() {
    const story=this.c.state.story;
    const [title,location,art]=chapters[this.id];
    const [who,line]=this.lines[this.index];
    const end=this.index+1===this.lines.length;
    const gate=this.id==="gate" && !this.replay;
    const portrait=who==="dot" || who==="alma"?who:who==="kit"?null:"martin";
    this.el.style.backgroundImage=this.modal && art?"url("+root+art+".webp)":"";
    this.el.innerHTML=`
      <header><small>${location}</small><strong>${title}</strong></header>
      ${this.id==="gate" && this.index>=3 && this.index<=6?`
        <article class="receipt">EARTH GATE &nbsp; / &nbsp; INTAKE 06<hr>
          Nickel scrap <b>Furnace 6</b><br>
          Pressure vessel <b>Furnace 6</b><hr>
          Human embryos <b>Furnace 6</b><br>
          12,408 viable<hr>Awaiting signature
        </article>`:""}
      <section>
        <div class="transmission">
          ${portrait?`<img alt="${names[who]}" src="${root}${portrait}.webp">`:'<div class="lens"></div>'}
          <div><small>${names[who]}</small><p aria-live="polite">${line}</p></div>
        </div>
        ${this.modal?`<footer>
          ${voiceRecordingsEnabled?`<button data-radio="voice">${story.muted?"Enable voice":"Mute"}</button>
          <button data-radio="repeat">Repeat</button>`:""}
          ${!gate && !end?'<button data-radio="skip">Skip</button>':""}
          <span>${this.index+1} / ${this.lines.length}</span>
          <button data-radio="next">${end?(gate?"Cut the Hive link":"Continue"):gate && this.index===2?"Read receipt":"Next"} ›</button>
        </footer>`:""}
      </section>`;
    this.at=0;
    this.deadline=performance.now()+Math.max(3400,line.length*68);
    this.audio?.pause();
    this.audio=null;
    if(voiceRecordingsEnabled && !story.muted) {
      this.audio=new Audio(root+this.id+"-"+this.index+".mp3");
      this.audio.play().catch(()=>{}); // Timed subtitles also work without a decoder.
    }
  }
  next() {
    if(this.index+1===this.lines.length) return this.finish();
    this.index++;
    if(!this.replay) this.c.state.story.line=this.index;
    this.render();
  }
  finish() {
    const story=this.c.state.story;
    this.audio?.pause();
    this.audio=null;
    if(!this.replay) {
      story.read++;
      story.line=0;
      if(this.id==="gate") this.c.refuse();
    }
    this.el.hidden=true;
    this.id=null;
    if(this.modal) {
      this.modal=false;
      this.focus(false);
    }
  }
}
