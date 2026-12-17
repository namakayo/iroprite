import {Mathk} from "../math/mathk.js";

export class Vec{
  constructor(x=0,y=0){
    this.x=x;
    this.y=y;
  }
  static square(side){
    return new Vec(side,side);
  }
  toString(){
    return `${this.x},${this.y}`;
  }
  static fromString(str){
    const [x,y]=str.split(",").map(Number);
    return new Vec(x,y);
  }
  addInPlace(vec){
    this.x+=vec.x;
    this.y+=vec.y;
    return this;
  }
  subInPlace(vec){
    this.x-=vec.x;
    this.y-=vec.y;
    return this;
  }
  mulInPlace(value){
    this.x*=value;
    this.y*=value;
    return this;
  }
  mul2InPlace(vec){
    this.x*=vec.x;
    this.y*=vec.y;
    return this;
  }
  divInPlace(value){
    this.x/=value;
    this.y/=value;
    return this;
  }
  floorInPlace(){
    this.x=Math.floor(this.x);
    this.y=Math.floor(this.y);
    return this;
  }
  ceilInPlace(){
    this.x=Math.ceil(this.x);
    this.y=Math.ceil(this.y);
    return this;
  }
  static add(vec1,vec2){
    return new Vec(vec1.x+vec2.x,vec1.y+vec2.y);
  }
  static sub(vec1,vec2){
    return new Vec(vec1.x-vec2.x,vec1.y-vec2.y);
  }
  static mul(vec1,value){
    return new Vec(vec1.x*value,vec1.y*value);
  }
  static mul2(vec1,vec2){
    return new Vec(vec1.x*vec2.x,vec1.y*vec2.y);
  }
  static div(vec1,value){
    return new Vec(vec1.x/value,vec1.y/value);
  }
  static div2(vec1,vec2){
    return new Vec(vec1.x/vec2.x,vec1.y/vec2.y);
  }
  static floor(vec){
    return new Vec(Math.floor(vec.x),Math.floor(vec.y));
  }
  static ceil(vec){
    return new Vec(Math.ceil(vec.x),Math.ceil(vec.y));
  }
  static dst(vec1,vec2){
    const dx=vec1.x-vec2.x;
    const dy=vec1.y-vec2.y;
    return Math.sqrt(dx*dx+dy*dy);
  }
  static mag(vec){
    return Math.sqrt(vec.x*vec.x+vec.y*vec.y);
  }
  static angle(vec){
    return new Rot(Math.atan2(vec.y,vec.x));
  }
  static normalize(vec){
    return Vec.angle(vec).toVec();
  }
}
export class Rot{
  constructor(rot=0) {
    this.rot=this.normalize(rot);
  }
  normalize(rot) {
    return ((rot%Mathk.TAU)+Mathk.TAU)%Mathk.TAU;
  }
  add(value){
    this.rot=this.normalize(this.rot+value);
  }
  toVec(){
    return new Vec(Math.cos(this.rot),Math.sin(this.rot));
  }
  static random(){
    return Math.random()*Mathk.TAU;
  }
  set(value){
    this.rot=this.normalize(value);
  }
  get(){
    return this.rot;
  }
}