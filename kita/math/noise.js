import {Vec,Rot} from "../math/geom.js";
import {Mathk,Randk} from "../math/mathk.js";
import {Utils} from "../utils/utils.js";

export class Noise{
  static perlin(vec,seed){
    const rands2d=Randk.rands2d;
    //order: (0,0) (1,0) (0,1) (1,1)
    const floored=Vec.floor(vec);
    const pos=Vec.sub(vec,floored);
    const d0=rands2d(floored.x,floored.y,-seed)*Mathk.TAU;
    const d1=rands2d(floored.x+1,floored.y,-seed)*Mathk.TAU;
    const d2=rands2d(floored.x,floored.y+1,-seed)*Mathk.TAU;
    const d3=rands2d(floored.x+1,floored.y+1,-seed)*Mathk.TAU;
    const v0=-pos.x*Math.cos(d0)+-pos.y*Math.sin(d0);
    const v1=pos.x*Math.cos(d1)+-pos.y*Math.sin(d1);
    const v2=-pos.x*Math.cos(d2)+pos.y*Math.sin(d2);
    const v3=pos.x*Math.cos(d3)+pos.y*Math.sin(d3);
    const l01=(1-pos.x)*v0+pos.x*v1;
    const l23=(1-pos.x)*v2+pos.x*v3;
    const l=(1-pos.y)*l01+pos.y*l23;
    return (l+1)/2;
  }
  static perlinFbm(vec,seed,octaves){
    let amount=0;
    let total=0;
    for(let i=1;i<octaves+1;i++){
      amount+=this.perlin(vec,seed*i)/i;
      total+=1/i;
    }
    return amount/total;
  }
}