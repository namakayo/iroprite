import {QJSON} from "../utils/qjson.js";

export class Utils{
  static clone(obj){
    //shallow, does not clone objects within
    if(obj===null||typeof obj!=="object")return obj;
    return Object.create(Object.getPrototypeOf(obj),Object.getOwnPropertyDescriptors(obj));
  }
  static pause(ms){
    return new Promise(r=>setTimeout(r,ms));
  }
  static rand2(x,y,seed){
    const base=(Math.sin(x*12.9898+y*78.233+seed)*43758.5453)%1;
    return (base-Math.floor(base));
  }
  static event(name,detail){
    document.dispatchEvent(new CustomEvent(name,{
      detail:detail
    }));
  }
  static getCSSColors(){
    const root=getComputedStyle(document.documentElement);
    const pal={};
    for (let i=0;i<root.length;i++){
      const prop=root[i];
      if(prop.startsWith('--')){
        pal[prop.slice(2)]=root.getPropertyValue(prop).trim();
      }
    }
    return pal;
  }
  static newWith(clas,fields){
    return Object.assign(new clas(),fields);
  }
  static isValidJSON(str){
    try{
      JSON.parse(str);
      return true;
    }catch{
      return false;
    }
  }
  static isValidQJSON(str){
    try{
      QJSON.parse(str);
      return true;
    }catch{
      return false;
    }
  }
  static async fetchJSON(filename){
    let ret;
    await fetch(filename).then(r=>r.json()).then(d=>ret=d);
    return ret;
  }
  static async loadImage(filename){
    return new Promise((res,rej)=>{
      const img=new Image();
      img.src=filename;
      img.onload=()=>res(img);
      img.onerror=()=>rej(
        new Error(`Failed to load image: ${filename}`)
      );
    });
  }
}