import {Vec} from "../math/geom.js";

export class Cam{
  constructor(canv,pos=new Vec(0,0)){
    this.pos=pos;
    this.zoom=1;
    this.canv=canv;
  }
  get canv(){
    return this._canv;
  }
  set canv(to){
    this.canvSize=new Vec(to.width,to.height);
    this._canv=to;
  }
  toWorld(pos){
    return Vec.add(
      Vec.div(
        Vec.sub(
          pos,
          Vec.div(this.canvSize,2)
        ),
        this.zoom
      ),
      this.pos
    );
  }
  toScreen(pos){
    return Vec.add(
      Vec.mul(
        Vec.sub(
          pos,
          this.pos
        ),
        this.zoom
      ),
      Vec.div(this.canvSize,2)
    );
  }
}