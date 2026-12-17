//Updater with request animation frame
export class Raf{
  constructor(fn){
    this.last=0;
    this.fn=fn;
    this.upd=(t)=>{
      const dt=t-this.last;
      this.last=t;
      this.fn(dt,t);
      requestAnimationFrame(this.upd);
    }
  }
  run(){
    requestAnimationFrame(this.upd);
  }
}