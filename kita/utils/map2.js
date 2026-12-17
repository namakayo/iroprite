import {Vec} from "../math/geom.js";

export class Map2{
  
  static nearby8=[
    new Vec(1,0),
    new Vec(1,-1),
    new Vec(0,-1),
    new Vec(-1,-1),
    new Vec(-1,0),
    new Vec(-1,1),
    new Vec(0,1),
    new Vec(1,1)
  ];
  
  constructor(){
    this.map=new Map();
  }
  get(pos){
    return this.map.get(pos.toString());
  }
  set(pos,to){
    this.map.set(pos.toString(),to);
    return this.map;
  }
  
  getBlendBits(pos,tileid){
    let str="";
    
    for(const v of Map2.nearby8){
      const neartile=this.get(Vec.add(pos,v));
      if(neartile!=undefined&&neartile.id===tileid){
        str="1"+str;
      }else{
        str="0"+str;
      }
    }
    return str;
  }
  
  forsqr(fx,fy,tx,ty,func){
    for(let x=fx;x<tx;x++){
      for(let y=fy;y<ty;y++){
        const pos=new Vec(x,y);
        this.set(pos,func(this.get(pos),pos));
      }
    }
  }
}