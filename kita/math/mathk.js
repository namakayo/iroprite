import {Vec} from "../math/geom.js";

export class Mathk{
  static d4=[
    new Vec(1,0),
    new Vec(0,1),
    new Vec(-1,0),
    new Vec(0,-1)
  ]
  static d8=[
    new Vec(1,0),
    new Vec(1,1),
    new Vec(0,1),
    new Vec(-1,1),
    new Vec(-1,0),
    new Vec(-1,-1),
    new Vec(0,-1),
    new Vec(1,-1)
  ]
  static TAU=Math.PI*2;
  static sigmoid(value){
    return 1/(1+Math.pow(Math.E,-value))*2-1;
  }
  static clamp(value,min,max){
    return Math.min(Math.max(value,min),max);
  }
}
export class Randk{
  static rand(min,max){
    return Math.random*(max-min)+min;
  }
  static rand2(){
    return this.rand(-1,1);
  }
  
  static rands2d(x,y,seed){
    let n=Math.sin(
        x*127.1+
        y*311.7+
        seed*74.7
    )*36787.5453123;
    return n-Math.floor(n);
  }
}